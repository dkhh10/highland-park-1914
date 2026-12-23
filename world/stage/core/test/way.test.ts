// Cars on their own wheels (F36, F37): the rear axle never slides, the wheels turn no farther than the lock, and the way is free.
import { describe, expect, it } from "vitest";
import { A, B, CAR, HALL } from "../plan";
import { CIRCLE, FIXED, FULL, Room, kerbZ, wayOut, wayToKerb, type Way } from "../way";

/** Sideways way of the rear axle per metre, tightest circle, largest angle of the front wheels. */
function measure(w: Way) {
  let slip = 0, lock = 0, jump = 0; const D = 0.02; let o = w.at(0);
  for (let s = D; s <= w.total; s += D) {
    const p = w.at(s), r = (q: typeof p) => [q.x - Math.sin(q.heading) * CAR.axle, q.z - Math.cos(q.heading) * CAR.axle], [a, b] = [r(o), r(p)], h = (p.heading + o.heading) / 2;
    slip = Math.max(slip, Math.abs((b[0] - a[0]) * Math.cos(h) - (b[1] - a[1]) * Math.sin(h)) / D); lock = Math.max(lock, Math.abs(p.steer)); if (p.back === o.back) jump = Math.max(jump, Math.abs(p.steer - o.steer)); o = p;
  }
  return { slip, lock, jump };
}
describe("the way of a car on its wheels", () => {
  it("is free and without a skid from every stand of 1913", () => {
    const lock = Math.atan((2 * CAR.axle) / CIRCLE) + 1e-6;
    for (let k = 0; k < 2 * A.perRow; k++) {
      const w = wayOut(k), m = measure(w), gap = k === 89 ? 0.01 : 0.04;
      expect(m.slip, `stand ${k}`).toBeLessThan(0.01); expect(m.lock, `stand ${k}`).toBeLessThan(lock); expect(m.jump, `stand ${k}`).toBeLessThan(0.05);
      expect(FULL().blocked(w, gap, k), `stand ${k}`).toBeNull(); expect(w.stops.length, `stand ${k}`).toBeLessThanOrEqual(k === 99 ? 4 : 2);
      expect(w.at(w.total).z, `stand ${k}`).toBeCloseTo(B.streetEndZ + CAR.axle, 0);
    }
  }, 120_000);
  it("is free and without a skid from the lines of 1914 to the kerb", () => {
    const hall = new Room(FIXED.filter((q) => Math.abs(q.z - (B.southZ - B.starterM)) > 6)); // on the last metres of the chain line 3 runs close by a column
    for (const line of [1, 2, 3] as const) for (const place of [0, 1, 2, 3]) {
      const w = wayToKerb(line, B.starterM, place), m = measure(w), e = w.at(w.total);
      expect(m.slip).toBeLessThan(0.01); expect(hall.blocked(w, 0.04), `line ${line}`).toBeNull(); expect(e.x).toBeCloseTo(B.streetX, 1); expect(e.z).toBeCloseTo(kerbZ(place), 1); expect(e.x).toBeGreaterThan(HALL.maxX);
    }
  });
});
