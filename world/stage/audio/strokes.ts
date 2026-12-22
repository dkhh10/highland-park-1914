// The one place that says when a man's hands make a sound. Today the strokes follow the list of
// movements the simulation timed (phrases.ts). When world/stage/men/timing.ts and hits.json are in
// (docs/showpiece/men_format.md section 6), men near the visitor take their strokes from the clip on
// screen: only the body of strokes() changes.

import type { ManPose, Year } from "../contract";
import type { Hit, Phrase } from "./phrases";

/** Where a man is in his list of strokes. */
export interface Hands { phrase: Phrase | null; next: number }
/**
 * Strokes of a man since the last frame, his operation having gone from `p0` to `p1` of its length;
 * `at` is on the same scale. Only hands at work sound: not a man who waits or walks.
 * `year` and `t` (simulation time) are what the clip's clock will ask for.
 */
export function strokes(man: ManPose, _year: Year, _t: number, hands: Hands, p1: number): Hit[] {
  const q = hands.phrase, out: Hit[] = [];
  if (!q) return out;
  for (; hands.next < q.hits.length && q.hits[hands.next].at <= p1; hands.next++) if (man.action === "work") out.push(q.hits[hands.next]);
  return out;
}
