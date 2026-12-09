// Information row, never scored (QA round 04, C2/C7): check 1 at neutral pace, every round.
// The check-1 protocol (same seeds, warm-up shift, one measured shift, same formula) with the
// worker pace factor at 1.0 (the operation times as the tables state them) and spread and
// allowance as fitted. It shows how much of the check-1 result the fitted pace carries.
// 1.0 is the neutral value of a multiplier, not a fitted or target value.

import { readTargets } from "../checks/check1_fit";
import { fitPasses, getPath, kpiScore, mean, relDev } from "./formula";
import { loadModel, runShift } from "./runner";
import { inScope, type ScorerContext } from "./types";

export const NEUTRAL_PACE = 1.0;

export interface NeutralPaceRow { target: string; scenario: string; kpi: string; targetValue: number; mean: number | null; relDev: number | null; score: number; fittedPace: number | null }
export interface NeutralPace { pace: number; rows: NeutralPaceRow[]; average: number | null; minimum: number | null; wouldPass: boolean; notRun: string[] }

export function neutralPace(ctx: ScorerContext): NeutralPace {
  const targets = readTargets(ctx.targetsPath).filter((t) => inScope(ctx, t.scenario));
  const rows: NeutralPaceRow[] = [];
  const notRun: string[] = [];
  for (const sid of [...new Set(targets.map((t) => t.scenario))].sort()) {
    const l = loadModel(sid, ctx.scenarioDir, ctx.paramDir);
    if (!l.ok) {
      notRun.push(`${sid}: does not load`);
      continue;
    }
    const model = { ...l.model, perf: { ...l.model.perf, pace: NEUTRAL_PACE } };
    const reports = ctx.seeds.map((seed) => runShift(model, seed).kpis);
    for (const t of targets.filter((x) => x.scenario === sid)) {
      const vals = reports.map((k) => getPath(k, t.kpi));
      const m = vals.every((x) => x !== null) ? mean(vals as number[]) : null;
      const d = relDev(m, t.value);
      rows.push({ target: t.id, scenario: sid, kpi: t.kpi, targetValue: t.value, mean: m, relDev: Number.isFinite(d) ? d : null, score: kpiScore(m, t.value), fittedPace: l.model.perf.pace });
    }
  }
  const sc = rows.map((r) => r.score);
  return { pace: NEUTRAL_PACE, rows, average: sc.length ? mean(sc) : null, minimum: sc.length ? Math.min(...sc) : null, wouldPass: fitPasses(sc), notRun };
}
