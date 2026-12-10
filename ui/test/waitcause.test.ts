// "Why is he waiting" (D021): the cause comes from the sim's view, the shares from its KPI report.

import { describe, expect, it } from "vitest";
import { createSim, warmupMs } from "../../sim/src/index";
import { scenarioInputs } from "../src/data/scenarios";
import { waitReason } from "../src/waitcause";

function warmSim(id: string) {
  const { scenario, params } = scenarioInputs(id);
  const sim = createSim(scenario, params, { seed: 1 });
  const warm = warmupMs(sim.shiftMs);
  sim.step(warm);
  return { sim, warm };
}

describe("waitReason", () => {
  it("State A (hand slide): starved men are told which station holds the next flywheel, blocked men which station holds the place", () => {
    const { sim, warm } = warmSim("magneto_A");
    const seen = { starved: 0, blocked: 0 };
    for (let t = warm + 1000; t < warm + 30 * 60000; t += 7000) {
      sim.step(t);
      const view = sim.view();
      const report = sim.kpis({ fromMs: warm, toMs: t });
      for (const w of view.workers) {
        const r = waitReason({ worker: w, layout: sim.layout(), view, report, reportLabel: "since warm-up" });
        if (w.state === "working") expect(r).toBeNull();
        if (!r) continue;
        expect(r.shares.map((s) => s.key)).toEqual(["working", "starved", "blocked", "waitPart", "allowance"]);
        if (w.state === "starved") {
          seen.starved++;
          expect(r.cause).toMatch(/station \d+|stock|entry/);
        }
        if (w.state === "blocked") {
          seen.blocked++;
          expect(r.cause).toMatch(/Blocked (by station \d+|at the end)|slide after him is full/);
        }
      }
    }
    expect(seen.starved).toBeGreaterThan(0);
    expect(seen.blocked).toBeGreaterThan(0);
  });

  it("State B (chain): a starved man is told where the next flywheel is on the chain", () => {
    const { sim, warm } = warmSim("magneto_B");
    let n = 0;
    for (let t = warm + 1000; t < warm + 20 * 60000; t += 5000) {
      sim.step(t);
      const view = sim.view();
      const report = sim.kpis({ fromMs: warm, toMs: t });
      for (const w of view.workers) {
        if (w.state !== "starved") continue;
        const r = waitReason({ worker: w, layout: sim.layout(), view, report, reportLabel: "since warm-up" })!;
        expect(r.cause).toMatch(/on the chain|not entered the line/);
        n++;
      }
    }
    expect(n).toBeGreaterThan(0);
  });
});
