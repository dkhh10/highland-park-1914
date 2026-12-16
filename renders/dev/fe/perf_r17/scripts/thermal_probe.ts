// Part 4 probe (diagnosis only): does the high tier's slow state (frames of ~33 ms) coincide with the
// macOS thermal pressure level? One fresh Chrome; blocks of high-tier 60x tours alternating two builds;
// before each block, wait (max 240 s) until thermal pressure is 0. Thermal pressure is read every 1 s
// (notifyutil com.apple.system.thermalpressurelevel: 0 nominal, 1 moderate, 2 heavy). Frame times are
// rAF timestamps recorded by an init script, mapped to wall time, so each long frame gets the level
// in force when it happened.
// Usage: tsx thermal_probe.ts <urlA> <urlB> <out.json> "<block1 order>" "<block2 order>" [secs=20]
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
declare const window: any;
declare const document: any;
const [urlA, urlB, out, b1 = "A B A B A B", b2 = "B A B A B A", secsArg = "20"] = process.argv.slice(2);
const secs = Number(secsArg);
const therm: { t: number; lvl: number }[] = [];
const readTherm = () => +execFileSync("notifyutil", ["-g", "com.apple.system.thermalpressurelevel"], { encoding: "utf8" }).trim().split(" ").pop()!;
const timer = setInterval(() => therm.push({ t: Date.now(), lvl: readTherm() }), 1000);
const sleep = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--enable-features=Vulkan", "--ignore-gpu-blocklist"] });
const ctx = await browser.newContext({ viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 1 });
await ctx.addInitScript(() => {
  const P: any = ((window as any).__tp = { t: [] as number[] });
  let last = -1; const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb: any) => raf((t: number) => { if (t !== last) { last = t; P.t.push(t); } return cb(t); });
});
await ctx.addInitScript({ content: "window.__name = window.__name || ((f) => f);" });
const page = await ctx.newPage();
const tours: any[] = [];
for (const [bi, order] of [b1, b2].entries()) {
  const c0 = Date.now();
  while (readTherm() !== 0 && Date.now() - c0 < 240000) await sleep(2000);
  const cooledMs = Date.now() - c0;
  for (const X of order.split(/\s+/).filter(Boolean)) {
    const base = X === "A" ? urlA : urlB;
    await page.goto(`${base}?state=B&slice=magneto&seed=1&tier=high`);
    await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.timing().navToFirstFrameMs !== null, null, { timeout: 180000 });
    await page.selectOption('[data-testid="camera-mode"]', "tour");
    await page.selectOption('[data-testid="time-speed"]', "60");
    if (!(await page.evaluate(() => window.__hp.getState().time.running))) await page.click('[data-testid="time-play"]');
    await page.evaluate(() => (document as any).activeElement?.blur?.());
    await page.waitForTimeout(2000);
    const s = await page.evaluate(() => ({ n: window.__tp.t.length, origin: performance.timeOrigin }));
    await page.waitForTimeout(secs * 1000);
    const e = await page.evaluate((n0: number) => window.__tp.t.slice(n0 - 1), s.n);
    await page.click('[data-testid="time-play"]');
    const ft: number[] = []; const wall: number[] = [];
    for (let i = 1; i < e.length; i++) { ft.push(e[i] - e[i - 1]); wall.push(s.origin + e[i]); }
    const lvlAt = (w: number) => { let l = -1; for (const x of therm) { if (x.t <= w) l = x.lvl; else break; } return l; };
    const sorted = [...ft].sort((a, b) => a - b); const k = Math.max(1, Math.ceil(sorted.length * 0.01));
    const low1 = 1000 / (sorted.slice(sorted.length - k).reduce((a, b) => a + b, 0) / k);
    const byLvl: Record<string, { frames: number; long: number }> = {};
    ft.forEach((x, i) => { const l = String(lvlAt(wall[i])); (byLvl[l] ??= { frames: 0, long: 0 }).frames++; if (x > 25) byLvl[l].long++; });
    const t0 = wall[0] ?? Date.now();
    const perSec: number[] = []; ft.forEach((x, i) => { const sIdx = Math.floor((wall[i] - t0) / 1000); perSec[sIdx] = (perSec[sIdx] ?? 0) + (x > 25 ? 1 : 0); });
    const row = { block: bi + 1, cooledMs, build: X, startIso: new Date(t0).toISOString(), frames: ft.length, over25: ft.filter((x) => x > 25).length, over100: ft.filter((x) => x > 100).length, max: +Math.max(...ft).toFixed(1), median: +sorted[sorted.length >> 1].toFixed(2), low1: +low1.toFixed(2), firstLong: ft.findIndex((x) => x > 25), thermAtStart: lvlAt(t0), thermAtEnd: lvlAt(wall[wall.length - 1] ?? Date.now()), byThermal: byLvl, longPerSecond: Array.from(perSec, (x) => x ?? 0) };
    tours.push(row);
    console.log(JSON.stringify({ ...row, longPerSecond: row.longPerSecond.join(",") }));
  }
}
clearInterval(timer);
await browser.close();
writeFileSync(out, JSON.stringify({ urlA, urlB, browser: browser.version(), tours, thermal: therm }, null, 1));
