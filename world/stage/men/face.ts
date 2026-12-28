// The small life of a face: eight weights (blink, gaze to his left, gaze down, brows down, brows up, squint, jaw, mouth)
// as a pure function of the man's number, wall time and what he does. No man ever follows the camera with his eyes.
import type { ClipName } from "./clipdata";
import { spread } from "./timing";

const frac = (x: number) => x - Math.floor(x), noise = (n: number, k: number) => frac(Math.sin(n * 127.1 + k * 311.7) * 43758.5453);
/** Working clips look down at the hands; the head already does most of it. */
const DOWN: Partial<Record<ClipName, number>> = { line_fit: .55, line_wrench: .6, line_low: .5, line_hammer: .5, frame_low: .5, bend_low: .5, kneel: .45, stand_wipe: .7, wait_wipe: .3, stand_hold: .2, carry: .15, push: .1, walk: .12, walk_fast: .12, rail_fit: .55, low_fit: .5, frame_fit: .5, line_tap: .55, frame_tap: .5, line_brace: .55, hold_load: .2, carry_side: .3, sit: .1 };

export function faceOf(n: number, t: number, clip: ClipName, out: Float32Array): Float32Array {
  // blink: 0.16 s, every 2.2 to 6 s, sometimes twice
  const every = 2.2 + 3.8 * spread(n, 0), k = Math.floor(t / every), at = noise(n, k) * (every - 1), b = (x: number) => { const u = (t - k * every - x) / 0.16; return u > 0 && u < 1 ? Math.min(1, 2.6 * Math.sin(Math.PI * u) ** 2) : 0; };
  out[0] = Math.max(b(at), noise(n, k + 50) > 0.8 ? b(at + 0.32) : 0) + 0.10;   // lids at rest: a man under a peak in window light, not one who stares
  // gaze: held for 0.6 to 2 s, then a jump of about 40 ms
  const hold = 0.6 + 1.4 * spread(n, 2), g = Math.floor(t / hold), u = Math.min(1, frac(t / hold) * hold / 0.04), pt = (j: number, q: number) => noise(n + 0.37 * q, j) * 2 - 1, wide = clip in DOWN ? 0.35 : 0.8;
  out[1] = wide * (pt(g - 1, 1) * (1 - u) + pt(g, 1) * u); out[2] = (DOWN[clip] ?? 0.05) + 0.25 * wide * (pt(g - 1, 2) * (1 - u) + pt(g, 2) * u);
  // expression: his own neutral one, drifting; effort shows a little in brows and lips
  const effort = clip === "push" || clip === "line_wrench" || clip === "frame_low" ? 0.45 : clip in DOWN ? 0.2 : 0, slow = Math.sin(t * 0.21 + n) * Math.sin(t * 0.13 + 2.1 * n), own = spread(n, 1);
  out[3] = Math.max(0, 0.45 * own + effort * 0.6 + 0.2 * slow - 0.1); out[4] = Math.max(0, 0.45 * spread(n, 5) - effort - 0.35 * own - 0.25 * slow); out[5] = 0.14 * spread(n, 4) + effort * 0.5; out[6] = Math.max(0, 0.6 * spread(n, 7) - 0.25 + 0.15 * slow); out[7] = Math.max(0, 0.6 * spread(n, 8) - 0.1 + effort * 0.5 - out[6]);
  return out;
}
