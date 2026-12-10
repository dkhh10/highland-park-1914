// Check 5, interaction (docs/quality_checklist.md section 5). The scorer runs the Playwright
// capability script (scorer/ui/check_ui.ts) itself, in this invocation, and accepts only the
// result file carrying the run id it generated and the scored commit (scorer/lib/ui_runs.ts).
//
// Score = share of the required capabilities that pass, each recomputed here from its checks
// (a capability passes only if it has at least one check, every check passed and it raised no
// error; a required capability missing from the result fails). Pass = 100 %. Excellent = pass,
// plus no console error, no page error and no frame over 100 ms during the script, and (v0.4)
// no "ledger rows only" flag: C4d (buffer size) and C4e (parts delivery) must be shown to move a
// KPI panel row other than the parts ledger (kpi-parts-*), else the summary line flags them.
// v0.5 (QA round 06 N9.5): stricter. C4d and C4e count as FLOW only when a throughput, WIP, lead
// time, interval or labour-per-unit row moved by more than seed noise (scorer/lib/flow_noise.ts);
// wait-for-parts, station or bottleneck rows alone are a "supply effect only": the capability
// passes, "excellent" is withheld, and both are reported.
// No ui/ directory: 0 "not built". No browser: 0 with the reason.

import { existsSync } from "node:fs";
import { join } from "node:path";
import type { CheckResult, ScorerContext } from "../lib/types";
import { browserLaunchFailed, runMeasurementScript, type ScriptRun } from "../lib/ui_runs";
import { evaluateFlow, FLOW_CHECKED, WHATIF, type FlowCap, type FlowEval } from "../lib/flow_noise";
import { loadModel } from "../lib/runner";

export const UI_SCHEMA = "hp-check5-ui/1";

/** The capabilities of CLAUDE.md section 1 the script must cover (ids of scorer/ui/check_ui.ts). */
export const REQUIRED_CAPABILITIES: { id: string; what: string }[] = [
  { id: "C1a", what: "watch production" },
  { id: "C1b", what: "walk in first person" },
  { id: "C1c", what: "fly over the plant" },
  { id: "C2", what: "switch State A / B" },
  { id: "C3", what: "inspect a station and a worker (citation shown)" },
  { id: "C4a", what: "change staffing" },
  { id: "C4b", what: "change operation times" },
  { id: "C4c", what: "change line speed" },
  { id: "C4d", what: "change buffer sizes" },
  { id: "C4e", what: "change parts delivery" },
  { id: "C4f", what: "add and remove a conveyor segment" },
  { id: "C5", what: "time controls" },
  { id: "C6", what: "KPI panel updates" },
];

/** Excellent: no frame longer than this during the script (checklist 5). */
export const EXCELLENT_MAX_FRAME_MS = 100;

interface UiCheck { name: string; pass: boolean; detail: string }
interface UiCap { id: string; capability: string; pass: boolean; checks: UiCheck[]; error?: string; info?: Record<string, unknown> }

export interface CapRow {
  id: string;
  capability: string;
  pass: boolean;
  declaredPass: boolean | null;
  reason: string | null;
  checks: UiCheck[];
  kpiRowsChanged: string[] | null;
}

/** Flow evaluation per capability (v0.5): only `flow` is read for scoring; the rest is reported. */
export type FlowByCap = Partial<Record<FlowCap, Pick<FlowEval, "flow"> & Partial<FlowEval>>>;

/** Pure scoring of a hp-check5-ui/1 result (already bound to this run) and the flow evaluation of C4d and C4e. */
export function scoreUiResult(r: Record<string, unknown>, flow: FlowByCap = {}): { score: number; pass: boolean; excellent: boolean; rows: CapRow[]; excellentDetail: Record<string, unknown>; failures: string[]; ledgerOnly: string[]; supplyOnly: string[] } {
  const caps = (Array.isArray(r.capabilities) ? r.capabilities : []) as UiCap[];
  const rows: CapRow[] = REQUIRED_CAPABILITIES.map(({ id, what }) => {
    const c = caps.find((x) => x && x.id === id);
    if (!c) return { id, capability: what, pass: false, declaredPass: null, reason: "missing from the result", checks: [], kpiRowsChanged: null };
    const checks = Array.isArray(c.checks) ? c.checks : [];
    const failed = checks.filter((x) => x.pass !== true);
    const pass = !c.error && checks.length > 0 && failed.length === 0;
    const reason = c.error ? `error: ${c.error}` : checks.length === 0 ? "no checks recorded" : failed.length ? failed.map((x) => `${x.name}: ${x.detail}`).join("; ") : null;
    const changed = c.info && Array.isArray(c.info.kpiRowsChanged) ? (c.info.kpiRowsChanged as string[]) : null;
    return { id, capability: c.capability ?? what, pass, declaredPass: typeof c.pass === "boolean" ? c.pass : null, reason, checks, kpiRowsChanged: changed };
  });
  const extra = caps.filter((c) => c && !REQUIRED_CAPABILITIES.some((q) => q.id === c.id)).map((c) => c.id);
  const passed = rows.filter((x) => x.pass).length;
  const score = (100 * passed) / REQUIRED_CAPABILITIES.length;
  const pass = passed === REQUIRED_CAPABILITIES.length;
  const ex = (r.excellent ?? {}) as { consoleErrors?: unknown; pageErrors?: unknown; longFramesOver100ms?: unknown; framesSeen?: unknown; maxFrameMsLast600?: unknown; note?: unknown };
  const consoleErrors = Array.isArray(ex.consoleErrors) ? (ex.consoleErrors as string[]) : null;
  const pageErrors = Array.isArray(ex.pageErrors) ? (ex.pageErrors as string[]) : null;
  const longFrames = typeof ex.longFramesOver100ms === "number" ? ex.longFramesOver100ms : null;
  const maxFrame = typeof ex.maxFrameMsLast600 === "number" ? ex.maxFrameMsLast600 : null;
  // v0.4 (QA round 05 N4.3, D012): buffer size and parts delivery that move only parts-ledger rows
  // of the KPI panel are flagged; the pass stands as recorded, "excellent" is withheld.
  const ledgerOnly = rows.filter((x) => LEDGER_CHECKED.includes(x.id) && x.pass && ledgerRowsOnly(x.kpiRowsChanged)).map((x) => x.id);
  // v0.5 (QA round 06 N9.5): no flow row beyond seed noise (or no evaluation) = supply effect only.
  const supplyOnly = rows.filter((x) => (FLOW_CHECKED as string[]).includes(x.id) && x.pass && flow[x.id as FlowCap]?.flow !== true).map((x) => x.id);
  const excellent = pass && ledgerOnly.length === 0 && supplyOnly.length === 0 && consoleErrors !== null && consoleErrors.length === 0 && pageErrors !== null && pageErrors.length === 0 && longFrames === 0 && maxFrame !== null && maxFrame <= EXCELLENT_MAX_FRAME_MS;
  const failures = rows.filter((x) => !x.pass).map((x) => `${x.id} (${x.capability}) fails: ${x.reason}`);
  for (const x of rows) if (x.declaredPass !== null && x.declaredPass !== x.pass) failures.push(`${x.id}: the script declared pass=${x.declaredPass}, its own checks say ${x.pass} (the scorer uses its checks)`);
  return {
    score, pass, excellent, rows, failures, ledgerOnly, supplyOnly,
    excellentDetail: { consoleErrors, pageErrors, longFramesOver100ms: longFrames, framesSeen: ex.framesSeen ?? null, maxFrameMsLast600: maxFrame, measurementNote: ex.note ?? null, extraCapabilities: extra, ledgerRowsOnly: ledgerOnly, supplyEffectOnly: supplyOnly },
  };
}

/** State hashes of a v0.4 result's check "simulation state diverges from the no-change run": "<base> vs <after>". */
export function hashesFromCheckText(checks: { name: string; detail: string }[]): { base: string; after: string } | null {
  const c = checks.find((x) => /simulation state diverges/.test(x.name));
  const m = c ? /^([0-9a-f]{8,}) vs ([0-9a-f]{8,})$/.exec(c.detail.trim()) : null;
  return m ? { base: m[1], after: m[2] } : null;
}

/** Flow evaluation of C4d and C4e of one result (headless sim, seeds of the context). */
export function flowEvaluations(ctx: ScorerContext, r: Record<string, unknown>): { evals: Partial<Record<FlowCap, FlowEval>>; problems: string[] } {
  const caps = (Array.isArray(r.capabilities) ? r.capabilities : []) as UiCap[];
  const evals: Partial<Record<FlowCap, FlowEval>> = {};
  const problems: string[] = [];
  for (const id of FLOW_CHECKED) {
    const c = caps.find((x) => x && x.id === id);
    if (!c) continue;
    const info = { ...(c.info ?? {}) } as Record<string, unknown>;
    if (!info.hashBase && Array.isArray(c.checks)) info.hashes = hashesFromCheckText(c.checks);
    const sid = typeof info.scenarioId === "string" ? info.scenarioId : WHATIF.scenarioId;
    const m = loadModel(sid, ctx.scenarioDir, ctx.paramDir);
    if (!m.ok) {
      problems.push(`${id}: scenario ${sid} does not load (${m.errors.slice(0, 2).join("; ")}); flow not evaluated`);
      continue;
    }
    evals[id] = evaluateFlow(m.model, id, info, ctx.seeds);
  }
  return { evals, problems };
}

/** What-if capabilities whose evidence is checked for parts-ledger-only KPI rows (v0.4). */
export const LEDGER_CHECKED = ["C4d", "C4e"];
/** KPI panel rows of the parts ledger (stock level, parts arrived): not flow KPIs. */
export const LEDGER_ROW = /^kpi-parts-/;
/** True when no flow row is shown to have moved: no list recorded, or every changed row is a parts-ledger row. */
export function ledgerRowsOnly(changed: string[] | null): boolean {
  return changed === null || changed.every((r) => LEDGER_ROW.test(r));
}

export function check5FromRun(run: ScriptRun | null, reasonIfNone: string, ctx: ScorerContext | null = null): CheckResult {
  const base = { check: 5, name: "Interaction" } as const;
  if (!run) return { ...base, score: 0, pass: false, status: "not_run", reason: reasonIfNone, failures: [], details: null };
  const meta = { runId: run.runId, commit: run.commit, exitCode: run.exitCode, seconds: run.seconds };
  if (!run.result) {
    const why = browserLaunchFailed(`${run.problem} ${run.stderrTail}`) ? `no browser could be launched: ${run.problem}` : `no valid result: ${run.problem}`;
    return { ...base, score: 0, pass: false, status: "not_run", reason: why, failures: [], details: { ...meta, stderrTail: run.stderrTail } };
  }
  const fe = ctx ? flowEvaluations(ctx, run.result) : { evals: {}, problems: ["flow not evaluated (no scorer context)"] };
  const s = scoreUiResult(run.result, fe.evals);
  const r = run.result;
  const flowWord = (id: string) => (fe.evals[id as FlowCap]?.flow ? "flow" : "supply effect only");
  const flowNote = (FLOW_CHECKED as string[]).filter((id) => s.rows.some((x) => x.id === id && x.pass)).map((id) => `${id} ${flowWord(id)}`).join(", ");
  return {
    ...base,
    score: s.score,
    pass: s.pass,
    status: "scored",
    reason: `${s.rows.filter((x) => x.pass).length} of ${s.rows.length} capabilities pass${s.ledgerOnly.length ? `; FLAG: ${s.ledgerOnly.join(", ")} pass on parts-ledger rows only (no flow KPI moved; excellent withheld)` : ""}${flowNote ? `; ${flowNote}${s.supplyOnly.length ? " (no throughput, WIP, lead-time, interval or labour row beyond seed noise: excellent withheld)" : ""}` : ""}${s.pass ? (s.excellent ? "; excellent (no console error, no frame over 100 ms)" : "; not excellent") : ""}`,
    failures: s.failures,
    details: { ...meta, measuredAt: r.measuredAt, browser: r.browser, backend: r.backend, capabilities: s.rows, excellent: s.excellent, excellentDetail: s.excellentDetail, flow: fe.evals, flowProblems: fe.problems, file: run.file },
  };
}

/** Runs the capability script in this invocation and scores it. */
export async function check5(ctx: ScorerContext, commit: string, opts: { skip?: string } = {}): Promise<{ result: CheckResult; run: ScriptRun | null }> {
  if (!existsSync(join(ctx.root, "ui"))) return { result: check5FromRun(null, "not built: no ui/ directory"), run: null };
  if (opts.skip) return { result: check5FromRun(null, `not run: ${opts.skip}`), run: null };
  const run = await runMeasurementScript(ctx.root, "scorer/ui/check_ui.ts", UI_SCHEMA, commit);
  return { result: check5FromRun(run, "", ctx), run };
}
