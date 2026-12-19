// fe-margin (D191): fixed-pose GPU cost on the check_perf tour's poses (renders/dev/fe/haze_cost/scripts/poses6.json,
// recorded from the tour), state B, high tier, WebGPU, 2560x1440, live render scale, sim paused: __hpBench(n) wall ms
// per frame (= max(CPU submit, GPU)) and CPU submit ms. Variants (name=js, run in the page) alternate per rep with a
// rotating start, so one page compares toggles; with one variant it measures a build.
// Usage: tsx posebench.ts <url> <out.json> [n=90] [reps=4] [posesFile] [name=js ...]
import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
declare const window: any;
declare const document: any;
const WT = decodeURIComponent(new URL("../../../../../", import.meta.url).pathname);
const [url, out, nArg = "90", repsArg = "4", posesArg = "", ...vs] = process.argv.slice(2);
const posesFile = posesArg || `${WT}renders/dev/fe/haze_cost/scripts/poses6.json`;
const variants = vs.length ? vs.map((v) => ({ name: v.slice(0, v.indexOf("=")), js: v.slice(v.indexOf("=") + 1) })) : [{ name: "base", js: "" }];
const n = Number(nArg), reps = Number(repsArg);
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--enable-features=Vulkan", "--ignore-gpu-blocklist", "--disable-gpu-vsync", "--disable-frame-rate-limit"] });
const ctx = await browser.newContext({ viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
await page.goto(`${url}?state=B&slice=magneto&seed=1&tier=high&diag=perf&passes=1`);
await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.timing().navToFirstFrameMs !== null, null, { timeout: 180000 });
await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
await page.selectOption('[data-testid="camera-mode"]', "tour");
if (await page.evaluate(() => window.__hp.getState().time.running)) await page.click('[data-testid="time-play"]');
await page.evaluate(() => (document as any).activeElement?.blur?.());
const P = JSON.parse(readFileSync(posesFile, "utf8"));
const rows: any[] = [];
const med = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
for (let i = 0; i < P.length; i++) {
  const p = P[i];
  await page.evaluate((x: any) => window.__hp.setPoseFov(x.position, x.yaw, x.pitch, x.hfovDeg ?? 70), p);
  await page.waitForTimeout(800);
  await page.evaluate(() => window.__hpBench(30));
  const row: any = { pose: i, ms: {}, cpu: {} };
  for (const va of variants) { row.ms[va.name] = []; row.cpu[va.name] = []; }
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
  row.median = Object.fromEntries(variants.map((va) => [va.name, med(row.ms[va.name])]));
  console.log(JSON.stringify({ pose: i, median: row.median, cpu: Object.fromEntries(variants.map((va) => [va.name, med(row.cpu[va.name])])) }));
  rows.push(row);
}
await browser.close();
const names = variants.map((v) => v.name);
const mean = Object.fromEntries(names.map((nm) => [nm, +(rows.reduce((a, r) => a + r.median[nm], 0) / rows.length).toFixed(3)]));
console.log(JSON.stringify({ meanOfPoseMedians: mean }));
writeFileSync(out, JSON.stringify({ url, n, reps, posesFile, variants, rows, mean }, null, 1));
