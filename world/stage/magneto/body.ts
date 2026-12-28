// The trunk of a man at the magneto line and his arms to his hands. Own postures (docs/decisions.md D394): the legs come from a clip of the pool, the back keeps
// the stoop of the job and goes further only as far as an arm would be too short; the elbow swings to where the wrist is least bent.
import { ARM_BONES, ARMS } from "../men/palm";
import { reach, type Done } from "../men/reach";
import { JOINTS, PARENT } from "./joints";
import { about, add, bendFingers, cross, dot, hold, len, mix, mm, mul, palmFor, restPoint, sub, unit, mv, wristAt, N, type Bends, type M, type Side, type V } from "./hand";
import type { Aim } from "./jobs";

const under = (root: number): number[] => { const o = [root]; for (let i = root + 1; i < PARENT.length; i++) if (o.includes(PARENT[i])) o.push(i); return o; };
const SPINE = [1, 2, 3, 4].map(under), NECK = [5, 6, 7].map(under);
const at = (D: Float32Array, r: number, v: readonly number[]): V => [D[r] * v[0] + D[r + 1] * v[1] + D[r + 2] * v[2] + D[r + 3], D[r + 4] * v[0] + D[r + 5] * v[1] + D[r + 6] * v[2] + D[r + 7], D[r + 8] * v[0] + D[r + 9] * v[1] + D[r + 10] * v[2] + D[r + 11]];
function rotate(D: Float32Array, rows: number, bones: number[], R: M, c: V): void { for (const b of bones) { const r = rows + b * 12; for (let i = 0; i < 4; i++) { const v = mv(R, [D[r + i] - (i === 3 ? c[0] : 0), D[r + 4 + i] - (i === 3 ? c[1] : 0), D[r + 8 + i] - (i === 3 ? c[2] : 0)]); D[r + i] = v[0] + (i === 3 ? c[0] : 0); D[r + 4 + i] = v[1] + (i === 3 ? c[1] : 0); D[r + 8 + i] = v[2] + (i === 3 ? c[2] : 0); } } }

/** Bends between two holds. */
export function bends(body: string, side: Side, a: Aim): { b: Bends; at: V } { const h = hold(body, side, a.hold); if (a.k >= 1) return h; const g = hold(body, side, a.was), b: Bends = []; for (let i = 0; i < N; i++) b.push(g.b[i] + (h.b[i] - g.b[i]) * a.k); return { b, at: mix(g.at, h.at, a.k) }; }
/** How much of the way to his hands the head turns; the eyes do the rest (estimate). */
const GAZE = 0.4;
export interface Solved { L: Done & { tcp: V }; R: Done & { tcp: V }; pitch: number }
/** Trunk: bend, turn and side bend (rad) that bring both shoulders within an arm of the wrists, and otherwise leave the back at `stoop` and turned to the calm middle of the hands. A fixed number of steps from one start, so that it changes as smoothly as the hands do. */
function trunk(joints: V[], shoulders: V[], wrists: V[], most: number, calm: V, stoop: number, limits: [number, number]): V {
  const at = (v: V): V[] => { let j = joints, s = shoulders; const R = mm(about([0, 1, 0], v[1] / 4), mm(about([0, 0, 1], v[2] / 4), about([1, 0, 0], v[0] / 4))); for (let i = 0; i < 4; i++) { const c = j[i], go = (p: V): V => add(mv(R, sub(p, c)), c); j = j.map((p, n) => (n > i ? go(p) : p)); s = s.map(go); } return s; };
  const rest = (v: V): number[] => { const s = at(v), d = s.map((p, i) => len(sub(p, wrists[i]))), over = (x: number): number => { const e = x - most; return e > 0.03 ? e : e < -0.03 ? 0 : ((e + 0.03) ** 2) / 0.12; }; return [6 * over(d[0]), 6 * over(d[1]), 0.25 * (v[0] - stoop), 0.12 * (v[1] - calm[0] * 0.7), 0.3 * v[2], 1.5 * Math.max(0, v[0] - limits[1]), 1.5 * Math.min(0, v[0] - limits[0]), 1.5 * Math.max(0, Math.abs(v[1]) - 0.5), 1.5 * Math.max(0, Math.abs(v[2]) - 0.25)]; };
  const v: V = [stoop, 0, 0]; for (let n = 0; n < 9; n++) {
    const r = rest(v), J = [0, 1, 2].map((i) => { const w = [...v] as V; w[i] += 1e-3; return rest(w).map((x, q) => (x - r[q]) / 1e-3); }), A = J.map((x, i) => J.map((y, j) => x.reduce((z, q, m) => z + q * y[m], 0) + (i === j ? 2e-3 : 0))), g = J.map((x) => x.reduce((z, q, m) => z + q * r[m], 0));
    const c = cross(A[1] as V, A[2] as V), det = dot(A[0] as V, c), inv = [c, cross(A[2] as V, A[0] as V), cross(A[0] as V, A[1] as V)]; for (let i = 0; i < 3; i++) v[i] -= Math.max(-0.35, Math.min(0.35, (inv[0][i] * g[0] + inv[1][i] * g[1] + inv[2][i] * g[2]) / det));
  }
  return v;
}
/** Swings the elbow about the line from shoulder to wrist: away from a wrist bent further than a wrist goes and out of the ribs, else as the clip has it. A soft choice between all swings, so that it does not flip. */
function elbow(D: Float32Array, rows: number, body: string, s: Side, w: V, f: V): void {
  const B = ARM_BONES[s], A = ARMS[body][s], S = at(D, rows + B.upper * 12, A.shoulder), E = at(D, rows + B.upper * 12, A.elbow), W = at(D, rows + B.hand * 12, A.wrist), a = len(sub(E, S)), b = len(sub(W, E)), d = Math.min((a + b) * 0.998, len(sub(w, S))), n = unit(sub(w, S)), n0 = unit(sub(W, S)), x = (d * d + a * a - b * b) / (2 * d), y = Math.sqrt(Math.max(0, a * a - x * x));
  const ax = cross(n0, n), l = len(ax), e = l > 1e-6 ? mv(about(mul(ax, 1 / l), Math.atan2(l, dot(n0, n))), sub(E, S)) : sub(E, S), pole = unit(add(e, n, -dot(e, n))), sg = s === "L" ? 1 : -1; let sum = 0, best = 0;
  for (let q = -1.9; q <= 1.91; q += 0.1) { const at1 = add(add(S, n, x), mv(about(n, q), pole), y), bend = Math.acos(Math.max(-1, Math.min(1, dot(unit(sub(w, at1)), f)))), c = (Math.max(0, bend - 0.6) / 0.35) ** 2 + (q / 1.6) ** 2 + (Math.max(0, 0.24 - sg * at1[0]) / 0.06) ** 2 + (Math.max(0, at1[1] - S[1] + 0.08) / 0.08) ** 2, k = Math.exp(-c * 1.5); sum += k; best += k * q; }
  if (sum > 1e-30) rotate(D, rows, under(B.upper), about(n0, best / sum), S);
}
/** `aims`: now; `calm`: the middle of both hands over the last and next half second, which the back follows. All in the man's own axes, heading 0. */
export function work(D: Float32Array, rows: number, body: string, aims: Record<Side, Aim>, calm: V, stoop: number, limits: [number, number]): Solved {
  const J = JOINTS[body], sides = ["L", "R"] as const, long = len(sub([...ARMS[body].L.elbow] as V, [...ARMS[body].L.shoulder] as V)) + len(sub([...ARMS[body].L.wrist] as V, [...ARMS[body].L.elbow] as V));
  // where each wrist has to be, exactly as reach() puts it
  const wrists = sides.map((s): V => { const a = aims[s], g = bends(body, s, a), n = unit(add(a.n, a.f, -dot(a.n, a.f))); return palmFor(s, sub(g.at, wristAt(body, s)), a.p, a.f, n); });
  const v = trunk([1, 2, 3, 4].map((i) => at(D, rows + i * 12, J[i])), sides.map((s) => at(D, rows + ARM_BONES[s].upper * 12, ARMS[body][s].shoulder)), wrists, long * 0.95 + 0.045, calm, stoop, limits), pitch = v[0];
  SPINE.forEach((bones, i) => rotate(D, rows, bones, mm(about([0, 1, 0], v[1] / 4), mm(about([0, 0, 1], v[2] / 4), about([1, 0, 0], pitch / 4))), at(D, rows + (i + 1) * 12, J[i + 1])));
  // he looks at his hands
  for (let i = 0; i < 3; i++) { const r = rows + 7 * 12, eye = at(D, r, [J[7][0], J[7][1] + 0.08, J[7][2] + 0.09]), look = unit([D[r + 2], D[r + 6], D[r + 10]]), want = unit(sub(calm, eye)), down = unit(mix(look, want, GAZE)), ax = cross(look, down), l = len(ax); if (l < 1e-4) break; const ang = Math.min(0.5, Math.asin(Math.min(1, l)) * [0.33, 0.5, 1][i]); rotate(D, rows, NECK[i], about(mul(ax, 1 / l), ang), at(D, rows + (5 + i) * 12, J[5 + i])); }
  // shoulders go with a far hand
  const out = { pitch } as Solved;
  for (const s of ["L", "R"] as const) {
    const a = aims[s], g = bends(body, s, a), f = a.f, n = unit(add(a.n, f, -dot(a.n, f))), p = palmFor(s, g.at, a.p, f, n), sh = at(D, rows + ARM_BONES[s].upper * 12, ARMS[body][s].shoulder), w = wrists[s === "L" ? 0 : 1], far = len(sub(w, sh)), max = long * 0.95;
    if (far > max) { const go = mul(unit(sub(w, sh)), Math.min(0.07, far - max)), c = at(D, rows + ARM_BONES[s].clav * 12, J[ARM_BONES[s].clav]), was = sub(sh, c), now = sub(add(sh, go), c), x = cross(was, now), l = len(x); if (l > 1e-6) rotate(D, rows, under(ARM_BONES[s].clav), about(mul(x, 1 / l), Math.asin(Math.min(1, l / len(was) / len(now)))), c); }
    elbow(D, rows, body, s, w, f);
    const d = reach(D, rows, body, s, { p, out: n, fingers: f, w: 1 }); bendFingers(D, rows, body, s, g.b); out[s] = { ...d, tcp: at(D, rows + ARM_BONES[s].hand * 12, restPoint(body, s, g.at)) };
  }
  return out;
}
/** Turns a man's rows about the vertical through his place. */
export function heading(D: Float32Array, rows: number, bones: number, a: number): void { rotate(D, rows, Array.from({ length: bones }, (_, i) => i), about([0, 1, 0], a), [0, 0, 0]); }
