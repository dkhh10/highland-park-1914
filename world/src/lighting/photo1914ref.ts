/**
 * "1914 photo" look: CPU reference of the per-pixel maths in photo1914.params.json
 * (world_scene.md §9). The frontend writes the GPU pass; these functions pin the numbers so the
 * pass, the offline renders (world/blender/light_pass.py photo1914()) and the QA renders agree.
 * Spatial steps (lens blur, halation blur, grain) are described by the params and implemented
 * by the image pipelines; here only their per-pixel parts.
 */
import params from '../photo1914.params.json';

export type Photo1914Params = typeof params;
export const PHOTO1914: Photo1914Params = params;

/** Orthochromatic luminance of a scene-linear RGB value. */
export function orthoLuminance(rgb: [number, number, number], p: Photo1914Params = PHOTO1914): number {
  const w = p.orthochromaticResponse.weights_linearRGB;
  return rgb[0] * w[0] + rgb[1] * w[1] + rgb[2] * w[2];
}

/** Exposure scale that puts the frame's key luminance (e.g. the median) at keyValue. */
export function exposureScale(keyLuminance: number, p: Photo1914Params = PHOTO1914): number {
  return p.exposure.keyValue / Math.max(keyLuminance, 1e-6);
}

/** Vignette factor at normalised radius r (0 centre, 1 corner). */
export function vignette(r: number, p: Photo1914Params = PHOTO1914): number {
  return 1 - p.vignette.strength * Math.pow(r, p.vignette.power);
}

/** Lens blur sigma in pixels at radius r for an image of width W px. */
export function lensSigmaPx(r: number, W: number, p: Photo1914Params = PHOTO1914): number {
  const l = p.lensSoftness;
  return (l.sigmaCentre_w + (l.sigmaEdge_w - l.sigmaCentre_w) * r * r) * W;
}

/**
 * Halation source term (added back after blurring with radius_w · W), saturating at
 * sourceCap_rel · midIn above the threshold (pass 2: the glazing must not halate into a field).
 */
export function halationSource(y: number, p: Photo1914Params = PHOTO1914): number {
  const mid = p.characteristicCurve.midIn;
  return Math.min(Math.max(0, y - p.halation.threshold_rel * mid), p.halation.sourceCap_rel * mid);
}

/** Characteristic curve: exposed luminance -> printed display value (sRGB-encoded, 0-1). */
export function characteristicCurve(y: number, p: Photo1914Params = PHOTO1914): number {
  const c = p.characteristicCurve;
  const m = (c.midOut - c.blackOut) / (c.whiteOut - c.blackOut);
  const k = 1 / m - 1;
  const t = 1 / (1 + Math.pow(Math.max(y, 1e-6) / c.midIn, -c.contrast) * k);
  return c.blackOut + (c.whiteOut - c.blackOut) * t;
}

/** Grain amplitude weight for a printed value v (strongest in the mid tones). */
export function grainWeight(v: number, p: Photo1914Params = PHOTO1914): number {
  const g = p.grain;
  return 1 - g.midtoneWeight + g.midtoneWeight * 4 * v * (1 - v);
}

/**
 * Print stage (printStage): the curve's printed range [blackOut, whiteOut] mapped onto the
 * reproduction's paper black and white, clamped to 0..1.
 */
export function printStage(v: number, medium: keyof Photo1914Params['printStage']['media'], p: Photo1914Params = PHOTO1914): number {
  const c = p.characteristicCurve;
  const m = p.printStage.media[medium];
  const t = (v - c.blackOut) / (c.whiteOut - c.blackOut);
  return Math.min(1, Math.max(0, m.paperBlack + (m.paperWhite - m.paperBlack) * t));
}

/** Per-pixel chain without the spatial steps: linear RGB (already exposure-scaled) -> print RGB. */
export function printPixel(rgb: [number, number, number], r = 0, p: Photo1914Params = PHOTO1914, medium: keyof Photo1914Params['printStage']['media'] | null = null): [number, number, number] {
  const y = orthoLuminance(rgb, p) * vignette(r, p);
  const c = characteristicCurve(y, p);
  const v = medium ? printStage(c, medium, p) : c;
  const t = p.printTone.rgb;
  return [v * t[0], v * t[1], v * t[2]];
}
