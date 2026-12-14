// Light pass 19: the 1914 pass's blurs drawn with paired bilinear fetches (photo1914.kernels.ts)
// give the same result as three's GaussianBlurNode fetch pattern the pass used up to light pass 18.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import params from "../src/photo1914.params.json";
import { photoConstants } from "../src/photo1914.constants";
import { HAL_S, LENS_S, blurFetches, blurSteps, filter1d, gaussianNodeCoefficients, nodeFetches, texelWeights } from "../src/photo1914.kernels";

const C = photoConstants();
const WIDTHS = [960, 1280, 1600, 1920, 2560, 3840];

/** Deterministic test signal: noise, hard steps and a few bright spikes (windows, lamps). */
function signal(n: number): Float64Array {
  const s = new Float64Array(n);
  let x = 12345;
  for (let i = 0; i < n; i++) {
    x = (x * 1103515245 + 12345) % 2147483648;
    s[i] = (x / 2147483648) * 0.2 + (i % 97 < 30 ? 0.05 : 0.6) + (i % 211 === 0 ? 8 : 0);
  }
  return s;
}

describe("photo1914 blur kernels (light pass 19)", () => {
  it("GaussianBlurNode coefficients are normalised", () => {
    for (const S of [LENS_S, HAL_S]) {
      const c = gaussianNodeCoefficients(S);
      expect(c.length).toBe(3 + 2 * S);
      expect(c[0] + 2 * c.slice(1).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 14);
    }
  });

  it("per-texel weights keep the old kernel's sum and symmetry", () => {
    for (const W of WIDTHS) {
      const s = blurSteps(W, C);
      for (const [S, step] of [[LENS_S, s.lensC], [LENS_S, s.lensE], [HAL_S, s.hal]] as const) {
        const { lo, w } = texelWeights(S, step);
        expect(w.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 14);
        expect(lo).toBe(-(w.length - 1) / 2);
        for (let j = 0; j < w.length; j++) expect(w[j]).toBeCloseTo(w[w.length - 1 - j], 14);
      }
    }
  });

  it("paired fetches equal the old fetches on a test signal, at every width, with fewer fetches", () => {
    const sig = signal(3000);
    for (const W of WIDTHS) {
      const s = blurSteps(W, C);
      for (const [S, step] of [[LENS_S, s.lensC], [LENS_S, s.lensE], [HAL_S, s.hal]] as const) {
        const oldF = nodeFetches(S, step);
        const newF = blurFetches(S, step);
        const a = filter1d(sig, oldF);
        const b = filter1d(sig, newF);
        let max = 0;
        for (let i = 0; i < a.length; i++) max = Math.max(max, Math.abs(a[i] - b[i]));
        expect(max).toBeLessThan(1e-11); // float64 rounding on a signal up to 8.8
        expect(newF.offsets.length).toBeLessThanOrEqual(oldF.offsets.length);
      }
    }
  });

  it("the steps are the light-pass-18 blur directions (sigma_px / kernel sigma)", () => {
    const W = 2560;
    const s = blurSteps(W, C);
    expect(s.lensC).toBeCloseTo((params.lensSoftness.sigmaCentre_w * W) / ((3 + 2 * LENS_S) / 3), 12);
    expect(s.lensE).toBeCloseTo((params.lensSoftness.sigmaEdge_w * W) / ((3 + 2 * LENS_S) / 3), 12);
    expect(s.hal).toBeCloseTo((params.halation.radius_w * W * 0.5) / ((3 + 2 * HAL_S) / 3), 12);
  });

  it("the blur pass source carries no literal copy of a params number", () => {
    const src = readFileSync(fileURLToPath(new URL("../src/photo1914Blur.ts", import.meta.url)), "utf8").replace(/\/\/.*$/gm, "");
    const nums = new Set<number>();
    const walk = (v: unknown) => {
      if (typeof v === "number") nums.add(v);
      else if (Array.isArray(v)) v.forEach(walk);
      else if (v && typeof v === "object") Object.values(v).forEach(walk);
    };
    walk(params);
    for (const n of [0, 1, 2]) nums.delete(n);
    const literals = [...src.matchAll(/(?<![\w.])(\d+\.\d+|\d+)(?![\w.])/g)].map((m) => Number(m[1]));
    expect(literals.filter((x) => nums.has(x))).toEqual([]);
  });
});
