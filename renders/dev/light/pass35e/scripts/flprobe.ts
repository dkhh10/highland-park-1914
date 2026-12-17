// Light pass 35e: what floor-line atlas is bound in the matched-camera capture configuration (rt35d / lmdiag35d URL).
declare const window: any;
import { launchChrome } from "../../../../../scorer/ui/harness";
const url = process.env.HP_URL!;
const { browser } = await launchChrome();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 883 } });
  const errs: string[] = []; page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") errs.push(m.text()); });
  const q = new URLSearchParams({ state: "B", slice: "magneto", seed: "1", t: "1800", tier: "high", render: "1", diag: "perf", floorterms: "1", matched: "R111" });
  await page.goto(`${url}?${q}`);
  await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.scene().built, null, { timeout: 180000 });
  for (let i = 0; i < 12; i++) {
    const l = await page.evaluate(() => { const l = window.__hp.lighting(); return { stage: l.loadStage, fl: l.floorLine, lm: l.lightmaps, bake: l.bake?.status, tier: window.__hp.getState().settings?.tier }; });
    console.log(JSON.stringify(l));
    if (l.stage === "complete") break;
    await page.waitForTimeout(10000);
  }
  const { writeFileSync, mkdirSync } = await import("node:fs");
  mkdirSync("build/p35e/flprobe", { recursive: true });
  await page.evaluate(() => window.__hpDiag({ crowd: false, flow: false, haze: false, flashScale: 0 }));
  for (const [nm, o] of [["normal", { floorLineDebug: 0 }], ["tex", { floorLineDebug: 1 }], ["w", { floorLineDebug: 2 }], ["off", { floorLineDebug: 0, floorLineW: 0 }]] as const) {
    await page.evaluate((x: object) => window.__hpDiag(x), o);
    await page.evaluate(() => window.__hp.lightTest({ bakedOnly: false, bakedL: true }));
    await page.evaluate("new Promise((ok) => { let n = 0; const f = () => (++n >= 12 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })");
    writeFileSync(`build/p35e/flprobe/R111_${nm}.png`, await page.locator("canvas#world").screenshot({ type: "png" }));
  }
  console.log("warnings/errors:", errs.filter((e) => /floor|lightmap|light/i.test(e)).slice(0, 10));
} finally { await browser.close(); }
