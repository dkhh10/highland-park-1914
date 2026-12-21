// Lighting measure (light pass 8, D037 item 2): ABSOLUTE printed values of each matched plate and
// its 1914-mode render, beside the near-field-relative zones of world/materials/tone_regions.json.
// The zone table divides by each image's own near-field median and check:photo compares the
// runtime with Blender; neither sees a frame printed several times too bright or too dark.
//
//   npx tsx tools/light_absolute.ts --dir renders/dev/light/pass8 [--json build/x.json] [R001 ...]
//
// Printed value: Rec. 709 luma of the 8-bit image (as world/materials/tone_regions.ts and
// scorer/ui/tone_stats.ts), plate inside its camera file's photoCrop. Per image: whole-frame
// median, p10, p90; near-field median (NEAR_FIELD); the zones relative to the near field.
// render/plate: ratio of whole-frame medians. A measure for the builders, not a scorer check.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import sharp from "sharp";
import { NEAR_FIELD } from "../world/src/photo1914.constants";

const REPO = resolve(import.meta.dirname, "..");
type L = { w: number; h: number; v: Float32Array };

async function lumaOf(file: string, crop?: number[] | null): Promise<L> {
  let img = sharp(file).removeAlpha();
  if (crop) img = img.extract({ left: crop[0], top: crop[1], width: crop[2], height: crop[3] });
  const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
  const n = info.width * info.height, ch = info.channels, v = new Float32Array(n);
  for (let i = 0; i < n; i++) v[i] = ch >= 3 ? (0.2126 * data[i * ch] + 0.7152 * data[i * ch + 1] + 0.0722 * data[i * ch + 2]) / 255 : data[i * ch] / 255;
  return { w: info.width, h: info.height, v };
}
function pct(img: L, r: number[], p: number): number {
  const out: number[] = [];
  for (let y = Math.floor(r[2] * img.h); y < Math.floor(r[3] * img.h); y++)
    for (let x = Math.floor(r[0] * img.w); x < Math.floor(r[1] * img.w); x++) out.push(img.v[y * img.w + x]);
  out.sort((a, b) => a - b);
  return out[Math.min(out.length - 1, Math.floor(p * out.length))];
}
export async function absoluteStats(file: string, zones: Record<string, number[]>, crop?: number[] | null) {
  const img = await lumaOf(file, crop);
  const all = [0, 1, 0, 1];
  const nf = pct(img, [NEAR_FIELD.x[0], NEAR_FIELD.x[1], NEAR_FIELD.y[0], NEAR_FIELD.y[1]], 0.5);
  const o: Record<string, number> = {
    frameMed: +pct(img, all, 0.5).toFixed(3), frameP10: +pct(img, all, 0.1).toFixed(3), frameP90: +pct(img, all, 0.9).toFixed(3), nearMed: +nf.toFixed(3),
  };
  for (const [k, r] of Object.entries(zones)) o[k] = +(pct(img, r, 0.5) / nf).toFixed(2);
  return o;
}

const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(REPO, "tools", "light_absolute.ts");
if (isMain) {
  const args = process.argv.slice(2);
  const opt = (k: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : null);
  const dir = resolve(REPO, opt("--dir") ?? "renders/dev/light/pass8");
  const def = JSON.parse(readFileSync(resolve(REPO, "world/materials/tone_regions.json"), "utf8")).regions as Record<string, Record<string, number[]>>;
  let ids = args.filter((a, i) => /^R\d+$/.test(a) && !String(args[i - 1]).startsWith("--"));
  if (!ids.length) ids = Object.keys(def);
  const cols = ["frameMed", "frameP10", "frameP90", "nearMed", ...Object.keys(def[ids[0]])];
  console.log(["cam", "src", ...cols, "frame r/p"].map((c) => c.padStart(10)).join(""));
  const rows: Record<string, unknown> = {};
  for (const id of ids) {
    const cam = JSON.parse(readFileSync(resolve(REPO, "world/cameras", `${id}.json`), "utf8"));
    const plate = await absoluteStats(resolve(REPO, cam.photoFile), def[id], cam.photoCrop);
    const rf = resolve(dir, `${id}_${cam.state}_t1800_photo1914.png`);
    const render = existsSync(rf) ? await absoluteStats(rf, def[id]) : null;
    rows[id] = { plate, render, renderOverPlateFrame: render ? +(render.frameMed / plate.frameMed).toFixed(2) : null };
    console.log([id, "plate", ...cols.map((c) => String(plate[c])), ""].map((c) => c.padStart(10)).join(""));
    if (render) console.log([id, "render", ...cols.map((c) => String(render[c])), String((rows[id] as { renderOverPlateFrame: number }).renderOverPlateFrame)].map((c) => c.padStart(10)).join(""));
  }
  const j = opt("--json");
  if (j) writeFileSync(resolve(REPO, j), JSON.stringify({ dir, rows }, null, 2) + "\n");
}
