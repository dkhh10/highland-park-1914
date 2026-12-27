// Cars on their own wheels (F36, F37): the rear axle never slides, the wheels turn no farther than the lock, and the way is free.
import { describe, expect, it } from "vitest";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import * as THREE from "three/webgpu";
import { Show } from "../../cars/show";
import { parts } from "../../cars/test/parts";
import { A, B, CAR, HALL, KIT_AT, KIT_BOX } from "../plan";
import table from "../ways1913.json";
import { CIRCLE, FIXED, find, FULL, OWN, ownWay, Room, kerbZ, wayOut, wayToKerb, type Way } from "../way";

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
  it("is free and without a skid from every stand of 1913, also of the kits beside the stands (F70)", () => {
    const lock = Math.atan((2 * CAR.axle) / CIRCLE) + 1e-6;
    for (let k = 0; k < 2 * A.perRow; k++) {
      const w = wayOut(k), m = measure(w), gap = 0.04;
      expect(m.slip, `stand ${k}`).toBeLessThan(0.01); expect(m.lock, `stand ${k}`).toBeLessThan(lock); expect(m.jump, `stand ${k}`).toBeLessThan(0.05);
      expect(FULL().blocked(w, gap, k), `stand ${k}`).toBeNull(); expect(w.stops.length, `stand ${k}`).toBeLessThanOrEqual(k === 99 ? 4 : 2);
      expect(w.at(w.total).z, `stand ${k}`).toBeCloseTo(B.streetEndZ + CAR.axle, 0);
    }
  }, 120_000);
  it("the visitor's own car leaves the stand of the opening by the far lane, and touches nothing", () => { expect(find(12, FULL(), -1, false).nth).toBe(OWN); expect(FULL().blocked(ownWay(12), 0.04, 12)).toBeNull(); expect(ownWay(12).at(40).x - wayOut(12).at(40).x).toBeGreaterThan(0.2); });
  it("is the one the search finds: the table is not out of date (WRITE_WAYS=1 writes it anew)", () => {
    const l = Array.from({ length: 2 * A.perRow }, (_, k) => find(k, FULL()).nth);
    if (process.env.WRITE_WAYS) writeFileSync(resolve(import.meta.dirname, "../ways1913.json"), `${JSON.stringify(l)}\n`); else expect(table).toEqual(l);
  }, 120_000);
  it("knows every kit as large as it is drawn", () => {
    const loads = (new Show(parts as never, () => {}) as unknown as { plant: { loads: { unit(c: string, i: number, w: string): [string, THREE.Matrix4][] } } }).plant.loads, v = new THREE.Vector3(), out: string[] = [];
    expect(Object.keys(KIT_BOX).sort()).toEqual(Object.keys(KIT_AT).sort());
    for (const id of Object.keys(KIT_AT)) {
      const b = new THREE.Box3(), items = loads.unit(id, 0, "kit"); expect(items.length, id).toBeGreaterThan(0);
      for (const [part, m] of items) { const a = parts.get(part)!.lods[0].getAttribute("position"); for (let i = 0; i < a.count; i++) b.expandByPoint(v.fromBufferAttribute(a as THREE.BufferAttribute, i).applyMatrix4(m)); }
      const [a0, a1, l0, l1, up] = KIT_BOX[id], t = KIT_AT[id][2]; expect(t, id).toBe(0); const over = Math.max(a0 - b.min.z, b.max.z - a1, l0 - b.min.x, b.max.x - l1, b.max.y - up); if (over > 0.01) out.push(`${id}: ${(over * 100).toFixed(1)} cm outside its box`);
    }
    expect(out).toEqual([]);
  });
  it("is free and without a skid from the lines of 1914 to the kerb", () => {
    const hall = new Room(FIXED.filter((q) => Math.abs(q.z - (B.southZ - B.starterM)) > 6)); // on the last metres of the chain line 3 runs close by a column
    for (const line of [1, 2, 3] as const) for (const place of [0, 1, 2, 3]) {
      const w = wayToKerb(line, B.starterM, place), m = measure(w), e = w.at(w.total);
      expect(m.slip).toBeLessThan(0.01); expect(hall.blocked(w, 0.04), `line ${line}`).toBeNull(); expect(e.x).toBeCloseTo(B.streetX, 1); expect(e.z).toBeCloseTo(kerbZ(place), 1); expect(e.x).toBeGreaterThan(HALL.maxX);
    }
  });
});
