// The numbers of the "1914 photo" pass and of the colour mapping, without three.js, so a Node
// test can pin them against world/src/photo1914.params.json (world/test/photo1914.test.ts).
import params from "./photo1914.params.json";

export const PHOTO_PARAMS = params;

/**
 * D171 1b: WebGL2 exposure-key readback cadence in frames (was 32). That readback blocks in
 * getBufferSubData (docs/research/perf_r17.md section 2). An engineering setting, not a look parameter.
 */
export const WEBGL2_READBACK_EVERY = 256;
/** D171 1b: WebGL2, live photo mode: a camera move (metres, degrees) re-reads the key, at most once per minFrames. */
export const READBACK_MOVE = { m: 4, deg: 30, minFrames: 32 } as const;
export const PHOTO_PARAMS_SOURCE = "world/src/photo1914.params.json";

/** Rec. 709 luminance weights for the colour-mode exposure key. */
export const REC709: [number, number, number] = [0.2126, 0.7152, 0.0722];
/** sRGB transfer function (IEC 61966-2-1). Standard constants, not look parameters; kept here so the pass source carries no bare numbers that could collide with a params value. */
export const SRGB_OETF = { cut: 0.0031308, slope: 12.92, scale: 1.055, offset: 0.055, gamma: 2.4 } as const;
/**
 * Colour preview mapping of the lighting agent (light_pass.py display_color): the key from
 * photo1914.params.json colourPreview.keyValue; shoulder and gain solved from colourPreview.displayCurve
 * (light pass 22; light_pass.py display_curve() solves the same).
 */
export const COLOUR_MAP = { keyValue: params.colourPreview.keyValue, ...displayCurveFromAnchors(params.colourPreview.displayCurve) } as const;
/**
 * Light pass 22 (lead's item 4): gain and shoulder of m = gain x / (1 + x / shoulder) through the
 * two anchors of photo1914.params.json colourPreview.displayCurve. 1/m = (1/gain)(1/x) + 1/(gain
 * shoulder) is linear in 1/x, so two points fix it.
 */
export function displayCurveFromAnchors(c: { midGrey: { x: number; displayLinear: number }; white: { x: number; displaySrgb: number } }): { gain: number; shoulder: number } {
  const s = c.white.displaySrgb;
  const m2 = s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  const a = (1 / c.midGrey.displayLinear - 1 / m2) / (1 / c.midGrey.x - 1 / c.white.x);
  const b = 1 / c.midGrey.displayLinear - a / c.midGrey.x;
  return { gain: 1 / a, shoulder: a / b };
}
/** Colour mode's live exposure easing time constant (s): photo1914.params.json colourPreview.adaptation. */
export const COLOUR_ADAPT_TAU_S = params.colourPreview.adaptation.timeConstant_s;
/**
 * John R materials pass: limit on how far the colour exposure adapts within one light set
 * (photo1914.params.json colourPreview.adaptation.rangeLimit): M_eff = max(M, anchor / maxRatio).
 */
export const COLOUR_ADAPT_LIMIT = {
  maxRatio: params.colourPreview.adaptation.rangeLimit.maxRatio,
  anchorPercentile: params.colourPreview.adaptation.rangeLimit.anchor.percentile,
} as const;
/** The meter reading the exposure uses: never below the light set's anchor / maxRatio (anchor <= 0: no limit). */
export function limitedMeter(meter: number, anchor: number): number {
  return anchor > 0 ? Math.max(meter, anchor / COLOUR_ADAPT_LIMIT.maxRatio) : meter;
}
/**
 * Light pass 22: the colour mode's incident-light key (photo1914.params.json colourPreview): the
 * card's reflectance (the meter's open-sky blend is lighting data: shop_se.json incidentMeter).
 */
export const INCIDENT = { referenceReflectance: params.colourPreview.referenceReflectance } as const;
/** Colour-mode exposure for a meter reading M (E/pi luminance of the brightest face): keyValue / (referenceReflectance x M). */
export function incidentExposure(meter: number): number {
  return COLOUR_MAP.keyValue / Math.max(INCIDENT.referenceReflectance * meter, 1e-9);
}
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
    /** Light pass 29: reproduction blur of the default medium (free cameras); matched cameras: reproSigmaFor. */
    reproSigma_w: reproSigmaFor(null, p),
    /** Light print 48: cos^4 vignette, factor 1 / (1 + r^2 tan^2(halfDiagonal))^2 (photo1914ref.ts vignette). */
    vignetteTan2: Math.tan((p.vignette.halfDiagonal_deg * Math.PI) / 180) ** 2,
    /** Light print 48: stray light of the uncoated lens (lensFlare): fraction, gaussian sigma (of the width), source cap (exposed value). */
    flareFraction: p.lensFlare.fraction,
    flareSigma_w: p.lensFlare.sigma_w,
    flareCap: p.lensFlare.sourceCap_rel * p.negative.midIn,
    halationThreshold: p.halation.threshold_rel * p.negative.midIn,
    halationRadius_w: p.halation.radius_w,
    halationStrength: p.halation.strength,
    /** Halation source cap above the threshold (sourceCap_rel x midIn on the exposed value). */
    halationCap: p.halation.sourceCap_rel * p.negative.midIn,
    /** Light pass 15 (D080): the process chain (photo1914.params.json negative, paper; photo1914ref.ts). */
    chain: chainConstants(p),
    /** Exposure rule: shadow percentile (daylight plates), adaptation of the live view. */
    shadowPercentile: p.exposure.shadowPercentile,
    fitPercentiles: p.paper.fitPercentiles as [number, number],
    adaptTau_s: p.exposure.adaptation.timeConstant_s,
    adaptDeadband_log10: p.exposure.adaptation.deadband_log10,
    fitDeadband_D: p.exposure.adaptation.fitDeadband_D,
    grainSigma: p.grain.sigma,
    grainSize_w: p.grain.size_w,
    grainMidtoneWeight: p.grain.midtoneWeight,
    grainSeed: p.grain.seed,
    printTone: p.printTone.rgb as [number, number, number],
  };
}
export type PhotoConstants = ReturnType<typeof photoConstants>;

/**
 * Constants of the negative and paper stages (formulas in photo1914.params.json negative.formula
 * and paper.formula; photo1914ref.ts negativeDensity, paperValue):
 * threshold = midIn / sqrt(ratio), L = log10(ratio), paper toe tau, k = 1 / (1 - tau / 2),
 * dpMax = log10(printRange), vBlack = sRGB(1 / printRange), the neutral (frozen) print fit.
 */
export function chainConstants(p = PHOTO_PARAMS) {
  const n = p.negative;
  const threshold = n.midIn / Math.sqrt(n.straightLineRatio);
  const L = Math.log10(n.straightLineRatio);
  const sp = (u: number, w: number) => w * (Math.max(u / w, 0) + Math.log1p(Math.exp(-Math.abs(u / w))));
  const D = (x: number) => n.gamma * (sp(x, n.toeWidth_log) - sp(x - L, n.shoulderWidth_log));
  const [lpMin, lpMax] = p.paper.scaleBounds_log as [number, number];
  const tau = p.paper.toeFraction;
  const enc = (x: number) => (x <= SRGB_OETF.cut ? x * SRGB_OETF.slope : SRGB_OETF.scale * Math.pow(x, 1 / SRGB_OETF.gamma) - SRGB_OETF.offset);
  // Neutral (frozen) fit, light pass 17 paper.highlightKey: the straight line's end D(L) is the key
  // highlight (it is also the latitude cap), printed at t_k; D(0) the deepest shadow.
  const dLo = D(0), dKey = D(L);
  const tk = p.paper.highlightKey.tKey_toeFraction * tau;
  const lpN = Math.min(lpMax, Math.max(lpMin, (dKey - dLo) / (1 - tk)));
  return {
    threshold,
    L,
    gamma: n.gamma,
    toeW: n.toeWidth_log,
    shoulderW: n.shoulderWidth_log,
    tau,
    k: 1 / (1 - tau / 2),
    dpMax: Math.log10(p.paper.printRange),
    vBlack: enc(1 / p.paper.printRange),
    lpMin,
    lpMax,
    neutralFit: { dHi: dKey + tk * lpN, lp: lpN },
  };
}
export type ChainConstants = ReturnType<typeof chainConstants>;
/** Point-sampled readback grid of the exposure measurement (photo1914.params.json exposure.measure). */
export const MEASURE_GRID = { w: 64, h: 36 } as const;

export type PrintMedium = keyof typeof params.printStage.media;
/** Paper white and black of a print medium (photo1914.params.json printStage). */
export function printMedium(m: PrintMedium, p = PHOTO_PARAMS): { white: number; black: number } {
  const e = p.printStage.media[m];
  return { white: e.paperWhite, black: e.paperBlack };
}
/**
 * Print stage of one matched photograph: the medium's paper white and black. Light cleanse 50
 * (D223): one pair per medium, measured on unmatched copies; the per-page blacks of light pass 8
 * (printStage.paperBlackByPage_withdrawn50) are withdrawn: every page of a medium prints alike. Light pass 15 (D080): no exposure key per camera (the withdrawn keyValueByCamera).
 */
export function photoPrintFor(cameraId: string | null | undefined, photoFile: string | null | undefined, p = PHOTO_PARAMS): { medium: PrintMedium; white: number; black: number } {
  void cameraId;
  const medium = printMediumFor(photoFile, p);
  const m = printMedium(medium, p);
  return { medium, white: m.white, black: m.black };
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
/**
 * Reproduction blur sigma (fraction of the image width) of the photograph a view is compared with.
 * Light cleanse 50 (D223): one value per medium, measured on UNMATCHED copies only
 * (docs/research/photo_process_scripts/07_unmatched_pages.mjs). A halftone page's blur is a property
 * of the page (sigma_pagePx, file px of the S001 scans); a view's share of it is that figure over the
 * width of its plate in the file (frameW_px, the camera's photoCrop width: geometry of the reproduction,
 * not a fitted value), else the medium's sigma_w. The per-page entry of light pass 29 (byPage_withdrawn50) is
 * withdrawn. A view with no photograph (free and tour cameras) has no reproduction:
 * reproductionBlur.freeCameras (zero).
 */
export function reproSigmaFor(photoFile: string | null | undefined, p = PHOTO_PARAMS, frameW_px: number | null = null): number {
  if (!photoFile) return p.reproductionBlur.freeCameras.sigma_w;
  const e = p.reproductionBlur.byMedium[printMediumFor(photoFile, p)] as { sigma_w: number; sigma_pagePx?: number };
  if (e.sigma_pagePx !== undefined && frameW_px && frameW_px > 0) return e.sigma_pagePx / frameW_px;
  return e.sigma_w;
}

