// GPU frame cost per build (diagnosis only), method of scorer/ui/perf_passes.ts --uncapped: Chrome
// without vsync or frame-rate limit, so a frame interval is the frame's real (GPU-bound) cost.
// One fresh Chrome per invocation; load, ready, the check_perf tour steps (60x), 2 s warm-up, then
// `secs` of rAF intervals. Usage: tsx uncapped_probe.ts <url> <out.json> <tier> <webgpu|webgl2> [secs=12]
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
declare const window: any;
declare const document: any;
const [url, out, tier, rend, secsArg = "12"] = process.argv.slice(2);
const secs = Number(secsArg);
const therm = () => +execFileSync("notifyutil", ["-g", "com.apple.system.thermalpressurelevel"], { encoding: "utf8" }).trim().split(" ").pop()!;
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--enable-features=Vulkan", "--ignore-gpu-blocklist", "--disable-gpu-vsync", "--disable-frame-rate-limit"] });
const ctx = await browser.newContext({ viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 1 });
await ctx.addInitScript({ content: "window.__name = window.__name || ((f) => f); (() => { const P = (window.__tp = { t: [] }); let last = -1; const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (cb) => raf((t) => { if (t !== last) { last = t; P.t.push(t); } return cb(t); }); })();" });
const page = await ctx.newPage();
await page.goto(`${url}?state=B&slice=magneto&seed=1&tier=${tier}${rend === "webgl2" ? "&renderer=webgl2" : ""}`);
await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.timing().navToFirstFrameMs !== null, null, { timeout: 180000 });
await page.selectOption('[data-testid="camera-mode"]', "tour");
await page.selectOption('[data-testid="time-speed"]', "60");
if (!(await page.evaluate(() => window.__hp.getState().time.running))) await page.click('[data-testid="time-play"]');
await page.evaluate(() => (document as any).activeElement?.blur?.());
await page.waitForTimeout(2000);
const th0 = therm();
const n0 = await page.evaluate(() => window.__tp.t.length);
await page.waitForTimeout(secs * 1000);
const t = await page.evaluate((n: number) => window.__tp.t.slice(n - 1), n0);
const th1 = therm();
const render = await page.evaluate(() => window.__hp.render());
await browser.close();
const ft: number[] = []; for (let i = 1; i < t.length; i++) ft.push(t[i] - t[i - 1]);
const s = [...ft].sort((a, b) => a - b); const q = (p: number) => +s[Math.min(s.length - 1, Math.floor(s.length * p))].toFixed(2);
const res = { url, tier, rend, backend: render.backend, thermStart: th0, thermEnd: th1, frames: ft.length, medianMs: q(0.5), meanMs: +(ft.reduce((a, b) => a + b, 0) / ft.length).toFixed(2), p10Ms: q(0.1), p90Ms: q(0.9), p99Ms: q(0.99), maxMs: +s[s.length - 1].toFixed(1) };
writeFileSync(out, JSON.stringify({ ...res, frameTimesMs: ft.map((x) => +x.toFixed(2)) }));
console.log(JSON.stringify(res));
