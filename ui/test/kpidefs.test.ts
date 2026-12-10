// KPI panel display rule (ui_state §5, v0.3): a column shows figures once its window holds one
// simulated minute; before that it says "measuring…" with the time left, never n/a.

import { describe, expect, it } from "vitest";
import type { KpiReport } from "../../sim/src/index";
import { MIN_SHOWN_WINDOW_MS, measuringLeftMs, mmss } from "../src/kpidefs";

const rep = (from: number, to: number) => ({ windowMs: [from, to] }) as unknown as KpiReport;

describe("measuringLeftMs", () => {
  it("no report at the origin: the whole minute is left", () => {
    expect(measuringLeftMs(null, 32_400_000, 32_400_000)).toBe(MIN_SHOWN_WINDOW_MS);
  });
  it("a report shorter than a minute: the rest of the minute", () => {
    expect(measuringLeftMs(rep(32_400_000, 32_418_000), 32_400_000, 32_418_000)).toBe(42_000);
  });
  it("the warm-up's last window (10 min) shows at once", () => {
    expect(measuringLeftMs(rep(31_800_000, 32_400_000), 31_800_000, 32_400_000)).toBe(0);
  });
  it("cold start at t = 0 without a report", () => {
    expect(measuringLeftMs(null, 0, 15_000)).toBe(45_000);
  });
  it("mmss rounds up to whole seconds", () => {
    expect(mmss(42_000)).toBe("0:42");
    expect(mmss(60_000)).toBe("1:00");
    expect(mmss(100)).toBe("0:01");
  });
});
