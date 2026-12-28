// The small life of a face: eight weights (blink, gaze to his left, gaze down, brows down, brows up, squint, jaw, mouth)
// as a pure function of the man's number, wall time and what he does. No man ever follows the camera with his eyes.
import type { ClipName } from "./clipdata";
import type { Gaze } from "./gaze";
import { spread } from "./timing";

const frac = (x: number) => x - Math.floor(x), noise = (n: number, k: number) => frac(Math.sin(n * 127.1 + k * 311.7) * 43758.5453);
/** Working clips look down at the hands; the head already does most of it. */
const DOWN: Partial<Record<ClipName, number>> = { line_fit: .55, line_wrench: .6, line_low: .5, line_hammer: .5, frame_low: .5, bend_low: .5, kneel: .45, stand_wipe: .7, wait_wipe: .3, stand_hold: .2, carry: .15, push: .1, walk: .12, walk_fast: .12, rail_fit: .55, low_fit: .5, frame_fit: .5, line_tap: .55, frame_tap: .5, line_brace: .55, hold_load: .2, carry_side: .3, sit: .1 };

/** Lids at rest: a man under a peak in window light, not one who stares. */
const REST = 0.04;
const smooth = (a: number, b: number, x: number): number => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
/** Shut in 70 ms, open again in 190 ms. */
const lid = (u: number): number => (u <= 0 || u >= 0.26 ? 0 : u < 0.07 ? smooth(0, 0.07, u) : 1 - smooth(0.07, 0.26, u));

/** `g`: what his attention does (gaze.ts); without it (test scene) he looks ahead. */
export function faceOf(n: number, t: number, clip: ClipName, out: Float32Array, g?: Pick<Gaze, "eye" | "dip" | "to" | "far" | "since">): Float32Array {
  // blink: every 2.2 to 6 s, sometimes twice; and nearly always when he looks somewhere else
  const every = 2.2 + 3.8 * spread(n, 0), k = Math.floor(t / every), at = noise(n, k) * (every - 1), b = (x: number) => lid(t - k * every - x);
  const shut = Math.max(b(at), noise(n, k + 50) > 0.8 ? b(at + 0.32) : 0, g ? lid(g.since - 0.03) : 0);
  // the eyes rest on one thing for 0.7 to 2.5 s, then jump a little (40 ms); wide turns are his attention's, and the head comes along
  const hold = 0.7 + 1.8 * spread(n, 2), j = Math.floor(t / hold), u = Math.min(1, frac(t / hold) * hold / 0.04), pt = (i: number, q: number) => noise(n + 0.37 * q, i) * 2 - 1, wide = clip in DOWN ? 0.28 : 0.36;
  let side = (g?.eye ?? 0) / 0.35 + wide * (pt(j - 1, 1) * (1 - u) + pt(j, 1) * u), down = (DOWN[clip] ?? 0.05) * (g ? 1 - smooth(0.1, 0.5, Math.abs(g.eye)) : 1) + (g?.dip ?? 0) / 0.35 + 0.22 * wide * (pt(j - 1, 2) * (1 - u) + pt(j, 2) * u);
  // no man looks at the visitor: where his eyes would meet him, they drop
  if (g && g.far < 6) { const near = smooth(0.42, 0.14, Math.abs(side * 0.35 - g.to)); side *= 1 - 0.5 * near; down = Math.max(down, 0.75 * near); }
  out[1] = Math.max(-1.3, Math.min(1.3, side)); out[2] = Math.max(-0.5, Math.min(1.2, down)); out[0] = REST + (1.02 - REST - 0.35 * Math.max(0, out[2])) * shut;
  // expression: his own neutral one, never quite still; effort shows in brows, lids and lips, and comes and goes with the pull; now and then he presses his lips or wets them
  const work = clip === "push" || clip === "line_wrench" || clip === "frame_low" || clip === "wheel_wrench" || clip === "wheel_lift_l" || clip === "wheel_lift_r" ? 0.6 : clip in DOWN ? 0.25 : 0, pull = 0.6 + 0.4 * Math.sin(t * 1.9 + 3 * n) * Math.sin(t * 0.7 + n), effort = work * pull, slow = Math.sin(t * 0.43 + n) * Math.sin(t * 0.29 + 2.1 * n), own = spread(n, 1);
  const q = 5 + 6 * spread(n, 6), i = Math.floor(t / q), v = frac(t / q) * q, press = noise(n, i + 90) > 0.45 ? smooth(0, 0.35, v - 1) * (1 - smooth(0.7, 1.3, v - 1)) : 0, lift = g ? smooth(0.12, 0.4, Math.abs(g.eye)) : 0;
  out[3] = Math.max(0, 0.42 * own + effort * 0.75 + 0.28 * slow - 0.05 - 0.3 * lift); out[4] = Math.max(0, 0.40 * spread(n, 5) - effort - 0.35 * own - 0.28 * slow + 0.35 * lift); out[5] = 0.12 + 0.2 * spread(n, 4) + effort * 0.6 + 0.12 * slow; out[6] = Math.max(0, 0.5 * spread(n, 7) - 0.28 + 0.12 * slow - press); out[7] = Math.max(0, 0.45 * spread(n, 8) - 0.05 + effort * 0.5 + 0.8 * press - out[6]);
  // who talks moves his mouth: syllables of about a fifth of a second, in phrases with rests between
  if (clip === "wait_talk") { const say = smooth(-0.15, 0.25, Math.sin(t * 1.3 + n) + 0.6 * Math.sin(t * 0.57 + 2 * n)), syl = 0.5 + 0.5 * Math.sin(t * 27 + 2.2 * Math.sin(t * 7.3 + n)), loud = 0.55 + 0.45 * noise(n, Math.floor(t * 4.3)); out[6] = say * (0.1 + 0.85 * syl * loud); out[7] = say * 0.25 * (1 - syl); out[4] += 0.3 * say * noise(n, Math.floor(t * 0.9)); }
  return out;
}
