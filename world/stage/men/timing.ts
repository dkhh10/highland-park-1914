// Which clip a man plays and where in it he is: a pure function of his pose, the year and the time, with no state
// and no three.js, so that picture and sound can never disagree. The blows inside a clip are in
// assets/stage/men/hits.json (docs/showpiece/men_format.md, section 6).
import type { ManPose, Year } from "../contract";
import { CLIPS, type ClipName } from "./clipdata";

export type { ClipName };
export type TimedPose = Pick<ManPose, "id" | "y" | "action" | "reach" | "op" | "speed" | "target" | "carrying">;

/** Slower than this (m/s) a man stands. */
export const STILL = 0.22;
/** Faster than this the hands would blur: the loop then runs at a whole fraction of the clock. */
export const MAX_RATE = 2.5;

/** Ways to wait, all estimates (D253: weight on one leg, hands on hips, arms folded, rag, watching the coming car). A man owns two of them and changes now and then; men whose numbers differ by 1 or 2 share none. */
export const WAITING = [["stand_rest", "stand_watch"], ["stand_hips", "stand_wipe"], ["stand_fold", "stand_look"]] as const satisfies readonly (readonly ClipName[])[];

/** Worker number from the simulation id; men who stand together carry following numbers. */
export function numberOf(id: string): number { const m = /(\d+)$/.exec(id); if (m) return Number(m[1]); let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0; return h % 9973; }
const frac = (x: number): number => x - Math.floor(x);
/** Spread 0..1 with following numbers far apart. */
export const spread = (n: number, k: number): number => frac(n * [0.6180339887, 0.7548776662, 0.5698402910][k % 3] + k * 0.37);

function waiting(n: number, t: number): ClipName {
  const own = WAITING[n % 3], bout = 22 + 26 * spread(n, 1);
  return own[(Math.floor(t / 1000 / bout + spread(n, 2)) + Math.floor(n / 3)) % 2];
}

export function clipOf(p: TimedPose, year: Year, t: number): ClipName {
  const n = numberOf(p.id), moving = p.speed > STILL;
  switch (p.action) {
    case "push_truck": return moving ? "push" : n % 2 ? "push_stand" : waiting(n, t);
    case "walk": return moving ? "walk" : waiting(n, t);
    case "carry": return moving ? "carry" : "stand_hold";
    case "wait": case "rest": return p.op === "stage.drive" && p.action === "rest" ? "sit" : p.carrying ? "stand_hold" : waiting(n, t);
    case "work": {
      if (moving) return p.carrying ? "carry" : "walk";
      const h = p.target ? p.target[1] - p.y : { over_frame: year === "1913" ? 0.68 : 0.95, waist: 1, low: 0.45, floor: 0.2, pit: 0.2, overhead: 1.5 }[p.reach];
      if (h >= 0.86) return p.reach === "over_frame" && !p.carrying ? "line_wrench" : "line_fit";
      if (year === "1914" && h >= 0.6) return "line_low";
      if (h >= 0.58) return p.reach === "waist" ? "line_low" : "frame_low";
      return n % 2 ? "kneel" : "bend_low";
    }
  }
}

/**
 * Phase 0..1 inside the clip at simulated time t (ms, StageFrame.t) and playback speed. Walking clips follow the
 * ground in the picture, so for walk, carry and push this value is only a stand-in.
 */
export function phaseOf(p: TimedPose, year: Year, t: number, speed = 1): number {
  const slow = Math.max(1, Math.ceil(speed / MAX_RATE - 1e-9)), n = numberOf(p.id);
  return frac(t / 1000 / slow / CLIPS[clipOf(p, year, t)].seconds + spread(n, 0));
}
