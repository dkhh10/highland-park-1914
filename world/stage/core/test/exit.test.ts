// 1913: the way out of his own finished car (D306). Trucks and men go through it in the aisle at the windows; who lets time run is shown the push out of the stand and the way through the door, and not the aisle between. Counted are the seconds of his own time with something inside the car or its two men.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isFoul, foul } from "../clean";
import { HALL as PLAN } from "../plan";
import { Guest } from "./own";

const HALL = JSON.parse(readFileSync("assets/stage/hall/layout.json", "utf8")) as { blockers: Record<"1913", number[][]> };
const walls = HALL.blockers["1913"].map(([minX, maxX, minZ, maxZ]) => ({ minX, maxX, minZ, maxZ }));
/** Cars, and a second of the plant some seconds before they are pushed out: stands at both ends and in the middle of the floor, near the door and far from it. */
const CARS: readonly [car: number, stand: number, from: number][] = [[2030, 28, 50], [2031, 69, 112], [2039, 44, 250], [2055, 4, 270], [2042, 86, 375], [2056, 61, 362], [2045, 80, 430], [2054, 1, 465]];
interface Way { shown: number; bad: number; /** of them before and after the cut */ parts: [number, number]; deep: number; what: string; push: number; door: boolean; /** The key that let time run was pressed again after the cut; and so long the sign for it stood (s) */ again: number; sign: number; plant: number; ended: boolean }
function way(car: number, from: number, cuts: boolean): Way {
  const g = new Guest("1913", from, walls, cuts); g.follow.adopt(car); const dt = 1 / 15, w: Way = { shown: 0, bad: 0, parts: [0, 0], deep: 0, what: "", push: 0, door: false, again: 0, sign: 0, plant: 0, ended: false };
  let after = false, since = 1; for (let i = 0; i < 15 * 400 && !w.ended; i++) {
    const l = g.step(dt); since = g.follow.running ? 0 : since + dt; if (since > 0.4 && !g.follow.ended["1913"]) { g.key("N"); since = 0; if (g.cut) w.again++; } if (g.sign === "later") w.sign += dt;
    const c = l.frame.cars.find((q) => q.id === car); if (!c || g.follow.ended["1913"]) { w.ended = true; break; } after = g.cut !== null; const n = l.need; if (!n || n.out !== "rolls") continue; w.shown += dt; if (!after) w.push += dt;
    if (Math.hypot(c.x - PLAN.door.x, c.z - PLAN.door.z) < 1) w.door = true; if (isFoul(l.frame, car)) { w.bad += dt; w.parts[after ? 1 : 0] += dt; const d = foul(l.frame, car); if (d.deep > w.deep) { w.deep = d.deep; w.what = `${d.what} at ${l.plant.toFixed(0)}`; } }
  }
  w.plant = g.cut ? g.cut.on : 0; return w;
}
describe("1913: the way out with the key", () => {
  let before = 0, now = 0;
  for (const [car, stand, from] of CARS) it(`car ${car}, stand ${stand}`, () => {
    const a = way(car, from, false), b = way(car, from, true); before += a.bad; now += b.bad;
    console.log(`car ${car}, stand ${stand}: something inside for ${a.bad.toFixed(1)} of ${a.shown.toFixed(1)} s; with the cut ${b.bad.toFixed(1)} of ${b.shown.toFixed(1)} s (push ${b.parts[0].toFixed(1)} of ${b.push.toFixed(1)}, door ${b.parts[1].toFixed(1)}; deepest ${(b.deep * 100).toFixed(0)} cm ${b.what}), ${b.plant.toFixed(0)} s of the plant left out`);
    expect(b.ended).toBe(true); expect(b.door).toBe(true); expect(b.again, "time runs on by itself after the cut").toBe(0); expect(b.sign).toBeGreaterThan(1.5); expect(b.push).toBeGreaterThan(1.25); expect(b.bad).toBeLessThanOrEqual(a.bad);
  }, 240_000);
  it("hardly anything is inside his car in what is shown", () => { console.log(`all: ${before.toFixed(1)} s before, ${now.toFixed(1)} s now`); expect(now).toBeLessThan(before / 10); });
});
