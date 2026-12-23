import { describe, expect, it } from "vitest";
import { change, shares, timeOf, TIMES, turn } from "../change";
import type { Play } from "../crowd";

const share = (c: ReturnType<typeof change>, clip: string): number => { const o: Play[] = []; shares(c, 1, o); return o.filter((p) => p.clip === clip).reduce((s, p) => s + p.w, 0); };
describe("going from clip to clip", () => {
  it("never jumps, also when a change is broken off", () => {
    const c = change(), names = ["line_low", "walk", "low_fit", "stand_look"]; let clip = "line_low", old: Record<string, number> = {}, worst = 0;
    for (let i = 0; i < 4000; i++) {
      if (i % 23 === 0 || i % 37 === 0) clip = names[(i * 7) % 4];
      turn(c, clip, 1 / 60, true); const now: Record<string, number> = {}; for (const n of names) now[n] = share(c, n);
      expect(Object.values(now).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 5); if (i) for (const n of names) worst = Math.max(worst, Math.abs(now[n] - old[n])); old = now;
    }
    expect(worst).toBeLessThan(0.08); // 1.5 / 0.35 s / 60
  });
  it("gives a man time to stand up, and shows a man who comes into view at once in his clip", () => {
    expect(timeOf("line_low", "walk")).toBe(TIMES.rise); expect(timeOf("line_fit", "line_wrench")).toBe(TIMES.hands); expect(timeOf("stand_fold", "stand_look")).toBe(TIMES.calm); expect(timeOf("stand_fold", "sit")).toBe(TIMES.climb);
    const c = change(); turn(c, "walk", 0.1, false); expect(share(c, "walk")).toBe(1); turn(c, "kneel", 0.1, false); expect(share(c, "kneel")).toBe(1);
  });
});
