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
const camera = (id: string) => JSON.parse(readFileSync(fileURLToPath(new URL(`../cameras/${id}.json`, import.meta.url)), "utf8")) as { photoFile?: string };
const rb = params.reproductionBlur;

describe("reproduction blur parameters", () => {
  it("are sourced to the addendum and its script, each with its range", () => {
    for (const [k, m] of Object.entries(rb.byMedium)) {
      expect(m.src.source, k).toMatch(/addendum A1/);
      expect(m.src.source, k).toMatch(/06_interior_edges\.mjs/);
      expect(m.range[0]).toBeLessThanOrEqual(m.sigma_w);
      expect(m.range[1]).toBeGreaterThanOrEqual(m.sigma_w);
    }
    for (const [k, pg] of Object.entries(rb.byPage)) {
      expect(pg.src.source, k).toMatch(/S001/);
      expect(pg.range[0]).toBeLessThanOrEqual(pg.sigma_w);
      expect(pg.range[1]).toBeGreaterThanOrEqual(pg.sigma_w);
    }
    expect(rb.byMedium.halftonePage.src.source).toMatch(/S001/);
    expect(rb.byMedium.photographicPrint.src.source).toMatch(/S107/);
  });
  it("are the 5th sharpest interior step / 2.563, and not above the frame-border or near-field figure (the rule)", () => {
    // addendum A1: halftone pooled 5th sharpest 1.92 per mille (3rd 1.91, 10th 2.09); R001 0.70 (0.69, 0.73); R002 own 5.44 (4.83, 6.35)
    expect(rb.byMedium.halftonePage.sigma_w).toBeCloseTo(0.00192 / GAUSS_10_90, 5);
    expect(rb.byMedium.halftonePage.range[0]).toBeCloseTo(0.00191 / GAUSS_10_90, 5);
    expect(rb.byMedium.halftonePage.range[1]).toBeCloseTo(0.00209 / GAUSS_10_90, 5);
    expect(rb.byMedium.photographicPrint.sigma_w).toBeCloseTo(0.0007 / GAUSS_10_90, 5);
    expect(rb.byPage["S001_leaf132_"].sigma_w).toBeCloseTo(0.00544 / GAUSS_10_90, 5);
    expect(rb.byMedium.halftonePage.sigma_w).toBeLessThanOrEqual(0.0066 / GAUSS_10_90); // frame border, section 4
    expect(rb.byMedium.photographicPrint.sigma_w).toBeLessThanOrEqual(0.00038); // near field, section 2
    expect(rb.byPage["S001_leaf132_"].sigma_w).toBeLessThanOrEqual(0.0163 / GAUSS_10_90); // R002 frame
  });
  it("map each scored plate to its copy, and a view with no photograph to none", () => {
    expect(reproSigmaFor(camera("R001").photoFile ?? null)).toBe(rb.byMedium.photographicPrint.sigma_w);
    for (const id of ["R003", "R004", "R108", "R110", "R111", "R112"]) expect(reproSigmaFor(camera(id).photoFile ?? null), id).toBe(rb.byMedium.halftonePage.sigma_w);
    expect(reproSigmaFor(camera("R002").photoFile ?? null)).toBe(rb.byPage["S001_leaf132_"].sigma_w);
    expect(rb.freeCameras.sigma_w).toBe(0);
    expect(reproSigmaFor(null)).toBe(0);
    expect(reproSigmaFor(undefined)).toBe(0);
    expect(reproSigmaPx(1600, "halftonePage")).toBeCloseTo(1600 * rb.byMedium.halftonePage.sigma_w, 9);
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
