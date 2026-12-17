// mat-ceiling-albedo: R004 runtime captures to split the ceiling's diffuse into albedo and light without the colour
// inversion's scale: colour nospec with and without haze/GTAO, the same with every slot albedo 1 (white), debug 4
// (albedo x L through the post chain), debug 7 (albedo), debug 2 (baked L). From rt35d.ts / lmdiag35d.ts.
//   npx tsx renders/dev/mat/ceiling_albedo/scripts/rtsplit.ts --cam R004 --out build/mca/rt_main [--skip-build]
declare const window: any;
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildAndServe, launchChrome, REPO } from "../../../../../scorer/ui/harness";

const args = process.argv.slice(2);
const opt = (k: string, d: string | null) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const camId = opt("--cam", "R004")!;
const outDir = resolve(REPO, opt("--out", "build/mca/rt") as string);
mkdirSync(outDir, { recursive: true });
const cf = JSON.parse(readFileSync(resolve(REPO, "world/cameras", `${camId}.json`), "utf8"));
const width = 1280, height = Math.round(width / (cf.sensorAspect ?? 1.5));
const state = cf.state[0];
const frames = (n: number) => `new Promise((ok) => { let n = 0; const f = () => (++n >= ${n} ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })`;
const served = process.env.HP_URL ? { url: process.env.HP_URL, close: async () => {} } : await buildAndServe({ skipBuild: args.includes("--skip-build") });
const { browser } = await launchChrome();
const out: any = { camId, state, width, height };
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  const q = new URLSearchParams({ state, slice: "magneto", seed: "1", t: "1800", tier: "high", render: "1", diag: "perf", floorterms: "1", matched: camId });
  await page.goto(`${served.url}?${q}`);
  await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.scene().built, null, { timeout: 180000 });
  await page.waitForFunction(() => window.__hp.simNow() >= 1800000, null, { timeout: 180000 });
  await page.evaluate(() => window.__hp.whenIdle(60000));
  await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
  await page.waitForFunction(() => window.__hp.lighting().pendingTextures === 0, null, { timeout: 180000 });
  await page.evaluate(frames(40));
  await page.waitForFunction(() => window.__hp.lighting().settled, null, { timeout: 60000 });
  await page.evaluate(frames(4));
  await page.evaluate(() => window.__hpReadbackEvery(0));
  out.lighting = await page.evaluate(() => window.__hp.lighting());
  out.exposure = out.lighting.exposure;
  const shot = async (name: string) => {
    await page.evaluate(frames(12));
    const png = await page.locator("canvas#world").screenshot({ type: "png", timeout: 120000 });
    writeFileSync(resolve(outDir, `${camId}_${name}.png`), png);
  };
  const diag = (d: object) => page.evaluate((x: object) => window.__hpDiag(x), d);
  const lt = (d: object) => page.evaluate((x: object) => window.__hp.lightTest(x), d);
  await diag({ crowd: false, flow: false, flashScale: 0, haze: true, gtao: true, specLm: 0 });
  await lt({ bakedOnly: false });
  await shot("D_hz_ao");
  await diag({ haze: false, gtao: false });
  await shot("D_0");
  await diag({ key: false });
  await shot("D_0_nokey");
  await diag({ key: true });
  await lt({ bakedOnly: false, white: true });
  await shot("W_0");
  await diag({ haze: true, gtao: true });
  await shot("W_hz_ao");
  await diag({ haze: false, gtao: false });
  await lt({ bakedOnly: false, preview: true });
  await shot("Pv_0");
  await lt({ bakedOnly: false, albedo: true });
  await shot("albedo");
  await lt({ bakedOnly: false, bakedL: true });
  await shot("L");
  await lt({ bakedOnly: false, bakedAO: true });
  await shot("AO");
  await lt({ bakedOnly: false });
  out.lightingEnd = await page.evaluate(() => window.__hp.lighting());
  out.cameraPose = await page.evaluate(() => window.__hp.cameraPose());
  await page.close();
} finally {
  await browser.close();
  await served.close();
}
writeFileSync(resolve(outDir, `${camId}.json`), JSON.stringify(out) + "\n");
console.log("rtsplit done", camId, "exposure", out.exposure);
