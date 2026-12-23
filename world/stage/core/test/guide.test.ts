import { describe, expect, it } from "vitest";
import { Guide } from "../guide";
import { along } from "../tour";

const go = (g: Guide, sec: number, s: Partial<Parameters<Guide["update"]>[1]>) => { let h = null as ReturnType<Guide["update"]>; for (let t = 0; t < sec; t += 0.1) h = g.update(0.1, { moved: 0, year: "1913", changing: false, traced: false, led: false, ...s }); return h; };
describe("guide", () => {
  it("offers walking, then the other year, then the paths, one at a time", () => {
    const g = new Guide();
    expect(go(g, 2, {})).toBe("walk");
    expect(go(g, 1, { moved: 3 })).toBe(null);
    expect(go(g, 23, { moved: 3 })).toBe("year");
    expect(go(g, 3, { moved: 3, year: "1914", changing: true })).toBe(null);
    expect(go(g, 5, { moved: 3, year: "1914" })).toBe(null);
    expect(go(g, 10, { moved: 3, year: "1914" })).toBe("trace");
    expect(go(g, 1, { moved: 3, year: "1914", traced: true })).toBe(null);
    expect(go(g, 60, { moved: 30, year: "1913" })).toBe(null);
  });
  it("says nothing on the guided walk", () => { expect(go(new Guide(), 60, { led: true })).toBe(null); });
  it("runs through the keys of the walk without passing them", () => {
    const K = [0, 2, 3, 7].map((t, i) => ({ t, X: [0, 4, 4, 9][i], Y: i, Z: 5, yaw: 0, pitch: 0 }));
    let x = -1; for (let t = 0; t <= 7; t += 0.05) { const p = along(K, t); expect(p.X).toBeGreaterThanOrEqual(x - 1e-9); expect(p.X).toBeLessThanOrEqual(9); x = p.X; }
  });
});
