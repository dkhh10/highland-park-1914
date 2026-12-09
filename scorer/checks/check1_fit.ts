// Check 1, historical fit. For each scenario with targets: seeds 1..10, warm-up + one shift
// of the state's length (D006); per KPI the mean over seeds is scored with the checklist
// formula. A scenario that does not load scores 0 on each of its KPIs, with the reasons.

import { readFileSync } from "node:fs";
import { listScenarioIds } from "../../sim/node/files";
import { fitPasses, getPath, kpiScore, mean, relDev, sd } from "../lib/formula";
import { loadModel, runShift } from "../lib/runner";
import { breakdownOf } from "../lib/breakdown";
import { inScope, type CheckResult, type ScorerContext, type Target } from "../lib/types";

export interface KpiRow {
  target: string;
  scenario: string;
  kpi: string;
  targetValue: number;
  unit: string;
  mean: number | null;
  min: number | null;
  max: number | null;
  sd: number | null;
  perSeed: (number | null)[];
  relDev: number | null;
  score: number;
  reason?: string;
}

export function readTargets(path: string): Target[] {
  const t = JSON.parse(readFileSync(path, "utf8")) as { schema: string; targets: Target[] };
  if (t.schema !== "targets/0.1") throw new Error(`${path}: schema must be targets/0.1`);
  return t.targets;
}

/** Reported, never scored: lead time, WIP, utilisation (no sourced target, D001/D006). */
function infoKpis(ks: import("../../sim/src/index").KpiReport[]) {
  const pick = (f: (k: (typeof ks)[number]) => number | null) => {
    const v = ks.map(f).filter((x): x is number => x !== null);
    return v.length ? mean(v) : null;
  };
  return {
    leadTimeMeanMin: pick((k) => k.leadTimeMin.mean),
    leadTimeP90Min: pick((k) => k.leadTimeMin.p90),
    wipMean: pick((k) => k.wip.mean),
    workersAssigned: ks[0]?.workersAssigned ?? null,
    bottleneck: ks[0] ? (ks[0].bottleneck.stationId ?? ks[0].bottleneck.transportId) : null,
  };
}

export function check1(ctx: ScorerContext): CheckResult {
  const targets = readTargets(ctx.targetsPath).filter((t) => inScope(ctx, t.scenario));
  const rows: KpiRow[] = [];
  const failures: string[] = [];
  const scenarios: Record<string, unknown> = {};
  const byScenario: Record<string, Target[]> = {};
  for (const t of targets) (byScenario[t.scenario] ??= []).push(t);

  for (const sid of Object.keys(byScenario).sort()) {
    const ts = byScenario[sid];
    const loaded = loadModel(sid, ctx.scenarioDir, ctx.paramDir);
    if (!loaded.ok) {
      scenarios[sid] = { loads: false, errors: loaded.errors };
      failures.push(`${sid} does not load (${loaded.errors.length} problems); its ${ts.length} KPIs score 0`);
      for (const t of ts) {
        rows.push({ target: t.id, scenario: sid, kpi: t.kpi, targetValue: t.value, unit: t.unit, mean: null, min: null, max: null, sd: null, perSeed: [], relDev: null, score: 0, reason: "scenario does not load" });
      }
      continue;
    }
    const reports = ctx.seeds.map((seed) => runShift(loaded.model, seed).kpis);
    scenarios[sid] = { loads: true, seeds: ctx.seeds, info: infoKpis(reports), breakdown: breakdownOf(reports) };
    for (const t of ts) {
      const perSeed = reports.map((k) => getPath(k, t.kpi));
      const vals = perSeed.filter((x): x is number => x !== null);
      const m = vals.length === perSeed.length ? mean(vals) : null; // a seed without a value fails the KPI
      const sc = kpiScore(m, t.value);
      const d = relDev(m, t.value);
      rows.push({
        target: t.id, scenario: sid, kpi: t.kpi, targetValue: t.value, unit: t.unit, mean: m,
        min: vals.length ? Math.min(...vals) : null, max: vals.length ? Math.max(...vals) : null, sd: vals.length ? sd(vals) : null,
        perSeed, relDev: Number.isFinite(d) ? d : null, score: sc,
        reason: m === null ? "KPI undefined in at least one seed (no unit completed)" : undefined,
      });
      if (sc < 40) failures.push(`${t.id}: sim ${m === null ? "n/a" : m.toFixed(2)} vs target ${t.value} ${t.unit} (score ${sc.toFixed(0)})`);
    }
  }

  // Scenarios on disk with no target in builder scope (e.g. chassis, D003): reported only.
  const untargeted = listScenarioIds(ctx.scenarioDir).filter((id) => inScope(ctx, id) && !byScenario[id]);
  const scores = rows.map((r) => r.score);
  const avg = scores.length ? mean(scores) : 0;
  return {
    check: 1,
    name: "Historical fit",
    score: avg,
    pass: fitPasses(scores),
    status: "scored",
    reason: rows.length === 0 ? "no targets in scope" : undefined,
    failures,
    details: { rows, scenarios, average: avg, minimum: scores.length ? Math.min(...scores) : 0, untargetedScenarios: untargeted, protocol: "warm-up 1 shift, then 1 measured shift; seeds " + ctx.seeds.join(",") },
  };
}
