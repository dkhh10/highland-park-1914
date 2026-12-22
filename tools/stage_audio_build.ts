// Builds the sound sprite of the stage: cuts blows and loops out of free recordings, adds the few
// synthesised ones, levels them and writes assets/stage/audio/sprite.mp3 and sprite.json.
//
//   npx tsx tools/stage_audio_build.ts [--src .claude/downloads/audio] [--wav build/audio/sprite.wav] [--list]
//
// Nobody listened while cutting: a blow is chosen by numbers (isolated, clean decay, brightness in
// the wanted range), so --list prints what was taken from where. Sources and licences:
// docs/showpiece/credits.md. The recordings themselves are not in the repository.

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { RATE, biquad, centroid, dB, envelope, fft, loudest, onsets, peak, read, rms, writeWav, type Sig } from "./stage_audio_dsp";
import type { LoopId, ShotId } from "../world/stage/audio/sounds";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const arg = (n: string, d: string) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const SRC = resolve(REPO, arg("src", ".claude/downloads/audio")), WAV = resolve(REPO, arg("wav", "build/audio/sprite.wav"));
const OUT = resolve(REPO, "assets/stage/audio"), LIST = process.argv.includes("--list");
/** Levels in the sprite: loudest 10 ms of a blow, RMS of a loop. */
export const SHOT_DB = -14, LOOP_DB = -21;

let seed = 1914;
const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const S = (s: number) => Math.round(s * RATE);
const files = new Map<string, Sig>();
function source(name: string): Sig {
  const have = files.get(name);
  if (have) return have;
  const walk = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
  const f = walk(SRC).find((p) => p.includes(name) && /\.(wav|ogg|flac)$/i.test(p));
  if (!f && process.argv.includes("--draft")) { // to try the engine before all recordings are there; never for the real sprite
    const n = Float32Array.from({ length: 70 * RATE }, (_, i) => (rnd() - 0.5) * Math.exp(-((i % 24000) / 1500)));
    files.set(name, n);
    return n;
  }
  if (!f) throw new Error(`no source ${name} under ${SRC}`);
  const x = read(f)[0];
  files.set(name, x);
  return x;
}

// ------------------------------------------------------------------ blows

interface Cut {
  /** Part of a file name; from, to in seconds. */
  src: string; from?: number; to?: number;
  /** Brightness (kHz, energy centroid), shortest pause before the next blow, longest piece kept (s). */
  c?: [number, number]; gap?: number; len: number;
  n: number;
  /** Speed (1 = as recorded; below 1 heavier), filters in Hz. */
  rate?: number; hp?: number; lp?: number;
  /** Low body under the blow: frequency, decay (s), level against the blow (dB). */
  body?: [number, number, number];
  over?: number;
}
const BLOWS: Partial<Record<ShotId, Cut[]>> = {
  hammer: [{ src: "Metal_hits_against", n: 5, len: 0.5, gap: 0.2, hp: 90 }, { src: "Blacksmith", from: 7, n: 4, len: 0.45, gap: 0.33, c: [1.5, 2.4], hp: 120, lp: 7000 }],
  tap: [{ src: "R28-41", from: 26, to: 41, n: 8, len: 0.2, gap: 0.35, c: [1.2, 4.5], hp: 250, rate: 1.12 }],
  clink: [{ src: "Misc_metal", to: 20, n: 6, len: 0.28, gap: 0.5, c: [3.5, 5.5], hp: 700, rate: 1.1 }, { src: "R27-39", n: 4, len: 0.2, gap: 0.24, c: [3.8, 5], hp: 700 }],
  wrench: [{ src: "Misc_metal", from: 20.5, n: 8, len: 0.17, gap: 0.6, c: [2, 3.6], hp: 350 }, { src: "R16-36", from: 7, n: 4, len: 0.16, gap: 0.3, c: [1.8, 3.2], hp: 350 }],
  brace: [{ src: "R18-01", from: 7, n: 9, len: 0.13, gap: 0.24, hp: 500, over: 0.3 }],
  tighten: [{ src: "R08-55", n: 5, c: [1, 2.8], len: 0.26, gap: 0.24, hp: 180 }, { src: "R27-37", n: 4, len: 0.26, gap: 0.3, c: [1, 2.2], hp: 180 }],
  tool: [{ src: "R27-39", n: 4, len: 0.36, gap: 0.3, c: [2.5, 4.2], hp: 250, rate: 0.9 }, { src: "R27-37", n: 3, len: 0.4, gap: 0.45, c: [1.9, 3], hp: 200 }],
  light: [{ src: "R27-37", n: 6, len: 0.28, gap: 0.28, c: [2, 3.4], hp: 300, rate: 1.15 }, { src: "R08-55", n: 2, len: 0.2, gap: 0.2, c: [2.5, 4], hp: 300, rate: 1.1 }],
  medium: [{ src: "Metal_hits_against", n: 5, len: 0.45, gap: 0.2, hp: 60, rate: 0.82, body: [104, 0.08, -8] }, { src: "R15-07", n: 3, len: 0.35, gap: 0.45, c: [0.8, 1.7], hp: 60, body: [96, 0.08, -8] }],
  heavy: [{ src: "Heavy_metal_objets", n: 3, len: 0.9, gap: 0.5, hp: 35, rate: 0.85, over: 0.2, body: [62, 0.14, -6] }, { src: "Metal_hits_against", n: 3, len: 0.7, gap: 1.5, hp: 35, rate: 0.62, body: [68, 0.13, -6] }],
  wheel: [{ src: "R15-08", n: 4, len: 0.3, gap: 0.4, c: [0.1, 0.9], hp: 45, lp: 1800, over: 0.2, body: [96, 0.08, -3] }],
  sheet: [{ src: "R15-07", n: 6, len: 0.5, gap: 0.45, c: [0.3, 1.0], hp: 70 }],
  bin: [{ src: "R15-08", from: 14, n: 2, len: 0.7, gap: 0.12, c: [1.5, 5], hp: 150, over: 0.3 }, { src: "R27-39", n: 4, len: 0.6, gap: 0.1, c: [3, 5], hp: 200, rate: 0.8 }],
  squeak: [{ src: "R16-29", n: 6, c: [2, 4.5], len: 0.45, gap: 0.2, hp: 400, lp: 5000, over: 0.15 }],
  hoist: [{ src: "R26-19", n: 8, len: 0.5, gap: 0.08, c: [1.5, 7], hp: 300, rate: 0.85, over: 0.3 }],
  step: [{ src: "R10-50", n: 8, len: 0.24, gap: 0.3, hp: 70, lp: 6500, over: 0.2 }, { src: "R30-17", n: 6, len: 0.26, gap: 0.4, hp: 70, lp: 6500, over: 0.2 }],
  link: [{ src: "Hitting_chain", n: 5, len: 0.4, gap: 0.3, hp: 60, rate: 0.7, over: 0.3, body: [130, 0.06, -9] }],
  linkdrop: [{ src: "Hitting_chain", n: 5, len: 0.25, gap: 0.2, hp: 200, rate: 0.9, over: 0.3, c: [1.2, 6] }],
  knock: [{ src: "R20-26", n: 5, len: 0.3, gap: 0.1, hp: 60, lp: 5000, over: 0.22, body: [90, 0.06, -6] }, { src: "R29-11", n: 4, len: 0.3, gap: 0.1, hp: 60, lp: 5000, over: 0.22 }],
};

/** Resampled by `rate` (linear between samples after a guard filter). */
function speed(x: Sig, rate: number): Sig {
  if (rate === 1) return x;
  const g = rate > 1 ? biquad(x, "lp", 20000 / rate) : x, y = new Float32Array(Math.floor((x.length - 1) / rate));
  for (let i = 0; i < y.length; i++) { const p = i * rate, k = Math.floor(p), f = p - k; y[i] = g[k] * (1 - f) + g[k + 1] * f; }
  return y;
}
function level(x: Sig, target: number, ms: number): Sig {
  let g = 10 ** ((target - dB(ms ? loudest(x, ms) : rms(x))) / 20);
  g = Math.min(g, 0.89 / peak(x));
  return x.map((v) => v * g);
}
/** Quick fade in, long fade out: no clicks at the ends. */
function ends(x: Sig, inS: number, outS: number): Sig {
  const a = S(inS), b = S(outS), y = x.slice();
  for (let i = 0; i < Math.min(a, y.length); i++) y[i] *= i / a;
  for (let i = 0; i < Math.min(b, y.length); i++) y[y.length - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / b);
  return y;
}
const body = (n: number, f: number, decay: number): Sig => {
  const y = new Float32Array(n);
  let p = 0;
  for (let i = 0; i < n; i++) { const t = i / RATE; p += (2 * Math.PI * f * (1 + 0.5 * Math.exp(-t / 0.012))) / RATE; y[i] = Math.sin(p) * Math.exp(-t / decay) * Math.min(1, t / 0.002); }
  return y;
};

function cut(id: ShotId, c: Cut): Sig[] {
  const x = source(c.src), on = onsets(x, { gap: 0.07, over: c.over ?? 0.35 }), found: { s: Sig; score: number; t: number; info: string }[] = [];
  on.forEach((o, i) => {
    if (o.t < (c.from ?? 0) || o.t > (c.to ?? 1e9)) return;
    const next = on[i + 1]?.t ?? x.length / RATE, gap = next - o.t;
    if (gap < (c.gap ?? 0.1)) return;
    // the true attack: first sample above a tenth of the blow's peak
    const a = Math.max(0, S(o.t) - 700), win = x.subarray(a, Math.min(x.length, S(o.t) + 2400)), p = peak(win);
    let k = 0;
    while (k < win.length && Math.abs(win[k]) < p * 0.1) k++;
    const s = Math.max(0, a + k - S(0.003)), n = Math.min(S(Math.min(c.len * (c.rate ?? 1), gap - 0.012)), x.length - s);
    if (n < S(0.05)) return;
    let y: Sig = x.slice(s, s + n);
    const kHz = centroid(y) / 1000;
    if (c.c && (kHz < c.c[0] || kHz > c.c[1])) return;
    const before = dB(rms(x, Math.max(0, s - 2400), Math.max(1, s - 100))), top = dB(loudest(y, 10)), end = envelope(y, 10).slice(-3).reduce((q, v) => q + v, 0) / 3;
    y = speed(y, c.rate ?? 1);
    if (c.hp) y = biquad(biquad(y, "hp", c.hp), "hp", c.hp);
    if (c.lp) y = biquad(y, "lp", c.lp);
    y = level(y, SHOT_DB, 10);
    if (c.body) {
      const b = level(body(Math.max(y.length, S(c.body[1] * 4)), c.body[0] * (0.92 + 0.16 * rnd()), c.body[1]), SHOT_DB + c.body[2], 10);
      b.forEach((v, j) => { b[j] = v + (y[j] ?? 0); });
      y = b;
    }
    found.push({ s: level(ends(y, 0.0012, Math.min(0.6 * (y.length / RATE), 0.14)), SHOT_DB, 10), score: top - before + 0.6 * (top - end) + 6 * o.s, t: o.t, info: `${kHz.toFixed(1)}k` });
  });
  found.sort((a, b) => b.score - a.score);
  const pick = found.slice(0, c.n);
  if (LIST) console.log(`  ${id.padEnd(9)} ${c.src.padEnd(22)} ${pick.length}/${c.n} of ${found.length}: ${pick.map((p) => `${p.t.toFixed(2)}s ${p.info}`).join(", ")}`);
  if (pick.length < Math.min(2, c.n)) console.warn(`  ! ${id} ${c.src}: only ${pick.length} usable`);
  return pick.map((p) => p.s);
}

/** A free-hanging steel bar or frame struck once: inharmonic partials, the high ones die first. */
function modal(f0: number, seconds: number, decay: number, bright: number): Sig {
  const y = new Float32Array(S(seconds)), ratios = [1, 2.757, 5.404, 8.933, 13.34, 18.64];
  for (const [i, r] of ratios.entries()) for (const split of [1, 1.013]) {
    const f = f0 * r * split * (0.985 + 0.03 * rnd());
    if (f > 9000) continue;
    const a = (bright ** i * (0.6 + 0.8 * rnd())) / 2, d = decay / (1 + 0.55 * i), ph = rnd() * 6.28;
    for (let k = 0; k < y.length; k++) { const t = k / RATE; y[k] += a * Math.sin(2 * Math.PI * f * t + ph) * Math.exp(-t / d) * Math.min(1, t / 0.0006); }
  }
  return y;
}
/**
 * The top the old recordings lack: they end near 9 kHz. Every small impact found in the recording (rises
 * of its 2.5 to 9 kHz band) strikes a set of free modes between 5.5 and 14.5 kHz, so ring and click follow
 * the blow itself, also when a tool clatters three times. The modes belong to the piece of metal: fixed per
 * recording, inharmonic. Levels and decays are estimates.
 */
const RING: Partial<Record<ShotId, { decay: number; db: number }>> = {
  hammer: { decay: 0.075, db: -15 }, tap: { decay: 0.045, db: -13 }, clink: { decay: 0.06, db: -11 }, wrench: { decay: 0.022, db: -12 }, brace: { decay: 0.009, db: -11 }, tighten: { decay: 0.02, db: -14 },
  tool: { decay: 0.04, db: -13 }, light: { decay: 0.04, db: -13 }, medium: { decay: 0.05, db: -17 }, heavy: { decay: 0.07, db: -19 }, bin: { decay: 0.03, db: -13 }, hoist: { decay: 0.025, db: -12 },
  link: { decay: 0.05, db: -16 }, linkdrop: { decay: 0.04, db: -13 }, sheet: { decay: 0.012, db: -18 },
};
function ring(x: Sig, o: { decay: number; db: number }): Sig {
  const band = biquad(biquad(x, "hp", 2500), "lp", 9000), step = S(0.0005), e: number[] = [];
  for (let i = 0; i + step <= band.length; i += step) e.push(rms(band, i, i + step));
  const top = Math.max(...e), force = new Float32Array(x.length);
  let last = -9;
  for (let i = 0; i < e.length; i++) {
    const before = Math.max(0, ...e.slice(Math.max(0, i - 6), i));
    if (e[i] < 0.22 * top || e[i] < 1.5 * before || i - last < 8) continue;
    // up to the peak of this rise, struck where it begins
    const a = Math.max(...e.slice(i, i + 5)) / top;
    for (let k = 0; k < 5; k++) force[Math.min(x.length - 1, i * step + k)] += a * Math.sin((Math.PI * (k + 0.5)) / 5);
    last = i;
  }
  const y = new Float32Array(x.length);
  for (let m = 0; m < 7; m++) {
    const f = 5500 * (14500 / 5500) ** ((m + rnd()) / 7), d = o.decay * (0.6 + 0.8 * rnd()) * Math.sqrt(6000 / f), a = (0.5 + rnd()) * (6000 / f) ** 0.8, w = (2 * Math.PI * f) / RATE, q = Math.exp(-1 / (d * RATE));
    let y1 = 0, y2 = 0;
    for (let i = 0; i < y.length; i++) { const v = force[i] * Math.sin(w) + 2 * q * Math.cos(w) * y1 - q * q * y2; y2 = y1; y1 = v; y[i] += a * v; }
  }
  const g = 10 ** ((dB(loudest(x, 5)) + o.db - dB(loudest(y, 5))) / 20);
  return x.map((v, i) => v + g * y[i]);
}
/**
 * Talk without words. Pieces of 170 ms keep their colour but lose their phase, so voiced sounds, pauses and
 * consonants run into each other: men, but nothing said.
 */
function smear(x: Sig): Sig {
  const N = 8192, h = N / 4, y = new Float32Array(x.length), win = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
  for (let s = 0; s < x.length; s += h) {
    const re = new Float64Array(N), im = new Float64Array(N);
    for (let i = 0; i < N; i++) re[i] = x[(s + i) % x.length] * win[i]; // round the seam: loops stay loops
    fft(re, im);
    for (let k = 1; k < N / 2; k++) { const a = Math.hypot(re[k], im[k]), p = 2 * Math.PI * rnd(); re[k] = a * Math.cos(p); im[k] = a * Math.sin(p); re[N - k] = re[k]; im[N - k] = -im[k]; }
    re[0] = im[0] = re[N / 2] = im[N / 2] = 0;
    // inverse by the forward transform of the conjugate
    for (let k = 0; k < N; k++) im[k] = -im[k];
    fft(re, im);
    for (let i = 0; i < N; i++) y[(s + i) % x.length] += (re[i] / N) * win[i] * 0.67;
  }
  return y;
}
const mix = (...p: [Sig, number][]): Sig => { const y = new Float32Array(Math.max(...p.map(([s]) => s.length))); for (const [s, g] of p) { const k = 10 ** (g / 20); s.forEach((v, i) => { y[i] += v * k; }); } return y; };

const shots = {} as Record<ShotId, Sig[]>;
for (const [id, list] of Object.entries(BLOWS) as [ShotId, Cut[]][]) shots[id] = list.flatMap((c) => {
  try { return cut(id, c); } catch (e) { if (!LIST) throw e; console.warn(`  ! ${(e as Error).message}`); return []; }
});
if (LIST) process.exit(0); // only shows the choice, writes nothing
for (const [id, o] of Object.entries(RING) as [ShotId, { decay: number; db: number }][]) shots[id] = shots[id].map((x) => level(ring(x, o), SHOT_DB, 10));
const L = (x: Sig, d = SHOT_DB) => level(x, d, 10);
// an axle set down: a forged bar rings short, its housing thuds; a frame: long channel steel, lower and longer
shots.axle = [0, 1, 2, 3].map((i) => L(ends(mix([L(shots.heavy[i % shots.heavy.length]), 0], [L(modal(205 + 34 * i, 0.9, 0.22, 0.72)), -7]), 0.001, 0.3)));
shots.frame = [0, 1, 2, 3].map((i) => L(ends(mix([L(shots.medium[i]), 0], [L(modal(118 + 13 * i, 1.4, 0.42, 0.8)), -4], [L(body(S(0.5), 70, 0.1)), -4]), 0.001, 0.5)));
// the bracket press of the side lines: ram, blow, release
shots.press = [0, 1, 2].map((i) => L(ends(mix([L(body(S(0.7), 47 + 3 * i, 0.16)), 0], [L(shots.medium[5 + (i % 3)]), -7], [L(speed(shots.heavy[i], 0.8)), -6]), 0.002, 0.3)));
// the chain takes up its slack: several links in a row, the last one with all the weight
shots.slack = [0, 1, 2].map((v) => {
  const y = new Float32Array(S(1.3));
  const put = (s: Sig, t: number, g: number) => s.forEach((q, i) => { const k = S(t) + i; if (k < y.length) y[k] += q * 10 ** (g / 20); });
  let t = 0;
  for (let k = 0; k < 6; k++) { put(shots.link[(k + v) % shots.link.length], t, -13 + 1.6 * k); t += 0.085 - 0.007 * k + 0.012 * rnd(); }
  put(shots.heavy[v], t, 0); put(shots.link[v], t, -2);
  return L(ends(y, 0.001, 0.4));
});

// ------------------------------------------------------------------ loops

/** Seamless: the last `xf` seconds are blended into the first. */
function loop(x: Sig, from: number, len: number, xf = 0.5): Sig {
  const n = S(len), f = S(xf), a = S(from), y = x.slice(a + f, a + f + n);
  if (y.length < n) throw new Error(`loop ${from}+${len} runs out of ${(x.length / RATE).toFixed(1)} s`);
  for (let i = 0; i < f; i++) { const t = (Math.PI / 2) * (i / f); y[n - f + i] = y[n - f + i] * Math.cos(t) + x[a + i] * Math.sin(t); }
  return y;
}
/** Evens out slow swells so that a loop does not breathe in its own period. Works round the seam. */
function even(x: Sig, ms = 400, amount = 0.8): Sig {
  const n = Math.max(3, Math.round(x.length / S(ms / 1000))), h = x.length / n, y = x.slice();
  const e = Array.from({ length: n }, (_, k) => dB(rms(x, Math.floor(k * h), Math.floor((k + 1) * h)))), m = e.reduce((a, b) => a + b, 0) / n;
  for (let i = 0; i < y.length; i++) { const p = i / h - 0.5 + n, k = Math.floor(p), v = e[k % n] + (e[(k + 1) % n] - e[k % n]) * (p - k); y[i] *= 10 ** ((amount * (m - v)) / 20); }
  return y;
}
/** Filters a loop as if it had been running for ever: no transient at its seam. */
const filt = (x: Sig, hp: number, lp: number, bright = 0): Sig => {
  const two = new Float32Array(x.length * 2);
  two.set(x); two.set(x, x.length);
  const y = biquad(biquad(two, "hp", hp), "lp", lp);
  return (bright ? biquad(y, "peak", 1700, 0.6, bright) : y).slice(x.length);
};
/** How much the bands that carry speech (0.5 to 4 kHz) go up and down at the rate of syllables, 3 to 10 Hz: modulation depth, clear speech is near 1. */
function speechModulation(x: Sig): number {
  let sum = 0;
  for (const f of [500, 1000, 2000, 4000]) {
    const b = biquad(biquad(x, "hp", f * 0.71), "lp", f * 1.41), e: number[] = [], h = S(0.01);
    for (let i = 0; i + h <= b.length; i += h) e.push(rms(b, i, i + h) ** 2);
    const m = e.reduce((p, c) => p + c, 0) / e.length;
    let power = 0;
    for (let k = Math.ceil(3 * e.length * 0.01); k <= 10 * e.length * 0.01; k++) { let c = 0, s = 0; e.forEach((v, i) => { const w = (2 * Math.PI * k * i) / e.length; c += v * Math.cos(w); s += v * Math.sin(w); }); power += 2 * (c * c + s * s) / (e.length * m) ** 2; }
    sum += Math.sqrt(2 * power) / 4;
  }
  return sum;
}
/** Murmur: three stretches of different recordings on top of each other, one of them backwards. */
function murmur(a: [string, number], b: [string, number], c: [string, number], len: number): Sig {
  const part = ([src, from]: [string, number], back = false) => { const y = even(loop(source(src), from, len, 0.8), 500, 0.6); return level(smear(back ? y.reverse() : y), LOOP_DB, 0); };
  const plain = ([src, from]: [string, number]) => level(loop(source(src), from, len, 0.8), LOOP_DB, 0);
  if (process.argv.includes("--speech")) console.log(`  speech modulation 3 to 10 Hz: ${speechModulation(plain(a)).toFixed(2)} ${speechModulation(plain(b)).toFixed(2)} ${speechModulation(plain(c)).toFixed(2)} -> ${speechModulation(mix([part(a), 0], [part(b, true), -1], [part(c), -2])).toFixed(2)}`);
  return filt(mix([part(a), 0], [part(b, true), -1], [part(c), -2]), 140, 2300);
}
const idle = (src: string, from: number, len: number) => even(filt(loop(source(src), from, len, 0.4), 32, 6500), 600, 0.7);

const noise = (n: number): Sig => Float32Array.from({ length: n }, () => rnd() * 2 - 1);
/** Electric motor and reduction gear of a chain drive, three of them a little apart; repeats exactly after `n` s. */
function hum(n: number): Sig {
  const y = new Float32Array(S(n)), q = (f: number) => Math.round(f * n) / n; // whole cycles in the loop
  for (const d of [1, 1.021, 0.983]) for (const [f, a] of [[15.2, 0.3], [30.4, 0.55], [60.8, 0.8], [121.6, 0.5], [243, 0.35], [318, 0.42], [636, 0.17], [954, 0.07]] as const) {
    const w = 2 * Math.PI * q(f * d), wm = 2 * Math.PI * q(1.9 * d), ph = rnd() * 6.28;
    for (let i = 0; i < y.length; i++) { const t = i / RATE; y[i] += a * Math.sin(w * t + ph) * (1 + 0.25 * Math.sin(wm * t + ph)); }
  }
  const air = filt(loop(noise(S(n + 1)), 0, n), 200, 900);
  return mix([level(y, LOOP_DB, 0), 0], [level(air, LOOP_DB, 0), -11]);
}
/** The machine shop next door through a brick wall: "steady hum", "tapping of the hammers", "dull thud of the presses" (S001 p.416). */
function shop(n: number): Sig {
  const y = level(loop(biquad(biquad(biquad(noise(S(n + 1)), "lp", 220), "hp", 35), "lp", 260), 0, n), LOOP_DB, 0), at = (t: number, s: Sig, g: number) => s.forEach((v, i) => { y[(S(t) + i) % y.length] += v * 10 ** (g / 20); });
  for (const f of [46, 58.5, 91, 117]) { const w = 2 * Math.PI * (Math.round(f * n) / n), ph = rnd() * 6; for (let i = 0; i < y.length; i++) y[i] += 0.02 * Math.sin((w * i) / RATE + ph); }
  for (let t = 0.3; t < n; t += 1.15 + 1.5 * rnd()) at(t, body(S(0.6), 38 + 14 * rnd(), 0.12), -17 - 5 * rnd());
  for (let t = 0.1; t < n; t += 0.16 + 0.5 * rnd()) at(t, biquad(shots.hammer[Math.floor(rnd() * shots.hammer.length)], "lp", 420), -20 - 9 * rnd());
  return y;
}
/** Water poured from a can into a filling radiator: bubbles of many sizes, no two alike. */
function water(n: number): Sig {
  const y = new Float32Array(S(n));
  for (let k = 0; k < n * 240; k++) {
    const f = 380 + 2600 * rnd() ** 2, d = 0.004 + 9 / f, a = (0.2 + rnd()) * (500 / f) ** 0.4, s = Math.floor(rnd() * y.length);
    for (let i = 0; i < S(d * 5); i++) { const t = i / RATE; y[(s + i) % y.length] += a * Math.sin(2 * Math.PI * f * (1 + 2.2 * t) * t) * Math.exp(-t / d) * Math.min(1, t / 0.0008); }
  }
  return mix([level(y, LOOP_DB, 0), 0], [level(filt(loop(noise(S(n + 1)), 0, n), 900, 6000), LOOP_DB, 0), -14]);
}
const IDLE = "Model_T_Ford_Car_steady";
const loops: Record<LoopId, Sig> = {
  idleA: idle(IDLE, 1.2, 9.3), idleB: idle(IDLE, 17.5, 8.1), idleC: idle("R04-24", 19, 7.6),
  drive: even(filt(loop(source("Model_T_Ford_drives"), 3.9, 3.9, 0.5), 32, 7500), 300, 0.7),
  truckA: even(filt(loop(source("R29-11"), 12, 7.1, 0.8), 110, 6500, 5), 400, 0.8),
  truckB: even(filt(loop(source("R20-26"), 0.35, 6.3, 0.7), 110, 6500, 5), 400, 0.8),
  truckC: even(filt(loop(source("R29-10"), 12, 7.7, 0.8), 110, 6500, 5), 400, 0.8),
  murmurA: murmur(["G29-46", 6], ["G29-47", 5], ["Group_of_men_murmur", 8], 9.7),
  murmurB: murmur(["Group_of_men_murmur", 28], ["R05-07", 22], ["R08-01", 12], 8.9),
  murmurC: murmur(["R08-01", 40], ["R05-07", 50], ["G29-46", 28], 8.3),
  street: even(filt(loop(source("R26-15"), 20, 14.5, 1.2), 60, 3500), 700, 0.6),
  water: water(3.1), hum: hum(5), shop: shop(11.3),
};
// The start: two turns of the crank, the motor catches, then runs at the level of its own loop (idleC, same recording).
const START_FROM = 13.6, START_LEN = 8.6, CATCH = 2.12;
const run = biquad(biquad(source("R04-24"), "hp", 32), "lp", 6500), start = run.slice(S(START_FROM), S(START_FROM + START_LEN));
const raw = dB(rms(run, S(20), S(27))), crank = start.map((v) => v * 10 ** ((LOOP_DB - raw) / 20));
const most = peak(crank);

// ------------------------------------------------------------------ sprite

interface Entry { at: number; len: number; db: number }
const sprite: Sig[] = [], man = { rate: RATE, marker: 0.1, shotsEnd: 0, shots: {} as Record<string, Entry[]>, loops: {} as Record<string, Entry>, start: null as unknown as Entry & { catch: number } };
let pos = 0;
const add = (x: Sig) => { const at = pos / RATE; sprite.push(x); pos += x.length; return at; };
const gapS = (s: number) => add(new Float32Array(S(s)));
// a click at a known place: decoders shift mp3 by a different amount, the loader measures it
const mark = new Float32Array(S(0.2));
for (let i = 0; i < 24; i++) mark[S(man.marker) + i] = 0.85 * (i % 8 < 4 ? 1 : -1);
add(mark);
for (const [id, list] of Object.entries(shots)) man.shots[id] = list.map((x) => { const e = { at: add(x), len: x.length / RATE, db: +dB(loudest(x, 10)).toFixed(2) }; gapS(0.03); return e; });
gapS(0.1);
man.shotsEnd = pos / RATE;
{ const x = ends(most > 0.95 ? crank.map((v) => Math.tanh(v)) : crank, 0.01, 0.8); man.start = { at: add(x), len: x.length / RATE, db: LOOP_DB, catch: CATCH }; gapS(0.06); }
for (const [id, x0] of Object.entries(loops)) {
  let x = level(x0, LOOP_DB, 0);
  const p = 0.9 / Math.max(0.9, peak(x));
  x = x.map((v) => v * p);
  // the loop's own end before it and its own beginning after it, so the encoder sees no edge
  const w = S(0.07);
  add(x.slice(x.length - w));
  man.loops[id] = { at: add(x), len: x.length / RATE, db: +dB(rms(x)).toFixed(2) };
  add(x.slice(0, w)); gapS(0.03);
}
const all = new Float32Array(pos);
let o = 0;
for (const x of sprite) { all.set(x, o); o += x.length; }
mkdirSync(dirname(WAV), { recursive: true }); mkdirSync(OUT, { recursive: true });
writeWav(WAV, [all]);
execFileSync("ffmpeg", ["-y", "-v", "error", "-i", WAV, "-c:a", "libmp3lame", "-b:a", "96k", "-ac", "1", "-map_metadata", "-1", join(OUT, "sprite.mp3")]);
const round = (e: Entry): Entry => ({ at: +e.at.toFixed(5), len: +e.len.toFixed(5), db: e.db });
writeFileSync(join(OUT, "sprite.json"), JSON.stringify({ ...man, shots: Object.fromEntries(Object.entries(man.shots).map(([k, v]) => [k, v.map(round)])), loops: Object.fromEntries(Object.entries(man.loops).map(([k, v]) => [k, round(v)])), start: { ...round(man.start), catch: CATCH } }) + "\n");
console.log(`${Object.values(shots).flat().length} blows, ${Object.keys(loops).length} loops, ${(pos / RATE).toFixed(1)} s, peak ${dB(peak(all)).toFixed(1)} dBFS, ${(statSync(join(OUT, "sprite.mp3")).size / 1e6).toFixed(2)} MB`);
if (!existsSync(join(OUT, "sprite.json"))) process.exit(1);
