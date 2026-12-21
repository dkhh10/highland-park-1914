/**
 * "1914 photo" look: CPU reference of the per-pixel maths in photo1914.params.json
 * (world_scene.md §9). Light pass 15 (D080): the period process chain
 *
 *   exposed value E (orthochromatic luminance x vignette x exposure, plus halation)
 *   -> negative density D(E): toe, straight line of slope gamma, shoulder (negativeDensity)
 *   -> print: the frame's negative density range fitted onto the paper's exposure scale,
 *      paper toe at the highlight end, abrupt maximum black (paperValue)
 *   -> reproduction (scan / halftone page): its blur (reproductionBlur, light pass 29), its
 *      range (printStage) and print tone.
 *
 * The adaptive parts (the exposure and the print fit) are measured on the frame by the GPU pass
 * (world/src/photo1914.ts); characteristicCurve() is the chain with the print fit frozen at its
 * neutral value (the negative's straight line), which is what the pass draws under a fixed
 * exposure (check:photo's photoTest hook). Spatial steps (reproduction blur, halation blur, grain) are
 * implemented by the image pipelines; here only their per-pixel parts.
 */
import params from '../photo1914.params.json';
import { SRGB_OETF } from '../photo1914.constants';

export type Photo1914Params = typeof params;
export const PHOTO1914: Photo1914Params = params;

/** Orthochromatic luminance of a scene-linear RGB value. */
export function orthoLuminance(rgb: [number, number, number], p: Photo1914Params = PHOTO1914): number {
  const w = p.orthochromaticResponse.weights_linearRGB;
  return rgb[0] * w[0] + rgb[1] * w[1] + rgb[2] * w[2];
}

/**
 * Vignette factor at normalised radius r (0 centre, 1 corner). Light print 48: the cos^4 law of a
 * wide-angle lens of half-diagonal field vignette.halfDiagonal_deg: cos^4(atan(r tan(field))).
 */
export function vignette(r: number, p: Photo1914Params = PHOTO1914): number {
  const t = Math.tan((p.vignette.halfDiagonal_deg * Math.PI) / 180);
  const q = 1 + r * r * t * t;
  return 1 / (q * q);
}

/**
 * Light print 48 (lensFlare): the uncoated lens's stray-light source of an exposed value,
 * S = min(E, sourceCap_rel x midIn). The pass adds fraction x (blur(S) - S), blur a gaussian of
 * sigma_w x width; a uniform field is unchanged.
 */
export function flareSource(E: number, p: Photo1914Params = PHOTO1914): number {
  return Math.min(Math.max(E, 0), p.lensFlare.sourceCap_rel * p.negative.midIn);
}

/** Light print 48: exposed value after the lens flare, given the blurred flare source at the pixel. */
export function withFlare(E: number, blurredSource: number, p: Photo1914Params = PHOTO1914): number {
  return E + p.lensFlare.fraction * (blurredSource - flareSource(E, p));
}

/**
 * Light pass 29: reproduction blur sigma in pixels for an image of width W px, uniform over the
 * frame (reproductionBlur: the page's entry, else the medium's), applied to the printed display
 * value after the grain and before the print stage.
 */
export function reproSigmaPx(W: number, medium: keyof Photo1914Params['reproductionBlur']['byMedium'], p: Photo1914Params = PHOTO1914, frameW_px: number | null = null): number {
  const e = p.reproductionBlur.byMedium[medium] as { sigma_w: number; sigma_pagePx?: number };
  return (e.sigma_pagePx !== undefined && frameW_px && frameW_px > 0 ? e.sigma_pagePx / frameW_px : e.sigma_w) * W;
}

/** Exposed value of the negative's threshold (H and D inertia point): midIn / sqrt(straight-line ratio). */
export function negativeThreshold(p: Photo1914Params = PHOTO1914): number {
  return p.negative.midIn / Math.sqrt(p.negative.straightLineRatio);
}

/**
 * Halation source term (added back after blurring with radius_w · W), saturating at
 * sourceCap_rel · midIn above the threshold; midIn is the middle of the negative's straight line.
 */
export function halationSource(y: number, p: Photo1914Params = PHOTO1914): number {
  const mid = p.negative.midIn;
  return Math.min(Math.max(0, y - p.halation.threshold_rel * mid), p.halation.sourceCap_rel * mid);
}

/** w ln(1 + e^(u / w)), overflow-safe. */
function softplus(u: number, w: number): number {
  const a = u / w;
  return w * (Math.max(a, 0) + Math.log1p(Math.exp(-Math.abs(a))));
}

/**
 * Negative density above fog for exposed value E:
 * x = log10(E / threshold), D = gamma (sp_toe(x) - sp_shoulder(x - L)), L = log10(straight-line ratio).
 */
export function negativeDensity(E: number, p: Photo1914Params = PHOTO1914): number {
  const n = p.negative;
  const x = Math.log10(Math.max(E, 1e-9) / negativeThreshold(p));
  const L = Math.log10(n.straightLineRatio);
  return n.gamma * (softplus(x, n.toeWidth_log) - softplus(x - L, n.shoulderWidth_log));
}

/** Print fit: the density of the highest light kept (dHi, printed at the paper's threshold) and the paper's exposure scale lp (log). */
export interface PrintFit {
  dHi: number;
  lp: number;
}

/** Density at the end of the negative's straight line, D(L): the over-exposure limit (slope 1/2 gamma, S337). */
export function latitudeDensity(p: Photo1914Params = PHOTO1914): number {
  return negativeDensity(negativeThreshold(p) * p.negative.straightLineRatio, p);
}

/**
 * Print fit (paper.formula, light pass 17 paper.highlightKey): the key highlight dKey = min(dHi,
 * D(L)) prints at t_k = tKey_toeFraction x toeFraction of the paper's scale (with tone, not paper
 * white); the grade fits dKey..dLo onto the rest of the scale, bounded by the papers that existed
 * (paper.scaleBounds_log). Returned dHi is the density that prints at the paper's threshold.
 */
export function printFit(dLo: number, dHi: number, p: Photo1914Params = PHOTO1914): PrintFit {
  const [lo, hi] = p.paper.scaleBounds_log;
  const hk = p.paper.highlightKey;
  const dKey = hk.capAtLatitude ? Math.min(dHi, latitudeDensity(p)) : dHi;
  const tk = hk.tKey_toeFraction * p.paper.toeFraction;
  const lp = Math.min(hi, Math.max(lo, (dKey - dLo) / (1 - tk)));
  return { dHi: dKey + tk * lp, lp };
}

/** Frozen (neutral) print fit: the negative's straight line, threshold to its end. */
export function neutralPrintFit(p: Photo1914Params = PHOTO1914): PrintFit {
  const t = negativeThreshold(p);
  return printFit(negativeDensity(t, p), negativeDensity(t * p.negative.straightLineRatio, p), p);
}

/** sRGB OETF (IEC 61966-2-1). */
export function srgbEncode(x: number): number {
  const c = Math.max(0, x);
  return c <= SRGB_OETF.cut ? c * SRGB_OETF.slope : SRGB_OETF.scale * Math.pow(c, 1 / SRGB_OETF.gamma) - SRGB_OETF.offset;
}

/** Paper curve: normalised paper exposure t (0 threshold, 1 maximum black) -> fraction of the maximum print density. */
export function paperCurve(t: number, p: Photo1914Params = PHOTO1914): number {
  const tau = p.paper.toeFraction;
  const k = 1 / (1 - tau / 2);
  const c = Math.max(0, t);
  if (c >= 1) return 1;
  return c < tau ? (k * c * c) / (2 * tau) : k * (c - tau / 2);
}

/** Printed display value (sRGB-encoded, paper white = 1) of negative density D under a print fit. */
export function paperValue(D: number, fit: PrintFit, p: Photo1914Params = PHOTO1914): number {
  const t = (fit.dHi - D) / fit.lp;
  const dp = Math.log10(p.paper.printRange) * paperCurve(t, p);
  return srgbEncode(Math.pow(10, -dp));
}

/** Display value of the paper's maximum black (sRGB OETF of 1 / printRange). */
export function paperBlackValue(p: Photo1914Params = PHOTO1914): number {
  return srgbEncode(1 / p.paper.printRange);
}

/** The whole chain for exposed value y under a print fit. */
export function chainValue(y: number, fit: PrintFit, p: Photo1914Params = PHOTO1914): number {
  return paperValue(negativeDensity(y, p), fit, p);
}

/**
 * Characteristic curve of the chain: exposed luminance -> printed display value (sRGB-encoded,
 * 0-1) with the print fit frozen at its neutral value (check:photo, fixed exposure).
 */
export function characteristicCurve(y: number, p: Photo1914Params = PHOTO1914): number {
  return chainValue(y, neutralPrintFit(p), p);
}

/** Daylight plates: exposure scale that puts the frame's shadow-percentile luminance at the threshold. */
export function shadowExposure(shadowLuminance: number, p: Photo1914Params = PHOTO1914): number {
  return negativeThreshold(p) / Math.max(shadowLuminance, 1e-9);
}

/**
 * Flash dose chain as calibrated from the period numbers (Crabtree x S320 p.347 x f/11 x inertia):
 * log10 of a white subject's plate exposure over the inertia (2.531). Light pass 18: kept for the
 * record; it no longer sets the exposure (exposure.flash.subjectWhite_src).
 */
export function doseChainPlacementLog10(p: Photo1914Params = PHOTO1914): number {
  const f = p.exposure.flash;
  const FT2_PER_M2 = 1 / (0.3048 * 0.3048);
  const subjectCms = f.candleSecondsPerGrain * f.crabtreeDose_grPerFt2 * FT2_PER_M2;
  return Math.log10(subjectCms / (4 * f.fNumber * f.fNumber) / f.inertia_cms);
}

/**
 * Light pass 18 (D091 item 3a): where the dose places a white surface at the main subject,
 * x = log10(exposure / threshold): exposure.flash.subjectWhite_x, the end of the straight line
 * (S332 pp.65-66: correct exposure places the subject on the straight line).
 */
export function flashPlacementLog10(p: Photo1914Params = PHOTO1914): number {
  return p.exposure.flash.subjectWhite_x;
}

/**
 * Flash plates: exposure scale from the dose chain. flashSubjectE = flash illuminance at the main
 * subject in the runtime's relative unit (a white Lambertian surface there has luminance E / pi).
 */
export function flashExposure(flashSubjectE: number, p: Photo1914Params = PHOTO1914): number {
  return (negativeThreshold(p) * Math.pow(10, flashPlacementLog10(p)) * Math.PI) / Math.max(flashSubjectE, 1e-9);
}

/** q-th percentile (0-100) of an ascending array (nearest rank). */
export function percentileSorted(sorted: ArrayLike<number>, q: number): number {
  if (!sorted.length) return NaN;
  const i = Math.min(sorted.length - 1, Math.max(0, Math.floor((q / 100) * sorted.length)));
  return sorted[i];
}

/** Grain amplitude weight for a printed value v (strongest in the mid tones). */
export function grainWeight(v: number, p: Photo1914Params = PHOTO1914): number {
  const g = p.grain;
  return 1 - g.midtoneWeight + g.midtoneWeight * 4 * v * (1 - v);
}

/**
 * Print stage (printStage): the period print's range [paper black value, 1] mapped onto the
 * reproduction's paper black and white, clamped to 0..1.
 */
export function printStage(v: number, medium: keyof Photo1914Params['printStage']['media'], p: Photo1914Params = PHOTO1914, black?: number): number {
  const m = p.printStage.media[medium];
  const vb = paperBlackValue(p);
  const b = black ?? m.paperBlack;
  const t = (v - vb) / (1 - vb);
  return Math.min(1, Math.max(0, b + (m.paperWhite - b) * t));
}

/** Per-pixel chain without the spatial steps: linear RGB (already exposure-scaled) -> print RGB. */
export function printPixel(rgb: [number, number, number], r = 0, p: Photo1914Params = PHOTO1914, medium: keyof Photo1914Params['printStage']['media'] | null = null, fit: PrintFit | null = null): [number, number, number] {
  const y = orthoLuminance(rgb, p) * vignette(r, p);
  const c = chainValue(y, fit ?? neutralPrintFit(p), p);
  const v = medium ? printStage(c, medium, p) : c;
  const t = p.printTone.rgb;
  return [v * t[0], v * t[1], v * t[2]];
}
