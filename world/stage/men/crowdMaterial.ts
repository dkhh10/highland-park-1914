// One material for the whole crowd: skin, eyes, wool, cotton, leather, hair and metal, chosen per vertex; maps, looks and
// scales by the part an instance shows, colours by the man. Vertices: residual basis, then skinning about the man's own
// origin, then his place, for this frame and the last one, so motion vectors are exact (docs/showpiece/men_format.md).
import * as THREE from "three/webgpu";
import { uLamp, uLight, uSky } from "../hall/sky";
import { Fn, If, Loop, attribute, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, dFdx, dFdy, diffuseColor, float, frontFacing, int, ivec2, max, mix, modelViewProjection, normalLocal, normalView, normalWorld, positionPrevious, positionView, positionViewDirection, positionWorld, pow, roughness, smoothstep, specularColor, specularColorBlended, specularF90, storage, texture, textureLoad, transformDirection, uint, unpackSnorm4x8, varying, vec2, vec3, vec4, vertexIndex, hash } from "three/tsl";

type N = any;
/** id -> look. rough, sheen (cloth fuzz), wrap (light bleeding), fabric layer (-1 none), tile size m, normal gain. */
export interface MatLook { colour: [number, number, number]; rough: number; sheen: number; wrap: number; layer: number; tile: number; gain: number }
export const MATS = ["head", "arm", "eye", "shirt", "trousers", "vest", "vestback", "apron", "web", "leather", "sole", "hair", "metal", "button", "steel", "lace", "cap", "brow"];

/** Direct light with a soft terminator (skin: red bleeds furthest; cloth: slight) and a cloth fuzz rim. */
class ManLighting extends (THREE as any).PhysicalLightingModel {
  constructor(private readonly wrap: N, private readonly fuzz: N) { super(); }
  direct(input: any, builder: any): void {
    super.direct(input, builder);
    const { lightDirection, lightColor, reflectedLight } = input as { lightDirection: N; lightColor: N; reflectedLight: any };
    const nl = (normalView as N).dot(lightDirection), w = this.wrap as N;
    const soft = nl.add(w).div(w.add(1)).clamp().mul(nl.add(w).div(w.add(1)).clamp()).sub(nl.clamp()).max(0);
    reflectedLight.directDiffuse.addAssign(soft.mul(lightColor).mul((diffuseColor as N).rgb).mul(1 / Math.PI));
    const rim = pow((normalView as N).dot(positionViewDirection).clamp().oneMinus(), 3.5);
    reflectedLight.directSpecular.addAssign(rim.mul(nl.mul(.6).add(.4).clamp()).mul(lightColor).mul(this.fuzz).mul(1 / Math.PI));
  }
}

const MeshStandardNodeMaterialSetup = (THREE.MeshStandardNodeMaterial.prototype as any).setupSpecular;

export interface CrowdTextures { head: THREE.DataArrayTexture; headN: THREE.DataArrayTexture; arm: THREE.DataArrayTexture; armN: THREE.DataArrayTexture; mac: THREE.DataArrayTexture; mac2: THREE.DataArrayTexture; fabrics: THREE.DataArrayTexture }
/** WebGL2 cannot read storage buffers in the vertex stage: there the same rows lie in textures this many texels wide. */
export const TEXELS = 2048;
export interface CrowdBuffers { /** WebGL2 only. */ gl?: { basis: THREE.DataTexture; pal: THREE.DataTexture; table: THREE.DataTexture }; basis: THREE.StorageBufferAttribute; pal: THREE.StorageBufferAttribute; table: THREE.StorageBufferAttribute; bones: number; stride: number }
/** Rows of the part table: 0 scale of positions, first vertex, moving vertices, first basis word; 1, 2 uv ranges; 3 components, first weight, outfit map, skin map; then component scales and looks. */
export const TABLE = { scale: 4, look: 4 + 48, stride: 4 + 48 + 2 * MATS.length } as const;
const KC = 32, KF = 12;
/** The hall's baked light (hall/ambient.ts), as far as the men read it. */
export interface Room { tex: any[]; uMin: any; uSize: any; uN: any; /** Hall only: a second grid behind the first (hall/ambient.ts). */ uHalf?: any }
/**
 * The probes give what a surface gets from all sides; what a peak, a brow or a nose keeps away of it they cannot know, and an evenly dimmed face is a doll's.
 * So the part of the light that comes from one side (the windows, mostly) is told apart: its direction and strength are the gradient of the probe, and
 * from that direction each point of the face sees free or not (crewheads.py `sight`).
 */
const probe = (r: Room, pos: N): N[] => {
  const g = pos.sub(r.uMin).div(r.uSize).clamp(0, 1), q = g.mul(r.uN.sub(1)).add(.5).div(r.uN).mul(vec3(1, 1, r.uHalf ?? 1)).toVar(), p = r.tex.map((t) => (t as N).sample(q).level(0).toVar()); if (!r.uHalf) return p;
  // another hour (hall/hours.ts): the sky has another strength and colour, and the lamps come to it; the shares of the axes weigh as the light does
  const S = uSky as N, L = uLamp as N; p[0].mulAssign(S.x); p[1].mulAssign(S.y); p[2].mulAssign(S.z);
  If(L.x.greaterThan(0), () => { const l = q.add(vec3(0, 0, .5)).toVar(), c = (r.tex[1] as N).sample(l).level(0).mul(vec4(1, .6, .6, .6) /* the lamps hang in long rows and no man is black on his far side: the four numbers of a probe make more of one side than there is (estimate) */).toVar(), a = p[1].x.max(1e-6).toVar(), b = c.x.max(0).mul(L.y).toVar(); p[3].assign((p[3] as N).mul(a).add((r.tex[3] as N).sample(l).level(0).mul(b)).div(a.add(b))); p[0].addAssign(c.mul(L.x)); p[1].addAssign(c.mul(L.y)); p[2].addAssign(c.mul(L.z)); });
  return p;
};
const side = (p: N[]): N => p[0].yzw.mul(.2126).add(p[1].yzw.mul(.7152)).add(p[2].yzw.mul(.0722)).add(vec3(1e-6, 0, 0)).normalize();
/** Terms in the order of crewheads.py `sh3`. */
const sh3 = (d: N): N[] => { const x = d.x, y = d.y, z = d.z, xx = x.mul(x), yy = y.mul(y), zz = z.mul(z); return [float(.282095), y.mul(.488603), z.mul(.488603), x.mul(.488603), x.mul(y).mul(1.092548), y.mul(z).mul(1.092548), zz.mul(3).sub(1).mul(.315392), x.mul(z).mul(1.092548), xx.sub(yy).mul(.546274), y.mul(xx.mul(3).sub(yy)).mul(.590044), x.mul(y).mul(z).mul(2.890611), y.mul(zz.mul(5).sub(1)).mul(.457071), z.mul(zz.mul(5).sub(3)).mul(.373176), x.mul(zz.mul(5).sub(1)).mul(.457071), z.mul(xx.sub(yy)).mul(1.445306), x.mul(xx.sub(yy.mul(3))).mul(.590044)]; };
/** Layer of the fabrics that holds stains (R clouds, G strokes of wiping hands, B specks) and how often it lies over the outfit map. */
const STAINS = 6, SPREAD = 3.1;
/** Layer of the creases (creases.py), and the piece of cloth it shows (m). */
const CREASES = 7, CREASED = .5;

/** Middle colour of forearms and hands (linear; ARM_TONE in cast.ts, which the man's own tone is a multiple of). In the maps palm and fingers are 40 % darker and much redder than the face (red to blue 2.6 against 2.0 to 2.3, measured 29 December), and in the shade of the hall that came out as orange (F220): two thirds of the hue and a third of the darkness are taken back, veins, knuckles and nails stay (D484). */
const HAND = [.45, .275, .205] as const, LUM = vec3(.3, .6, .1), HAND_LUM = .3 * HAND[0] + .6 * HAND[1] + .1 * HAND[2];
export class CrowdMaterial extends THREE.MeshStandardNodeMaterial {
  /** Set before the first picture (index.ts); without it (test scene) there is no light of a hall. */
  room: Room | null = null;
  private wrapN!: N; private fuzzN!: N; private glossN!: N;
  constructor(b: CrowdBuffers, /** For proof only (tools/men_face.ts --vary). */ readonly maps: CrowdTextures, shadow: boolean) {
    super(); const t = maps; this.side = THREE.DoubleSide; (this as any).shadowSide = THREE.DoubleSide;
    const rowsOf = (a: THREE.StorageBufferAttribute, type: "uint" | "vec4", x?: THREE.DataTexture): N => {
      if (!x) return storage(a, type, a.count).toReadOnly();
      return { element: (i: N) => { const k = uint(i).toVar(), v = (textureLoad as N)(x, ivec2(int(k.mod(uint(TEXELS))), int(k.div(uint(TEXELS))))); return type === "uint" ? v.x : v; } };
    };
    const basis = rowsOf(b.basis, "uint", b.gl?.basis), pal = rowsOf(b.pal, "vec4", b.gl?.pal), tab = rowsOf(b.table, "vec4", b.gl?.table);
    const aPos = attribute("aPos", "vec4") as N, aNrm = attribute("aNrm", "vec4") as N, aUv = attribute("aUv", "vec2") as N, aUv2 = attribute("aUv2", "vec2") as N, aWi = attribute("aWi", "uvec4") as N, aWw = attribute("aWw", "vec4") as N, aMat = attribute("aMat", "uvec4") as N, inst = attribute("inst", "uvec4") as N;
    // On a tile GPU everything that travels from vertex to pixel is stored for every triangle: only uv, normal, occlusion and one
    // flat number (man, part, material) travel; what is constant over a man or a material is read again in the pixel.
    const vNa = varying(vec4(0), "vManN") as N, vUv = varying(vec4(0), "vManUv") as N, vKey = (varying(uint(0), "vManKey") as N).setInterpolation("flat", "either");
    const vSee = varying(float(1), "vManSee") as N;   // how free the way to the windows is, 0 to 1; under 0: not reckoned, the occlusion stands for it
    const wC = b.bones * 3, wP = wC + KC / 4 + 2, more = uint(KC + 8);   // face weights 8 to 11 lie behind the six rows from the place on (crowd.ts)
    this.positionNode = Fn(() => {
      const base = inst.x.mul(uint(b.stride)).toVar(), old = inst.y.mul(uint(b.stride)).toVar(), row = inst.z.mul(uint(TABLE.stride)).toVar(), T0 = tab.element(row).toVar(), T3 = tab.element(row.add(3)).toVar();
      const p = aPos.xyz.mul(T0.x).toVar(), q = p.toVar(), n = aNrm.xyz.toVar(), ao = aNrm.w.toVar(), vi = vertexIndex.sub(uint(T0.y)).toVar();
      if (!shadow) If(inst.w.greaterThan(uint(0)).and(vi.lessThan(uint(T0.z))), () => {
        const K = uint(T3.x).toVar(), w0 = uint(T3.y).toVar(), b0 = uint(T0.w).add(vi.mul(K).mul(2)).toVar();
        Loop({ start: uint(0), end: inst.w, type: "uint", condition: "<" }, ({ i }: any) => {
          const at = b0.add(uint(i).mul(2)).toVar(), s = tab.element(row.add(TABLE.scale).add(uint(i))).toVar(), k = w0.add(uint(i)).toVar(), r = k.div(4).add(wC).add(k.greaterThanEqual(more).select(uint(6), uint(0))).toVar(), m = k.mod(4).toVar();
          const w = pal.element(base.add(r)).element(m).toVar(), wp = pal.element(old.add(r)).element(m);
          const d = (unpackSnorm4x8 as N)(basis.element(at)).toVar(), e = (unpackSnorm4x8 as N)(basis.element(at.add(1)));
          p.addAssign(d.xyz.mul(s.x.mul(w))); q.addAssign(d.xyz.mul(s.x.mul(wp))); ao.addAssign(d.w.mul(s.z.mul(w))); n.addAssign(e.xyz.mul(s.y.mul(w)));
        });
      });
      // heads are made for one reference neck; the offset moves them to the neck of this body
      const off = pal.element(base.add(wP + 1)).xyz.mul(T3.y.greaterThan(.5).select(float(1), float(0))).toVar(); p.addAssign(off); q.addAssign(off);
      const rows = (from: N) => {
        const r = [vec4(0).toVar(), vec4(0).toVar(), vec4(0).toVar()];
        for (let j = 0; j < 4; j++) { const c = "xyzw"[j], o = from.add(uint(aWi[c]).mul(3)).toVar(); for (let a = 0; a < 3; a++) r[a].addAssign(pal.element(o.add(a)).mul(aWw[c])); }
        return r;
      };
      const M = rows(base), h = vec4(p, 1), at = pal.element(base.add(wP)).xyz;
      const nw = vec3(M[0].xyz.dot(n), M[1].xyz.dot(n), M[2].xyz.dot(n)).normalize(); (normalLocal as N).assign(nw);
      if (!shadow) {
        const U1 = tab.element(row.add(1)).toVar(), U2 = tab.element(row.add(2)).toVar();
        vNa.assign(vec4(nw, ao.clamp())); vUv.assign(vec4(aUv.mul(U1.zw).add(U1.xy), aUv2.mul(U2.zw).add(U2.xy)));
        vKey.assign(aMat.x.bitOr(inst.z.shiftLeft(uint(5))).bitOr(inst.x.shiftLeft(uint(16))));
        vSee.assign(-1); const room = this.room; if (room) If(inst.w.greaterThan(uint(0)).and(T3.y.greaterThan(.5)).and(vi.lessThan(uint(T0.z))), () => {
          const d = side(probe(room, vec3(M[0].dot(h), M[1].dot(h), M[2].dot(h)).add(at))).toVar(), l = M[0].xyz.mul(d.x).add(M[1].xyz.mul(d.y)).add(M[2].xyz.mul(d.z)).normalize().toVar(), Y = sh3(l), v0 = uint(T0.w).add(uint(T0.z).mul(uint(T3.x)).mul(2)).add(vi.mul(4)).toVar(), sum = float(0).toVar();
          for (let k = 0; k < 4; k++) sum.addAssign((unpackSnorm4x8 as N)(basis.element(v0.add(k))).dot(vec4(Y[4 * k], Y[4 * k + 1], Y[4 * k + 2], Y[4 * k + 3])));
          vSee.assign(sum.mul(3.6).clamp());
        });
        const P = rows(old), h0 = vec4(q, 1), at0 = pal.element(old.add(wP)).xyz; if (!b.gl) (positionPrevious as N).assign(vec3(P[0].dot(h0), P[1].dot(h0), P[2].dot(h0)).add(at0));
      }
      return vec3(M[0].dot(h), M[1].dot(h), M[2].dot(h)).add(at);
    })();
    if (shadow) { this.colorNode = vec4(0, 0, 0, 1); this.wrapN = vec3(0); this.fuzzN = vec3(0); this.glossN = float(1); return; }
    // Skin under cloth and cloth under cloth: only the depth goes back along the line of sight (packcrew.ts, `deep`), place and light stay
    this.vertexNode = Fn(() => {
      const c = (modelViewProjection as N).toVar(), k = float(aMat.y).mul(.001).div((positionView as N).length().max(.05)).toVar();
      c.z.addAssign((cameraProjectionMatrix as N).element(3).z.mul(k.add(1).reciprocal().sub(1))); return c;
    })();
    // ---- surface
    const id = int(vKey.bitAnd(uint(31))).toVar(), row = vKey.shiftRight(uint(5)).bitAnd(uint(2047)).mul(uint(TABLE.stride)).toVar(), man = vKey.shiftRight(uint(16)).mul(uint(b.stride)).toVar(), is = (n: string) => id.equal(MATS.indexOf(n));
    const T3 = tab.element(row.add(3)).toVar(), look = tab.element(row.add(TABLE.look).add(uint(id))).toVar(), vB = tab.element(row.add(TABLE.look + MATS.length).add(uint(id))).toVar();
    const tint = pal.element(man.add(wP + 2).add(id.equal(3).select(uint(0), id.equal(4).select(uint(1), id.equal(1).select(uint(3), uint(2)))))).toVar(), tinted = id.greaterThan(0).and(id.notEqual(2)).and(id.lessThan(9)).and(id.notEqual(6));
    const own = pal.element(man.add(wP + 1)).w.toVar(), vA = vec4(look.rgb.mul(tinted.select(tint.rgb, vec3(1))), look.w).toVar(), vL = vec4(T3.z, T3.w, tab.element(row.add(TABLE.look + MATS.indexOf("hair"))).x, tinted.select(tint.w, float(1))).toVar(), vAo = vNa.w;
    const uv = vUv.xy, uv2 = vUv.zw, skin = id.lessThan(2), head = is("head"), eye = is("eye"), hair = is("hair").or(is("brow")), cloth = vB.z.greaterThan(-.5), sewn = uv2.x.greaterThan(-.5);
    const lay = (v: N) => int(v.add(.5));
    const cH = (texture(t.head, uv) as N).depth(lay(vL.y)), nH = (texture(t.headN, uv) as N).depth(lay(vL.y)), cA = (texture(t.arm, uv) as N).depth(lay(vL.y)), nA = (texture(t.armN, uv) as N).depth(lay(vL.y));
    const m1 = (texture(t.mac, uv2) as N).depth(lay(vL.x)), m2 = (texture(t.mac2, uv2) as N).depth(lay(vL.x)), comb = uv2.x.greaterThan(-.5).select(uv2.mul(vec2(5, 1.6)), vec2(uv2.y.mul(.16).add(uv.x.mul(7.3)), uv.y.mul(.3).add(uv.x.mul(3.1)))),   // hair: across and along the hairs
      fab = (texture(t.fabrics, hair.select(comb, skin.select(uv.mul(head.select(vec2(18, 9), vec2(7, 7))), uv.div(vB.z.fract().max(.02))))) as N).depth(hair.select(int(STAINS), skin.select(int(3), int(vB.z.max(0)))));
    // the outfit map says where work soils this cut; what stain lies there, how large and how dark is the man's own
    const stain = (texture(t.fabrics, uv2.mul(vec2(own.greaterThan(.5).select(float(SPREAD), float(-SPREAD)), SPREAD)).add(vec2(own.mul(37.7).fract(), own.mul(91.3).fract()))) as N).depth(int(STAINS));
    const dist = (positionWorld as N).sub(cameraPosition).length();
    // hair: `uv2` runs across and along the hairs in metres. Streaks of 0.7, 2.4 and 8 mm; what is finer than the picture fades out
    const wide2 = is("hair").select((uv2 as N).fwidth().x, (uv2 as N).fwidth().y).toVar();
    const noise = (x: N, y: N): N => { const p = vec2(x, y), i = p.floor().toVar(), f = p.fract().toVar(), u = f.mul(f).mul(f.mul(-2).add(3)).toVar(), h = (a: number, b: number) => hash(i.x.add(a).mul(157).add(i.y.add(b).mul(4099))); return mix(mix(h(0, 0), h(1, 0), u.x), mix(h(0, 1), h(1, 1), u.x), u.y); };
    const seen = (mm: number): N => smoothstep(mm * .0011, mm * .0004, wide2);
    const streaks = Fn(() => { const o = vec3(.5).toVar(); If(is("hair"), () => { const x = uv2.x.add(noise(uv2.x.mul(40), uv2.y.mul(25)).mul(.0011)).toVar(), y = uv2.y; o.assign(vec3(mix(.5, noise(x.div(.0007), y.div(.014)), seen(.7)), mix(.5, noise(x.div(.0024).add(31), y.div(.024)), seen(2.4)), noise(x.div(.008).add(77), y.div(.05)))); }); return o; })().toVar();
    const hairRaw = tab.element(row.add(TABLE.look + MATS.indexOf("hair"))).rgb, mass = mix(float(1), float(.55), smoothstep(.09, .19, hairRaw.g)).toVar(), hairLook = hairRaw.mul(mass).toVar();   // light hair as a mass: gaps between the hairs are dark; without this a grey head in the sun was as bright as the skin (F118)
    // at the hairline of a head: how much hair (x), how much scalp under it (y), its streaks (z)
    const fringe = Fn(() => { const o = vec3(0, 0, 1).toVar(); If(head.and(uv2.x.lessThan(-1.02)), () => {
      const h = uv2.x.add(1).negate().mul(20).sub(6).toVar(), a = uv2.y.toVar(), lock = noise(a.div(.0045), h.mul(.12).add(5)).mul(4.5), lay = a.add(noise(a.mul(300), h.mul(.25)).mul(.0012)).toVar(), hairs = noise(lay.div(.00045), h.mul(.10)).mul(seen(.45)).add(noise(lay.div(.0011), h.mul(.16).add(9)).mul(seen(1.1)));
      const soft = smoothstep(-5, 8, h.add(lock).sub(2.2)).toVar(); o.x.assign(smoothstep(.18, .82, soft.add(hairs.sub(seen(.45).add(seen(1.1)).mul(.5)).mul(soft.mul(soft.oneMinus()).mul(2.4)))).mul(.96)); o.y.assign(smoothstep(-6, 4, h).mul(.7));
      o.z.assign(noise(lay.div(.0024).add(31), h.div(24)).mul(seen(2.4)).add(seen(2.4).oneMinus().mul(.5)).mul(.7).add(noise(lay.div(.008), h.div(50)).mul(.5)).add(.4)); }); return o; })().toVar();
    const S = Fn(() => {
      // eye: uv is the offset from the pupil in units of 12 mm. The white is no white: grey, shaded all round by the lids, a little pink in the corners. Whose eyes are brown, grey or blue his head decides
      const r = uv.length().mul(12), ang = uv.y.atan(uv.x), fib = hash(ang.mul(40).floor()).mul(.5).add(.65), kind = vL.y.mul(.618).fract(), tone = mix(mix(vec3(.050, .026, .013), vec3(.062, .052, .034), smoothstep(.36, .40, kind)), vec3(.062, .078, .088), smoothstep(.66, .70, kind));
      const iris = tone.mul(fib).mul(mix(1.5, .75, smoothstep(2., 5.4, r))).mul(smoothstep(5.9, 5.0, r).mul(.75).add(.25)), white = vec3(.27, .235, .205).mul(mix(vec3(1), vec3(.62, .45, .40), smoothstep(7.5, 12.5, r)));
      const ey = mix(iris, white, smoothstep(5.2, 6.3, r)).mul(smoothstep(1.75, 2.15, r).mul(.97).add(.03)).mul(smoothstep(.60, .02, uv.y).mul(.72).add(.28));   // the upper lid and its lashes shade the ball
      const c = vA.rgb.toVar(), rgh = vA.w.toVar();
      If(skin, () => { c.assign(mix(mix(cA.rgb, vec3(...HAND).mul(pow(cA.rgb.dot(LUM).div(HAND_LUM), .7)), .65).mul(vA.rgb), cH.rgb.mul(.84), head.select(1, 0))); rgh.assign(mix(nA.b.mul(.7).add(.30), nH.b.mul(.85).add(.13), head.select(1, 0))); // hairline: a soft fall from skin to hair with single fine hairs in it, in the colour and the streaks of the mass behind (D425)
        c.assign(mix(c, mix(vec3(.27, .165, .12), hairLook, .55), fringe.y)); c.assign(mix(c, hairLook.mul(.62).mul(fringe.z), fringe.x)); rgh.assign(mix(rgh, .75, fringe.x)); }).ElseIf(eye, () => { c.assign(ey); rgh.assign(mix(.07, .22, smoothstep(5.5, 7, r))); }).ElseIf(hair, () => { rgh.assign(.78); const t = streaks.dot(vec3(.36, .30, .34)).toVar(); If(is("hair"), () => { c.assign(vA.rgb.mul(mass).mul(.62).mul(mix(float(1), t.sub(.5).mul(3.0).add(1).max(.16), uv.x.mul(.7).add(.3))).mul(uv.y.mul(.5).add(.87))); rgh.assign(t.mul(-.2).add(.75)); }).Else(() => { c.assign(vA.rgb.mul(uv.x.mul(.7).add(.5)).mul(uv.y.mul(.4).add(.6)).mul(fab.g.mul(1.5).add(fab.r.mul(.5)).add(.55))); }); }).ElseIf(cloth, () => {
        c.mulAssign(fab.b.mul(1.5).add(.25)); // single threads are lost beyond arm's length: the slubs and streaks of the cloth, four times coarser, still show
        c.mulAssign((texture(t.fabrics, uv.yx.div(vB.z.fract().max(.02).mul(4.3))) as N).depth(int(vB.z.max(0))).b.sub(.5).mul(.9).add(1)); If(sewn, () => {
          const amount = vL.w, pale = smoothstep(.05, .16, c.dot(vec3(.3, .6, .1)).mul(m2.g).mul(2)).toVar(), place = m1.b.mul(1.5).clamp(), wear = m2.r, dirt = place.mul(stain.r.mul(1.4).add(.4)).mul(amount.mul(.95).add(.15)).toVar(); c.mulAssign(m2.g.mul(2)); const lum = c.dot(vec3(.3, .6, .1)); // light cloth goes dark where hands wipe; on dark cloth the same dirt is a pale, greasy film
          const grime = mix(vec3(.034, .028, .022), vec3(.082, .071, .058), smoothstep(.13, .05, lum)), on = dirt.mul(1.15).clamp(); c.assign(mix(c, mix(grime, c.mul(vec3(.42, .36, .29)), smoothstep(.05, .13, lum).mul(.4)), on.mul(pale.mul(-.12).add(.5)))); c.assign(mix(c, c.mul(1.5).add(.018), wear.mul(.45))); c.mulAssign(m2.b.mul(1.33).clamp(.4, 1.25)); rgh.subAssign(dirt.mul(.08)); const grease = smoothstep(.05, .30, place.mul(stain.r.mul(.55).add(stain.g.mul(.75))).mul(amount.add(.25)).add(stain.b.mul(.10).mul(amount)).add(fab.b.sub(.5).mul(.12))).mul(amount.min(1)); c.assign(mix(c, vec3(.020, .017, .014), grease.mul(pale.mul(-.44).add(.66)))); rgh.assign(mix(rgh, .62, grease.mul(.7))); rgh.subAssign(wear.mul(.10));
        }).ElseIf(is("cap"), () => { // the crown's eight panels meet at the button
          const rr = uv.length(), pn = uv.y.atan(uv.x).div(Math.PI / 4).fract().sub(.5).abs().mul(Math.PI / 4).mul(rr), on = smoothstep(.16, .14, rr); c.mulAssign(mix(float(1), smoothstep(.0002, .0016, pn).mul(.55).add(.45), on)); c.mulAssign(mix(1, 1.18, smoothstep(.006, .002, pn).mul(on))); c.mulAssign(fab.b.sub(.5).mul(.5).add(1));
        }).Else(() => { // boots, cap band: dust near the ground, scuffs from the weave
          const dust = uv2.x.add(1).negate().mul(.2 / 1).clamp(0, 1); c.assign(mix(vec3(.085, .076, .064), c, smoothstep(.0, .07, dust).mul(.45).add(.55))); rgh.addAssign(smoothstep(.10, .0, dust).mul(.2)); });
      });
      return vec4(c, rgh);
    })().toVar();
    const near = smoothstep(9, 2, dist);
    // creases of worn cloth, drawn near the visitor only; every man his own piece of them
    const slack = id.equal(3).select(float(1), id.equal(4).select(float(.7), id.equal(7).select(float(.75), id.equal(5).select(float(.45), float(0))))).mul(smoothstep(11, 4, dist)).toVar();
    const crease = Fn(() => { const o = vec3(.5).toVar(); If(slack.greaterThan(.01), () => { o.assign((texture(t.fabrics, uv.div(CREASED).add(vec2(own.mul(17.3).fract(), own.mul(53.9).fract()))) as N).depth(int(CREASES)).rgb); }); return o; })().toVar();
    // detail normal in a frame made from screen derivatives of position and uv
    const nrm = Fn(() => {
      const N0 = vNa.xyz.normalize().toVar(); N0.assign(hair.select(N0, frontFacing.select(N0, N0.negate())));
      const det = (coord: N, s: N) => { const dp1 = dFdx(positionWorld) as N, dp2 = dFdy(positionWorld) as N, d1 = dFdx(coord) as N, d2 = dFdy(coord) as N; const a = dp2.cross(N0), b2 = N0.cross(dp1); const T = a.mul(d1.x).add(b2.mul(d2.x)), B = a.mul(d1.y).add(b2.mul(d2.y)); const inv = max(T.dot(T), B.dot(B)).max(1e-20).inverseSqrt(); return T.mul(inv).mul(s.x).add(B.mul(inv).mul(s.y)); };
      const sHead = nH.xy.mul(2).sub(1), sArm = nA.xy.mul(2).sub(1), sFab = fab.xy.mul(2).sub(1).mul(vB.w).mul(near), sMac = m1.xy.mul(2).sub(1).mul(2.4);
      const cornea = eye.select(smoothstep(.56, .40, uv.length()).mul(.42), 0), grain = fab.xy.mul(2).sub(1).mul(smoothstep(2.4, .8, dist)).mul(.55);
      const dU = det(uv, eye.select(uv.div(uv.length().max(.01)).mul(smoothstep(0, .3, uv.length())).mul(cornea), skin.select(mix(sArm, sHead, head.select(1, 0)).mul(head.select(1.0, .85)).add(grain), cloth.select(sFab, vec2(0))))), dM = det(uv2, is("hair").select(vec2((streaks as N).dot(vec3(.45, .40, .55)).sub(.7).mul(1.3).mul(uv.x), 0), cloth.and(sewn).select(sMac, vec2(0))));
      const dC = det(uv, crease.xy.mul(2).sub(1).mul(slack).mul(.5));
      return N0.add(dU).add(dM).add(dC).normalize();
    })();
    this.colorNode = vec4(S.rgb.mul(crease.z.sub(.5).mul(slack).mul(.12).add(1)), 1); this.roughnessNode = S.w.sub(skin.select(fab.b.sub(.5).mul(.25), 0)).clamp(.05, 1); this.metalnessNode = is("metal").or(is("steel")).select(float(.9), float(0));
    this.normalNode = (transformDirection as N)(nrm, cameraViewMatrix); this.aoNode = vAo.mul(vAo).mul(.35).add(vAo.mul(.65)).mul(hair.select(uv.y.mul(.45).add(is("hair").select(float(.62), float(.55))), fringe.x.mul(-.27).add(1))).max(skin.select(.16, .36)); // cloth: in clips without a cloth simulation an armpit keeps the dark of a hanging arm; the true tenth percentile is about .3
    (this.userData as any).__defineGetter__("hallIrradiance", () => {
      const room = this.room; if (!room) return undefined;
      return Fn(() => {
        const n = (normalWorld as N).toVar(), p = probe(room, (positionWorld as N).add(n.mul(.12))), v = vec4(p[3].xyz.dot(n.mul(n)).add(1), n), E = max(vec3(p[0].dot(v), p[1].dot(v), p[2].dot(v)), 0).toVar(), d = side(p).toVar();
        const key = max(vec3(p[0].yzw.dot(d), p[1].yzw.dot(d), p[2].yzw.dot(d)), 0).mul(n.dot(d).max(0).mul(2)).min(E.mul(.92)), ao = this.aoNode as N, free = pow(vSee.max(.02), skin.select(vec3(.85, 1.02, 1.08), vec3(1))).div(max(ao, .16)).toVar();   // light that has gone through skin is red: so are the edges of its shadows
        return mix(E, E.sub(key).add(key.mul(free)), vSee.greaterThanEqual(0).select(float(1), float(0))).mul(uLight);
      })();
    });
    (this.userData as any).hallHollow = (this.aoNode as N).pow(.7);
    this.wrapN = mix(vec3(vB.y), vec3(.11, .05, .035), skin.select(1, 0)); this.fuzzN = S.rgb.mul(vB.x).add(vB.x.mul(.02)); this.glossN = cloth.and(id.lessThan(9).or(is("cap"))).select(float(.3), skin.select(mix(float(.5), float(.3), fringe.x), hair.select(float(.3), float(1)))); void roughness;
  }
  /** Threads shade each other: woven cloth throws back far less of a grazing light than a smooth coat of the same roughness. */
  override setupSpecular(b?: any): void { (MeshStandardNodeMaterialSetup as any).call(this, b); (specularColor as N).assign((specularColor as N).mul(this.glossN)); (specularColorBlended as N).assign((specularColorBlended as N).mul(this.glossN)); (specularF90 as N).assign(this.glossN); }
  override setupLightingModel(): any { return new ManLighting(this.wrapN, this.fuzzN); }
}
