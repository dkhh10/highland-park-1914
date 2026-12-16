// D171 d: bytes before the first view, by the method of scorer/ui/check_perf.ts loadTime() (cache
// disabled, CDP Network.loadingFinished encodedDataLength summed, list snapshot after `ready` and
// navToWorldBuiltMs), at 50 Mbit/s and 20 ms latency, default tier; plus Resource Timing of the late
// background files against the first-view gate (scene().warm.gate.openedMs, same clock).
// Usage: tsx fv_bytes.ts <url> <out.json> [mbit=50]
import { writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
declare const window: any;
const [url, out, mbitArg = "50"] = process.argv.slice(2);
const mbit = Number(mbitArg);
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--enable-features=Vulkan", "--ignore-gpu-blocklist"] });
const ctx = await browser.newContext({ viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 1 });
await ctx.addInitScript({ content: "window.__name = window.__name || ((f) => f);" });
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
await cdp.send("Network.enable");
await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
await cdp.send("Network.clearBrowserCache");
if (mbit > 0) await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 20, downloadThroughput: (mbit * 1e6) / 8, uploadThroughput: (10 * 1e6) / 8 });
let bytes = 0;
let list: { url: string; bytes: number }[] = [];
const urls = new Map<string, string>();
cdp.on("Network.requestWillBeSent", (e: any) => urls.set(e.requestId, e.request.url));
cdp.on("Network.loadingFinished", (e: any) => {
  bytes += e.encodedDataLength;
  list.push({ url: (urls.get(e.requestId) ?? "?").replace(/^https?:\/\/[^/]+/, "").replace(/\?.*$/, ""), bytes: e.encodedDataLength });
});
await page.goto("about:blank");
bytes = 0;
list = [];
await page.goto(`${url}?state=B&slice=magneto&seed=1`);
await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.timing().navToFirstFrameMs !== null, null, { timeout: 180000 });
await page.waitForFunction(() => window.__hp.timing().navToWorldBuiltMs !== null, null, { timeout: 300000 });
const bytesAtBuilt = bytes;
const listAtBuilt = [...list].sort((a, b) => b.bytes - a.bytes);
await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
await page.waitForFunction(() => window.__hp.scene().warm?.gate?.openedMs != null, null, { timeout: 120000, polling: 250 });
await page.waitForTimeout(3000);
const r = await page.evaluate(() => {
  const res = (performance.getEntriesByType("resource") as any[]).filter((e) => /pipe_r112|pr_stand|wip\.litter|can_parts|work_slide_sheet|background_se\.late/.test(e.name)).map((e) => ({ file: e.name.split("/").pop(), startMs: Math.round(e.startTime), endMs: Math.round(e.responseEnd), transferSize: e.transferSize }));
  const sc = window.__hp.scene();
  return { timing: window.__hp.timing(), gate: sc.warm.gate, gaps: sc.gaps, bgBaked: sc.background?.baked ?? null, lighting: { bgBake: window.__hp.lighting().bgBake ?? null }, res };
});
await browser.close();
const lateInList = listAtBuilt.filter((x) => /pipe_r112|pr_stand|wip\.litter|can_parts|work_slide_sheet|background_se\.late/.test(x.url));
const res = { url, mbit, transferredBytesAtBuilt: bytesAtBuilt, requestsAtBuilt: listAtBuilt.length, lateInListAtBuilt: lateInList, gateOpenedMs: r.gate.openedMs, gateKinds: r.gate.kinds, builtMs: Math.round(r.timing.navToWorldBuiltMs), readyMs: Math.round(r.timing.navToReadyMs), lateResources: r.res.map((e: any) => ({ ...e, vsGate: e.startMs < r.gate.openedMs ? "BEFORE gate" : "after gate" })), bgGaps: (r.gaps as string[]).filter((g) => /background|late/.test(g)), bgBaked: r.bgBaked, bgBake: r.lighting.bgBake };
writeFileSync(out, JSON.stringify({ ...res, requestListAtBuilt: listAtBuilt }, null, 1));
console.log(JSON.stringify(res));
