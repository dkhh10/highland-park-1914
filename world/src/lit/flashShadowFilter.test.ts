import { describe, expect, it } from "vitest";
import { FLASH_PCF_TAPS, flashPcfOffsets } from "./flashShadowFilter";

describe("flash shadow fixed PCF disk (light pass 30)", () => {
  const o = flashPcfOffsets();
  it("has the stated tap count, all inside the unit disk", () => {
    expect(o.length).toBe(FLASH_PCF_TAPS);
    for (const [x, y] of o) expect(Math.hypot(x, y)).toBeLessThanOrEqual(1);
  });
  it("is centred (no shift of the shadow edge)", () => {
    const mx = o.reduce((s, p) => s + p[0], 0) / o.length;
    const my = o.reduce((s, p) => s + p[1], 0) / o.length;
    expect(Math.hypot(mx, my)).toBeLessThan(0.05);
  });
  it("covers the disk densely enough for a 2 texel radius: nearest-neighbour gap under 1 texel", () => {
    const r = 2;
    for (let i = 0; i < o.length; i++) {
      let best = Infinity;
      for (let j = 0; j < o.length; j++) if (j !== i) best = Math.min(best, Math.hypot(o[i][0] - o[j][0], o[i][1] - o[j][1]) * r);
      expect(best).toBeLessThan(1);
    }
  });
});
