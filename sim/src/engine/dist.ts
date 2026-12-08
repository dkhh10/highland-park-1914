// Allowed distributions (sim_api.md section 1): constant, uniform, triangular (inverse CDF
// with sqrt), discrete table. Anything else must come in as a precomputed quantile table.

import { nextUnit, type RngState } from "./prng";

export type Dist =
  | { kind: "constant"; value: number }
  | { kind: "uniform"; min: number; max: number }
  | { kind: "triangular"; min: number; mode: number; max: number }
  | { kind: "discrete"; values: number[]; weights: number[] };

export function sample(d: Dist, rng: RngState): number {
  switch (d.kind) {
    case "constant":
      return d.value;
    case "uniform":
      return d.min + (d.max - d.min) * nextUnit(rng);
    case "triangular":
      return triangularInv(d.min, d.mode, d.max, nextUnit(rng));
    case "discrete": {
      let total = 0;
      for (const w of d.weights) total += w;
      let u = nextUnit(rng) * total;
      for (let i = 0; i < d.values.length; i++) {
        u -= d.weights[i];
        if (u < 0) return d.values[i];
      }
      return d.values[d.values.length - 1];
    }
  }
}

/** Inverse CDF of the triangular distribution (a <= c <= b), u in [0, 1). */
export function triangularInv(a: number, c: number, b: number, u: number): number {
  if (b <= a) return a;
  const fc = (c - a) / (b - a);
  if (u < fc) return a + Math.sqrt(u * (b - a) * (c - a));
  return b - Math.sqrt((1 - u) * (b - a) * (b - c));
}
