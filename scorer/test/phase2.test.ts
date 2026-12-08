// Scorer additions of Phase 2: fitted values in the leakage scan, CAL-NN source resolution,
// the calibration helpers, the long-window Little test and the time breakdown.

import { describe, expect, it } from "vitest";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CALIBRATED_LABEL, entryLines, leakageScan, type LeakagePatterns } from "../checks/leakage";
import { calibrationIds } from "../checks/check7_sourcing";
import { BOUNDS, better, boundsHit, COARSE, writeWorkerTable, type Eval } from "../calibrate";
import { breakdownOf } from "../lib/breakdown";
import { littleRel } from "../checks/check3_causal";
import { runShift, runShifts } from "../lib/runner";
import { fixtureModel } from "../../sim/test/helpers";

const REPO = join(__dirname, "..", "..");
const pat: LeakagePatterns = JSON.parse(readFileSync(join(REPO, "scorer", "leakage_patterns.json"), "utf8"));

function tree(files: Record<string, unknown>): string {
  const root = mkdtempSync(join(tmpdir(), "hp-p2-"));
  for (const [rel, v] of Object.entries(files)) {
    const p = join(root, rel);
    mkdirSync(join(p, ".."), { recursive: true });
    writeFileSync(p, typeof v === "string" ? v : JSON.stringify(v, null, 2) + "\n");
  }
  return root;
}

const fitted = (id: string, value: number, source: string, notes = "") => ({ id, value, unit: "factor", kind: "fitted", source, notes });

describe("leakage scan: fitted values", () => {
  it("lists fitted values of the worker table with a CAL-NN source as allowed, and moves hits inside them there", () => {
    const root = tree({ "sim/params/worker_performance.json": { schema: "params/0.2", line: "worker", params: [fitted("worker.both.pace.factor", 13.17, "CAL-02", "fit note")] } });
    const r = leakageScan(root, pat, [13.17]);
    expect(r.hits).toEqual([]);
    expect(r.calibrated.map((c) => [c.id, c.label])).toEqual([["worker.both.pace.factor", CALIBRATED_LABEL]]);
    expect(r.calibrated[0].allowedHits.map((h) => h.pattern)).toEqual(["13.17"]);
  });
  it("a fitted value anywhere else, or without a CAL-NN source, is a hit; target values elsewhere in the worker table still are", () => {
    const root = tree({
      "sim/params/magneto_A.json": { schema: "params/0.2", line: "magneto", params: [fitted("magneto.A.x", 2, "CAL-02")] },
      "sim/params/worker_performance.json": { schema: "params/0.2", line: "worker", summary: "made 1,188 a day", params: [fitted("worker.both.spread", 0.1, "S001")] },
    });
    const r = leakageScan(root, pat, [1188]);
    const fittedHits = r.hits.filter((h) => h.kind === "fitted").map((h) => h.pattern);
    expect(fittedHits).toEqual([expect.stringMatching(/outside/), expect.stringMatching(/without a CAL/)]);
    expect(r.hits.some((h) => h.kind === "value" && h.file.endsWith("worker_performance.json"))).toBe(true);
    expect(r.calibrated).toEqual([]);
  });
  it("entryLines finds the object span", () => {
    const lines = JSON.stringify({ params: [{ id: "a", v: 1 }, { id: "b", v: 2 }] }, null, 2).split("\n");
    const [a, b] = entryLines(lines, "b");
    expect(lines[a - 1].trim()).toBe("{");
    expect(lines.slice(a - 1, b).join("\n")).toContain('"id": "b"');
    expect(lines.slice(a - 1, b).join("\n")).not.toContain('"id": "a"');
  });
});

describe("check 7: CAL-NN sources resolve to a calibration report", () => {
  it("lists CAL ids from docs/qa/calibration-NN.md", () => {
    const root = tree({ "qa/calibration-02.md": "x", "qa/round-02.md": "y", "qa/calibration-x.md": "z" });
    expect(calibrationIds(join(root, "qa"))).toEqual(["CAL-02"]);
  });
});

describe("calibration helpers", () => {
  const ev = (loss: number, sq: number, pace = 1): Eval => ({ point: { pace, spread: 0, allowance: 0 }, seeds: [1], loss, sq, rows: [], breakdown: {} });
  it("orders by check-1 loss, then the squared deviation, then the point", () => {
    expect(better(ev(10, 5), ev(11, 0))).toBe(true);
    expect(better(ev(10, 1), ev(10, 2))).toBe(true);
    expect(better(ev(10, 1, 0.9), ev(10, 1, 1))).toBe(true);
  });
  it("the grid lies inside the bounds and spans them; bound hits are named", () => {
    for (const k of ["pace", "spread", "allowance"] as const) {
      expect(COARSE[k][0]).toBe(BOUNDS[k][0]);
      expect(COARSE[k].at(-1)).toBe(BOUNDS[k][1]);
    }
    expect(boundsHit({ pace: 0.75, spread: 0.2, allowance: 0.2 })).toEqual(["pace at its lower bound 0.75", "allowance at its upper bound 0.2"]);
    expect(boundsHit({ pace: 1, spread: 0.2, allowance: 0.1 })).toEqual([]);
  });
  it("writes kind fitted, source CAL-NN, the report path and the targets into the worker table", () => {
    const root = tree({ "w.json": JSON.parse(readFileSync(join(REPO, "sim", "params", "worker_performance.json"), "utf8")) });
    const best: Eval = { ...ev(12.5, 0.01), point: { pace: 0.9, spread: 0.3, allowance: 0.08 } };
    writeWorkerTable(join(root, "w.json"), "CAL-07", "docs/qa/calibration-07.md", best, "abcdef1234567", [], ["t.one", "t.two"]);
    const t = JSON.parse(readFileSync(join(root, "w.json"), "utf8"));
    expect(t.schema).toBe("params/0.2");
    const byId = Object.fromEntries(t.params.map((p: { id: string }) => [p.id, p]));
    expect(byId["worker.both.pace.factor"]).toMatchObject({ value: 0.9, kind: "fitted", source: "CAL-07", locator: "docs/qa/calibration-07.md" });
    expect(byId["worker.both.variability.spread"].value).toBe(0.3);
    expect(byId["worker.both.allowance.share"].notes).toMatch(/t\.one, t\.two/);
  });
});

describe("long-window Little test and time breakdown (synthetic)", () => {
  it("the long window keeps WIP = throughput x lead time well within 5 %", () => {
    const k = runShifts(fixtureModel("synthetic_slide"), 3, 10).kpis;
    expect(littleRel(k).rel as number).toBeLessThan(0.01);
  });
  it("breakdown shares add up to 1 and chain stops are carried", () => {
    const b = breakdownOf([runShift(fixtureModel("synthetic_chain_stop"), 1).kpis, runShift(fixtureModel("synthetic_chain_stop"), 2).kpis]);
    expect(b.work + b.blocked + b.starved + b.waitPart + b.allowance).toBeCloseTo(1, 9);
    expect(b.stops).toBeGreaterThanOrEqual(0);
  });
});
