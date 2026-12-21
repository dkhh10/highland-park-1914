// Lighting diagnostic (light pass 11, task 1): what fills the roof and far-window zones of each
// matched view and how their printed level splits into glazing, lamp globes, haze and lit
// surfaces. Live 1914-mode matched views (seed 1, t 1800 s, tier high, as tools/flash_fit.ts),
// captured with runtime parts switched off one at a time through World.diag (`?diag=perf`):
//
//   base      the camera's shop_se.json flash charge
//   noflash   flashScale 0 (the reference of every split below)
//   noglass   noflash + glassScale 0 (glazing radiance 0: sash and roof glass print black)
//   nohaze    noflash + haze off
//   nolamp    noflash + lamp globes 0 and lamp lights off
//
//   npx tsx tools/light_zone_split.ts [--skip-build] --out build/light11/split [--json f.json] [R002 R111 ...]
//
// Per zone (world/materials/tone_regions.json plus the top third), all levels relative to the
// capture's own near-field median (the exposure key, as tone_regions.ts):
//   level      zone median in noflash and base
//   glassShare share of the zone's pixels that are glazing (printed value falls by more than
//              0.02 and by more than 25 % when the glass goes black)
//   glassLvl   median of the glass pixels, otherLvl median of the rest (noflash)
//   noGlass    zone median with the glazing black; noHaze, noLamp likewise
//   materials  first opaque hit per grid ray (World.lightPoints pick; glass, dressing and the
//              background layer are not pickable and count as "none"), share and median level
//              of the non-glass pixels of that material.
// Diagnostic for the lighting owner; nothing reads its output.

declare const window: any;

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import sharp from "sharp";
import { NEAR_FIELD } from "../world/src/photo1914.constants";
import { buildAndServe, launchChrome, REPO } from "../scorer/ui/harness";

const args = process.argv.slice(2);
const opt = (k: string, d: string | null) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const def = JSON.parse(readFileSync(resolve(REPO, "world/materials/tone_regions.json"), "utf8")).regions as Record<string, Record<string, number[]>>;
let ids = args.filter((a, i) => /^R\d+$/.test(a) && !String(args[i - 1]).startsWith("--"));
if (!ids.length) ids = Object.keys(def);
const outDir = resolve(REPO, opt("--out", "build/light11/split")!);
mkdirSync(outDir, { recursive: true });
const RESET = { haze: true, flashScale: 1, flashUp: null, flashSide: null, flashCutoff: null, flashSoft: null, hazeScale: null, glassScale: 1, lampGlobeScale: 1, lamps: true };
const VAR: Record<string, object> = {
  base: {},
  noflash: { flashScale: 0 },
  noglass: { flashScale: 0, glassScale: 0 },
  nohaze: { flashScale: 0, haze: false },
  nolamp: { flashScale: 0, lampGlobeScale: 0, lamps: false },
};
const NX = 20, NY = 6;

type Img = { w: number; h: number; v: Float32Array; nf: number };
async function luma(png: Buffer): Promise<Img> {
  const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const v = new Float32Array(info.width * info.height);
  for (let i = 0; i < v.length; i++) v[i] = (0.2126 * data[i * 3] + 0.7152 * data[i * 3 + 1] + 0.0722 * data[i * 3 + 2]) / 255;
  const nf: number[] = [];
  for (let y = Math.floor(NEAR_FIELD.y[0] * info.height); y < Math.floor(NEAR_FIELD.y[1] * info.height); y++)
    for (let x = Math.floor(NEAR_FIELD.x[0] * info.width); x < Math.floor(NEAR_FIELD.x[1] * info.width); x++) nf.push(v[y * info.width + x]);
  nf.sort((a, b) => a - b);
  return { w: info.width, h: info.height, v, nf: nf[Math.floor(nf.length / 2)] };
}
const med = (a: number[]) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const idx = (img: Img, r: number[]) => { const o: number[] = []; for (let y = Math.floor(r[2] * img.h); y < Math.floor(r[3] * img.h); y++) for (let x = Math.floor(r[0] * img.w); x < Math.floor(r[1] * img.w); x++) o.push(y * img.w + x); return o; };
const r2 = (x: number) => +x.toFixed(2);

const served = await buildAndServe({ skipBuild: args.includes("--skip-build") });
const { browser } = await launchChrome();
const out: Record<string, unknown> = {};
try {
  for (const id of ids) {
    const cf = JSON.parse(readFileSync(resolve(REPO, "world/cameras", `${id}.json`), "utf8"));
    const width = 1600, height = Math.round(width / (cf.sensorAspect ?? 1.5));
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    const q = new URLSearchParams({ state: cf.state, slice: "magneto", seed: "1", t: "1800", tier: "high", render: "1", matched: id, photo: "1", diag: "perf" });
    await page.goto(`${served.url}?${q}`);
    await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.scene().built, null, { timeout: 180000 });
    await page.waitForFunction(() => window.__hp.simNow() >= 1800000, null, { timeout: 180000 });
    await page.evaluate(() => window.__hp.whenIdle(60000));
    await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
    await page.waitForFunction(() => window.__hp.lighting().pendingTextures === 0, null, { timeout: 180000 });
    const imgs: Record<string, Img> = {};
    for (const [vname, o] of Object.entries(VAR)) {
      await page.evaluate((x: object) => window.__hpDiag(x), { ...RESET, ...o });
      await page.evaluate("new Promise((ok) => { let n = 0; const f = () => (++n >= 40 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })");
      await page.waitForFunction(() => window.__hp.lighting().settled, null, { timeout: 60000 });
      await page.evaluate("new Promise((ok) => { let n = 0; const f = () => (++n >= 4 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })");
      const png = await page.locator("canvas#world").screenshot({ type: "png", timeout: 120000 });
      writeFileSync(resolve(outDir, `${id}_${vname}.png`), png);
      imgs[vname] = await luma(png);
    }
    await page.evaluate((x: object) => window.__hpDiag(x), RESET);
    const zones: Record<string, number[]> = { ...def[id], top: [0, 1, 0, 1 / 3] };
    const res: Record<string, unknown> = { nearAbs: Object.fromEntries(Object.entries(imgs).map(([k, im]) => [k, +im.nf.toFixed(4)])) };
    const A = imgs.noflash, G = imgs.noglass;
    for (const [z, r] of Object.entries(zones)) {
      const ix = idx(A, r);
      const isGlass = (i: number) => A.v[i] - G.v[i] > 0.02 && G.v[i] < 0.75 * A.v[i];
      const glass = ix.filter(isGlass), other = ix.filter((i) => !isGlass(i));
      const lv = (im: Img, s: number[]) => med(s.map((i) => im.v[i])) / im.nf;
      // materials over a grid (non-glass pixels only)
      const picks: [number, number][] = [];
      for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) picks.push([r[0] + ((i + 0.5) / NX) * (r[1] - r[0]), r[2] + ((j + 0.5) / NY) * (r[3] - r[2])]);
      const hits = (await page.evaluate((p: [number, number][]) => window.__hp.lightPoints({ pick: p }), picks)) as { material: string | null; distance: number | null }[];
      const by: Record<string, { lv: number[]; d: number[]; n: number }> = {};
      let nGlass = 0;
      hits.forEach((h, k) => {
        const [fx, fy] = picks[k];
        const i = Math.min(A.h - 1, Math.floor(fy * A.h)) * A.w + Math.min(A.w - 1, Math.floor(fx * A.w));
        if (isGlass(i)) { nGlass++; return; }
        const m = h.material ?? "none";
        const b = (by[m] ??= { lv: [], d: [], n: 0 });
        b.n++; b.lv.push(A.v[i] / A.nf);
        if (h.distance !== null) b.d.push(h.distance);
      });
      const mats = Object.entries(by).map(([m, b]) => ({ m, share: +(b.n / hits.length).toFixed(3), level: r2(med(b.lv)), dist_m: b.d.length ? +med(b.d).toFixed(1) : null })).sort((a, b) => b.share - a.share);
      res[z] = {
        level: { noflash: r2(lv(A, ix)), base: r2(lv(imgs.base, ix)) },
        glassShare: +(glass.length / ix.length).toFixed(3), glassGrid: +(nGlass / hits.length).toFixed(3),
        glassLvl: r2(lv(A, glass)), otherLvl: r2(lv(A, other)),
        noGlass: r2(lv(G, ix)), noHaze: r2(lv(imgs.nohaze, ix)), noLamp: r2(lv(imgs.nolamp, ix)),
        otherNoHaze: r2(lv(imgs.nohaze, other)),
        materials: mats,
      };
    }
    await page.close();
    out[id] = res;
    console.log(`== ${id} near-field ${JSON.stringify(res.nearAbs)}`);
    for (const z of Object.keys(zones)) {
      const o = res[z] as { level: { noflash: number; base: number }; glassShare: number; glassLvl: number; otherLvl: number; noGlass: number; noHaze: number; noLamp: number; otherNoHaze: number; materials: { m: string; share: number; level: number; dist_m: number | null }[] };
      console.log(`  ${z.padEnd(10)} noflash ${o.level.noflash} base ${o.level.base} | glass ${(o.glassShare * 100).toFixed(0)}% at ${o.glassLvl}, rest ${o.otherLvl} (rest no haze ${o.otherNoHaze}) | glass black ${o.noGlass}, no haze ${o.noHaze}, no lamps ${o.noLamp}`);
      for (const m of o.materials.filter((m) => m.share >= 0.03)) console.log(`       ${(m.share * 100).toFixed(0).padStart(3)}%  ${m.level.toFixed(2).padStart(5)}  ${String(m.dist_m).padStart(6)} m  ${m.m}`);
    }
  }
} finally {
  await browser.close();
  await served.close();
}
const j = opt("--json", null);
if (j) writeFileSync(resolve(REPO, j), JSON.stringify({ variants: VAR, grid: [NX, NY], cameras: out }, null, 1) + "\n");
