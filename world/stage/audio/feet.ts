// Footsteps from the walk the picture shows: which clip a man shows and how far he is in it is worked out as
// world/stage/men/index.ts does it, with the same functions of world/stage/men/timing.ts, on every frame and for
// every man, also before the sound starts, because only equal counting gives equal steps (audio.test.ts holds it
// against the real men module). A heel sounds when a walking clip passes its `heel` mark (hits.json). A man who
// moves his feet in a clip of work or of standing is not heard walking.

import type { ManPose, StageFrame } from "../contract";
import { CLIPS } from "../men/clipdata";
import { aside, playOf, settle, settled, shuffles, steps, STILL, walk, type Gait, type Settle, type Shuffle, type Side } from "../men/timing";
import { passed, MARKS } from "./strokes";

export interface Heel { /** 0..1 between the last frame and this one. */ when: number; gain: number; left: boolean }
const NONE: readonly Heel[] = [];
interface Walker { gait: Gait; show: Settle; side: Side; shuffle: Shuffle; /** What he did when he was last worked out. */ action: string; carrying: string | null; bound: boolean }
/**
 * He stood in the last frame and stands on, with nothing new in his hands: which way of standing or working he shows
 * makes no difference to his next step, only whether he stands or works, and that changes with his action.
 */
const standsOn = (m: Walker, p: ManPose): boolean =>
  p.speed <= STILL && m.action === p.action && m.carrying === p.carrying && !m.bound && !p.handling && p.op !== "stage.drive" &&
  m.show.clip !== "" && m.show.next === m.show.clip && CLIPS[m.show.clip].speed === 0 && m.gait.clip !== "" && CLIPS[m.gait.clip].speed === 0;

export class Feet {
  private readonly men = new Map<string, Walker>();
  private heels = new Map<string, Heel[]>();
  private done: StageFrame | null = null;
  private clock = NaN;

  /** Counts a frame on; the same frame twice counts once. */
  follow(f: StageFrame): void {
    if (this.done === f) return;
    this.done = f;
    this.heels.clear();
    // a jump of the clock sets every man anew (isCut() of men/index.ts)
    const gone = f.t - this.clock;
    if (gone < 0 || gone > Math.max(500, 1.5 * f.speed * f.dt * 1000)) this.men.clear();
    this.clock = f.t;
    const dt = f.paused ? 0 : f.dt; // seconds
    for (const p of f.men) {
      let m = this.men.get(p.id);
      if (!m) this.men.set(p.id, (m = { gait: { clip: "", phase: 0, x: p.x, z: p.z }, show: settle(), side: { across: 0, on: false }, shuffle: { on: false, x: 0, z: 0 }, action: "", carrying: null, bound: false }));
      const g = m.gait;
      if (standsOn(m, p)) { m.shuffle.on = false; m.shuffle.x = m.shuffle.z = 0; g.x = p.x; g.z = p.z; g.h = p.heading; continue; }
      m.action = p.action; m.carrying = p.carrying; m.bound = !!p.handling || p.op === "stage.drive";
      const dx = p.x - g.x, dz = p.z - g.z, before = g.clip, was = g.phase;
      const still = shuffles(m.shuffle, p, dx, dz, p.heading, dt);
      const shown = settled(m.show, p, playOf(still ? { ...p, speed: 0 } : p, f.year, f.t, f.speed), dt * f.speed, false).clip;
      const clip = aside(m.side, shown, dx, dz, p.heading, dt), back = steps(m.side);
      g.quick = p.quick; walk(g, p, clip, dt, f.speed, back);
      if (before !== clip || g.phase === was || CLIPS[clip].speed === 0) continue;
      const own = MARKS[clip]?.hits;
      if (!own) continue;
      // backwards the clip runs from the new phase to the old one
      for (const { mark, when } of back < 0 ? passed(own, g.phase, was) : passed(own, was, g.phase)) if (mark.kind === "heel") {
        const h = this.heels.get(p.id), heel = { when: back < 0 ? 1 - when : when, gain: mark.gain, left: mark.hand === "L" };
        if (h) h.push(heel); else this.heels.set(p.id, [heel]);
      }
    }
  }
  /** Heels a man has set down in the frame followed last. */
  of(id: string): readonly Heel[] { return this.heels.get(id) ?? NONE; }
}
