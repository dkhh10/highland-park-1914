// The room as sound meets it: a hall about 76 ft wide, 640 ft long and only 12 ft high, concrete
// floor and slab, brick, a wall of glass. Sizes come from the plan; absorption is textbook order of
// magnitude. Every estimate is listed in docs/showpiece/facts_audio.md. Pure functions, no Web Audio.

import plantRaw from "../../layout/plant.json";
import chassisB from "../../../sim/params/chassis_B.json";
import chassisEst from "../../../sim/params/chassis_estimates.json";
import { johnRDerived, type ParamTable } from "../../src/johnR";
import type { PlantLayout } from "../../src/layout";

const FT = 0.3048;
const J = johnRDerived(plantRaw as unknown as PlantLayout, [chassisB, chassisEst] as unknown as ParamTable[]);

/** The hall in world metres (x east, z = minus plant Y). `clear` 12 ft is an estimate (facts_hall.md). */
export const ROOM = {
  westX: J.westWallInner * FT, eastX: J.eastWallInner * FT,
  southZ: -100 * FT, northZ: -740 * FT, clear: 12 * FT,
  door: { x: (J.eastWallInner + J.eastWallThickness / 2) * FT, z: (-(J.door.Y[0] + J.door.Y[1]) / 2) * FT },
} as const;
/** The three chains of 1914: line axes, rail tops, south idler and the drive 327 ft further north (S106 p.672). */
export const LINES = {
  x: J.lineX.map((v) => v * FT), top: J.railTop.map((v) => v * FT),
  idlerZ: -J.southEndY * FT, driveZ: -(J.southEndY + 327) * FT,
} as const;

/** Octave bands (Hz) of the table below. */
export const BANDS = [125, 250, 500, 1000, 2000, 4000, 8000] as const;
// Absorption coefficients per band, textbook order of magnitude (estimate).
const CONCRETE = [0.02, 0.02, 0.03, 0.03, 0.04, 0.05, 0.06], GLASS = [0.18, 0.06, 0.04, 0.03, 0.02, 0.02, 0.02], BRICK = [0.02, 0.02, 0.03, 0.04, 0.05, 0.05, 0.06];
/** Absorption area of one clothed man, m2 (estimate). */
const MAN = [0.15, 0.25, 0.45, 0.6, 0.7, 0.7, 0.7];
/** Cars or chassis on the floor, tyres, upholstery, wood, stock in bins and racks, belts: equivalent area of the contents, m2 (estimate). */
const CONTENTS = [260, 340, 430, 520, 560, 600, 620];
/** Air absorption at 18 C and 50 % humidity, dB per metre (ISO 9613-1 order of magnitude; estimate). */
export const AIR_DB = [0.0004, 0.0011, 0.0024, 0.0047, 0.0095, 0.026, 0.085] as const;

const L = ROOM.southZ - ROOM.northZ, W = ROOM.eastX - ROOM.westX, H = ROOM.clear;
export const VOLUME = L * W * H;
export const SURFACE = 2 * (L * W + L * H + W * H);
/** Open vents (110 of 200, about 0.9 m2 of free area each, facts_hall.md) and door D: sound leaves there. */
const OPEN = 110 * 0.9 + 13;

/** Mean absorption and reverberation time per band after Eyring, with `men` men in the hall. */
export function reverberation(men: number): { alpha: number[]; t60: number[] } {
  const glass = 0.6 * L * H, brick = 2 * W * H + L * H + 0.4 * L * H, concrete = 2 * L * W;
  const alpha = BANDS.map((_, i) => (concrete * CONCRETE[i] + glass * GLASS[i] + brick * BRICK[i] + OPEN + men * MAN[i] + CONTENTS[i]) / SURFACE);
  const t60 = alpha.map((a, i) => (0.161 * VOLUME) / (-SURFACE * Math.log(1 - a) + 4 * (AIR_DB[i] / 4.343) * VOLUME));
  return { alpha, t60 };
}

/** Gain (amplitude) with which a filter `h` passes noise of the octave around f. */
export function bandGain(h: Float32Array, rate: number, f: number): number {
  const w = (2 * Math.PI * f) / rate, al = Math.sin(w) * 0.35, a0 = 1 + al, k = al / a0, a1 = (-2 * Math.cos(w)) / a0, a2 = (1 - al) / a0;
  const energy = (x: (i: number) => number, n: number) => {
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0, e = 0;
    for (let i = 0; i < n; i++) { const v = x(i), y = k * (v - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; e += y * y; }
    return e;
  };
  return Math.sqrt(energy((i) => h[i], h.length) / energy((i) => (i ? 0 : 1), 8192));
}

/** Nearest distance at which a source is still treated as a point (m). */
export const NEAR = 0.8;
/**
 * What stands in the way: chassis, men, stock and trucks between source and ear take energy out of
 * every path, in a low hall far more than the air does. 0.2 dB per metre beyond the first 4 (estimate).
 */
const FITTINGS_DB = 0.2;
const fittings = (r: number): number => 10 ** ((-FITTINGS_DB * Math.max(0, r - 4)) / 10);
/** Energy of the direct sound relative to 1 m. */
export const direct = (r: number): number => fittings(r) / Math.max(NEAR, r) ** 2;

const RHO = 1 - reverberation(400).alpha[3];
/** b of the flat-room law for the mean absorption here, read between its tabled values (0.1: 2.84, 0.2: 2.21). */
const FLAT_B = 2.84 - (Math.max(0, 1 - RHO - 0.1) / 0.1) * 0.63;
/**
 * Energy of everything the floor, slab and walls throw back, relative to the direct sound at 1 m.
 * Kuttruff's law for a flat room with diffusely reflecting floor and ceiling: a plateau of a few
 * metres, then about 3 dB per doubling, far away 9 dB. Quoted from memory, not checked in the book.
 */
export function scattered(r: number): number {
  const q = (r * r) / (H * H);
  return fittings(r) * ((4 * RHO) / (H * H)) * ((1 + q) ** -1.5 + ((FLAT_B * RHO) / (1 - RHO)) * (FLAT_B * FLAT_B + q) ** -1.5);
}
export const db = (energy: number): number => 10 * Math.log10(Math.max(1e-12, energy));
/** Level at the listener of a source of `level` dB at 1 m, direct and room together. */
export const heard = (level: number, r: number): number => level + db(direct(r) + scattered(r));

/**
 * Corner of the one-pole low-pass that stands for air absorption and the clutter between source and
 * ear. Men, cars and columns shadow the highs after about 10 m (estimate).
 */
export const directCutoff = (r: number): number => Math.min(18000, 16000 / (1 + (r / 14) ** 1.3));

/** Delay and gain of a mirror image across floor, slab or the nearer long wall, against the direct path. */
export interface Tap { delay: number; gain: number; x: number; z: number }
export function firstReflections(sx: number, sy: number, sz: number, lx: number, ly: number, lz: number): [Tap, Tap] {
  const flat = Math.hypot(sx - lx, sz - lz), r = Math.max(NEAR, Math.hypot(flat, sy - ly));
  const up = Math.hypot(flat, 2 * H - sy - ly);
  const wall = ROOM.eastX - lx < lx - ROOM.westX ? ROOM.eastX : ROOM.westX, mx = 2 * wall - sx;
  const side = Math.hypot(mx - lx, sz - lz, sy - ly);
  const keep = 0.8; // part of the energy that leaves as a mirror image, the rest is scattered (estimate)
  return [
    { delay: Math.max(0, up - r) / 343, gain: (keep * r) / up, x: sx, z: sz },
    { delay: Math.max(0, side - r) / 343, gain: (keep * r) / side, x: mx, z: sz },
  ];
}

/**
 * Impulse response of the hall's scattered sound, stereo. It passes noise around 1 kHz with gain 1 per
 * channel; bands that ring longer are louder, as in the room. Octave-wide noise
 * bands, each with its own decay; the first part falls much faster than the tail, as in every
 * flat room, where energy near the source is soon spread along the hall (share 0.7, factor 0.28; estimate). Deterministic.
 */
export function hallImpulse(rate: number, men = 400, seconds = 2.6): [Float32Array, Float32Array] {
  const n = Math.round(rate * seconds), { t60 } = reverberation(men), out: [Float32Array, Float32Array] = [new Float32Array(n), new Float32Array(n)];
  let seed = 20131;
  const noise = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) / 2147483648);
  for (const ch of out) {
    BANDS.forEach((f, b) => {
      if (f * 1.4 > rate / 2) return;
      // two-pole band-pass, one octave
      const w = (2 * Math.PI * f) / rate, al = Math.sin(w) * 0.35, a0 = 1 + al, k = al / a0, a1 = (-2 * Math.cos(w)) / a0, a2 = (1 - al) / a0;
      const late = Math.log(1000) / (t60[b] * rate), early = late / 0.28;
      let x1 = 0, x2 = 0, y1 = 0, y2 = 0, e1 = 1, e2 = 0.35;
      const d1 = Math.exp(-early), d2 = Math.exp(-late);
      for (let i = 0; i < n; i++) {
        const x = noise(), y = k * (x - x2) - a1 * y1 - a2 * y2;
        x2 = x1; x1 = x; y2 = y1; y1 = y;
        ch[i] += y * (e1 + e2);
        e1 *= d1; e2 *= d2;
      }
    });
    // the first scattered sound comes a few milliseconds after the direct sound and builds up
    const rise = Math.round(0.018 * rate), dead = Math.round(0.004 * rate), out0 = Math.round(0.25 * rate);
    for (let i = 0; i < n; i++) ch[i] *= i < dead ? 0 : Math.min(1, (i - dead) / rise) * Math.min(1, (n - i) / out0);
    const g = 1 / bandGain(ch, rate, 1000);
    for (let i = 0; i < n; i++) ch[i] *= g;
  }
  return out;
}

// ------------------------------------------------------------------ the mix's law of distance

/** Level at the ear (dB) that plays at -12 dBFS in the loudest 10 ms, and how much of the real dynamic range is kept (estimates). */
const REF = 82.5, RANGE = 0.86;
/**
 * Part of the scattered energy that comes back from floor and slab close by within some 20 ms: the
 * ear hears it as part of the source, at its place. The rest is the hall (estimate).
 */
const FUSED = 0.5;
/**
 * Attention. In the hall two ears and a turn of the head pick one man out of the din; a recording gives
 * less to go by. So the ten nearest men at work keep their level (ScoreOut.reach is how far that goes),
 * and what is further steps back, by up to FOCUS_DB at FOCUS_FAR times that distance.
 * A choice of the mix, not physics (docs/showpiece/facts_audio.md section 6).
 */
const FOCUS_FAR = 1.4, FOCUS_DB = 18;
export const focus = (r: number, reach: number): number => { const u = Math.max(0, Math.min(1, (r / reach - 1) / (FOCUS_FAR - 1))); return -FOCUS_DB * u * u * (3 - 2 * u); };
/** The hall is heard but does not fill the gaps between blows: share of its level kept (mix, as above). */
const HALL = 0.5;
/** A gain and distance law shared by everything that sounds. */
export function gains(level: number, r: number, reach: number): { dry: number; wet: number; ear: number } {
  const ear = heard(level, r) + focus(r, reach), all = scattered(r), d = direct(r) + FUSED * all, s = (1 - FUSED) * all, a = 10 ** (((ear - REF) * RANGE - 12) / 20);
  return { dry: a * Math.sqrt(d / (d + s)), wet: a * Math.sqrt(s / (d + s)) * 0.707 * HALL, ear };
}
