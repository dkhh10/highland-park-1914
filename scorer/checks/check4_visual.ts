// Check 4, lifelike visuals. Critic-run: the scorer reads docs/qa/round-NN.visual.json if the
// QA critic wrote one for this round ({"score": 0..100, "pass": bool, ...}), else 0 "not run".

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { CheckResult, ScorerContext } from "../lib/types";

export function check4(ctx: ScorerContext): CheckResult {
  const f = join(ctx.qaDir, `round-${String(ctx.round).padStart(2, "0")}.visual.json`);
  if (!existsSync(f)) {
    return { check: 4, name: "Lifelike visuals", score: 0, pass: false, status: "not_run", reason: `not run: no ${f.slice(ctx.root.length + 1)} (critic rubric and blind test not done; no 3D world yet)`, failures: [], details: null };
  }
  const v = JSON.parse(readFileSync(f, "utf8")) as { score?: number; pass?: boolean };
  const score = typeof v.score === "number" ? v.score : 0;
  return { check: 4, name: "Lifelike visuals", score, pass: v.pass === true, status: "scored", failures: [], details: v };
}
