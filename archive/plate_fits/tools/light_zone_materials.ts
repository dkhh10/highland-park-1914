// Lighting diagnostic (light pass 7, goal 1): what the tone-zone rectangles of
// world/materials/tone_regions.json actually contain in the model, per matched camera.
//
//   npx tsx tools/light_zone_materials.ts --dir renders/dev/light/pass7 [--skip-build] [--json build/x.json] [R001 ...]
//
// For each camera the runtime opens the matched view (scorer/ui/fixed_points.ts openMatched, same
// pose, state and time as the renders) and casts a grid of rays over each zone (World.lightPoints
// pick: first opaque surface of env, machinery, units and men; dressing, background layer and
// transparent surfaces are not pickable and are counted as "none"). Each ray's material is paired
// with the printed value of the same pixel in <dir>/<id>_<state>_t1800_photo1914.png, divided by
// that image's own near-field median (as tone_regions.ts). Output per zone and material: share of
// the zone and median plate-relative level. Diagnostic only; nothing reads its output.

declare const window: any;

import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import sharp from "sharp";
import { NEAR_FIELD } from "../world/src/photo1914.constants";
import { buildAndServe, launchChrome, REPO } from "../scorer/ui/harness";
import { openMatched, settle } from "../scorer/ui/fixed_points";

const args = process.argv.slice(2);
const opt = (k: string, d: string | null) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const dir = resolve(REPO, opt("--dir", "renders/dev/env/pass7")!);
const def = JSON.parse(readFileSync(resolve(REPO, "world/materials/tone_regions.json"), "utf8")).regions as Record<string, Record<string, number[]>>;
let ids = args.filter((a, i) => /^R\d+$/.test(a) && !String(args[i - 1]).startsWith("--"));
if (!ids.length) ids = Object.keys(def);
const NX = 48, NY = 16;

async function luma(file: string) {
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const v = new Float32Array(info.width * info.height);
  for (let i = 0; i < v.length; i++) v[i] = (0.2126 * data[i * 3] + 0.7152 * data[i * 3 + 1] + 0.0722 * data[i * 3 + 2]) / 255;
  const nf: number[] = [];
  for (let y = Math.floor(NEAR_FIELD.y[0] * info.height); y < Math.floor(NEAR_FIELD.y[1] * info.height); y++)
    for (let x = Math.floor(NEAR_FIELD.x[0] * info.width); x < Math.floor(NEAR_FIELD.x[1] * info.width); x++) nf.push(v[y * info.width + x]);
  nf.sort((a, b) => a - b);
  return { w: info.width, h: info.height, v, nf: nf[Math.floor(nf.length / 2)] };
}
const med = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

const served = await buildAndServe({ skipBuild: args.includes("--skip-build") });
const { browser } = await launchChrome();
const out: Record<string, unknown> = {};
try {
  for (const id of ids) {
    const cam = JSON.parse(readFileSync(resolve(REPO, "world/cameras", `${id}.json`), "utf8"));
    const img = await luma(resolve(dir, `${id}_${cam.state}_t1800_photo1914.png`));
    const { page } = await openMatched(browser, served.url, id, 1600);
    await settle(page);
    const zones: Record<string, unknown> = {};
    for (const [z, r] of Object.entries(def[id])) {
      const picks: [number, number][] = [];
      for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) picks.push([r[0] + ((i + 0.5) / NX) * (r[1] - r[0]), r[2] + ((j + 0.5) / NY) * (r[3] - r[2])]);
      const hits = (await page.evaluate((q: [number, number][]) => window.__hp.lightPoints({ pick: q }), picks)) as { point?: number[]; material: string | null; distance: number | null }[];
      const by: Record<string, { lv: number[]; d: number[] }> = {};
      const all: number[] = [];
      hits.forEach((h, k) => {
        const [fx, fy] = picks[k];
        const x = Math.min(img.w - 1, Math.floor(fx * img.w)), y = Math.min(img.h - 1, Math.floor(fy * img.h));
        const lv = img.v[y * img.w + x] / img.nf;
        all.push(lv);
        const m = h.material ?? "none";
        (by[m] ??= { lv: [], d: [] }).lv.push(lv);
        if (h.distance !== null) by[m].d.push(h.distance);
      });
      const rows = Object.entries(by).map(([m, o]) => ({ m, share: +(o.lv.length / hits.length).toFixed(3), level: +med(o.lv).toFixed(2), dist_m: o.d.length ? +med(o.d).toFixed(1) : null })).sort((a, b) => b.share - a.share);
      zones[z] = { median: +med(all).toFixed(2), rows };
    }
    await page.close();
    out[id] = { nearAbs: +img.nf.toFixed(3), zones };
    console.log(`== ${id} (near-field ${img.nf.toFixed(3)})`);
    for (const [z, o] of Object.entries(zones) as [string, { median: number; rows: { m: string; share: number; level: number; dist_m: number | null }[] }][]) {
      console.log(`  ${z.padEnd(10)} median ${o.median}`);
      for (const r of o.rows.filter((r) => r.share >= 0.03)) console.log(`     ${(r.share * 100).toFixed(0).padStart(3)}%  ${r.level.toFixed(2).padStart(5)}  ${String(r.dist_m).padStart(6)} m  ${r.m}`);
    }
  }
} finally {
  await browser.close();
  await served.close();
}
const j = opt("--json", null);
if (j) writeFileSync(resolve(REPO, j), JSON.stringify({ dir, grid: [NX, NY], cameras: out }, null, 2) + "\n");
