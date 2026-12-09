// Round bookkeeping and the round report (docs/qa/round-NN.md and round-NN.scores.json).

import { existsSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { execSync } from "node:child_process";
import { join } from "node:path";
import type { CheckResult, ScorerContext } from "./types";
import type { Diagnostics } from "./diagnostics";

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
  return L;
}

export function nextRound(qaDir: string): number {
  if (!existsSync(qaDir)) return 1;
  let max = 0;
  for (const f of readdirSync(qaDir)) {
    const m = /^round-(\d+)\./.exec(f);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return max + 1;
}

export function gitInfo(root: string): { commit: string; dirty: boolean } {
  try {
    const commit = execSync("git rev-parse HEAD", { cwd: root, encoding: "utf8" }).trim();
    const dirty = execSync("git status --porcelain", { cwd: root, encoding: "utf8" }).trim().length > 0;
    return { commit, dirty };
  } catch {
    return { commit: "unknown (not a git checkout)", dirty: true };
  }
}

export function overall(checks: CheckResult[]): number {
  const s = checks.filter((c) => c.status !== "judge_only").map((c) => c.score ?? 0);
  return s.reduce((a, b) => a + b, 0) / s.length;
}

const f1 = (x: number | null | undefined, d = 1) => (x === null || x === undefined || !Number.isFinite(x) ? "n/a" : x.toFixed(d));
const pad2 = (n: number) => String(n).padStart(2, "0");

export function summaryTable(checks: CheckResult[], leakage: { pass: boolean; hits: unknown[] }): string {
  const rows = checks.map((c) => `| ${c.check} | ${c.name} | ${c.status === "judge_only" ? "judge only" : f1(c.score)} | ${c.status === "judge_only" ? "-" : c.pass ? "PASS" : "FAIL"} | ${c.reason ?? (c.failures.length ? `${c.failures.length} failure line(s), see below` : "")} |`);
  return [
    "| # | Check | Score | Pass | Note |",
    "|---|---|---|---|---|",
    ...rows,
    `| | **Overall (builders: mean of 1, 3-7; check 2 judge only)** | **${f1(overall(checks))}** | | |`,
    `| | Leakage scan (part of check 7) | ${leakage.hits.length} hit(s) | ${leakage.pass ? "PASS" : "FAIL"} | |`,
  ].join("\n");
}

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

export function renderRound(ctx: ScorerContext, git: { commit: string; dirty: boolean }, date: string, checks: CheckResult[], diag?: Diagnostics): string {
  const byNo = (n: number) => checks.find((c) => c.check === n) as CheckResult;
  const c1 = byNo(1), c3 = byNo(3), c7 = byNo(7);
  const d1 = c1.details as Any, d3 = c3.details as Any, d7 = c7.details as Any;
  const L: string[] = [];
  L.push(`# QA round ${pad2(ctx.round)}: scorer output`, "");
  L.push(`- Commit: \`${git.commit}\`${git.dirty ? " (working tree had uncommitted changes)" : ""}`);
  L.push(`- Date: ${date}`);
  L.push(`- Scope: ${ctx.scope}`);
  L.push(`- Seeds: ${ctx.seeds.join(", ")}; protocol: warm-up 1 shift from an empty line, then 1 measured shift of the state's sourced length (D006)`);
  L.push(`- Written by \`npm run score\` (scorer v0.1). This file is generated; the QA critic adds notes in a separate section or file.`);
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
  const pr = (d3.scenarios as string[]).map((sid) => [sid, d3.perScenario[sid]?.determinism_browser?.detail] as [string, Any]).filter(([, d]) => d && d.checkpoints);
  if (pr.length) {
    L.push("| Scenario | Seed | Checkpoints equal | KPI report equal | Events (Node / browser) | Snapshot replay equal |", "|---|---|---|---|---|---|");
    for (const [sid, d] of pr) {
      L.push(`| ${sid} | ${d.seed} | ${(d.checkpoints as Any[]).filter((c) => c.equal).length} of ${d.checkpoints.length} | ${d.kpisEqual ? "yes" : "NO"} | ${d.events.count} / ${d.eventsBrowser.count}${d.eventsEqual ? " (same digest)" : " (DIFFERENT)"} | ${d.replayEqual ? "yes" : "NO"} |`);
    }
    L.push("");
  }
  if (c3.failures.length) {
    L.push("Failures:", "");
    for (const f of c3.failures) L.push(`- ${f}`);
    L.push("");
  }

  // ---- checks 4-6
  for (const n of [4, 5, 6]) L.push(`## Check ${n}: ${byNo(n).name}`, "", byNo(n).reason ?? `score ${f1(byNo(n).score)}`, "");

  // ---- check 7
  L.push("## Check 7: sourcing", "");
  L.push(`Items passing: ${d7.items.passed} of ${d7.items.total} (score ${f1(c7.score)}; pass only at 100 %).`);
  L.push(`- Parameter references in scenarios: ${d7.scenarioRefs.resolved} of ${d7.scenarioRefs.total} resolve to a sourced or estimated value with a known source.`);
  L.push(`- Table entries with a value: ${d7.tableSources.resolved} of ${d7.tableSources.total} name a source id that resolves in docs/sources.md (${d7.sourceIdsKnown} source ids known).`);
  L.push(`- D-entries classified as source conflicts: ${(d7.conflictEntries as Any[]).map((c) => `${c.id} (${c.sources.join(", ")}: ${c.ok ? "names two or more" : "FAILS"})`).join("; ") || "none"}.`);
  const sh = d7.shares;
  const kinds = (k: Record<string, number>) => Object.entries(k).map(([a, b]) => `${a} ${b}`).join(", ");
  L.push(`- All tables: ${sh.allTables.entries} entries (${kinds(sh.allTables.byKind)}); estimate share ${(100 * sh.allTables.estimateShareOfValued).toFixed(1)} % of valued entries, derived ${(100 * sh.allTables.derivedShareOfValued).toFixed(1)} %.`);
  L.push(`- Used by scenarios: ${sh.usedByScenarios.entries} entries (${kinds(sh.usedByScenarios.byKind)}); estimate share ${(100 * sh.usedByScenarios.estimateShareOfValued).toFixed(1)} % of valued, derived ${(100 * sh.usedByScenarios.derivedShareOfValued).toFixed(1)} %.`, "");
  const bad = (d7.scenarioRefs.rows as Any[]).filter((r) => !r.ok);
  if (bad.length) {
    L.push("Unresolved parameter references (scenario, id, status):", "", "| Scenario | Parameter id | Status |", "|---|---|---|");
    for (const r of bad) L.push(`| ${r.scenario} | \`${r.id}\` | ${r.status} |`);
    L.push("");
  }
  L.push(`### Leakage scan: ${d7.leakage.pass ? "PASS" : "FAIL"} (${d7.leakage.hits.length} hit(s) in ${d7.leakage.filesScanned} files)`, "");
  L.push(`Patterns: target values from scorer/targets.json (${(d7.leakage.valuePatterns as string[]).join(", ")}), ${d7.leakage.textPatterns} headline text patterns, KPI-like config keys, scorer imports (scorer/leakage_patterns.json).`, "");
  const cal = (d7.leakage.calibrated ?? []) as Any[];
  if (cal.length) {
    L.push(`Fitted values (D007 d): ${cal.map((c) => `\`${c.id}\` = ${JSON.stringify(c.value)} (${c.source}, ${c.file}): ${c.label}${c.allowedHits.length ? `; ${c.allowedHits.length} pattern match(es) inside the entry moved here` : ""}`).join("; ")}.`, "");
  }
  if (d7.leakage.hits.length) {
    L.push("| File | Line | Kind | Pattern | Excerpt |", "|---|---|---|---|---|");
    for (const h of d7.leakage.hits as Any[]) L.push(`| ${h.file} | ${h.line} | ${h.kind} | \`${h.pattern}\` | ${String(h.excerpt).replace(/\|/g, "\\|")} |`);
    L.push("");
  }

  if (diag) L.push(...renderDiagnostics(diag));

  // ---- failures in plain words
  L.push("## Failures in plain words", "");
  for (const c of checks) {
    if (c.status === "judge_only") continue;
    if (c.status === "not_run") L.push(`- Check ${c.check} (${c.name}): ${c.reason}.`);
    else for (const f of c.failures) L.push(`- Check ${c.check}: ${f}`);
  }
  if (!d7.leakage.pass) L.push(`- Leakage: ${d7.leakage.hits.length} hit(s) under sim/ (see table above).`);
  L.push("");
  return L.join("\n");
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
