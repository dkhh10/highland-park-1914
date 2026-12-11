// Frontend pass after QA round 07: the open's URL keys, the tier near-body distance rule and the
// frame-interval source of FrameStats.

import { describe, expect, it } from "vitest";
import { readUrl } from "../src/url";
import { tierSettings } from "../../world/src/renderer";
import { FrameStats } from "../../world/src/perf";

describe("open (D037 item 5)", () => {
  it("runs by default; ?paused=1 opens paused", () => {
    expect(readUrl("?state=B").paused).toBe(false);
    expect(readUrl("?state=B&paused=1").paused).toBe(true);
    expect(readUrl("?state=B&paused=0").paused).toBe(false);
  });
});

describe("near bodies (QA round 07, tour W03)", () => {
  it("no far body nearer than 12 m on high and medium while near slots are free", () => {
    expect(tierSettings("high").nearWorkerM).toBeGreaterThanOrEqual(12);
    expect(tierSettings("medium").nearWorkerM).toBeGreaterThanOrEqual(12);
  });
});

describe("FrameStats", () => {
  it("records the intervals of the timestamps it is given", () => {
    const f = new FrameStats();
    for (const t of [1000, 1016.7, 1033.3, 1050, 1083.3]) f.mark(t);
    expect(f.times().map((x) => +x.toFixed(1))).toEqual([16.7, 16.6, 16.7, 33.3]);
  });
});
