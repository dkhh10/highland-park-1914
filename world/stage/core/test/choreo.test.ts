// The choreography, measured as a visitor would see it: nobody jumps, nobody stands in a car,
// a part goes from the kit onto the car in one frame. No output figure of the sim is read here.
import { describe, expect, it, vi } from "vitest";
import type { StageFrame, Year } from "../../contract";
import type { Layout } from "../../../../sim/src/index";
import { opNumber } from "../ops";
import { ZONES } from "../plan";
import { run } from "./helpers";
import { boxesHit } from "./measure";

// minutes of choreography per test; other projects share this machine
vi.setConfig({ testTimeout: 240_000 });

const SECONDS = { "1913": 40, "1914": 120 } as const;

describe.each(["1913", "1914"] as const)("choreography %s", (year: Year) => {
  it("moves at walking pace, outside cars and other men", () => {
    const m = boxesHit(year, SECONDS[year]);
    const checks = m.manFrames / 10;
    expect(m.maxMan).toBeLessThan(3.6); // a man catching up with his truck runs, he does not jump
    expect(m.jumps / m.manFrames).toBeLessThan(1e-4);
    expect(m.maxCar).toBeLessThan(3);
    expect(m.stillInBox).toBe(0);
    expect(m.deepest).toBeLessThan(0.25);
    expect(m.walkInBox / checks).toBeLessThan(0.002);
    expect(m.stillStill / checks).toBeLessThan(0.01);
    expect(m.movePairs / checks).toBeLessThan(0.01);
  });

  it("keeps ids, runs `work` forward and gives finite numbers", () => {
    let n = 0;
    const last = new Map<string, number>();
    run(year, 25, (f) => {
      n ||= f.men.length;
      expect(f.men.length).toBe(n);
      expect(new Set(f.men.map((m) => m.id)).size).toBe(n);
      expect(new Set(f.cars.map((c) => c.id)).size).toBe(f.cars.length);
      for (const o of [...f.men, ...f.cars, ...f.trucks]) if (!Number.isFinite(o.x + o.y + o.z + o.heading)) throw new Error(`not finite: ${JSON.stringify(o)}`);
      for (const c of f.cars) if (c.work) {
        const k = `${c.id}|${c.work.op}`;
        if (c.work.progress < (last.get(k) ?? 0) - 1e-6) throw new Error(`work runs back on ${k}`);
        last.set(k, c.work.progress);
      }
    });
    expect(last.size).toBeGreaterThan(0);
  });

  it("is the same twice", () => {
    const sig = () => {
      let s = "";
      run(year, 6, (f, i) => { if (i % 30 === 0) s += f.men.map((m) => `${m.x.toFixed(4)},${m.z.toFixed(4)}`).join(";"); });
      return s;
    };
    expect(sig()).toBe(sig());
  });
});

describe("work zones", () => {
  it("are the ones the simulation uses", () => {
    const d = run("1914", 0.05, () => undefined);
    const L = (d.choreo as unknown as { layout: Layout }).layout;
    let n = 0;
    for (const s of L.stations) if (s.zone) {
      const z = ZONES[opNumber(s.ops[0])];
      expect(z.startM).toBeCloseTo(s.zone.startM, 3);
      expect(z.endM).toBeCloseTo(s.zone.endM, 3);
      n++;
    }
    expect(n).toBe(3 * Object.keys(ZONES).length);
  });
});

describe("the frame between two states", () => {
  it("does not move anybody while paused", () => {
    let kept: StageFrame | null = null;
    const d = run("1913", 3, (f) => { kept = f; });
    const f0 = kept! as StageFrame, at = f0.men.map((m) => [m.x, m.z]);
    const f = d.frame(f0.t, 1, true, 0.1);
    f.men.forEach((m, i) => expect(Math.hypot(m.x - at[i][0], m.z - at[i][1])).toBeLessThan(1e-9));
  });
});
