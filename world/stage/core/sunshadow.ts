// Shadow of the morning sun. Every sun ray that reaches the floor has passed the window wall, so
// seen from the sun the lit part of the hall is a band only 3 m high. The shadow maps are fitted to
// that band: a near one along the visitor (36 m, about 9 mm per texel) and a far one for the whole
// wall and the street. Penumbras follow from the distance to the caster (sun disc 0.53 degrees).

import * as THREE from "three/webgpu";
import * as TSL from "three/tsl";
import { HALL, JOHN_R, FT } from "./plan";
import { SHADOW_LAYER } from "./pool";
import { uBulb } from "../hall/sky";

const { Fn, If, Loop, float, int, ivec2, vec2, vec3, vec4, uniform, texture, positionWorld, screenCoordinate, interleavedGradientNoise, select } = TSL as any;
const W = THREE as any;

const CLEAR = JOHN_R.clearHeight * FT;
/** Sun outside over sun behind the glass (hall_light.md section 3: 10 against 7). */
const OUTSIDE = 10 / 7;
/** By lamplight no sun comes in, and the near map looks straight down from under the shades instead: how high everything stands, for the shadows of the lamps (hall/lamps.ts). Middle and width across the hall, height (m). */
export const DOWN = { x: 245.3, w: 7.4, y: 3.15 };
/** Looks for a caster at so many places: with six, a thin shadow was found or missed from pixel to pixel. */
const SEEK = 10;
/** Width of the one map of the plain path (m), and the share of the window wall that is glass: the sun's mean where no map reaches (estimate). */
const PLAIN = 60, GLASS = 0.55;
const DOWN_ = new THREE.Vector3(0, 1, 0);
const TAN = Math.tan((0.53 / 2) * (Math.PI / 180));

export const uNoise = uniform(0);
export const uSun = uniform(new THREE.Vector3(0.667, 0.475, 0.574));
const uWall = uniform(HALL.maxX);

interface Map { light: THREE.Object3D & { target: THREE.Object3D; shadow: any; castShadow: boolean }; node: any; w: number; h: number; range: number; texel: number; every: number; depth: THREE.DepthTexture; matrix: any }

class FixedShadowNode extends (W.ShadowNode as { new (l: unknown, s: unknown): any }) {
  static get type() { return "FixedShadowNode"; }
  depthTex!: THREE.DepthTexture;
  setupRenderTarget(shadow: any, builder: any) {
    const r = super.setupRenderTarget(shadow, builder);
    r.depthTexture.dispose();
    r.shadowMap.depthTexture = this.depthTex;
    this.depthTex.compareFunction = THREE.LessEqualCompare;
    return { shadowMap: r.shadowMap, depthTexture: this.depthTex };
  }
}

/** 1 where a point inside the hall can be reached by a ray through the window wall at all. */
export const gate = (p: any): any => {
  const y = p.y.add(uWall.sub(p.x).max(0).mul(uSun.y).div(uSun.x));
  return y.lessThan(CLEAR + 0.05).and(y.greaterThan(-0.1));
};

export class SunShadowNode extends (W.ShadowBaseNode as { new (l: unknown): any }) {
  static get type() { return "SunShadowNode"; }
  readonly maps: Map[] = [];
  private frame = 0;
  private lastZ = 1e9;
  private readonly up = new THREE.Vector3();
  /** `plain`: one map and a small fixed filter, for the path without temporal passes (WebGL2). */
  constructor(private readonly sunLight: THREE.DirectionalLight, private readonly view: THREE.Camera, high: boolean, private readonly plain = false, private readonly system: THREE.CoordinateSystem = THREE.WebGPUCoordinateSystem) {
    super(sunLight);
    if (plain) { this.add(PLAIN, 3.7, 2048, 256, 40, 2, 5); return; }
    const k = high ? 1 : 0.5;
    this.add(36, 3.7, 4096 * k, 512, 40, 1, high ? 12 : 6);
    this.add(210, 13, 4096 * k, 1024 * k, 60, 9, high ? 8 : 4);
  }
  private add(w: number, h: number, px: number, py: number, range: number, every: number, taps: number): void {
    const light = new THREE.Object3D() as Map["light"];
    light.target = new THREE.Object3D();
    light.castShadow = true;
    const shadow = (this.sunLight.shadow as any).clone();
    shadow.mapSize.set(px, py);
    const cam = shadow.camera as THREE.OrthographicCamera;
    Object.assign(cam, { left: -w / 2, right: w / 2, top: h / 2, bottom: -h / 2, near: 0, far: range });
    cam.updateProjectionMatrix();
    cam.layers.enable(SHADOW_LAYER);
    shadow.bias = 0;
    shadow.normalBias = 0.012;
    shadow.autoUpdate = false;
    shadow.radius = 1;
    light.shadow = shadow;
    const depth = new THREE.DepthTexture(px, py);
    depth.name = "SunShadow";
    if (this.plain) depth.minFilter = depth.magFilter = THREE.LinearFilter;
    shadow.filterNode = this.plain ? this.few(range, w, h, px, py) : this.filter(range, w, h, px, py, taps);
    const node = new FixedShadowNode(light, shadow) as any;
    node.depthTex = depth;
    this.maps.push({ light, node, w, h, range, texel: Math.max(w / px, h / py), every, depth, matrix: uniform(shadow.matrix) });
  }
  private few(range: number, w: number, h: number, px: number, py: number) {
    const bias = (1.6 * Math.max(w / px, h / py) + 0.006) / range;
    return ({ depthTexture, shadowCoord }: any) => {
      const at = (x: number, y: number) => texture(depthTexture, shadowCoord.xy.add(vec2(x / px, y / py))).compare(shadowCoord.z.sub(bias));
      return at(-0.7, -1).add(at(0.7, -1)).add(at(-0.7, 1)).add(at(0.7, 1)).add(at(0, 0)).mul(0.2);
    };
  }
  private filter(range: number, w: number, h: number, px: number, py: number, taps: number) {
    return ({ depthTexture, shadowCoord }: any) => Fn(() => {
      const uvz = vec3(shadowCoord).toVar();
      // never finer than the map: a sliver narrower than a texel would stand as a row of dashes
      const texel = Math.max(w / px, h / py), least = texel * (texel < 0.02 ? 1.2 : 0.8);
      const bias = float((1.6 * Math.max(w / px, h / py) + 0.004) / range);
      const z = uvz.z.sub(bias);
      const phi = interleavedGradientNoise(screenCoordinate.xy.add(uNoise.mul(5.588238))).mul(Math.PI * 2).toVar();
      const spot = (i: any, n: number) => { const r = i.add(0.5).div(n).sqrt(), a = i.mul(2.399963).add(phi); return vec2(a.cos(), a.sin()).mul(r); };
      // distance to what blocks the sun, from a few raw depths around the point
      const size = vec2(px, py), search = vec2(0.045 / w, 0.045 / h);
      const sum = float(0).toVar(), n = float(0).toVar();
      Loop({ start: int(0), end: int(SEEK), type: "int", condition: "<" }, ({ i }: any) => {
        const d = texture(depthTexture).load(ivec2(uvz.xy.add(spot(float(i), SEEK).mul(search)).mul(size).clamp(vec2(0), size.sub(1)))).r;
        If(d.lessThan(z), () => { sum.addAssign(d); n.addAssign(1); });
      });
      const lit = float(1).toVar();
      If(n.greaterThan(0), () => {
        const gap = z.sub(sum.div(n)).mul(range).max(0);
        const rad = gap.mul(TAN).clamp(least, Math.max(0.045, least));
        const r2 = vec2(rad.div(w), rad.div(h));
        const acc = float(0).toVar();
        Loop({ start: int(0), end: int(taps), type: "int", condition: "<" }, ({ i }: any) => {
          acc.addAssign(texture(depthTexture, uvz.xy.add(spot(float(i), taps).mul(r2))).compare(z));
        });
        lit.assign(acc.div(taps));
      });
      return lit;
    })();
  }

  setup(builder: any) {
    return Fn(() => {
      (this as any).setupShadowPosition(builder);
      const p = positionWorld, lit = float(0).toVar("sunLit");
      const inside = p.x.lessThan(uWall.add(0.2));
      If(inside.not().or(gate(p)), () => {
        const q = this.maps[0].matrix.mul(vec4(p, 1)).xyz;
        const near = q.x.greaterThan(0.004).and(q.x.lessThan(0.996)).and(q.y.greaterThan(0.01)).and(q.y.lessThan(0.99));
        If(near, () => { lit.assign(this.maps[0].node); }).Else(() => { lit.assign(this.plain ? select(inside, float(GLASS), float(1)) : this.maps[1].node); });
      });
      return vec3(lit.mul(select(inside, float(1), float(OUTSIDE))));
    })();
  }
  /** place() does the work; the base class would write a warning to the console in every frame. */
  updateBefore(): void {}
  build(builder: any, ...rest: any[]) {
    builder.addSequentialNode(this);
    return super.build(builder, ...rest);
  }

  /** Places both maps; call once per frame before rendering. */
  place(force = false): void {
    const lamps = uBulb.value.x > 0 && !this.plain, sun = uSun.value as THREE.Vector3;
    this.maps.forEach((m, i) => {
    const down = lamps && i === 0, d = down ? DOWN_ : sun;
    this.up.set(-d.y, d.x, 0).normalize();
    const right = new THREE.Vector3().crossVectors(this.up, d).normalize();
    const f = new THREE.Vector3();
    this.view.getWorldDirection(f);
    const e = this.view.matrixWorld.elements, cz = e[14] + f.z * 9;
      if (!m.light.parent) this.sunLight.parent!.add(m.light, m.light.target);
      // the middle of the band: at the wall between floor and soffit; the street hangs below it
      const c = new THREE.Vector3(HALL.maxX, CLEAR / 2, i === 0 ? Math.max(HALL.northZ + m.w / 2 - 3, Math.min(HALL.southZ - m.w / 2 + 3, cz)) : (HALL.southZ + HALL.northZ) / 2);
      if (i === 1) c.addScaledVector(this.up, -(m.h - 3.7) / 2);
      if (down) c.set(DOWN.x, 0, c.z);
      const cam = m.light.shadow.camera as THREE.OrthographicCamera, half = down ? DOWN.w / 2 : m.h / 2; if (cam.top !== half) { cam.top = half; cam.bottom = -half; cam.updateProjectionMatrix(); }
      // whole texels only, or edges crawl when the visitor walks
      const tx = m.w / m.node.shadow.mapSize.x, ty = 2 * half / m.node.shadow.mapSize.y;
      const u = c.dot(right), v = c.dot(this.up);
      c.addScaledVector(right, Math.round(u / tx) * tx - u).addScaledVector(this.up, Math.round(v / ty) * ty - v);
      m.light.position.copy(c).addScaledVector(d, down ? DOWN.y : i === 0 ? 7 : 28);
      m.light.target.position.copy(c);
      m.light.updateMatrixWorld(); m.light.target.updateMatrixWorld();
      const s = m.light.shadow;
      s.camera.up.copy(this.up);
      s.camera.coordinateSystem = this.system;
      // the near map is drawn for every picture: when it kept every third time what it had, whoever walked in the sun lay in the shadow of where he had been one picture before, in one of three pictures (F222). The far one holds
      // what stands or creeps farther off than men throw shadows (men/index.ts): every ninth picture, which costs less in all than taking turns
      // (the plain path draws its one map every second frame, and at once after a jump)
      const jump = this.plain && Math.abs(cz - this.lastZ) > 3, due = this.frame % m.every === 0;
      if (force || jump || due) { this.lastZ = cz; s.updateMatrices(m.light); s.needsUpdate = true; }
    });
    this.frame++;
  }
}
