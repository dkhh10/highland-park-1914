// A waiting man turns his head to what he looks at (waits.ts): after the clip has set his bones, neck and head are turned on, each its share. Works on his own rows only, no three.js.
import { NECK, NECK_BONES } from "./palm";
import { add, at, move, qmul, sub, turn, type Q } from "./reach";

/** Turn of the head against the trunk, as shown now (rad): to the side and down. */
export interface Gaze { yaw: number; pitch: number }
export const gaze = (): Gaze => ({ yaw: 0, pitch: 0 });
/** Farthest he turns his head by this (the clip adds its own), and how fast he goes there: two thirds of the way in this time (s). Estimates; a quick look round takes about half a second. */
export const SIDE = 1.05, DOWN = 0.42, UP = 0.12, TAU = 0.2;
const SHARE = [0.3, 0.35, 0.35] as const;
const wrap = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

/** Moves the gaze on by dt; `to` = what he looks at (m, world), null = ahead. `eye`: height of his eyes. The steps are exact, so the rate of the pictures does not show. */
export function follow(g: Gaze, to: readonly [number, number, number] | null, x: number, z: number, eye: number, h: number, dt: number, fresh: boolean): void {
  let yaw = 0, pitch = 0; if (to) { const dx = to[0] - x, dz = to[2] - z, side = wrap(Math.atan2(dx, dz) - h); yaw = Math.max(-SIDE, Math.min(SIDE, side)); pitch = Math.max(-UP, Math.min(DOWN, 0.75 * Math.atan2(eye - to[1], Math.hypot(dx, dz)))); if (Math.abs(side) > 2.5) yaw = pitch = 0; }
  const k = fresh ? 1 : 1 - Math.exp(-dt / TAU); g.yaw += (yaw - g.yaw) * k; g.pitch += (pitch - g.pitch) * k; if (Math.abs(g.yaw) + Math.abs(g.pitch) < 1e-3 && !to) g.yaw = g.pitch = 0;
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
