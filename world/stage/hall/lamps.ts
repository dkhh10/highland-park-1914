// The light in the hanging lamps, for the evening of the story's day (hours.ts). The lamps themselves hang in both years and are part of the kit (kit.py, lamp); by day they are not lit
// (docs/research/air_and_lamps.md). Drawn only while they burn: the bulb, and the white inside of its shade.
import * as THREE from "three/webgpu";
import * as TSL from "three/tsl";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { uNoise } from "../core/sunshadow";
import { uBulb, uLight } from "./sky";
const { attribute, Loop, If, abs, clamp, texture, ivec2, vec4, interleavedGradientNoise, screenCoordinate, vec2, vec3, float, int, dot, floor, max, mod, smoothstep, step, select } = TSL as any;

/** They hang in three rows, one every ten feet (layout.json, lamp and lamp_high; lamps.test.ts holds this to it): the row at the windows short, over the line. x of that row, way to the next, z of the first and way to the next, number; height of the light. */
export const ROWS = { x: 245.556, dx: 7.6809, y: 2.524, dy: 3.048, n: 76, high: 3.31, low: 2.45 } as const;
/** No lamp at the hoistways: in the third row three of every twenty are missing. */
export const hangs = (row: number, i: number): boolean => row >= 0 && row < 3 && i >= 0 && i < ROWS.n && !(row === 2 && i >= 18 && i <= 60 && (i - 18) % 20 < 3);
const there = (r: any, i: any) => step(-0.5, r).mul(step(r, 2.5)).mul(step(-0.5, i)).mul(step(i, ROWS.n - 0.5)).mul(select(r.greaterThan(1.5).and(i.greaterThan(17.5)).and(i.lessThan(60.5)).and(mod(i.sub(18), 20).lessThan(2.5)), 0, 1));
/** Strength in a direction c = cosine from straight down, for one unit of light: a white dome over a bulb sends most of it down and nothing sideways (estimate). `pools`: on the floor the edge is drawn harder and the light weaker than that, a choice of the picture: the floor falls into dark between the lamps and the men stand out from it. */
const shade = (c: any, pools: boolean) => c.mul(c).mul(0.85).mul(pools ? smoothstep(0.8, 0.99, c).mul(0.45) : smoothstep(0.55, 0.95, c));
/**
 * Share of the way to a lamp that is free, from the map that looks straight down (core/sunshadow.ts): what stands there is taken as solid from its top down to the floor,
 * on a man himself for `deep` m only, or he would lie in the shadow of his own cap down to the shoes (estimate). Five places on the way, one of them in something is enough, others in every frame; above 1.95 m nothing stands.
 */
const clear = (c: Casters, pos: any, L: any, j: any, deep: number): any => {
  const far = float(1.95).sub(pos.y).div(L.y.max(0.2)).clamp(0, 2.6), size = vec2(...c.px); let gone: any = float(0);
  for (let k = 0; k < 5; k++) {
    const q = c.matrix.mul(vec4(pos.add(L.mul(far.mul(j.add(k * 0.618).fract().add(k).div(5)).add(0.05))), 1)).xyz.toVar();
    const gap = q.z.sub(texture(c.depth).load(ivec2(clamp(vec2(q.x, q.y.oneMinus()), 0, 0.999).mul(size))).r).mul(c.range);
    gone = gone.add(smoothstep(0.02, 0.05, gap).mul(smoothstep(deep + 0.1, deep - 0.1, gap)).mul(step(abs(q.x.sub(0.5)), 0.496)).mul(step(abs(q.y.sub(0.5)), 0.496)));
  }
  return gone.min(1).oneMinus();
};
export interface Casters { matrix: any; depth: THREE.DepthTexture; range: number; px: [number, number] }
/** Light straight from the lamps round a place: x falls on a surface with normal n, y comes back along `refl` from one of roughness r. Of the two nearest rows the four nearest each. */
export const underLamps = (pos: any, n: any, refl: any, r: any, casters: Casters | null, deep: number, pools: boolean): any => {
  const j = interleavedGradientNoise(screenCoordinate.xy.add(uNoise.mul(5.588238))).toVar();
  const row = floor(float(ROWS.x).sub(pos.x).div(ROWS.dx)).toVar(), at = floor(pos.z.negate().sub(ROWS.y).div(ROWS.dy)).sub(1).toVar(), out = vec2(0).toVar(), a = r.mul(r).max(0.05).toVar(), s = float(0.5).div(a.mul(a)).toVar();
  Loop({ start: int(0), end: int(8), type: "int", condition: "<" }, ({ i }: any) => {
    const k = row.add(float(i.div(int(4)))).toVar(), m = at.add(float(i.mod(int(4)))).toVar();
    const L = vec3(float(ROWS.x).sub(k.mul(ROWS.dx)), select(k.lessThan(0.5), ROWS.high, ROWS.low), m.mul(ROWS.dy).add(ROWS.y).negate()).sub(pos).toVar(), d2 = dot(L, L).max(0.09).toVar(); L.mulAssign(d2.inverseSqrt());
    const I = shade(L.y.max(0), pools).mul(there(k, m)).div(d2).toVar();
    if (casters) If(I.greaterThan(0.0005), () => { I.mulAssign(clear(casters, pos.add(n.mul(0.03)), L, j, deep)); });
    out.addAssign(vec2(I.mul(dot(n, L).max(0)), I.mul(dot(refl, L).max(1e-4).pow(s)).mul(s.add(1).div(2 * Math.PI))));
  });
  return out;
};
/** The lamps in a black pane: a spot where the ray from `pos` along `d` (into the room) passes near one. */
export const inPane = (pos: any, d: any): any => {
  let sum: any = float(0);
  for (const k of [0, 1]) {
    const t = pos.x.sub(ROWS.x - k * ROWS.dx).div(max(d.x.negate(), 0.02)), z = pos.z.add(d.z.mul(t)).negate(), y = pos.y.add(d.y.mul(t)), i = floor(z.sub(ROWS.y).div(ROWS.dy).add(0.5));
    const off = vec2(z.sub(i.mul(ROWS.dy).add(ROWS.y)).mul(max(d.x.negate(), 0.2)), y.sub((k ? ROWS.low : ROWS.high) + 0.03).mul(1.6)).length();
    sum = sum.add(smoothstep(0.19, 0.06, off).add(off.div(0.3).pow(2).negate().exp().mul(0.12)).mul(there(float(k), i)));
  }
  return sum;
};

/** rows: x, y (plant), height of the block on the soffit, turn, size, length, -, seed, cord (m), as in layout.json. */
export function lampLights(rows: number[][]): THREE.Object3D {
  const lit = (g: THREE.BufferGeometry, v: number): THREE.BufferGeometry => { g.deleteAttribute("uv"); g.setAttribute("lit", new THREE.Float32BufferAttribute(new Float32Array(g.getAttribute("position").count).fill(v), 1)); return g; };
  // brightness as a share of the light the lamp gives: a disc of 0.12 m that sends out all of it; the bulb in it is three times as bright: as far as the picture can show it (estimate)
  const g = mergeGeometries([lit(new THREE.SphereGeometry(0.031, 12, 8).scale(1, 1.6, 1).translate(0, -0.138, 0), 9), lit(new THREE.CylinderGeometry(0.03, 0.166, 0.085, 24, 1, true).translate(0, -0.102, 0), 3)]);
  const m = new THREE.MeshBasicNodeMaterial({ name: "hall_lamplight", side: THREE.DoubleSide }); m.colorNode = uBulb.mul(attribute("lit", "float")).mul(uLight);
  const o = new THREE.InstancedMesh(g, m, rows.length), M = new THREE.Matrix4(); rows.forEach((r, i) => o.setMatrixAt(i, M.makeScale(1, r[5], 1).setPosition(r[0], r[2] - r[8] * r[5], -r[1]))); o.name = "lamplight"; o.frustumCulled = false; o.visible = false; return o;
}
