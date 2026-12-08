// Check 5, interaction. Runs the Playwright suite if ui/ exists; until then 0 "not built".

import { existsSync } from "node:fs";
import { join } from "node:path";
import type { CheckResult, ScorerContext } from "../lib/types";

export function check5(ctx: ScorerContext): CheckResult {
  const ui = join(ctx.root, "ui");
  if (!existsSync(ui)) {
    return { check: 5, name: "Interaction", score: 0, pass: false, status: "not_run", reason: "not built: no ui/ directory", failures: [], details: null };
  }
  // The Playwright runner is added with the frontend (Phase 2+); a ui/ without it cannot be scored.
  return { check: 5, name: "Interaction", score: 0, pass: false, status: "not_run", reason: "ui/ exists but the Playwright suite is not wired into the scorer yet", failures: [], details: null };
}
