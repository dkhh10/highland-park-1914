// From exposed light to the numbers on the screen: AgX as three.js has it, a little colour and contrast back, sRGB. The same
// for every pixel, so it is worked out once for a grid of colours and read from there (0.3 ms less than in the shader).

import * as THREE from "three/webgpu";

type V = [number, number, number];
const mul = (m: number[], v: V): V => [0, 1, 2].map((r) => m[r] * v[0] + m[r + 3] * v[1] + m[r + 6] * v[2]) as V; // by columns
const TO_2020 = [0.6274, 0.0691, 0.0164, 0.3293, 0.9195, 0.0880, 0.0433, 0.0113, 0.8956], TO_709 = [1.6605, -0.1246, -0.0182, -0.5876, 1.1329, -0.1006, -0.0728, -0.0083, 1.1187];
const IN = [0.856627153315983, 0.137318972929847, 0.11189821299995, 0.0951212405381588, 0.761241990602591, 0.0767994186031903, 0.0482516061458583, 0.101439036467562, 0.811302368396859];
const OUT = [1.1271005818144368, -0.1413297634984383, -0.14132976349843826, -0.11060664309660323, 1.157823702216272, -0.11060664309660294, -0.016493938717834573, -0.016493938717834257, 1.2519364065950405];
const LOW = -12.47393, TOP = 4.026069;
const sat = (x: number) => Math.max(0, Math.min(1, x));

/** Colour back after AgX, contrast around mid grey, both choices. */
const COLOUR = 1.16, CONTRAST = 1.2, GREY = 0.18;

export function curve(c: V): V {
  const g = mul(IN, mul(TO_2020, c)).map((v) => { const x = sat((Math.log2(Math.max(v, 1e-10)) - LOW) / (TOP - LOW)), q = x * x, h = q * q; return 15.5 * h * q - 40.14 * h * x + 31.96 * h - 6.868 * q * x + 0.4298 * q + 0.1191 * x - 0.00232; }) as V;
  const a = mul(TO_709, mul(OUT, g).map((v) => Math.max(0, v) ** 2.2) as V).map(sat), y = 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
  // mid grey stays, and so does white: a plain power would cut everything above 0.75 and with it the soft shoulder
  const t = a.map((v) => { const x = Math.max(y + (v - y) * COLOUR, 0), d = x ** CONTRAST, b = Math.max(1 - x, 0) ** CONTRAST; return d / Math.max(d + b * (GREY / (1 - GREY)) ** (CONTRAST - 1), 1e-6); }), top = Math.max(1, ...t);
  return t.map((v) => { const x = v / top; return x <= 0.0031308 ? x * 12.92 : 1.055 * x ** 0.41666 - 0.055; }) as V;
}

/** The grid: so many colours each way, evenly in log2(light + 2^FROM) from FROM to TO. */
export const GRID = 48, FROM = -10, TO = 4.5;
export const place = (x: number): number => (Math.log2(x + 2 ** FROM) - FROM) / (TO - FROM);
export function curveGrid(): Float32Array {
  const d = new Float32Array(GRID ** 3 * 4), at = (i: number) => Math.max(0, 2 ** (FROM + (i / (GRID - 1)) * (TO - FROM)) - 2 ** FROM);
  for (let b = 0, o = 0; b < GRID; b++) for (let g = 0; g < GRID; g++) for (let r = 0; r < GRID; r++, o += 4) d.set([...curve([at(r), at(g), at(b)]), 1], o);
  return d;
}
export function curveTexture(): THREE.Data3DTexture {
  const f = curveGrid(), h = new Uint16Array(f.length);
  for (let i = 0; i < f.length; i++) h[i] = THREE.DataUtils.toHalfFloat(f[i]);
  const t = new THREE.Data3DTexture(h, GRID, GRID, GRID);
  t.type = THREE.HalfFloatType; t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.name = "curve"; t.needsUpdate = true;
  return t;
}
