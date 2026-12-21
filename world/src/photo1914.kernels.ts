// Blur kernels of the "1914 photo" pass (light pass 19), without three.js so a Node test can pin
// them. Implementation only: the model and its values are in photo1914.params.json (halation;
// reproductionBlur since light pass 29, which replaced the withdrawn lensSoftness and uses the same
// kernel size); this file reproduces, with fewer texture fetches, the kernels the pass drew up to
// light pass 18 with three's GaussianBlurNode.
//
// GaussianBlurNode (three r187) with sigma S draws K = 3 + 2 S coefficients c_i = exp(-i^2 / 2 s^2),
// s = K / 3, normalised so c_0 + 2 sum c_i = 1, and fetches the source with bilinear filtering at
// i x step texels on both sides (i = 0 .. K - 1, 2K - 1 fetches). With a fractional step every
// fetch splits between two texels, so the kernel it applies is a weight per whole texel. That
// weight vector is reproduced here exactly and drawn with one bilinear fetch per pair of adjacent
// texels (the "linear sampling" form): a fetch at j + w_{j+1} / (w_j + w_{j+1}) with weight
// w_j + w_{j+1} returns exactly w_j t_j + w_{j+1} t_{j+1} under bilinear filtering (up to the
// GPU's sub-texel weight precision, which the old fetches had as well). Clamp-to-edge gives the
// same result in both forms: a texel outside the image is the edge texel either way.

/** GaussianBlurNode's normalised coefficients for sigma S (c[0] the centre). */
export function gaussianNodeCoefficients(S: number): number[] {
  const K = 3 + 2 * S;
  const s = K / 3;
  const c = [1];
  let sum = 1;
  for (let i = 1; i < K; i++) {
    const w = Math.exp((-0.5 * i * i) / (s * s));
    c.push(w);
    sum += 2 * w;
  }
  return c.map((x) => x / sum);
}

/** GaussianBlurNode's kernel sigma in units of `step`: (3 + 2 S) / 3. */
export const gaussianNodeSigma = (S: number) => (3 + 2 * S) / 3;

/**
 * Weight per whole texel of GaussianBlurNode's fetch pattern with sigma S and a step of `step`
 * texels: index j - lo is texel offset j from the pixel being shaded (lo = -hi).
 */
export function texelWeights(S: number, step: number): { lo: number; w: number[] } {
  const c = gaussianNodeCoefficients(S);
  const taps: [number, number][] = [[0, c[0]]];
  for (let i = 1; i < c.length; i++) taps.push([i * step, c[i]], [-i * step, c[i]]);
  let hi = 0;
  for (const [d] of taps) hi = Math.max(hi, Math.floor(Math.abs(d)) + 1);
  const lo = -hi;
  const w = new Array<number>(2 * hi + 1).fill(0);
  for (const [d, cw] of taps) {
    const a = Math.floor(d);
    const f = d - a;
    w[a - lo] += cw * (1 - f);
    w[a + 1 - lo] += cw * f;
  }
  // Trim zero weights at both ends (a whole-number step leaves the outermost texel empty).
  let s = 0, e = w.length - 1;
  while (s < e && w[s] === 0) s++;
  while (e > s && w[e] === 0) e--;
  return { lo: lo + s, w: w.slice(s, e + 1) };
}

/** Bilinear fetches (offset in texels from the shaded pixel's centre, weight) of one kernel axis. */
export interface Fetches {
  offsets: number[];
  weights: number[];
}

/** A per-texel weight vector drawn with one bilinear fetch per pair of adjacent texels. */
export function pairFetches(lo: number, w: number[]): Fetches {
  const offsets: number[] = [];
  const weights: number[] = [];
  for (let k = 0; k < w.length; k += 2) {
    const a = w[k];
    const b = k + 1 < w.length ? w[k + 1] : 0;
    const t = a + b;
    if (t <= 0) continue;
    offsets.push(lo + k + b / t);
    weights.push(t);
  }
  return { offsets, weights };
}

/**
 * GaussianBlurNode(S, step) along one axis with the fewest fetches: paired bilinear fetches, or the
 * node's own fetches when its step is over two texels (then they are already fewer).
 */
export function blurFetches(S: number, step: number): Fetches {
  const { lo, w } = texelWeights(S, step);
  const paired = pairFetches(lo, w);
  const own = nodeFetches(S, step);
  return paired.offsets.length < own.offsets.length ? paired : own;
}

/** The original GaussianBlurNode fetches (offset in texels, weight): 2K - 1 of them. */
export function nodeFetches(S: number, step: number): Fetches {
  const c = gaussianNodeCoefficients(S);
  const offsets = [0];
  const weights = [c[0]];
  for (let i = 1; i < c.length; i++) {
    offsets.push(i * step, -i * step);
    weights.push(c[i], c[i]);
  }
  return { offsets, weights };
}

/**
 * Reference 1-D bilinear filter (texel centres at integers, clamp to edge): sum of weight x
 * linearly interpolated signal at x + offset, for every x. Used by the tests to show that the
 * paired fetches give the old pass's result.
 */
export function filter1d(signal: ArrayLike<number>, f: Fetches): Float64Array {
  const n = signal.length;
  const at = (i: number) => signal[Math.min(n - 1, Math.max(0, i))];
  const out = new Float64Array(n);
  for (let x = 0; x < n; x++) {
    let s = 0;
    for (let k = 0; k < f.offsets.length; k++) {
      const p = x + f.offsets[k];
      const a = Math.floor(p);
      const t = p - a;
      s += f.weights[k] * (at(a) * (1 - t) + at(a + 1) * t);
    }
    out[x] = s;
  }
  return out;
}

/** Reproduction blur (the lens blur's kernel up to light pass 28) and halation kernel sizes of the pass (GaussianBlurNode sigma S); unchanged since light pass 2. */
export const REPRO_S = 3;
export const HAL_S = 6;
/** Halation blur resolution (fraction of the canvas); unchanged. */
export const HAL_SCALE = 0.5;
/**
 * Light print 48: lens-flare blur (photo1914.params.json lensFlare): kernel size and resolution. The flare
 * source is box-filtered onto an eighth-resolution target (FLARE_TAPS bilinear fetches cover each 8 x 8 block)
 * and blurred there; its sigma (0.05 of the width) is about 16 texels at 2560 px, so the coarse target loses
 * nothing visible.
 */
export const FLARE_S = 12;
export const FLARE_SCALE = 1 / 8;
/** Offsets (full-resolution pixels from the coarse texel's centre) of the 4 x 4 bilinear box fetches: each averages 2 x 2 pixels. */
export const FLARE_TAPS = [-3, -1, 1, 3] as const;
/** Eighth-resolution size of the flare targets. */
export const flareSize = (w: number, h: number) => [Math.max(Math.round(w * FLARE_SCALE), 1), Math.max(Math.round(h * FLARE_SCALE), 1)] as const;
/** Step (coarse texels) of the flare blur at drawing-buffer width W. */
export const flareStep = (W: number, flareSigma_w: number) => (flareSigma_w * W * FLARE_SCALE) / gaussianNodeSigma(FLARE_S);

/**
 * Steps (texels of the target each pass works in) of the two blurs at drawing-buffer width W, as
 * photo1914.ts set GaussianBlurNode's direction up to light pass 18: step = sigma_px / kernel
 * sigma, the halation's in half-resolution texels. Light pass 29: the reproduction blur (sigma
 * reproSigma_w of the width, photo1914.constants.ts reproSigmaFor) in place of the two lens blurs.
 */
export function blurSteps(W: number, C: { reproSigma_w: number; halationRadius_w: number }) {
  return {
    repro: (C.reproSigma_w * W) / gaussianNodeSigma(REPRO_S),
    hal: (C.halationRadius_w * W * HAL_SCALE) / gaussianNodeSigma(HAL_S),
  };
}

/** Half-resolution size of the halation targets (GaussianBlurNode.setSize rounding). */
export const halSize = (w: number, h: number) => [Math.max(Math.round(w * HAL_SCALE), 1), Math.max(Math.round(h * HAL_SCALE), 1)] as const;
