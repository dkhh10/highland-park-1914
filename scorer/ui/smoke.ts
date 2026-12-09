// Dev smoke run: loads the app, waits for ready, prints console output and saves a screenshot.
// Usage: tsx scorer/ui/smoke.ts [query] [outPng]

// Browser globals inside page.evaluate callbacks (this file is type-checked without the DOM library).
declare const window: any;
declare const document: any;

import { buildAndServe, launchChrome } from "./harness";

const query = process.argv[2] ?? "";
const out = process.argv[3] ?? "smoke.png";
const s = await buildAndServe();
const { browser, how } = await launchChrome();
console.log(how, s.url);
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
page.on("console", (m) => console.log(`[console.${m.type()}] ${m.text()}`));
page.on("pageerror", (e) => console.log(`[pageerror] ${e.message}`));
await page.goto(s.url + query);
await page.waitForFunction(() => (window as unknown as { __hp?: { getState(): { load: { phase: string } } } }).__hp?.getState().load.phase === "ready", null, { timeout: 30000 }).catch((e) => console.log("not ready", e.message));
await page.evaluate(() => (document.querySelector('[data-testid="time-speed"]') as any) && null);
await page.selectOption('[data-testid="time-speed"]', "50");
await page.click('[data-testid="time-play"]');
await page.waitForTimeout(4000);
const st = await page.evaluate(() => {
  const hp = (window as unknown as { __hp: { getState(): unknown; render(): unknown; health(): unknown; simNow(): number } }).__hp;
  return { now: hp.simNow(), render: hp.render(), health: hp.health() };
});
console.log(JSON.stringify(st));
if (process.env.SMOKE_INSPECT) {
  await page.click('[data-testid="time-play"]');
  await page.evaluate(() => window.__hp.pick("station", "magneto.B.s05"));
  await page.selectOption('[data-testid="overlay-heatmap"]', "utilisation");
  await page.check('[data-testid="overlay-labels"]');
  await page.waitForTimeout(500);
}
await page.screenshot({ path: out });
await browser.close();
await s.close();
