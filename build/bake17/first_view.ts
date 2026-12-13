// Bake 17: first-view bytes (encoded bytes on the wire until the world is built, CDP
// Network.loadingFinished, cache disabled, no throttle), the same measure as scorer/ui/check_perf.ts
// loadTime, on the production bundle. Without running check:perf. Also lists the line-probe and
// probe requests and the bytes when the lighting load is complete.
//   npx tsx build/bake17/first_view.ts [--skip-build] [--tag before]
declare const window: any;
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildAndServe, launchChrome, REPO } from "../../scorer/ui/harness";

const tag = process.argv.includes("--tag") ? process.argv[process.argv.indexOf("--tag") + 1] : "run";
const served = await buildAndServe({ skipBuild: process.argv.includes("--skip-build") });
const { browser } = await launchChrome();
const out: Record<string, unknown> = { bundleBytes: served.bundleBytes };
try {
  const ctx = await browser.newContext({ viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 1 });
  for (const state of ["B", "A"]) {
    const page = await ctx.newPage();
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
    await cdp.send("Network.clearBrowserCache");
    let bytes = 0;
    const urls = new Map<string, string>();
    let list: { url: string; bytes: number; atBuilt: boolean }[] = [];
    let built = false;
    cdp.on("Network.requestWillBeSent", (e: { requestId: string; request: { url: string } }) => urls.set(e.requestId, e.request.url));
    cdp.on("Network.loadingFinished", (e: { requestId: string; encodedDataLength: number }) => {
      bytes += e.encodedDataLength;
      list.push({ url: (urls.get(e.requestId) ?? "?").replace(/^https?:\/\/[^/]+/, "").replace(/\?.*$/, ""), bytes: e.encodedDataLength, atBuilt: !built });
    });
    await page.goto("about:blank");
    bytes = 0;
    list = [];
    await page.goto(`${served.url}?state=${state}&slice=magneto&seed=1`);
    await page.waitForFunction(() => window.__hp?.timing().navToWorldBuiltMs !== null, null, { timeout: 300000 });
    const atBuilt = bytes;
    built = true;
    await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
    await page.waitForFunction(() => window.__hp.lighting().pendingTextures === 0, null, { timeout: 180000 });
    const atComplete = bytes;
    const probeReq = list.filter((x) => /probes/.test(x.url));
    const tm = await page.evaluate(() => window.__hp.timing());
    out[state] = { bytesAtBuilt: atBuilt, bytesAtComplete: atComplete, builtMs: Math.round(tm.navToWorldBuiltMs), probeRequests: probeReq.map((x) => x.bytes) };
    console.log(state, JSON.stringify(out[state]));
    await cdp.detach();
    await page.close();
  }
} finally {
  await browser.close();
  await served.close();
}
writeFileSync(resolve(REPO, `build/bake17/first_view_${tag}.json`), JSON.stringify(out, null, 1));
