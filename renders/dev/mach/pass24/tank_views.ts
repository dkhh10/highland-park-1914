// Machinery pass 24 (copy of tools/fe_checks/johnr_mach2c.ts with two tank-platform views). Renders for mach-slice2c (tank platform guard rail, pendant lamps of the John R room): three views, each in the
// colour mode and the 1914 photo mode (?photo=1), from the built viewer (dist/ui, `npm run build:ui` first or
// without --skip-build). Prints JSON with the camera-pass draw calls and triangles of the two new assets per view
// (World.drawList, sets named area.johnR.mach.mach.johnr.*) and of the whole frame. KPI figures are hidden.
//
//   npx tsx tools/fe_checks/johnr_mach2c.ts [--skip-build] [--out renders/dev/mach/slice2c]

declare const window: any;
declare const document: any;

import { mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildAndServe, launchChrome, REPO } from "../../scorer/ui/harness";
import { loadPlant } from "../../world/src/layout";
import { johnRDerived } from "../../world/src/johnR";
import { FT, PLATFORMS } from "../../world/src/chassisLayout";

const args = process.argv.slice(2);
const skipBuild = args.includes("--skip-build");
const oi = args.indexOf("--out");
const outDir = resolve(REPO, oi >= 0 ? args[oi + 1] : "build/p24/tank");
const W = 1600;
const H = 900;
const HFOV = 70;
const MASK = `.panel.kpi td, .panel.kpi .measuring, [data-testid^="inspector-live"] td, [data-testid="inspector-why"] { visibility: hidden !important; }`;

const plantRaw = JSON.parse(readFileSync(resolve(REPO, "world/layout/plant.json"), "utf8"));
const d = johnRDerived(loadPlant(plantRaw), [JSON.parse(readFileSync(resolve(REPO, "sim/params/chassis_B.json"), "utf8"))]);
/** Plant feet (X east, Y north, Z up) to world metres (x east, y up, z south). */
const w = (X: number, Y: number, Z: number): [number, number, number] => [X * FT, Z * FT, -Y * FT];
const yawTo = (a: number[], b: number[]) => Math.atan2(-(b[0] - a[0]), -(b[2] - a[2]));

const deckS = d.southEndY + PLATFORMS.tank.s[0];
const views: { name: string; p: [number, number, number]; look: [number, number, number] }[] = [
  // tank platform from the south-west, low, looking north-east along the railed south edge (as johnr_mach2c)
  { name: "tank_platform_from_south_west", p: w(772, deckS - 18, 5.4), look: w(797, deckS, 8.2) },
  // from the floor between lines 2 and 3, south of the platform, looking north-north-east up at the stock
  { name: "tank_platform_from_below_south", p: w(795, deckS - 12, 5.4), look: w(806, deckS + 1, 9.0) },
];

const served = await buildAndServe({ skipBuild });
const { browser, how } = await launchChrome();
mkdirSync(outDir, { recursive: true });
const rows: unknown[] = [];
try {
  for (const mode of ["colour", "photo1914"] as const) {
    const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    await page.goto(`${served.url}?state=B&slice=magneto&seed=1&area=johnR${mode === "photo1914" ? "&photo=1" : ""}`);
    await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready", null, { timeout: 240000, polling: 100 });
    await page.addStyleTag({ content: MASK });
    await page.waitForFunction(() => {
      const s = window.__hpArea.stats();
      return s.active === "johnR" && s.area?.loaded && s.area.assetsLoaded >= 40;
    }, null, { timeout: 240000, polling: 250 });
    let last = -1;
    for (let i = 0; i < 40; i++) {
      const n = (await page.evaluate(() => window.__hpArea.stats().area.assetsLoaded)) as number;
      if (n === last) break;
      last = n;
      await page.waitForTimeout(500);
    }
    await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
    await page.waitForTimeout(20000); // let the sim fill the lines a little
    if ((await page.evaluate(() => window.__hp.getState().time.running)) as boolean) await page.click('[data-testid="time-play"]');
    await page.evaluate(() => document.body.classList.add("render-mode"));
    const frames = (n: number) => page.evaluate(`new Promise((ok) => { let k = 0; const f = () => (++k >= ${n} ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })`);
    for (const v of views) {
      const yaw = yawTo(v.p, v.look);
      const pitch = Math.atan2(v.look[1] - v.p[1], Math.hypot(v.look[0] - v.p[0], v.look[2] - v.p[2]));
      await page.evaluate((a: any) => window.__hp.setPoseFov(a.p, a.yaw, a.pitch, a.hfov), { p: v.p, yaw, pitch, hfov: HFOV });
      await frames(40);
      await page.locator("canvas#world").screenshot({ path: resolve(outDir, `${v.name}_${mode}.png`) });
      const dl = (await page.evaluate(() => window.__hp.drawList())) as Record<string, { calls: number; triangles: number }>;
      const mine = Object.fromEntries(Object.entries(dl).filter(([k]) => (k.includes("mach.johnr") || k.includes("tank_stock") || k.includes("stock.part.model_t.tank"))));
      const frame = (await page.evaluate(() => window.__hp.render())) as { drawCalls: number; triangles: number; backend: string };
      rows.push({ mode, view: v.name, newAssets: mine, frame: { drawCalls: frame.drawCalls, triangles: frame.triangles, backend: frame.backend } });
    }
    const st = (await page.evaluate(() => window.__hpArea.stats())) as any;
    rows.push({ mode, areaStats: { hardwareInstances: st.area?.hardwareInstances, assetsLoaded: st.area?.assetsLoaded, assetBytes: st.area?.assetBytes, gaps: st.area?.gaps } });
    await page.close();
  }
  console.log(JSON.stringify({ how, outDir, rows }, null, 2));
} finally {
  await browser.close();
  await served.close();
}
