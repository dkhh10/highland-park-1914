// Light pass 15 (D080): the 1914 mode's exposure is the period rule, not a key fitted to each
// plate's printed near field (the per-medium keys that this test pinned are withdrawn). Daylight:
// the frame's shadow percentile sits at the negative's threshold; the print fit maps the frame's
// 1st-99th percentile density range onto the paper's scale, bounded by the papers that existed.
import { describe, expect, it } from "vitest";
import { chainValue, latitudeDensity, negativeDensity, negativeThreshold, paperBlackValue, percentileSorted, PHOTO1914, printFit, shadowExposure } from "../../world/src/lighting/photo1914ref";
import { photoConstants } from "../../world/src/photo1914.constants";

describe("1914 mode exposure and print fit", () => {
  const C = photoConstants();
  // a synthetic frame: luminances spread over 3 log units
  const lum = Float32Array.from({ length: 2304 }, (_, i) => 0.001 * Math.pow(10, (3 * i) / 2303)).sort();
  it("the shadow percentile is placed at the threshold", () => {
    const p = percentileSorted(lum, C.shadowPercentile);
    const e = shadowExposure(p);
    expect(e * p).toBeCloseTo(negativeThreshold(), 12);
  });
  // Light pass 17 (paper.highlightKey): the key highlight (99th percentile, capped at the end of the
  // straight line) prints at t_k of the paper's scale with tone; the 1st percentile at maximum black.
  const tk = PHOTO1914.paper.highlightKey.tKey_toeFraction * PHOTO1914.paper.toeFraction;
  it("the print fit: the key highlight prints at t_k (not paper white), the 1st percentile the paper's maximum black when the range fits", () => {
    const e = shadowExposure(percentileSorted(lum, C.shadowPercentile));
    const [qLo, qHi] = C.fitPercentiles;
    const dLo = negativeDensity(e * percentileSorted(lum, qLo));
    const dHi = negativeDensity(e * percentileSorted(lum, qHi));
    const fit = printFit(dLo, dHi);
    const [bLo, bHi] = PHOTO1914.paper.scaleBounds_log;
    expect(fit.lp).toBeGreaterThanOrEqual(bLo);
    expect(fit.lp).toBeLessThanOrEqual(bHi);
    const dKey = Math.min(dHi, latitudeDensity());
    expect((fit.dHi - dKey) / fit.lp).toBeCloseTo(tk, 9);
    expect(chainValue(e * percentileSorted(lum, qHi), fit)).toBeLessThan(1);
    const raw = (dKey - dLo) / (1 - tk);
    if (raw >= bLo && raw <= bHi) expect(chainValue(e * percentileSorted(lum, qLo), fit)).toBeCloseTo(paperBlackValue(), 9);
  });
  it("the key is capped at the negative's latitude (end of the straight line)", () => {
    expect(printFit(0.1, 1.6).dHi).toBeCloseTo(printFit(0.1, latitudeDensity()).dHi, 12);
  });
  it("outside the paper scales the grade stays at the bound", () => {
    const [bLo, bHi] = PHOTO1914.paper.scaleBounds_log;
    const uncapped = JSON.parse(JSON.stringify(PHOTO1914));
    uncapped.paper.highlightKey.capAtLatitude = false;
    expect(printFit(0, 5, uncapped).lp).toBe(bHi);
    expect(printFit(1, 1.1).lp).toBe(bLo);
  });
});
