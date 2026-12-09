// Proof that the scorer works, on the SYNTHETIC fixtures only (never on history): every check
// passes on a correct model and fails on a deliberately broken variant.

import { describe, expect, it } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fitPasses, kpiScore, relDev } from "../lib/formula";
import { nextRound, writeRound } from "../lib/round";
import type { ScorerContext } from "../lib/types";
import { check1 } from "../checks/check1_fit";
import {
  bottleneckSubtest, CAP_SHARE, causalArm, chainCap, check3, conservationLedger, conservationSubtest, determinismSubtest, littleRel, littleSubtest,
  supplyCutSubtest, workerMonotonicitySubtest,
} from "../checks/check3_causal";
import { leakageScan, literalRegex, type LeakagePatterns } from "../checks/leakage";
import { parseDecisions, parseSourceIds } from "../checks/check7_sourcing";
import { runShift } from "../lib/runner";
import { createSimFromModel, type Snapshot } from "../../sim/src/index";
import { FIXTURES, FIXTURE_SCENARIOS, fixtureModel } from "../../sim/test/helpers";

const REPO = join(__dirname, "..", "..");

function fixtureCtx(targets: unknown[], seeds = [1, 2, 3]): ScorerContext {
  const dir = mkdtempSync(join(tmpdir(), "hp-scorer-"));
  const targetsPath = join(dir, "targets.json");
  writeFileSync(targetsPath, JSON.stringify({ schema: "targets/0.1", targets }));
  return {
    root: REPO, scenarioDir: FIXTURE_SCENARIOS, paramDir: FIXTURES, targetsPath,
    sourcesPath: join(REPO, "docs", "sources.md"), decisionsPath: join(REPO, "docs", "decisions.md"),
    leakagePatternsPath: join(REPO, "scorer", "leakage_patterns.json"), qaDir: join(dir, "qa"),
    scope: "all", seeds, round: 1,
  };
}

describe("check-1 formula (boundaries)", () => {
  it("100 within +-10 %, 50 at +-30 %, 0 at +-50 % and beyond", () => {
    expect(kpiScore(100, 100)).toBe(100);
    expect(kpiScore(110, 100)).toBe(100);
    expect(kpiScore(90, 100)).toBe(100);
    expect(kpiScore(130, 100)).toBeCloseTo(50, 9);
    expect(kpiScore(70, 100)).toBeCloseTo(50, 9);
    expect(kpiScore(150, 100)).toBe(0);
    expect(kpiScore(50, 100)).toBe(0);
    expect(kpiScore(170, 100)).toBe(0);
    expect(kpiScore(120, 100)).toBeCloseTo(75, 9);
    expect(kpiScore(110.5, 100)).toBeLessThan(100);
    expect(kpiScore(null, 100)).toBe(0);
    expect(relDev(13.17 * 1.3, 13.17)).toBeCloseTo(0.3, 12);
  });
  it("pass rule: average >= 70 and none below 40", () => {
    expect(fitPasses([100, 100, 39])).toBe(false);
    expect(fitPasses([70, 70, 70])).toBe(true);
    expect(fitPasses([100, 60, 45])).toBe(false); // avg 68.3
    expect(fitPasses([])).toBe(false);
  });
});

describe("check 1 on a synthetic line", () => {
  const model = fixtureModel("synthetic_slide");
  const seeds = [1, 2, 3];
  const ks = seeds.map((s) => runShift(model, s).kpis);
  const meanOf = (f: (k: (typeof ks)[number]) => number) => ks.reduce((a, k) => a + f(k), 0) / ks.length;
  const th = meanOf((k) => k.throughput.perShift);
  const lab = meanOf((k) => k.labourMinPerUnit ?? NaN);

  it("scores 100 when the targets equal the sim", () => {
    const r = check1(fixtureCtx([
      { id: "syn.th", scenario: "synthetic_slide", kpi: "throughput.perShift", value: th, unit: "units" },
      { id: "syn.lab", scenario: "synthetic_slide", kpi: "labourMinPerUnit", value: lab, unit: "min" },
    ], seeds));
    expect(r.score).toBe(100);
    expect(r.pass).toBe(true);
  });

  it("a mis-scored target makes it fail", () => {
    const r = check1(fixtureCtx([
      { id: "syn.th", scenario: "synthetic_slide", kpi: "throughput.perShift", value: th * 2, unit: "units" },
      { id: "syn.lab", scenario: "synthetic_slide", kpi: "labourMinPerUnit", value: lab, unit: "min" },
    ], seeds));
    expect(r.score).toBe(50);
    expect(r.pass).toBe(false);
    expect(r.failures.some((f) => f.startsWith("syn.th"))).toBe(true);
  });

  it("a scenario that does not load scores 0 with the reasons", () => {
    const r = check1(fixtureCtx([{ id: "x", scenario: "synthetic_missing", kpi: "intervalS", value: 30, unit: "s" }], seeds));
    expect(r.score).toBe(0);
    expect(JSON.stringify(r.details)).toContain("does not exist");
  });
});

describe("check 3 subtests on synthetic lines", () => {
  it("pass on correct models", () => {
    for (const id of ["synthetic_bench", "synthetic_slide", "synthetic_chain_stop", "synthetic_chain_passon"]) {
      const m = fixtureModel(id);
      const reports = [1, 2, 3].map((seed) => ({ seed, k: runShift(m, seed).kpis }));
      expect(littleSubtest(reports).score, `${id} little`).toBe(100);
      expect(conservationSubtest(reports).score, `${id} conservation`).toBe(100);
      expect(workerMonotonicitySubtest(m, [1, 2, 3]).score, `${id} worker`).toBe(100);
      expect(supplyCutSubtest(m, 1).score, `${id} supply`).toBe(100);
      expect(determinismSubtest((seed) => createSimFromModel(m, { seed }), 1).score, `${id} determinism`).toBe(100);
      const b = bottleneckSubtest(m, 1);
      expect(b.score, `${id} bottleneck: ${b.failures.join("; ")}`).toBeGreaterThanOrEqual(90);
    }
  }, 60_000);

  it("supply-cut test cannot pass on a line declared with unlimited supply", () => {
    expect(supplyCutSubtest(fixtureModel("synthetic_unlimited"), 1).score).toBe(0);
  });

  it("BROKEN: a unit leak fails conservation", () => {
    const m = fixtureModel("synthetic_slide");
    const sim = createSimFromModel(m, { seed: 1 });
    sim.step(3_600_000);
    expect(conservationLedger(sim.kpis()).ok).toBe(true);
    const snap = sim.snapshot() as Snapshot & { state: any };
    const held = snap.state.st.findIndex((s: any) => s.job.unit >= 0);
    snap.state.st[held].job.unit = -1; // a unit vanishes from its station
    sim.restore(snap);
    const led = conservationLedger(sim.kpis());
    expect(led.ok).toBe(false);
    expect(led.problems[0]).toMatch(/^units: created/);
  });

  it("BROKEN: a part leak fails conservation", () => {
    const sim = createSimFromModel(fixtureModel("synthetic_slide"), { seed: 1 });
    sim.step(3_600_000);
    const snap = sim.snapshot() as Snapshot & { state: any };
    snap.state.buf[1].level -= 1; // a bolt disappears
    sim.restore(snap);
    expect(conservationLedger(sim.kpis()).problems.some((p) => p.startsWith("part bolt"))).toBe(true);
  });

  it("BROKEN: corrupted lead times fail Little's law", () => {
    const m = fixtureModel("synthetic_slide");
    const sim = createSimFromModel(m, { seed: 1 });
    sim.step(2 * sim.shiftMs);
    const win = { fromMs: sim.shiftMs, toMs: 2 * sim.shiftMs };
    expect(littleRel(sim.kpis(win)).rel!).toBeLessThan(0.05);
    const snap = sim.snapshot() as Snapshot & { state: any };
    for (const u of snap.state.units) if (u.st > 0) u.st -= 30_000; // every unit "started" 30 s earlier than logged
    sim.restore(snap);
    const r = littleSubtest([{ seed: 1, k: sim.kpis(win) }]);
    expect(r.score).toBe(0);
  });

  it("BROKEN: a non-deterministic factory fails determinism", () => {
    const m = fixtureModel("synthetic_slide");
    let calls = 0;
    const r = determinismSubtest(() => createSimFromModel(m, { seed: ++calls }), 1);
    expect(r.score).toBe(0);
  });

  it("check3 aggregates honestly: browser parity is 0, so the check cannot pass", () => {
    const r = check3(fixtureCtx([], [1, 2]));
    const d = r.details as { subScores: Record<string, number> };
    expect(d.subScores.determinism_browser).toBe(0);
    expect(d.subScores.determinism_node).toBe(100);
    expect(d.subScores.conservation).toBe(100);
    expect(d.subScores.little).toBe(100);
    expect(r.pass).toBe(false);
  }, 60_000);

  it("causal arm: relieving the named bottleneck raises throughput where the line is not transport-capped", () => {
    for (const id of ["synthetic_bench", "synthetic_slide", "synthetic_chain_stop", "synthetic_chain_passon"]) {
      const a = causalArm(fixtureModel(id), [1, 2, 3]);
      const cap = chainCap(fixtureModel(id));
      expect(a.capped, id).toBe(cap !== null && a.baseUnitsMean >= CAP_SHARE * cap.units);
      if (a.counted) expect(a.raised, `${id}: ${JSON.stringify(a)}`).toBe(true);
    }
  }, 60_000);

  it("causal arm: a chain line at its slot rate is reported as capped and not counted", () => {
    const m = fixtureModel("synthetic_chain_stop");
    const cap = chainCap(m)!;
    expect(cap).not.toBeNull();
    // a chain so slow that the men cannot fall behind it: output = slots
    const slow = { ...m, transports: m.transports.map((t) => (t.kind === "paced_chain" ? { ...t, speedMps: t.speedMps / 20 } : t)) };
    const a = causalArm(slow, [1, 2]);
    expect(a.capped).toBe(true);
    expect(a.counted).toBe(false);
  }, 60_000);
});

describe("leakage scan", () => {
  const pat: LeakagePatterns = JSON.parse(readFileSync(join(REPO, "scorer", "leakage_patterns.json"), "utf8"));

  it("finds target values, headline figures, KPI-like config keys and scorer imports", () => {
    const root = mkdtempSync(join(tmpdir(), "hp-leak-"));
    mkdirSync(join(root, "sim", "params"), { recursive: true });
    mkdirSync(join(root, "sim", "src"), { recursive: true });
    writeFileSync(join(root, "sim", "params", "x.json"), JSON.stringify({ params: [{ id: "a", value: 1, throughput_per_hour: 3 }], note: "made 1,188 per day" }, null, 1));
    writeFileSync(join(root, "sim", "src", "y.ts"), 'import t from "../../scorer/targets.json";\nconst k = 13.17;\n// 93 minutes\n');
    const { hits } = leakageScan(root, pat, [1188, 13.17]);
    const kinds = new Set(hits.map((h) => h.kind));
    expect(kinds).toEqual(new Set(["value", "text", "config_key", "import"]));
    expect(hits.some((h) => h.file.endsWith("y.ts") && h.pattern === "13.17")).toBe(true);
    expect(hits.some((h) => h.pattern === "93 minutes")).toBe(true);
  });

  it("is clean on a clean tree and respects number boundaries", () => {
    const root = mkdtempSync(join(tmpdir(), "hp-leak-"));
    mkdirSync(join(root, "sim", "src"), { recursive: true });
    writeFileSync(join(root, "sim", "src", "z.ts"), "const a = 17480; const b = 7.48; const c = 2748.5; const d = 113.17;\n");
    expect(leakageScan(root, pat, [13.17]).hits).toEqual([]);
    expect(literalRegex("748").test("17480")).toBe(false);
    expect(literalRegex("748").test("748 min")).toBe(true);
    expect(literalRegex("1,188").test("1,1880")).toBe(false);
  });
});

describe("sourcing helpers", () => {
  it("reads source ids and classifies conflict entries", () => {
    expect(parseSourceIds("- **S001 Arnold** ...\n- **S120 Ford** ...")).toEqual(["S001", "S120"]);
    const d = parseDecisions([
      "# Decisions",
      "- **D010 (x): Two sources disagree.** S001 says 93 min, S010 says every 93 minutes; the S010 reading conflicts.",
      "- **D011 (x): Routing.** Resolving source conflicts is the lead's job.",
      "  Primary reading uses S001.",
      "- **D012 (x): Misprint.** S001 p.142 misprint, no second source.",
    ].join("\n"));
    expect(d.map((x) => [x.id, x.conflict, x.sources.length])).toEqual([["D010", true, 2], ["D011", false, 1], ["D012", true, 1]]);
  });
});

describe("round files", () => {
  it("numbers rounds after the highest existing one and never overwrites", () => {
    const dir = mkdtempSync(join(tmpdir(), "hp-qa-"));
    expect(nextRound(dir)).toBe(1);
    writeFileSync(join(dir, "round-03.md"), "x");
    writeFileSync(join(dir, "round-01.scores.json"), "{}");
    expect(nextRound(dir)).toBe(4);
    // critic inputs for the coming round do not allocate it
    writeFileSync(join(dir, "round-04.visual.json"), "{}");
    writeFileSync(join(dir, "round-04.blindkey.json"), "{}");
    expect(nextRound(dir)).toBe(4);
    const ctx = { ...fixtureCtx([]), qaDir: dir, round: 3 };
    expect(() => writeRound(ctx, "md", {})).toThrow(/refusing to overwrite/);
    const ok = writeRound({ ...ctx, round: 4 }, "md", { a: 1 });
    expect(readFileSync(ok.md, "utf8")).toBe("md");
  });
});
