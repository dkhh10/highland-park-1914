// Light pass 29 (D153 as amended by the lead): the reproduction blur per copy, the smaller of the
// frame-border figure and the 5th sharpest clean interior step (docs/research/photo_process_plates.md
// addendum A1, scripts/06_interior_edges.mjs); no blur without a photograph; the time exposure withdrawn.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import params from "../src/photo1914.params.json";
import * as constants from "../src/photo1914.constants";
import { reproSigmaFor } from "../src/photo1914.constants";
import { reproSigmaPx } from "../src/lighting/photo1914ref";
import { blurFetches, blurSteps, REPRO_S, filter1d } from "../src/photo1914.kernels";

const GAUSS_10_90 = 2.563; // 10-90 % rise of a gaussian edge in sigmas (2 x 1.2816), the document's conversion
const camera = (id: string) => JSON.parse(readFileSync(fileURLToPath(new URL(`../cameras/${id}.json`, import.meta.url)), "utf8")) as { photoFile?: string; photoCrop?: number[] };
const rb = params.reproductionBlur;

describe("reproduction blur parameters", () => {
  it("are measured on unmatched copies only (light cleanse 50, D223), each with its range", () => {
    for (const [k, m] of Object.entries(rb.byMedium)) {
      expect(m.src.source, k).toMatch(/07_unmatched_pages\.mjs/);
      expect(m.src.source, k).toMatch(/UNMATCHED/);
      expect(m.range[0]).toBeLessThanOrEqual(m.sigma_w);
      expect(m.range[1]).toBeGreaterThanOrEqual(m.sigma_w);
    }
    const h = rb.byMedium.halftonePage;
    expect(h.range_pagePx[0]).toBeLessThanOrEqual(h.sigma_pagePx);
    expect(h.range_pagePx[1]).toBeGreaterThanOrEqual(h.sigma_pagePx);
    expect("byPage" in rb).toBe(false); // the per-view R002 entry is withdrawn (byPage_withdrawn50)
    expect(Object.keys(rb.byPage_withdrawn50.entries)).toEqual(["S001_leaf132_"]);
  });
  it("are the 5th sharpest clean interior step / 2.563 on the unmatched copies (07_unmatched_pages.mjs output)", () => {
    // halftone: 5th sharpest 1.582 file px (3rd 1.535, 10th 1.632); per mille pooled 2.375 (2.295, 2.418); R023 0.460 per mille (0.453, 0.497)
    expect(rb.byMedium.halftonePage.sigma_pagePx).toBeCloseTo(1.582 / GAUSS_10_90, 3);
    expect(rb.byMedium.halftonePage.sigma_w).toBeCloseTo(0.002375 / GAUSS_10_90, 5);
    expect(rb.byMedium.photographicPrint.sigma_w).toBeCloseTo(0.00046 / GAUSS_10_90, 5);
  });
  it("map each scored plate to its medium, the halftone through its plate width, and a view with no photograph to none", () => {
    expect(reproSigmaFor(camera("R001").photoFile ?? null)).toBe(rb.byMedium.photographicPrint.sigma_w);
    expect(reproSigmaFor(camera("R001").photoFile ?? null, undefined, 3916)).toBe(rb.byMedium.photographicPrint.sigma_w);
    for (const id of ["R002", "R003", "R004", "R108", "R110", "R111", "R112"]) {
      const c = camera(id);
      expect(reproSigmaFor(c.photoFile ?? null), id).toBe(rb.byMedium.halftonePage.sigma_w);
      expect(reproSigmaFor(c.photoFile ?? null, undefined, c.photoCrop![2]), id).toBeCloseTo(rb.byMedium.halftonePage.sigma_pagePx / c.photoCrop![2], 12);
    }
    // the R002 inset (321 px) takes about twice the full-measure plates' share, from geometry alone
    expect(reproSigmaFor(camera("R002").photoFile ?? null, undefined, 321) / reproSigmaFor(camera("R003").photoFile ?? null, undefined, 684)).toBeCloseTo(684 / 321, 9);
    expect(rb.freeCameras.sigma_w).toBe(0);
    expect(reproSigmaFor(null)).toBe(0);
    expect(reproSigmaFor(undefined)).toBe(0);
    expect(reproSigmaPx(1600, "halftonePage")).toBeCloseTo(1600 * rb.byMedium.halftonePage.sigma_w, 9);
    expect(reproSigmaPx(1600, "halftonePage", undefined, 684)).toBeCloseTo((1600 * rb.byMedium.halftonePage.sigma_pagePx) / 684, 9);
  });
  it("sigma 0 is the identity in one fetch per axis (no extra pass or fetch for free views)", () => {
    const s = blurSteps(1600, { reproSigma_w: 0, halationRadius_w: params.halation.radius_w });
    const f = blurFetches(REPRO_S, s.repro);
    expect(f.offsets).toEqual([0]);
    expect(f.weights[0]).toBeCloseTo(1, 12);
    const sig = [0, 1, 0.25, 0.9, 0.3];
    expect(Array.from(filter1d(sig, f))).toEqual(sig.map((x) => expect.closeTo(x, 12)));
  });
});

describe("time exposure (withdrawn)", () => {
  it("is out of the chain and the params, kept under withdrawn with the reason", () => {
    expect(params.order).not.toContain("timeExposure");
    expect((params as Record<string, unknown>).timeExposure).toBeUndefined();
    expect(params.withdrawn.timeExposure.why).toMatch(/ghosts whole bodies at R001, 7 of 8 line men/);
    expect(params.withdrawn.timeExposure.why).toMatch(/not tuned/);
    expect(params.order).not.toContain("lensSoftness");
    expect((params as Record<string, unknown>).lensSoftness).toBeUndefined();
  });
  it("has no code path left", () => {
    expect((constants as Record<string, unknown>).timeExposureFor).toBeUndefined();
    expect((constants as Record<string, unknown>).subframeOffsetMs).toBeUndefined();
  });
});
