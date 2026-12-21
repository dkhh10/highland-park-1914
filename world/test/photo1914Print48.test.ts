// Light print 48 (D215 ruling 2 item 5): the cos^4 vignette, the uncoated lens's stray light
// (lensFlare) and the flare kernels. The GPU pass is checked against the same maths by check:photo
// (a uniform field: the flare leaves it unchanged, so check:photo's expectation holds).

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import params from "../src/photo1914.params.json";
import { photoConstants } from "../src/photo1914.constants";
import { FLARE_S, FLARE_SCALE, FLARE_TAPS, blurFetches, filter1d, flareSize, flareStep, gaussianNodeSigma, texelWeights } from "../src/photo1914.kernels";
import { flareSource, PHOTO1914, vignette, withFlare } from "../src/lighting/photo1914ref";

const C = photoConstants();
const WIDTHS = [640, 960, 1280, 1600, 1920, 2560, 3840, 5120];

describe("light print 48: cos^4 vignette", () => {
  it("is cos^4 of the field angle of a lens of the params' half-diagonal field", () => {
    const t = Math.tan((params.vignette.halfDiagonal_deg * Math.PI) / 180);
    for (const r of [0, 0.25, 0.5, 0.75, 1]) expect(vignette(r)).toBeCloseTo(Math.pow(Math.cos(Math.atan(r * t)), 4), 12);
    expect(vignette(0)).toBe(1);
  });
  it("falls monotonically and stays inside its sourced range at the corner", () => {
    for (let r = 0; r < 1; r += 0.05) expect(vignette(r + 0.05)).toBeLessThan(vignette(r));
    const [lo, hi] = params.vignette.src.range;
    const c4 = (deg: number) => Math.pow(Math.cos((deg * Math.PI) / 180), 4);
    expect(vignette(1)).toBeLessThanOrEqual(c4(lo));
    expect(vignette(1)).toBeGreaterThanOrEqual(c4(hi));
  });
  it("the GPU pass uses the same closed form 1 / (1 + r^2 tan^2)^2", () => {
    for (const r of [0.3, 0.9]) expect(1 / (1 + r * r * C.vignetteTan2) ** 2).toBeCloseTo(vignette(r), 12);
  });
});

describe("light print 48: lens flare", () => {
  it("leaves a uniform field unchanged (energy-conserving) at every level, capped or not", () => {
    for (const E of [0.001, 0.018, 0.18, 1, 10, 100]) expect(withFlare(E, flareSource(E))).toBeCloseTo(E, 12);
  });
  it("the fraction follows from the Fresnel reflectance of 4 uncoated air-glass surfaces", () => {
    const R = ((1.52 - 1) / (1.52 + 1)) ** 2;
    expect(PHOTO1914.lensFlare.fraction).toBeCloseTo(6 * R * R, 3);
    const [lo, hi] = params.lensFlare.fraction_src.range;
    expect(PHOTO1914.lensFlare.fraction).toBeGreaterThanOrEqual(lo);
    expect(PHOTO1914.lensFlare.fraction).toBeLessThanOrEqual(hi);
  });
  it("brightens the dark side of a window edge and darkens the window by the same light (1-D model)", () => {
    // 1-D: a bright band (window, 60 x midIn) in a dark field (0.5 x threshold), flare blur sigma of the width.
    const n = 2048;
    const thr = C.chain.threshold;
    const E = Float64Array.from({ length: n }, (_, i) => (i > 900 && i < 1100 ? 60 * params.negative.midIn : 0.5 * thr));
    const S = E.map((e) => flareSource(e));
    const { lo, w } = texelWeights(FLARE_S, (params.lensFlare.sigma_w * n) / gaussianNodeSigma(FLARE_S));
    const B = filter1d(S, { offsets: w.map((_, k) => lo + k), weights: w });
    const out = Array.from(E, (e, i) => withFlare(e, B[i]));
    const sumIn = E.reduce((a, b) => a + b, 0), sumOut = out.reduce((a, b) => a + b, 0);
    expect(Math.abs(sumOut - sumIn) / sumIn).toBeLessThan(0.01); // clamp-to-edge loses little
    expect(out[850] / E[850]).toBeGreaterThan(2); // the glow a sigma off the window: more than double the shadow
    expect(out[1000]).toBeLessThan(E[1000]);
    expect(out[10] / E[10]).toBeLessThan(1.05); // far from the window: almost nothing
  });
  it("the source is capped at sourceCap_rel x midIn", () => {
    expect(flareSource(1e6)).toBeCloseTo(C.flareCap, 12);
    expect(flareSource(-1)).toBe(0);
  });
});

describe("light print 48: flare kernels", () => {
  it("fit the uniform arrays (64 fetches) at every width, and keep the params' sigma", () => {
    for (const W of WIDTHS) {
      const step = flareStep(W, C.flareSigma_w);
      const f = blurFetches(FLARE_S, step);
      expect(f.offsets.length).toBeLessThanOrEqual(64);
      const s = f.weights.reduce((a, b) => a + b, 0);
      expect(s).toBeCloseTo(1, 9);
      const m2 = f.offsets.reduce((a, o, k) => a + o * o * f.weights[k], 0);
      // the coarse texels' sigma times 1 / FLARE_SCALE is the params' sigma in full-resolution pixels (within the bilinear pairing's spread)
      expect(Math.sqrt(m2) / FLARE_SCALE / (C.flareSigma_w * W)).toBeGreaterThan(0.95);
      expect(Math.sqrt(m2) / FLARE_SCALE / (C.flareSigma_w * W)).toBeLessThan(1.05);
    }
  });
  it("the box fetches cover each coarse texel's 8 x 8 pixels exactly once", () => {
    const covered = new Set<number>();
    for (const o of FLARE_TAPS) {
      covered.add(o - 0.5);
      covered.add(o + 0.5);
    }
    expect([...covered].sort((a, b) => a - b)).toEqual([-3.5, -2.5, -1.5, -0.5, 0.5, 1.5, 2.5, 3.5]);
    expect(1 / FLARE_SCALE).toBe(8);
    expect(flareSize(2560, 1440)).toEqual([320, 180]);
  });
  it("the GPU pass reads the flare numbers only through photoConstants()", () => {
    const src = readFileSync(fileURLToPath(new URL("../src/photo1914.ts", import.meta.url)), "utf8") + readFileSync(fileURLToPath(new URL("../src/photo1914Blur.ts", import.meta.url)), "utf8");
    for (const v of [params.lensFlare.fraction, params.lensFlare.sigma_w, params.vignette.halfDiagonal_deg]) expect(src.includes(String(v))).toBe(false);
  });
});
