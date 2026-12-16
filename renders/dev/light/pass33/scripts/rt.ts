// Light pass 31 part 3, runtime side of the path-trace comparison. Colour mode, haze off, men and
// moving units hidden, flash off, exposure held. Captures: base, specular off (specLm 0), base
// without GTAO, specular off without GTAO; a ray-pick grid gives per cell the hit point, material
// and distance. Writes build/p33/rt/<tag>.json with per-cell scene-linear luminance of each capture
// (3x3 px mean around the cell centre), for build/p33/compare.py.
//   npx tsx build/p33/rt.ts --cam R004|--waypoint W04 [--skip-build]
declare const window: any;
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import sharp from "sharp";
import { buildAndServe, launchChrome, REPO } from "../../scorer/ui/harness";
import { COLOUR_MAP } from "../../world/src/photo1914.constants";
import { plantToWorld } from "../../world/src/frame";

const args = process.argv.slice(2);
const opt = (k: string, d: string | null) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const camId = opt("--cam", null), wp = opt("--waypoint", null);
const tag = camId ?? wp!;
const outDir = resolve(REPO, "build/p33/rt");
mkdirSync(outDir, { recursive: true });
let state = "B", width = 1600, height = 900, pose: any = null;
if (camId) {
  const cf = JSON.parse(readFileSync(resolve(REPO, "world/cameras", `${camId}.json`), "utf8"));
  height = Math.round(width / (cf.sensorAspect ?? 1.5));
  state = cf.state[0];
} else {
  const w = JSON.parse(readFileSync(resolve(REPO, "world/cameras/tour.json"), "utf8")).waypoints.find((x: any) => x.id === wp);
  state = w.state;
  const p = plantToWorld(w.position), t = plantToWorld(w.target);
  const dx = t.x - p.x, dy = t.y - p.y, dz = t.z - p.z;
  pose = { position: [p.x, p.y, p.z], yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), hfovDeg: w.hfov_deg };
}
type Img = { w: number; h: number; d: Buffer; c: number };
const load = async (png: Buffer): Promise<Img> => { const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true }); return { w: info.width, h: info.height, d: data, c: info.channels }; };
const s2l = (v: number) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
const lin = (img: Img, i: number, ex: number) => { let y = 0; const W = [0.2126, 0.7152, 0.0722]; for (let k = 0; k < 3; k++) { const m = Math.min(s2l(img.d[i * img.c + k] / 255), 0.999); y += W[k] * (m / (COLOUR_MAP.gain - m / COLOUR_MAP.shoulder) / ex); } return y; };
const frames = (n: number) => `new Promise((ok) => { let n = 0; const f = () => (++n >= ${n} ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })`;

const served = await buildAndServe({ skipBuild: args.includes("--skip-build") });
const { browser } = await launchChrome();
const out: any = { tag, state, width, height };
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  const q = new URLSearchParams({ state, slice: "magneto", seed: "1", t: "1800", tier: "high", render: "1", diag: "perf", floorterms: "1" });
  if (camId) q.set("matched", camId);
  await page.goto(`${served.url}?${q}`);
  await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.scene().built, null, { timeout: 180000 });
  await page.waitForFunction(() => window.__hp.simNow() >= 1800000, null, { timeout: 180000 });
  await page.evaluate(() => window.__hp.whenIdle(60000));
  if (pose) await page.evaluate((x: any) => window.__hp.setPoseFov(x.position, x.yaw, x.pitch, x.hfovDeg), pose);
  await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
  await page.waitForFunction(() => window.__hp.lighting().pendingTextures === 0, null, { timeout: 180000 });
  await page.evaluate(frames(40));
  await page.waitForFunction(() => window.__hp.lighting().settled, null, { timeout: 60000 });
  await page.evaluate(frames(4));
  // exposure keyed on the normal view, then held; the scene is then reduced to the bake scene
  await page.evaluate(() => window.__hpReadbackEvery(0));
  await page.evaluate(() => window.__hpDiag({ haze: false, crowd: false, flow: false, flashScale: 0 }));
  const ex = ((await page.evaluate(() => window.__hp.lighting())) as any).exposure as number;
  out.exposure = ex;
  const caps: Record<string, Img> = {};
  const shot = async (name: string, d: object) => {
    await page.evaluate((x: object) => window.__hpDiag(x), d);
    await page.evaluate(frames(12));
    const png = await page.locator("canvas#world").screenshot({ type: "png", timeout: 120000 });
    writeFileSync(resolve(outDir, `${tag}_${name}.png`), png);
    caps[name] = await load(png);
  };
  await shot("base", { specLm: 1, gtao: true });
  await shot("nospec", { specLm: 0, gtao: true });
  await shot("base_nogtao", { specLm: 1, gtao: false });
  await shot("nospec_nogtao", { specLm: 0, gtao: false });
  // light pass 33: the same without the key light (World.diag key; probe and bake light only)
  await shot("nospec_nokey_nogtao", { specLm: 0, gtao: false, key: false });
  await shot("base_nokey_nogtao", { specLm: 1, gtao: false, key: false });
  await page.evaluate(() => window.__hpDiag({ key: true }));
  await page.evaluate(() => window.__hpDiag({ specLm: 1, gtao: true }));
  // decoded baked light (lit.ts debug 2: log2 code, b = 1) and final albedo (debug 7: albedo^(1/2.2)), raw
  const raw: Record<string, Img> = {};
  for (const [n, o] of [["bakedL", { bakedOnly: false, bakedL: true }], ["albedo", { bakedOnly: false, albedo: true }]] as const) {
    await page.evaluate((x: object) => window.__hp.lightTest(x), o);
    await page.evaluate(frames(8));
    const png = await page.locator("canvas#world").screenshot({ type: "png", timeout: 120000 });
    writeFileSync(resolve(outDir, `${tag}_${n}.png`), png);
    raw[n] = await load(png);
  }
  await page.evaluate(() => window.__hp.lightTest({ bakedOnly: false }));
  const GX = 160, GY = Math.round((GX * height) / width);
  const pts: [number, number][] = [];
  for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) pts.push([(i + 0.5) / GX, (j + 0.5) / GY]);
  const hits = (await page.evaluate((p: any) => window.__hp.lightPoints({ pick: p }), pts)) as { point?: number[]; material: string | null; distance: number | null }[];
  const cp = (await page.evaluate(() => window.__hp.cameraPose())) as any;
  out.cameraPose = cp;
  await page.close();
  out.cells = pts.map(([fx, fy], k) => {
    const h = hits[k];
    const cx = Math.round(fx * width - 0.5), cy = Math.round(fy * height - 0.5);
    const v: Record<string, number> = {};
    for (const [n, img] of Object.entries(caps)) {
      let s = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) s += lin(img, (cy + dy) * img.w + cx + dx, ex);
      v[n] = s / 9;
    }
    const i0 = cy * width + cx;
    const B = raw.bakedL, A = raw.albedo;
    const bL = B.d[i0 * B.c + 2] < 128 ? null : Math.pow(2, ((B.d[i0 * B.c] * 255 + B.d[i0 * B.c + 1]) / 255 / 255) * 24 - 20);
    const al = [0, 1, 2].reduce((q, k) => q + [0.2126, 0.7152, 0.0722][k] * Math.pow(A.d[i0 * A.c + k] / 255, 2.2), 0);
    return { fx, fy, mat: h.material, p: h.point ?? null, y: h.point ? h.point[1] : null, dist: h.distance, bakedL: bL, albedo: al, ...v };
  });
} finally {
  await browser.close();
  await served.close();
}
writeFileSync(resolve(outDir, `${tag}.json`), JSON.stringify(out) + "\n");
console.log("rt done", tag, "exposure", out.exposure, "cells", out.cells.length);
