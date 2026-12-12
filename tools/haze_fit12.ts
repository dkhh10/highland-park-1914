// Lighting fit (light pass 12, task 3): ONE shared haze multiplier for every view, chosen by a
// joint objective fixed before the captures were measured:
//
//   zone term   log2(render/plate) of the roof and far-window zones (world/materials/tone_regions.json)
//               of all eight matched views (R001 included, no per-camera haze): 16 terms, rms.
//   walk term   depth haze of the tour views W01, W02, W10 (1914 mode) against the plates':
//               DH = C(far) / C(near), C = (p95 - p5) / (p95 + p5) of the printed luma in a rectangle;
//               tour far = the QA critic's far rectangles (renders/round-09/critic/far_field_contrast_r08_r09.txt),
//               plate far = farWindow + farFloor zones pooled; near = NEAR_FIELD on both.
//               Target = median DH of the plates with a long view down the shop (R001, R002, R004,
//               R108, R111, R112; R003 looks across the bay and R110 is tilted 30 deg down, so their
//               far zones are not the far end). Term per waypoint log2(DH_tour / DH_target): 3 terms, rms.
//   joint       J = sqrt((rms_zone^2 + rms_walk^2) / 2) (the two terms weigh equally).
//   held out    far floor, men zone and bottom third of the eight views (never in the choice).
// The scanned scale with the least J is taken (no interpolation). Also printed: the critic's
// colour-mode far contrast of the waypoints (same rectangles) for comparison with round 08 / 09.
//
//   HAZE_DIR=build/light12/haze HAZE_SCALES=0.5,1,2 [HAZE_JSON=out.json] npx tsx tools/haze_fit12.ts   (no arguments: flash_fit.ts reads argv on import)
//
// Diagnostic for the lighting owner; not a scorer input.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import sharp from "sharp";
import { NEAR_FIELD } from "../world/src/photo1914.constants";
import { measureImage, plateValues } from "./flash_fit";

const REPO = resolve(import.meta.dirname, "..");
const dir = resolve(REPO, process.env.HAZE_DIR ?? "build/light12/haze");
const scales = (process.env.HAZE_SCALES ?? "0.5,1,2").split(",").map(Number);
const CAMS = ["R001", "R002", "R003", "R004", "R108", "R110", "R111", "R112"];
const LONG = ["R001", "R002", "R004", "R108", "R111", "R112"];
const FIT = ["zone.roof", "zone.farWindow"], HOLD = ["zone.farFloor", "zone.menMid", "bottom"];
type Rect = [number, number, number, number]; // x0, x1, y0, y1 (fractions)
const NF: Rect = [NEAR_FIELD.x[0], NEAR_FIELD.x[1], NEAR_FIELD.y[0], NEAR_FIELD.y[1]];
// critic's rectangles [x, y, w, h] -> [x0, x1, y0, y1]
const xywh = (r: number[]): Rect => [r[0], r[0] + r[2], r[1], r[1] + r[3]];
const TOUR_FAR: Record<string, Rect> = { W01: xywh([0.28, 0.28, 0.12, 0.15]), W02: xywh([0.0, 0.15, 0.2, 0.2]), W10: xywh([0.0, 0.38, 0.25, 0.15]) };
const ZONES = JSON.parse(readFileSync(resolve(REPO, "world/materials/tone_regions.json"), "utf8")).regions as Record<string, Record<string, Rect>>;

async function luma(file: string, crop?: number[] | null) {
  let img = sharp(file).removeAlpha();
  if (crop) img = img.extract({ left: crop[0], top: crop[1], width: crop[2], height: crop[3] });
  const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
  const n = info.width * info.height, ch = info.channels, v = new Float32Array(n);
  for (let i = 0; i < n; i++) v[i] = (0.2126 * data[i * ch] + 0.7152 * data[i * ch + 1] + 0.0722 * data[i * ch + 2]) / 255;
  return { w: info.width, h: info.height, v };
}
type Img = Awaited<ReturnType<typeof luma>>;
function contrast(img: Img, rects: Rect[]) {
  const o: number[] = [];
  for (const r of rects) for (let y = Math.floor(r[2] * img.h); y < Math.floor(r[3] * img.h); y++) for (let x = Math.floor(r[0] * img.w); x < Math.floor(r[1] * img.w); x++) o.push(img.v[y * img.w + x]);
  o.sort((a, b) => a - b);
  const p5 = o[Math.floor(0.05 * o.length)], p95 = o[Math.floor(0.95 * o.length)];
  return { c: (p95 - p5) / Math.max(p95 + p5, 1e-6), p5, p95, mean: o.reduce((a, b) => a + b, 0) / o.length };
}
const rms = (a: number[]) => Math.sqrt(a.reduce((s, x) => s + x * x, 0) / Math.max(1, a.length));
const med = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];

// plates' depth haze
const plateDH: Record<string, number> = {};
for (const cam of LONG) {
  const cf = JSON.parse(readFileSync(resolve(REPO, "world/cameras", `${cam}.json`), "utf8"));
  const img = await luma(resolve(REPO, cf.photoFile), cf.photoCrop);
  plateDH[cam] = contrast(img, [ZONES[cam].farWindow, ZONES[cam].farFloor]).c / contrast(img, [NF]).c;
}
const target = med(Object.values(plateDH));
const lines: string[] = [];
lines.push(`plates' depth haze DH = C(far)/C(near): ${Object.entries(plateDH).map(([k, v]) => `${k} ${v.toFixed(3)}`).join(", ")}; target (median) ${target.toFixed(3)}`);
const result: Record<string, unknown>[] = [];
for (const h of scales) {
  const fitE: number[] = [], holdE: number[] = [], per: string[] = [];
  for (const cam of CAMS) {
    const f = resolve(dir, `${cam}_photo1914_h${h}.png`);
    if (!existsSync(f)) { per.push(`${cam} -`); continue; }
    const r = await measureImage(f, cam, "render"), p = await plateValues(cam);
    const e = (k: string) => Math.log2(Math.max(r[k], 1e-4) / Math.max(p[k], 1e-4));
    const ef = FIT.map(e), eh = HOLD.map(e);
    fitE.push(...ef); holdE.push(...eh);
    per.push(`${cam} roof ${ef[0].toFixed(2)} win ${ef[1].toFixed(2)} | ff ${eh[0].toFixed(2)} men ${eh[1].toFixed(2)} bot ${eh[2].toFixed(2)} | top/plate ${(r.top / p.top).toFixed(2)} frame/plate ${(r.frame / p.frame).toFixed(2)}`);
  }
  const walkE: number[] = [], wper: string[] = [];
  for (const [w, far] of Object.entries(TOUR_FAR)) {
    const fp = resolve(dir, `${w}_photo1914_h${h}.png`), fc = resolve(dir, `${w}_colour_h${h}.png`);
    if (!existsSync(fp)) { wper.push(`${w} -`); continue; }
    const im = await luma(fp);
    const dh = contrast(im, [far]).c / contrast(im, [NF]).c;
    walkE.push(Math.log2(dh / target));
    let col = "";
    if (existsSync(fc)) { const c = contrast(await luma(fc), [far]); col = ` | colour far: mean ${c.mean.toFixed(3)} p5 ${c.p5.toFixed(3)} p95 ${c.p95.toFixed(3)} contrast ${c.c.toFixed(3)}`; }
    wper.push(`${w} DH ${dh.toFixed(3)} (log2 vs plates ${Math.log2(dh / target).toFixed(2)})${col}`);
  }
  const rz = rms(fitE), rw = rms(walkE), J = Math.sqrt((rz * rz + rw * rw) / 2);
  lines.push(`hazeScale ${h}: J ${J.toFixed(3)} | zone rms ${rz.toFixed(3)} (n ${fitE.length}) | walk rms ${rw.toFixed(3)} (n ${walkE.length}) | holdout rms ${rms(holdE).toFixed(3)}`);
  for (const s of per) lines.push(`   ${s}`);
  for (const s of wper) lines.push(`   ${s}`);
  result.push({ hazeScale: h, J: +J.toFixed(4), zoneRms: +rz.toFixed(4), walkRms: +rw.toFixed(4), holdoutRms: +rms(holdE).toFixed(4) });
}
const best = [...result].filter((r) => Number.isFinite(r.J as number)).sort((a, b) => (a.J as number) - (b.J as number))[0];
lines.push(`least J: hazeScale ${best?.hazeScale}`);
console.log(lines.join("\n"));
if (process.env.HAZE_JSON) writeFileSync(resolve(REPO, process.env.HAZE_JSON), JSON.stringify({ plateDH, target, rows: result }, null, 1) + "\n");
