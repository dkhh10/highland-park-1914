// Runs a browser measurement script of scorer/ui/ (check_ui.ts, check_perf.ts) as a child
// process inside the scorer's own invocation and reads back the result file it wrote. The scorer
// generates the run id and passes the commit hash; a result is accepted only if it carries both
// (a hand-written or stale file cannot stand in for a measurement: QA round 04, C5).

import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";

export interface ScriptRun {
  runId: string;
  commit: string;
  file: string;
  exitCode: number | null;
  /** Wall-clock start of the child (ms since epoch); the result file must be newer. */
  startedAt: number;
  seconds: number;
  stdoutTail: string;
  stderrTail: string;
  /** Parsed result, or null with the reason. */
  result: Record<string, unknown> | null;
  problem: string | null;
}

const tail = (s: string, n = 1500) => (s.length > n ? `…${s.slice(-n)}` : s);

/**
 * Runs `npx tsx <script> --json <file> --run-id <id> --commit <sha> ...extra` from the repo root.
 * The result is rejected (problem set) unless the file exists, was written after the start, has
 * the expected schema, and carries this run id and commit.
 */
export async function runMeasurementScript(root: string, script: string, schema: string, commit: string, extra: string[] = [], timeoutMs = 30 * 60_000): Promise<ScriptRun> {
  const runId = randomUUID();
  const dir = join(root, "scorer", "out");
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `run-${runId}.json`);
  if (existsSync(file)) rmSync(file);
  const tsx = join(root, "node_modules", ".bin", "tsx");
  const startedAt = Date.now();
  let out = "", err = "";
  const exitCode = await new Promise<number | null>((ok) => {
    const child = spawn(tsx, [script, "--json", file, "--run-id", runId, "--commit", commit, ...extra], { cwd: root, env: { ...process.env, FORCE_COLOR: "0" } });
    const timer = setTimeout(() => {
      err += `\n[scorer] killed after ${timeoutMs / 1000} s`;
      child.kill("SIGKILL");
    }, timeoutMs);
    child.stdout.on("data", (d) => (out = tail(out + String(d), 20000)));
    child.stderr.on("data", (d) => (err = tail(err + String(d), 20000)));
    child.on("error", (e) => {
      err += `\n[scorer] could not start ${script}: ${e.message}`;
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      ok(code);
    });
  });
  const run: ScriptRun = { runId, commit, file, exitCode, startedAt, seconds: Math.round((Date.now() - startedAt) / 1000), stdoutTail: tail(out), stderrTail: tail(err), result: null, problem: null };
  if (!existsSync(file)) {
    run.problem = `${script} wrote no result (exit code ${exitCode}): ${tail(err || out, 600).trim() || "no output"}`;
    return run;
  }
  if (statSync(file).mtimeMs < startedAt) {
    run.problem = `${file} is older than this run`;
    return run;
  }
  let r: Record<string, unknown>;
  try {
    r = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
  } catch (e) {
    run.problem = `${file}: not JSON (${(e as Error).message})`;
    return run;
  }
  if (r.schema !== schema) run.problem = `result schema ${JSON.stringify(r.schema)}, expected ${schema}`;
  else if (r.runId !== runId) run.problem = `result run id ${JSON.stringify(r.runId)} is not this invocation's (${runId})`;
  else if (r.commit !== commit) run.problem = `result commit ${JSON.stringify(r.commit)} is not the scored commit ${commit}`;
  else run.result = r;
  return run;
}

/** True when the reason text says the browser itself could not be started. */
export function browserLaunchFailed(text: string): boolean {
  return /browserType\.launch|Executable doesn't exist|Failed to launch|chromium\.launch|no browser could be launched|channel.*not found|is not found at/i.test(text);
}
