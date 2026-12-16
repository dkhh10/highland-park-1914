// Light pass 33: why does the page not reach "ready" in this tree? Console errors, failed requests, load state.
//   npx tsx build/p33/loadprobe.ts [--skip-build]
declare const window: any;
import { buildAndServe, launchChrome } from "../../scorer/ui/harness";
const served = await buildAndServe({ skipBuild: process.argv.includes("--skip-build") });
const { browser } = await launchChrome();
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
  page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") console.log("console", m.type(), m.text().slice(0, 300)); });
  page.on("pageerror", (e) => console.log("pageerror", e.message.slice(0, 300)));
  page.on("requestfailed", (r) => console.log("requestfailed", r.url().slice(-120), r.failure()?.errorText));
  page.on("response", (r) => { if (r.status() >= 400) console.log("http", r.status(), r.url().slice(-120)); });
  await page.goto(`${served.url}?state=A&slice=magneto&seed=1&t=1800&tier=high&render=1&matched=R001`);
  for (let i = 0; i < 24; i++) {
    await page.waitForTimeout(5000);
    const s = await page.evaluate(() => { const h = window.__hp; if (!h) return "no __hp"; const st = h.getState(); return JSON.stringify({ load: st.load, built: h.scene?.().built }); });
    console.log(i * 5 + 5, "s", s.slice(0, 400));
    if (s.includes('"phase":"ready"') && s.includes('"built":true')) break;
  }
} finally {
  await browser.close();
  await served.close();
}
process.exit(0);
