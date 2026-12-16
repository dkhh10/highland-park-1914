// D171 E: per URL, whether the page is a secure context, whether navigator.gpu exists, and which backend the
// app reports once built (Chrome headless; an HTTPS certificate error is passed over as a user would tap through).
// Usage: tsx secure_probe.ts <out.json> <url>...
import { writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
declare const window: any;
const [out, ...urls] = process.argv.slice(2);
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist"] });
const res: unknown[] = [];
try {
  for (const url of urls) {
    const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 800, height: 600 } });
    const page = await ctx.newPage();
    await page.goto(url);
    const early = await page.evaluate(() => ({ isSecureContext: window.isSecureContext, gpu: "gpu" in navigator && !!(navigator as any).gpu }));
    let backend: unknown = null;
    try {
      await page.waitForFunction(() => window.__hp?.render?.()?.backend, null, { timeout: 120000 });
      backend = await page.evaluate(() => window.__hp.render().backend);
    } catch (e) {
      backend = `not reported: ${(e as Error).message.split("\n")[0]}`;
    }
    res.push({ url, ...early, backend });
    console.log(JSON.stringify(res[res.length - 1]));
    await ctx.close();
  }
} finally {
  await browser.close();
}
writeFileSync(out, JSON.stringify(res, null, 2) + "\n");
