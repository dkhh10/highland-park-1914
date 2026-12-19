// fe-margin (D191): fixed-view GPU cost, back-to-back frames (__hpBench of ui/src/main.tsx, ?diag=perf&passes=1),
// high tier, WebGPU, 2560x1440, live render scale (no render=1), at matched cameras, paused at t.
// For each view: `reps` benches of `n` frames; variants (name=js, run in the page between benches, alternating
// A B A B ...) let one page compare toggles. Usage:
//   tsx bench.ts <url> <out.json> <views e.g. R004:B,R110:B> [n=90] [reps=4] [name=js ...]
import { writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
declare const window: any;
const [url, out, viewsArg, nArg = "90", repsArg = "4", ...vs] = process.argv.slice(2);
const variants = vs.length ? vs.map((v) => ({ name: v.slice(0, v.indexOf("=")), js: v.slice(v.indexOf("=") + 1) })) : [{ name: "base", js: "" }];
const n = Number(nArg), reps = Number(repsArg);
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--enable-features=Vulkan", "--ignore-gpu-blocklist", "--disable-gpu-vsync", "--disable-frame-rate-limit"] });
const ctx = await browser.newContext({ viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const res: any[] = [];
for (const v of viewsArg.split(",")) {
  const [cam, st] = v.split(":");
  await page.goto(`${url}?state=${st}&slice=magneto&seed=1&tier=high&t=1800&matched=${cam}&diag=perf&passes=1`);
  await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.timing().navToFirstFrameMs !== null, null, { timeout: 180000 });
  await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
  await page.waitForTimeout(1500);
  const pr = await page.evaluate(() => window.__hpDiagRenderer.getPixelRatio());
  const row: any = { view: v, pixelRatio: pr, ms: {}, cpu: {} };
  for (const va of variants) { row.ms[va.name] = []; row.cpu[va.name] = []; }
  await page.evaluate(() => window.__hpBench(30));
  for (let r = 0; r < reps; r++) {
    for (let k = 0; k < variants.length; k++) {
      const va = variants[(k + r) % variants.length];
      if (va.js) await page.evaluate(va.js);
      await page.evaluate(() => window.__hpBench(10));
      const b = await page.evaluate((m: number) => window.__hpBench(m), n);
      row.ms[va.name].push(b.msPerFrame);
      row.cpu[va.name].push(b.cpuMsPerFrame);
    }
  }
  const med = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
  row.median = Object.fromEntries(variants.map((va) => [va.name, med(row.ms[va.name])]));
  console.log(JSON.stringify({ view: v, pr, median: row.median, ms: row.ms }));
  res.push(row);
}
await browser.close();
writeFileSync(out, JSON.stringify({ url, n, reps, variants, res }, null, 1));
