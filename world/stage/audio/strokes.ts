// The one place that says when a man's hands make a sound. Two clocks:
// - near the visitor, where the eye can follow a hand: the marks of the clip the man plays
//   (world/stage/men/timing.ts and hits.json, docs/showpiece/men_format.md section 6);
// - further off, and for work whose clip has no marks: the list of movements the simulation timed (phrases.ts).

import type { ManPose, Year } from "../contract";
import { clipOf, phaseOf, type ClipName } from "../men/timing";
import marks from "../../../assets/stage/men/hits.json";
import type { Hit, Phrase } from "./phrases";
import type { ShotId } from "./sounds";

/**
 * Whose hands the eye can follow: the three nearest at work, none further than this (m). All others keep to
 * the list of movements; a clip strikes almost without pause, and twenty of them would be one carpet.
 */
export const SEEN = 7, SEEN_MEN = 3;
interface Mark { phase: number; kind: string; gain: number }
const CLIP: Partial<Record<ClipName, { hits: Mark[] }>> = (marks as { clips: Record<string, { hits: Mark[] }> }).clips;
const KIND: Record<string, ShotId> = { wrench: "wrench", tighten: "tighten", hammer: "hammer", tap: "tap", set: "medium" };
/** What the clip's own strokes stand for; parts set down, tools taken up and the hoist still come from the list. */
const TOOL: ReadonlySet<ShotId> = new Set<ShotId>(["wrench", "brace", "tighten", "tap", "hammer"]);

/** Where a man is in his list of strokes and in his clip. */
export interface Hands { phrase: Phrase | null; next: number; clip: ClipName | null; phase: number }
/** A stroke and when it falls between the last frame and this one, 0..1. */
export interface Stroke { hit: Pick<Hit, "shot" | "gain">; when: number }

/**
 * Strokes of a man since the last frame, his operation having gone from share `p0` to `p1`.
 * Only hands at work sound: not a man who waits or walks.
 */
export function strokes(man: ManPose, year: Year, t: number, speed: number, hands: Hands, p0: number, p1: number, near: boolean): Stroke[] {
  const q = hands.phrase, out: Stroke[] = [], works = man.action === "work" && q !== null;
  const clip = works && near ? clipOf(man, year, t) : null, own = clip ? CLIP[clip]?.hits : undefined;
  if (clip && own?.length) {
    const now = phaseOf(man, year, t, speed), was = hands.phase, gone = now - was + (now < was ? 1 : 0);
    // a new clip, a jump of the clock or a change of speed: begin again, play nothing twice
    if (hands.clip === clip && gone > 0 && gone < 0.5) for (const h of own) {
      const d = h.phase - was + (h.phase <= was ? 1 : 0);
      if (d <= gone && KIND[h.kind]) out.push({ hit: { shot: KIND[h.kind], gain: h.gain }, when: d / gone });
    }
    hands.phase = now;
    hands.clip = clip;
  } else hands.clip = null;
  if (q) for (; hands.next < q.hits.length && q.hits[hands.next].at <= p1; hands.next++) {
    const h = q.hits[hands.next];
    if (works && !(own?.length && TOOL.has(h.shot))) out.push({ hit: h, when: p1 > p0 ? Math.max(0, h.at - p0) / (p1 - p0) : 0 });
  }
  return out;
}
