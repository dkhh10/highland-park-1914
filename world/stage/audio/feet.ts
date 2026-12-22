// Footsteps from the walk the picture shows: every man's place in his walking clip is counted with walk()
// of world/stage/men/timing.ts, on every frame and for every man, also before the sound starts, because only
// equal counting gives equal steps. A heel sounds when the clip passes its `heel` mark (hits.json).

import type { StageFrame } from "../contract";
import { clipOf, STILL, walk, type ClipName, type Gait } from "../men/timing";
import { passed, MARKS } from "./strokes";

export interface Heel { /** 0..1 between the last frame and this one. */ when: number; gain: number; left: boolean }
const NONE: readonly Heel[] = [];

export class Feet {
  private readonly gaits = new Map<string, Gait>();
  private heels = new Map<string, Heel[]>();
  private done: StageFrame | null = null;

  /** Counts a frame on; the same frame twice counts once. */
  follow(f: StageFrame): void {
    if (this.done === f) return;
    this.done = f;
    this.heels.clear();
    // seconds, as the picture passes it: walk() limits the way to 2.2 m a second
    const dt = f.paused ? 0 : f.dt;
    for (const p of f.men) {
      let g = this.gaits.get(p.id);
      if (!g) this.gaits.set(p.id, (g = { clip: "", phase: 0, x: p.x, z: p.z }));
      // a man who stands has no walking clip, and a new walk begins its phase afresh: nothing to count
      if (p.speed <= STILL) { g.clip = ""; g.x = p.x; g.z = p.z; continue; }
      const clip: ClipName = clipOf(p, f.year, f.t, f.speed), same = g.clip === clip, was = g.phase;
      walk(g, p, clip, dt, f.speed);
      if (!same || g.phase === was) continue;
      const own = MARKS[clip]?.hits;
      if (own) for (const { mark, when } of passed(own, was, g.phase)) if (mark.kind === "heel") {
        const h = this.heels.get(p.id), heel = { when, gain: mark.gain, left: mark.hand === "L" };
        if (h) h.push(heel); else this.heels.set(p.id, [heel]);
      }
    }
  }
  /** Heels a man has set down in the frame followed last. */
  of(id: string): readonly Heel[] { return this.heels.get(id) ?? NONE; }
}
