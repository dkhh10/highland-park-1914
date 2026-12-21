// Light pass 6: plate-relative tone of named zones (roof glazing, far window band, far floor,
// mid-field men, near field) on the matched photographs and on runtime 1914-mode renders.
//
//   npx tsx world/materials/tone_regions.ts --dir renders/dev/env/pass6 [--json build/x.json] [R001 ...]
//
// Rectangles: world/materials/tone_regions.json. Same measure as the scorer's tone statistics
// (scorer/ui/tone_stats.ts: Rec. 709 luma of the 8-bit value, median over a rectangle; re-stated
// here because world/ may not import scorer/, leakage rule). Per zone: median (and for roof and
// window the 90th percentile, i.e. the glazing panes rather than the bars) divided by the image's
// own near-field median. brightFrac: share of the whole frame brighter than 2.5 x the near-field
// median (how much of the picture is "light source").
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import sharp from "sharp";
import { NEAR_FIELD } from "../src/photo1914.constants";

const REPO = resolve(import.meta.dirname, "..", "..");
type L = { w: number; h: number; v: Float32Array };

async function lumaOf(file: string, crop?: number[] | null): Promise<L> {
  let img = sharp(file).removeAlpha();
  if (crop) img = img.extract({ left: crop[0], top: crop[1], width: crop[2], height: crop[3] });
  const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
  const n = info.width * info.height, ch = info.channels, v = new Float32Array(n);
  for (let i = 0; i < n; i++) v[i] = ch >= 3 ? (0.2126 * data[i * ch] + 0.7152 * data[i * ch + 1] + 0.0722 * data[i * ch + 2]) / 255 : data[i * ch] / 255;
  return { w: info.width, h: info.height, v };
}

function regionMedian(img: L, x0: number, x1: number, y0: number, y1: number): number {
  return regionPct(img, [x0, x1, y0, y1], 0.5);
}

function regionPct(img: L, r: number[], p: number): number {
  const [x0, x1, y0, y1] = r;
  const out: number[] = [];
  for (let y = Math.floor(y0 * img.h); y < Math.floor(y1 * img.h); y++)
    for (let x = Math.floor(x0 * img.w); x < Math.floor(x1 * img.w); x++) out.push(img.v[y * img.w + x]);
  out.sort((a, b) => a - b);
  return out[Math.min(out.length - 1, Math.floor(p * out.length))];
}

export async function zoneStats(file: string, regions: Record<string, number[]>, crop?: number[] | null) {
  const img = await lumaOf(file, crop);
  const nf = regionMedian(img, NEAR_FIELD.x[0], NEAR_FIELD.x[1], NEAR_FIELD.y[0], NEAR_FIELD.y[1]);
  const rel = (v: number) => +(v / nf).toFixed(2);
  const o: Record<string, number> = { nearAbs: +nf.toFixed(3) };
  for (const [k, r] of Object.entries(regions)) {
    o[k] = rel(regionMedian(img, r[0], r[1], r[2], r[3]));
    if (k === "roof" || k === "farWindow") o[k + "P90"] = rel(regionPct(img, r, 0.9));
  }
  let n = 0;
  for (const v of img.v) if (v > 2.5 * nf) n++;
  o.brightFrac = +(n / img.v.length).toFixed(3);
  return o;
}

const args = process.argv.slice(2);
const opt = (k: string, d: string | null) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const dir = resolve(REPO, opt("--dir", "renders/dev/env/pass6")!);
const jsonOut = opt("--json", null);
const def = JSON.parse(readFileSync(resolve(REPO, "world/materials/tone_regions.json"), "utf8")).regions as Record<string, Record<string, number[]>>;
let ids = args.filter((a, i) => /^R\d+$/.test(a) && !String(args[i - 1]).startsWith("--"));
if (!ids.length) ids = Object.keys(def);
const cols = ["nearAbs", "roof", "roofP90", "farWindow", "farWindowP90", "farFloor", "menMid", "brightFrac"];
console.log(["cam", "src", ...cols].map((c) => c.padStart(9)).join(""));
const rows: Record<string, unknown> = {};
for (const id of ids) {
  const cam = JSON.parse(readFileSync(resolve(REPO, "world/cameras", `${id}.json`), "utf8"));
  const plate = await zoneStats(resolve(REPO, cam.photoFile), def[id], cam.photoCrop);
  const rf = resolve(dir, `${id}_${cam.state}_t1800_photo1914.png`);
  const render = existsSync(rf) ? await zoneStats(rf, def[id]) : null;
  rows[id] = { plate, render };
  for (const [s, o] of [["plate", plate], ["render", render]] as const)
    if (o) console.log([id, s, ...cols.map((c) => String(o[c]))].map((c) => c.padStart(9)).join(""));
}
if (jsonOut) writeFileSync(resolve(REPO, jsonOut), JSON.stringify({ dir, rows }, null, 2) + "\n");
