import { describe, expect, it } from "vitest";
import type { CarPose, StageFrame, Year } from "../../contract";
import { B, HALL, ZONES } from "../plan";
import { OPENING, Tour, TURN, untilDrop } from "../tour";
import { run } from "./helpers";

const FT = 0.3048;
/** The guided walk over a real year of the simulation, at the speed the page would run it. */
function walk() {
  const log: string[] = [], seen = { nearest: 9, look: 0, cut: 0, t: 0, last: null as StageFrame | null };
  let traced = 0, on = false, wait = 0, warm = OPENING["1914"], before: { f: StageFrame; t: number } | null = null, set = false;
  const tour = new Tour({ dissolve: () => log.push("cut"), turn: (y: Year) => log.push(y), trace: (x) => { on = x; if (!x && tour.t > TURN) seen.cut = tour.t; }, ready: (s) => { wait = s; }, words: () => undefined, over: (d) => log.push(d ? "end" : "stopped") });
  tour.start();
  while (tour.t < TURN - 0.05) tour.advance(1 / 60, null);
  on = false;
  run("1914", 860, (f, i, d) => {
    const t = i / 20;
    d.guest = null;
    if (t < warm || !tour.running) return;
    if (!set) {
      if (!before) { before = { f: { ...f, cars: f.cars.map((c) => ({ ...c })) }, t }; return; }
      if (t < before.t + 1) return;
      warm = t + untilDrop(before.f, f, t - before.t, wait)!.seconds - wait; set = true;
      return;
    }
    const fast = on && (traced < 600 || tour.waits);
    if (fast) { traced += 1 / 20; if (i % 60) return; }
    const p = tour.advance(1 / 20, f);
    if (!p) return;
    seen.last = { ...f, cars: f.cars.map((c) => ({ ...c })) };
    if (p[1] < 2.2) for (const m of f.men) seen.nearest = Math.min(seen.nearest, Math.hypot(m.x - p[0], m.z - p[2]));
    for (const c of f.cars) if (/op10\b/.test(c.work?.op ?? "") && c.x > p[0] && Math.abs(c.x - p[0]) < 3 && p[1] < 2) {
      const yaw = Math.atan2(-(c.x - p[0]), -(c.z - 0.6 - p[2]));
      if (Math.abs(Math.atan2(Math.sin(yaw - p[3]), Math.cos(yaw - p[3]))) < 0.35) seen.look += 1 / 20;
    }
    seen.t = tour.t;
  }, { dtMs: 50, viewMs: 100 });
  return { log, seen };
}

describe("guided walk", () => {
  const { log, seen } = walk();
  it("stands at a motor that comes down for as long as that takes, and lets no man closer than a metre", () => {
    expect(seen.look).toBeGreaterThan(11);
    expect(seen.nearest).toBeGreaterThan(1);
  });
  it("cuts to the door when a car is being driven off, and is over well before 110 s", () => {
    expect(seen.cut).toBeLessThan(TURN + 40);
    expect(log.at(-1)).toBe("end");
    expect(seen.t).toBeLessThan(110);
  }, 60_000);
  it("ends with the finished car outside", () => {
    expect(seen.last!.cars.some((c) => c.stage === "driven_off" && c.x > HALL.maxX)).toBe(true);
  });
});

describe("the next motor", () => {
  const car = (id: number, x: number, s: number, stage: string | null = null): CarPose => ({ id, x: x * FT, y: 0, z: B.southZ - s, heading: Math.PI, stage, rolled: 0 });
  const at = (cars: CarPose[]) => ({ cars }) as unknown as StageFrame;
  it("is found from the way the cars go, on the lines beside the visitor", () => {
    const S = ZONES[10].startM, a = at([car(1, 813, S - 1.03), car(2, 813, S - 5.03), car(3, 789.2, S - 0.53), car(4, 813, S + 1)]), b = at([car(1, 813, S - 1), car(2, 813, S - 5), car(3, 789.2, S - 0.5), car(4, 813, S + 1.03)]);
    expect(untilDrop(a, b, 1, 5)).toMatchObject({ car: 1 });
    expect(untilDrop(a, b, 1, 5)!.seconds).toBeCloseTo(33.3, 0);
    expect(untilDrop(a, b, 1, 40)).toMatchObject({ car: 2 });
    expect(untilDrop(b, b, 1, 5)).toBe(null); // the chain stands
  });
});
