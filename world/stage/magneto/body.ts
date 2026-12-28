// The trunk of a man at the magneto line and his arms to his hands. Own postures (docs/decisions.md D394): the legs come from a clip of the pool, the back bends
// until both shoulders stand a working arm's length from what the hands do, so a low rail stoops him and a high one lets him stand.
import { ARM_BONES, ARMS } from "../men/palm";
import { reach, type Done } from "../men/reach";
import { JOINTS, PARENT } from "./joints";
import { about, add, bendFingers, cross, dot, hold, len, mix, mm, mul, palmFor, restPoint, sub, unit, mv, N, type Bends, type M, type Side, type V } from "./hand";
import type { Aim } from "./jobs";

const under = (root: number): number[] => { const o = [root]; for (let i = root + 1; i < PARENT.length; i++) if (o.includes(PARENT[i])) o.push(i); return o; };
const SPINE = [1, 2, 3, 4].map(under), NECK = [5, 6, 7].map(under);
const at = (D: Float32Array, r: number, v: readonly number[]): V => [D[r] * v[0] + D[r + 1] * v[1] + D[r + 2] * v[2] + D[r + 3], D[r + 4] * v[0] + D[r + 5] * v[1] + D[r + 6] * v[2] + D[r + 7], D[r + 8] * v[0] + D[r + 9] * v[1] + D[r + 10] * v[2] + D[r + 11]];
function rotate(D: Float32Array, rows: number, bones: number[], R: M, c: V): void { for (const b of bones) { const r = rows + b * 12; for (let i = 0; i < 4; i++) { const v = mv(R, [D[r + i] - (i === 3 ? c[0] : 0), D[r + 4 + i] - (i === 3 ? c[1] : 0), D[r + 8 + i] - (i === 3 ? c[2] : 0)]); D[r + i] = v[0] + (i === 3 ? c[0] : 0); D[r + 4 + i] = v[1] + (i === 3 ? c[1] : 0); D[r + 8 + i] = v[2] + (i === 3 ? c[2] : 0); } } }

/** Bends between two holds. */
export function bends(body: string, side: Side, a: Aim): { b: Bends; at: V } { const h = hold(body, side, a.hold); if (a.k >= 1) return h; const g = hold(body, side, a.was), b: Bends = []; for (let i = 0; i < N; i++) b.push(g.b[i] + (h.b[i] - g.b[i]) * a.k); return { b, at: mix(g.at, h.at, a.k) }; }
export interface Solved { L: Done & { tcp: V }; R: Done & { tcp: V }; pitch: number }
/** `aims`: now; `calm`: the middle of both hands over the last and next half second, which the back follows. All in the man's own axes, heading 0. */
export function work(D: Float32Array, rows: number, body: string, aims: Record<Side, Aim>, calm: V, arm: number, limits: [number, number]): Solved {
  const J = JOINTS[body], mid = (): V => mul(add(at(D, rows + 9 * 12, ARMS[body].L.shoulder), at(D, rows + 33 * 12, ARMS[body].R.shoulder)), 0.5);
  // how far must the back bend: shoulders on a circle about the hips, `arm` from the hands
  const hip = at(D, rows + 12, J[2]), s0 = mid(), flat: V = [0, s0[1] - hip[1], s0[2] - hip[2]]; let pitch = 0, best = Infinity;
  for (let a = limits[0]; a <= limits[1]; a += 0.01) { const c = Math.cos(a), s = Math.sin(a), y = hip[1] + flat[1] * c - flat[2] * s, z = hip[2] + flat[2] * c + flat[1] * s, e = Math.abs(Math.hypot(y - calm[1], z - calm[2]) - arm) + Math.abs(a) * 0.004; if (e < best) { best = e; pitch = a; } }
  const turn = Math.max(-0.3, Math.min(0.3, calm[0] * 0.7)), side = Math.max(-0.16, Math.min(0.16, -calm[0] * 0.35));
  SPINE.forEach((bones, i) => rotate(D, rows, bones, mm(about([0, 1, 0], turn / 4), mm(about([0, 0, 1], side / 4), about([1, 0, 0], pitch / 4))), at(D, rows + (i + 1) * 12, J[i + 1])));
  // he looks at his hands
  for (let i = 0; i < 3; i++) { const r = rows + 7 * 12, eye = at(D, r, [J[7][0], J[7][1] + 0.08, J[7][2] + 0.09]), look = unit([D[r + 2], D[r + 6], D[r + 10]]), want = unit(sub(calm, eye)), down = unit(mix(look, want, 0.8)), ax = cross(look, down), l = len(ax); if (l < 1e-4) break; const ang = Math.min(0.5, Math.asin(Math.min(1, l)) * [0.33, 0.5, 1][i]); rotate(D, rows, NECK[i], about(mul(ax, 1 / l), ang), at(D, rows + (5 + i) * 12, J[5 + i])); }
  // shoulders go with a far hand
  const out = { pitch } as Solved;
  for (const s of ["L", "R"] as const) {
    const a = aims[s], g = bends(body, s, a), f = a.f, n = unit(add(a.n, f, -dot(a.n, f))), p = palmFor(s, g.at, a.p, f, n), sh = at(D, rows + ARM_BONES[s].upper * 12, ARMS[body][s].shoulder), far = len(sub(p, sh)), max = (len(sub([...ARMS[body][s].elbow] as V, [...ARMS[body][s].shoulder] as V)) + len(sub([...ARMS[body][s].wrist] as V, [...ARMS[body][s].elbow] as V))) * 0.93;
    if (far > max) { const go = mul(unit(sub(p, sh)), Math.min(0.07, far - max)), c = at(D, rows + ARM_BONES[s].clav * 12, J[ARM_BONES[s].clav]), was = sub(sh, c), now = sub(add(sh, go), c), x = cross(was, now), l = len(x); if (l > 1e-6) rotate(D, rows, under(ARM_BONES[s].clav), about(mul(x, 1 / l), Math.asin(Math.min(1, l / len(was) / len(now)))), c); }
    const d = reach(D, rows, body, s, { p, out: n, fingers: f, w: 1 }); bendFingers(D, rows, body, s, g.b); out[s] = { ...d, tcp: at(D, rows + ARM_BONES[s].hand * 12, restPoint(body, s, g.at)) };
  }
  return out;
}
/** Turns a man's rows about the vertical through his place. */
export function heading(D: Float32Array, rows: number, bones: number, a: number): void { rotate(D, rows, Array.from({ length: bones }, (_, i) => i), about([0, 1, 0], a), [0, 0, 0]); }
