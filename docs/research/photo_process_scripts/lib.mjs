// Shared helpers for docs/research/photo_process_plates.md (historian, 2026-12-15).
// Needs `sharp` (resolved from the repository's node_modules). Deterministic: no randomness.
// Image values are 8-bit grey codes (0..255) from sharp's greyscale (libvips b-w) of the file as stored.
import sharp from "sharp";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");

/** The eight scored plates: file and photoCrop come from world/cameras/<id>.json (read at run time). */
export const PLATES = ["R001", "R002", "R003", "R004", "R108", "R110", "R111", "R112"];
export function camera(id) {
  return JSON.parse(readFileSync(path.join(ROOT, "world/cameras", id + ".json"), "utf8"));
}

/** Load a crop [x, y, w, h] of a file (file pixels) as a grey Float64Array (0..255). */
export async function loadGrey(file, crop) {
  let img = sharp(path.isAbsolute(file) ? file : path.join(ROOT, file));
  if (crop) img = img.extract({ left: crop[0], top: crop[1], width: crop[2], height: crop[3] });
  const { data, info } = await img.greyscale().raw().toBuffer({ resolveWithObject: true });
  const out = new Float64Array(info.width * info.height);
  for (let i = 0; i < out.length; i++) out[i] = data[i * info.channels];
  return { w: info.width, h: info.height, d: out };
}
export async function plateImage(id) {
  const c = camera(id);
  return { cam: c, img: await loadGrey(c.photoFile, c.photoCrop) };
}

/** Bilinear sample (clamped to the image). */
export function at(img, x, y) {
  const { w, h, d } = img;
  x = Math.min(Math.max(x, 0), w - 1.001); y = Math.min(Math.max(y, 0), h - 1.001);
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, i = y0 * w + x0;
  return d[i] * (1 - fx) * (1 - fy) + d[i + 1] * fx * (1 - fy) + d[i + w] * (1 - fx) * fy + d[i + w + 1] * fx * fy;
}

const median = (a) => { const b = [...a].sort((p, q) => p - q); return b[Math.floor(b.length / 2)]; };

/**
 * Edge spread across a straight edge from p0 to p1 (image px). Profiles are sampled along the
 * normal from -half to +half at `step` px and averaged over the segment (one profile per px of
 * length). Plateaus: medians of the outer `plat` px on each side. Returns the 10-90 % rise
 * distance in px (linear interpolation, first crossing walking up from the dark side), the
 * plateaus, over- and undershoot (fraction of the step) and the profile (dark side first).
 */
export function edgeSpread(img, p0, p1, { half = 12, step = 0.25, plat = 3 } = {}) {
  const dx = p1[0] - p0[0], dy = p1[1] - p0[1], L = Math.hypot(dx, dy);
  const nx = -dy / L, ny = dx / L;
  const n = Math.round((2 * half) / step) + 1, prof = new Float64Array(n);
  const m = Math.max(2, Math.round(L));
  for (let k = 0; k < m; k++) {
    const s = (k + 0.5) / m, cx = p0[0] + dx * s, cy = p0[1] + dy * s;
    for (let j = 0; j < n; j++) { const t = -half + j * step; prof[j] += at(img, cx + nx * t, cy + ny * t) / m; }
  }
  const np = Math.round(plat / step);
  const A = median(prof.slice(0, np)), B = median(prof.slice(n - np));
  const lo = Math.min(A, B), hi = Math.max(A, B);
  const p = B > A ? [...prof] : [...prof].reverse();
  const cross = (lvl) => { for (let j = 0; j + 1 < n; j++) if (p[j] < lvl && p[j + 1] >= lvl) return (j + (lvl - p[j]) / (p[j + 1] - p[j])) * step; return NaN; };
  const r10 = cross(lo + 0.1 * (hi - lo)), r50 = cross(lo + 0.5 * (hi - lo)), r90 = cross(lo + 0.9 * (hi - lo));
  return {
    rise: r90 - r10, r10, r50, r90, lo, hi, contrast: hi - lo,
    overshoot: (Math.max(...p) - hi) / (hi - lo), undershoot: (lo - Math.min(...p)) / (hi - lo),
    profile: p, dt: step,
  };
}

/** Radix-2 complex FFT in place (re, im of length 2^k). */
export function fft1(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = (-2 * Math.PI) / len, wr = Math.cos(a), wi = Math.sin(a), h = len / 2;
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < h; k++) {
        const ur = re[i + k], ui = im[i + k];
        const vr = re[i + k + h] * cr - im[i + k + h] * ci, vi = re[i + k + h] * ci + im[i + k + h] * cr;
        re[i + k] = ur + vr; im[i + k] = ui + vi; re[i + k + h] = ur - vr; im[i + k + h] = ui - vi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}

/**
 * Power spectrum of the N x N window at (x0, y0), Hann taper, mean removed.
 * Returns P with P[iy][ix], frequency (ix - N/2, iy - N/2) / N cycles per px.
 */
export function power2d(img, x0, y0, N) {
  const re = [], im = [];
  let mean = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) mean += img.d[(y0 + y) * img.w + x0 + x];
  mean /= N * N;
  const hann = (i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * (i + 0.5)) / N);
  for (let y = 0; y < N; y++) {
    re.push(new Float64Array(N)); im.push(new Float64Array(N));
    for (let x = 0; x < N; x++) re[y][x] = (img.d[(y0 + y) * img.w + x0 + x] - mean) * hann(x) * hann(y);
    fft1(re[y], im[y]);
  }
  const cr = new Float64Array(N), ci = new Float64Array(N);
  for (let x = 0; x < N; x++) {
    for (let y = 0; y < N; y++) { cr[y] = re[y][x]; ci[y] = im[y][x]; }
    fft1(cr, ci);
    for (let y = 0; y < N; y++) { re[y][x] = cr[y]; im[y][x] = ci[y]; }
  }
  const P = [];
  for (let iy = 0; iy < N; iy++) {
    P.push(new Float64Array(N));
    for (let ix = 0; ix < N; ix++) { const y = (iy + N / 2) % N, x = (ix + N / 2) % N; P[iy][ix] = re[y][x] ** 2 + im[y][x] ** 2; }
  }
  return P;
}

export const f = (x, d = 2) => (Number.isFinite(x) ? x.toFixed(d) : "n/a");
