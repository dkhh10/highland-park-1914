// Smoke test of the on-device performance run (`?perf=1`, docs/qa/phone_run.md) on localhost:
// loads the production bundle in a phone-sized viewport, waits for the result code and prints it.
// Not a measurement of anything: it only proves the mode runs to the end and shows its code.
//
// Usage: npx tsx scorer/ui/perf_run_smoke.ts [--skip-build] [--seconds 8]

import { buildAndServe, launchChrome } from "./harness";

declare const window: any;

const args = process.argv.slice(2);
const secs = Number(args.includes("--seconds") ? args[args.indexOf("--seconds") + 1] : 8);
const served = await buildAndServe({ skipBuild: args.includes("--skip-build") });
const { browser } = await launchChrome();
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto(`${served.url}?perf=1&perfSeconds=${secs}`);
  await page.waitForSelector('[data-testid="perf-code"]', { timeout: 300000 });
  console.log(await page.textContent('[data-testid="perf-code"]'));
  console.log(JSON.stringify(await page.evaluate(() => window.__hpPerfResult), null, 1));
  await ctx.close();
} finally {
  await browser.close();
  await served.close();
}
