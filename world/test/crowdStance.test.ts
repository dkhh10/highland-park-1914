// Crowd r12: the per-man stance turn about the work point (world/src/crowd.ts stanceRoot).
import { describe, expect, it } from "vitest";
import { STANCE_PIVOT_M, STANCE_YAW_DEG, stanceRoot, stanceYaw } from "../src/crowd";

describe("stance turn", () => {
  it("is seeded per man, within +-STANCE_YAW_DEG, and differs between men", () => {
    const ids = Array.from({ length: 40 }, (_, i) => `w${i + 1}`);
    const ys = ids.map(stanceYaw);
    for (const y of ys) expect(Math.abs(y)).toBeLessThanOrEqual((STANCE_YAW_DEG * Math.PI) / 180 + 1e-12);
    expect(stanceYaw("w7")).toBe(stanceYaw("w7"));
    expect(new Set(ys.map((y) => y.toFixed(4))).size).toBeGreaterThan(30);
    // spread over the range, not bunched
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan((STANCE_YAW_DEG * Math.PI) / 180);
  });
  it("keeps the work point (pivot in front of the feet) where it was", () => {
    for (const [yaw, id] of [[0, "w3"], [Math.PI, "w12"], [1.1, "bg.man.x"]] as [number, string][]) {
      const p: [number, number, number] = [10, 0, -5];
      const r = stanceRoot(p, yaw, id);
      const w0 = [p[0] + Math.sin(yaw) * STANCE_PIVOT_M, p[2] + Math.cos(yaw) * STANCE_PIVOT_M];
      const w1 = [r.pos[0] + Math.sin(r.yaw) * STANCE_PIVOT_M, r.pos[2] + Math.cos(r.yaw) * STANCE_PIVOT_M];
      expect(Math.hypot(w1[0] - w0[0], w1[1] - w0[1])).toBeLessThan(1e-9);
      expect(Math.hypot(r.pos[0] - p[0], r.pos[2] - p[2])).toBeLessThan(STANCE_PIVOT_M * 0.08);
    }
  });
});
