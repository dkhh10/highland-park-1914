// The change of year as the ride has it (core/change.ts): who is in the picture at which moment.
import { describe, expect, it } from "vitest";
import type { StageFrame, Year } from "../../contract";
import { Change } from "../change";

const at = (z: number) => ({ id: `${z}`, x: 0, y: 0, z });
const FAR = [-1, 1, 5, 12, 30, 70, 140], F = { men: FAR.map((d) => at(-d)), cars: FAR.map((d) => at(-d)), trucks: [], piles: [], events: [] } as unknown as StageFrame;

describe("the change of year on the ride", () => {
  it("never lets a body go over half seen, stops nobody, empties the hall before it turns, and has everybody there afterwards", () => {
    let year = "1913" as Year, held = false, men = FAR.length, most = 0; const seen: { t: number; year: Year; men: number; cars: number }[] = [];
    const c = new Change({ hold: () => { held = true; expect(men, "bodies in the held picture").toBe(0); }, reveal: () => undefined, release: () => { held = false; }, turn: (y) => { year = y; } });
    c.start("1914", false, true);
    for (let t = 0; c.running; t += 1 / 60) {
      c.advance(1 / 60); if (!c.running) break;
      const f = c.view(F, 0), n = f.men.length + f.cars.length;
      expect(c.pace).toBe(1);
      if (year === "1914" && f.men.length) most = Math.max(most, f.men.length - f.cars.length); // the cars first
      men = n; seen.push({ t, year, men: f.men.length, cars: f.cars.length });
    }
    expect(held).toBe(false); expect(most).toBe(0);
    const old = seen.filter((s) => s.year === "1913").map((s) => s.men), now = seen.filter((s) => s.year === "1914").map((s) => s.men);
    old.forEach((n, i) => { if (i) expect(n).toBeLessThanOrEqual(old[i - 1]); }); now.forEach((n, i) => { if (i) expect(n).toBeGreaterThanOrEqual(now[i - 1]); });
    expect(old[old.length - 1]).toBe(0); expect(now[0]).toBe(0);
    expect(c.view(F, 0)).toBe(F);
  });
  it("leaves the key's change as it was: in full the first time, then short", () => {
    const c = new Change({ hold: () => undefined, reveal: () => undefined, release: () => undefined, turn: () => undefined }), long = () => { let t = 0; for (; c.running; t += 1 / 60) c.advance(1 / 60); return t; };
    c.start("1914"); expect(long()).toBeCloseTo(6.95, 1); c.start("1914"); expect(long()).toBeCloseTo(1.1, 1); expect(c.view(F, 0)).toBe(F);
  });
});
