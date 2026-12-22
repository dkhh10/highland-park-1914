// The one place that says when a man's hands make a sound. Two clocks:
// - near the visitor, where the eye can follow a hand: the marks of the clip the man plays
//   (world/stage/men/timing.ts and hits.json, docs/showpiece/men_format.md section 6);
// - further off, and for work whose clip has no marks: the list of movements the simulation timed (phrases.ts).

import type { ManPose, Year } from "../contract";
import { clipOf, phaseOf, type ClipName } from "../men/timing";
import { CLIPS } from "../men/clipdata";
import marks from "../../../assets/stage/men/hits.json";
import type { Hit, Phrase } from "./phrases";
import type { ShotId } from "./sounds";

/**
 * Hands the eye can follow: men at work within this distance (m) strike with the clip on screen. Their rounds
 * have pauses, so all of them together make no more blows than the list does (facts_audio.md section 7).
 */
export const SEEN = 7;
export interface Mark { phase: number; hand: string; kind: string; gain: number }
export const MARKS: Partial<Record<ClipName, { hits: Mark[] }>> = (marks as { clips: Record<string, { hits: Mark[] }> }).clips;
/** `set` is a small part or a nut brought home by the fingers. */
export const KIND: Record<string, ShotId> = { wrench: "wrench", tighten: "tighten", hammer: "hammer", tap: "tap", brace: "brace", set: "clink", heel: "step" };
/** What the clip shows itself; parts with weight, tools taken up and the hoist still come from the list. */
const SHOWN: ReadonlySet<ShotId> = new Set<ShotId>(["wrench", "brace", "tighten", "tap", "hammer", "clink"]);

/** Marks between two phases of a loop, and when they fall, 0..1. Nothing if the phase has jumped by half a loop or more. */
export function passed(own: readonly Mark[], was: number, now: number): { mark: Mark; when: number }[] {
  const gone = now - was + (now < was ? 1 : 0), out: { mark: Mark; when: number }[] = [];
  if (gone > 0 && gone < 0.5) for (const mark of own) {
    const d = mark.phase - was + (mark.phase <= was ? 1 : 0);
    if (d <= gone) out.push({ mark, when: d / gone });
  }
  return out;
}

/** Where a man is in his list of strokes and in his clip; `t` and `speed` are those of the frame before. */
export interface Hands { phrase: Phrase | null; next: number; clip: ClipName | null; phase: number; t: number; speed: number }
export const idle = (): Hands => ({ phrase: null, next: 0, clip: null, phase: 0, t: 0, speed: 1 });
/** A stroke and when it falls between the last frame and this one, 0..1. */
export interface Stroke { hit: Pick<Hit, "shot" | "gain">; when: number }

/**
 * Strokes of a man since the last frame, his operation having gone from share `p0` to `p1`.
 * Only hands at work sound: not a man who waits or walks.
 */
export function strokes(man: ManPose, year: Year, t: number, speed: number, hands: Hands, p0: number, p1: number, near: boolean): Stroke[] {
  const q = hands.phrase, out: Stroke[] = [], works = man.action === "work" && q !== null;
  const clip = works && near ? clipOf(man, year, t, speed) : null, own = clip ? MARKS[clip]?.hits : undefined;
  if (clip) {
    const t0 = hands.t, now = phaseOf(man, year, t, speed), span = t - t0;
    /** Marks of clip `c` between two moments. More than the clip's own pace is a jump, of his round or of the clock: nothing. */
    const play = (c: ClipName, was: number, to: number, a: number, b: number) => {
      const gone = to - was + (to < was ? 1 : 0);
      if (gone <= (1.1 * (b - a)) / 1000 / CLIPS[c].seconds) for (const { mark, when } of passed(MARKS[c]?.hits ?? [], was, to)) if (mark.kind !== "heel" && KIND[mark.kind]) out.push({ hit: { shot: KIND[mark.kind], gain: mark.gain }, when: (a - t0 + when * (b - a)) / span });
    };
    if (hands.speed === speed && span > 0 && span < 300 * Math.max(1, speed)) {
      if (hands.clip === clip) play(clip, hands.phase, now, t0, t);
      else if (hands.clip && clipOf(man, year, t0, speed) === hands.clip) {
        // he changed hands within the frame: find the moment, a mark may lie on either side of it
        let a = t0, b = t;
        for (let k = 0; k < 12; k++) { const m = (a + b) / 2; if (clipOf(man, year, m, speed) === hands.clip) a = m; else b = m; }
        play(hands.clip, hands.phase, phaseOf(man, year, a, speed), t0, a);
        if (clipOf(man, year, b, speed) === clip) play(clip, phaseOf(man, year, b, speed), now, b, t);
      }
    }
    hands.phase = now;
    hands.t = t;
    hands.speed = speed;
  }
  hands.clip = clip;
  if (q) for (; hands.next < q.hits.length && q.hits[hands.next].at <= p1; hands.next++) {
    const h = q.hits[hands.next];
    if (works && !(own?.length && SHOWN.has(h.shot))) out.push({ hit: h, when: p1 > p0 ? Math.max(0, h.at - p0) / (p1 - p0) : 0 });
  }
  return out;
}
