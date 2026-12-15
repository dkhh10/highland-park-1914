// Light pass 29 (D153): the reproduction blur per copy and the time exposure of the daylight plates.
// Sourcing of the new parameters, the camera mapping, and the determinism of the sub-frame sampling.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import params from "../src/photo1914.params.json";
import { reproSigmaFor, subframeOffsetMs, timeExposureFor } from "../src/photo1914.constants";
import { integrateExposure, reproSigmaPx } from "../src/lighting/photo1914ref";

const GAUSS_10_90 = 2.563; // 10-90 % rise of a gaussian edge in sigmas (2 x 1.2816), the document's conversion
const camera = (id: string) => JSON.parse(readFileSync(fileURLToPath(new URL(`../cameras/${id}.json`, import.meta.url)), "utf8")) as { photoFile?: string };

describe("reproduction blur parameters (D153 ruling 1)", () => {
  const rb = params.reproductionBlur;
  it("are sourced, each with its range, and are the middle of the document's figures", () => {
    for (const [k, m] of Object.entries(rb.byMedium)) {
      expect(m.src.source, k).toMatch(/photo_process_plates\.md/);
      expect(m.range[0]).toBeLessThanOrEqual(m.sigma_w);
      expect(m.range[1]).toBeGreaterThanOrEqual(m.sigma_w);
      expect(m.sigma_w).toBeCloseTo((m.range[0] + m.range[1]) / 2, 6);
    }
    // halftone frames rise 6.6 to 9.1 per mille; the print's near field 0.97 to 1.20 per mille
    expect(rb.byMedium.halftonePage.range[0]).toBeCloseTo(0.0066 / GAUSS_10_90, 5);
    expect(rb.byMedium.halftonePage.range[1]).toBeCloseTo(0.0091 / GAUSS_10_90, 5);
    expect(rb.byMedium.photographicPrint.range[0]).toBeCloseTo(0.00038, 6);
    expect(rb.byMedium.photographicPrint.range[1]).toBeCloseTo(0.00047, 6);
    expect(rb.byMedium.halftonePage.src.source).toMatch(/S001/);
    expect(rb.byMedium.photographicPrint.src.source).toMatch(/S107/);
    for (const [k, pg] of Object.entries(rb.byPage)) expect((pg as { src: { source: string } }).src.source, k).toMatch(/S001/);
  });
  it("the withdrawn lens softness is gone from the chain", () => {
    expect(params.order).not.toContain("lensSoftness");
    expect((params as Record<string, unknown>).lensSoftness).toBeUndefined();
    expect(params.order.indexOf("reproductionBlur")).toBeGreaterThan(params.order.indexOf("grain"));
    expect(params.order.indexOf("reproductionBlur")).toBeLessThan(params.order.indexOf("printStage"));
    expect(params.order.indexOf("timeExposure")).toBeLessThan(params.order.indexOf("negative"));
  });
  it("map each scored plate to its copy", () => {
    expect(reproSigmaFor(camera("R001").photoFile ?? null)).toBe(rb.byMedium.photographicPrint.sigma_w);
    for (const id of ["R003", "R004", "R108", "R110", "R111", "R112"]) expect(reproSigmaFor(camera(id).photoFile ?? null), id).toBe(rb.byMedium.halftonePage.sigma_w);
    expect(reproSigmaFor(camera("R002").photoFile ?? null)).toBe(rb.byPage["S001_leaf132_"].sigma_w);
    expect(reproSigmaFor(null)).toBe(rb.byMedium[params.printStage.default as "photographicPrint"].sigma_w);
    expect(reproSigmaPx(1600, "halftonePage")).toBeCloseTo(1600 * rb.byMedium.halftonePage.sigma_w, 9);
  });
});

describe("time exposure (D153 ruling 2)", () => {
  const te = params.timeExposure;
  it("is a low-confidence estimate naming PP-C4, only on the daylight plates", () => {
    expect(te.exposure_src.estimate).toBe(true);
    expect(te.exposure_src.confidence).toBe("low");
    expect(te.exposure_src.source).toMatch(/PP-C4/);
    expect(te.exposure_src.range[0]).toBeLessThanOrEqual(te.exposure_s);
    expect(te.exposure_src.range[1]).toBeGreaterThanOrEqual(te.exposure_s);
    expect(Object.keys(te.plates).sort()).toEqual(["R001", "R004"]);
    expect(te.subframes_src).toBeTruthy();
    expect(timeExposureFor("R001")).toEqual({ exposure_s: te.exposure_s, subframes: te.subframes });
    expect(timeExposureFor("R004")).toEqual({ exposure_s: te.exposure_s, subframes: te.subframes });
    for (const id of ["R002", "R003", "R108", "R110", "R111", "R112", "R006", null]) expect(timeExposureFor(id), String(id)).toBeNull();
  });
  it("samples the open shutter [t, t + T] at fixed mid-interval offsets (deterministic)", () => {
    const n = te.subframes, T = te.exposure_s;
    const a = Array.from({ length: n }, (_, i) => subframeOffsetMs(i, n, T));
    const b = Array.from({ length: n }, (_, i) => subframeOffsetMs(i, n, T));
    expect(a).toEqual(b);
    expect(a[0]).toBeCloseTo((0.5 / n) * T * 1000, 9);
    expect(a[n - 1]).toBeCloseTo(((n - 0.5) / n) * T * 1000, 9);
    for (let i = 1; i < n; i++) expect(a[i] - a[i - 1]).toBeCloseTo((T * 1000) / n, 9);
  });
  it("averages exposure in the linear domain, the same for the same input", () => {
    const lum = (ms: number) => (ms < 500 ? 0.2 : 0.8);
    const e1 = integrateExposure(lum, 1, 96), e2 = integrateExposure(lum, 1, 96);
    expect(e1).toBe(e2);
    expect(e1).toBeCloseTo(0.5, 12);
    expect(integrateExposure(() => 0.37, 1, 96)).toBeCloseTo(0.37, 12);
  });
});
