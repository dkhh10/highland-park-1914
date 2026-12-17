// fe-load-race: the scorer's first-view byte method (scorer/ui/check_perf.ts loadTime(): cache disabled,
// CDP Network.loadingFinished encodedDataLength summed, list snapshot once `ready` (phase ready and a
// first frame) and navToWorldBuiltMs are both seen), at 50 Mbit/s and 20 ms latency, default tier;
// plus, on the page clock: when the first-view gate opened, ready, first frame, world built, the
// snapshot (page time read right after it), and Resource Timing of the body files char.worker.b*.
// Usage: tsx race_probe.ts <url> <out.json> [mbit=50]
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
await page.goto(url);
await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.timing().navToFirstFrameMs !== null, null, { timeout: 180000 });
await page.waitForFunction(() => window.__hp.timing().navToWorldBuiltMs !== null, null, { timeout: 300000 });
const bytesAtBuilt = bytes;
const listAtBuilt = [...list].sort((a, b) => b.bytes - a.bytes);
const snapPageMs = await page.evaluate(() => performance.now());
await page.waitForFunction(() => window.__hp.scene().warm?.gate?.openedMs != null, null, { timeout: 120000, polling: 250 });
await page.waitForFunction(() => { const c = window.__hp.scene().crowd; return c && c.bodiesReady.length >= 1; }, null, { timeout: 120000, polling: 250 });
const r = await page.evaluate(() => {
  const res = (performance.getEntriesByType("resource") as any[]).filter((e) => /char\.worker\.b\d/.test(e.name)).map((e) => ({ file: e.name.split("/").pop().replace(/\?.*$/, ""), startMs: Math.round(e.startTime), endMs: Math.round(e.responseEnd) }));
  return { timing: window.__hp.timing(), gate: window.__hp.scene().warm.gate, res };
});
await browser.close();
const bodiesInList = listAtBuilt.filter((x) => /char\.worker\.b\d/.test(x.url));
const res = { url, mbit, transferredBytesAtBuilt: bytesAtBuilt, requestsAtBuilt: listAtBuilt.length, bodiesInListAtBuilt: bodiesInList, gateOpenedMs: r.gate.openedMs, readyMs: Math.round(r.timing.navToReadyMs), firstFrameMs: Math.round(r.timing.navToFirstFrameMs), builtMs: Math.round(r.timing.navToWorldBuiltMs), snapPageMs: Math.round(snapPageMs), bodyResources: r.res };
writeFileSync(out, JSON.stringify({ ...res, requestListAtBuilt: listAtBuilt }, null, 1));
console.log(JSON.stringify(res));
