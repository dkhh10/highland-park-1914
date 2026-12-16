// D171 a, exploration only (not the reported A/B): GPU frame cost of variants by alternating short phases
// in ONE uncapped page (method of scorer/ui/perf_passes.ts), so that a loaded machine's drift falls on
// every variant alike. Variants are JS snippets run in the page (?diag=perf hooks); phase order rotates
// each cycle. Usage: tsx phases.ts <url> <out.json> <cycles> <phaseS> <name=js> [name=js ...]
import { writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
declare const window: any;
declare const document: any;
const [url, out, cyclesArg, phaseArg, ...vs] = process.argv.slice(2);
const variants = vs.map((v) => ({ name: v.slice(0, v.indexOf("=")), js: v.slice(v.indexOf("=") + 1) }));
const cycles = Number(cyclesArg), phaseS = Number(phaseArg);
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--enable-features=Vulkan", "--ignore-gpu-blocklist", "--disable-gpu-vsync", "--disable-frame-rate-limit"] });
const ctx = await browser.newContext({ viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 1 });
await ctx.addInitScript({ content: "window.__name = window.__name || ((f) => f); (() => { const P = (window.__tp = { t: [] }); let last = -1; const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (cb) => raf((t) => { if (t !== last) { last = t; P.t.push(t); } return cb(t); }); })();" });
const page = await ctx.newPage();
await page.goto(`${url}?state=B&slice=magneto&seed=1&tier=high&diag=perf`);
await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.timing().navToFirstFrameMs !== null, null, { timeout: 180000 });
await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
await page.selectOption('[data-testid="camera-mode"]', "tour");
await page.selectOption('[data-testid="time-speed"]', "60");
if (!(await page.evaluate(() => window.__hp.getState().time.running))) await page.click('[data-testid="time-play"]');
await page.evaluate(() => (document as any).activeElement?.blur?.());
await page.waitForTimeout(2000);
const ft: Record<string, number[]> = Object.fromEntries(variants.map((v) => [v.name, []]));
for (let c = 0; c < cycles; c++) {
  for (let k = 0; k < variants.length; k++) {
    const v = variants[(k + c) % variants.length];
    await page.evaluate(v.js);
    await page.waitForTimeout(300); // settle (pixel-ratio change reallocates targets)
    const n0 = await page.evaluate(() => window.__tp.t.length);
    await page.waitForTimeout(phaseS * 1000);
    const t = await page.evaluate((n: number) => window.__tp.t.slice(n), n0);
    for (let i = 1; i < t.length; i++) ft[v.name].push(t[i] - t[i - 1]);
  }
}
await browser.close();
const res: Record<string, unknown> = {};
for (const v of variants) {
  const x = ft[v.name], s = [...x].sort((a, b) => a - b), u = x.filter((y) => y < 40);
  res[v.name] = { frames: x.length, meanMs: +(x.reduce((a, b) => a + b, 0) / x.length).toFixed(2), meanUnder40Ms: +(u.reduce((a, b) => a + b, 0) / u.length).toFixed(2), medianMs: +s[Math.floor(s.length / 2)].toFixed(2) };
}
writeFileSync(out, JSON.stringify({ url, cycles, phaseS, variants, res }, null, 1));
console.log(JSON.stringify(res));
