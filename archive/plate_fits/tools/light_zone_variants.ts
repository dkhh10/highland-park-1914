// Lighting diagnostic (light pass 7, goal 1): the plate-relative zone table of
// world/materials/tone_regions.json measured on live 1914-mode matched views, with runtime parts
// switched off one at a time (World.diag, `?diag=perf`), so a zone's level can be attributed.
//
//   npx tsx tools/light_zone_variants.ts [--skip-build] [--variants 'base;nohaze;{"flashScale":2}'] [--json build/x.json] [--out dir] [R001 ...]
//
// Variants (';'-separated): base (as rendered), nohaze (scene fog node off), noflash, or a JSON
// object of World.diag options (flashScale, flashUp, ...); each starts from the defaults. Each capture is keyed on its own
// near field (the exposure re-keys), and every zone is divided by that capture's near-field median
// (as tone_regions.ts). Diagnostic only; nothing reads its output.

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
const variants = (opt("--variants", "base;nohaze") as string).split(";");
const outDir = opt("--out", null);
const RESET = { haze: true, flashScale: 1, flashUp: null, flashSide: null, flashCutoff: null, flashSoft: null, hazeScale: null };
const VAR: Record<string, object> = { base: {}, nohaze: { haze: false }, noflash: { flashScale: 0 } };

async function stats(png: Buffer, regions: Record<string, number[]>) {
  const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, v = new Float32Array(W * H);
  for (let i = 0; i < v.length; i++) v[i] = (0.2126 * data[i * 3] + 0.7152 * data[i * 3 + 1] + 0.0722 * data[i * 3 + 2]) / 255;
  const med = (r: number[]) => {
    const o: number[] = [];
    for (let y = Math.floor(r[2] * H); y < Math.floor(r[3] * H); y++) for (let x = Math.floor(r[0] * W); x < Math.floor(r[1] * W); x++) o.push(v[y * W + x]);
    o.sort((a, b) => a - b);
    return o[Math.floor(o.length / 2)];
  };
  const nf = med([NEAR_FIELD.x[0], NEAR_FIELD.x[1], NEAR_FIELD.y[0], NEAR_FIELD.y[1]]);
  const o: Record<string, number> = { nearAbs: +nf.toFixed(3) };
  for (const [k, r] of Object.entries(regions)) o[k] = +(med(r) / nf).toFixed(2);
  return o;
}

const served = await buildAndServe({ skipBuild: args.includes("--skip-build") });
const { browser } = await launchChrome();
const rows: Record<string, Record<string, unknown>> = {};
if (outDir) mkdirSync(resolve(REPO, outDir), { recursive: true });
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
    rows[id] = {};
    for (const vname of variants) {
      await page.evaluate((o: object) => window.__hpDiag(o), { ...RESET, ...(VAR[vname] ?? JSON.parse(vname)) });
      await page.evaluate("new Promise((ok) => { let n = 0; const f = () => (++n >= 40 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })");
      await page.waitForFunction(() => window.__hp.lighting().settled, null, { timeout: 60000 });
      await page.evaluate("new Promise((ok) => { let n = 0; const f = () => (++n >= 4 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })");
      const png = await page.locator("canvas#world").screenshot({ type: "png" });
      if (outDir) writeFileSync(resolve(REPO, outDir, `${id}_${vname.replace(/[^a-z0-9]/gi, "")}.png`), png);
      const s = await stats(png, def[id]);
      rows[id][vname] = s;
      console.log(`${id} ${vname.padEnd(10)} ${JSON.stringify(s)}`);
    }
    await page.evaluate((o: object) => window.__hpDiag(o), RESET);
    await page.close();
  }
} finally {
  await browser.close();
  await served.close();
}
const j = opt("--json", null);
if (j) writeFileSync(resolve(REPO, j), JSON.stringify({ variants, rows }, null, 2) + "\n");
