// npm run score [-- --round] [--scope slice1|slice2|all] [--no-write] [--skip-ui]
// Runs every automated check and prints the summary table. By default the report goes to the
// scratch directory scorer/out/ (git-ignored, overwritten each run). Only --round allocates and
// writes the next docs/qa/round-NN.md and round-NN.scores.json (the QA critic's runs).
// Exits 0 when checks fail (failing is a result, not a crash).
// Checks 5 and 6 run their browser scripts (scorer/ui/check_ui.ts, check_perf.ts) inside this
// invocation, last, one after the other; --skip-ui (scratch runs only) leaves them at 0 "not run".

import { copyFileSync } from "node:fs";
import { join } from "node:path";
import { REPO_ROOT, listScenarioIds } from "../sim/node/files";
import { browserParity, type ParityRun } from "./lib/browser_parity";
import { inScope } from "./lib/types";
import { diagnostics } from "./lib/diagnostics";
import { check1 } from "./checks/check1_fit";
import { check2 } from "./checks/check2_holdout";
import { check3 } from "./checks/check3_causal";
import { check4, compareRenderTiers, type TierComparison, type VisualScore } from "./checks/check4_visual";
import { check5 } from "./checks/check5_interaction";
import { check6 } from "./checks/check6_perf";
import { check7 } from "./checks/check7_sourcing";
import { assertRoundTree, gitInfo, nextRound, overall, renderRound, SCORER_VERSION, summaryTable, writeRound, writeScratch } from "./lib/round";
import type { CheckResult, ScorerContext } from "./lib/types";

export function defaultContext(root = REPO_ROOT, scope: ScorerContext["scope"] = "all"): ScorerContext {
  const qaDir = join(root, "docs", "qa");
  return {
    root,
    scenarioDir: join(root, "sim", "scenarios"),
    paramDir: join(root, "sim", "params"),
    targetsPath: join(root, "scorer", "targets.json"),
    sourcesPath: join(root, "docs", "sources.md"),
    decisionsPath: join(root, "docs", "decisions.md"),
    leakagePatternsPath: join(root, "scorer", "leakage_patterns.json"),
    qaDir,
    scope,
    seeds: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    round: nextRound(qaDir),
  };
}

/** Browser parity (check 3 subtest) for the scenarios in scope; asynchronous (Playwright). */
export function runBrowserParity(ctx: ScorerContext): Promise<ParityRun> {
  const ids = listScenarioIds(ctx.scenarioDir).filter((id) => inScope(ctx, id));
  return browserParity(ids, ctx.scenarioDir, ctx.paramDir, ctx.seeds[0]);
}

export interface RunOptions {
  /** Commit the browser results are bound to (gitInfo().commit). */
  commit: string;
  /** Reason to skip checks 5 and 6 (scratch runs only); they then score 0 "not run". */
  skipUi?: string;
}

export interface RunAllResult {
  checks: CheckResult[];
  /** Raw result files of checks 5 and 6 accepted in this invocation (copied next to a round). */
  rawFiles: { ui: string | null; perf: string | null };
}

export async function runAll(ctx: ScorerContext, opts: RunOptions): Promise<RunAllResult> {
  const parity = await runBrowserParity(ctx);
  const c1 = check1(ctx), c2 = check2(), c3 = check3(ctx, parity), c4 = check4(ctx), c7 = check7(ctx);
  // The browser measurements last, alone: nothing else of the scorer runs while they measure.
  const ui = await check5(ctx, opts.commit, { skip: opts.skipUi });
  const perf = await check6(ctx, opts.commit, { skip: opts.skipUi, skipBuild: ui.run !== null && ui.run.exitCode !== null });
  const perfRun = [...perf.runs].reverse().find((r) => r.result !== null) ?? null;
  annotateRenderTiers(c4, perf.result);
  return {
    checks: [c1, c2, c3, c4, ui.result, perf.result, c7],
    rawFiles: { ui: ui.run?.result ? ui.run.file : null, perf: perfRun ? perfRun.file : null },
  };
}

/**
 * v0.5 (QA round 06 N9.4): flags scored renders whose tier or backend differs from the desktop run
 * check 6 measured. Information only: the score, gates and pass of check 4 are unchanged.
 */
export function annotateRenderTiers(c4: CheckResult, c6: CheckResult): void {
  const d4 = c4.details as (VisualScore & { renderTierCheck?: TierComparison }) | null;
  if (!d4 || !Array.isArray(d4.photos)) return;
  const d6 = c6.details as { desktopRun?: { tier?: unknown; backend?: unknown } | null } | null;
  const t = compareRenderTiers(d4, d6?.desktopRun ?? null);
  d4.renderTierCheck = t;
  if (t.flag) c4.reason = `${c4.reason ?? ""}; FLAG (no score effect): ${t.flag}`;
}

async function main(argv: string[]): Promise<void> {
  const i = argv.indexOf("--scope");
  const scope = (i >= 0 ? argv[i + 1] : "all") as ScorerContext["scope"];
  if (!["slice1", "slice2", "all"].includes(scope)) throw new Error(`--scope must be slice1, slice2 or all`);
  const write = !argv.includes("--no-write");
  const round = argv.includes("--round");
  if (round && !write) throw new Error("--round and --no-write exclude each other");
  const skipUi = argv.includes("--skip-ui");
  if (round && skipUi) throw new Error("--skip-ui is for scratch runs only; a QA round runs checks 5 and 6");
  const ctx = defaultContext(REPO_ROOT, scope);
  const git = gitInfo(ctx.root);
  if (round) assertRoundTree(git);
  const t0 = performance.now();
  const { checks, rawFiles } = await runAll(ctx, { commit: git.commit, skipUi: skipUi ? "skipped by --skip-ui (scratch run)" : undefined });
  const diag = diagnostics(ctx); // information only: not part of any check or of the overall
  const secs = (performance.now() - t0) / 1000;
  const date = new Date().toISOString();
  const leak = (checks[6].details as { leakage: { pass: boolean; hits: unknown[]; allowed: unknown[]; stale: unknown[] } }).leakage;
  const md = renderRound(ctx, git, date, checks, diag, round ? "round" : "scratch");
  const json = {
    schema: "scores/0.2", scorerVersion: SCORER_VERSION, kind: round ? "round" : "scratch", round: round ? ctx.round : null, commit: git.commit, dirty: git.dirty, modifiedTracked: git.modifiedTracked, date, scope, seeds: ctx.seeds, runtimeS: secs,
    overall: overall(checks), leakage: { pass: leak.pass, hits: leak.hits.length, allowlisted: leak.allowed.length, stale: leak.stale.length }, checks, diagnostics: diag,
  };
  console.log(`${round ? `Round ${String(ctx.round).padStart(2, "0")}` : "Scratch run (not a QA round)"} (commit ${git.commit.slice(0, 10)}${git.dirty ? ", dirty" : ""}, scope ${scope}, ${secs.toFixed(1)} s)\n`);
  console.log(summaryTable(checks, leak));
  const phone = (checks[5].details as { phone?: { records: unknown[]; note: string } } | null)?.phone;
  if (phone && phone.records.length) console.log(`\nCheck 6 phone: ${phone.records.length} record(s) in docs/qa/phone/; ${phone.note}.`);
  if (!write) console.log("\n(--no-write: nothing written)");
  else if (round) {
    const p = writeRound(ctx, md, json);
    console.log(`\nWrote ${p.md}\nWrote ${p.json}`);
    // The raw browser measurements this round was scored from, kept with it.
    const base = join(ctx.qaDir, `round-${String(ctx.round).padStart(2, "0")}`);
    if (rawFiles.ui) copyFileSync(rawFiles.ui, `${base}.ui.json`), console.log(`Wrote ${base}.ui.json`);
    if (rawFiles.perf) copyFileSync(rawFiles.perf, `${base}.perf.raw.json`), console.log(`Wrote ${base}.perf.raw.json`);
  } else {
    const p = writeScratch(join(ctx.root, "scorer", "out"), md, json);
    console.log(`\nWrote ${p.md}\nWrote ${p.json}\n(scratch: use --round for a numbered QA round in docs/qa/)`);
  }
}

const isMain = process.argv[1] && /scorer[\\/]run\.ts$/.test(process.argv[1]);
if (isMain) {
  main(process.argv.slice(2)).catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
