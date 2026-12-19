// fe-margin (D191): attribution probe, not the D171 figure. Same tour as d171/scripts/uncapped.ts (fresh headless
// Chrome without vsync, 2560x1440, high, WebGPU, check_perf tour at 60x, 2 s warm-up, SECS s), but the page runs
// with ?diag=perf&passes=1: GPU timestamps per render pass (world/src/passProfile.ts) and the frame profiler's
// columns (CPU work per frame, new pipelines, node builds, heap drops) over the reading window. Timestamp queries
// cost a little themselves, so only differences between builds measured the same way are read.
// Usage: tsx passprobe.ts <url> <out.json> [secs=12] [extraQuery]
import { writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
declare const window: any;
declare const document: any;
const [url, out, secsArg = "12", extra = ""] = process.argv.slice(2);
const secs = Number(secsArg);
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--enable-features=Vulkan", "--ignore-gpu-blocklist", "--disable-gpu-vsync", "--disable-frame-rate-limit"] });
const ctx = await browser.newContext({ viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 1 });
await ctx.addInitScript({ content: "window.__name = window.__name || ((f) => f); (() => { const P = (window.__tp = { t: [] }); let last = -1; const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (cb) => raf((t) => { if (t !== last) { last = t; P.t.push(t); } return cb(t); }); })();" });
const page = await ctx.newPage();
await page.goto(`${url}?state=B&slice=magneto&seed=1&tier=high&diag=perf&passes=1${extra}`);
await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.timing().navToFirstFrameMs !== null, null, { timeout: 180000 });
await page.selectOption('[data-testid="camera-mode"]', "tour");
await page.selectOption('[data-testid="time-speed"]', "60");
if (!(await page.evaluate(() => window.__hp.getState().time.running))) await page.click('[data-testid="time-play"]');
await page.evaluate(() => (document as any).activeElement?.blur?.());
await page.waitForTimeout(2000);
await page.evaluate(() => window.__hpPassesReset());
const n0 = await page.evaluate(() => window.__tp.t.length);
await page.waitForTimeout(secs * 1000);
const t = await page.evaluate((n: number) => window.__tp.t.slice(n - 1), n0);
const passes = await page.evaluate(() => window.__hpPasses());
const fp = await page.evaluate((k: number) => window.__hp.frameProfile(k), t.length);
const render = await page.evaluate(() => window.__hp.render());
await browser.close();
const ft: number[] = [];
for (let i = 1; i < t.length; i++) ft.push(t[i] - t[i - 1]);
const sum: Record<string, number> = {};
fp.cols.forEach((c: string, j: number) => (sum[c] = +fp.rows.reduce((a: number, r: number[]) => a + (r[j] ?? 0), 0).toFixed(2)));
const meanMs = ft.reduce((a, b) => a + b, 0) / ft.length;
const gpuTotal = passes.passes.reduce((a: number, p: any) => a + (p.gpuMsPerCall ?? 0) * p.callsPerFrame, 0);
const res = { url, extra, backend: render.backend, frames: ft.length, meanMs: +meanMs.toFixed(3), over25: ft.filter((x) => x > 25).length, gpuMsPerFrame: +gpuTotal.toFixed(3), profRows: fp.rows.length, profSum: sum, passes };
writeFileSync(out, JSON.stringify({ ...res, frameTimesMs: ft.map((x) => +x.toFixed(2)) }));
console.log(JSON.stringify({ meanMs: res.meanMs, over25: res.over25, gpuMsPerFrame: res.gpuMsPerFrame }));
