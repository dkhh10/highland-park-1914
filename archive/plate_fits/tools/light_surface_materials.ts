// Lighting diagnostic (light pass 11, task 3): what each render rectangle of
// world/lighting/flash_fit_surfaces.json hits in the model (first opaque surface per grid ray,
// World.lightPoints pick, as tools/light_zone_materials.ts), with distance, and the printed level
// of those pixels in a given capture. Answers "is this surface the same kind of thing as on the
// plate, and how far away is it".
//
//   npx tsx tools/light_surface_materials.ts --img build/light11/split0/R001_base.png [--skip-build] R001 [disc sheet ...]
//
// Diagnostic only; nothing reads its output.
declare const window: any;

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import sharp from "sharp";
import { buildAndServe, launchChrome, REPO } from "../scorer/ui/harness";

const args = process.argv.slice(2);
const opt = (k: string, d: string | null) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const pos = args.filter((a, i) => !a.startsWith("--") && !String(args[i - 1]).startsWith("--"));
const cam = pos[0];
const SURF = JSON.parse(readFileSync(resolve(REPO, "world/lighting/flash_fit_surfaces.json"), "utf8")).plates[cam].surfaces as Record<string, { render: number[] | string }>;
// --rect 'name=x0,x1,y0,y1;...' adds ad-hoc rectangles (fractions of the frame)
for (const kv of (opt("--rect", "") as string).split(";").filter(Boolean)) { const [k, v] = kv.split("="); SURF[k] = { render: v.split(",").map(Number) }; pos.push(k); }
const names = pos.length > 1 ? pos.slice(1) : Object.keys(SURF).filter((k) => Array.isArray(SURF[k].render));
const imgFile = opt("--img", null);
let img: { w: number; h: number; v: Float32Array } | null = null;
if (imgFile) {
  const { data, info } = await sharp(resolve(REPO, imgFile)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const v = new Float32Array(info.width * info.height);
  for (let i = 0; i < v.length; i++) v[i] = (0.2126 * data[i * 3] + 0.7152 * data[i * 3 + 1] + 0.0722 * data[i * 3 + 2]) / 255;
  img = { w: info.width, h: info.height, v };
}
const med = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : NaN; };
const cf = JSON.parse(readFileSync(resolve(REPO, "world/cameras", `${cam}.json`), "utf8"));
const width = 1600, height = Math.round(width / (cf.sensorAspect ?? 1.5));
const served = await buildAndServe({ skipBuild: args.includes("--skip-build") });
const { browser } = await launchChrome();
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  const q = new URLSearchParams({ state: cf.state, slice: "magneto", seed: "1", t: "1800", tier: "high", render: "1", matched: cam, photo: "1" });
  await page.goto(`${served.url}?${q}`);
  await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.scene().built, null, { timeout: 180000 });
  await page.waitForFunction(() => window.__hp.simNow() >= 1800000, null, { timeout: 180000 });
  await page.evaluate(() => window.__hp.whenIdle(60000));
  await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
  await page.waitForFunction(() => window.__hp.lighting().pendingTextures === 0, null, { timeout: 180000 });
  for (const n of names) {
    const r = SURF[n].render as number[];
    const picks: [number, number][] = [];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) picks.push([r[0] + ((i + 0.5) / 6) * (r[1] - r[0]), r[2] + ((j + 0.5) / 4) * (r[3] - r[2])]);
    const hits = (await page.evaluate((p: [number, number][]) => window.__hp.lightPoints({ pick: p }), picks)) as { material: string | null; distance: number | null }[];
    const by: Record<string, { n: number; d: number[]; lv: number[] }> = {};
    hits.forEach((h, k) => {
      const b = (by[h.material ?? "none"] ??= { n: 0, d: [], lv: [] });
      b.n++;
      if (h.distance !== null) b.d.push(h.distance);
      if (img) b.lv.push(img.v[Math.min(img.h - 1, Math.floor(picks[k][1] * img.h)) * img.w + Math.min(img.w - 1, Math.floor(picks[k][0] * img.w))]);
    });
    console.log(`${cam} ${n} [${r.join(", ")}]`);
    for (const [m, b] of Object.entries(by).sort((a, b) => b[1].n - a[1].n)) console.log(`   ${((100 * b.n) / hits.length).toFixed(0).padStart(3)}%  ${b.d.length ? med(b.d).toFixed(2) : "-"} m  ${img ? med(b.lv).toFixed(3) : ""}  ${m}`);
  }
  await page.close();
} finally {
  await browser.close();
  await served.close();
}
