// Small signal toolbox for the stage's sound: reading and writing audio through ffmpeg, filters,
// envelopes, onsets, spectra and loudness (ITU-R BS.1770). Used by stage_audio_build.ts and
// stage_audio_render.ts; no browser, no dependency.

import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";

export const RATE = 48000;
export type Sig = Float32Array;

export function read(file: string, channels = 1, from = 0, seconds = 0): Sig[] {
  const a = ["-v", "error", ...(from ? ["-ss", String(from)] : []), ...(seconds ? ["-t", String(seconds)] : []), "-i", file, "-f", "f32le", "-ac", String(channels), "-ar", String(RATE), "-"];
  const b = execFileSync("ffmpeg", a, { maxBuffer: 1 << 30 });
  const all = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), n = all.length / channels;
  return Array.from({ length: channels }, (_, c) => { const s = new Float32Array(n); for (let i = 0; i < n; i++) s[i] = all[i * channels + c]; return s; });
}
export function writeWav(file: string, ch: Sig[]): void {
  const n = ch[0].length, c = ch.length, b = Buffer.alloc(44 + n * c * 2);
  b.write("RIFF", 0); b.writeUInt32LE(36 + n * c * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(c, 22);
  b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * c * 2, 28); b.writeUInt16LE(c * 2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * c * 2, 40);
  for (let i = 0, o = 44; i < n; i++) for (let k = 0; k < c; k++, o += 2) b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(ch[k][i] * 32767))), o);
  writeFileSync(file, b);
}

/** Biquad after the audio EQ cookbook, run once forward. */
export function biquad(x: Sig, type: "lp" | "hp" | "bp" | "notch" | "peak", f: number, q = 0.7071, gain = 0): Sig {
  const w = (2 * Math.PI * Math.min(f, RATE * 0.49)) / RATE, c = Math.cos(w), al = Math.sin(w) / (2 * q), A = 10 ** (gain / 40);
  let b0 = 0, b1 = 0, b2 = 0, a0 = 1 + al, a1 = -2 * c, a2 = 1 - al;
  if (type === "lp") { b1 = 1 - c; b0 = b2 = b1 / 2; } else if (type === "hp") { b1 = -(1 + c); b0 = b2 = (1 + c) / 2; } else if (type === "bp") { b0 = al; b2 = -al; } else if (type === "notch") { b0 = b2 = 1; b1 = -2 * c; } else { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a2 = 1 - al / A; }
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v;
  }
  return y;
}
export const gain = (x: Sig, g: number): Sig => x.map((v) => v * g);
export const peak = (x: Sig): number => { let p = 0; for (const v of x) p = Math.max(p, Math.abs(v)); return p; };
export const rms = (x: Sig, a = 0, b = x.length): number => { let s = 0; for (let i = a; i < b; i++) s += x[i] * x[i]; return Math.sqrt(s / Math.max(1, b - a)); };
export const dB = (v: number): number => 20 * Math.log10(Math.max(1e-9, v));
/** Highest RMS of any window of `ms`. */
export function loudest(x: Sig, ms: number): number {
  const w = Math.max(1, Math.round((ms * RATE) / 1000));
  let s = 0, best = 0;
  for (let i = 0; i < x.length; i++) { s += x[i] * x[i]; if (i >= w) s -= x[i - w] * x[i - w]; best = Math.max(best, s); }
  return Math.sqrt(best / Math.min(w, x.length));
}
/** RMS in dB per hop of `ms`. */
export function envelope(x: Sig, ms: number): number[] {
  const h = Math.round((ms * RATE) / 1000), out: number[] = [];
  for (let i = 0; i + h <= x.length; i += h) out.push(dB(rms(x, i, i + h)));
  return out;
}

/** In-place radix-2 FFT. */
export function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let b = n >> 1;
    for (; j & b; b >>= 1) j ^= b;
    j ^= b;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = (-2 * Math.PI) / len, wr = Math.cos(a), wi = Math.sin(a);
    for (let i = 0; i < n; i += len) {
      let r = 1, m = 0;
      for (let k = 0; k < len / 2; k++) {
        const p = i + k, q = p + len / 2, xr = re[q] * r - im[q] * m, xi = re[q] * m + im[q] * r;
        re[q] = re[p] - xr; im[q] = im[p] - xi; re[p] += xr; im[p] += xi;
        [r, m] = [r * wr - m * wi, r * wi + m * wr];
      }
    }
  }
}
/** Magnitude spectra, Hann window. */
export function spectra(x: Sig, size = 1024, hop = 480): Float32Array[] {
  const out: Float32Array[] = [], w = Float64Array.from({ length: size }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));
  for (let s = 0; s + size <= x.length; s += hop) {
    const re = new Float64Array(size), im = new Float64Array(size);
    for (let i = 0; i < size; i++) re[i] = x[s + i] * w[i];
    fft(re, im);
    out.push(Float32Array.from({ length: size / 2 }, (_, i) => Math.hypot(re[i], im[i])));
  }
  return out;
}
/** Onsets by log spectral flux: time (s) and strength, `gap` s apart at least. */
export function onsets(x: Sig, o: { gap?: number; over?: number } = {}): { t: number; s: number }[] {
  const hop = 480, S = spectra(x, 1024, hop), flux = S.map((m, i) => {
    if (!i) return 0;
    let f = 0;
    for (let k = 2; k < 340; k++) f += Math.max(0, Math.log1p(200 * m[k]) - Math.log1p(200 * S[i - 1][k]));
    return f / 338;
  });
  const out: { t: number; s: number }[] = [], R = 30, gap = (o.gap ?? 0.06) * 100;
  for (let i = 1; i + 1 < flux.length; i++) {
    const a = flux.slice(Math.max(0, i - R), i + R).sort((p, q) => p - q), med = a[a.length >> 1];
    if (flux[i] < flux[i - 1] || flux[i] < flux[i + 1] || flux[i] < med + (o.over ?? 0.12)) continue;
    const prev = out[out.length - 1];
    if (prev && i - prev.t * 100 < gap) { if (flux[i] > prev.s) out[out.length - 1] = { t: i / 100, s: flux[i] }; continue; }
    out.push({ t: i / 100, s: flux[i] });
  }
  return out;
}
export function centroid(x: Sig): number {
  const n = 2 ** Math.floor(Math.log2(Math.min(x.length, 16384))), m = spectra(x.subarray(0, n), n, n)[0];
  let a = 0, b = 0;
  m.forEach((v, i) => { a += v * v * i; b += v * v; });
  return (a / Math.max(1e-20, b)) * (RATE / n);
}

/** Loudness after BS.1770-4: integrated, momentary (400 ms, 100 ms step), sample peak. */
export function loudness(ch: Sig[]): { integrated: number; momentary: number[]; peak: number } {
  const k = ch.map((c) => {
    // the two K-weighting stages for 48 kHz
    const f = (x: Sig, b: number[], a: number[]) => { const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = b[0] * x[i] + b[1] * x1 + b[2] * x2 - a[0] * y1 - a[1] * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; } return y; };
    return f(f(c, [1.53512485958697, -2.69169618940638, 1.19839281085285], [-1.69065929318241, 0.73248077421585]), [1, -2, 1], [-1.99004745483398, 0.99007225036621]);
  });
  const w = 19200, h = 4800, z: number[] = [];
  for (let i = 0; i + w <= ch[0].length; i += h) z.push(k.reduce((s, c) => s + rms(c, i, i + w) ** 2, 0));
  const L = (e: number) => -0.691 + 10 * Math.log10(Math.max(1e-12, e)), mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / Math.max(1, v.length);
  const g1 = z.filter((e) => L(e) > -70), rel = L(mean(g1)) - 10;
  return { integrated: L(mean(g1.filter((e) => L(e) > rel))), momentary: z.map(L), peak: Math.max(...ch.map(peak)) };
}

/** A-weighted, as the ear at moderate levels (one-pole stages; the constant gain does not matter here). */
export function aWeighted(x: Sig): Sig {
  let y = x;
  for (const f of [20.6, 20.6, 107.7, 737.9]) { const a = Math.exp((-2 * Math.PI * f) / RATE), z = new Float32Array(y.length); let p = 0, q = 0; for (let i = 0; i < y.length; i++) { q = a * (q + y[i] - p); p = y[i]; z[i] = q; } y = z; }
  const a = 1 - Math.exp((-2 * Math.PI * 12194) / RATE), z = new Float32Array(y.length);
  let p = 0, q = 0;
  for (let i = 0; i < y.length; i++) { p += a * (y[i] - p); q += a * (p - q); z[i] = q; }
  return z;
}
/**
 * Which blows can be told apart from the bed. The bed at any moment is the median A-weighted level of
 * the 2 s around it; an event is a rise to at least `over` dB above it (and at least 4 dB within
 * 60 ms), no closer than 80 ms to the last. Knows nothing of the score: it judges the sound alone.
 */
export function audible(ch: Sig[], over = 6): { perMinute: number; share: number; secondsWithEvent: number; bed: number; above: number } {
  const w = ch.map(aWeighted), hop = RATE / 100, n = Math.floor(w[0].length / hop), e: number[] = [];
  for (let i = 0; i < n; i++) { let s = 0; for (const c of w) for (let k = i * hop; k < (i + 1) * hop; k++) s += c[k] * c[k]; e.push(10 * Math.log10(Math.max(1e-12, s / hop))); }
  const bed = e.map((_, i) => { const s = e.slice(Math.max(0, i - 100), i + 100).sort((a, b) => a - b); return s[s.length >> 1]; });
  let last = -99, loud = 0;
  const at: number[] = [], up: number[] = [];
  for (let i = 6; i < n - 1; i++) {
    if (e[i] >= bed[i] + over) loud++; else continue;
    if (e[i] < e[i - 1] || e[i] < e[i + 1] || i - last < 8 || e[i] - Math.min(...e.slice(i - 6, i)) < 4) continue;
    at.push(i / 100); up.push(e[i] - bed[i]); last = i;
  }
  const sec = n / 100, mid = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1] ?? 0;
  return { perMinute: Math.round((at.length * 60) / sec), share: Math.round((100 * loud) / n), secondsWithEvent: Math.round((100 * new Set(at.map(Math.floor)).size) / sec), bed: Math.round(10 * mid(bed)) / 10, above: Math.round(10 * mid(up)) / 10 };
}
