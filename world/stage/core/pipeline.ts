// The render pipeline. Light first, then the eye: scene (sun with fitted shadows, the hall's own
// indirect light) -> contact occlusion of the indirect part -> floor reflections -> haze with sun
// shafts -> temporal upscaling -> bloom, exposure like an eye, filmic curve, lens.
//
// Units: 1 = 6,000 lux on a surface (docs/showpiece/hall_light.md). WebGL2 gets the scene, the sun
// and the curve, nothing else. Costs: docs/showpiece/facts_core.md section 5.

import type { FaceLook } from "../face/plate";
import * as THREE from "three/webgpu";
import * as TSL from "three/tsl";
import type { StageSun, StageTier, Year } from "../contract";
import { dayOfYear, sunDirectionWorld, sunPosition } from "../../src/lighting/sun";
import { FT, HALL, JOHN_R } from "./plan";
import { place } from "../hall/place";
import { hours } from "../hall/hours";
import { overlay } from "./overlay";
import { curveTexture, FROM, GRID, TO } from "./curve";
import { poolStats } from "./pool";
import { SunShadowNode, gate, uNoise, uSun } from "./sunshadow";
import { PassNames } from "./timing";

const {
  Fn, If, Loop, Break, float, int, ivec2, vec2, vec3, vec4, uniform, texture, texture3D, uv, mix, max, min, clamp, abs, dot, exp, pow, sqrt, floor, step, smoothstep, select, property, outputStruct,
  mrt, output, velocity, normalView, positionView, positionViewDirection, positionWorld, positionPrevious, cameraViewMatrix, cameraPosition, overrideNodes, roughness, screenCoordinate, interleavedGradientNoise, getViewPosition, luminance, normalize, reflect, cross, acos, sin, cos, hash, bool, log2 } = TSL as any;
const W = THREE as any;

/** The hall's bake uses solar 08:30 on both days, and these intensities (hall_light.md section 3). */
export const SUN = { solarHour: 8.5, dates: { "1913": "1913-09-15", "1914": "1914-04-15" } as Record<Year, string>, intensity: 7, colour: [1.17, 0.97, 0.72] as const };
export function sunDirection(y: Year): THREE.Vector3 {
  return new THREE.Vector3(...sunDirectionWorld(sunPosition({ dayOfYear: dayOfYear(SUN.dates[y]), solarHour: SUN.solarHour }))).normalize();
}
export const makeSun = (y: Year): StageSun => ({ direction: sunDirection(y), colour: new THREE.Color().setRGB(...SUN.colour), intensity: SUN.intensity, hour: SUN.solarHour });

// The light model keeps the indirect share apart, so that occlusion and reflections touch only that.
const ambD = property("vec3", "stageAmbientDiffuse"), ambS = property("vec3", "stageAmbientSpecular");
{
  const P = W.PhysicalLightingModel.prototype, finish = P.finish;
  if (!P.stageSplit) {
    P.stageSplit = true;
    P.finish = function (b: any) {
      const r = b.context.reflectedLight;
      if (b.renderer.getMRT?.()?.outputNodes?.ambient) { ambD.assign(r.indirectDiffuse); ambS.assign(r.indirectSpecular); }
      finish.call(this, b);
    };
  }
}

interface Tier { scale: number; ao: number; ssr: boolean; shafts: number; shadow: boolean }
/** Added to the roughness of men in the record of the scene: this pixel is a man. */
const MAN = 2;
/** The light that the eye opens for (exposed; the meter's target below). */
const MIDDLE = 0.135;
/** Exposure of the eye at the windows. Where it opens further, bright places keep nearly this one: each part of the eye adapts to what it sees. */
const AT_WINDOW = 3;
/** Radiance around the visitor for a mean irradiance of 1: reflectance 0.3 / pi, and half as much again for windows and sun (estimate; agrees with the meter at both windows and stores). */
const AROUND = 0.11;
const TIERS: Record<StageTier, Tier> = {
  high: { scale: 0.55, ao: 8, ssr: true, shafts: 18, shadow: true },
  medium: { scale: 0.5, ao: 6, ssr: true, shafts: 12, shadow: true },
  low: { scale: 0.6, ao: 4, ssr: false, shafts: 8, shadow: false },
};

const halton = (i: number, b: number) => { let f = 1, r = 0; for (; i > 0; i = Math.floor(i / b)) { f /= b; r += f * (i % b); } return r; };
const JITTER = Array.from({ length: 32 }, (_, i) => [halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5]);

const rt = (name: string, type: THREE.TextureDataType = THREE.HalfFloatType, format: THREE.PixelFormat = THREE.RGBAFormat, linear = true): THREE.RenderTarget => {
  const t = new THREE.RenderTarget(1, 1, { type, format, depthBuffer: false, minFilter: linear ? THREE.LinearFilter : THREE.NearestFilter, magFilter: linear ? THREE.LinearFilter : THREE.NearestFilter });
  t.texture.name = name;
  t.texture.generateMipmaps = false;
  return t;
};

export interface PipelineOptions { tier: StageTier; post: boolean }

/**
 * A see-through skin over a surface (a painted number, the dark under a tyre) covers the colour and the light that belongs to it
 * by its own opacity and leaves the rest of the record as it was. three.js blends only the colour and writes the other targets
 * over, so the floor took the patch's roughness and lost its own light: a pale mirror in the shape of the patch.
 */
export function skin(m: THREE.Material): void {
  if (!m.transparent || (m as any).mrtNode || m.blendEquation === THREE.MaxEquation) return;
  (m as any).mrtNode = mrt({ gbuf: vec4(0), ambient: vec4(ambD, output.a) });
  m.needsUpdate = true;
  if (m.blending !== THREE.NormalBlending) return; // the panes of glass bring their own
  m.blending = THREE.CustomBlending; m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
}

/** So much brighter than it is is the half of 1914 beside that of 1913: its floor is darker with oil, and the lines on it could not be read at a glance. A choice of the picture (D605). */
const NEWER = 1.2;
export class Pipeline {
  static lean = !/heavy/.test(typeof location === "undefined" ? "" : location.search);
  readonly renderer: THREE.WebGPURenderer;
  readonly sunLight: THREE.DirectionalLight;
  readonly names = new PassNames();
  readonly info = { draws: 0, triangles: 0 };
  /** Switches for measuring and for critics' A/B views. */
  readonly on = { ao: true, ssr: true, shafts: true, bloom: true, lens: true };
  /** How far the eye takes up what it looks at: shares of the way from a place's own brightness to the middle one, below and above it, and how much more for dark things close by. */
  readonly local = { dark: uniform(0.08), bright: uniform(0.1), near: uniform(0.2), /** Share of the place in the adaptation, the rest is what he looks at. */ place: uniform(0.4), /** Further help for dark places when the eye is wide open. */ deep: uniform(0.2) }; // with .3, .35 and .25 it pressed 8 stops of the hall into 5.5, and the sun went grey
  full = true;
  /** Rays of the floor that end behind something count as stopped (off: for proof). */
  readonly veils = uniform(true, "bool");
  private readonly T: Tier;
  /** Render size over output size, the size of the settled picture over output size, and how much of the dear effects is drawn (core/governor.ts). */
  scale: number; settled = 1;
  readonly share = { haze: 1, ssr: 1, ao: 1 };
  private shadow: SunShadowNode | null = null;
  private readonly quad = new W.QuadMesh() as THREE.Mesh & { render(r: unknown): void };
  private frame = 0; private fadeSsr = 1;
  private fresh = 4; /** So long after a cut the eye may still be set (s). */ private late = 0;
  private W = 1; private H = 1; // rendered
  private P = 1; private Q = 1; // settled
  private out = new THREE.Vector2(1, 1);

  // targets
  private readonly sceneRT: THREE.RenderTarget;
  private readonly aoRT = rt("ao", THREE.HalfFloatType, THREE.RGFormat, false);
  private readonly ssrRT = [rt("reflection a"), rt("reflection b")];
  private readonly nearRT = [0, 1].map(() => new THREE.RenderTarget(1, 1, { count: 3, type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }));
  private readonly shaftRT = rt("shafts");
  /** How much of a pixel of the finished picture men cover, drawn at its own size with four samples (outlines()). */
  private readonly maskRT = new THREE.RenderTarget(1, 1, { type: THREE.UnsignedByteType, format: THREE.RedFormat, samples: 4, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  private readonly maskScene = new THREE.Scene();
  private men: THREE.Mesh | null | undefined; private mask: THREE.Mesh | null = null;
  /** Men's outlines at the size of the picture (off: for proof). */
  readonly lines = uniform(true, "bool");
  private readonly litRT = [rt("lit a", THREE.HalfFloatType, THREE.RGBAFormat), rt("lit b", THREE.HalfFloatType, THREE.RGBAFormat)];
  private readonly hist = [rt("history a"), rt("history b")];
  private readonly bloomRT: THREE.RenderTarget[] = Array.from({ length: 5 }, (_, i) => rt(`bloom down ${i}`));
  private readonly nearLight = [rt("surroundings a"), rt("surroundings b")];
  private readonly bloomUp: THREE.RenderTarget[] = Array.from({ length: 4 }, (_, i) => rt(`bloom up ${i}`));
  /** Light traces at output size (overlay.ts), made when they are first wanted. */
  private traceRT: THREE.RenderTarget | null = null;
  /** Change of year: the picture that is held, and the mixture shown. Made when first wanted. */
  private heldRT: THREE.RenderTarget | null = null; private mixRT: THREE.RenderTarget | null = null;
  private held = false; private flat = false; private lastShown: THREE.Texture | null = null;
  private tKeep: any; private tHeld: any; private tNew: any;
  private readonly h = { amount: uniform(0), far: uniform(0), z0: uniform(0), turn: uniform(new THREE.Matrix4()) };
  private readonly heldView = new THREE.Matrix4();
  /** Long exposure (`shutter`): the light gathered so far, two in turn; made when first wanted. */
  private gathered: THREE.RenderTarget[] | null = null; private gather = 0; private opened = false; private tPast: any; private tFresh: any; private readonly uShare = uniform(1);
  /** Two years in one window (story): the kept picture of the one, lines of light not in it, and the window made of both. */
  private readonly stillRT = rt("kept floor"); private pairRT: THREE.RenderTarget | null = null; private tStore: any; private tBeside: any; private readonly stillSpan = new THREE.Vector2(); private readonly p = { at: uniform(0.5), tall: uniform(0), first: uniform(new THREE.Vector2()), second: uniform(new THREE.Vector2()) };
  /** 0: half the window each; 1: the present year has all of it; null: only the present year. */
  pair: number | null = null;
  /** Seconds the shutter stays open: whoever moves meanwhile leaves a soft trail, whoever is gone fades, and what stands still stays sharp. 0: off. Only for an eye at rest. */
  shutter = 0;
  /** A man drawn beforehand who stands before the hall (face/plate.ts), which goes soft behind him; null: nobody. */
  face: FaceLook | null = null;
  private readonly uFace = { on: uniform(0), rect: uniform(new THREE.Vector4(0, 0, 1, 1)), aspect: uniform(1) }; private tFace: any; private readonly noFace = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  private readonly eyeRT = [rt("eye a", THREE.FloatType, THREE.RGBAFormat, false), rt("eye b", THREE.FloatType, THREE.RGBAFormat, false)];

  // uniforms
  private readonly u = {
    proj: uniform(new THREE.Matrix4()), projInv: uniform(new THREE.Matrix4()), view: uniform(new THREE.Matrix4()), viewOld: uniform(new THREE.Matrix4()), viewInv: uniform(new THREE.Matrix4()),
    size: uniform(new THREE.Vector2()), half: uniform(new THREE.Vector2()), out: uniform(new THREE.Vector2()), jitter: uniform(new THREE.Vector2()), jitterOld: uniform(new THREE.Vector2()), flat: uniform(new THREE.Matrix4()), flatOld: uniform(new THREE.Matrix4()), near: uniform(0.08), far: uniform(420),
    reset: uniform(1), /** 1: the eye is set at once to what it sees, in this picture; -1: it stays as it is. */ look: uniform(1), steps: uniform(18, "int"), litOld: uniform(new THREE.Vector2()), outOld: uniform(new THREE.Vector2()), ssrOld: uniform(new THREE.Vector2()), air: uniform(0), walks: uniform(0), dt: uniform(1 / 60), sun: uniform(new THREE.Color()), aoOn: uniform(1), ssrOn: uniform(1), shaftOn: uniform(1), bloomOn: uniform(1), lensOn: uniform(1),
  };
  private readonly texel = uniform(new THREE.Vector2());
  private m!: Record<"ao" | "ssr" | "shafts" | "lit" | "down" | "down0" | "down0t" | "up" | "eye" | "final" | "finalt" | "taa" | "near" | "fit" | "fit2" | "keep" | "mixed" | "open" | "store" | "beside", THREE.NodeMaterial>;
  private tHist: any; private tFromOld: any; private tMean: any; private tSpread: any; private tFrom: any; private tSsr: any; private tSsrOld: any; private tLit: any; private tOld: any; private tEye: any; private tDown: any; private tUpSmall: any; private tUpBig: any; private tFinal: any; private tEyeNow: any; private tMeter: any; private tFit: any; private tFit2: any; private tNear: any; private tTrace: any;

  constructor(public scene: THREE.Scene, readonly camera: THREE.PerspectiveCamera, readonly sun: StageSun, readonly o: PipelineOptions, forceWebGL: boolean) {
    this.T = TIERS[o.tier];
    this.scale = this.T.scale;
    this.renderer = new THREE.WebGPURenderer({ antialias: false, forceWebGL, trackTimestamp: true, powerPreference: "high-performance" });
    (this.renderer as unknown as { inspector: unknown }).inspector = this.names;
    const L = new THREE.DirectionalLight(0xffffff, 1);
    L.name = "sun";
    this.sunLight = L;
    scene.add(L, L.target);
    const S = (this.sceneRT = new THREE.RenderTarget(1, 1, { count: 4, type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }));
    ["output", "velocity", "gbuf", "ambient"].forEach((n, i) => (S.textures[i].name = n));
    S.textures[1].format = THREE.RGFormat;
    S.textures[0].minFilter = S.textures[0].magFilter = THREE.LinearFilter;
    S.depthTexture = new THREE.DepthTexture(1, 1, THREE.FloatType);
    S.depthTexture.name = "scene depth";
    scene.background ??= new THREE.Color(0.5, 0.56, 0.62);
  }

  async init(): Promise<void> {
    const r = this.renderer;
    await r.init();
    this.full = this.o.post && this.backend === "webgpu";
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    const L = this.sunLight;
    L.castShadow = true;
    // one fitted shadow on every path: in the hall the sun counts as blocked wherever no ray through the windows can come,
    // also outside the map. With three's own the far walls and the west bay stood in full sun
    this.shadow = new SunShadowNode(L, this.camera, this.T.shadow, !this.full, r.coordinateSystem);
    (L.shadow as any).shadowNode = this.shadow;
    if (this.full) {
      r.toneMapping = THREE.NoToneMapping;
      r.outputColorSpace = THREE.LinearSRGBColorSpace;
      this.build();
    } else {
      r.toneMapping = THREE.AgXToneMapping;
      r.toneMappingExposure = 5;
    }
    this.setSun();
  }
  /** Follows ctx.sun, which the core changes with the year. */
  setSun(): void {
    uSun.value.copy(this.sun.direction);
    this.sunLight.color.copy(this.sun.colour);
    const strong = hours.clock === null ? this.sun.intensity : 0; // from noon on none comes in through the windows of this hall, which look east
    this.sunLight.intensity = strong;
    this.u.sun.value.copy(this.sun.colour).multiplyScalar(strong);
    this.sunLight.position.copy(this.sun.direction).multiplyScalar(50).add(this.sunLight.target.position);
    this.shadow?.place(true);
  }

  private build(): void {
    const u = this.u, S = this.sceneRT, T = this.T, quad = (fragmentNode: any, name: string) => {
      const m = new THREE.NodeMaterial();
      m.name = name;
      m.fragmentNode = fragmentNode;
      m.depthTest = m.depthWrite = false;
      return m;
    };
    const tCol = texture(S.textures[0]), tVel = texture(S.textures[1]), tG = texture(S.textures[2]), tAmb = texture(S.textures[3]), tDepth = texture(S.depthTexture!);
    const px = (p: any) => ivec2(p.mul(u.size).clamp(vec2(0), u.size.sub(1)));
    const pxOld = (p: any) => ivec2(p.mul(u.litOld).clamp(vec2(0), u.litOld.sub(1))); // the frame before may have had another size
    const depthAt = (p: any) => tDepth.load(px(p)).r;
    const viewAt = (p: any, d: any) => getViewPosition(p, d, u.projInv);
    // position of the texel that was read, not of the point asked for: flat surfaces stay flat
    const snap = (p: any) => floor(p.mul(u.size).clamp(vec2(0), u.size.sub(1))).add(0.5).div(u.size);
    const viewZ = (d: any) => u.near.mul(u.far).div(u.far.sub(u.near).mul(d).sub(u.far)); // negative
    const toWorld = (v: any) => u.viewInv.mul(vec4(v, 1)).xyz;
    const ign = (k: number) => interleavedGradientNoise(screenCoordinate.xy.add(uNoise.mul(5.588238).add(k)));
    const clear = JOHN_R.clearHeight * FT;

    // ---------------------------------------------------------- contact occlusion (GTAO, half size)
    this.tEye = texture(this.eyeRT[0].texture);
    const ao = Fn(() => {
      const p = snap(uv()).toVar(), d = depthAt(p).toVar(), res = vec2(1, 100).toVar();
      If(d.lessThan(1), () => {
        const P = viewAt(p, d).toVar(), N = tG.load(px(p)).xyz.normalize().toVar(), V = P.negate().normalize().toVar();
        const R = 0.55, rpx = clamp(u.proj.element(1).element(1).mul(0.5 * R).div(P.z.negate()), 0.004, 0.22).toVar();
        const a0 = ign(0).toVar(), s0 = ign(17).toVar(), vis = float(0).toVar(), aspect = u.size.y.div(u.size.x);
        const DIR = 2, ST = T.ao / 2;
        for (let k = 0; k < DIR; k++) {
          const phi = a0.add(k).mul(Math.PI / DIR), om = vec2(cos(phi), sin(phi)).toVar();
          const dir = vec3(om.x, om.y, 0), ortho = dir.sub(V.mul(dot(dir, V))).toVar(), axis = cross(dir, V).normalize().toVar();
          const pn = N.sub(axis.mul(dot(N, axis))).toVar(), ln = pn.length().max(1e-4).toVar(), cn = clamp(dot(pn, V).div(ln), -1, 1);
          const g = acos(cn).mul(select(dot(ortho, pn).greaterThanEqual(0), float(1), float(-1))).toVar();
          const hz = [float(-1).toVar(), float(-1).toVar()];
          for (const [j, sg] of [[0, 1], [1, -1]] as const) for (let i = 0; i < ST; i++) {
            const t = pow(s0.add(i).div(ST), 1.8).mul(rpx).add(0.0012), q = snap(p.add(vec2(om.x.mul(aspect), om.y.negate()).mul(t.mul(sg)))).toVar();
            const dl = viewAt(q, depthAt(q)).sub(P).toVar(), l = dl.length().max(1e-4).toVar();
            const f = clamp(l.div(R), 0, 1), inside = step(1e-3, abs(q.x.sub(p.x)).add(abs(q.y.sub(p.y))).mul(u.size.x));
            hz[j].assign(max(hz[j], mix(float(-1), dot(dl, V).div(l), f.mul(f).oneMinus().mul(inside))));
          }
          const h0 = g.add(max(acos(hz[1]).negate().sub(g), -Math.PI / 2)), h1 = g.add(min(acos(hz[0]).sub(g), Math.PI / 2));
          const arc = (h: any) => cos(h.mul(2).sub(g)).negate().add(cos(g)).add(h.mul(2).mul(sin(g)));
          vis.addAssign(ln.mul(arc(h0).add(arc(h1))).mul(0.25));
        }
        res.assign(vec2(clamp(vis.div(DIR), 0.02, 1), P.z.negate()));
      });
      return vec4(res, 0, 1);
    })();

    // ---------------------------------------------------------- floor reflections (half size)
    const FLAT = 0.015; // the floor itself, not the hammer that lies on it: a metal reflects otherwise
    const tOld = (this.tOld = texture(this.litRT[1].texture)), tSsrOld = (this.tSsrOld = texture(this.ssrRT[1].texture));
    const ssr = Fn(() => {
      const p = snap(uv()).toVar(), d = depthAt(p).toVar(), res = vec4(0, 0, 0, -1).toVar(), G = tG.load(px(p)).toVar(); // below zero: no floor here, nobody averages it in
      const P = viewAt(p, d).toVar(), Pw = toWorld(P).toVar(), Nw = u.viewInv.mul(vec4(G.xyz.normalize(), 0)).xyz.toVar();
      If(d.lessThan(1).and(Nw.y.greaterThan(0.9)).and(Pw.y.lessThan(FLAT)).and(G.w.lessThan(0.75)).and(Pw.x.lessThan(HALL.maxX)), () => {
        res.assign(vec4(0));
        // one sharp ray, spread by the roughness, a different one each frame
        const a = G.w.mul(G.w).toVar(), r1 = ign(5), r2 = ign(41).mul(Math.PI * 2), th = sqrt(a.mul(a).mul(r1).div(r1.mul(0.9).oneMinus().max(0.02))).min(0.6);
        const h = Nw.add(vec3(cos(r2), 0, sin(r2)).mul(th)).normalize(), I = Pw.sub(u.viewInv.element(3).xyz).normalize();
        const Rw = reflect(I, h).toVar();
        Rw.y.assign(max(Rw.y, 0.015)); Rw.assign(Rw.normalize());
        const Rv = u.view.mul(vec4(Rw, 0)).xyz.toVar(), j = ign(29).toVar(), prev = float(0).toVar(), hit = float(0).toVar(), t = float(0).toVar(), veiled = float(0).toVar(), gap = float(1e4).toVar(), over = vec2(0).toVar();
        const proj = (v: any) => { const c = u.proj.mul(vec4(v, 1)); const n = c.xy.div(c.w); return vec2(n.x.mul(0.5).add(0.5), n.y.mul(-0.5).add(0.5)); };
        const N = 22;
        Loop({ start: int(0), end: int(N), type: "int", condition: "<" }, ({ i }: any) => {
          const s = float(i).add(j.mul(0.9).add(0.1)).div(N);
          t.assign(s.mul(s).mul(14).add(0.03));
          const X = P.add(Rv.mul(t)).toVar();
          If(X.z.greaterThan(-0.1), () => { Break(); });
          const q = proj(X).toVar();
          If(q.x.lessThan(0).or(q.x.greaterThan(1)).or(q.y.lessThan(0)).or(q.y.greaterThan(1)), () => { Break(); });
          const dz = viewZ(depthAt(q)).sub(X.z).toVar(); // > 0: something stands in front of the ray
          If(dz.greaterThan(0).and(dz.lessThan(t.sub(prev).mul(1.2).add(0.25))), () => { hit.assign(1); Break(); });
          // Behind something, out of sight. A ray that comes out again in front of what is seen there was free; one that is still behind when
          // it ends has met something that cannot be seen. That is no window: taken for one it lay round feet, pipes and rails like frost
          If(dz.greaterThan(0), () => { veiled.assign(1); If(dz.lessThan(gap), () => { gap.assign(dz); over.assign(q); }); }).Else(() => { veiled.assign(0); gap.assign(1e4); });
          prev.assign(t);
        });
        If(hit.greaterThan(0.5), () => {
          const lo = prev.toVar(), hi = t.toVar();
          for (let k = 0; k < 4; k++) { const mI = lo.add(hi).mul(0.5).toVar(), X = P.add(Rv.mul(mI)); If(viewZ(depthAt(proj(X))).sub(X.z).greaterThan(0), () => { hi.assign(mI); }).Else(() => { lo.assign(mI); }); }
          const q = proj(P.add(Rv.mul(hi))).toVar(), e = min(q, vec2(1).sub(q)), fade = smoothstep(0, 0.06, e.x).mul(smoothstep(0, 0.05, e.y));
          const c = tCol.load(px(q)).rgb.min(vec3(12));
          res.assign(vec4(c.mul(fade), fade));
        });
        If(hit.lessThan(0.5).and(veiled.greaterThan(0.5)).and(this.veils), () => { res.assign(vec4(tCol.load(px(over)).rgb.min(vec3(12)), 1)); });
        // one ray per pixel is a coarse guess: it is averaged with those of the frames before on the same bit of floor, or the
        // spread of the rays stands as a fine pattern beside the rails that the temporal upscaling cannot settle
        const V0 = u.viewOld.mul(vec4(Pw, 1)).toVar(), c0 = u.proj.mul(V0).toVar(), o = c0.xy.div(c0.w).mul(vec2(0.5, -0.5)).add(0.5).toVar();
        const same = o.x.greaterThan(0).and(o.x.lessThan(1)).and(o.y.greaterThan(0)).and(o.y.lessThan(1)).and(u.reset.lessThan(0.5)).and(abs(tOld.load(pxOld(o)).a.abs().add(V0.z)).lessThan(V0.z.negate().mul(0.05).add(0.02)));
        const known = bool(false).toVar();
        If(same, () => {
          const old = tSsrOld.load(ivec2(o.mul(u.ssrOld).clamp(vec2(0), u.ssrOld.sub(1)))), way = o.sub(p).mul(u.size).length();
          known.assign(old.a.greaterThanEqual(0));
          If(known, () => { res.assign(mix(old, res, mix(0.09, 0.4, clamp(way.div(8), 0, 1)))); });
        });
        // ground that has just come into sight has this one ray: if it met a window, the spot stood there for half a second
        If(known.not(), () => { res.rgb.divAssign(luminance(res.rgb).mul(this.tEye.load(ivec2(0)).r).add(1)); });
      });
      return res;
    })();

    // ---------------------------------------------------------- haze and sun shafts (half size)
    const shadowMaps = this.shadow!.maps;
    const shafts = Fn(() => {
      const p = uv(), d = depthAt(p), eye = u.viewInv.element(3).xyz, end = toWorld(viewAt(p, d)).toVar(), ray = end.sub(eye).toVar(), len = ray.length().toVar();
      ray.divAssign(len);
      // only the way inside the hall counts
      const tx = select(ray.x.greaterThan(1e-4), float(HALL.maxX).sub(eye.x).div(ray.x), float(1e4)).max(0), far = min(min(len, tx), 90).toVar();
      const inside = step(eye.x, HALL.maxX);
      // the part of it that sun can reach: below the plane through the window heads
      const k = uSun.y.div(uSun.x), h0 = eye.y.add(float(HALL.maxX).sub(eye.x).mul(k)), dh = ray.y.sub(ray.x.mul(k)).toVar();
      const tc = float(clear).sub(h0).div(select(abs(dh).lessThan(1e-4), float(1e-4), dh));
      const a = select(h0.lessThan(clear), float(0), select(dh.lessThan(0), tc, float(1e4))).max(0), b = select(h0.lessThan(clear).and(dh.greaterThan(0)), min(tc, far), far).toVar();
      const L = vec3(0).toVar(), dens = (y: any) => mix(float(0.0025), float(0.005), clamp(y.div(clear), 0, 1)); // scattering per m: extinction 0.005 at the floor to 0.010 under the soffit, albedo 0.5: upper part of the bracket in docs/research/air_and_lamps.md
      const mu = dot(ray, uSun), hg = (g: number) => float((1 - g * g) / (4 * Math.PI)).div(pow(float(1 + g * g).sub(mu.mul(2 * g)), 1.5));
      const phase = hg(0.78).mul(0.8).add(hg(-0.1).mul(0.2)).toVar();
      If(b.greaterThan(a).and(inside.greaterThan(0.5)), () => {
        const j = ign(11).toVar(), sum = float(0).toVar(), dt = b.sub(a).div(float(u.steps)).toVar();
        Loop({ start: int(0), end: u.steps, type: "int", condition: "<" }, ({ i }: any) => {
          const t = a.add(dt.mul(float(i).add(j))), P = eye.add(ray.mul(t)).toVar();
          const q0 = shadowMaps[0].matrix.mul(vec4(P, 1)).xyz.toVar(), q1 = shadowMaps[1].matrix.mul(vec4(P, 1)).xyz.toVar();
          const near = q0.x.greaterThan(0.002).and(q0.x.lessThan(0.998)).and(q0.y.greaterThan(0.005)).and(q0.y.lessThan(0.995)).and(q0.z.lessThan(1));
          const s = float(0).toVar();
          If(near, () => { s.assign(step(q0.z, texture(shadowMaps[0].depth).load(ivec2(vec2(q0.x, q0.y.oneMinus()).mul(vec2(shadowMaps[0].node.shadow.mapSize.x, shadowMaps[0].node.shadow.mapSize.y)))).r)); })
            .Else(() => { s.assign(step(q1.z, texture(shadowMaps[1].depth).load(ivec2(vec2(q1.x, q1.y.oneMinus()).mul(vec2(shadowMaps[1].node.shadow.mapSize.x, shadowMaps[1].node.shadow.mapSize.y)))).r)); });
          // dust hangs in drifting swathes, half as much again or half as little (estimate)
          const swath = sin(P.x.mul(1.3).add(P.y.mul(2.1)).add(u.air.mul(0.21))).add(sin(P.z.mul(1.1).sub(P.y.mul(1.7)).sub(u.air.mul(0.16)))).add(sin(P.z.mul(2.9).add(P.x.mul(2.3)).add(u.air.mul(0.27)))).mul(0.17).add(1);
          sum.addAssign(s.mul(dens(P.y)).mul(swath).mul(exp(t.mul(-0.007))));
        });
        L.addAssign(u.sun.mul(sum.mul(dt).mul(phase)));
      });
      // sky light in the haze: brighter towards the windows (mean irradiance of the baked probes over pi, both years, fitted to 15 %)
      const tau = far.mul(0.007), glow = (s: number) => exp(float(HALL.maxX).sub(eye.x.add(ray.x.mul(far.mul(s)))).max(0).mul(-0.235)).mul(0.2).add(0.006), around = mix(float(1), clamp(place.light.div(Math.PI).div(glow(0)), 0.3, 1.5), place.inside), // between tall racks there is less of it than the mean of the hall
        amb = glow(0.15).add(glow(0.5)).add(glow(0.85)).div(3).mul(around);
      const T0 = exp(tau.negate());
      L.addAssign(vec3(place.haze).mul(amb).mul(T0.oneMinus()).mul(0.5).mul(inside));
      return vec4(L, mix(1, T0, inside));
    })();

    // ---------------------------------------------------------- light put together (render size)
    const tAo = texture(this.aoRT.texture), tSsr = (this.tSsr = texture(this.ssrRT[0].texture)), tShaft = texture(this.shaftRT.texture);
    void gate;
    const lit = Fn(() => {
      const p = uv(), at = ivec2(screenCoordinate.xy), c = tCol.load(at).rgb.max(0).min(vec3(2000)).toVar(), d = tDepth.load(at).r, amb = tAmb.load(at).toVar(), G = tG.load(at).toVar(), man = G.w.greaterThan(MAN - 0.5);
      const z = viewZ(d).negate().toVar();
      // four half-size neighbours, those of the same surface count
      const h = p.mul(u.half).sub(0.5).toVar(), b = floor(h).toVar(), f = h.sub(b).toVar(), oc = float(0).toVar(), w = float(1e-4).toVar();
      const tap = (x: number, y: number, bw: any) => {
        const s = tAo.load(ivec2(b.add(vec2(x, y)).clamp(vec2(0), u.half.sub(1)))).xy;
        const k = bw.mul(exp(abs(s.y.sub(z)).div(z.mul(0.02).add(0.01)).negate())); oc.addAssign(s.x.mul(k)); w.addAssign(k);
      };
      for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) tap(x, y, (x ? f.x : f.x.oneMinus()).mul(y ? f.y : f.y.oneMinus()).add(0.05));
      // a place somebody has just walked away from has no earlier frames to settle the noise: there it is averaged over
      // its whole pattern in this one, or it stands behind him as a comb
      const hp = p.sub(tVel.load(at).xy.mul(vec2(0.5, -0.5))), was = u.viewOld.mul(vec4(toWorld(viewAt(p, d)), 1)).z.negate();
      const bare = d.lessThan(1).and(tOld.load(pxOld(hp)).a.abs().lessThan(was.mul(0.94).sub(0.03))).or(u.reset.greaterThan(0.5)).toVar();
      If(bare, () => { for (const [x, y] of [[-1, -1], [0, -1], [1, -1], [2, -1], [-1, 0], [2, 0], [-1, 1], [2, 1], [-1, 2], [0, 2], [1, 2], [2, 2]] as const) tap(x, y, float(0.25)); });
      const V = mix(float(1), select(w.greaterThan(1e-3), oc.div(w), float(1)), u.aoOn).toVar();
      // light that bounces inside the cavity again (Jimenez 2016), for a mid albedo
      const Vm = max(V, V.mul(V).mul(0.3).add(0.08).mul(V).add(V.mul(0.62)));
      // the mirror part of the ambient light is kept as one number; its colour is that of what is left without the diffuse
      // part. Taken out as grey it left the blue of the sky behind in every pool
      const rest = c.sub(amb.rgb).max(0).toVar(), spec = rest.mul(amb.a.div(dot(rest, vec3(1 / 3)).max(1e-5)).min(1)).toVar(), so = clamp(V.add(0.35).pow(mix(1, 2.5, select(man, G.w.sub(MAN), G.w).oneMinus())), 0, 1);
      c.subAssign(amb.rgb.mul(Vm.oneMinus()));
      c.subAssign(spec.mul(so.oneMinus()));
      If(u.ssrOn.greaterThan(0.001), () => {
        const P = viewAt(p, d).toVar();
        If(d.lessThan(1).and(G.w.lessThan(0.75)).and(toWorld(P).y.lessThan(FLAT)), () => {
          // nine half-size samples of the floor only: with those of a shoe or a post beside it averaged in as "met nothing", the shine of the
          // windows came back as a bright rim round everything that stands there. Bright ones are held back (Karis), or a single ray that met the sky stands as a square
          const s = vec4(0).toVar(), sw = float(1e-5).toVar(), open = this.tEye.load(ivec2(0)).r.max(1).toVar(), o = mix(1.6, 0.45, smoothstep(0.05, 0.4, G.w)).negate().toVar(), m = floor(p.mul(u.half)).toVar(), off = p.mul(u.half).sub(m).sub(0.5).toVar();
          for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
            const q = tSsr.load(ivec2(m.add(vec2(x, y)).clamp(vec2(0), u.half.sub(1)))).toVar(), e = vec2(x, y).sub(off), k = step(0, q.a).mul(exp(dot(e, e).mul(o))).div(luminance(q.rgb).mul(open).add(1));
            s.addAssign(q.mul(k)); sw.addAssign(k);
          }
          s.divAssign(sw);
          const nv = clamp(dot(P.negate().normalize(), G.xyz.normalize()), 0.02, 1);
          // reflectance of a dielectric floor for this angle and roughness (Karis 2014)
          const r = vec4(G.w.mul(-1).add(1), G.w.mul(-0.0275).add(0.0425), G.w.mul(-0.572).add(1.04), G.w.mul(0.022).sub(0.04));
          const a4 = min(r.x.mul(r.x), exp(nv.mul(-9.28 * Math.LN2))).mul(r.x).add(r.y), F = a4.mul(-1.04).add(r.z).mul(0.04).add(a4.mul(1.04).add(r.w)).max(0);
          c.assign(max(c.sub(spec.mul(so).mul(s.a.mul(u.ssrOn))), 0).add(s.rgb.mul(F).mul(u.ssrOn)));
        });
      });
      const s = tShaft.sample(p).toVar();
      If(bare, () => { for (const [x, y] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) s.addAssign(tShaft.sample(p.add(vec2(x, y).mul(1.25).div(u.half))).level(0)); s.divAssign(5); });
      c.assign(mix(c, c.max(0).mul(s.a).add(s.rgb), u.shaftOn));
      // depth travels with the light: the next frame asks what stood here. Below zero for a man
      return vec4(c.max(0), z.min(60000).mul(select(man, float(-1), float(1))));
    })();

    // ---------------------------------------------------------- temporal upscaling
    this.tHist = texture(this.hist[0].texture);
    const tLit = (this.tLit = texture(this.litRT[0].texture));
    // what a pixel's surroundings allow, once per rendered pixel: mean and spread of 3 x 3, and which of them is nearest
    const ycc = (c: any) => vec3(dot(c, vec3(0.25, 0.5, 0.25)), dot(c, vec3(0.5, 0, -0.5)), dot(c, vec3(-0.25, 0.5, -0.25)));
    const rgb = (c: any) => vec3(c.x.add(c.y).sub(c.z), c.x.add(c.z), c.x.sub(c.y).sub(c.z));
    const spread = property("vec4", "stageSpread"), from = property("vec4", "stageFrom");
    const tFromOld = (this.tFromOld = texture(this.nearRT[1].textures[2]));
    const near9 = outputStruct(Fn(() => {
      const at = floor(screenCoordinate.xy).toVar(), k = this.tEye.load(ivec2(0)).r.max(1e-3).toVar(), m1 = vec3(0).toVar(), m2 = vec3(0).toVar(), low = float(1e4).toVar(), best = float(1e5).toVar(), bi = float(4).toVar();
      // and how bright this pixel's own surface is there: a floor that a man has just left must not begin with his leg in it
      const zc = tLit.load(ivec2(at)).a.abs().toVar(), own = float(0).toVar(), ow = float(0).toVar(), men = float(0).toVar();
      for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
        const q = at.add(vec2(x, y)).clamp(vec2(0), u.size.sub(1)).toVar(), t = tLit.load(ivec2(q)).toVar(), l = t.rgb, c = ycc(l.div(luminance(l).mul(k).add(1))).toVar();
        men.addAssign(step(t.a, 0));
        m1.addAssign(c); m2.addAssign(c.mul(c)); low.assign(min(low, c.x));
        if ((x + y) % 2 === 0) { // centre and corners are enough to find the nearer surface
          const dd = t.a.abs().toVar(), same = exp(abs(dd.sub(zc)).div(zc.mul(0.04).add(0.02)).negate()).toVar();
          own.addAssign(c.x.mul(same)); ow.addAssign(same);
          If(dd.lessThan(best), () => { best.assign(dd); bi.assign((y + 1) * 3 + x + 1); });
        }
      }
      // Where the nearest surface was a frame ago, and what stood there then: the same for all pixels of the picture that this
      // one gives, so it is asked here, for a third of them
      const bp = at.add(vec2(bi.mod(3), floor(bi.div(3))).sub(1)).clamp(vec2(0), u.size.sub(1)).toVar();
      const vel = tVel.load(ivec2(bp)).xy.mul(vec2(0.5, -0.5)).toVar(), hp = at.add(0.5).div(u.size).sub(vel).toVar();
      // was this surface in sight a frame ago? If everything read there was clearly nearer, something has moved away from it
      const far = tDepth.load(ivec2(bp)).r.toVar(), wp = toWorld(viewAt(bp.add(0.5).div(u.size), far)), was = u.viewOld.mul(vec4(wp, 1)).z.negate().toVar(), o0 = floor(hp.mul(u.litOld).sub(u.jitterOld)).toVar(), zo = float(0).toVar(), zi = float(1e4).toVar();
      // Whatever stood within a coarse pixel of a moving thing carries a share of its colour: that is what makes the edge
      // smooth while it goes along with him. When he has moved on, the wall that comes out must not keep that share: one line
      // stayed behind with every frame, like the teeth of a comb
      // Whose colour it is does not matter, only that the two have parted: a cart that comes out from behind a standing man took
      // his dark edge along, once in every frame, and wore it as a comb. So what counts is how each has moved in the picture by itself
      // since the frame before (the visitor's own turning is taken out: it goes for both alike)
      const moved = (v: any, w: any) => { const a = u.proj.mul(u.view.mul(w)).toVar(), b = u.proj.mul(u.viewOld.mul(w)).toVar(); return v.sub(a.xy.div(a.w).sub(b.xy.div(b.w)).mul(vec2(0.5, -0.5))); };
      const own2 = select(far.lessThan(1), moved(vel, vec4(wp, 1)), vec2(0)).toVar(), left = float(0).toVar();
      // four reads of four pixels each, laid like a pinwheel, tell whether anything nearer stood about here; only there is it asked how that moved
      const about = (x: number, y: number) => abs(tOld.sample(o0.add(vec2(x, y)).div(u.litOld)).gather(3)).toVar();
      const mid = tOld.load(ivec2(o0.clamp(vec2(0), u.litOld.sub(1)))).a.abs().toVar(), W4 = about(-1, 0), N4 = about(1, -1), E4 = about(2, 1), S4 = about(0, 2);
      zo.assign(max(mid, max(max(W4.y, N4.x), max(E4.w, S4.z)))); zi.assign(min(mid, min(min(W4.y, N4.x), min(E4.w, S4.z))));
      const nearer = was.mul(0.995).sub(0.02).toVar(), least = min(min(W4, N4), min(E4, S4)).toVar();
      If(min(mid, min(min(least.x, least.y), min(least.z, least.w))).lessThan(nearer), () => {
        for (const [x, y] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [-1, -1], [1, -1], [-1, 1], [2, 0], [-2, 0], [0, 2], [0, -2]] as const) {
          const q = ivec2(o0.add(vec2(x, y)).clamp(vec2(0), u.litOld.sub(1)));
          If(tOld.load(q).a.abs().lessThan(nearer), () => { left.assign(max(left, step(0.3, tFromOld.load(q).zw.sub(own2).mul(u.out).length()))); });
        }
      });
      from.assign(vec4(vel, own2));
      const known = step(was.mul(0.94).sub(0.03), zo).mul(left.oneMinus()), beside = step(zi, was.mul(0.94).sub(0.03));
      const mean = m1.div(9).toVar();
      const sd = sqrt(m2.div(9).sub(mean.mul(mean)).max(0)).toVar();
      spread.assign(vec4(sd.x, max(sd.y, sd.z), low, own.div(ow)));
      return vec4(mean, clamp(float(1).sub(ow.div(5)), 0, 0.95).add(known).add(beside.mul(2)).add(select(men.greaterThan(0.5).and(men.lessThan(8.5)), float(4), float(0)))); // how much of the surroundings is another surface; is there a past; did something nearer stand beside it; does the outline of a man run through here
    })(), spread, from);
    const tMean = (this.tMean = texture(this.nearRT[0].textures[0])), tSpread = (this.tSpread = texture(this.nearRT[0].textures[1])), tFrom = (this.tFrom = texture(this.nearRT[0].textures[2]));
    const tMask = texture(this.maskRT.texture);
    const taa = Fn(() => {
      const p = uv(), k = this.tEye.load(ivec2(0)).r.max(1e-3).toVar();
      const enc = (c: any) => c.div(luminance(c).mul(k).add(1)), dec = (c: any) => c.div(luminance(c).mul(k).negate().add(1).max(1e-3));
      const pin = p.mul(u.size), at = floor(pin.sub(u.jitter)).toVar();
      const sum = vec3(0).toVar(), sw = float(0).toVar(), wmax = float(0).toVar();
      for (const [x, y] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const q = at.add(vec2(x, y)).clamp(vec2(0), u.size.sub(1)).toVar(), c = ycc(enc(tLit.load(ivec2(q)).rgb)), e = pin.sub(q.add(0.5).add(u.jitter)), w = exp(dot(e, e).mul(-2.6)).toVar();
        sum.addAssign(c.mul(w)); sw.addAssign(w); wmax.assign(max(wmax, w));
      }
      const here = ivec2(at.clamp(vec2(0), u.size.sub(1))), n9 = tMean.load(here).toVar(), mean = n9.rgb, s9 = tSpread.load(here).toVar(), sd = s9.xyy, flags = floor(n9.a).toVar(), edge = smoothstep(0.08, 0.3, n9.a.sub(flags)), known = flags.mod(2).greaterThan(0.5), beside = flags.mod(4).greaterThan(1.5), outline = flags.greaterThan(3.5);
      const go = tFrom.load(here).toVar(), hp = p.sub(go.xy).toVar(), speed = go.xy.mul(u.out).length();
      const ok = hp.x.greaterThan(0).and(hp.x.lessThan(1)).and(hp.y.greaterThan(0)).and(hp.y.lessThan(1)).and(u.reset.lessThan(0.5));
      // sharp history: Catmull-Rom in five reads
      const s0 = hp.mul(u.outOld), t1 = floor(s0.sub(0.5)).add(0.5).toVar(), f = s0.sub(t1).toVar();
      const w0 = f.mul(f.mul(f.mul(-0.5).add(1)).sub(0.5)), w1 = f.mul(f).mul(f.mul(1.5).sub(2.5)).add(1), w2 = f.mul(f.mul(f.mul(-1.5).add(2)).add(0.5)), w3 = f.mul(f).mul(f.mul(0.5).sub(0.5));
      const w12 = w1.add(w2).toVar(), pA = t1.sub(1).div(u.outOld), pB = t1.add(w2.div(w12)).div(u.outOld), pC = t1.add(2).div(u.outOld);
      const H = (a: any, b: any) => this.tHist.sample(vec2(a, b));
      const h4 = H(pB.x, pB.y).mul(w12.x.mul(w12.y)).add(H(pA.x, pB.y).mul(w0.x.mul(w12.y))).add(H(pC.x, pB.y).mul(w3.x.mul(w12.y))).add(H(pB.x, pA.y).mul(w12.x.mul(w0.y))).add(H(pB.x, pC.y).mul(w12.x.mul(w3.y))).toVar();
      const hw = w12.x.mul(w12.y).add(w0.x.mul(w12.y)).add(w3.x.mul(w12.y)).add(w12.x.mul(w0.y)).add(w12.x.mul(w3.y));
      const h = ycc(enc(h4.rgb.div(hw).max(0))).toVar(), n = h4.a.div(hw).max(0).toVar();
      // history outside what the neighbourhood allows is pulled back to its border
      // The slack goes with the eye. As a fixed amount of light it was three times what the floor of the dark half sends back, and the last
      // outline of everybody who moved stayed there, one line for each frame
      const box = sd.mul(mix(1.35, 0.9, clamp(speed.div(12), 0, 1))).add(float(0.0035).div(k)), dv = h.sub(mean).toVar(), q = abs(dv.div(box)), qm = max(q.x, max(q.y, q.z));
      const pulled = select(qm.greaterThan(1), mean.add(dv.div(qm)), h).sub(mean).toVar(), clipped = mean.add(pulled.mul(clamp(mean.x.sub(s9.z).div(pulled.x.negate().max(1e-5)), 0, 1))); // never darker than its darkest neighbour: a black line stood round men before a bright floor
      const num = select(ok.and(known), min(n.mul(select(qm.greaterThan(2.2), float(0.6), float(1))), 28), float(0)).toVar();
      // Ground beside a post is looked up along the post's path as long as they touch. When the visitor walks and they part, it
      // must not take the post's dark edge with it: that stood as faint bands on the floor
      num.assign(select(u.walks.greaterThan(0.5).and(beside), min(num, 0.4), num));
      // a place that has just come into sight has this frame only: smooth it, or the coarse pixels show as steps
      // so is one where the light itself changes, as under a moving shadow: what was there before does not help either
      const near5 = sum.div(sw).toVar(), pure = vec3(s9.a, mean.yz);
      const cur = mix(pure, near5, max(edge, clamp(num.div(6), 0, 1).mul(smoothstep(1.1, 2.6, qm).mul(0.85).oneMinus()))).toVar(); // at an outline one surface per coarse pixel would draw stairs
      // The outline of a man is known at the size of the picture (outlines()): what is he and what is not are gathered apart from the coarse
      // pixels round about, and put together along the true line. That needs no past, so where he moves little of it is used
      const whole = wmax.toVar();
      If(outline.and(this.lines), () => {
        const him = vec4(0).toVar(), rest = vec4(0).toVar();
        for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
          const q = at.add(vec2(x, y)).clamp(vec2(0), u.size.sub(1)).toVar(), t = tLit.load(ivec2(q)).toVar(), e = pin.sub(q.add(0.5).add(u.jitter)), c = vec4(ycc(enc(t.rgb)), 1).mul(exp(dot(e, e).mul(-1.6)));
          If(t.a.lessThan(0), () => { him.addAssign(c); }).Else(() => { rest.addAssign(c); });
        }
        const share = tMask.load(ivec2(screenCoordinate.xy)).r;
        cur.assign(mix(rest.rgb.div(rest.a.max(1e-5)), him.rgb.div(him.a.max(1e-5)), select(rest.a.lessThan(1e-4), float(1), select(him.a.lessThan(1e-4), float(0), share))));
        num.assign(min(num, mix(10, 1.2, smoothstep(0.15, 0.8, go.zw.mul(u.out).length())))); whole.assign(1);
      });
      // a pixel that no sample came close to waits for a better one
      const al = max(whole.div(num.mul(0.9).add(whole)), mix(0.3, 0.035, clamp(num.div(6), 0, 1))).toVar();
      const res = select(num.lessThan(0.5), cur, mix(clipped, cur, clamp(al, 0, 1)));
      return vec4(dec(rgb(res).max(0)).min(vec3(2000)), num.add(whole));
    })();

    // ---------------------------------------------------------- the change of year
    this.tKeep = texture(this.hist[0].texture); this.tHeld = texture(this.hist[0].texture); this.tNew = texture(this.hist[0].texture);
    const keep = Fn(() => this.tKeep.sample(uv()).level(0))();
    this.tPast = texture(this.hist[0].texture); this.tFresh = texture(this.hist[0].texture);
    const open = Fn(() => vec4(mix(this.tPast.sample(uv()).level(0).rgb, this.tFresh.sample(uv()).level(0).rgb, this.uShare as any), 1))();
    const mixed = Fn(() => {
      const p = uv(), now = this.tNew.sample(p).level(0).toVar();
      // the held picture stays where it was in the room when the visitor turns his head
      const q = this.h.turn.mul(vec4(viewAt(p, float(0.5)), 0)).xyz.toVar(), c = u.proj.mul(vec4(q, 1)).toVar(), o = c.xy.div(c.w).mul(vec2(0.5, -0.5)).add(0.5).toVar();
      const seen = q.z.lessThan(0).and(o.x.greaterThan(0)).and(o.x.lessThan(1)).and(o.y.greaterThan(0)).and(o.y.lessThan(1));
      const P = toWorld(viewAt(p, depthAt(p).min(0.99999))), away = clamp(abs(P.z.sub(this.h.z0)).div(70), 0, 1).sqrt();
      const m = smoothstep(0, 1, this.h.amount.mul(this.h.far.add(1)).sub(this.h.far.mul(away)));
      // mixed as the eye takes it, not as light adds: else a sunlit man before a dark wall stands long after a dark one on a sunlit floor has gone (F206)
      const root = (c: any) => c.max(0).sqrt(), eye = mix(root(select(seen, this.tHeld.sample(o).level(0).rgb, now.rgb)), root(now.rgb), m).toVar();
      return vec4(eye.mul(eye), 1);
    })();

    // ---------------------------------------------------------- two years side by side: the kept picture as this camera would see it, the same part of it as of the present one
    this.tStore = texture(this.hist[0].texture); this.tBeside = texture(this.hist[0].texture); overlay.still = texture(this.stillRT.texture); const tStill = texture(this.stillRT.texture);
    const store = Fn(() => vec4(this.tStore.sample(uv()).level(0).rgb, viewZ(depthAt(uv()).min(0.99999)).negate()))();
    const beside = Fn(() => {
      const p = uv(), P = this.p, along_ = select(P.tall.greaterThan(0.5), p.y, p.x).toVar(), old = p.add(P.first).sub(0.5).mul(overlay.uStill).add(0.5).toVar();
      const inside = old.x.greaterThan(0).and(old.x.lessThan(1)).and(old.y.greaterThan(0)).and(old.y.lessThan(1)), edge = select(P.tall.greaterThan(0.5), u.out.y, u.out.x), seam = smoothstep(0, float(1.5).div(edge), abs(along_.sub(P.at)).sub(float(0.0012))), c = select(along_.lessThan(P.at), tStill.sample(old).level(0).rgb.mul(select(inside, float(1), float(0.1))), this.tBeside.sample(p.add(P.second)).level(0).rgb.mul(NEWER));
      return vec4(c.mul(select(P.at.greaterThan(0.001), seam, float(1))), 1);
    })();
    // ---------------------------------------------------------- bloom, the eye, the curve
    this.tDown = texture(this.hist[0].texture);
    // with the light traces the hall goes to dusk; their light is given after exposure, so it is divided by the eye's here
    this.traceRT = rt("light traces"); this.tTrace = texture(this.traceRT.texture);
    this.tEyeNow = texture(this.eyeRT[0].texture);
    const dusk = mix(vec3(1), vec3(0.52, 0.55, 0.62), overlay.uDusk as any), over = (c: any, t: any, k: any) => c.mul(dusk).mul(t.a.oneMinus()).add(t.rgb.mul(0.8).div(k)); // the thread of a line covers in part what it lies on, its light only adds
    const down = (first: boolean, traced = false) => Fn(() => {
      const k = traced ? this.tEye.load(ivec2(0)).r.max(0.5).toVar() : null;
      const p = uv(), o = this.texel, t = (x: number, y: number) => { const q = p.add(vec2(x, y).mul(o)), c = this.tDown.sample(q).rgb; return traced ? over(c, this.tTrace.sample(q), k) : c; };
      const box4 = (a: any, b: any, c: any, d: any) => { if (!first) return a.add(b).add(c).add(d).mul(0.25); const w = (v: any) => float(1).div(luminance(v).add(1)); const wa = w(a), wb = w(b), wc = w(c), wd = w(d); return a.mul(wa).add(b.mul(wb)).add(c.mul(wc)).add(d.mul(wd)).div(wa.add(wb).add(wc).add(wd)); };
      const c = t(0, 0).toVar(), a = t(-2, -2).toVar(), b = t(0, -2).toVar(), d = t(2, -2).toVar(), e = t(-2, 0).toVar(), f = t(2, 0).toVar(), g = t(-2, 2).toVar(), h = t(0, 2).toVar(), i = t(2, 2).toVar();
      return vec4(box4(t(-1, -1), t(1, -1), t(-1, 1), t(1, 1)).mul(0.5).add(box4(a, b, e, c).add(box4(b, d, c, f)).add(box4(e, c, g, h)).add(box4(c, f, h, i)).mul(0.125)), 1);
    })();
    this.tUpSmall = texture(this.bloomRT[4].texture); this.tUpBig = texture(this.bloomRT[3].texture);
    const up = Fn(() => {
      const p = uv(), o = this.texel, s = vec3(0).toVar();
      for (const [x, y, w] of [[-1, -1, 1], [0, -1, 2], [1, -1, 1], [-1, 0, 2], [0, 0, 4], [1, 0, 2], [-1, 1, 1], [0, 1, 2], [1, 1, 1]] as const) s.addAssign(this.tUpSmall.sample(p.add(vec2(x, y).mul(o))).rgb.mul(w / 16));
      return vec4(mix(this.tUpBig.sample(p).rgb, s, 0.62), 1);
    })();
    // ---------------------------------------------------------- the eye takes up what it looks at
    // A man before a bright window: an eye that rests on him sees his face, a camera sees a cut-out. So the brightness of each
    // place is taken apart into its surroundings, up to the edges, and what lies in them (guided filter, He 2010, on the
    // logarithm at an eighth of the size); the surroundings move part of the way towards the middle, what lies in them stays.
    this.tFit = texture(this.bloomRT[1].texture); this.tFit2 = texture(this.nearLight[0].texture);
    const stops = (c: any) => log2(luminance(c).max(1e-4));
    const fit = Fn(() => {
      const p = uv(), m1 = float(0).toVar(), m2 = float(0).toVar(), close = float(0).toVar();
      for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) { const q = p.add(vec2(x, y).mul(2).mul(this.texel)).toVar(), l = stops(this.tFit.sample(q).rgb).toVar(); close.addAssign(smoothstep(7, 1.5, tLit.load(px(q)).a.abs())); m1.addAssign(l); m2.addAssign(l.mul(l)); }
      m1.divAssign(25); m2.divAssign(25);
      const v = m2.sub(m1.mul(m1)).max(0), a = v.div(v.add(0.6)).toVar();
      return vec4(a, m1.mul(a.oneMinus()), close.div(25), 1);
    })();
    const fit2 = Fn(() => { const p = uv(), t = vec3(0).toVar(); for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) t.addAssign(this.tFit2.sample(p.add(vec2(x, y).mul(2).mul(this.texel))).rgb); return vec4(t.div(25), 1); })();
    this.tNear = texture(this.nearLight[1].texture);
    this.tMeter = texture(this.bloomRT[3].texture);
    const eye = Fn(() => {
      const sum = float(0).toVar(), w = float(0).toVar();
      Loop({ start: int(0), end: int(14 * 8), type: "int", condition: "<" }, ({ i }: any) => {
        const x = float(i.mod(int(14))).add(0.5).div(14), y = float(i.div(int(14))).add(0.5).div(8);
        const k = exp(vec2(x.sub(0.5).mul(1.5), y.sub(0.55).mul(1.6)).length().pow(2).mul(-2)); // looks ahead and a little down
        sum.addAssign(luminance(this.tMeter.sample(vec2(x, y)).rgb).clamp(0.0002, 0.45).log2().mul(k)); w.addAssign(k);
      });
      // an eye between the darkest and the brightest place in the hall adapts by 80 %, not fully; two fifths to the place, which stays when he turns his head, the rest to what he looks at
      const part = (stop: any) => stop.mul(0.8).add(-3.4 * 0.2), stop = mix(part(sum.div(w)), part(log2(place.light.min(0.3).mul(AROUND))), this.local.place.mul(place.inside));
      const want = clamp(float(MIDDLE).div(pow(2, stop)), 1.2, 80).mul(place.open), old = this.tEye.load(ivec2(0)).r;
      const rate = select(want.lessThan(old), float(2.2), float(1.1));
      return vec4(select(u.look.greaterThan(0.5).or(old.lessThanEqual(0)), want, select(u.look.lessThan(-0.5), old, mix(old, want, exp(u.dt.mul(rate).negate()).oneMinus()))), 0, 0, 1);
    })();
    this.tFinal = texture(this.hist[0].texture);
    const F = this.uFace, tSoft = texture(this.bloomRT[0].texture), tSoft2 = texture(this.bloomRT[1].texture); this.noFace.needsUpdate = true; this.tFace = texture(this.noFace); const tBloom = texture(this.bloomUp[0].texture), tCurve = texture3D(curveTexture());
    const final = (traced: boolean) => Fn(() => {
      const p = uv(), q = p.sub(0.5), r2 = dot(q, vec2(1.2, 1).mul(q)).toVar(), o = vec2(1).div(u.out);
      const c0 = this.tFinal.sample(p).rgb.toVar();
      // (a drift of the colours towards the corners stood here: two more reads of the full picture for less than a pixel)
      const c = c0.toVar();
      // upscaling softens: put back local contrast, limited by what is there
      const e = this.tEyeNow.load(ivec2(0)).r;
      const n = [[0, -1], [-1, 0], [1, 0], [0, 1]].map(([x, y]) => this.tFinal.sample(p.add(vec2(x, y).mul(o))).rgb);
      const m = (v: any) => v.mul(e).div(v.mul(e).add(1)), iv = (v: any) => v.div(v.oneMinus().max(1e-3)).div(e);
      const M = m(c).toVar(), nn = n.map((v) => m(v).toVar()), lo = min(M, min(min(nn[0], nn[1]), min(nn[2], nn[3]))), hi = max(M, max(max(nn[0], nn[1]), max(nn[2], nn[3])));
      const avg = nn[0].add(nn[1]).add(nn[2]).add(nn[3]).mul(0.25);
      c.assign(iv(clamp(M.add(M.sub(avg).mul(0.55)), lo.mul(0.96), hi.mul(1.02).min(vec3(0.999)))));
      If(F.on.greaterThan(0), () => { // as a long lens sees what lies ten metres behind a near face
        const sum = tSoft2.sample(p).level(0).rgb.mul(.04).toVar(); for (let k = 0; k < 24; k++) { const a = k * 2.39996, l = Math.sqrt((k + .5) / 24) * .0135; sum.addAssign(tSoft.sample(p.add(vec2(F.aspect.reciprocal().mul(Math.cos(a) * l), Math.sin(a) * l))).level(0).rgb.mul(.04)); }
        c.assign(mix(c, sum, F.on)); c0.assign(mix(c0, sum, F.on));
      });
      const ab = this.tNear.sample(p).rgb, here = ab.x.mul(stops(c0)).add(ab.y), way = log2(float(MIDDLE).div(e)).sub(here).toVar();
      // The stores have a twentieth of the light of the windows. A single exposure shows one of them; so where the eye opens further
      // than at the windows, what is bright follows only in part, along a line that brings sky and glass to 4.7 - 0.35 a stop
      const wide = log2(e.div(AT_WINDOW)).clamp(0, 4.5).toVar(), x = way.negate(), slope = wide.mul(-0.35).add(4.68 - 0.9).div(wide.add(4.2));
      const go = select(way.greaterThan(0), way.mul(this.local.dark.add(this.local.near.mul(ab.z)).add(this.local.deep.mul(wide.div(3.5)))).mul(place.deep).min(2.5), select(x.lessThan(1), x.mul(this.local.bright.negate()), x.sub(1).mul(slope).add(0.9).sub(x)));
      c.mulAssign(pow(2, go).mul(overlay.uLight as any));
      if (traced) c.assign(over(c, this.tTrace.sample(p), e));
      c.assign(mix(c, tBloom.sample(p).rgb.mul((overlay.uLight as any).min(1)), u.bloomOn.mul(0.055).div(pow(2, wide))));
      c.mulAssign(mix(float(1), float(1).div(pow(r2.mul(0.55).add(1), 2)), u.lensOn));
      const s = tCurve.sample(log2(c.mul(e).max(0).add(2 ** FROM)).sub(FROM).div(TO - FROM).mul((GRID - 1) / GRID).add(0.5 / GRID)).level(0).rgb.toVar();
      If(F.on.greaterThan(0), () => { const x = screenCoordinate.xy.div(u.out).sub(.5).mul(vec2(F.aspect, 1)), f = x.sub(F.rect.xy).div(F.rect.zw).toVar(), d = u.out.y.reciprocal().div(F.rect.zw).toVar(), m = [[.125, .375], [-.375, .125], [-.125, -.375], [.375, -.125]].map(([i, j]) => this.tFace.sample(f.add(d.mul(vec2(i, j)))).level(0)).reduce((q, r) => q.add(r)).mul(.25).toVar(), a = m.a.mul(step(0, f.x)).mul(step(f.x, 1)).mul(step(0, f.y)).mul(step(f.y, 1)).mul(F.on).toVar(); s.assign(mix(s, m.rgb.div(m.a.max(1e-3)).mul((overlay.uLight as any).min(1)), a)); });
      const g = hash(screenCoordinate.x.add(screenCoordinate.y.mul(4096)).add(uNoise.mul(7919))).sub(0.5);
      return vec4(s.add(g.mul(mix(float(1 / 255), float(0.016).mul(s.oneMinus().mul(0.6).add(0.4)), u.lensOn))), 1);
    })();

    this.m = { keep: quad(keep, "year change"), mixed: quad(mixed, "year change"), open: quad(open, "long exposure"), store: quad(store, "year change"), beside: quad(beside, "year change"), ao: quad(ao, "contact occlusion"), ssr: quad(ssr, "floor reflection"), shafts: quad(shafts, "haze and shafts"), lit: quad(lit, "combine"), taa: quad(taa, "temporal upscaling"), near: quad(near9, "temporal upscaling"), fit: quad(fit, "local exposure"), fit2: quad(fit2, "local exposure"), down0: quad(down(true), "bloom"), down: quad(down(false), "bloom"), up: quad(up, "bloom"), eye: quad(eye, "exposure"), final: quad(final(false), "curve and lens"), finalt: quad(final(true), "curve and lens"), down0t: quad(down(true, true), "bloom") };
    this.maskAt = (view: any) => Fn(() => { // nothing where something of the hall or a car stands before him
      const z = view.z, at = ivec2(floor(screenCoordinate.xy.div(u.out).mul(u.size).sub(u.jitter)).clamp(vec2(0), u.size.sub(1)));
      return vec4(step(viewZ(tDepth.load(at).r), z.add(0.03).sub(z.mul(0.01))), 0, 0, 1);
    })();
    overlay.depth = tDepth;
    void normalize; void step;
  }

  private maskAt!: (view: any) => any;
  /**
   * On a tile GPU every number that travels from the corners to the pixels is stored for every triangle, and at the start of 1914 the triangles
   * take two thirds of the scene's time, whatever the size of the picture. three.js sends the same place four times over (in the thing's own
   * space, in the room, seen from the eye, and turned round); what stands in the room's own space already needs it once, and
   * what never moves needs no place of a frame ago.
   */
  private light(m: THREE.NodeMaterial, moves: boolean): void {
    const u = this.u, here = u.flat.mul(u.view.mul(vec4(positionWorld, 1))), then = u.flatOld.mul(u.viewOld.mul(vec4(moves ? positionPrevious : positionWorld, 1)));
    const way = mrt({ velocity: here.xy.div(here.w).sub(then.xy.div(then.w)) }), own = (m as any).mrtNode;
    (m as any).mrtNode = own ? own.merge(way) : way;
    const inPixel = (node: any, f: () => any) => [node, (b: { shaderStage: string }) => (b.shaderStage === "fragment" ? f() : node)];
    (m as any).contextNode = overrideNodes([
      inPixel(positionView, () => cameraViewMatrix.mul(vec4(positionWorld, 1)).xyz.toVar()),
      inPixel(positionViewDirection, () => cameraViewMatrix.mul(vec4(cameraPosition.sub(positionWorld), 0)).xyz.normalize().toVar()),
    ]);
    m.needsUpdate = true;
  }
  private readonly lit_ = new Set<THREE.Material>();
  private lighten(scene: THREE.Scene): void {
    scene.traverse((o) => {
      const g = (o as THREE.Mesh).geometry, m = (o as THREE.Mesh).material as THREE.NodeMaterial;
      if (!g?.getAttribute("iM0") || Array.isArray(m) || this.lit_.has(m) || o.castShadow || (m as any).vertexNode) return;
      this.lit_.add(m);
      if (Pipeline.lean) this.light(m, !!g.getAttribute("iP0"));
    });
  }
  /** Another place is drawn from now on, with the same sun, camera and eye (magneto/index.ts). The first place must have been drawn once. */
  enter(scene: THREE.Scene): void { if (this.men !== undefined) this.lighten(scene); this.scene = scene; this.setSun(); this.cut(); }
  /** Shaders are being made between the pictures. */
  private ahead = false;
  /** Makes the shaders of a place that is not shown yet, bit by bit between the pictures of this one (magneto/door.ts). `all` shows everything of it and gives back how to undo that. */
  async prepare(scene: THREE.Scene, all: () => () => void): Promise<void> {
    if (!this.full || this.men === undefined) return; this.lighten(scene); this.ahead = true; const r = this.renderer, undo = all(); let done: Promise<void>;
    r.setMRT(this.mrt); r.setRenderTarget(this.sceneRT); try { done = r.compileAsync(scene, this.camera) as Promise<void>; } finally { r.setMRT(null); r.setRenderTarget(null); undo(); } try { await done; } finally { this.ahead = false; }
  }
  /** Once, before the first picture: everything drawn from the pools gets the light vertices of light(), and men are marked in the record; a second mesh over their buffers draws their outlines. */
  private meet(): void {
    this.lighten(this.scene);
    this.men = (this.scene.getObjectByName("men") as THREE.Mesh | undefined) ?? null;
    if (!this.men?.isMesh) { this.men = null; return; }
    const own = this.men.material as THREE.NodeMaterial, m = new THREE.NodeMaterial();
    (own as any).mrtNode = mrt({ gbuf: vec4(normalView, roughness.add(MAN)) });
    if (Pipeline.lean) this.light(own, true); else own.needsUpdate = true;
    m.name = "outlines of men"; m.side = own.side; m.positionNode = own.positionNode; m.fragmentNode = this.maskAt(positionView);
    this.mask = new THREE.Mesh(this.men.geometry, m);
    this.mask.frustumCulled = false; this.mask.matrixAutoUpdate = false;
    this.maskScene.add(this.mask);
  }
  /** Men's outlines at the size of the finished picture: only corners and one depth to compare, so the size costs little. */
  private outlines(): void {
    if (this.mask) this.mask.visible = this.men!.visible;
    this.names.label = "outlines of men";
    this.renderer.setRenderTarget(this.maskRT);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.render(this.maskScene, this.camera);
    this.names.label = null;
  }

  resize(w: number, h: number, ratio: number): void {
    const r = this.renderer;
    r.setPixelRatio(ratio);
    r.setSize(w, h, false);
    r.getDrawingBufferSize(this.out);
    if (!this.full) return;
    this.sizes();
    for (const t of [...this.litRT, ...this.nearRT]) t.setSize(this.W, this.H);
    for (const t of this.hist) t.setSize(this.P, this.Q);
    if (overlay.shown > 0 || overlay.uKnotOn.value > 0 || overlay.uWays.value >= 0) this.traceRT!.setSize(this.out.x, this.out.y);
    // from a quarter of the size: the picture is free of single bright pixels by now, and half size costs three times as much
    this.bloomRT.forEach((t, i) => t.setSize(Math.max(2, this.out.x >> (i + 2)), Math.max(2, this.out.y >> (i + 2))));
    for (const t of this.nearLight) t.setSize(Math.max(2, this.out.x >> 3), Math.max(2, this.out.y >> 3));
    this.bloomUp.forEach((t, i) => t.setSize(Math.max(2, this.out.x >> (i + 2)), Math.max(2, this.out.y >> (i + 2))));
    this.cut();
  }
  /** Sizes for the present levers. The two targets that carry the past change size only when they are written next: nothing is forgotten, so a change of size does not show. */
  private sizes(): void {
    const even = (v: number) => Math.max(8, Math.round(v / 2) * 2), u = this.u;
    this.W = even(this.out.x * this.scale); this.H = even(this.out.y * this.scale);
    this.P = even(this.out.x * this.settled); this.Q = even(this.out.y * this.settled);
    this.sceneRT.setSize(this.W, this.H);
    if (this.ahead) this.renderer.initRenderTarget(this.sceneRT); // a shader made before the next picture would find no depth texture and be lost for good (D437)
    for (const t of [this.aoRT, this.shaftRT]) t.setSize(this.W / 2, this.H / 2);
    overlay.uDepthSize.value.set(this.W, this.H);
    u.size.value.set(this.W, this.H); u.half.value.set(this.W / 2, this.H / 2); u.out.value.set(this.P, this.Q);
  }
  get base(): number { return this.T.scale; }
  /** New levers without a cut; false when nothing changes. */
  setQuality(scale: number, settled: number, haze: number, ssr: number): boolean {
    this.share.haze = haze; this.share.ssr = ssr;
    if (scale === this.scale && settled === this.settled) return false;
    this.scale = scale; this.settled = settled;
    if (this.full) this.sizes();
    return true;
  }
  /** The picture jumps (year, capture camera): forget what was there. */
  cut(): void { this.fresh = 1; }

  /** The held picture stays in the frame, not in the room: for a dissolve between two places of the camera (the ride). Until the next hold(). */
  pinned = false;
  /** Keeps the picture shown last; until reveal() has run its course it lies over the new one. */
  hold(): void {
    this.pinned = false;
    if (!this.full || !this.lastShown) return;
    this.heldRT ??= rt("held picture"); this.mixRT ??= rt("two years");
    for (const t of [this.heldRT, this.mixRT]) if (t.width !== this.out.x || t.height !== this.out.y) { if (t === this.mixRT && this.lastShown === t.texture) continue; t.setSize(this.out.x, this.out.y); }
    this.tKeep.value = this.lastShown;
    this.pass(this.m.keep, this.heldRT);
    this.heldView.copy(this.camera.matrixWorldInverse);
    this.h.z0.value = this.camera.position.z;
    this.held = true; this.h.amount.value = 0;
  }
  reveal(amount: number, far: number): void { this.h.amount.value = amount; this.h.far.value = far; }
  release(): void { this.held = false; }
  /** Keeps the picture shown last, with its depth, for `pair`; it stays until the next one. */
  store(): boolean {
    if (!this.full || !this.lastShown) return false; const c = this.camera, high = Math.tan((c.fov * Math.PI) / 360);
    this.stillRT.setSize(this.out.x, this.out.y); overlay.uStillSize.value.copy(this.out); this.stillSpan.set(high * c.aspect, high); this.tStore.value = this.lastShown; this.pass(this.m.store, this.stillRT); return true;
  }
  /** Which part of the window and of the picture each year has. A window higher than wide has one year above the other. */
  private panes(k: number): void {
    const c = this.camera, P = this.p, tall = c.aspect < 1, high = Math.tan((c.fov * Math.PI) / 360), at = 0.5 * (1 - k), from = tall ? 0.31 : Math.max(0, 0.34 - 0.12 / c.aspect), v = (x: number, to: THREE.Vector2) => (tall ? to.set(0, x) : to.set(x, 0));
    P.at.value = at; P.tall.value = +tall; v(from, P.first.value); v((from - 0.5) * (1 - k), P.second.value); overlay.uStill.value.set((high * c.aspect) / this.stillSpan.x, high / this.stillSpan.y);
    const a = overlay.panes["1913"], b = overlay.panes["1914"]; a.kept.value = 1; a.move.value.copy(P.first.value); b.move.value.copy(P.second.value); a.from.value.set(-1, -1); b.to.value.set(2, 2); if (tall) { a.to.value.set(2, at); b.from.value.set(-1, at); } else { a.to.value.set(at, 2); b.from.value.set(at, -1); }
  }
  private alone(): void { if (!overlay.paired) return; overlay.paired = false; for (const q of Object.values(overlay.panes)) { q.kept.value = 0; q.move.value.set(0, 0); q.from.value.set(-1, -1); q.to.value.set(2, 2); } }

  private pass(m: THREE.NodeMaterial, target: THREE.RenderTarget | null): void {
    this.quad.material = m;
    this.quad.name = this.names.label = m.name;
    this.renderer.setRenderTarget(target);
    this.quad.render(this.renderer);
    this.names.label = null;
  }

  /** `still`: the simulation is paused, so the dust hangs still as well. */
  render(dt: number, still = false): void {
    const r = this.renderer, c = this.camera, u = this.u;
    if (!still) u.air.value += Math.min(dt, 0.1);
    if (!this.full) {
      this.shadow!.place();
      // no meter on this path: the eye opens for the place alone. One curve for the whole picture, no local exposure: it stops at 18, or the windows would be blank
      const L = Math.log2(place.light.value * AROUND) * 0.8 - 0.68, want = THREE.MathUtils.lerp(2, Math.min(18, Math.max(4.7, (1.7 * MIDDLE) / 2 ** L)), place.inside.value);
      r.toneMappingExposure += (want - r.toneMappingExposure) * (this.fresh > 0 ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 1.5));
      if (this.fresh > 0) this.fresh--;
      r.render(this.scene, c);
      this.info.draws = r.info.render.drawCalls + poolStats.draws(); this.info.triangles = r.info.render.triangles + poolStats.triangles();
      return;
    }
    if (this.pair === null) this.alone(); else { overlay.paired = true; this.panes(this.pair); }
    const i = this.frame++;
    uNoise.value = i % 64;
    this.shadow!.place(this.fresh > 0); // after a cut the far map, too, or the shadows of the moment before lay there for up to eight pictures (D610)
    c.updateMatrixWorld();
    c.clearViewOffset(); c.updateProjectionMatrix();
    velocity.setProjectionMatrix(c.projectionMatrix.clone());
    u.flatOld.value.copy(i ? u.flat.value : c.projectionMatrix); u.flat.value.copy(c.projectionMatrix);
    const [jx, jy] = JITTER[i % JITTER.length];
    // three.js takes the camera's aspect from this size: rounded to even pixels it squeezed the picture by up to 0.2 %, another amount at every render size
    const high = (this.W * this.out.y) / this.out.x;
    c.setViewOffset(this.W, high, jx, (jy * high) / this.H, this.W, high);
    u.jitterOld.value.copy(u.jitter.value); u.jitter.value.set(jx, jy);
    u.proj.value.copy(c.projectionMatrix); u.projInv.value.copy(c.projectionMatrixInverse); u.viewOld.value.copy(u.view.value); u.view.value.copy(c.matrixWorldInverse);
    u.walks.value = +(Math.hypot(...[12, 13, 14].map((k) => c.matrixWorld.elements[k] - u.viewInv.value.elements[k])) > 0.002);
    u.viewInv.value.copy(c.matrixWorld);
    u.near.value = c.near; u.far.value = c.far; u.dt.value = Math.min(dt, 0.1);
    u.reset.value = this.fresh > 0 ? 1 : 0;
    // behind a cut with a dissolve of a picture or two the first one is still that of the scene before: the eye is set when the new one is seen, or it opened for the place it had left and took two seconds over it (D665)
    const seen = !this.held || this.h.amount.value > 0.5; if (u.reset.value) this.late = 0.12; else this.late -= dt;
    u.look.value = this.late <= 0 ? 0 : seen ? 1 : -1; if (seen) this.late = 0;
    u.aoOn.value = +this.on.ao; this.fadeSsr += Math.max(-dt, Math.min(dt, this.share.ssr - this.fadeSsr)); u.ssrOn.value = this.on.ssr && this.T.ssr && !overlay.uKnotOn.value /* seen from above, lamps mirrored in the floor are pale blotches beside his line (D642) */ ? this.fadeSsr : 0;
    u.steps.value = Math.max(4, Math.round(this.T.shafts * this.share.haze)); u.shaftOn.value = +this.on.shafts; u.bloomOn.value = +this.on.bloom; u.lensOn.value = +this.on.lens;
    if (this.fresh > 0) this.fresh--;

    if (this.men === undefined) this.meet();
    r.setMRT(this.mrt);
    r.setRenderTarget(this.sceneRT);
    r.render(this.scene, c);
    this.info.draws = r.info.render.drawCalls + poolStats.draws(); this.info.triangles = r.info.render.triangles + poolStats.triangles();
    r.setMRT(null);
    c.clearViewOffset(); c.updateProjectionMatrix();
    velocity.setProjectionMatrix(null);

    const a = i & 1; for (const t of [this.litRT[a], this.nearRT[a]]) t.setSize(this.W, this.H); this.hist[a].setSize(this.P, this.Q);
    u.litOld.value.set(this.litRT[1 - a].width, this.litRT[1 - a].height); u.outOld.value.set(this.hist[1 - a].width, this.hist[1 - a].height);
    const H = this.hist[a], old = this.hist[1 - a], E = this.eyeRT[a], eOld = this.eyeRT[1 - a];
    this.tEye.value = eOld.texture;
    if (this.on.ao) this.pass(this.m.ao, this.aoRT);
    this.tOld.value = this.litRT[1 - a].texture;
    if (u.ssrOn.value > 0.001) {
      const now = this.ssrRT[a], before = this.ssrRT[1 - a];
      now.setSize(this.W / 2, this.H / 2); u.ssrOld.value.set(before.width, before.height);
      this.tSsrOld.value = before.texture; this.tSsr.value = now.texture;
      this.pass(this.m.ssr, now);
    }
    if (this.on.shafts) this.pass(this.m.shafts, this.shaftRT);
    this.pass(this.m.lit, this.litRT[a]);
    this.tLit.value = this.litRT[a].texture;
    this.tHist.value = old.texture;
    const N = this.nearRT[a]; this.tFromOld.value = this.nearRT[1 - a].textures[2];
    this.tMean.value = N.textures[0]; this.tSpread.value = N.textures[1]; this.tFrom.value = N.textures[2];
    this.pass(this.m.near, N);
    if (this.mask && this.lines.value) { this.maskRT.setSize(this.P, this.Q); this.outlines(); }
    this.pass(this.m.taa, H);
    let shown = H;
    if (this.pair !== null) {
      this.pairRT ??= rt("two years beside each other"); this.pairRT.setSize(this.out.x, this.out.y); this.tBeside.value = shown.texture; this.pass(this.m.beside, (shown = this.pairRT));
    }
    if (this.held) {
      if (this.pinned) this.h.turn.value.identity(); else this.h.turn.value.multiplyMatrices(this.heldView, c.matrixWorld);
      this.tHeld.value = this.heldRT!.texture; this.tNew.value = shown.texture;
      this.pass(this.m.mixed, (shown = this.mixRT!));
    }
    if (this.shutter > 0.004) {
      this.gathered ??= [rt("exposure a"), rt("exposure b")]; const g = this.gathered[(this.gather ^= 1)], was = this.gathered[this.gather ^ 1], fresh = !this.opened || was.width !== this.out.x || was.height !== this.out.y;
      g.setSize(this.out.x, this.out.y); this.tPast.value = was.texture; this.tFresh.value = shown.texture; /* never the same texture for both, or three.js makes one of the two for good */ this.uShare.value = fresh ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) / this.shutter);
      this.pass(this.m.open, g); shown = g; this.opened = true;
    } else this.opened = false;
    this.lastShown = shown.texture;
    const traced = overlay.shown > 0 || overlay.uKnotOn.value > 0 || overlay.uWays.value >= 0;
    if (traced) {
      this.traceRT!.setSize(this.out.x, this.out.y);
      this.names.label = "light traces";
      r.setRenderTarget(this.traceRT);
      r.setClearColor(0x000000, 0);
      r.render(overlay.scene, c);
      this.names.label = null;
    }
    // the eye keeps looking at the hall, not at the lamps
    this.tMeter.value = traced ? this.litRT[a].texture : this.bloomRT[3].texture;
    let src = shown.texture;
    this.bloomRT.forEach((t, k) => {
      this.tDown.value = src;
      this.texel.value.set(1 / (src.image as { width: number }).width, 1 / (src.image as { height: number }).height);
      this.pass(k ? this.m.down : traced ? this.m.down0t : this.m.down0, t);
      src = t.texture;
    });
    this.tFit.value = this.bloomRT[1].texture;
    this.texel.value.set(1 / this.nearLight[0].width, 1 / this.nearLight[0].height);
    this.pass(this.m.fit, this.nearLight[0]); this.pass(this.m.fit2, this.nearLight[1]);
    this.pass(this.m.eye, E);
    for (let k = this.on.bloom ? 3 : -1; k >= 0; k--) {
      const s = k === 3 ? this.bloomRT[4] : this.bloomUp[k + 1];
      this.tUpSmall.value = s.texture; this.tUpBig.value = this.bloomRT[k].texture;
      this.texel.value.set(1 / s.width, 1 / s.height);
      this.pass(this.m.up, this.bloomUp[k]);
    }
    this.tFinal.value = shown.texture; this.tEyeNow.value = E.texture; { const f = this.face, F = this.uFace; F.on.value = f?.on ?? 0; F.aspect.value = this.out.x / this.out.y; if (f?.on) { F.rect.value.copy(f.rect); this.tFace.value = f.tex; } }
    this.pass(traced ? this.m.finalt : this.m.final, null);
  }
  private readonly mrt = mrt({ output, velocity, gbuf: vec4(normalView, roughness), ambient: vec4(ambD, dot(ambS, vec3(1 / 3))) }).setBlendMode("gbuf", new W.BlendMode(W.MaterialBlending)).setBlendMode("ambient", new W.BlendMode(W.MaterialBlending));

  /**
   * GPU times of the frames since the last call, one record per frame. On Apple GPUs a pass starts
   * its vertex work long before its pixels get their turn, so begin-to-end times overlap; a pass is
   * charged from the end of the pass before it. "frame" is the sum: first begin to last end would count
   * the tail of the frame before as well when frames queue up.
   */
  async passes(): Promise<Record<string, number>[]> {
    type Pool = { queryOffsets: Map<string, number>; currentQueryIndex: number; querySet: unknown; resolveBuffer: unknown; resultBuffer: { mapState: string; mapAsync(m: number, o: number, n: number): Promise<void>; getMappedRange(o: number, n: number): ArrayBuffer; unmap(): void } };
    const be = this.renderer.backend as unknown as { device?: any; timestampQueryPool: Record<string, Pool | null> }, pool = be.timestampQueryPool?.render;
    if (!be.device || !pool?.currentQueryIndex) return [];
    if (pool.resultBuffer.mapState !== "unmapped") return []; // three reads it itself whenever nobody has asked for some 40 pictures (a change of year): "used in submit while mapped"
    const at = new Map(pool.queryOffsets), n = pool.currentQueryIndex;
    pool.currentQueryIndex = 0;
    pool.queryOffsets.clear();
    const e = be.device.createCommandEncoder();
    e.resolveQuerySet(pool.querySet, 0, n, pool.resolveBuffer, 0);
    e.copyBufferToBuffer(pool.resolveBuffer, 0, pool.resultBuffer, 0, n * 8);
    be.device.queue.submit([e.finish()]);
    await pool.resultBuffer.mapAsync(1, 0, n * 8);
    const T = new BigUint64Array(pool.resultBuffer.getMappedRange(0, n * 8)), t0 = T.reduce((x, y) => (y && y < x ? y : x), T[0]);
    const list = [...at].map(([uid, o]) => ({ name: this.names.names.get(uid) ?? "other", frame: Number(/:f(\d+)$/.exec(uid)?.[1] ?? 0), a: Number(T[o] - t0) / 1e6, b: Number(T[o + 1] - t0) / 1e6 })).sort((x, y) => x.b - y.b);
    pool.resultBuffer.unmap();
    const out = new Map<number, Record<string, number>>();
    let prev = 0;
    for (const q of list) {
      const r = out.get(q.frame) ?? out.set(q.frame, {}).get(q.frame)!, ms = Math.max(0, q.b - Math.max(prev, q.a));
      r[q.name] = (r[q.name] ?? 0) + ms;
      r.frame = (r.frame ?? 0) + ms;
      prev = Math.max(prev, q.b);
    }
    return [...out.values()];
  }
  get backend(): string { return (this.renderer.backend as unknown as { isWebGPUBackend?: boolean }).isWebGPUBackend ? "webgpu" : "webgl2"; }
}
