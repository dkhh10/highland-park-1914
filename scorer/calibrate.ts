// npm run calibrate [-- --no-write]
//
// Fits the three generic worker-performance parameters (D004 d, D007 d) on the slice-1 magneto
// targets, all three magneto scenarios at once with ONE shared parameter set, by a
// deterministic search: a coarse grid, then a compass (pattern) search around the best points.
// Objective = the check-1 loss: 100 - mean check-1 score over every magneto target (the exact
// formula of scorer/lib/formula.ts); ties (the score is flat within +-10 % and beyond +-50 %)
// are broken by the mean squared relative deviation.
//
// This script is the ONLY code allowed to write a value of kind "fitted" (D007 d). It writes
// sim/params/worker_performance.json (kind "fitted", source "CAL-<NN>") and
// docs/qa/calibration-<NN>.md, where NN is the number of the next scorer round. It never
// overwrites an existing calibration report. With --no-write it only prints.
//
// It touches nothing else: operation times, staffing, speeds, spacings and every other input
// stay as committed (guardrail 1). If the best fit sits on a bound, the output says so; the
// bounds are never widened to chase a target.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { compileScenario, type Model, type ParamTable } from "../sim/src/index";
import { loadScenarioFiles, REPO_ROOT } from "../sim/node/files";
import { readTargets } from "./checks/check1_fit";
import { getPath, kpiScore, mean, relDev } from "./lib/formula";
import { gitInfo, nextRound } from "./lib/round";
import { breakdownOf, type Breakdown } from "./lib/breakdown";
import { runShift } from "./lib/runner";
import { inScope, type ScorerContext, type Target } from "./lib/types";

// ------------------------------------------------------------------ the three parameters
export type Key = "pace" | "spread" | "allowance";
export const KEYS: Key[] = ["pace", "spread", "allowance"];
export const PARAM_IDS: Record<Key, string> = {
  pace: "worker.both.pace.factor",
  spread: "worker.both.variability.spread",
  allowance: "worker.both.allowance.share",
};

/**
 * Search bounds, fixed before the first fit from general work-measurement practice, NOT from
 * this line's outputs:
 * - pace (actual time / MTM normal time) 0.75 to 1.25. Performance rating in time study
 *   normally runs from about 75 % to 125 % (some scales to 133 %) of normal; an operator
 *   working faster than 133 % or slower than 75 % of normal over a whole shift is outside the
 *   range rating practice treats as credible. As a time multiplier that is 0.75 to 1.33; the
 *   symmetric 0.75 to 1.25 is used (the brief's range).
 * - variability spread (half-width of the triangular spread of each operation time) 0 to 0.5.
 *   Repeated cycle times of short manual elements typically show a coefficient of variation of
 *   about 0.1 to 0.2; a symmetric triangular spread of half-width h has CV = h / sqrt(6), so
 *   h = 0.5 gives CV 0.20, the top of that range; 0 = deterministic.
 * - allowance share (personal, fatigue and delay allowance as a share of paid time) 0 to 0.2.
 *   Usual work-measurement allowances are about 10 % to 20 % of paid time (PF&D); 0.2 is the
 *   top of normal practice, 0 = none.
 */
export const BOUNDS: Record<Key, [number, number]> = { pace: [0.75, 1.25], spread: [0, 0.5], allowance: [0, 0.2] };

function range(a: number, b: number, step: number): number[] {
  const out: number[] = [];
  for (let k = 0; a + k * step <= b + 1e-9; k++) out.push(round6(a + k * step));
  return out;
}
function round6(x: number): number {
  return Math.round(x * 1e6) / 1e6;
}

export const COARSE: Record<Key, number[]> = {
  pace: range(0.75, 1.25, 0.05),
  spread: range(0, 0.5, 0.1),
  allowance: range(0, 0.2, 0.04),
};
export const COARSE_SEEDS = [1, 2, 3];
export const FINE_SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]; // the scorer's seeds
export const SHORTLIST = 5;
const STEP0: Record<Key, number> = { pace: 0.025, spread: 0.05, allowance: 0.02 };
const HALVINGS = 2; // compass search stops after the steps were halved this many times
const SENS_H: Record<Key, number> = { pace: 0.05, spread: 0.1, allowance: 0.04 };

export type Point = Record<Key, number>;

// ------------------------------------------------------------------ evaluation
export interface Eval {
  point: Point;
  seeds: number[];
  loss: number; // 100 - mean check-1 score
  sq: number; // mean squared relative deviation (tie-break)
  rows: { target: string; scenario: string; kpi: string; value: number; unit: string; mean: number | null; relDev: number | null; score: number }[];
  breakdown: Record<string, Breakdown>;
}

interface Scn {
  id: string;
  scenario: unknown;
  tables: ParamTable[];
  targets: Target[];
}

function withPoint(tables: ParamTable[], p: Point): ParamTable[] {
  return tables.map((t) =>
    t.line !== "worker"
      ? t
      : { ...t, params: t.params.map((e) => { const k = KEYS.find((x) => PARAM_IDS[x] === e.id); return k ? { ...e, value: p[k], kind: "fitted" as const, source: "CAL-candidate" } : e; }) },
  );
}

export function evaluate(scns: Scn[], p: Point, seeds: number[]): Eval {
  const rows: Eval["rows"] = [];
  const breakdown: Record<string, Breakdown> = {};
  for (const s of scns) {
    const model: Model = compileScenario(s.scenario, withPoint(s.tables, p));
    const ks = seeds.map((seed) => runShift(model, seed).kpis);
    breakdown[s.id] = breakdownOf(ks);
    for (const t of s.targets) {
      const vals = ks.map((k) => getPath(k, t.kpi));
      const m = vals.every((v) => v !== null) ? mean(vals as number[]) : null;
      const d = relDev(m, t.value);
      rows.push({ target: t.id, scenario: s.id, kpi: t.kpi, value: t.value, unit: t.unit, mean: m, relDev: Number.isFinite(d) ? d : null, score: kpiScore(m, t.value) });
    }
  }
  const loss = 100 - mean(rows.map((r) => r.score));
  const sq = mean(rows.map((r) => (r.relDev === null ? 1e6 : r.relDev * r.relDev)));
  return { point: p, seeds, loss, sq, rows, breakdown };
}

/** Lexicographic order: check-1 loss first (to 1e-9), then the squared deviation, then the point (for a total order). */
export function better(a: Eval, b: Eval): boolean {
  if (Math.abs(a.loss - b.loss) > 1e-9) return a.loss < b.loss;
  if (Math.abs(a.sq - b.sq) > 1e-12) return a.sq < b.sq;
  return key(a.point) < key(b.point);
}
function key(p: Point): string {
  return KEYS.map((k) => p[k].toFixed(6)).join(",");
}

// ------------------------------------------------------------------ search
export interface SearchLog {
  coarse: Eval[];
  shortlist: Eval[];
  path: { point: Point; loss: number; sq: number; steps: Point }[];
  best: Eval;
  evaluations: number;
}

export function search(scns: Scn[], log: (s: string) => void = () => {}): SearchLog {
  let evaluations = 0;
  const coarse: Eval[] = [];
  for (const pace of COARSE.pace) for (const spread of COARSE.spread) for (const allowance of COARSE.allowance) {
    coarse.push(evaluate(scns, { pace, spread, allowance }, COARSE_SEEDS));
    evaluations++;
  }
  log(`coarse grid: ${coarse.length} points on seeds ${COARSE_SEEDS.join(",")}`);
  const ranked = [...coarse].sort((a, b) => (better(a, b) ? -1 : better(b, a) ? 1 : 0));
  const shortlist = ranked.slice(0, SHORTLIST).map((e) => {
    evaluations++;
    return evaluate(scns, e.point, FINE_SEEDS);
  });
  let best = shortlist.reduce((a, b) => (better(b, a) ? b : a));
  log(`shortlist re-evaluated on seeds ${FINE_SEEDS.join(",")}: best ${key(best.point)} loss ${best.loss.toFixed(3)}`);

  const cache: Record<string, Eval> = {};
  for (const e of shortlist) cache[key(e.point)] = e;
  const evalFine = (p: Point) => {
    const k = key(p);
    if (!cache[k]) {
      cache[k] = evaluate(scns, p, FINE_SEEDS);
      evaluations++;
    }
    return cache[k];
  };
  const steps: Point = { ...STEP0 };
  const path: SearchLog["path"] = [{ point: best.point, loss: best.loss, sq: best.sq, steps: { ...steps } }];
  let halvings = 0;
  while (halvings <= HALVINGS) {
    let improved = false;
    for (const dp of [-1, 0, 1]) for (const ds of [-1, 0, 1]) for (const da of [-1, 0, 1]) {
      if (dp === 0 && ds === 0 && da === 0) continue;
      const p: Point = {
        pace: clamp(round6(best.point.pace + dp * steps.pace), BOUNDS.pace),
        spread: clamp(round6(best.point.spread + ds * steps.spread), BOUNDS.spread),
        allowance: clamp(round6(best.point.allowance + da * steps.allowance), BOUNDS.allowance),
      };
      const e = evalFine(p);
      if (better(e, best)) {
        best = e;
        improved = true;
      }
    }
    if (!improved) {
      halvings++;
      if (halvings > HALVINGS) break;
      for (const k of KEYS) steps[k] = round6(steps[k] / 2);
    }
    path.push({ point: best.point, loss: best.loss, sq: best.sq, steps: { ...steps } });
    log(`refine: ${key(best.point)} loss ${best.loss.toFixed(3)} steps ${key(steps)}`);
  }
  return { coarse, shortlist, path, best, evaluations };
}

function clamp(x: number, [a, b]: [number, number]): number {
  return Math.min(b, Math.max(a, x));
}

export function boundsHit(p: Point): string[] {
  const out: string[] = [];
  for (const k of KEYS) {
    if (Math.abs(p[k] - BOUNDS[k][0]) < 1e-9) out.push(`${k} at its lower bound ${BOUNDS[k][0]}`);
    if (Math.abs(p[k] - BOUNDS[k][1]) < 1e-9) out.push(`${k} at its upper bound ${BOUNDS[k][1]}`);
  }
  return out;
}

/** d KPI / d parameter at the best point (central difference, one-sided at a bound), seeds = FINE_SEEDS. */
export function sensitivity(scns: Scn[], best: Eval): { key: Key; lo: number; hi: number; rows: { target: string; dPerUnit: number | null; elasticity: number | null }[] }[] {
  return KEYS.map((k) => {
    const lo = clamp(round6(best.point[k] - SENS_H[k]), BOUNDS[k]);
    const hi = clamp(round6(best.point[k] + SENS_H[k]), BOUNDS[k]);
    const eLo = evaluate(scns, { ...best.point, [k]: lo }, FINE_SEEDS);
    const eHi = evaluate(scns, { ...best.point, [k]: hi }, FINE_SEEDS);
    const rows = best.rows.map((r, i) => {
      const a = eLo.rows[i].mean, b = eHi.rows[i].mean;
      const d = a === null || b === null || hi === lo ? null : (b - a) / (hi - lo);
      const el = d === null || r.mean === null || r.mean === 0 || best.point[k] === 0 ? null : (d * best.point[k]) / r.mean;
      return { target: r.target, dPerUnit: d, elasticity: el };
    });
    return { key: k, lo, hi, rows };
  });
}

// ------------------------------------------------------------------ io
export function loadMagneto(ctx: Pick<ScorerContext, "scenarioDir" | "paramDir" | "targetsPath" | "scope">): Scn[] {
  const targets = readTargets(ctx.targetsPath).filter((t) => inScope({ ...ctx, scope: "slice1" } as ScorerContext, t.scenario));
  const ids = [...new Set(targets.map((t) => t.scenario))].sort();
  return ids.map((id) => {
    const f = loadScenarioFiles(id, ctx.scenarioDir, ctx.paramDir);
    if (f.scenario === null || f.fileErrors.length) throw new Error(`${id}: ${f.fileErrors.join("; ")}`);
    return { id, scenario: f.scenario, tables: f.tables, targets: targets.filter((t) => t.scenario === id) };
  });
}

const pad2 = (n: number) => String(n).padStart(2, "0");
const f = (x: number | null | undefined, d = 3) => (x === null || x === undefined || !Number.isFinite(x) ? "n/a" : x.toFixed(d));

export function writeWorkerTable(path: string, cal: string, report: string, best: Eval, commit: string, hits: string[], targetIds: string[]): void {
  const t = JSON.parse(readFileSync(path, "utf8")) as ParamTable & { summary: string; gaps: string[] };
  t.schema = "params/0.2";
  t.summary =
    "Generic worker-performance parameters, the ONLY fitted parameters of the model (D004 d, D007 d). They are fitted on the magneto line (slice 1) only, by scorer/calibrate.ts, and carried unchanged to every other line, including the chassis lines, whose outputs must never be used to fit them (D003 d). How the sim uses them (sim/src/model/sim.ts): the duration of one operation = operation time (time_s of the operation, from the line's table) x setOpTimeFactor (1 unless changed in the UI) x pace.factor x r / min(men at the station, maxEffectiveMen), with r drawn from a triangular distribution with min 1 - spread, mode 1, max 1 + spread (one PRNG stream per station). After each job a worker owes personal allowance of (job time) x share / (1 - share), so that over a busy day the share of paid time spent on allowance equals the share; waiting time (starved, blocked, waiting for parts) is counted as allowance taken, so allowance only delays work when the man had no waiting time. Kind 'fitted' (schema v0.2): value, the calibration run that produced it (source CAL-NN, report docs/qa/calibration-NN.md) and the targets used, in notes.";
  const common =
    `Fitted by scorer/calibrate.ts, run ${cal} (git commit ${commit.slice(0, 10)}), one shared set for magneto_A, magneto_B_early and magneto_B, on the slice-1 targets ${targetIds.join(", ")}. ` +
    `Loss = 100 - mean check-1 score = ${f(best.loss)} (tie-break: mean squared relative deviation ${f(best.sq, 5)}), seeds ${best.seeds.join(",")}. ` +
    `Search: coarse grid pace ${COARSE.pace[0]}..${COARSE.pace.at(-1)} step 0.05 x spread ${COARSE.spread[0]}..${COARSE.spread.at(-1)} step 0.1 x allowance ${COARSE.allowance[0]}..${COARSE.allowance.at(-1)} step 0.04 on seeds ${COARSE_SEEDS.join(",")}; best ${SHORTLIST} re-evaluated on seeds ${FINE_SEEDS.join(",")}; compass search from steps ${key(STEP0)} halved ${HALVINGS} times. ` +
    `Bounds (justified in scorer/calibrate.ts from general work-measurement practice): pace ${BOUNDS.pace.join("..")}, spread ${BOUNDS.spread.join("..")}, allowance ${BOUNDS.allowance.join("..")}. ` +
    (hits.length ? `BOUND HIT: ${hits.join("; ")}. The bounds were not widened. ` : "No parameter sits on a bound. ") +
    `Full loss surface and sensitivities: ${report}.`;
  const meaning: Record<Key, string> = {
    pace: "Multiplies every operation time (actual time / MTM normal time; 1 = the table times are what men took). ",
    spread: "Half-width of the symmetric triangular spread of each operation time around its mean, as a share of the mean. ",
    allowance: "Personal allowance as a share of paid time, taken from waiting time first. ",
  };
  for (const p of t.params) {
    const k = KEYS.find((x) => PARAM_IDS[x] === p.id);
    if (!k) continue;
    p.value = best.point[k];
    p.kind = "fitted";
    p.source = cal;
    p.locator = report;
    p.quote = "";
    p.ocr_verified = false;
    p.confidence = "low";
    p.notes = meaning[k] + common;
  }
  t.gaps = [
    "No period source for any of the three parameters; all three are fitted on the magneto line only (D004 d).",
    "Learning and fatigue over the day are not modelled (constant pace).",
  ];
  delete (t as Partial<ParamTable>).file;
  writeFileSync(path, JSON.stringify(t, null, 2) + "\n");
}

export function renderReport(cal: string, nn: number, commit: string, dirty: boolean, date: string, s: SearchLog, sens: ReturnType<typeof sensitivity>, hits: string[], secs: number): string {
  const L: string[] = [];
  const b = s.best;
  L.push(`# Calibration ${pad2(nn)} (${cal}): worker-performance parameters on slice 1`, "");
  L.push(`- Commit: \`${commit}\`${dirty ? " (working tree had uncommitted changes)" : ""}`);
  L.push(`- Date: ${date}; runtime ${secs.toFixed(0)} s; ${s.evaluations} parameter sets evaluated`);
  L.push(`- Written by \`npm run calibrate\` (scorer/calibrate.ts). Fits ONLY \`${KEYS.map((k) => PARAM_IDS[k]).join("`, `")}\` (D004 d, D007 d), one shared set for all three magneto scenarios. Every other input is as committed.`);
  L.push(`- Protocol per scenario and seed: warm-up 1 shift, then 1 measured shift of the state's length (the check-1 protocol, D006).`);
  L.push(`- Objective: check-1 loss = 100 - mean check-1 score over the ${b.rows.length} magneto targets; ties broken by the mean squared relative deviation.`, "");

  L.push("## Result", "");
  L.push("| Parameter | Fitted value | Bounds | On a bound? |", "|---|---|---|---|");
  for (const k of KEYS) {
    const on = Math.abs(b.point[k] - BOUNDS[k][0]) < 1e-9 ? "LOWER bound" : Math.abs(b.point[k] - BOUNDS[k][1]) < 1e-9 ? "UPPER bound" : "no";
    L.push(`| \`${PARAM_IDS[k]}\` | ${b.point[k]} | ${BOUNDS[k][0]} .. ${BOUNDS[k][1]} | ${on} |`);
  }
  L.push("", `Loss ${f(b.loss)} (mean check-1 score ${f(100 - b.loss, 1)}); tie-break term ${f(b.sq, 5)}; seeds ${b.seeds.join(",")}.`);
  L.push(hits.length ? `**The best fit sits on a bound: ${hits.join("; ")}. The bounds were not widened (brief, D007 e).**` : "No parameter sits on a bound.", "");
  L.push("| Target | KPI | Target | Sim mean | Deviation | Score |", "|---|---|---|---|---|---|");
  for (const r of b.rows) L.push(`| ${r.target} | ${r.kpi} | ${r.value} ${r.unit} | ${f(r.mean, 2)} | ${r.relDev === null ? "n/a" : (100 * r.relDev).toFixed(1) + " %"} | ${f(r.score, 1)} |`);
  L.push("");
  L.push("Where the paid time goes at the fitted point (share of assigned worker-time, mean over seeds):", "");
  L.push("| Scenario | Units/shift | Working | Blocked | Starved/idle | Waiting for parts | Allowance | Line stops | Chain stopped | Follow events | Bottleneck |", "|---|---|---|---|---|---|---|---|---|---|---|");
  for (const [sid, x] of Object.entries(b.breakdown)) {
    L.push(`| ${sid} | ${f(x.units, 1)} | ${pct(x.work)} | ${pct(x.blocked)} | ${pct(x.starved)} | ${pct(x.waitPart)} | ${pct(x.allowance)} | ${f(x.stops, 1)} | ${pct(x.stoppedShare)} | ${f(x.follows, 1)} | ${x.bottleneck} |`);
  }
  L.push("");

  L.push("## Search", "");
  L.push(`Coarse grid: pace ${COARSE.pace.join(", ")}; spread ${COARSE.spread.join(", ")}; allowance ${COARSE.allowance.join(", ")} (${s.coarse.length} points, seeds ${COARSE_SEEDS.join(",")}).`);
  L.push(`Shortlist: best ${SHORTLIST} coarse points re-evaluated on seeds ${FINE_SEEDS.join(",")}: ${s.shortlist.map((e) => `(${key(e.point)}) ${f(e.loss)}`).join("; ")}.`);
  L.push(`Refinement: compass search over the 26 neighbours, steps ${key(STEP0)} halved ${HALVINGS} times when no neighbour improves; clipped to the bounds.`, "");
  L.push("| Step | pace | spread | allowance | loss | tie-break | step sizes |", "|---|---|---|---|---|---|---|");
  s.path.forEach((p, i) => L.push(`| ${i} | ${p.point.pace} | ${p.point.spread} | ${p.point.allowance} | ${f(p.loss)} | ${f(p.sq, 5)} | ${key(p.steps)} |`));
  L.push("");

  L.push("## Loss surface (coarse grid, seeds " + COARSE_SEEDS.join(",") + ")", "");
  for (const k of KEYS) {
    L.push(`Profile over ${k}: lowest loss over the other two parameters, and where it is reached.`, "");
    L.push(`| ${k} | min loss | at (pace, spread, allowance) | max loss |`, "|---|---|---|---|");
    for (const v of COARSE[k]) {
      const es = s.coarse.filter((e) => e.point[k] === v);
      const lo = es.reduce((a, c) => (better(c, a) ? c : a));
      const hi = Math.max(...es.map((e) => e.loss));
      L.push(`| ${v} | ${f(lo.loss)} | (${key(lo.point)}) | ${f(hi)} |`);
    }
    L.push("");
  }
  const bestA = COARSE.allowance.reduce((a, v) => (Math.abs(v - b.point.allowance) < Math.abs(a - b.point.allowance) ? v : a));
  L.push(`Loss over pace x spread at allowance ${bestA} (nearest grid value to the fit):`, "");
  L.push(`| pace \\ spread | ${COARSE.spread.join(" | ")} |`, `|---|${COARSE.spread.map(() => "---").join("|")}|`);
  for (const p of COARSE.pace) {
    L.push(`| ${p} | ${COARSE.spread.map((sp) => f(s.coarse.find((e) => e.point.pace === p && e.point.spread === sp && e.point.allowance === bestA)?.loss, 1)).join(" | ")} |`);
  }
  L.push("");
  L.push("Per-scenario KPI over pace (coarse grid, spread and allowance at the grid values nearest the fit): mean throughput per shift.", "");
  const bestS = COARSE.spread.reduce((a, v) => (Math.abs(v - b.point.spread) < Math.abs(a - b.point.spread) ? v : a));
  const sids = Object.keys(b.breakdown);
  L.push(`| pace | ${sids.join(" | ")} |`, `|---|${sids.map(() => "---").join("|")}|`);
  for (const p of COARSE.pace) {
    const e = s.coarse.find((x) => x.point.pace === p && x.point.spread === bestS && x.point.allowance === bestA);
    L.push(`| ${p} | ${sids.map((sid) => f(e?.breakdown[sid].units, 1)).join(" | ")} |`);
  }
  L.push("");

  L.push("## Sensitivity at the fitted point (seeds " + FINE_SEEDS.join(",") + ")", "");
  L.push("d KPI / d parameter by a central difference (one-sided at a bound), and the elasticity (relative change of the KPI per relative change of the parameter; n/a at a parameter value of 0).", "");
  L.push(`| Target | ${sens.map((x) => `d/d ${x.key} (${x.lo}..${x.hi})`).join(" | ")} | ${sens.map((x) => `elasticity ${x.key}`).join(" | ")} |`, `|---|${sens.map(() => "---").join("|")}|${sens.map(() => "---").join("|")}|`);
  b.rows.forEach((r, i) => L.push(`| ${r.target} | ${sens.map((x) => f(x.rows[i].dPerUnit, 2)).join(" | ")} | ${sens.map((x) => f(x.rows[i].elasticity, 2)).join(" | ")} |`));
  L.push("");
  L.push("Note: within one scenario the three KPIs carry the same information. With the crew fixed, labour minutes per unit = men x shift minutes / units and interval = shift seconds / units, so the nine targets are three independent data points (one throughput per scenario) for three parameters.", "");
  return L.join("\n");
}

function pct(x: number): string {
  return `${(100 * x).toFixed(1)} %`;
}

function main(argv: string[]): void {
  const write = !argv.includes("--no-write");
  const root = REPO_ROOT;
  const qaDir = join(root, "docs", "qa");
  const nn = nextRound(qaDir);
  const cal = `CAL-${pad2(nn)}`;
  const reportRel = `docs/qa/calibration-${pad2(nn)}.md`;
  const reportPath = join(root, reportRel);
  if (write && existsSync(reportPath)) throw new Error(`${reportRel} exists already: a calibration run is never overwritten (run the scorer round first, or use --no-write)`);
  const ctx = { scenarioDir: join(root, "sim", "scenarios"), paramDir: join(root, "sim", "params"), targetsPath: join(root, "scorer", "targets.json"), scope: "slice1" as const };
  const scns = loadMagneto(ctx);
  const git = gitInfo(root);
  const t0 = performance.now();
  const s = search(scns, (m) => console.log(m));
  const sens = sensitivity(scns, s.best);
  const secs = (performance.now() - t0) / 1000;
  const hits = boundsHit(s.best.point);
  console.log(`\n${cal}: pace ${s.best.point.pace}, spread ${s.best.point.spread}, allowance ${s.best.point.allowance}; loss ${s.best.loss.toFixed(3)} (mean check-1 score ${(100 - s.best.loss).toFixed(1)})`);
  console.log(hits.length ? `BOUND HIT: ${hits.join("; ")} (bounds not widened)` : "no parameter on a bound");
  for (const r of s.best.rows) console.log(`  ${r.target}: sim ${f(r.mean, 2)} vs ${r.value} ${r.unit} (${r.relDev === null ? "n/a" : (100 * r.relDev).toFixed(1) + " %"}, score ${r.score.toFixed(1)})`);
  if (!write) {
    console.log("\n(--no-write: nothing written)");
    return;
  }
  const md = renderReport(cal, nn, git.commit, git.dirty, new Date().toISOString(), s, sens, hits, secs);
  writeFileSync(reportPath, md);
  writeWorkerTable(join(ctx.paramDir, "worker_performance.json"), cal, reportRel, s.best, git.commit, hits, s.best.rows.map((r) => r.target));
  console.log(`\nWrote ${reportRel}\nWrote sim/params/worker_performance.json (kind "fitted", source ${cal})`);
}

const isMain = process.argv[1] && /scorer[\\/]calibrate\.ts$/.test(process.argv[1]);
if (isMain) main(process.argv.slice(2));
