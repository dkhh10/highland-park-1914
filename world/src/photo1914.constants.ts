// The numbers of the "1914 photo" pass and of the colour mapping, without three.js, so a Node
// test can pin them against world/src/photo1914.params.json (world/test/photo1914.test.ts).
import params from "./photo1914.params.json";

export const PHOTO_PARAMS = params;
export const PHOTO_PARAMS_SOURCE = "world/src/photo1914.params.json";

/** Rec. 709 luminance weights for the colour-mode exposure key. */
export const REC709: [number, number, number] = [0.2126, 0.7152, 0.0722];
/** sRGB transfer function (IEC 61966-2-1). Standard constants, not look parameters; kept here so the pass source carries no bare numbers that could collide with a params value. */
export const SRGB_OETF = { cut: 0.0031308, slope: 12.92, scale: 1.055, offset: 0.055, gamma: 2.4 } as const;
/**
 * Colour preview mapping of the lighting agent (light_pass.py display_color): the key from
 * photo1914.params.json colourPreview.keyValue; shoulder and gain mirror light_pass.py COLOUR_MAP.
 */
export const COLOUR_MAP = { keyValue: params.colourPreview.keyValue, shoulder: 4.0, gain: 1.25 } as const;
/**
 * Scene-linear value that the colour mapping (x = L * exposure, m = gain * x / (1 + x / shoulder),
 * then sRGB) turns into the given linear display value m (0..1): x = m / (gain - m / shoulder).
 * Debug overlays (heatmap, worker-state discs, selection) are drawn with it so they show their
 * true colours whatever the exposure is.
 */
export function sceneLinearForDisplay(m: number, exposure: number): number {
  const c = Math.max(0, Math.min(1, m));
  return c / (COLOUR_MAP.gain - c / COLOUR_MAP.shoulder) / Math.max(exposure, 1e-9);
}

/** Near-field region for the exposure key (screen fractions, y from the top). */
export const NEAR_FIELD = { x: [0.15, 0.85], y: [0.5, 0.95] } as const;

/**
 * Every number the GPU pass uses, taken from the params file (the test pins this mapping:
 * world/test/photo1914.test.ts). Kernel sizes are fixed; sigmas are reached through the blur
 * direction uniforms (sigma_px / kernel sigma), recomputed on resize.
 */
export function photoConstants(p = PHOTO_PARAMS) {
  return {
    ortho: p.orthochromaticResponse.weights_linearRGB as [number, number, number],
    lensSigmaCentre_w: p.lensSoftness.sigmaCentre_w,
    lensSigmaEdge_w: p.lensSoftness.sigmaEdge_w,
    vignetteStrength: p.vignette.strength,
    vignettePower: p.vignette.power,
    halationThreshold: p.halation.threshold_rel * p.characteristicCurve.midIn,
    halationRadius_w: p.halation.radius_w,
    halationStrength: p.halation.strength,
    /** Halation source cap above the threshold (sourceCap_rel x midIn on the exposed value). */
    halationCap: p.halation.sourceCap_rel * p.characteristicCurve.midIn,
    keyValue: p.exposure.keyValue,
    /** Exposure key per print medium (print stage on); keyValue is the key of the curve alone. */
    keyValueByMedium: { ...p.exposure.keyValueByMedium },
    curve: { ...p.characteristicCurve },
    grainSigma: p.grain.sigma,
    grainSize_w: p.grain.size_w,
    grainMidtoneWeight: p.grain.midtoneWeight,
    grainSeed: p.grain.seed,
    printTone: p.printTone.rgb as [number, number, number],
  };
}
export type PhotoConstants = ReturnType<typeof photoConstants>;

export type PrintMedium = keyof typeof params.printStage.media;
/** Paper white and black of a print medium (photo1914.params.json printStage). */
export function printMedium(m: PrintMedium, p = PHOTO_PARAMS): { white: number; black: number } {
  const e = p.printStage.media[m];
  return { white: e.paperWhite, black: e.paperBlack };
}
/**
 * Print stage and exposure key of one matched photograph (light pass 8): the medium's paper white,
 * the page's paper black (printStage.paperBlackByPage, else the medium's) and the camera's own
 * exposure key (exposure.keyValueByCamera, else null: the medium's key).
 */
export function photoPrintFor(cameraId: string | null | undefined, photoFile: string | null | undefined, p = PHOTO_PARAMS): { medium: PrintMedium; white: number; black: number; key: number | null } {
  const medium = printMediumFor(photoFile, p);
  const m = printMedium(medium, p);
  const name = (photoFile ?? "").split("/").pop() ?? "";
  let black = m.black;
  for (const [prefix, b] of Object.entries(p.printStage.paperBlackByPage as Record<string, number>)) if (name.startsWith(prefix)) black = b;
  const key = cameraId ? ((p.exposure.keyValueByCamera as Record<string, number>)[cameraId] ?? null) : null;
  return { medium, white: m.white, black, key };
}
/**
 * The print medium of a matched camera's photograph (printStage.bySource: prefix of the photo
 * file's name); null or an unknown source: the default, the photographic print.
 */
export function printMediumFor(photoFile: string | null | undefined, p = PHOTO_PARAMS): PrintMedium {
  const name = (photoFile ?? "").split("/").pop() ?? "";
  for (const [prefix, m] of Object.entries(p.printStage.bySource)) if (name.startsWith(prefix)) return m as PrintMedium;
  return p.printStage.default as PrintMedium;
}

