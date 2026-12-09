// npm run score [-- --scope slice1|slice2|all] [--no-write]
// Runs every automated check, writes the next docs/qa/round-NN.md and round-NN.scores.json,
// prints the summary table. Exits 0 when checks fail (failing is a result, not a crash).

import { join } from "node:path";
import { REPO_ROOT, listScenarioIds } from "../sim/node/files";
import { browserParity, type ParityRun } from "./lib/browser_parity";
import { inScope } from "./lib/types";
import { diagnostics } from "./lib/diagnostics";
import { check1 } from "./checks/check1_fit";
import { check2 } from "./checks/check2_holdout";
import { check3 } from "./checks/check3_causal";
import { check4 } from "./checks/check4_visual";
import { check5 } from "./checks/check5_interaction";
import { check6 } from "./checks/check6_perf";
import { check7 } from "./checks/check7_sourcing";
import { gitInfo, nextRound, overall, renderRound, summaryTable, writeRound } from "./lib/round";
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

export async function runAll(ctx: ScorerContext): Promise<CheckResult[]> {
  const parity = await runBrowserParity(ctx);
  return [check1(ctx), check2(), check3(ctx, parity), check4(ctx), check5(ctx), check6(ctx), check7(ctx)];
}

async function main(argv: string[]): Promise<void> {
  const i = argv.indexOf("--scope");
  const scope = (i >= 0 ? argv[i + 1] : "all") as ScorerContext["scope"];
  if (!["slice1", "slice2", "all"].includes(scope)) throw new Error(`--scope must be slice1, slice2 or all`);
  const write = !argv.includes("--no-write");
  const ctx = defaultContext(REPO_ROOT, scope);
  const git = gitInfo(ctx.root);
  const t0 = performance.now();
  const checks = await runAll(ctx);
  const diag = diagnostics(ctx); // information only: not part of any check or of the overall
  const secs = (performance.now() - t0) / 1000;
  const date = new Date().toISOString();
  const leak = ((checks[6].details as { leakage: { pass: boolean; hits: unknown[] } }).leakage);
  const md = renderRound(ctx, git, date, checks, diag);
  const json = { schema: "scores/0.1", round: ctx.round, commit: git.commit, dirty: git.dirty, date, scope, seeds: ctx.seeds, runtimeS: secs, overall: overall(checks), leakage: { pass: leak.pass, hits: leak.hits.length }, checks, diagnostics: diag };
  console.log(`Round ${String(ctx.round).padStart(2, "0")} (commit ${git.commit.slice(0, 10)}${git.dirty ? ", dirty" : ""}, scope ${scope}, ${secs.toFixed(1)} s)\n`);
  console.log(summaryTable(checks, leak));
  if (write) {
    const p = writeRound(ctx, md, json);
    console.log(`\nWrote ${p.md}\nWrote ${p.json}`);
  } else console.log("\n(--no-write: nothing written)");
}

const isMain = process.argv[1] && /scorer[\\/]run\.ts$/.test(process.argv[1]);
if (isMain) {
  main(process.argv.slice(2)).catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
