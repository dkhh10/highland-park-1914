// Check 6 (performance) measurement: loads the production bundle in the system Chrome at
// 2560x1440, measures load time (unthrottled and with the network throttled to 50 Mbit/s) and
// the bytes transferred, then flies the camera tour with the simulation running and records
// frame times, draw calls and triangles per tier and backend.
//
// Raw measurements only: this file never declares a pass. The scorer compares the figures with
// the checklist budgets (QA round 04, C4). Competing load (CPU of processes outside this run's own
// process tree: other agents, builds, bakes) is sampled during the run (D012); the scorer flags the
// run untrustworthy when it exceeded the threshold.
//
// Usage: npm run check:perf [-- --json <file>] [--round NN] [--skip-build] [--headed] [--seconds 20] [--soak <s>]
//        [--run-id <id> --commit <sha> --own-root-pid <pid>]   (set by the scorer, which runs this script
//        itself and accepts only a result carrying the run id it generated)
// Output: always scorer/out/check6_perf.json; --json <file> also; --round NN also docs/qa/round-NN.perf.raw.json.
// Schema "hp-check6-perf/2" (described at the end of this file).

import { mkdirSync, writeFileSync } from "node:fs";
import { cpus, totalmem } from "node:os";
import { dirname, resolve } from "node:path";
import type { Page } from "playwright-core";
import { BUSY_COMPETING_CORES, competingLoadVerdict, PERF_SCHEMA } from "../checks/check6_perf";
import { CompetingLoadSampler } from "../lib/proc_load";
import { buildAndServe, launchChrome, REPO } from "./harness";

declare const window: any;
declare const document: any;

const args = process.argv.slice(2);
const opt = (k: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : null);
const jsonOut = opt("--json");
const round = opt("--round");
const seconds = Number(opt("--seconds") ?? 20);
const runId = opt("--run-id");
const commitArg = opt("--commit");
if (args.includes("--headed")) process.env.HP_HEADED = "1";

const CORES = cpus().length;
// Trust (D012): competing load = CPU of processes outside this run's own process tree, sampled
// during the run. The root of the tree is the scorer (--own-root-pid, which the scorer passes) or,
// standalone, this script's parent (the tsx launcher). The 1-minute load average is kept in each
// sample for information only. The scorer recomputes "busy" from these raw samples.
const ownRootArg = opt("--own-root-pid");
const OWN_ROOT_PID = ownRootArg ? Number(ownRootArg) : process.ppid;
const sampler = new CompetingLoadSampler(OWN_ROOT_PID, 5000);
await sampler.start();

function summary(times: number[]) {
  const s = times.filter((x) => x > 0).sort((a, b) => a - b);
  if (!s.length) return { frames: 0, medianFps: 0, low1Fps: 0, medianMs: 0, p99Ms: 0, maxMs: 0 };
  const med = s[Math.floor(s.length / 2)];
  const p99 = s[Math.min(s.length - 1, Math.floor(s.length * 0.99))];
  return { frames: s.length, medianFps: +(1000 / med).toFixed(1), low1Fps: +(1000 / p99).toFixed(1), medianMs: +med.toFixed(2), p99Ms: +p99.toFixed(2), maxMs: +s[s.length - 1].toFixed(2) };
}

async function ready(page: Page): Promise<void> {
  await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.timing().navToFirstFrameMs !== null, null, { timeout: 180000 });
}

interface LoadResult {
  throttleMbit: number | null;
  latencyMs: number;
  readyMs: number;
  firstFrameMs: number;
  worldBuiltMs: number;
  /** Bytes on the wire (encoded, CDP Network.loadingFinished) until the world was built, and requests. */
  transferredBytesAtBuilt: number;
  requestsAtBuilt: number;
  /** The requests counted at world built (first interactive view), largest first: path and encoded bytes. */
  requestListAtBuilt: { url: string; bytes: number }[];
  /** Bytes until world.loadStage is "complete" (dressing, full lightmaps, all unit stages, bodies). */
  transferredBytesAtComplete: number | null;
  completeMs: number | null;
  /** Bytes until the worker bodies finished loading (progressive, after the world is built). */
  transferredBytesAtCrowd: number | null;
  crowdReadyMs: number | null;
  /** Minimum time the throttled link needs for the bytes counted at world built (bytes x 8 / rate). */
  minTransferMsAtBuilt: number | null;
  /** worldBuiltMs >= minTransferMsAtBuilt (a throttled figure below the wire time is not physical). */
  physicallyConsistent: boolean | null;
  cacheDisabled: true;
}

async function loadTime(page: Page, url: string, throttleMbit: number | null): Promise<LoadResult> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  await cdp.send("Network.clearBrowserCache");
  const latency = throttleMbit ? 20 : 0;
  if (throttleMbit) await cdp.send("Network.emulateNetworkConditions", { offline: false, latency, downloadThroughput: (throttleMbit * 1e6) / 8, uploadThroughput: (10 * 1e6) / 8 });
  let bytes = 0;
  let requests = 0;
  const urls = new Map<string, string>();
  let list: { url: string; bytes: number }[] = [];
  cdp.on("Network.requestWillBeSent", (e: { requestId: string; request: { url: string } }) => urls.set(e.requestId, e.request.url));
  cdp.on("Network.loadingFinished", (e: { requestId: string; encodedDataLength: number }) => {
    bytes += e.encodedDataLength;
    requests++;
    list.push({ url: (urls.get(e.requestId) ?? "?").replace(/^https?:\/\/[^/]+/, "").replace(/\?.*$/, ""), bytes: e.encodedDataLength });
  });
  await page.goto("about:blank");
  bytes = 0;
  requests = 0;
  list = [];
  await page.goto(url);
  await ready(page);
  await page.waitForFunction(() => window.__hp.timing().navToWorldBuiltMs !== null, null, { timeout: 300000 });
  const bytesAtBuilt = bytes;
  const reqAtBuilt = requests;
  const listAtBuilt = [...list].sort((a, b) => b.bytes - a.bytes);
  const t = await page.evaluate(() => window.__hp.timing());
  // Worker bodies load progressively after the world is built.
  let crowdReadyMs: number | null = null;
  let bytesAtCrowd: number | null = null;
  try {
    await page.waitForFunction(() => {
      const c = window.__hp.scene().crowd;
      return c && c.bodiesReady.length + c.bodiesFailed.length >= 5;
    }, null, { timeout: 300000, polling: 250 });
    crowdReadyMs = Math.round(await page.evaluate(() => performance.now()));
    bytesAtCrowd = bytes;
  } catch {
    /* crowd not complete within the timeout: left null */
  }
  let completeMs: number | null = null;
  let bytesAtComplete: number | null = null;
  try {
    await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
    completeMs = Math.round(await page.evaluate(() => performance.now()));
    bytesAtComplete = bytes;
  } catch {
    /* not complete within the timeout: left null */
  }
  if (throttleMbit) await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await cdp.detach();
  const minMs = throttleMbit ? Math.round((bytesAtBuilt * 8) / (throttleMbit * 1e6) * 1000) : null;
  const built = Math.round(t.navToWorldBuiltMs);
  return {
    throttleMbit, latencyMs: latency, readyMs: Math.round(t.navToReadyMs), firstFrameMs: Math.round(t.navToFirstFrameMs), worldBuiltMs: built,
    transferredBytesAtBuilt: bytesAtBuilt, requestsAtBuilt: reqAtBuilt, requestListAtBuilt: listAtBuilt, transferredBytesAtComplete: bytesAtComplete, completeMs, transferredBytesAtCrowd: bytesAtCrowd, crowdReadyMs,
    minTransferMsAtBuilt: minMs, physicallyConsistent: minMs === null ? null : built >= minMs, cacheDisabled: true,
  };
}

/** True when the page renders the compact (phone) layout: camera choice lives in the closed menu sheet. */
async function isCompact(page: Page): Promise<boolean> {
  return page.evaluate(() => document.body.classList.contains("layout-compact"));
}

/**
 * Selects the camera mode. On the compact layout (phone layout, commit 578cfab) the camera select
 * is inside the settings sheet, which is closed by default: open the menu, go to the settings tab,
 * select, then close the sheet again so the measured view is the same full-screen view as before
 * (test set-up only; nothing measured changes).
 */
async function selectCamera(page: Page, mode: string): Promise<void> {
  if (!(await isCompact(page))) {
    await page.selectOption('[data-testid="camera-mode"]', mode);
    return;
  }
  if (!(await page.locator('[data-testid="sheet"]').count())) await page.click('[data-testid="ui-menu"]');
  await page.click('[data-testid="sheet-tab-settings"]');
  await page.selectOption('[data-testid="settings-panel"] [data-testid="camera-mode"]', mode);
  await page.click('[data-testid="sheet-close"]');
  await page.waitForFunction(() => !document.querySelector('[data-testid="sheet"]'), null, { timeout: 10000 });
}

async function tour(page: Page, speed: number, secs: number) {
  await selectCamera(page, "tour");
  await page.selectOption('[data-testid="time-speed"]', String(speed));
  if (!(await page.evaluate(() => window.__hp.getState().time.running))) await page.click('[data-testid="time-play"]');
  await page.evaluate(() => (document as any).activeElement?.blur?.());
  await page.waitForTimeout(2000); // warm-up: shader compilation, first snapshots
  const f0 = await page.evaluate(() => window.__hp.health().frames);
  const times: number[] = [];
  const tris: { info: number; cameraPass: number; drawCalls: number; cameraPassDrawCalls: number }[] = [];
  let seen = f0;
  const end = Date.now() + secs * 1000;
  while (Date.now() < end) {
    await page.waitForTimeout(Math.min(4000, end - Date.now()));
    const { frames, ft, r, cp } = await page.evaluate(() => ({ frames: window.__hp.health().frames, ft: window.__hp.frameTimes() as number[], r: window.__hp.render(), cp: window.__hp.scene().cameraPass }));
    const n = Math.min(frames - seen, ft.length);
    times.push(...ft.slice(ft.length - n));
    seen = frames;
    tris.push({ info: r.triangles, cameraPass: cp.triangles, drawCalls: r.drawCalls, cameraPassDrawCalls: cp.drawCalls });
  }
  const work = summary(((await page.evaluate(() => window.__hp.frameWork())) as number[]).map((x) => Math.max(x, 1e-3)));
  const render = await page.evaluate(() => window.__hp.render());
  const sc = await page.evaluate(() => window.__hp.scene());
  const simNow = await page.evaluate(() => window.__hp.simNow());
  await page.click('[data-testid="time-play"]');
  const max = (k: keyof (typeof tris)[number]) => Math.max(0, ...tris.map((x) => x[k]));
  return {
    speed, ...summary(times), frameTimesMs: times.map((x) => +x.toFixed(3)), cpuMsPerFrameMedian: work.medianMs, cpuMsPerFrameP99: work.p99Ms, backend: render.backend, tier: render.tier,
    // renderer.info counts every pass of a frame (camera + shadow map); cameraPass is counted from the scene graph.
    drawCallsInfoMax: max("drawCalls"), trianglesInfoMax: max("info"), trianglesCameraPassMax: max("cameraPass"), drawCallsCameraPassMax: max("cameraPassDrawCalls"),
    samples: tris, crowd: { near: sc.crowd.near, far: sc.crowd.far, proxies: sc.crowd.proxies, bodiesReady: sc.crowd.bodiesReady },
    simMinutesAtEnd: +(simNow / 60000).toFixed(1),
  };
}

const served = await buildAndServe({ skipBuild: args.includes("--skip-build") });
const { browser, how } = await launchChrome();
const out: Record<string, unknown> = {
  schema: PERF_SCHEMA, check: 6, runId, commit: commitArg, measuredAt: new Date().toISOString(), browser: how,
  machine: { cpu: cpus()[0]?.model ?? "?", cores: CORES, memGB: Math.round(totalmem() / 2 ** 30) }, viewport: "2560x1440 @1x", bundleBytes: served.bundleBytes,
};
try {
  const ctx = await browser.newContext({ viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const base = `${served.url}?state=B&slice=magneto&seed=1`;
  out.load = [await loadTime(page, base, null), await loadTime(page, base, 50)];
  // Bytes at the first interactive view per tier (unthrottled, cache disabled).
  out.loadByTier = {} as Record<string, LoadResult>;
  for (const tier of ["high", "medium", "low"]) (out.loadByTier as Record<string, LoadResult>)[tier] = await loadTime(page, `${base}&tier=${tier}`, null);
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
  // Informative only, NOT a phone measurement (the scorer does not read it and keeps reporting the
  // phone budgets as not measured): tier low on a phone-sized viewport at device scale 2, with the
  // CPU throttled 4x, on this desktop's GPU. It shows whether the low tier's CPU side fits a
  // phone-class budget; the GPU side is not represented.
  {
    const pctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const pp = await pctx.newPage();
    const cdp = await pctx.newCDPSession(pp);
    await pp.goto(`${base}&tier=low`);
    await ready(pp);
    const compact = await isCompact(pp);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    const r = await tour(pp, 60, seconds);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    out.phoneProxy = {
      label: "informative desktop proxy, not a phone measurement: tier low, viewport 390x844 @2x (isMobile, touch), CPU throttled 4x, this machine's GPU",
      viewport: "390x844 @2x", cpuThrottle: 4,
      layout: compact ? "compact" : "desktop",
      layoutNote: compact
        ? "Since the phone layout (commit 578cfab) the 390x844 proxy renders the compact layout (full-screen view, compact bars, panels closed; touch hint shown as on a first phone visit). Runs before that commit rendered the desktop panels over a 390 px view, so proxy figures across that commit are not like for like. The tour camera is selected through the settings sheet, which is closed again before measuring."
        : "desktop layout at this viewport",
      ...r,
    };
    await pctx.close();
  }
  const soak = Number(opt("--soak") ?? 0);
  if (soak > 0) {
    await page.goto(`${base}&tier=high`);
    await ready(page);
    const heap = () => page.evaluate(() => (performance as any).memory?.usedJSHeapSize ?? null);
    const h0 = await heap();
    const r = await tour(page, 1000, soak);
    const h1 = await heap();
    out.soak = { ...r, heapMBStart: h0 && +(h0 / 2 ** 20).toFixed(1), heapMBEnd: h1 && +(h1 / 2 ** 20).toFixed(1), note: "main-thread heap only; the worker heap is not visible to performance.memory" };
  }
  await ctx.close();
} finally {
  await browser.close();
  await served.close();
  await sampler.stop();
}
const verdict = competingLoadVerdict({ samples: sampler.samples });
out.machineLoad = {
  rule: "competing load: CPU (cores busy) of processes outside the run's own process tree, per 5 s interval, from ps cumulative CPU time",
  ownRootPid: OWN_ROOT_PID, ownRootFromScorer: ownRootArg !== null, cores: CORES,
  samples: sampler.samples, sampleErrors: sampler.errors,
  peakCompetingCores: verdict.peak, meanCompetingCores: verdict.mean, busyThresholdCompetingCores: BUSY_COMPETING_CORES, busy: verdict.busy,
  peakLoad1PerCore: sampler.samples.length ? Math.max(...sampler.samples.map((x) => x.load1PerCore)) : null,
  gpuRule: "information only (v0.5): samples[].gpu = whole-GPU utilisation from ioreg PerformanceStatistics at the end of each interval, and GPU-holding processes outside the own tree that used CPU in it; macOS gives no per-process GPU time without privileges",
};
out.trustworthy = !verdict.busy && (out.load as LoadResult[]).every((l) => l.physicallyConsistent !== false);
out.notes = [
  "Raw measurements; no pass flag. The scorer applies the checklist budgets.",
  "Measured on the machine that ran this script, Chrome via playwright-core; not a phone measurement.",
  "phoneProxy is an informative desktop proxy (tier low, 390x844 @2x, CPU 4x throttled, desktop GPU), not a phone measurement.",
  "Since the phone layout (commit 578cfab) the 390x844 proxy renders the compact layout (phoneProxy.layout); earlier proxy figures rendered the desktop panels and are not like for like.",
  "Headless Chrome paces requestAnimationFrame to the display rate, so the median cannot exceed about 60 fps here.",
  "trianglesInfoMax is renderer.info (camera pass + shadow-map pass); trianglesCameraPassMax counts the camera pass from the scene graph.",
  "trustworthy is false when the competing load (CPU of processes outside this run's own process tree) exceeded busyThresholdCompetingCores in any 5 s interval, or a throttled load finished faster than its bytes can cross the link. load1 / load1PerCore are information only.",
];
const text = JSON.stringify(out, null, 2) + "\n";
console.log(text);
const targets = [resolve(REPO, "scorer", "out", "check6_perf.json"), ...(jsonOut ? [resolve(jsonOut)] : []), ...(round ? [resolve(REPO, "docs", "qa", `round-${String(round).padStart(2, "0")}.perf.raw.json`)] : [])];
for (const f of targets) {
  mkdirSync(dirname(f), { recursive: true });
  writeFileSync(f, text);
}

// Schema hp-check6-perf/2 (/1 judged trust from the load average; /2 from competing load, D012):
// { schema, check: 6, runId, commit, measuredAt, browser, machine: {cpu, cores, memGB}, viewport, bundleBytes,
//   load: [LoadResult unthrottled, LoadResult 50 Mbit/s],
//   runs: [{ speed, frames, medianFps, low1Fps, medianMs, p99Ms, maxMs, frameTimesMs (raw rAF deltas of the tour), cpuMsPerFrameMedian, cpuMsPerFrameP99,
//            backend, tier, drawCallsInfoMax, trianglesInfoMax, trianglesCameraPassMax, drawCallsCameraPassMax,
//            samples: [...], crowd: {near, far, proxies, bodiesReady}, simMinutesAtEnd }],
//   phoneProxy?: { label, viewport, cpuThrottle, ...run } (informative desktop proxy, never a phone measurement; not read by the scorer),
//   soak?, machineLoad: {rule, ownRootPid, ownRootFromScorer, cores, samples: [{atS, intervalS, competingCores, ownCores, ownProcesses,
//   topCompeting: [{pid, comm, cores}], load1, load1PerCore, freeMemGB, gpu (v0.5, null off macOS): {deviceUtilPct, rendererUtilPct,
//   tilerUtilPct, clientsOutsideOwnTree, busyCompetingGpuClients: [{pid, comm, cores}]}}], sampleErrors, peakCompetingCores, meanCompetingCores,
//   busyThresholdCompetingCores, busy, peakLoad1PerCore, gpuRule}, trustworthy, notes }
