// Diagnostics (information only) and the browser-parity comparison, on SYNTHETIC fixtures.

import { describe, expect, it } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fittedFlags, inputConsistency, policyComparison } from "../lib/diagnostics";
import { compareParity, runParityPlan, type ParityOutput } from "../lib/parity_plan";
import { nodeDriver, parityInput } from "../lib/browser_parity";
import { renderDiagnostics, overall } from "../lib/round";
import { runShift } from "../lib/runner";
import { fixtureFiles, fixtureModel } from "../../sim/test/helpers";
import type { CheckResult } from "../lib/types";

describe("input consistency of paced lines (inputs only)", () => {
  it("synthetic_chain_stop: slot = pitch / speed, content / men, largest station", () => {
    const [c] = inputConsistency(fixtureModel("synthetic_chain_stop"));
    // pitch 24 in at 30 in/min = 48 s; ops 20 + 30 + 25 s, one man each
    expect(c.slotS).toBeCloseTo(48, 9);
    expect(c.workContentS).toBeCloseTo(75, 9);
    expect(c.menAssigned).toBe(3);
    expect(c.perManS).toBeCloseTo(25, 9);
    expect(c.perManRatio).toBeCloseTo(25 / 48, 9);
    expect(c.maxStation.timeS).toBeCloseTo(30, 9);
    expect(c.maxStation.ratio).toBeCloseTo(30 / 48, 9);
    expect(c.pace).toBe(1);
  });

  it("no paced line, no rows", () => {
    expect(inputConsistency(fixtureModel("synthetic_slide"))).toEqual([]);
  });
});

describe("incomplete-work policies side by side", () => {
  it("runs the policies the scenario supports and never invents structure", () => {
    const rows = policyComparison(fixtureModel("synthetic_chain_follow"), [1, 2]);
    const by = Object.fromEntries(rows.map((r) => [r.policy, r]));
    expect(by["follow, then line_stop"]).toMatchObject({ available: true, scenarioSetting: true });
    expect(by["line_stop"]).toMatchObject({ available: true, scenarioSetting: false });
    expect(by["pass_on"]).toMatchObject({ available: false });
    expect(by["pass_on"].reason).toMatch(/no repair station/);
    const p = Object.fromEntries(policyComparison(fixtureModel("synthetic_chain_passon"), [1]).map((r) => [r.policy, r]));
    expect(p["pass_on"]).toMatchObject({ available: true, scenarioSetting: true });
    expect(p["follow, then pass_on"]).toMatchObject({ available: false });
    expect(p["follow, then pass_on"].reason).toMatch(/tolerance/);
  });

  it("the scenario's own setting reproduces the check-1 run exactly", () => {
    const m = fixtureModel("synthetic_chain_follow");
    const own = policyComparison(m, [3]).find((r) => r.scenarioSetting)!;
    expect(own.units).toBe(runShift(m, 3).kpis.throughput.units);
  });
});

describe("fitted values flagged not converged", () => {
  it("flags a bound hit in the calibration notes and a D-entry saying not converged", () => {
    const root = mkdtempSync(join(tmpdir(), "hp-diag-"));
    mkdirSync(join(root, "params"));
    const fitted = (id: string, notes: string) => ({ id, value: 1, unit: "factor", kind: "fitted", source: "CAL-05", notes });
    writeFileSync(join(root, "params", "worker_performance.json"), JSON.stringify({ schema: "params/0.2", line: "worker", state: "both", params: [
      fitted("w.a", "Loss 3. BOUND HIT: a at its lower bound 0.75; b at 0.5. The bounds were not widened."),
      fitted("w.b", "Converged inside the bounds."),
    ] }));
    writeFileSync(join(root, "decisions.md"), "# D\n\n- **D100 (x): Other.** Nothing.\n- **D101 (x): CAL-05 is not a calibration.** CAL-05 is marked \"not converged\".\n");
    const f = fittedFlags(join(root, "params"), join(root, "decisions.md"), { "w.a": ["s1"] });
    const a = f.find((x) => x.id === "w.a")!, b = f.find((x) => x.id === "w.b")!;
    expect(a.notConverged).toBe(true);
    expect(a.reasons[0]).toBe('calibration notes: "BOUND HIT: a at its lower bound 0.75; b at 0.5"');
    expect(a.reasons[1]).toMatch(/D101 marks CAL-05/);
    expect(a.usedBy).toEqual(["s1"]);
    expect(b.notConverged).toBe(true); // the D-entry covers the whole run
    expect(b.reasons).toHaveLength(1);
    writeFileSync(join(root, "decisions.md"), "# D\n");
    expect(fittedFlags(join(root, "params"), join(root, "decisions.md")).find((x) => x.id === "w.b")!.notConverged).toBe(false);
  });

  it("diagnostics are rendered from their own data and leave the checks untouched", () => {
    const checks: CheckResult[] = [1, 2, 3, 4, 5, 6, 7].map((n) => ({ check: n, name: `c${n}`, score: n === 2 ? null : 10 * n, pass: false, status: n === 2 ? "judge_only" : "scored", failures: [], details: {} }));
    const frozen = JSON.stringify(checks);
    const before = overall(checks);
    const diag = { consistency: inputConsistency(fixtureModel("synthetic_chain_stop")), policies: [{ scenario: "s", rows: policyComparison(fixtureModel("synthetic_chain_stop"), [1]) }], fitted: [], sensitivity: [], layout: { files: [], total: { file: "all", numbers: 0, estimate: 0, photoEstimate: 0, sourced: 0, unattributed: 0, unresolved: 0, sourcedShare: null, estimateShare: null, unattributedShare: null, notSourcedShare: null, unattributedPaths: [] } }, neutralPace: { pace: 1, rows: [], average: null, minimum: null, wouldPass: false, notRun: [] } };
    const md = renderDiagnostics(diag).join("\n");
    expect(md).toMatch(/Input consistency/);
    expect(md).toMatch(/line_stop \(scenario\)/);
    expect(overall(checks)).toBe(before);
    expect(JSON.stringify(checks)).toBe(frozen);
  });
});

describe("browser-parity comparison", () => {
  const out = (): ParityOutput => ({ hashes: [{ t: 1, hash: "a" }, { t: 2, hash: "b" }], kpisJson: "{}", events: { count: 3, digest: "d" }, replayHash: "b" });

  it("passes only when every field agrees", () => {
    expect(compareParity(out(), out()).ok).toBe(true);
    const x = out();
    x.hashes[0].hash = "z";
    expect(compareParity(out(), x)).toMatchObject({ ok: false });
    const y = out();
    y.kpisJson = "{\"a\":1}";
    expect(compareParity(out(), y).kpisEqual).toBe(false);
    const z = out();
    z.events.digest = "e";
    expect(compareParity(out(), z).eventsEqual).toBe(false);
    const r = out();
    r.replayHash = "q";
    expect(compareParity(out(), r).replayEqual).toBe(false);
    const short = out();
    short.hashes.pop();
    expect(compareParity(out(), short).ok).toBe(false);
  });

  it("the plan is deterministic in Node and its replay ends where the run ends", async () => {
    const f = fixtureFiles("synthetic_chain_passon");
    const input = parityInput(fixtureModel("synthetic_chain_passon"), f.scenario, f.tables, 1);
    expect(input.commands.map((c) => c.command.type)).toEqual(["setOpTimeFactor", "addSegment", "setWorkers", "removeSegment"]);
    const a = await runParityPlan(nodeDriver(), input);
    const b = await runParityPlan(nodeDriver(), input);
    expect(compareParity(a, b).ok).toBe(true);
    expect(a.replayHash).toBe(a.hashes[a.hashes.length - 1].hash);
    expect(a.events.count).toBeGreaterThan(0);
    // BROKEN: a different seed must not pass
    const c = await runParityPlan(nodeDriver(), { ...input, seed: 2 });
    expect(compareParity(a, c).ok).toBe(false);
  });
});
