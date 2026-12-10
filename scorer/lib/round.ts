// Round bookkeeping and the round report (docs/qa/round-NN.md and round-NN.scores.json).

import { existsSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { execSync } from "node:child_process";
import { join } from "node:path";
import type { CheckResult, ScorerContext } from "./types";
import type { Diagnostics } from "./diagnostics";
import { renderSensitivity } from "./sensitivity";
import { renderCheck4, renderCheck5, renderCheck6 } from "./render_checks456";

/** The diagnostics section: information only, never part of a score. */
export function renderDiagnostics(diag: Diagnostics): string[] {
  const L: string[] = [];
  const r2 = (x: number | null) => (x === null ? "n/a (no men)" : x.toFixed(2));
  const s1 = (x: number | null) => (x === null ? "n/a" : x.toFixed(1));
  L.push("## Diagnostics (information only, not scored)", "");
  L.push("### Input consistency of paced lines (inputs only, no simulation)", "");
  if (diag.consistency.length === 0) L.push("No paced line in scope.", "");
  else {
    L.push("Slot = pitch / speed, the time between units the chain presents. Work content = sum of the nominal operation times (pace 1) of the line's work stations. A ratio above 1 means the inputs cannot be balanced at that speed and pitch: the chain must stop, or work must leave unfinished. \"At pace\" multiplies by the scenario's worker pace factor (an input; see the header if it is fitted).", "");
    L.push("| Scenario | Transport | Slot (s) | Men | Work content (s/unit) | Per man (s) | Per man / slot | At pace | Largest station (s) | Largest / slot | At pace |", "|---|---|---|---|---|---|---|---|---|---|---|");
    for (const c of diag.consistency) {
      const ms = c.maxStation;
      L.push(`| ${c.scenario} | ${c.transport} | ${c.slotS.toFixed(2)} | ${c.menAssigned} | ${c.workContentS.toFixed(1)} | ${s1(c.perManS)} | ${r2(c.perManRatio)} | ${r2(c.perManAtPaceRatio)} (x${c.pace}) | ${ms.id}: ${s1(ms.timeS)} (${ms.effectiveMen} eff. men) | ${r2(ms.ratio)} | ${r2(c.maxStationAtPaceRatio)} |`);
    }
    L.push("");
  }
  L.push("### Incomplete-work policies side by side (check-1 protocol, mean over seeds)", "");
  if (diag.policies.length === 0) L.push("No paced line in scope.", "");
  else {
    L.push("The scenario's own setting is marked. A policy needing structure the scenario does not declare is not available; the scorer does not invent it.", "");
    L.push("| Scenario | Policy | Units/shift | Labour min/unit | Chain stopped | Line stops | Follow events | Incomplete events | Units repaired |", "|---|---|---|---|---|---|---|---|---|");
    for (const p of diag.policies) {
      for (const r of p.rows) {
        const name = `${r.policy}${r.scenarioSetting ? " (scenario)" : ""}`;
        if (!r.available) L.push(`| ${p.scenario} | ${name} | not available: ${r.reason} | | | | | | |`);
        else L.push(`| ${p.scenario} | ${name} | ${s1(r.units ?? null)} | ${r.labourMinPerUnit === null || r.labourMinPerUnit === undefined ? "n/a" : r.labourMinPerUnit.toFixed(2)} | ${(100 * (r.stoppedShare ?? 0)).toFixed(1)} % | ${s1(r.stops ?? null)} | ${s1(r.follows ?? null)} | ${s1(r.incompletes ?? null)} | ${s1(r.unitsRepaired ?? null)} |`);
      }
    }
    L.push("");
  }
  L.push("### Attribution of world layout values (world/layout/*.json)", "");
  L.push("Each number in a layout file counted under its nearest attribution (\"source\" on an enclosing object, \"src\" to a provenance entry, a sibling \"<key>_src\", or v0.5 per-item photo provenance: resolving photo ids + confidence + a reason, read as an estimate). A source counts only if every id resolves in docs/sources.md; \"estimate\" and \"derived\" are estimates. Shares over one fixed denominator (all numbers), so adding unattributed numbers can only raise the unattributed and not-sourced shares. Unattributed numbers are a failure line of check 7 (v0.5). Parameter references are covered by check 7.", "");
  L.push("| File | Numbers | Sourced | Estimate (of which photo provenance) | Unattributed (of which unresolved) | Sourced share | Estimate share | Unattributed share | Not sourced (estimate + unattributed) |", "|---|---|---|---|---|---|---|---|---|");
  const pc = (x: number | null) => (x === null ? "n/a" : `${(100 * x).toFixed(1)} %`);
  for (const x of [...diag.layout.files, diag.layout.total]) {
    L.push(`| ${x.file === "all" ? "**all**" : x.file} | ${x.numbers} | ${x.sourced} | ${x.estimate} (${x.photoEstimate}) | ${x.unattributed} (${x.unresolved}) | ${pc(x.sourcedShare)} | ${pc(x.estimateShare)} | ${pc(x.unattributedShare)} | ${pc(x.notSourcedShare)} |`);
  }
  L.push("");
  return L;
}

/**
 * The next round number: one after the highest round report (round-NN.md or round-NN.scores.json).
 * Inputs the QA critic writes before running the round (round-NN.visual.json, the blind key) do
 * not allocate a round, so `--round` then scores exactly those inputs.
 */
export function nextRound(qaDir: string): number {
  if (!existsSync(qaDir)) return 1;
  let max = 0;
  for (const f of readdirSync(qaDir)) {
    const m = /^round-(\d+)\.(md|scores\.json)$/.exec(f);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return max + 1;
}

/** The scorer version the round header names (docs/interfaces/scorer.md). */
export const SCORER_VERSION = "v0.4";

/** Tracked files with modifications (staged or not), from `git status --porcelain` lines; untracked ("??") excluded. */
export function modifiedTrackedFrom(porcelain: string): string[] {
  return porcelain.split("\n").filter((l) => l.length > 3 && !l.startsWith("??") && !l.startsWith("!!")).map((l) => l.slice(3).trim());
}

export function gitInfo(root: string): { commit: string; dirty: boolean; modifiedTracked: string[] } {
  try {
    const commit = execSync("git rev-parse HEAD", { cwd: root, encoding: "utf8" }).trim();
    const porcelain = execSync("git status --porcelain", { cwd: root, encoding: "utf8" });
    return { commit, dirty: porcelain.trim().length > 0, modifiedTracked: modifiedTrackedFrom(porcelain) };
  } catch {
    return { commit: "unknown (not a git checkout)", dirty: true, modifiedTracked: ["(not a git checkout)"] };
  }
}

/**
 * `--round` scores a commit, so the tracked tree must be that commit (QA round 05 N4.10). Untracked
 * files (the critic's inputs, renders) are allowed; a modified tracked file refuses the round.
 */
export function assertRoundTree(git: { commit: string; modifiedTracked: string[] }): void {
  if (git.modifiedTracked.length) {
    throw new Error(`--round refuses a working tree with modified tracked files (it would label uncommitted work with ${git.commit.slice(0, 10)}): ${git.modifiedTracked.join(", ")}. Commit or stash them, then run the round.`);
  }
}

/** Commit and clean-tree flag for a render sidecar (scorer/ui/render.ts). */
export function renderBuildInfo(root: string): { commit: string; treeClean: boolean; modifiedTracked: string[] } {
  const g = gitInfo(root);
  return { commit: g.commit, treeClean: g.modifiedTracked.length === 0, modifiedTracked: g.modifiedTracked };
}

export function overall(checks: CheckResult[]): number {
  const s = checks.filter((c) => c.status !== "judge_only").map((c) => c.score ?? 0);
  return s.reduce((a, b) => a + b, 0) / s.length;
}

const f1 = (x: number | null | undefined, d = 1) => (x === null || x === undefined || !Number.isFinite(x) ? "n/a" : x.toFixed(d));
const pad2 = (n: number) => String(n).padStart(2, "0");

export function summaryTable(checks: CheckResult[], leakage: { pass: boolean; hits: unknown[]; allowed?: unknown[]; stale?: unknown[] }): string {
  const rows = checks.map((c) => `| ${c.check} | ${c.name} | ${c.status === "judge_only" ? "judge only" : f1(c.score)} | ${c.status === "judge_only" ? "-" : c.pass ? "PASS" : "FAIL"} | ${c.reason ?? (c.failures.length ? `${c.failures.length} failure line(s), see below` : "")} |`);
  return [
    "| # | Check | Score | Pass | Note |",
    "|---|---|---|---|---|",
    ...rows,
    `| | **Overall (builders: mean of 1, 3-7; check 2 judge only)** | **${f1(overall(checks))}** | | ${leakage.pass ? "" : "**includes check 7 at 0: the leakage scan FAILED (guardrail 1 gates check 7)**"} |`,
    `| | Leakage scan (part of check 7) | ${leakage.hits.length} hit(s) | ${leakage.pass ? "PASS" : "FAIL"} | ${leakage.allowed?.length ?? 0} allowlisted hit(s)${leakage.stale?.length ? `; ${leakage.stale.length} STALE allowlist entr${leakage.stale.length === 1 ? "y" : "ies"}` : ""} |`,
  ].join("\n");
}

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

/** kind "round": a numbered QA round (npm run score -- --round); "scratch": any other run, written to scorer/out/. */
export function renderRound(ctx: ScorerContext, git: { commit: string; dirty: boolean }, date: string, checks: CheckResult[], diag?: Diagnostics, kind: "round" | "scratch" = "round"): string {
  const byNo = (n: number) => checks.find((c) => c.check === n) as CheckResult;
  const c1 = byNo(1), c3 = byNo(3), c7 = byNo(7);
  const d1 = c1.details as Any, d3 = c3.details as Any, d7 = c7.details as Any;
  const L: string[] = [];
  if (kind === "round") L.push(`# QA round ${pad2(ctx.round)}: scorer output`, "");
  else L.push(`# Scratch scorer run (not a QA round)`, "", `Written by \`npm run score\` without \`--round\`: a working check, not part of the QA record. Only \`npm run score -- --round\` writes the next \`docs/qa/round-${pad2(ctx.round)}\`.`, "");
  L.push(`- Commit: \`${git.commit}\`${git.dirty ? " (working tree had uncommitted changes)" : ""}`);
  L.push(`- Date: ${date}`);
  L.push(`- Scope: ${ctx.scope}`);
  L.push(`- Seeds: ${ctx.seeds.join(", ")}; protocol: warm-up 1 shift from an empty line, then 1 measured shift of the state's sourced length (D006)`);
  L.push(`- Written by \`npm run score${kind === "round" ? " -- --round" : ""}\` (scorer ${SCORER_VERSION}). This file is generated; the QA critic adds notes in a separate section or file.`);
  if (diag) {
    const bad = diag.fitted.filter((f) => f.notConverged);
    if (bad.length) {
      L.push(`- **WARNING: fitted values from a calibration flagged NOT CONVERGED are in use.** Every KPI of a scenario that uses them inherits this. ${bad.map((f) => `\`${f.id}\` = ${JSON.stringify(f.value)} (${f.source}, used by ${f.usedBy.join(", ") || "no scenario in scope"}): ${f.reasons.join("; ")}`).join(". ")}.`);
    } else if (diag.fitted.length) L.push(`- Fitted values in use: ${diag.fitted.map((f) => `\`${f.id}\` (${f.source})`).join(", ")}; none flagged not converged.`);
  }
  L.push("");
  L.push("## Summary", "", summaryTable(checks, d7.leakage), "");

  // ---- check 1
  L.push("## Check 1: historical fit", "");
  L.push(`Average ${f1(d1.average)}, minimum ${f1(d1.minimum)}. Pass rule: average >= 70 and no KPI below 40. Score per KPI: 100 within +-10 %, linear to 0 at +-50 %.`, "");
  L.push("| Target | Scenario | KPI | Target value | Sim mean | Seed min..max | SD | Deviation | Score | Note |", "|---|---|---|---|---|---|---|---|---|---|");
  for (const r of d1.rows as Any[]) {
    L.push(`| ${r.target} | ${r.scenario} | ${r.kpi} | ${r.targetValue} ${r.unit} | ${f1(r.mean, 2)} | ${f1(r.min, 2)}..${f1(r.max, 2)} | ${f1(r.sd, 2)} | ${r.relDev === null ? "n/a" : (100 * r.relDev).toFixed(1) + " %"} | ${f1(r.score)} | ${r.reason ?? ""} |`);
  }
  L.push("");
  for (const [sid, s] of Object.entries(d1.scenarios as Record<string, Any>)) {
    if (s.loads) {
      L.push(`**${sid}** loads. Reported, not scored (no sourced target, D001/D006): lead time mean ${f1(s.info.leadTimeMeanMin, 2)} min, p90 ${f1(s.info.leadTimeP90Min, 2)} min, WIP ${f1(s.info.wipMean, 2)}, workers assigned ${s.info.workersAssigned}, bottleneck ${s.info.bottleneck}.`, "");
    } else {
      L.push(`**${sid} does not load.** Exact reasons (${s.errors.length}):`, "");
      for (const e of s.errors) L.push(`- ${e}`);
      L.push("");
    }
  }
  const loaded = Object.entries(d1.scenarios as Record<string, Any>).filter(([, x]) => x.loads && x.breakdown);
  if (loaded.length) {
    const pc = (x: number) => `${(100 * x).toFixed(1)} %`;
    L.push("Where the paid time goes in the measured shift (share of assigned worker-time over all stations, mean over seeds; reported, not scored):", "");
    L.push("| Scenario | Units/shift | Working | Blocked | Starved/idle | Waiting for parts | Allowance | Line stops | Chain stopped | Follow events | Bottleneck |", "|---|---|---|---|---|---|---|---|---|---|---|");
    for (const [sid, x] of loaded) {
      const b = x.breakdown;
      L.push(`| ${sid} | ${f1(b.units)} | ${pc(b.work)} | ${pc(b.blocked)} | ${pc(b.starved)} | ${pc(b.waitPart)} | ${pc(b.allowance)} | ${f1(b.stops)} | ${pc(b.stoppedShare)} | ${f1(b.follows)} | ${b.bottleneck} |`);
    }
    L.push("");
  }
  if ((d1.untargetedScenarios as string[]).length) L.push(`Scenarios without targets in builder scope (reported only, D003): ${(d1.untargetedScenarios as string[]).join(", ")}.`, "");
  if (diag?.neutralPace) {
    const np = diag.neutralPace;
    L.push(`### Information, not scored: check 1 at neutral pace`, "");
    L.push(`The same protocol and formula with the worker pace factor at ${np.pace.toFixed(2)} (operation times as the tables state them; fitted value ${np.rows[0]?.fittedPace ?? "n/a"}), spread and allowance as fitted. Average ${f1(np.average)}, minimum ${f1(np.minimum)}: would ${np.wouldPass ? "pass" : "FAIL"} the check-1 rule. Shows how much of check 1 the fitted pace carries.${np.notRun.length ? ` Not run: ${np.notRun.join("; ")}.` : ""}`, "");
    L.push("| Target | Scenario | KPI | Target value | Sim mean at pace 1.0 | Deviation | Score |", "|---|---|---|---|---|---|---|");
    for (const r of np.rows) L.push(`| ${r.target} | ${r.scenario} | ${r.kpi} | ${r.targetValue} | ${f1(r.mean, 2)} | ${r.relDev === null ? "n/a" : (100 * r.relDev).toFixed(1) + " %"} | ${f1(r.score)} |`);
    L.push("");
  }

  // ---- check 2
  L.push("## Check 2: holdout prediction", "", byNo(2).reason ?? "", "");

  // ---- check 3
  L.push("## Check 3: causal plausibility", "");
  const subs = Object.keys(d3.subScores ?? {});
  if (subs.length) {
    L.push(`| Scenario | ${subs.join(" | ")} |`, `|---|${subs.map(() => "---").join("|")}|`);
    for (const sid of d3.scenarios as string[]) L.push(`| ${sid} | ${subs.map((s) => f1(d3.perScenario[sid][s].score)).join(" | ")} |`);
    L.push(`| **mean** | ${subs.map((s) => f1(d3.subScores[s])).join(" | ")} |`, "");
  }
  L.push("Pass rule: every subtest >= 90 in every scenario. Little's law is tested over a window of 10 measured shifts after the warm-up (edge bias about lead time / window). Browser parity: the same scenario, seed and commands run headless in Node and in a real browser Web Worker (Vite bundle of sim/worker, Playwright); state hashes at every checkpoint, the final KPI report, the event stream (count and digest) and a snapshot/restore replay must all be identical, else 0.", "");
  const bi = d3.browser as { launched: boolean; how: string; version: string | null; userAgent: string | null } | null | undefined;
  L.push(bi ? (bi.launched ? `Browser used for parity: ${bi.how} ${bi.version ?? ""}${bi.userAgent ? ` (${bi.userAgent})` : ""}.` : `Browser parity not measured: ${bi.how}.`) : "Browser parity was not run in this invocation.", "");
  const wk = d3.webkit as { available: boolean; how: string; version: string | null; userAgent: string | null } | null | undefined;
  if (bi) L.push(wk?.available ? `WebKit parity also run (a scenario scores 100 only if both engines match Node): ${wk.how} ${wk.version ?? ""}${wk.userAgent ? ` (${wk.userAgent})` : ""}.` : `WebKit parity: ${wk ? wk.how : "not available"} (the subtest is the Chromium result).`, "");
  const pr = (d3.scenarios as string[]).map((sid) => [sid, d3.perScenario[sid]?.determinism_browser?.detail] as [string, Any]).filter(([, d]) => d && d.checkpoints);
  if (pr.length) {
    L.push("| Scenario | Seed | Checkpoints equal | KPI report equal | Events (Node / browser) | Snapshot replay equal |", "|---|---|---|---|---|---|");
    for (const [sid, d] of pr) {
      L.push(`| ${sid} | ${d.seed} | ${(d.checkpoints as Any[]).filter((c) => c.equal).length} of ${d.checkpoints.length} | ${d.kpisEqual ? "yes" : "NO"} | ${d.events.count} / ${d.eventsBrowser.count}${d.eventsEqual ? " (same digest)" : " (DIFFERENT)"} | ${d.replayEqual ? "yes" : "NO"} |`);
    }
    L.push("");
  }
  const arms = (d3.scenarios as string[]).map((sid) => [sid, d3.perScenario[sid]?.bottleneck?.detail?.causalArm] as [string, Any]).filter(([, a]) => a);
  if (arms.length) {
    L.push("Causal arm of the bottleneck subtest (QA round 04 C7): relieve the bottleneck the detector names (seed 1) and compare mean units per shift over all seeds (common random numbers). It counts as one more prediction on lines that are not transport-capped; a paced line whose mean output reaches 99 % of the chain's slot rate (shift x speed / pitch) is transport-capped and reported here only. v0.4 (QA round 05 N4.7): \"raised\" needs a gain above run-to-run noise, the larger seed-to-seed standard deviation of units per shift of the base and the relieved runs.", "");
    L.push("| Scenario | Named bottleneck | Relief | Chain cap (units/shift) | Capped | Units/shift before | After relief | Gain | Noise threshold (seed SD) | Raised | Counted |", "|---|---|---|---|---|---|---|---|---|---|---|");
    for (const [sid, a] of arms) {
      L.push(`| ${sid} | ${a.named ?? "none"} (${a.kind}) | ${a.relief} | ${a.capUnitsPerShift === null ? "no chain" : `${f1(a.capUnitsPerShift)} (${a.capTransport})`} | ${a.capped ? "yes" : "no"} | ${f1(a.baseUnitsMean, 2)} | ${f1(a.relievedUnitsMean, 2)} | ${f1(a.gain, 2)} | ${f1(a.noiseThreshold, 2)} | ${a.raised === null ? "n/a" : a.raised ? "yes" : "NO"} | ${a.counted ? "yes" : "no (reported separately)"} |`);
    }
    L.push("");
    const withPairs = arms.filter(([, a]) => Array.isArray(a.diffs));
    if (withPairs.length) {
      L.push("Paired view of the same runs (v0.5, QA round 06 N9.7; information only, the noise rule above stays the gate): per seed, units per shift of the base and the relieved run share the seed, so the per-seed difference removes the variation they have in common. Paired t = mean difference / (SD of differences / sqrt(n)), df = n - 1, one-sided p for \"relief raises output\".", "");
      L.push("| Scenario | Seeds | Base units per seed | Relieved units per seed | Difference per seed | Mean difference | SD of differences | Paired t | df | One-sided p |", "|---|---|---|---|---|---|---|---|---|---|");
      const pv = (p: number | null) => (p === null ? "n/a" : p < 1e-4 ? p.toExponential(1) : p.toFixed(4));
      for (const [sid, a] of withPairs) {
        const p = a.paired ?? {};
        L.push(`| ${sid} | ${(a.seeds as number[]).join(",")} | ${(a.baseUnits as number[]).join(", ")} | ${(a.relievedUnits as number[]).join(", ")} | ${(a.diffs as number[]).join(", ")} | ${f1(p.meanDiff, 2)} | ${f1(p.sdDiff, 2)} | ${p.t === null || p.t === undefined ? `n/a${p.degenerate ? ` (${p.degenerate})` : ""}` : f1(p.t, 2)} | ${p.df ?? "n/a"} | ${pv(p.pOneSided ?? null)} |`);
      }
      L.push("");
    }
  }
  if (c3.failures.length) {
    L.push("Failures:", "");
    for (const f of c3.failures) L.push(`- ${f}`);
    L.push("");
  }

  // ---- checks 4-6
  L.push(...renderCheck4(byNo(4)), ...renderCheck5(byNo(5)), ...renderCheck6(byNo(6)));

  // ---- check 7
  L.push("## Check 7: sourcing", "");
  L.push(`Items passing: ${d7.items.passed} of ${d7.items.total} (item score ${f1(d7.itemScore ?? c7.score)}; pass only at 100 % and a clean leakage scan). ${d7.leakageGate && !d7.leakageGate.pass ? `**Check 7 score ${f1(c7.score)}: capped at 0 because the leakage scan fails (guardrail 1 gates check 7).**` : `Check 7 score ${f1(c7.score)}.`}`);
  L.push(`- Parameter references in scenarios: ${d7.scenarioRefs.resolved} of ${d7.scenarioRefs.total} resolve to a sourced or estimated value with a known source.`);
  L.push(`- Table entries with a value: ${d7.tableSources.resolved} of ${d7.tableSources.total} name a source id that resolves in docs/sources.md (${d7.sourceIdsKnown} source ids known).`);
  L.push(`- D-entries classified as source conflicts: ${(d7.conflictEntries as Any[]).map((c) => `${c.id} (${c.sources.join(", ")}: ${c.ok ? "names two or more" : "FAILS"})`).join("; ") || "none"}.`);
  const sh = d7.shares;
  const kinds = (k: Record<string, number>) => Object.entries(k).map(([a, b]) => `${a} ${b}`).join(", ");
  L.push(`- All tables: ${sh.allTables.entries} entries (${kinds(sh.allTables.byKind)}); estimate share ${(100 * sh.allTables.estimateShareOfValued).toFixed(1)} % of valued entries, derived ${(100 * sh.allTables.derivedShareOfValued).toFixed(1)} %.`);
  L.push(`- Used by scenarios: ${sh.usedByScenarios.entries} entries (${kinds(sh.usedByScenarios.byKind)}); estimate share ${(100 * sh.usedByScenarios.estimateShareOfValued).toFixed(1)} % of valued, derived ${(100 * sh.usedByScenarios.derivedShareOfValued).toFixed(1)} %.`);
  const sens = (d7.sensitivityTables ?? []) as Any[];
  L.push(`- Sensitivity tables (sim/params/sensitivity/, never a baseline): ${sens.length ? sens.map((t) => `${t.file}: ${t.resolved} of ${t.total} sources resolve`).join("; ") : "none"}.`);
  if (d7.layout) {
    const lt = d7.layout.total;
    const pc = (x: number | null) => (x === null ? "n/a" : `${(100 * x).toFixed(1)} %`);
    L.push(`- World layout values (v0.5: unattributed numbers are a failure line above ${d7.layout.threshold}; not part of the score): ${lt.numbers} numbers in world/layout/*.json: sourced ${lt.sourced} (${pc(lt.sourcedShare)}), estimate ${lt.estimate} (${pc(lt.estimateShare)}; ${lt.photoEstimate} by per-item photo provenance), unattributed ${lt.unattributed} (${pc(lt.unattributedShare)}; ${lt.unresolved} unresolved); not sourced ${pc(lt.notSourcedShare)}. ${d7.layout.pass ? "Line met." : "**Line NOT met.**"} Per file in the diagnostics section.`);
  }
  L.push("");
  const bad = (d7.scenarioRefs.rows as Any[]).filter((r) => !r.ok);
  if (bad.length) {
    L.push("Unresolved parameter references (scenario, id, status):", "", "| Scenario | Parameter id | Status |", "|---|---|---|");
    for (const r of bad) L.push(`| ${r.scenario} | \`${r.id}\` | ${r.status} |`);
    L.push("");
  }
  L.push(`### Leakage scan: ${d7.leakage.pass ? "PASS" : "FAIL"} (${d7.leakage.hits.length} hit(s) in ${d7.leakage.filesScanned} files; ${(d7.leakage.allowed ?? []).length} allowlisted hits)`, "");
  L.push(`Scanned: ${(d7.leakage.scanDirs ?? []).join("/, ")}/ (.glb: JSON chunk only). Patterns: target values from scorer/targets.json (${(d7.leakage.valuePatterns as string[]).join(", ")}), ${d7.leakage.textPatterns} headline text patterns, KPI-like config keys, scorer imports (scorer/leakage_patterns.json). Reviewed exceptions: scorer/leakage_allow.json, ${d7.leakage.allowEntries ?? 0} entr${(d7.leakage.allowEntries ?? 0) === 1 ? "y" : "ies"}.`, "");
  for (const e of (d7.leakage.allowErrors ?? []) as string[]) L.push(`- Allowlist error: ${e}`);
  for (const x of (d7.leakage.stale ?? []) as Any[]) L.push(`- STALE allowlist entry ${x.entry} (${x.allow.file}, value \`${x.allow.value}\`): it matches no hit any more; remove it.`);
  if ((d7.leakage.allowed ?? []).length) {
    L.push("", "Allowlisted hits (reviewed, not failing):", "", "| File | Line | Pattern | Entry | Reason |", "|---|---|---|---|---|");
    for (const a of d7.leakage.allowed as Any[]) L.push(`| ${a.hit.file} | ${a.hit.line} | \`${a.hit.pattern}\` | ${a.entry} | ${String(a.reason).replace(/\|/g, "\\|")} |`);
  }
  L.push("");
  const cal = (d7.leakage.calibrated ?? []) as Any[];
  if (cal.length) {
    L.push(`Fitted values (D007 d): ${cal.map((c) => `\`${c.id}\` = ${JSON.stringify(c.value)} (${c.source}, ${c.file}): ${c.label}${c.allowedHits.length ? `; ${c.allowedHits.length} pattern match(es) inside the entry moved here` : ""}`).join("; ")}.`, "");
  }
  if (d7.leakage.hits.length) {
    L.push("| File | Line | Kind | Pattern | Excerpt |", "|---|---|---|---|---|");
    for (const h of d7.leakage.hits as Any[]) L.push(`| ${h.file} | ${h.line} | ${h.kind} | \`${h.pattern}\` | ${String(h.excerpt).replace(/\|/g, "\\|")} |`);
    L.push("");
  }

  if (diag) L.push(...renderSensitivity(diag.sensitivity, ctx.seeds));
  if (diag) L.push(...renderDiagnostics(diag));

  // ---- failures in plain words
  L.push("## Failures in plain words", "");
  for (const c of checks) {
    if (c.status === "judge_only") continue;
    if (c.status === "not_run") L.push(`- Check ${c.check} (${c.name}): ${c.reason}.`);
    else for (const f of c.failures) L.push(`- Check ${c.check}: ${f}`);
  }
  if (!d7.leakage.pass) L.push(`- Leakage: ${d7.leakage.hits.length} hit(s) in the scanned directories${(d7.leakage.stale ?? []).length ? `, ${d7.leakage.stale.length} stale allowlist entr${d7.leakage.stale.length === 1 ? "y" : "ies"}` : ""}${(d7.leakage.allowErrors ?? []).length ? `, ${d7.leakage.allowErrors.length} allowlist error(s)` : ""} (see the leakage section).`);
  L.push("");
  return L.join("\n");
}

/** Scratch output of a run without --round (scorer/out/, git-ignored; overwritten each run). */
export function writeScratch(dir: string, md: string, json: unknown): { md: string; json: string } {
  mkdirSync(dir, { recursive: true });
  const mdPath = join(dir, "score.md"), jsonPath = join(dir, "score.scores.json");
  writeFileSync(mdPath, md);
  writeFileSync(jsonPath, JSON.stringify(json, null, 2) + "\n");
  return { md: mdPath, json: jsonPath };
}

export function writeRound(ctx: ScorerContext, md: string, json: unknown): { md: string; json: string } {
  mkdirSync(ctx.qaDir, { recursive: true });
  const base = join(ctx.qaDir, `round-${pad2(ctx.round)}`);
  const mdPath = `${base}.md`, jsonPath = `${base}.scores.json`;
  if (existsSync(mdPath) || existsSync(jsonPath)) throw new Error(`refusing to overwrite an existing round: ${mdPath}`);
  writeFileSync(mdPath, md);
  writeFileSync(jsonPath, JSON.stringify(json, null, 2) + "\n");
  return { md: mdPath, json: jsonPath };
}
