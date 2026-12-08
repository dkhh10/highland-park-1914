// Check 6, performance. Reads docs/qa/round-NN.perf.json ({"score": 0..100, "pass": bool, ...})
// written by the perf run; until a perf run exists, 0 "not built".

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { CheckResult, ScorerContext } from "../lib/types";

export function check6(ctx: ScorerContext): CheckResult {
  const f = join(ctx.qaDir, `round-${String(ctx.round).padStart(2, "0")}.perf.json`);
  if (!existsSync(f)) {
    return { check: 6, name: "Performance", score: 0, pass: false, status: "not_run", reason: "not built: no 3D client and no perf run output", failures: [], details: null };
  }
  const v = JSON.parse(readFileSync(f, "utf8")) as { score?: number; pass?: boolean };
  return { check: 6, name: "Performance", score: typeof v.score === "number" ? v.score : 0, pass: v.pass === true, status: "scored", failures: [], details: v };
}
