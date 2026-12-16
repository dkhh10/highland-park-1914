// Part 3 probe (diagnosis only): when are the background layer's late assets requested, against the
// first-view gate (sceneInfo().warm.gate.openedMs) and world built? Resource Timing start times are on
// the same clock (ms since navigation). Usage: tsx late_probe.ts <url> <label>...
import { chromium } from "playwright-core";
declare const window: any;
const pairs = process.argv.slice(2);
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--enable-features=Vulkan", "--ignore-gpu-blocklist"] });
const ctx = await browser.newContext({ viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 1 });
await ctx.addInitScript({ content: "window.__name = window.__name || ((f) => f);" });
const page = await ctx.newPage();
const out: any[] = [];
for (let i = 0; i < pairs.length; i += 2) {
  const [url, label] = [pairs[i], pairs[i + 1]];
  await page.goto(`${url}?state=B&slice=magneto&seed=1&tier=high`);
  await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.timing().navToFirstFrameMs !== null, null, { timeout: 180000 });
  await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 120000, polling: 250 });
  const r = await page.evaluate(() => {
    const res = (performance.getEntriesByType("resource") as any[]).filter((e) => /pipe_r112|pr_stand|char\.worker\.b\d\.glb|\.lm\.webp/.test(e.name)).map((e) => ({ file: e.name.split("/").pop().replace(/-[\w-]{8}\./, "."), startMs: Math.round(e.startTime), endMs: Math.round(e.responseEnd) }));
    return { timing: window.__hp.timing(), gateOpenedMs: window.__hp.scene().warm.gate.openedMs, gateKinds: window.__hp.scene().warm.gate.kinds, res };
  });
  out.push({ label, ...r });
  console.log(label, "built", Math.round(r.timing.navToWorldBuiltMs), "gateOpened", r.gateOpenedMs, "ready", Math.round(r.timing.navToReadyMs), r.gateKinds.join(","));
  for (const e of r.res.sort((a: any, b: any) => a.startMs - b.startMs)) console.log("   ", e.file.padEnd(40), "start", e.startMs, "end", e.endMs, e.startMs < r.gateOpenedMs ? "BEFORE gate" : "after gate");
}
await browser.close();
