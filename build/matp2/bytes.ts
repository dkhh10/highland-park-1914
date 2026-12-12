// Bytes on the wire before the first interactive view (world built), default open, cache off,
// no throttle: the same counting as scorer/ui/check_perf.ts loadTime (CDP encodedDataLength).
//   npx tsx build/matp2/bytes.ts [--skip-build]
declare const window: any;
import { buildAndServe, launchChrome } from "../../scorer/ui/harness";

const served = await buildAndServe({ skipBuild: process.argv.includes("--skip-build") });
const { browser } = await launchChrome();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  await cdp.send("Network.clearBrowserCache");
  let bytes = 0;
  const urls = new Map<string, string>();
  const list: { url: string; bytes: number }[] = [];
  cdp.on("Network.requestWillBeSent", (e: { requestId: string; request: { url: string } }) => urls.set(e.requestId, e.request.url));
  cdp.on("Network.loadingFinished", (e: { requestId: string; encodedDataLength: number }) => {
    bytes += e.encodedDataLength;
    list.push({ url: (urls.get(e.requestId) ?? "?").replace(/^https?:\/\/[^/]+/, "").replace(/\?.*$/, ""), bytes: e.encodedDataLength });
  });
  await page.goto(served.url);
  await page.waitForFunction(() => window.__hp?.timing?.().navToWorldBuiltMs != null, null, { timeout: 300000 });
  const at = bytes;
  const top = [...list].sort((a, b) => b.bytes - a.bytes).slice(0, 12);
  console.log(JSON.stringify({ bytesBeforeFirstView: at, requests: list.length, top }, null, 1));
} finally {
  await browser.close();
  await served.close();
}
