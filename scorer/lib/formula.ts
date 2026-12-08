// Check-1 scoring formula (docs/quality_checklist.md section 1), used unchanged by check 2:
// 100 within +-10 % of target, linearly down to 0 at +-50 %.

export const FULL_WITHIN = 0.1;
export const ZERO_AT = 0.5;

/** Relative deviation |value - target| / |target|; Infinity when the value is missing. */
export function relDev(value: number | null | undefined, target: number): number {
  if (value === null || value === undefined || !Number.isFinite(value)) return Infinity;
  if (target === 0) return value === 0 ? 0 : Infinity;
  return Math.abs(value - target) / Math.abs(target);
}

export function kpiScore(value: number | null | undefined, target: number): number {
  const d = relDev(value, target);
  if (d <= FULL_WITHIN) return 100;
  if (d >= ZERO_AT) return 0;
  return (100 * (ZERO_AT - d)) / (ZERO_AT - FULL_WITHIN);
}

/** Check-1 pass rule: average >= 70 and no KPI below 40. */
export function fitPasses(scores: number[]): boolean {
  if (scores.length === 0) return false;
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  return avg >= 70 && Math.min(...scores) >= 40;
}

export function mean(xs: number[]): number {
  return xs.length === 0 ? NaN : xs.reduce((a, b) => a + b, 0) / xs.length;
}

export function sd(xs: number[]): number {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) * (b - m), 0) / (xs.length - 1));
}

/** Reads a dotted path such as "throughput.perShift" from a KPI report. */
export function getPath(obj: unknown, path: string): number | null {
  let cur: unknown = obj;
  for (const k of path.split(".")) {
    if (cur === null || typeof cur !== "object") return null;
    cur = (cur as Record<string, unknown>)[k];
  }
  return typeof cur === "number" && Number.isFinite(cur) ? cur : null;
}
