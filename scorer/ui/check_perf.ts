// Check 6 (performance) measurement: loads the production bundle in the system Chrome at
// 2560x1440, measures load time (unthrottled and with the network throttled to 50 Mbit/s),
// then flies the camera tour with the simulation running and reports median fps, 1 % low fps
// (fps at the 99th-percentile frame time), draw calls and triangles per tier and backend.
//
// Usage: npm run check:perf [-- --json <file>] [--skip-build] [--headed] [--seconds 20] [--soak <s>]
// Numbers are what this machine measured; headless Chrome paces frames to the display rate.

import { writeFileSync } from "node:fs";
import { cpus, totalmem } from "node:os";
import type { Page } from "playwright-core";
import { buildAndServe, launchChrome } from "./harness";

declare const window: any;
declare const document: any;

const args = process.argv.slice(2);
const opt = (k: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : null);
const jsonOut = opt("--json");
const seconds = Number(opt("--seconds") ?? 20);
if (args.includes("--headed")) process.env.HP_HEADED = "1";

const BUDGET = { medianFps: 60, low1Fps: 45, firstInteractiveS: 8 };

function summary(times: number[]) {
  const s = times.filter((x) => x > 0).sort((a, b) => a - b);
  if (!s.length) return { frames: 0, medianFps: 0, low1Fps: 0, medianMs: 0, p99Ms: 0, maxMs: 0 };
  const med = s[Math.floor(s.length / 2)];
  const p99 = s[Math.min(s.length - 1, Math.floor(s.length * 0.99))];
  return { frames: s.length, medianFps: +(1000 / med).toFixed(1), low1Fps: +(1000 / p99).toFixed(1), medianMs: +med.toFixed(2), p99Ms: +p99.toFixed(2), maxMs: +s[s.length - 1].toFixed(2) };
}

async function ready(page: Page): Promise<void> {
  await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.timing().navToFirstFrameMs !== null, null, { timeout: 120000 });
}

async function loadTime(page: Page, url: string, throttleMbit: number | null): Promise<{ readyMs: number; firstFrameMs: number; worldBuiltMs: number; throttleMbit: number | null }> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  if (throttleMbit) await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 20, downloadThroughput: (throttleMbit * 1e6) / 8, uploadThroughput: (10 * 1e6) / 8 });
  await page.goto(url);
  await ready(page);
  await page.waitForFunction(() => window.__hp.timing().navToWorldBuiltMs !== null, null, { timeout: 180000 });
  const t = await page.evaluate(() => window.__hp.timing());
  if (throttleMbit) await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await cdp.detach();
  return { readyMs: Math.round(t.navToReadyMs), firstFrameMs: Math.round(t.navToFirstFrameMs), worldBuiltMs: Math.round(t.navToWorldBuiltMs), throttleMbit };
}

async function tour(page: Page, speed: number, secs: number) {
  await page.selectOption('[data-testid="camera-mode"]', "tour");
  await page.selectOption('[data-testid="time-speed"]', String(speed));
  if (!(await page.evaluate(() => window.__hp.getState().time.running))) await page.click('[data-testid="time-play"]');
  await page.evaluate(() => (document as any).activeElement?.blur?.());
  await page.waitForTimeout(2000); // warm-up: shader compilation, first snapshots
  const f0 = await page.evaluate(() => window.__hp.health().frames);
  const times: number[] = [];
  let seen = f0;
  const end = Date.now() + secs * 1000;
  while (Date.now() < end) {
    await page.waitForTimeout(Math.min(4000, end - Date.now()));
    const { frames, ft } = await page.evaluate(() => ({ frames: window.__hp.health().frames, ft: window.__hp.frameTimes() as number[] }));
    const n = Math.min(frames - seen, ft.length);
    times.push(...ft.slice(ft.length - n));
    seen = frames;
  }
  const work = summary(((await page.evaluate(() => window.__hp.frameWork())) as number[]).map((x) => Math.max(x, 1e-3)));
  const render = await page.evaluate(() => window.__hp.render());
  const simNow = await page.evaluate(() => window.__hp.simNow());
  await page.click('[data-testid="time-play"]');
  return { speed, ...summary(times), cpuMsPerFrameMedian: work.medianMs, cpuMsPerFrameP99: work.p99Ms, drawCalls: render.drawCalls, triangles: render.triangles, backend: render.backend, tier: render.tier, simMinutesAtEnd: +(simNow / 60000).toFixed(1) };
}

const served = await buildAndServe({ skipBuild: args.includes("--skip-build") });
const { browser, how } = await launchChrome();
const out: Record<string, unknown> = { check: 6, browser: how, machine: `${cpus()[0]?.model ?? "?"}, ${cpus().length} cores, ${Math.round(totalmem() / 2 ** 30)} GB`, viewport: "2560x1440 @1x", bundleBytes: served.bundleBytes, budget: BUDGET };
try {
  const ctx = await browser.newContext({ viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const base = `${served.url}?state=B&slice=magneto&seed=1`;
  out.load = [await loadTime(page, base, null), await loadTime(page, base, 50)];
  const runs: unknown[] = [];
  for (const [renderer, tiers] of [["", ["high", "medium", "low"]], ["&renderer=webgl2", ["medium"]]] as const) {
    for (const tier of tiers) {
      await page.goto(`${base}&tier=${tier}${renderer}`);
      await ready(page);
      runs.push(await tour(page, 60, seconds));
    }
  }
  await page.goto(`${base}&tier=high`);
  await ready(page);
  runs.push(await tour(page, 1000, Math.max(8, seconds / 2)));
  out.runs = runs;
  const soak = Number(opt("--soak") ?? 0);
  if (soak > 0) {
    // Long run at 1000x: main-thread heap growth (snapshot ring, KPI history, instance buffers).
    await page.goto(`${base}&tier=high`);
    await ready(page);
    const heap = () => page.evaluate(() => (performance as any).memory?.usedJSHeapSize ?? null);
    const h0 = await heap();
    const r = await tour(page, 1000, soak);
    out.soak = { ...r, heapMBStart: h0 && +(h0 / 2 ** 20).toFixed(1), heapMBEnd: (await heap()) && +((await heap()) / 2 ** 20).toFixed(1), note: "main-thread heap only; the worker heap is not visible to performance.memory" };
  }
  const desk = (runs as { tier: string; speed: number; backend: string; medianFps: number; low1Fps: number }[]).find((r) => r.tier === "high" && r.speed === 60);
  const load50 = (out.load as { readyMs: number; throttleMbit: number | null }[]).find((l) => l.throttleMbit === 50);
  out.desktop = desk;
  // First interactive view = UI ready AND the first scenario's assets placed (the later of the two).
  const load50b = load50 as { readyMs: number; worldBuiltMs?: number } | undefined;
  out.pass = !!desk && desk.medianFps >= BUDGET.medianFps * 0.98 && desk.low1Fps >= BUDGET.low1Fps && !!load50b && Math.max(load50b.readyMs, load50b.worldBuiltMs ?? Infinity) <= BUDGET.firstInteractiveS * 1000;
  out.notes = [
    "Measured on the machine that ran this script, Chrome via playwright-core; not a phone measurement (the phone budget needs a real device).",
    "Headless Chrome paces requestAnimationFrame to the display rate, so the median cannot exceed about 60 fps here.",
    "Scene: real slice-1 assets (building shell + instanced components, magneto machinery, staged flywheels, uncompressed mach/part/prop glb); workers are still capsule proxies; no textures or lightmaps yet.",
    "pass uses 98 % of the 60 fps median to allow for vsync jitter of the frame-time measurement.",
  ];
  await ctx.close();
} finally {
  await browser.close();
  await served.close();
}
console.log(JSON.stringify(out, null, 2));
if (jsonOut) writeFileSync(jsonOut, JSON.stringify(out, null, 2));
