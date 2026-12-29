// The light of the scene, worked out in the materials themselves: the sun of the hall has no part in it. Sky before sunrise, brightest low in the east, the lamps along the wall, the lit windows of the shops, and cold mist.
// Units are those of the hall (1 = 6,000 lux), but the eye of the page adapts, so only the relations count. All values are estimates by eye.
import * as THREE from "three/webgpu";
import * as TSL from "three/tsl";
import { FAR_EAST, LAMP, MIST, WALL } from "./place";
type N = any;
const { Fn, float, vec3, vec4, mrt, output, mix, smoothstep, max, exp, hash, positionWorld, cameraPosition, uniform } = TSL as any;
export const uTime: N = uniform(0), uBefore: N = uniform(0), uMist: N = uniform(MIST[1]);
export const SKY = { zenith: [.022, .040, .082], mid: [.075, .112, .170], low: [.37, .315, .30], west: [.05, .075, .125] } as const, LAMPLIGHT = [1.0, .62, .32] as const, WINDOW = [1.0, .55, .21] as const, SNOW = [.74, .78, .84] as const;
const v = (c: readonly number[], k = 1): N => vec3(c[0] * k, c[1] * k, c[2] * k);
/** What the sky shows in a direction. */
export const sky = (d: N): N => { const up = d.y.max(0), east = d.x.mul(.5).add(.5), low = mix(v(SKY.west), v(SKY.low), smoothstep(.45, 1, east)), band = mix(low, v(SKY.mid), smoothstep(.0, .20, up)); return mix(band, v(SKY.zenith), smoothstep(.12, .75, up)); };
/** Mist: what lies between the eye and a point; thicker near the ground of the far street, where breath and coal smoke hang. */
export const mist = (c: N, P: N = positionWorld): N => { const r = P.sub(cameraPosition), l = r.length(), d = r.div(l), k = exp(l.mul(uMist.negate()).add(.07).min(0)); return mix(sky(vec3(d.x, d.y.abs().mul(.6).add(.015), d.z)).mul(.42).add(v([.082, .096, .120])), c, k); };
/** One value of noise over the plane, 0 to 1. */
export const noise = Fn(([p]: [N]) => { const i = p.floor().toVar(), f = p.fract().toVar(), u = f.mul(f).mul(f.mul(-2).add(3)).toVar(), h = (a: number, b: number): N => hash(i.x.add(a).add(4096).mul(157).add(i.y.add(b).add(4096).mul(4099))); return mix(mix(h(0, 0), h(1, 0), u.x), mix(h(0, 1), h(1, 1), u.x), u.y); });
/** Light that reaches a point (over pi), for a surface that looks along n. `deep`: how far (m) it lies under the hats of a standing crowd; `free`: how much of the sky the man himself leaves open. */
export const lit = (P: N, n: N, free: N, deep: N): N => {
  const x = P.x.sub(FAR_EAST), above = exp(deep.max(0).mul(-1.9)), side = exp(deep.max(0).mul(-3.2));
  // the sky: from above, and the band in the east from the side, which only heads and shoulders see
  const up = n.y.mul(.5).add(.5), dome = mix(v([.030, .036, .047]), v(SKY.mid, .85), up).mul(above), east = n.x.mul(.80).add(n.y.mul(.36)).add(n.z.mul(.30)), dawn = v(SKY.low, .92).mul(east.add(.22).div(1.22).max(0).pow(1.5)).mul(side);
  let sum: N = dome.add(dawn).mul(free);
  // the two lamps on the wall next to the point, and those of the gate
  const lamp = (L: N, power: number): N => { const r = L.sub(P), d2 = r.dot(r), l = r.div(d2.sqrt()), hang = exp(deep.max(0).mul(-.95).div(l.y.max(.12))); return v(LAMPLIGHT, power).mul(n.dot(l).add(.18).div(1.18).max(0)).mul(hang).div(d2.add(.6)); };
  const at = x.sub(LAMP.first).div(LAMP.every).floor().max(0).mul(LAMP.every).add(LAMP.first + FAR_EAST); for (const k of [0, 1]) sum = sum.add(lamp(vec3(at.add(k * LAMP.every), LAMP.y, LAMP.z), 1.9).mul(free.mul(.5).add(.5)));
  // windows of the works: a wide wall of light in the north
  const z = P.z.max(.3); sum = sum.add(v(WINDOW, .105).mul(n.z.negate().mul(.75).add(.25).max(0)).mul(exp(z.mul(-.16))).mul(exp(deep.max(0).mul(-1.6))).mul(free).mul(smoothstep(-14, 2, x)));
  return sum;
};
export const gateLamps = (P: N, n: N, free: N, deep: N, posts: readonly number[], y: number): N => { let s: N = vec3(0); for (const z of posts) { const r = vec3(FAR_EAST, y, z).sub(P), d2 = r.dot(r), l = r.div(d2.sqrt()); s = s.add(v(LAMPLIGHT, 1.05).mul(n.dot(l).add(.2).div(1.2).max(0)).mul(exp(deep.max(0).mul(-.8).div(l.y.max(.15)))).div(d2.add(.7))); } return s.mul(free.mul(.6).add(.4)); };
/** Windows of the shops: which are lit, and how unevenly. `u`: along the wall (m), `y`: height (m). */
export const windows = Fn(([u, y]: [N, N]) => {
  const bay = u.div(WALL.bay).floor(), s = y.div(WALL.storey).floor(), h = hash(bay.add(s.mul(131)).add(977)), fx = u.div(WALL.bay).fract().mul(WALL.bay), fy = y.sub(s.mul(WALL.storey));
  const W = WALL.bay - WALL.pier, cell = float(W / 12), gx = fx.sub(WALL.pier / 2).div(cell), gy = fy.sub(WALL.sill).div((WALL.head - WALL.sill) / 6), blur = max(u.fwidth(), y.fwidth()), bar = (g: N, size: number, w: number): N => { const e = g.fract().sub(.5).abs().mul(-1).add(.5).mul(size), b = blur.mul(.7).add(.001); return mix(smoothstep(w, float(w).add(b), e), float(1 - (2 * w) / size), smoothstep(size * .25, size * .6, blur)); };
  const pane = hash(gx.floor().add(gy.floor().mul(37)).add(bay.mul(911)).add(s.mul(53))), glow = mix(float(.28), float(1), fy.sub(WALL.sill).div(WALL.head - WALL.sill).clamp()).mul(pane.mul(.35).add(.8)), on = h.greaterThan(.16).select(h.mul(.7).add(.45), float(.05));
  const lampAt = fx.sub(WALL.bay * .5).abs().mul(.55).add(fy.sub(WALL.head - .35).abs()), hung = smoothstep(1.1, .1, lampAt).mul(.9).add(.55); return v(WINDOW, .40).mul(on).mul(glow).mul(hung).mul(bar(gx, W / 12, .016)).mul(bar(gy, (WALL.head - WALL.sill) / 6, .016)).add(v([.010, .014, .022]));
});
/** Breath, flakes and the glow of lamps lie over the picture and leave the record of what is behind them as it is: its way since the last picture, its normal, its light. With a way of their own in it the smoothing over time took the men behind for something else and showed them in coarse squares. */
export function veil(m: THREE.Material): void { const none = vec4(0, 0, 0, 0); (m as any).mrtNode = mrt({ velocity: none, gbuf: none, ambient: vec4(0, 0, 0, m.blending === THREE.AdditiveBlending ? 0 : output.a) }); if (m.blending !== THREE.NormalBlending) return; m.blending = THREE.CustomBlending; m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor; }
