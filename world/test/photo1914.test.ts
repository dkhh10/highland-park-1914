// The "1914 photo" pass constants equal world/src/photo1914.params.json, and the GPU pass source
// holds no copy of those numbers (it may read them only through photoConstants()). The pixel
// comparison of the GPU pass against photo1914ref.ts runs in Chrome: `npm run check:photo`.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import params from "../src/photo1914.params.json";
import { photoConstants, printMedium, printMediumFor } from "../src/photo1914.constants";
import { characteristicCurve, halationSource, PHOTO1914, printStage, vignette } from "../src/lighting/photo1914ref";
import { planeIrradianceOverPi, slopedNormal } from "../src/lit/sky";

describe("photo1914 pass constants", () => {
  const C = photoConstants();
  it("equal the params file", () => {
    expect(C.ortho).toEqual(params.orthochromaticResponse.weights_linearRGB);
    expect(C.lensSigmaCentre_w).toBe(params.lensSoftness.sigmaCentre_w);
    expect(C.lensSigmaEdge_w).toBe(params.lensSoftness.sigmaEdge_w);
    expect(C.vignetteStrength).toBe(params.vignette.strength);
    expect(C.vignettePower).toBe(params.vignette.power);
    expect(C.halationThreshold).toBeCloseTo(params.halation.threshold_rel * params.characteristicCurve.midIn, 12);
    expect(C.halationRadius_w).toBe(params.halation.radius_w);
    expect(C.halationStrength).toBe(params.halation.strength);
    expect(C.keyValue).toBe(params.exposure.keyValue);
    expect(C.curve).toEqual(params.characteristicCurve);
    expect(C.grainSigma).toBe(params.grain.sigma);
    expect(C.grainSize_w).toBe(params.grain.size_w);
    expect(C.grainMidtoneWeight).toBe(params.grain.midtoneWeight);
    expect(C.grainSeed).toBe(params.grain.seed);
    expect(C.printTone).toEqual(params.printTone.rgb);
  });

  it("covers every step of the params' order", () => {
    expect(params.order).toEqual(["orthochromaticResponse", "lensSoftness", "vignette", "halation", "exposure", "characteristicCurve", "grain", "printStage", "printTone"]);
  });

  it("print stage: medium by the matched camera's photograph, the curve's range onto the paper", () => {
    expect(printMediumFor("docs/reference/photos/S001_leaf133_magneto-line-middle-and-east-end.jpg")).toBe("halftonePage");
    expect(printMediumFor("docs/reference/photos/NARA_1633486_magneto-line-1913.jpg")).toBe("photographicPrint");
    expect(printMediumFor(null)).toBe(params.printStage.default);
    const c = params.characteristicCurve;
    for (const m of ["halftonePage", "photographicPrint"] as const) {
      const e = params.printStage.media[m];
      expect(printMedium(m)).toEqual({ white: e.paperWhite, black: e.paperBlack });
      expect(printStage(c.whiteOut, m)).toBeCloseTo(e.paperWhite, 12);
      expect(printStage(c.blackOut, m)).toBeCloseTo(e.paperBlack, 12);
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
    for (const n of [0, 1, 2, 50]) nums.delete(n);
    const literals = [...src.matchAll(/(?<![\w.])(\d+\.\d+|\d+)(?![\w.])/g)].map((m) => Number(m[1]));
    const copies = literals.filter((x) => nums.has(x));
    expect(copies).toEqual([]);
  });

  it("the CPU reference agrees with the params maths at fixed points", () => {
    // curve(midIn) = midOut by construction of the log-logistic
    expect(characteristicCurve(PHOTO1914.characteristicCurve.midIn)).toBeCloseTo(PHOTO1914.characteristicCurve.midOut, 10);
    expect(vignette(1)).toBeCloseTo(1 - params.vignette.strength, 12);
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
