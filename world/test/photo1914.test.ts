// The "1914 photo" pass constants equal world/src/photo1914.params.json, and the GPU pass source
// holds no copy of those numbers (it may read them only through photoConstants()). The pixel
// comparison of the GPU pass against photo1914ref.ts runs in Chrome: `npm run check:photo`.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import params from "../src/photo1914.params.json";
import { INCIDENT, incidentExposure, photoConstants, photoPrintFor, printMedium, printMediumFor } from "../src/photo1914.constants";
import { characteristicCurve, halationSource, neutralPrintFit, paperBlackValue, PHOTO1914, printStage, vignette } from "../src/lighting/photo1914ref";
import { planeIrradianceOverPi, slopedNormal } from "../src/lit/sky";

describe("photo1914 pass constants", () => {
  const C = photoConstants();
  it("equal the params file", () => {
    expect(C.ortho).toEqual(params.orthochromaticResponse.weights_linearRGB);
    expect(C.reproSigma_w).toBe(params.reproductionBlur.freeCameras.sigma_w);
    expect(C.vignetteTan2).toBeCloseTo(Math.tan((params.vignette.halfDiagonal_deg * Math.PI) / 180) ** 2, 12);
    expect(C.flareFraction).toBe(params.lensFlare.fraction);
    expect(C.flareSigma_w).toBe(params.lensFlare.sigma_w);
    expect(C.flareCap).toBeCloseTo(params.lensFlare.sourceCap_rel * params.negative.midIn, 12);
    expect(C.halationThreshold).toBeCloseTo(params.halation.threshold_rel * params.negative.midIn, 12);
    expect(C.halationRadius_w).toBe(params.halation.radius_w);
    expect(C.halationStrength).toBe(params.halation.strength);
    expect(C.shadowPercentile).toBe(params.exposure.shadowPercentile);
    expect(C.fitPercentiles).toEqual(params.paper.fitPercentiles);
    expect(C.adaptTau_s).toBe(params.exposure.adaptation.timeConstant_s);
    expect(C.chain.gamma).toBe(params.negative.gamma);
    expect(C.chain.threshold).toBeCloseTo(params.negative.midIn / Math.sqrt(params.negative.straightLineRatio), 12);
    expect(C.chain.L).toBeCloseTo(Math.log10(params.negative.straightLineRatio), 12);
    expect(C.chain.toeW).toBe(params.negative.toeWidth_log);
    expect(C.chain.shoulderW).toBe(params.negative.shoulderWidth_log);
    expect(C.chain.tau).toBe(params.paper.toeFraction);
    expect(C.chain.dpMax).toBeCloseTo(Math.log10(params.paper.printRange), 12);
    expect(C.chain.vBlack).toBeCloseTo(paperBlackValue(), 12);
    expect(C.chain.neutralFit.dHi).toBeCloseTo(neutralPrintFit().dHi, 12);
    expect(C.chain.neutralFit.lp).toBeCloseTo(neutralPrintFit().lp, 12);
    expect(C.grainSigma).toBe(params.grain.sigma);
    expect(C.grainSize_w).toBe(params.grain.size_w);
    expect(C.grainMidtoneWeight).toBe(params.grain.midtoneWeight);
    expect(C.grainSeed).toBe(params.grain.seed);
    expect(C.printTone).toEqual(params.printTone.rgb);
  });

  it("covers every step of the params' order", () => {
    expect(params.order).toEqual(["orthochromaticResponse", "vignette", "lensFlare", "halation", "exposure", "negative", "paper", "grain", "reproductionBlur", "printStage", "printTone"]);
  });

  it("print stage: medium by the matched camera's photograph, the print's range onto the reproduction", () => {
    expect(printMediumFor("docs/reference/photos/S001_leaf133_magneto-line-middle-and-east-end.jpg")).toBe("halftonePage");
    expect(printMediumFor("docs/reference/photos/NARA_1633486_magneto-line-1913.jpg")).toBe("photographicPrint");
    expect(printMediumFor(null)).toBe(params.printStage.default);
    for (const m of ["halftonePage", "photographicPrint"] as const) {
      const e = params.printStage.media[m];
      expect(printMedium(m)).toEqual({ white: e.paperWhite, black: e.paperBlack });
      expect(printStage(1, m)).toBeCloseTo(e.paperWhite, 12);
      expect(printStage(paperBlackValue(), m)).toBeCloseTo(e.paperBlack, 12);
      expect(e.paperWhite).toBeGreaterThan(e.paperBlack);
    }
  });

  it("the GPU pass source carries no literal copy of a params number", () => {
    const src = readFileSync(fileURLToPath(new URL("../src/photo1914.ts", import.meta.url)), "utf8").replace(/\/\/.*$/gm, "");
    const nums = new Set<number>();
    const walk = (v: unknown) => {
      if (typeof v === "number") nums.add(v);
      else if (Array.isArray(v)) v.forEach(walk);
      else if (v && typeof v === "object") Object.values(v).forEach(walk);
    };
    walk(params);
    // Numbers that are structural, not look parameters (0, 1, 2 and 50 appear as indices/percentiles).
    // Light pass 17: 0.5 (paper.highlightKey.tKey_toeFraction) is also the screen centre and the
    // halves in the pass source (uv - 0.5, screenSize x 0.5); the pass reads t_k only through fitHi.
    for (const n of [0, 1, 2, 50, 0.5]) nums.delete(n);
    const literals = [...src.matchAll(/(?<![\w.])(\d+\.\d+|\d+)(?![\w.])/g)].map((m) => Number(m[1]));
    const copies = literals.filter((x) => nums.has(x));
    expect(copies).toEqual([]);
  });

  it("the CPU reference agrees with the params maths at fixed points", () => {
    // the chain at the frozen fit (light pass 17, paper.highlightKey): the end of the negative's
    // straight line is the key highlight and prints at t_k = tKey x tau of the paper's scale
    const tk = params.paper.highlightKey.tKey_toeFraction * params.paper.toeFraction;
    const k = 1 / (1 - params.paper.toeFraction / 2);
    const dp = Math.log10(params.paper.printRange) * ((k * tk * tk) / (2 * params.paper.toeFraction));
    const rho = Math.pow(10, -dp);
    const enc = rho <= 0.0031308 ? rho * 12.92 : 1.055 * Math.pow(rho, 1 / 2.4) - 0.055;
    expect(characteristicCurve(C.chain.threshold * PHOTO1914.negative.straightLineRatio)).toBeCloseTo(enc, 10);
    expect(vignette(1)).toBeCloseTo(Math.pow(Math.cos((params.vignette.halfDiagonal_deg * Math.PI) / 180), 4), 12);
    expect(halationSource(C.halationThreshold)).toBe(0);
  });
});

describe("overcast sky through diffusing glass (lit/sky.ts)", () => {
  const sky = { zenithRadiance: 1, horizonRatio: 1 / 3, groundRadiance: 0.12, color_linear: [1, 1, 1] as [number, number, number] };
  it("a horizontal plane under the CIE overcast sky gets E/pi = 7/9 of the zenith radiance", () => {
    expect(planeIrradianceOverPi(sky, [0, 1, 0])).toBeCloseTo(7 / 9, 2);
  });
  it("a vertical pane sees half the sky and half the ground", () => {
    const v = planeIrradianceOverPi(sky, slopedNormal(90));
    // Upper half: sky radiance 1/3 to 1 weighted towards the horizon; lower half: ground 0.12.
    expect(v).toBeGreaterThan(0.12 / 2 + 0.2);
    expect(v).toBeLessThan(7 / 9);
  });
});

describe("per-photograph print stage (light pass 8; exposure keys withdrawn in light pass 15)", () => {
  const cams = ["R002", "R003", "R004", "R108", "R110", "R111", "R112"];
  const cam = (id: string) => JSON.parse(readFileSync(fileURLToPath(new URL(`../cameras/${id}.json`, import.meta.url)), "utf8"));
  it("a matched camera gets its medium's white and black (one pair per medium, light cleanse 50) and no exposure key; a free camera the default medium's", () => {
    const h = params.printStage.media.halftonePage;
    for (const id of cams) {
      const e = photoPrintFor(id, cam(id).photoFile);
      expect(e).not.toHaveProperty("key");
      expect(e.medium).toBe("halftonePage");
      expect(e.white, id).toBe(h.paperWhite);
      expect(e.black, id).toBe(h.paperBlack);
    }
    expect(params.printStage).not.toHaveProperty("paperBlackByPage");
    const free = photoPrintFor(null, null);
    expect(free.black).toBe(params.printStage.media.photographicPrint.paperBlack);
  });
  it("no code reads a per-plate key: the withdrawn block is history only", () => {
    expect(params.exposure).not.toHaveProperty("keyValueByCamera");
    expect(params.exposure).not.toHaveProperty("keyValue");
    for (const f of ["../src/photo1914.ts", "../src/photo1914.constants.ts", "../src/lighting/photo1914ref.ts", "../src/world.ts"]) {
      const src = readFileSync(fileURLToPath(new URL(f, import.meta.url)), "utf8");
      expect(src.includes("withdrawn") && /\.withdrawn\b/.test(src), f).toBe(false);
    }
  });
});

describe("colour mode: incident-light key (light pass 22)", () => {
  it("the reference card shows at its own reflectance: keyValue = referenceReflectance, exposure = 1 / meter", () => {
    expect(params.colourPreview.rule).toBe("incidentMeter");
    expect(params.colourPreview.keyValue).toBe(params.colourPreview.referenceReflectance);
    for (const m of [0.003, 0.0104, 0.02, 0.8]) expect(incidentExposure(m)).toBeCloseTo(1 / m, 9);
    expect(INCIDENT.referenceReflectance).toBe(params.colourPreview.referenceReflectance);
  });
  it("the sky reading outside the grid is the CIE overcast on a plane facing up (lit.ts SKY_UP_LUM form)", () => {
    const s = { zenithRadiance: 1, horizonRatio: 0.333, groundRadiance: 0.12, color_linear: [1, 1, 1] as [number, number, number] };
    expect(planeIrradianceOverPi(s, [0, 1, 0])).toBeCloseTo(s.horizonRatio + ((1 - s.horizonRatio) * 2) / 3, 2);
  });
});
