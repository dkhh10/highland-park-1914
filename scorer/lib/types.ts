export interface CheckResult {
  check: number;
  name: string;
  /** null only for check 2 in builder runs (judge only, excluded from the builders' overall). */
  score: number | null;
  pass: boolean;
  status: "scored" | "not_run" | "judge_only";
  reason?: string;
  /** Plain-language failures for the round file. */
  failures: string[];
  details: unknown;
}

export interface ScorerContext {
  root: string;
  scenarioDir: string;
  paramDir: string;
  targetsPath: string;
  sourcesPath: string;
  decisionsPath: string;
  leakagePatternsPath: string;
  qaDir: string;
  scope: "slice1" | "slice2" | "all";
  seeds: number[];
  round: number;
}

export interface Target {
  id: string;
  scenario: string;
  kpi: string;
  value: number;
  unit: string;
  source?: string;
  locator?: string;
  confidence?: string;
}

export const SCOPE_LINES: Record<ScorerContext["scope"], string[] | null> = {
  slice1: ["magneto"],
  slice2: ["chassis"],
  all: null,
};

export function inScope(ctx: ScorerContext, scenarioId: string): boolean {
  const lines = SCOPE_LINES[ctx.scope];
  return lines === null || lines.includes(scenarioId.split("_")[0]);
}
