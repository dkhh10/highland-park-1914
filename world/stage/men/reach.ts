// Hands on the part (D259): after the clip has set a man's bones for this frame, his arms are turned so that his palms lie where the part
// has its grips. Two bones per arm, solved from the rows of the palette, so size, build, lean and lift are in it already. The clip still does the
// body; this takes up the rest (his size, the drift of the car). Works on his own rows only, no three.js.
import { hyp, hyp3 } from "../core/hyp";
import { ARMS, ARM_BONES, type Arm, type V3 } from "./palm";

export interface Aim { /** Under the middle of the palm, and the ways palm and fingers point, all from the man's place (m). */ p: V3; out: V3; fingers: V3; /** 0..1: how much of the way from the clip's hand to this one. */ w: number; /** Instead of a grip: the clip's own hand, moved by this much and turned as it is (work on a nut that drifts past). */ shift?: V3 }
export type Q = [number, number, number, number]; type V = [number, number, number];

export const sub = (a: V3, b: V3): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a: V3, b: V3, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a: V3): number => hyp3(a[0], a[1], a[2]);
export const cross = (a: V3, b: V3): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a: V3): V => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const qmul = (a: Q, b: Q): Q => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const turn = (q: Q, v: V3): V => { const u: V = [q[0], q[1], q[2]], t = cross(u, v); return add(add(v, t, 2 * q[3]), cross(u, t), 2); };
/** The shortest turn that takes a to b (unit vectors). */
export function arc(a: V3, b: V3): Q {
  const d = dot(a, b); if (d < -0.9999) { const c = unit(cross(a, Math.abs(a[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0])); return [c[0], c[1], c[2], 0]; }
  const c = cross(a, b), s = Math.sqrt((1 + d) * 2); return [c[0] / s, c[1] / s, c[2] / s, s / 2];
}
/** A share of a turn, the short way round. */
function share(q: Q, k: number): Q {
  const s = q[3] < 0 ? -1 : 1, h = Math.acos(Math.min(1, q[3] * s)), n = Math.sin(h); if (n < 1e-6) return [0, 0, 0, 1];
  const f = (Math.sin(h * k) / n) * s; return [q[0] * f, q[1] * f, q[2] * f, Math.cos(h * k)];
}
/** The turn from one hand (fingers, palm) to another. */
function between(f0: V3, o0: V3, f1: V3, o1: V3): Q {
  const a = unit(f0), b = unit(f1), q = arc(a, b), o = turn(q, o0), A = unit(add(o, b, -dot(o, b))), B = unit(add(o1, b, -dot(o1, b)));
  const ang = Math.atan2(dot(cross(A, B), b), dot(A, B)), s = Math.sin(ang / 2); return qmul([b[0] * s, b[1] * s, b[2] * s, Math.cos(ang / 2)], q);
}
/** Turn of `q` about the axis `f`. */
const twist = (q: Q, f: V3): Q => { const d = q[0] * f[0] + q[1] * f[1] + q[2] * f[2], l = hyp(d, q[3]) || 1; return [(f[0] * d) / l, (f[1] * d) / l, (f[2] * d) / l, q[3] / l]; };

/** Rows of one man: point and direction through a bone. */
export const at = (D: Float32Array, r: number, v: V3): V => [D[r] * v[0] + D[r + 1] * v[1] + D[r + 2] * v[2] + D[r + 3], D[r + 4] * v[0] + D[r + 5] * v[1] + D[r + 6] * v[2] + D[r + 7], D[r + 8] * v[0] + D[r + 9] * v[1] + D[r + 10] * v[2] + D[r + 11]];
const along = (D: Float32Array, r: number, v: V3): V => [D[r] * v[0] + D[r + 1] * v[1] + D[r + 2] * v[2], D[r + 4] * v[0] + D[r + 5] * v[1] + D[r + 6] * v[2], D[r + 8] * v[0] + D[r + 9] * v[1] + D[r + 10] * v[2]];
/** Turns a bone by q, taking the point `from` to `to`. */
export function move(D: Float32Array, r: number, q: Q, from: V3, to: V3): void {
  for (let c = 0; c < 4; c++) { const w = c === 3 ? 1 : 0, v = turn(q, [D[r + c] - w * from[0], D[r + 4 + c] - w * from[1], D[r + 8 + c] - w * from[2]]); D[r + c] = v[0] + w * to[0]; D[r + 4 + c] = v[1] + w * to[1]; D[r + 8 + c] = v[2] + w * to[2]; }
}
/** Middle of his palm, from the man's place (m). */
export const palmOf = (D: Float32Array, rows: number, body: string, side: "L" | "R"): V => at(D, rows + ARM_BONES[side].hand * 12, ARMS[body][side].palm);

/** What the solution had to do: metres from the clip's palm to the grip, metres the arm was too short, degrees the wrist is bent against the forearm. */
export interface Done { far: number; short: number; wrist: number }
/** Shoulder, elbow, wrist, palm as the clip has them, the turn of the hand, and where the wrist should be. */
function plan(D: Float32Array, rows: number, body: string, side: "L" | "R", aim: Aim) {
  const B = ARM_BONES[side], A: Arm = ARMS[body][side], r = (b: number): number => rows + b * 12;
  const S = at(D, r(B.upper), A.shoulder), E = at(D, r(B.upper), A.elbow), W = at(D, r(B.hand), A.wrist), P = at(D, r(B.hand), A.palm), to = aim.shift ? add(P, aim.shift) : aim.p;
  const h: Q = aim.shift ? [0, 0, 0, 1] : share(between(along(D, r(B.hand), A.fingers), along(D, r(B.hand), A.out), aim.fingers, aim.out), aim.w);
  return { S, E, W, h, far: len(sub(to, P)), want: sub(add(P, sub(to, P), aim.w), turn(h, sub(P, W))), a: len(sub(E, S)), b: len(sub(W, E)) };
}
/** Arms are straight at this share of their length; beyond it a man leans. */
const FULL = 0.985;
/** What he leaned in the last picture (m sideways per m of height). He leans as soon as a hand needs it, but comes up again only in BACK seconds: when a hand lets go, his trunk sprang back by 9 cm between two pictures. Estimate. */
export interface Rest { x: number; z: number }
const BACK = 0.15;
/** How far (m, level) he must lean at the shoulders so that both arms reach; he bends to it with his whole body, the feet stay. */
export function lean(D: Float32Array, rows: number, bones: number, body: string, aims: { L: Aim | null; R: Aim | null }, most = 0.14, rest: Rest | null = null, dt = 0): number {
  let sum = 0, tx = 0, tz = 0; const tilt = (x: number, z: number): void => { tx += x; tz += z; for (let j = rows; j < rows + bones * 12; j += 12) for (let e = j; e < j + 4; e++) { D[e] += x * D[e + 4]; D[e + 8] += z * D[e + 4]; } };
  for (let i = 0; i < 2; i++) {
    let x = 0, z = 0, y = 1;
    for (const side of ["L", "R"] as const) {
      const g = aims[side]; if (!g || g.w <= 0) continue; const q = plan(D, rows, body, side, g), v = sub(q.want, q.S), d = len(v), miss = d - (q.a + q.b) * FULL, flat = hyp(v[0], v[2]); if (miss <= 0 || flat < 0.02) continue;
      const k = Math.min(flat, (miss * d) / flat) / flat; if (hyp(v[0], v[2]) * k > hyp(x, z)) { x = v[0] * k; z = v[2] * k; y = q.S[1]; }
    }
    const l = hyp(x, z), k = l > most - sum ? (most - sum) / (l || 1) : 1; if (l * k < 0.0005) break; sum += l * k;
    tilt((x * k) / y, (z * k) / y);
  }
  if (rest) { const k = Math.exp(-dt / BACK), x = rest.x * k, z = rest.z * k; if (hyp(x, z) > hyp(tx, tz)) tilt(x - tx, z - tz); rest.x = tx; rest.z = tz; }
  return sum;
}
/** By how much (m) his hips have to go down so that his arms reach these grips, when he leans by `give` at the shoulders as well. */
export function stoop(D: Float32Array, rows: number, body: string, aims: { L: Aim | null; R: Aim | null }, give = 0.08): number {
  let down = 0;
  for (const side of ["L", "R"] as const) { const g = aims[side]; if (!g || g.shift || g.w < 1) continue; const q = plan(D, rows, body, side, g), v = sub(q.want, q.S), l = (q.a + q.b) * FULL, flat = Math.max(0, hyp(v[0], v[2]) - give); down = Math.max(down, -v[1] - Math.sqrt(Math.max(0, l * l - flat * flat))); }
  return down;
}
/** How high (m, from where his root is now) his trunk may go so that his arms still reach their grips with a lean of `give` at the shoulders. */
export function reachUp(D: Float32Array, rows: number, body: string, aims: { L: Aim | null; R: Aim | null }, give = 0.05): number {
  let top = Infinity;
  for (const side of ["L", "R"] as const) {
    const g = aims[side]; if (!g || g.shift || g.w <= 0) continue; const q = plan(D, rows, body, side, g), v = sub(q.want, q.S), l = (q.a + q.b) * FULL, flat = Math.max(0, hyp(v[0], v[2]) - give);
    top = Math.min(top, v[1] + Math.sqrt(Math.max(0, l * l - flat * flat)));
  }
  return top;
}
/** `rows`: index of the man's first number in the palette. The tool lies in the right hand and goes with it. */
export function reach(D: Float32Array, rows: number, body: string, side: "L" | "R", aim: Aim, tool = -1): Done {
  const B = ARM_BONES[side], A: Arm = ARMS[body][side], r = (b: number): number => rows + b * 12;
  if (aim.w <= 0) return { far: 0, short: 0, wrist: 0 };
  const { S, E, W, h, far, want, a, b } = plan(D, rows, body, side, aim), sw = sub(want, S), full = len(sw), d = Math.max(Math.abs(a - b) + 0.01, Math.min((a + b) * 0.998, full)), n = unit(sw);
  const W1 = add(S, n, d), x = (d * d + a * a - b * b) / (2 * d), y = Math.sqrt(Math.max(0, a * a - x * x));
  // the elbow stays on the side where the clip has it
  const e = turn(arc(unit(sub(W, S)), n), sub(E, S)); let pole = add(e, n, -dot(e, n)); if (len(pole) < 0.01) pole = add([0, -1, 0], n, n[1]);
  const E1 = add(add(S, n, x), unit(pole), y);
  const up = arc(unit(sub(E, S)), unit(sub(E1, S))), f0 = unit(sub(W, E)), f1 = unit(sub(W1, E1)), fore = arc(f0, f1), rest = qmul(h, [-fore[0], -fore[1], -fore[2], fore[3]]), tw = twist(rest, f1);
  move(D, r(B.upper), up, S, S);
  // the turn of the hand about the forearm is spread over it, or the sleeve is wrung like a cloth
  move(D, r(B.fore), qmul(share(tw, 0.3), fore), E, E1); move(D, r(B.foreb), qmul(share(tw, 0.75), fore), E, E1);
  move(D, r(B.hand), h, W, W1); for (let i = B.fingers[0]; i <= B.fingers[1]; i++) move(D, r(i), h, W, W1);
  if (tool >= 0) move(D, r(tool), h, W, W1);
  const hand = unit(along(D, r(B.hand), A.fingers)); return { far, short: Math.max(0, full - d), wrist: (Math.acos(Math.max(-1, Math.min(1, dot(hand, f1)))) * 180) / Math.PI };
}
