// Paired test statistic for per-seed differences (scorer v0.5, QA round 06 N9.7). Used beside, never
// instead of, check 3's noise rule for the bottleneck-relief arm: the base and relieved runs share
// each seed (common random numbers), so the per-seed difference removes the seed-to-seed variation
// both runs have in common. Information only; the stricter noise rule stays the gate.

import { mean } from "./formula";

export interface PairedT {
  n: number;
  meanDiff: number | null;
  /** Sample SD (n - 1) of the differences. */
  sdDiff: number | null;
  /** Standard error of the mean difference, sdDiff / sqrt(n). */
  se: number | null;
  /** meanDiff / se; null when undefined (n < 2, or every difference equal: see degenerate). */
  t: number | null;
  df: number | null;
  /** One-sided p-value for "relieved > base" (Student t, df = n - 1). */
  pOneSided: number | null;
  /** Set when the statistic is undefined or infinite (e.g. every seed gains exactly the same). */
  degenerate: string | null;
}

/** Paired t over differences d_i = relieved_i - base_i. */
export function pairedT(diffs: number[]): PairedT {
  const n = diffs.length;
  if (n < 2) return { n, meanDiff: n ? diffs[0] : null, sdDiff: null, se: null, t: null, df: null, pOneSided: null, degenerate: "fewer than two seeds" };
  const m = mean(diffs);
  const sd = Math.sqrt(diffs.reduce((a, x) => a + (x - m) ** 2, 0) / (n - 1));
  const se = sd / Math.sqrt(n);
  const df = n - 1;
  if (sd === 0) {
    const p = m > 0 ? 0 : m < 0 ? 1 : null;
    return { n, meanDiff: m, sdDiff: 0, se: 0, t: null, df, pOneSided: p, degenerate: m === 0 ? "every difference is 0" : `every seed differs by exactly ${m}` };
  }
  const t = m / se;
  return { n, meanDiff: m, sdDiff: sd, se, t, df, pOneSided: studentTUpper(t, df), degenerate: null };
}

/** P(T > t) for Student's t with df degrees of freedom. */
export function studentTUpper(t: number, df: number): number {
  const x = df / (df + t * t);
  const tail = 0.5 * regIncBeta(x, df / 2, 0.5); // P(|T| > |t|) / 2
  return t >= 0 ? tail : 1 - tail;
}

/** Regularized incomplete beta I_x(a, b) (continued fraction, Numerical Recipes 6.4). */
export function regIncBeta(x: number, a: number, b: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const lnFront = lnGamma(a + b) - lnGamma(a) - lnGamma(b) + a * Math.log(x) + b * Math.log(1 - x);
  const front = Math.exp(lnFront);
  return x < (a + 1) / (a + b + 2) ? (front * betaCf(x, a, b)) / a : 1 - (front * betaCf(1 - x, b, a)) / b;
}

function betaCf(x: number, a: number, b: number): number {
  const TINY = 1e-300, EPS = 1e-15;
  let c = 1, d = 1 - ((a + b) * x) / (a + 1);
  if (Math.abs(d) < TINY) d = TINY;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= 300; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((a + m2 - 1) * (a + m2));
    d = 1 + aa * d; if (Math.abs(d) < TINY) d = TINY;
    c = 1 + aa / c; if (Math.abs(c) < TINY) c = TINY;
    d = 1 / d; h *= d * c;
    aa = (-(a + m) * (a + b + m) * x) / ((a + m2) * (a + m2 + 1));
    d = 1 + aa * d; if (Math.abs(d) < TINY) d = TINY;
    c = 1 + aa / c; if (Math.abs(c) < TINY) c = TINY;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < EPS) break;
  }
  return h;
}

/** ln Gamma (Lanczos, g = 7, n = 9). */
export function lnGamma(z: number): number {
  const g = 7;
  const c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - lnGamma(1 - z);
  z -= 1;
  let x = c[0];
  for (let i = 1; i < g + 2; i++) x += c[i] / (z + i);
  const t = z + g + 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
}
