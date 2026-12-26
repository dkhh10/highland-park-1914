// The heavy parts of 1913 come to the car in the hands of their crew (F35, D259). The simulation books the operation and ends it on its own; the picture has to keep up with it. A slower walk,
// another place at the part or a new way round something makes the crews late, and at last the part is on the car and nobody has carried it. That came back twice through changes made elsewhere.
import { describe, expect, it } from "vitest";
import { Plant } from "./helpers";

/** Seconds of the plant looked at: from the opening of the walk on, long enough for ten cars and more. */
const FROM = 1262, SECONDS = 420;
/**
 * How long after the end of its operation a part may be on the car, in the median of those that are late (s). Estimate: the operation itself lasts 3 to 6 s, too short for the way with an axle, and the
 * next one at that car begins 60 s later at the earliest. With the ways of 23 December 2026 it was 9.2 s for the front axle and 8.2 s for the rear axle.
 */
const LATE = 12;
/** Seconds after FROM at which the count begins: a shift of 0.03 s sends men round each other another way, and the median of the front axle went from 11.6 to 12.3 s with nothing else changed (24 December). Every start has to hold, and one at the picture rate of the visitor: there the same ways gave 16.1 s. */
const STARTS: [later: number, step: number][] = [[0, 0.1], [0.03, 0.1], [0.06, 0.1], [0.1, 0.1], [0.3, 0.1], [1, 0.1], [0, 1 / 30]];
interface Lifted { id: string; unit: number; t: number; on: number; endT: number }

describe("crews of 1913", () => {
  it.each(STARTS)("carry every heavy part to its car themselves, and not much after its operation, from +%s s in steps of %s s", (later, step) => {
    const p = new Plant("1913"); p.seek(FROM + later); const c = (p.director as unknown as { choreo: { lifted: Map<string, Lifted>; alone: string[] } }).choreo, from = c.alone.length, late = new Map<string, Map<number, number>>();
    for (let t = 0; t < SECONDS; t += step) { p.step(step); for (const q of c.lifted.values()) if (q.on < Infinity && q.on > q.t) (late.get(q.id) ?? late.set(q.id, new Map()).get(q.id)!).set(q.unit, (q.on - q.endT) / 1000); }
    expect(c.alone.slice(from), "on the car, in nobody's hands").toEqual([]);
    for (const id of ["front_axle", "rear_axle", "frame", "motor"]) {
      const all = [...(late.get(id)?.values() ?? [])], over = all.filter((s) => s > 0).sort((a, b) => a - b); expect(all.length, `${id}: seen in hands`).toBeGreaterThan(5);
      if (over.length) expect(over[over.length >> 1], `${id}: seconds late, median of ${over.length} of ${all.length}`).toBeLessThan(LATE);
    }
  }, 600_000);
});
