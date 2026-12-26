// How a man goes from one clip into the next. A change can be broken off by the next one at any moment (a half step
// between two jobs lasts a third of a second): what he does then is kept as it is and fades as a whole, so no limb jumps.
import type { Play } from "./crowd";
import { CLIPS, type ClipName } from "./clipdata";

export interface Change { clip: string; phase: number; from: Play[]; mix: number; time: number }
export const change = (): Change => ({ clip: "", phase: 0, from: [], mix: 0, time: 1 });
/** Seconds of wall time: other work for the hands, one way of waiting to another, from a walk to waiting or back (estimate: in 0.35 s a hand left folded arms at 2.6 m/s, now at 1.5), down to low work or up from it, into a car or out of it, down on his heels or up from them. */
export const TIMES = { hands: 0.35, calm: 0.85, stop: 0.6, rise: 0.45, climb: 0.9, heels: 1.1 };
const walks = (c: string): boolean => (CLIPS[c as ClipName]?.speed ?? 0) > 0;
const deep = (c: string): boolean => (CLIPS[c as ClipName]?.hand?.[1] ?? 1) < 0.85, calm = (c: string): boolean => /^stand|^wait/.test(c), heels = (a: string, b: string): boolean => (a === "wait_squat") !== (b === "wait_squat");
export const timeOf = (a: string, b: string): number => (a === "sit" || b === "sit" ? TIMES.climb : heels(a, b) ? TIMES.heels : deep(a) !== deep(b) ? TIMES.rise : calm(a) && calm(b) ? TIMES.calm : calm(a) && walks(b) || walks(a) && calm(b) ? TIMES.stop : TIMES.hands);
const ease = (u: number): number => u * u * (3 - 2 * u);
/** Share of what he did before. */
export const left = (c: Change): number => (c.from.length ? ease(c.mix) : 0);
/** Takes the clip of this frame; `seen` = he was drawn a moment ago, so that a change can be seen. */
export function turn(c: Change, clip: string, since: number, seen: boolean): boolean {
  let fresh = false;
  if (c.clip !== clip) {
    if (c.clip && seen) {
      const l = left(c), all = c.from.map((p) => ({ clip: p.clip, phase: p.phase, w: p.w * l })); all.push({ clip: c.clip, phase: c.phase, w: 1 - l });
      const best = all.sort((a, b) => b.w - a.w).filter((p, i) => i < 6 && p.w > 0.004), sum = best.reduce((s, p) => s + p.w, 0); for (const p of best) p.w /= sum;
      c.from = best; c.mix = 1; c.time = timeOf(c.clip, clip); fresh = true;
    } else c.from = [];
    c.clip = clip;
  }
  if (c.from.length && (c.mix -= since / c.time) <= 0) c.from = [];
  return fresh;
}
/** The clips he shows now and their shares, which add up to `own`. */
export function shares(c: Change, own: number, out: Play[]): void {
  const l = left(c); out.length = 0; out.push({ clip: c.clip, phase: c.phase, w: own * (1 - l) }); if (l > 0) for (const p of c.from) out.push({ clip: p.clip, phase: p.phase, w: own * l * p.w });
}
