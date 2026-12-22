// Which clip shows what a man does. The choreography gives action, reach, part and speed (ManPose);
// here that becomes a clip name, and what is missing is listed instead of hidden.
import type { ManPose } from "../contract";

/** Clips that exist as baked files, with the man who wears them for now (step 1: one clip per outfit). */
export const HAVE = { work_frame: "A", walk: "B", push: "C" } as const;
export type Clip = keyof typeof HAVE;

export interface Choice { clip: Clip; /** Stands still in one frame of the clip instead of playing it. */ hold: number | null; /** What is really wanted; null = this clip is right. */ missing: string | null }
/** Phase of the walk in which both feet are nearly under the body: the least wrong way to stand with a walking clip. */
export const STAND = 0.09;
/** Slower than this (m/s) a man stands. */
export const STILL = 0.22;

export function chooseClip(p: Pick<ManPose, "action" | "reach" | "carrying" | "speed" | "op">): Choice {
  const moving = p.speed > STILL;
  switch (p.action) {
    case "push_truck": return { clip: "push", hold: moving ? null : 0.3, missing: moving ? null : "stand at the truck" };
    case "walk": return { clip: "walk", hold: moving ? null : STAND, missing: moving ? null : "stand" };
    case "carry": return { clip: "walk", hold: moving ? null : STAND, missing: `carry ${p.carrying ?? "part"}` };
    case "wait": case "rest": return p.op === "stage.drive" && p.action === "rest" ? { clip: "push", hold: 0.3, missing: "sit and drive" } : { clip: "walk", hold: STAND, missing: p.carrying ? "stand with a small part" : `stand and ${p.action}` };
    case "work":
      if (moving) return { clip: "walk", hold: null, missing: "work on the move" };
      if (p.carrying) return { clip: "work_frame", hold: null, missing: `fit ${p.carrying}` };
      return { clip: "work_frame", hold: null, missing: p.reach === "over_frame" ? null : `work ${p.reach}` };
  }
}
