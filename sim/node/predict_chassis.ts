// Slice-2 prediction file: the chassis KPIs the model predicts for State A (Aug 1913 staffing, scored)
// and State B (April 1914), with the September 1913 preset as an unscored extra, under three
// declared worker-parameter sets, plus a sensitivity over the main estimates (as ratios to the
// base case). Nothing here compares a result with anything; the file is for the judge (D003).
//
// Run: npx tsx sim/node/predict_chassis.ts --commit <engine sha> --estimates-commit <sha> [--out <path>]
// Default output: docs/predictions/slice2_chassis.json (outside the leakage-scanned folders, so a
// predicted number cannot trip the scan and the builder never sees a scan verdict on a prediction).
//
// Protocol (the scorer's check-1 protocol, scorer/lib/runner.ts runShift): for each seed, one
// warm-up shift then one measured shift of the state's own length; KPIs by D001 (sim/src/kpi/kpi.ts).

import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { compileScenario, createSimFromModel, type Command, type KpiReport, type Model, type ParamTable } from "../src/index";
import { PARAM_DIR, REPO_ROOT, SCENARIO_DIR, loadScenarioFiles } from "./files";
import { WARMUP_SHIFTS } from "../src/protocol";

const arg = (k: string, d: string | null = null): string | null => {
  const i = process.argv.indexOf(k);
  return i >= 0 && i + 1 < process.argv.length ? process.argv[i + 1] : d;
};
const OUT = arg("--out", join(REPO_ROOT, "docs", "predictions", "slice2_chassis.json")) as string;
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]; // the scorer's seeds (scorer/run.ts)
const SENS_SEEDS = [1, 2, 3];
const DIR = join(SCENARIO_DIR, "slice2");

// Worker-parameter sets. "fitted": the committed worker table (CAL-08). "neutral": the scorer's
// neutral pace (scorer/lib/neutral_pace.ts): pace 1.0, spread and allowance as fitted. "d013": the
// chassis set fixed in D013 / D010 (d) before any chassis run (docs/decisions.md D013, allowance
// F5): pace 1.0, spread 0.49 (CV 0.20), allowance 9 % of basic time = share 0.083 (S155). The CV
// sources (docs/research/worker_variability_sources.md sec.1) have no S-id in docs/sources.md yet.
type Perf = Model["perf"];
const VARIANTS: { id: string; perf: (p: Perf) => Perf; note: string }[] = [
  { id: "fitted", perf: (p) => p, note: "worker_performance.json as committed (CAL-08, magneto-fitted; not converged, bound hits): carried over unchanged as the slice-2 brief asks" },
  { id: "neutral", perf: (p) => ({ ...p, pace: 1.0 }), note: "pace 1.0 (the scorer's neutral pace), spread and allowance as fitted" },
  { id: "d013", perf: () => ({ pace: 1.0, spread: 0.49, allowance: 0.083 }), note: "D013/D010 (d) chassis set: pace 1.0, spread 0.49 (CV 0.20), allowance 0.083 (ILO 9 %, S155)" },
];

const SCENARIOS = [
  { id: "chassis_A", state: "A", scored: true, note: "State A: stationary method, August 1913 staffing (250 assemblers, 80 carriers), 9-h day (D001)" },
  { id: "chassis_B", state: "B", scored: true, note: "State B: three chain-driven lines, April 1914, 8-h day (D001)" },
  { id: "chassis_A_sep1913", state: "A", scored: false, note: "September 1913 preset (500 assemblers, 100 carriers): unscored (D001)" },
];

const sha = (path: string) => createHash("sha256").update(readFileSync(path)).digest("hex");

function load(id: string, change?: Record<string, number>): { model: Model; tables: ParamTable[]; scenarioPath: string; tableFiles: string[] } {
  const f = loadScenarioFiles(id, DIR);
  if (f.fileErrors.length) throw new Error(f.fileErrors.join("; "));
  let tables = f.tables;
  if (change) {
    tables = JSON.parse(JSON.stringify(f.tables)) as ParamTable[];
    let hit = 0;
    for (const t of tables) for (const p of t.params ?? []) if (Object.prototype.hasOwnProperty.call(change, p.id)) {
      p.value = change[p.id];
      hit++;
    }
    if (hit !== Object.keys(change).length) throw new Error(`sensitivity: not every changed id exists (${Object.keys(change).join(", ")})`);
  }
  const sc = f.scenario as { paramTables: string[] };
  return { model: compileScenario(f.scenario, tables), tables, scenarioPath: join(DIR, `${id}.json`), tableFiles: sc.paramTables };
}

function runOnce(model: Model, seed: number, commands: Command[] = []): KpiReport {
  const sim = createSimFromModel(model, { seed });
  for (const c of commands) sim.apply(c);
  const from = WARMUP_SHIFTS * sim.shiftMs, to = from + sim.shiftMs;
  sim.step(to);
  return sim.kpis({ fromMs: from, toMs: to });
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const stat = (xs: (number | null)[]) => {
  const v = xs.filter((x): x is number => x !== null && Number.isFinite(x));
  return v.length === 0 ? null : { mean: mean(v), min: Math.min(...v), max: Math.max(...v), n: v.length };
};

function summarise(model: Model, ks: KpiReport[]) {
  const lines = model.transports.filter((t) => t.kind !== "hand_slide").map((t) => t.id);
  const bn: Record<string, number> = {};
  for (const k of ks) {
    const key = k.bottleneck.stationId ?? `${k.bottleneck.kind}:${k.bottleneck.transportId}`;
    bn[key] = (bn[key] ?? 0) + 1;
  }
  return {
    throughputPerHour: stat(ks.map((k) => k.throughput.perHour)),
    throughputPerShift: stat(ks.map((k) => k.throughput.perShift)),
    labourMinPerUnit: stat(ks.map((k) => k.labourMinPerUnit)),
    wipMean: stat(ks.map((k) => k.wip.mean)),
    leadTimeMinMean: stat(ks.map((k) => k.leadTimeMin.mean)),
    leadTimeMinP90: stat(ks.map((k) => k.leadTimeMin.p90)),
    intervalS: stat(ks.map((k) => k.intervalS)),
    intervalPerLineS: Object.fromEntries(lines.map((id) => [id, stat(ks.map((k) => k.intervalPerLineS[model.transports.findIndex((t) => t.id === id)]))])),
    workersAssigned: ks[0].workersAssigned,
    bottleneckPrimaryBySeedCount: Object.fromEntries(Object.keys(bn).sort().map((x) => [x, bn[x]])),
    stations: model.stations.map((d) => ({
      id: d.id,
      utilisation: mean(ks.map((k) => k.stations[d.idx].utilisation)),
      starvedShare: mean(ks.map((k) => k.stations[d.idx].starvedShare)),
      blockedShare: mean(ks.map((k) => k.stations[d.idx].blockedShare)),
      waitPartShare: mean(ks.map((k) => k.stations[d.idx].waitPartShare)),
      allowanceShare: mean(ks.map((k) => k.stations[d.idx].allowanceShare)),
      ...(ks[0].stations[d.idx].walkShare !== undefined ? { walkShare: mean(ks.map((k) => k.stations[d.idx].walkShare as number)) } : {}),
    })),
    transports: model.transports.map((t) => ({ id: t.id, stoppedShare: mean(ks.map((k) => k.transports[t.idx].stoppedShare)), stops: mean(ks.map((k) => k.transports[t.idx].stops)) })),
    perSeed: ks.map((k, i) => ({ seed: SEEDS[i], perHour: k.throughput.perHour, labourMinPerUnit: k.labourMinPerUnit, wipMean: k.wip.mean, leadTimeMinMean: k.leadTimeMin.mean })),
  };
}

// ---- sensitivity cases: changed parameter values (table copies) or op-time factors (commands)
const opsOf = (m: Model, prefix: string) => Object.keys(m.ops).filter((o) => o.startsWith(prefix)).sort();
const factorAll = (m: Model, prefix: string, f: number): Command[] => opsOf(m, prefix).map((opId) => ({ type: "setOpTimeFactor", opId, factor: f }));
interface Case { scenario: string; id: string; what: string; change?: Record<string, number>; commands?: (m: Model) => Command[]; perf?: (p: Perf) => Perf; base: string }
const CASES: Case[] = [
  { scenario: "chassis_B", base: "fitted", id: "pitch_120in", what: "chain pitch 120 in (low end: chassis nose to tail, short overhangs)", change: { "chassis.B.chain.pitch": 120 } },
  { scenario: "chassis_B", base: "fitted", id: "pitch_188in", what: "chain pitch 188 in (high end: long overhangs, 48 in clearance)", change: { "chassis.B.chain.pitch": 188 } },
  { scenario: "chassis_B", base: "fitted", id: "follow_0", what: "follow tolerance 0 (the chain stops as soon as an unfinished chassis leaves a zone)", change: { "chassis.B.incomplete.follow_tolerance": 0 } },
  { scenario: "chassis_B", base: "fitted", id: "work_x0.75", what: "every State B work content x0.75 (low end of the element ranges)", commands: (m) => factorAll(m, "chassis.B.", 0.75) },
  { scenario: "chassis_B", base: "fitted", id: "work_x1.5", what: "every State B work content x1.5 (high end of the element ranges)", commands: (m) => factorAll(m, "chassis.B.", 1.5) },
  { scenario: "chassis_B", base: "fitted", id: "work_x2", what: "every State B work content x2 (beyond the element ranges: where the line stops binding on the chain)", commands: (m) => factorAll(m, "chassis.B.", 2) },
  { scenario: "chassis_B", base: "fitted", id: "delivery_15min", what: "stock delivery delay 15 min (x3)", change: { "chassis.B.stock.delivery_delay": 15 } },
  { scenario: "chassis_B", base: "d013", id: "d013_spread_0.24", what: "D013 set with spread 0.24 (CV 0.10)", perf: () => ({ pace: 1.0, spread: 0.24, allowance: 0.083 }) },
  { scenario: "chassis_B", base: "d013", id: "d013_spread_0.73", what: "D013 set with spread 0.73 (CV 0.30)", perf: () => ({ pace: 1.0, spread: 0.73, allowance: 0.083 }) },
  { scenario: "chassis_B", base: "d013", id: "d013_allowance_0.099", what: "D013 set with allowance 0.099 (ILO 11 %)", perf: () => ({ pace: 1.0, spread: 0.49, allowance: 0.099 }) },
  { scenario: "chassis_B", base: "d013", id: "d013_allowance_0", what: "D013 set with allowance 0", perf: () => ({ pace: 1.0, spread: 0.49, allowance: 0 }) },
  { scenario: "chassis_A", base: "fitted", id: "stock_points_3", what: "3 component stock places per row (base 1)", change: { "chassis.A.stock.points_per_row": 3 } },
  { scenario: "chassis_A", base: "fitted", id: "stock_points_6", what: "6 component stock places per row (one within about 50 ft of every location)", change: { "chassis.A.stock.points_per_row": 6 } },
  { scenario: "chassis_A", base: "fitted", id: "handling_x0.7", what: "carrier handling per trip x0.7", change: { "chassis.A.carrier.handling_per_trip": 5.98 } },
  { scenario: "chassis_A", base: "fitted", id: "handling_x1.6", what: "carrier handling per trip x1.6", change: { "chassis.A.carrier.handling_per_trip": 13.66 } },
  { scenario: "chassis_A", base: "fitted", id: "offset_5ft", what: "stock lateral offset 5 ft (base 20)", change: { "chassis.A.stock.lateral_offset": 5 } },
  { scenario: "chassis_A", base: "fitted", id: "offset_40ft", what: "stock lateral offset 40 ft", change: { "chassis.A.stock.lateral_offset": 40 } },
  { scenario: "chassis_A", base: "fitted", id: "work_x0.8", what: "every State A work content x0.8", commands: (m) => factorAll(m, "chassis.A.", 0.8) },
  { scenario: "chassis_A", base: "fitted", id: "work_x1.5", what: "every State A work content x1.5", commands: (m) => factorAll(m, "chassis.A.", 1.5) },
  { scenario: "chassis_A", base: "fitted", id: "stock6_work_x1.5", what: "6 stock places per row and every State A work content x1.5 (work content when carrying does not bind)", change: { "chassis.A.stock.points_per_row": 6 }, commands: (m) => factorAll(m, "chassis.A.", 1.5) },
  { scenario: "chassis_A", base: "d013", id: "d013_spread_0.73", what: "D013 set with spread 0.73 (CV 0.30; Knott and Sury's unpaced range)", perf: () => ({ pace: 1.0, spread: 0.73, allowance: 0.083 }) },
  { scenario: "chassis_A", base: "d013", id: "d013_allowance_0", what: "D013 set with allowance 0", perf: () => ({ pace: 1.0, spread: 0.49, allowance: 0 }) },
];

function main(): void {
  const t0 = process.hrtime.bigint();
  const files: Record<string, string> = {};
  const results: Record<string, unknown> = {};
  for (const sc of SCENARIOS) {
    const l = load(sc.id);
    files[`sim/scenarios/slice2/${sc.id}.json`] = sha(l.scenarioPath);
    for (const tf of l.tableFiles) files[`sim/params/${tf}`] = sha(join(PARAM_DIR, tf));
    const byVariant: Record<string, unknown> = {};
    for (const v of VARIANTS) {
      const model = { ...l.model, perf: v.perf(l.model.perf) };
      byVariant[v.id] = { perf: model.perf, ...summarise(model, SEEDS.map((s) => runOnce(model, s))) };
    }
    results[sc.id] = { state: sc.state, scored: sc.scored, note: sc.note, variants: byVariant };
  }
  // sensitivity: ratios to the base case of the same variant, same seeds
  const sens: unknown[] = [];
  const baseCache: Record<string, KpiReport[]> = {};
  for (const c of CASES) {
    const v = VARIANTS.find((x) => x.id === c.base)!;
    const key = `${c.scenario}/${c.base}`;
    const bl = load(c.scenario);
    const bm = { ...bl.model, perf: v.perf(bl.model.perf) };
    baseCache[key] ??= SENS_SEEDS.map((s) => runOnce(bm, s));
    const cl = load(c.scenario, c.change);
    const cm = { ...cl.model, perf: (c.perf ?? v.perf)(cl.model.perf) };
    const ks = SENS_SEEDS.map((s) => runOnce(cm, s, c.commands ? c.commands(cm) : []));
    const b = baseCache[key];
    const ratio = (f: (k: KpiReport) => number | null) => {
      const x = mean(ks.map((k) => f(k) ?? NaN)), y = mean(b.map((k) => f(k) ?? NaN));
      return Number.isFinite(x) && Number.isFinite(y) && y !== 0 ? x / y : null;
    };
    const bn: Record<string, number> = {};
    for (const k of ks) bn[k.bottleneck.stationId ?? `${k.bottleneck.kind}:${k.bottleneck.transportId}`] = (bn[k.bottleneck.stationId ?? `${k.bottleneck.kind}:${k.bottleneck.transportId}`] ?? 0) + 1;
    sens.push({
      scenario: c.scenario, base: c.base, id: c.id, what: c.what, seeds: SENS_SEEDS,
      ratio: { throughput: ratio((k) => k.throughput.perHour), labourMinPerUnit: ratio((k) => k.labourMinPerUnit), leadTimeMin: ratio((k) => k.leadTimeMin.mean), wip: ratio((k) => k.wip.mean) },
      bottleneckPrimaryBySeedCount: bn,
    });
  }
  const out = {
    schema: "prediction/0.1",
    slice: 2,
    line: "chassis",
    engineCommit: arg("--commit"),
    estimatesCommit: arg("--estimates-commit"),
    protocol: `per seed: ${WARMUP_SHIFTS} warm-up shift, then one measured shift of the state's own length (scorer/lib/runner.ts runShift); KPIs by D001 as sim/src/kpi/kpi.ts computes them`,
    seeds: SEEDS,
    sensitivitySeeds: SENS_SEEDS,
    files,
    variants: VARIANTS.map((v) => ({ id: v.id, note: v.note })),
    notCompared: "These values were written without being compared with any target or historical figure; the builder did not read them back.",
    results,
    sensitivity: sens,
    runtimeS: Number(process.hrtime.bigint() - t0) / 1e9,
  };
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify(out, null, 1) + "\n");
  console.log(`wrote ${OUT}: ${SCENARIOS.length} scenarios x ${VARIANTS.length} worker sets x ${SEEDS.length} seeds, ${CASES.length} sensitivity cases`);
}

main();
