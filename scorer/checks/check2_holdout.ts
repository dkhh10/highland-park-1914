// Check 2, holdout prediction. Judge session only (guardrail 4, D003). The builders' scorer
// never opens eval_private/ and reports this check as "judge only", excluded from the
// builders' overall. The judge scores it with lib/formula.ts unchanged and counts it double.

import type { CheckResult } from "../lib/types";

export function check2(): CheckResult {
  return {
    check: 2,
    name: "Holdout prediction",
    score: null,
    pass: false,
    status: "judge_only",
    reason: "judge only: chassis targets live outside the builders' reach (D003); not run by builders",
    failures: [],
    details: null,
  };
}
