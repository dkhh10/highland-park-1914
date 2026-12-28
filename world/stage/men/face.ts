// The small life of a face: twelve weights (blink, gaze to his left, gaze down, brows down and together, brows up, squint, jaw, lips pressed, inner
// brows up, strain, one corner of the mouth pulled, lower lip pushed up; crewheads.py MOVES) as a function of the man's number, wall time, what he does
// and what he bears. No man ever follows the camera with his eyes. Sizes and times are estimates; nothing here says anything about work (D253, D424).
import type { ClipName } from "./clipdata";
import type { HandlingPhase } from "../contract";
import type { Gaze } from "./gaze";
import { spread } from "./timing";

const frac = (x: number) => x - Math.floor(x), noise = (n: number, k: number) => frac(Math.sin(n * 127.1 + k * 311.7) * 43758.5453);
/** Working clips look down at the hands; the head already does most of it. Where the hands are his eyes know better (gaze.ts `eyes`). */
export const DOWN: Partial<Record<ClipName, number>> = { line_fit: .55, line_wrench: .6, line_low: .5, line_hammer: .5, frame_low: .5, bend_low: .5, kneel: .45, stand_wipe: .7, wait_wipe: .3, stand_hold: .2, carry: .15, push: .1, walk: .12, walk_fast: .12, rail_fit: .55, low_fit: .5, frame_fit: .5, line_tap: .55, frame_tap: .5, line_brace: .55, hold_load: .2, carry_side: .3, sit: .1 };

/** Lids at rest: a man under a peak in window light, not one who stares. What each man's own face does at rest is in his mesh. */
const REST = 0;
const clamp = (x: number, a = 0, b = 1): number => Math.max(a, Math.min(b, x)), smooth = (a: number, b: number, x: number): number => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
/** Shut in 70 ms, open again in 190 ms. */
const lid = (u: number): number => (u <= 0 || u >= 0.26 ? 0 : u < 0.07 ? smooth(0, 0.07, u) : 1 - smooth(0.07, 0.26, u));
/** How much a man strains in the phases of one part in his hands (0..1). */
export const LOAD: Partial<Record<HandlingPhase, number>> = { regrip: 0.25, lift: 1, move: 0.6, seat: 0.85, tighten: 0.8 };
/** Clips in which he throws his weight into something. */
const PULLS: ReadonlySet<string> = new Set(["push", "line_wrench", "frame_low", "wheel_wrench", "crew_lift", "kit_lift", "hoist_lead"]);

/** `g`: what his attention does (gaze.ts); without it (test scene) he looks ahead. */
export function faceOf(n: number, t: number, clip: ClipName, out: Float32Array, g?: Pick<Gaze, "eye" | "dip" | "to" | "far" | "since"> & Partial<Gaze>): Float32Array {
  // blink: every 2.2 to 6 s, sometimes twice; and nearly always when he looks somewhere else
  const every = 2.2 + 3.8 * spread(n, 0), k = Math.floor(t / every), at = noise(n, k) * (every - 1), b = (x: number) => lid(t - k * every - x);
  const shut = Math.max(b(at), noise(n, k + 50) > 0.8 ? b(at + 0.32) : 0, g ? lid(g.since - 0.03) : 0);
  // what he looks at his eyes hold (gaze.ts `eyes`); on it they rest 0.5 to 1.8 s and go a degree or two on. With nothing to look at they wander a little
  const hold = 0.5 + 1.3 * spread(n, 2), j = Math.floor(t / hold), u = Math.min(1, frac(t / hold) * hold / 0.04), pt = (i: number, q: number) => noise(n + 0.37 * q, i) * 2 - 1, sees = g?.sees ?? 0, wide = 0.26 - 0.16 * sees;
  const jump = (q: number) => pt(j - 1, q) * (1 - u) + pt(j, q) * u, works = (clip in DOWN && clip !== "stand_hold" && clip !== "wait_wipe" && clip !== "sit") || /^(wheel|crew|kit|hoist|fetch|push)_/.test(clip) ? 1 : 0;
  let side = ((g?.eye ?? 0) * (1 - sees) + (g?.sx ?? 0) * sees) / 0.35 + wide * jump(1), down = (1 - sees) * ((DOWN[clip] ?? 0.05) * (g ? 1 - smooth(0.1, 0.5, Math.abs(g.eye)) : 1) + (g?.dip ?? 0) / 0.35) + (sees * (g?.sy ?? 0)) / 0.35 + 0.4 * wide * jump(2);
  // no man looks at the visitor: where his eyes would meet him, they drop
  if (g && g.far < 6) { const near = smooth(0.42, 0.14, Math.abs(side * 0.35 - g.to)); side *= 1 - 0.5 * near; down = Math.max(down, 0.75 * near); }
  // 20 degrees and no more: further round the iris goes under the corner of the eye and only the white shows; that far a man turns his head
  out[1] = clamp(side, -1, 1); out[2] = clamp(down, -0.6, 1.4);
  // his mood goes from one level to another every 3 to 7 s, within half a second: a face that slides without end looks like rubber, one that never moves like wood
  const span = 3 + 4 * spread(n, 3), m = Math.floor(t / span), mood = noise(n, m + 20) + (noise(n, m + 21) - noise(n, m + 20)) * smooth(0, 0.5 / span, frac(t / span)), stern = spread(n, 1), tired = spread(n, 5), habit = Math.floor(4 * spread(n, 8));
  const pull = PULLS.has(clip) ? 0.35 + 0.45 * smooth(-0.2, 0.7, Math.sin(t * 2.1 + 3 * n)) : 0, load = Math.max(g?.load ?? 0, pull), puff = clamp((g?.spent ?? 0) - load - 0.15), light = g?.light ?? 0, lift = g ? smooth(0.12, 0.4, Math.abs(g.eye)) : 0;
  const busy = works * (0.6 + 0.4 * mood) * (1 - 0.6 * lift), way = busy * (1 - load) * smooth(0.15, 0.5, mood + 0.2);
  // now and then something passes over the face of a man who waits: he presses his lips, raises his brows, screws up his eyes, pulls a corner of his mouth, sighs through his nose. His lips stay shut (D446)
  const q = 4 + 5 * spread(n, 6), i = Math.floor(t / q), v = frac(t / q) * q - 0.6, act = 1 - works > 0 && load < 0.2 ? smooth(0, 0.3, v) * (1 - smooth(1.1, 1.9, v)) : 0, what = Math.floor(5 * noise(n, i + 90)), does = (x: number) => (what === x ? act : 0);
  const grit = stern > 0.5 ? 0 : smooth(0.35, 0.9, load);
  // brows at rest and at common work as in round 1, each man his own; only a load, and the breath after it, adds to them (D451)
  const own = 0.42 * stern - 0.05, slow = 0.28 * Math.sin(t * 0.43 + n) * Math.sin(t * 0.29 + 2.1 * n), work = 0.25 * works * (0.6 + 0.4 * Math.sin(t * 1.9 + 3 * n) * Math.sin(t * 0.7 + n));
  out[3] = clamp(Math.max(0, own + 0.75 * work + slow - 0.3 * lift) + 0.95 * load + 0.45 * does(2) - 0.3 * puff, 0, 1.15);
  out[4] = clamp(0.4 * spread(n, 5) - work - 0.35 * stern - slow + 0.35 * lift + 0.85 * does(1) + 0.4 * puff - 0.6 * load, 0, 1);
  out[5] = clamp(0.2 * busy + 0.15 * load + 0.3 * light + 0.6 * does(2), 0, 0.9);
  out[6] = 0.3 * puff + 0.1 * grit;   // only a load opens the mouth, over shut teeth, and the breath after it
  out[7] = clamp((habit === 0 ? 0.9 * way : 0) + (stern > 0.5 ? 1.25 : 0.95) * load + 0.95 * does(0), 0, 1.3);
  out[8] = clamp(0.45 * load + 0.4 * puff, 0, 1);   // at rest it made every man mournful
  out[9] = clamp((stern > 0.5 ? 0.3 : 0.55) * smooth(0.3, 0.8, load), 0, 1); out[10] = (habit === 1 ? 0.95 * way : 0) + 0.45 * does(3); out[11] = (habit === 2 ? 0.9 * way : 0) + 0.35 * does(0);
  // who talks moves his mouth: syllables of about a fifth of a second, in phrases with rests between; his brows go with the stress
  if (clip === "wait_talk") { const say = smooth(-0.15, 0.25, Math.sin(t * 1.3 + n) + 0.6 * Math.sin(t * 0.57 + 2 * n)), syl = 0.5 + 0.5 * Math.sin(t * 27 + 2.2 * Math.sin(t * 7.3 + n)), loud = 0.55 + 0.45 * noise(n, Math.floor(t * 4.3)); out[6] = say * (0.15 + 1.15 * syl * loud); out[7] = say * 0.3 * (1 - syl); out[9] = say * 0.3 * noise(n, Math.floor(t * 3.1)); out[4] = clamp(out[4] + 0.6 * say * smooth(0.5, 0.8, noise(n, Math.floor(t * 0.9)))); out[8] *= 0.5; out[10] = out[11] = 0; }
  // lids follow the look down and close a little against light and effort, but his eyes stay to be seen
  out[0] = Math.min(REST + 0.04 * tired * (1 - busy) * (1 - lift) + 0.15 * does(4), 0.34 - 0.42 * Math.max(0, out[2]) - 0.25 * out[5] - 0.15 * load); out[0] += (Math.max(out[0], 1.02 - 0.35 * Math.max(0, out[2]) - 0.15 * out[5]) - out[0]) * shut;
  return out;
}
