// A waiting man turns his head to what he looks at (waits.ts): after the clip has set his bones, neck and head are turned on, each its share. Works on his own rows only, no three.js.
import { hyp } from "../core/hyp";
import { ARM_BONES, ARMS, NECK, NECK_BONES } from "./palm";
import { add, at, move, qmul, sub, turn, type Q } from "./reach";

/** Turn of the head against the trunk, as shown now (rad): to the side and down. */
export interface Gaze { yaw: number; pitch: number; /** The eyes are there at once, the head comes after: what his eyes turn on past the head, to his left and down (rad). */ eye: number; dip: number; /** Bearing of the visitor from the way his head points, and how far off he is (rad, m). */ to: number; far: number; /** Seconds since he last looked somewhere else by more than a little: then a man blinks. */ since: number; /** Where he looked. */ was: number;
  /** Where in his head his eyes must point to meet what he looks at, to his left and down (rad), and whether there is such a thing (0..1). */ sx: number; sy: number; sees: number;
  /** What he bears now, what he bore a moment ago, and how much he faces the windows (0..1). */ load: number; spent: number; light: number; /** Where in his breath he is (turns). */ breath: number }
export const gaze = (): Gaze => ({ yaw: 0, pitch: 0, eye: 0, dip: 0, to: 3, far: 99, since: 9, was: 0, sx: 0, sy: 0, sees: 0, load: 0, spent: 0, light: 0, breath: 0 });
/** Farthest the eyes turn in the head (rad; estimate, with comfort). */
const EYES = 0.5;
/** Farthest he turns his head by this (the clip adds its own), and how fast he goes there: two thirds of the way in this time (s). Estimates; a quick look round takes about half a second. */
export const SIDE = 1.05, DOWN = 0.42, UP = 0.12, TAU = 0.2;
/** Shares of the joints, from below. The lowest carries the collar: with an even share the collar went along like a shell and stood off the neck (D426). */
const SHARE = [0.05, 0.2, 0.75] as const;
const wrap = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

/** Moves the gaze on by dt; `to` = what he looks at (m, world), null = ahead. `eye`: height of his eyes. The steps are exact, so the rate of the pictures does not show. */
export function follow(g: Gaze, to: readonly [number, number, number] | null, x: number, z: number, eye: number, h: number, dt: number, fresh: boolean): void {
  let yaw = 0, pitch = 0; if (to) { const dx = to[0] - x, dz = to[2] - z, side = wrap(Math.atan2(dx, dz) - h); yaw = Math.max(-SIDE, Math.min(SIDE, side)); pitch = Math.max(-UP, Math.min(DOWN, 0.75 * Math.atan2(eye - to[1], hyp(dx, dz)))); if (Math.abs(side) > 2.5) yaw = pitch = 0; }
  if (Math.abs(yaw - g.was) > 0.25) { g.since = 0; g.was = yaw; } else g.since += dt;
  const k = fresh ? 1 : 1 - Math.exp(-dt / TAU); g.yaw += (yaw - g.yaw) * k; g.pitch += (pitch - g.pitch) * k; if (Math.abs(g.yaw) + Math.abs(g.pitch) < 1e-3 && !to) g.yaw = g.pitch = 0;
  g.eye = Math.max(-EYES, Math.min(EYES, yaw - g.yaw)); g.dip = Math.max(-0.3, Math.min(EYES, pitch - g.pitch));
}
/** `rows`: his first number in the palette, `h`: his facing. */
export function face(D: Float32Array, rows: number, body: string, g: Gaze, h: number): void {
  if (!g.yaw && !g.pitch) return; const J = NECK[body], c = Math.cos(h + g.yaw), s = Math.sin(h + g.yaw); let q: Q = [0, 0, 0, 1], from = at(D, rows + NECK_BONES[0] * 12, J[0]), to = from;
  for (let i = 0; i < 3; i++) {
    const r = rows + NECK_BONES[i] * 12, a = (g.yaw * SHARE[i]) / 2, b = (g.pitch * SHARE[i]) / 2, y: Q = [0, Math.sin(a), 0, Math.cos(a)], p: Q = [c * Math.sin(b), 0, -s * Math.sin(b), Math.cos(b)]; q = qmul(p, qmul(y, q));
    const next = i < 2 ? at(D, r, J[i + 1]) : null, bone = i < 2 ? rows + NECK_BONES[i + 1] * 12 : 0, joint = i < 2 ? at(D, bone, J[i + 1]) : null; move(D, r, q, from, to);
    if (next && joint) { to = add(to, turn(q, sub(next, from))); from = joint; }
  }
}
/** After the head is turned: where the visitor stands for him. `rows`: his first number in the palette. */
export function visitor(D: Float32Array, rows: number, g: Gaze, dx: number, dz: number, far: number): void { const r = rows + NECK_BONES[2] * 12; g.to = wrap(Math.atan2(dx, dz) - Math.atan2(D[r + 2], D[r + 10])); g.far = far; }
const frac = (x: number): number => x - Math.floor(x), noise = (n: number, k: number): number => frac(Math.sin(n * 127.1 + k * 311.7) * 43758.5453);
/**
 * A man at work looks up now and then: for about a second to a man near him or to the next car, then back to his hands. When and whom follows from his number and the time.
 * Not while he walks or has a part in his hands, and never at the visitor: if whoever he would look at stands in that direction, he stays with his work. Times are estimates.
 */
export function glance(n: number, t: number, p: { id: string; x: number; y: number; z: number; heading: number }, men: readonly { id: string; x: number; y: number; z: number }[], cars: readonly { x: number; z: number }[], eye: { x: number; z: number }): readonly [number, number, number] | null {
  const every = 8 + 7 * noise(n, 1), k = Math.floor(t / every + noise(n, 2)), at = frac(t / every + noise(n, 2)) * every, from = 1 + (every - 4) * noise(n, k + 3), long = 0.8 + 0.8 * noise(n, k + 4); if (at < from || at > from + long) return null;
  const side = (x: number, z: number): number => wrap(Math.atan2(x - p.x, z - p.z) - p.heading), him = wrap(Math.atan2(eye.x - p.x, eye.z - p.z) - p.heading), free = (x: number, z: number): boolean => { const s = side(x, z); return Math.abs(s) < 1.35 && Math.abs(wrap(s - him)) > 0.3; };
  let best: readonly [number, number, number] | null = null, d = 6;
  if (noise(n, k + 5) < 0.6) for (const q of men) { if (q.id === p.id) continue; const e = hyp(q.x - p.x, q.z - p.z); if (e > 0.6 && e < d && free(q.x, q.z)) { d = e; best = [q.x, q.y + 1.5, q.z]; } }
  if (!best) { d = 9; for (const c of cars) { const e = hyp(c.x - p.x, c.z - p.z); if (e > 1.6 && e < d && free(c.x, c.z)) { d = e; best = [c.x, 0.9, c.z]; } } }
  return best;
}
/** How far his eyes go (rad): beside, up, down. Estimates. */
const REACH = { side: 0.5, up: 0.2, down: 0.5 } as const, EYE = [0, 0.095, 0.075] as const, MIDDLE = [0, 0.04, 0] as const;
/**
 * After all bones are set: where his eyes must point so that the look lands. `to` = what he looks at (m, world); "hands" = the hand he works with, null = nothing.
 * It counts in the next picture. Between two things the eyes jump, they do not swim; what lies past the reach of the eyes is not looked at.
 */
export function eyes(D: Float32Array, rows: number, body: string, g: Gaze, place: { x: number; y: number; z: number }, to: readonly [number, number, number] | "hands" | null, dt: number, fresh: boolean): void {
  const h = rows + NECK_BONES[2] * 12, J = NECK[body][2], e = at(D, h, [J[0] + EYE[0], J[1] + EYE[1], J[2] + EYE[2]]); let x = 0, y = 0, ok = 0;
  if (to) {
    const p = to === "hands" ? at(D, rows + ARM_BONES.R.hand * 12, ARMS[body].R.palm) : ([to[0] - place.x, to[1] - place.y, to[2] - place.z] as const), d = sub(p as any, e), own = [0, 1, 2].map((c) => D[h + c] * d[0] + D[h + 4 + c] * d[1] + D[h + 8 + c] * d[2]);
    const a = Math.atan2(own[0], own[2]), b = Math.atan2(-own[1], hyp(own[0], own[2])); if (Math.abs(a) < 1.2 && b < 1.3) { x = Math.max(-REACH.side, Math.min(REACH.side, a)); y = Math.max(-REACH.up, Math.min(REACH.down, b)); ok = 1; }
  }
  const k = fresh ? 1 : 1 - Math.exp(-dt / 0.03); g.sees += (ok - g.sees) * k; if (ok) { g.sx += (x - g.sx) * k; g.sy += (y - g.sy) * k; }
}
/** What he bears goes into the face within a fifth of a second and out of it over two; the breath is held under the load and quick after it. */
export function strain(g: Gaze, n: number, load: number, dt: number, fresh: boolean): void {
  if (fresh) { g.load = load; g.spent = load; g.breath = 7 * noise(n, 9); }
  g.load += (load - g.load) * (1 - Math.exp(-dt / 0.18)); g.spent = Math.max(g.load, g.spent * Math.exp(-dt / 1.6)); g.breath += (dt / (3.3 + 1.6 * noise(n, 8))) * (1 + 1.1 * g.spent) * (1 - 0.8 * g.load);
}
/** Breath: breast and belly go forward, the shoulders up. In over two fifths of the time, out over the rest. Sizes are estimates, larger than of a man at rest: these men work. */
export function breathe(D: Float32Array, rows: number, bones: number, g: Gaze): void {
  const u = frac(g.breath), x = ((u < 0.4 ? 0.5 - 0.5 * Math.cos((Math.PI * u) / 0.4) : 0.5 + 0.5 * Math.cos((Math.PI * (u - 0.4)) / 0.6)) * (0.75 + 0.5 * g.spent) - 0.35) * (1 - 0.8 * Math.max(g.load, 0.7 * g.spent));   // small under a load and just after it: his chest is at the part then
  for (const [b, k] of [[2, 0.02], [3, 0.036], [4, 0.036]]) for (let c = 0; c < 3; c++) { const o = rows + b * 12 + c * 4, m = D[o + 2]; D[o + 3] += m * k * x * 0.1; D[o + 2] = m * (1 + k * x); }
  for (const s of [ARM_BONES.L, ARM_BONES.R]) for (const [a, b] of [[s.clav, s.hand], s.fingers]) for (let i = a; i <= b; i++) D[rows + i * 12 + 7] += 0.006 * x;
  D[rows + (bones - 1) * 12 + 7] += 0.006 * x; for (const b of NECK_BONES) D[rows + b * 12 + 7] += 0.0025 * x;
}
