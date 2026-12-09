// Tone statistics of 1914-mode images, the measure the lighting agent used for the matched
// cameras: median printed value (Rec. 709 luma of the 8-bit display value, 0..1) of the whole
// frame, of its top, middle and bottom thirds, and of the near-field region the exposure is
// keyed on (NEAR_FIELD, world/src/photo1914.constants.ts). The period photograph is cropped with
// the camera file's photoCrop first.
//
//   npx tsx scorer/ui/tone_stats.ts [--json out.json] R001 R003 ...      (default: all five)
//
// Per camera it reads, when present: the photograph, the Blender path-traced render
// (renders/dev/light/<id>_photo1914.png), the Blender baked preview (<id>_baked_photo1914.png)
// and the runtime render (renders/dev/ui/<id>_<state>_t1800_photo1914.png; --runtime-dir to
// change). Missing files are reported as null.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import sharp from "sharp";
import { NEAR_FIELD } from "../../world/src/photo1914.constants";
import { REPO } from "./harness";

export interface ToneStats {
  frame: number;
  top: number;
  middle: number;
  bottom: number;
  nearField: number;
  width: number;
  height: number;
}

/** Luma image (0..1) of a file, optionally cropped [x, y, w, h]. */
export async function lumaOf(file: string, crop?: number[] | null): Promise<{ w: number; h: number; v: Float32Array }> {
  let img = sharp(file).removeAlpha();
  if (crop) img = img.extract({ left: crop[0], top: crop[1], width: crop[2], height: crop[3] });
  const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
  const n = info.width * info.height;
  const v = new Float32Array(n);
  const ch = info.channels;
  for (let i = 0; i < n; i++) {
    if (ch >= 3) v[i] = (0.2126 * data[i * ch] + 0.7152 * data[i * ch + 1] + 0.0722 * data[i * ch + 2]) / 255;
    else v[i] = data[i * ch] / 255;
  }
  return { w: info.width, h: info.height, v };
}

function median(a: number[]): number {
  if (!a.length) return NaN;
  a.sort((x, y) => x - y);
  return a[Math.floor(a.length / 2)];
}

/** Median over a rectangle given as fractions of the frame (x0, x1, y0, y1; y from the top). */
export function regionMedian(L: { w: number; h: number; v: Float32Array }, x0: number, x1: number, y0: number, y1: number): number {
  const out: number[] = [];
  const X0 = Math.floor(x0 * L.w), X1 = Math.floor(x1 * L.w), Y0 = Math.floor(y0 * L.h), Y1 = Math.floor(y1 * L.h);
  for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) out.push(L.v[y * L.w + x]);
  return median(out);
}

export async function toneStats(file: string, crop?: number[] | null): Promise<ToneStats> {
  const L = await lumaOf(file, crop);
  const r = (x: number) => +x.toFixed(3);
  return {
    frame: r(regionMedian(L, 0, 1, 0, 1)),
    top: r(regionMedian(L, 0, 1, 0, 1 / 3)),
    middle: r(regionMedian(L, 0, 1, 1 / 3, 2 / 3)),
    bottom: r(regionMedian(L, 0, 1, 2 / 3, 1)),
    nearField: r(regionMedian(L, NEAR_FIELD.x[0], NEAR_FIELD.x[1], NEAR_FIELD.y[0], NEAR_FIELD.y[1])),
    width: L.w,
    height: L.h,
  };
}

const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(REPO, "scorer", "ui", "tone_stats.ts");
if (isMain) {
  const args = process.argv.slice(2);
  const opt = (k: string, d: string | null) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
  const rtDir = resolve(REPO, opt("--runtime-dir", "renders/dev/ui")!);
  const jsonOut = opt("--json", null);
  let ids = args.filter((a, i) => /^R\d+$/.test(a) && !String(args[i - 1]).startsWith("--"));
  if (!ids.length) ids = ["R001", "R003", "R004", "R006", "R108"];
  const rows: Record<string, unknown> = {};
  const maybe = async (f: string, crop?: number[] | null) => (existsSync(f) ? toneStats(f, crop) : null);
  for (const id of ids) {
    const cam = JSON.parse(readFileSync(resolve(REPO, "world", "cameras", `${id}.json`), "utf8")) as { photoFile: string; photoCrop?: number[]; state: string };
    const row = {
      photograph: await maybe(resolve(REPO, cam.photoFile), cam.photoCrop ?? null),
      blender: await maybe(resolve(REPO, "renders", "dev", "light", `${id}_photo1914.png`)),
      blenderBaked: await maybe(resolve(REPO, "renders", "dev", "light", `${id}_baked_photo1914.png`)),
      runtime: await maybe(resolve(rtDir, `${id}_${cam.state}_t1800_photo1914.png`)),
    };
    rows[id] = row;
    const fmt = (s: ToneStats | null) => (s ? `${s.frame.toFixed(3)}  ${s.top.toFixed(3)} ${s.middle.toFixed(3)} ${s.bottom.toFixed(3)}  nf ${s.nearField.toFixed(3)}` : "-");
    console.log(`${id}`);
    for (const [k, s] of Object.entries(row)) console.log(`  ${k.padEnd(13)} ${fmt(s)}`);
  }
  if (jsonOut) writeFileSync(resolve(REPO, jsonOut), JSON.stringify({ schema: "hp-tone-stats/1", measure: "median Rec.709 luma of the 8-bit display value: frame, top/middle/bottom thirds, near field", rows }, null, 2) + "\n");
}
