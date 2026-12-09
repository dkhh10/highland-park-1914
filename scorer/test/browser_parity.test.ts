// Browser parity end to end on one SYNTHETIC fixture: Vite bundle, local server, Playwright,
// real Web Worker. Where no browser can be launched the subtest must score 0 and say why
// (never a fake pass); where one can, Node and browser must agree exactly.

import { describe, expect, it } from "vitest";
import { browserParity } from "../lib/browser_parity";
import { FIXTURES, FIXTURE_SCENARIOS } from "../../sim/test/helpers";

describe("browser parity (end to end)", () => {
  it("synthetic_chain_follow: identical in Node and in the browser worker, or 0 with a reason", async () => {
    const r = await browserParity(["synthetic_chain_follow"], FIXTURE_SCENARIOS, FIXTURES, 1);
    const s = r.perScenario.synthetic_chain_follow;
    if (!r.info.launched) {
      expect(s.score).toBe(0);
      expect(s.failures[0]).toMatch(/browser parity not measured/);
      return;
    }
    expect(s.failures).toEqual([]);
    expect(s.score).toBe(100);
    const d = s.detail as { checkpoints: { equal: boolean }[]; kpisEqual: boolean; eventsEqual: boolean; replayEqual: boolean };
    expect(d.checkpoints.length).toBeGreaterThanOrEqual(5);
    expect(d.checkpoints.every((c) => c.equal)).toBe(true);
    expect(d.kpisEqual && d.eventsEqual && d.replayEqual).toBe(true);
  }, 180_000);
});
