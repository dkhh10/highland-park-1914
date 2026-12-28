// A waiting man turns his head to what he looks at (waits.ts): after the clip has set his bones, neck and head are turned on, each its share. Works on his own rows only, no three.js.
import { NECK, NECK_BONES } from "./palm";
import { add, at, move, qmul, sub, turn, type Q } from "./reach";

/** Turn of the head against the trunk, as shown now (rad): to the side and down. */
export interface Gaze { yaw: number; pitch: number; /** The eyes are there at once, the head comes after: what his eyes turn on past the head, to his left and down (rad). */ eye: number; dip: number; /** Bearing of the visitor from the way his head points, and how far off he is (rad, m). */ to: number; far: number; /** Seconds since he last looked somewhere else by more than a little: then a man blinks. */ since: number; /** Where he looked. */ was: number }
export const gaze = (): Gaze => ({ yaw: 0, pitch: 0, eye: 0, dip: 0, to: 3, far: 99, since: 9, was: 0 });
/** Farthest the eyes turn in the head (rad; estimate, with comfort). */
const EYES = 0.5;
/** Farthest he turns his head by this (the clip adds its own), and how fast he goes there: two thirds of the way in this time (s). Estimates; a quick look round takes about half a second. */
export const SIDE = 1.05, DOWN = 0.42, UP = 0.12, TAU = 0.2;
const SHARE = [0.3, 0.35, 0.35] as const;
const wrap = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

/** Moves the gaze on by dt; `to` = what he looks at (m, world), null = ahead. `eye`: height of his eyes. The steps are exact, so the rate of the pictures does not show. */
export function follow(g: Gaze, to: readonly [number, number, number] | null, x: number, z: number, eye: number, h: number, dt: number, fresh: boolean): void {
  let yaw = 0, pitch = 0; if (to) { const dx = to[0] - x, dz = to[2] - z, side = wrap(Math.atan2(dx, dz) - h); yaw = Math.max(-SIDE, Math.min(SIDE, side)); pitch = Math.max(-UP, Math.min(DOWN, 0.75 * Math.atan2(eye - to[1], Math.hypot(dx, dz)))); if (Math.abs(side) > 2.5) yaw = pitch = 0; }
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
  if (noise(n, k + 5) < 0.6) for (const q of men) { if (q.id === p.id) continue; const e = Math.hypot(q.x - p.x, q.z - p.z); if (e > 0.6 && e < d && free(q.x, q.z)) { d = e; best = [q.x, q.y + 1.5, q.z]; } }
  if (!best) { d = 9; for (const c of cars) { const e = Math.hypot(c.x - p.x, c.z - p.z); if (e > 1.6 && e < d && free(c.x, c.z)) { d = e; best = [c.x, 0.9, c.z]; } } }
  return best;
}
