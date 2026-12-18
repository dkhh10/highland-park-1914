// Environment pass sawtooth-lod: R004 runtime captures at the tier's LOD bands and with diag envLod 0,
// each twice: glassScale 1 (as shipped) and glassScale 1/32. Pixels whose colour changes by more than
// GLASS_DIFF bytes between the two draw glazing (mat.env.glass_wired is the only surface glassScale
// touches); their count is the runtime glazing area. High tier, State B, t 1800 s, crowd and flow
// off, 1280 px wide at the camera's aspect, as light pass 37's rt37.ts.
//   HP_URL=http://127.0.0.1:<port>/ npx tsx renders/dev/env/sawtooth_lod/scripts/lod_shots.ts <tag> <outDir>
declare const window: any;
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import sharp from "sharp";
import { launchChrome, REPO } from "../../../../../scorer/ui/harness";

const [tag, outArg] = process.argv.slice(2);
const outDir = resolve(REPO, outArg);
mkdirSync(outDir, { recursive: true });
const GLASS_DIFF = 6;
const cam = "R004";
const cf = JSON.parse(readFileSync(resolve(REPO, "world/cameras", `${cam}.json`), "utf8"));
const width = 1280, height = Math.round(width / (cf.sensorAspect ?? 1.5));
const frames = (n: number) => `new Promise((ok) => { let n = 0; const f = () => (++n >= ${n} ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })`;
const { browser } = await launchChrome();
const out: any = { tag, cam, width, height, glassDiff: GLASS_DIFF, runs: {} };
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  const q = new URLSearchParams({ state: cf.state[0], slice: "magneto", seed: "1", t: "1800", tier: "high", render: "1", diag: "perf", matched: cam });
  await page.goto(`${process.env.HP_URL}?${q}`);
  await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.scene().built, null, { timeout: 180000 });
  await page.waitForFunction(() => window.__hp.simNow() >= 1800000, null, { timeout: 180000 });
  await page.evaluate(() => window.__hp.whenIdle(60000));
  await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
  await page.waitForFunction(() => window.__hp.lighting().pendingTextures === 0, null, { timeout: 180000 });
  await page.evaluate(frames(40));
  await page.evaluate(() => window.__hpReadbackEvery(0));
  const shot = async (name: string, d: object) => {
    await page.evaluate((x: object) => window.__hpDiag(x), d);
    await page.evaluate(frames(12));
    const png = await page.locator("canvas#world").screenshot({ type: "png", timeout: 120000 });
    writeFileSync(resolve(outDir, `${tag}_${name}.png`), png);
    const r = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    return { data: r.data, width: r.info.width, height: r.info.height };
  };
  for (const [lodName, envLod] of [["tier", null], ["lod0", 0]] as const) {
    const a = await shot(`${lodName}`, { crowd: false, flow: false, haze: true, gtao: true, flashScale: 0, glassScale: 1, envLod });
    const b = await shot(`${lodName}_glass32`, { glassScale: 1 / 32 });
    await page.evaluate(() => window.__hpDiag({ glassScale: 1 }));
    const mask = Buffer.alloc(a.width * a.height);
    let n = 0, nTop = 0;
    for (let i = 0; i < a.width * a.height; i++) {
      const d = Math.max(Math.abs(a.data[3 * i] - b.data[3 * i]), Math.abs(a.data[3 * i + 1] - b.data[3 * i + 1]), Math.abs(a.data[3 * i + 2] - b.data[3 * i + 2]));
      const g = d > GLASS_DIFF;
      if (g) { n++; if (Math.floor(i / a.width) < a.height / 2) nTop++; }
      mask[i] = g ? 255 : 0;
    }
    await sharp(mask, { raw: { width: a.width, height: a.height, channels: 1 } }).png().toFile(resolve(outDir, `${tag}_${lodName}_glassmask.png`));
    out.runs[lodName] = { glassPx: n, glassPxTopHalf: nTop, lighting: await page.evaluate(() => { const L = window.__hp.lighting(); return { exposure: L.exposure }; }) };
    console.log(tag, lodName, "glass px", n, "top half", nTop);
  }
  await page.evaluate(() => window.__hpDiag({ envLod: null }));
} finally {
  await browser.close();
}
writeFileSync(resolve(outDir, `${tag}.json`), JSON.stringify(out, null, 1));
