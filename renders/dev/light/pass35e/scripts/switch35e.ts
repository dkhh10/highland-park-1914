// Light pass 35e: State A <-> B switch test of the per-state floor-line atlas in the browser. At R111's pose (inside the
// line rect), high tier: load in B, read lighting().floorLine and the decoded baked light (lit.ts debug 2) of the
// floor; click the state switch to A, wait until A's atlas is bound and the load is complete, read again; switch back
// to B; then a fresh load in A. Passes if every bound atlas is the active state's, the switched-to A equals the fresh
// A (and the switched-back B the first B) on the floor inside the rect, A differs from B there, and the console
// shows no error.  HP_URL=http://127.0.0.1:<port>/ npx tsx renders/dev/light/pass35e/scripts/switch35e.ts [--out build/p35e/switch]
declare const window: any;
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { launchChrome, REPO } from "../../../../../scorer/ui/harness";
import { plantToWorld } from "../../../../../world/src/frame";

const args = process.argv.slice(2);
const outDir = resolve(REPO, args.includes("--out") ? args[args.indexOf("--out") + 1] : "build/p35e/switch");
mkdirSync(outDir, { recursive: true });
const url = process.env.HP_URL!;
const W = 1280, H = 883;
// R111's camera (world/cameras/R111.json) as a free pose, re-applied before every capture (no matched mode, which
// holds the photograph's state)
const cf = JSON.parse(readFileSync(resolve(REPO, "world/cameras/R111.json"), "utf8"));
const P0 = plantToWorld(cf.position), T0 = plantToWorld(cf.target);
const dx = T0.x - P0.x, dy = T0.y - P0.y, dz = T0.z - P0.z;
const pose = { position: [P0.x, P0.y, P0.z], yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), hfovDeg: cf.hfov_deg };
const frames = (n: number) => `new Promise((ok) => { let n = 0; const f = () => (++n >= ${n} ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })`;
const { browser } = await launchChrome();
const report: any = { checks: [] as { name: string; ok: boolean; detail: string }[] };
const check = (name: string, ok: boolean, detail: string) => { report.checks.push({ name, ok, detail }); console.log(ok ? "PASS" : "FAIL", name, detail); };

async function open(state: "A" | "B") {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const errors: string[] = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push(String(e)));
  const q = new URLSearchParams({ state, slice: "magneto", seed: "1", t: "1800", tier: "high", diag: "perf" });
  await page.goto(`${url}?${q}`);
  await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.scene().built, null, { timeout: 180000 });
  await page.waitForFunction(() => window.__hp.simNow() >= 1800000, null, { timeout: 180000 });
  return { page, errors };
}
async function settle(page: any, state: string) {
  try {
    await page.waitForFunction((s: string) => { const l = window.__hp.lighting(); return l.loadStage === "complete" && l.floorLine?.state === s && l.floorLine?.stage === "full"; }, state, { timeout: 240000, polling: 250 });
  } catch (e) {
    const d = await page.evaluate(() => { const l = window.__hp.lighting(); const g = window.__hp.getState(); return { loadStage: l.loadStage, floorLine: l.floorLine, lightmaps: l.lightmaps, errors: l.errors, scenario: g.scenario?.state, load: g.load }; });
    console.log("settle timeout", state, JSON.stringify(d).slice(0, 1500));
    throw e;
  }
  await page.evaluate(frames(30));
}
async function shotL(page: any, name: string): Promise<Buffer> {
  await page.evaluate((x: any) => window.__hp.setPoseFov(x.position, x.yaw, x.pitch, x.hfovDeg), pose);
  await page.evaluate(frames(20));
  await page.click('[data-testid="ui-hide"]');
  await page.evaluate(() => window.__hpDiag({ crowd: false, flow: false, haze: false, flashScale: 0 }));
  await page.evaluate(() => window.__hp.lightTest({ bakedOnly: false, bakedL: true }));
  await page.evaluate(frames(12));
  const png = await page.locator("canvas#world").screenshot({ type: "png" });
  writeFileSync(resolve(outDir, `${name}.png`), png);
  await page.evaluate(() => window.__hp.lightTest({ bakedOnly: false }));
  await page.evaluate(() => window.__hpDiag({ crowd: true, flow: true, haze: true, flashScale: 1 }));
  await page.keyboard.press("u");
  await page.waitForSelector('[data-testid="state-switch"]', { state: "visible", timeout: 10000 });
  return png;
}
try {
  const { page, errors } = await open("B");
  await settle(page, "B");
  report.B0 = await page.evaluate(() => window.__hp.lighting().floorLine);
  await shotL(page, "B_first");
  const t0 = Date.now();
  await page.click('[data-testid="state-switch"]');
  await page.waitForFunction(() => window.__hp.getState().scenario?.state === "A" || window.__hp.lighting().floorLine?.state === "A", null, { timeout: 120000 }).catch(() => {});
  report.afterClick = await page.evaluate(() => window.__hp.lighting().floorLine);
  await settle(page, "A");
  report.switchToAFullMs = Date.now() - t0;
  report.A1 = await page.evaluate(() => window.__hp.lighting().floorLine);
  await shotL(page, "A_switched");
  await page.click('[data-testid="state-switch"]');
  await settle(page, "B");
  report.B2 = await page.evaluate(() => window.__hp.lighting().floorLine);
  await shotL(page, "B_back");
  report.errors1 = errors;
  await page.close();
  const fresh = await open("A");
  await settle(fresh.page, "A");
  report.Afresh = await fresh.page.evaluate(() => window.__hp.lighting().floorLine);
  await shotL(fresh.page, "A_fresh");
  report.errors2 = fresh.errors;
  await fresh.page.close();
} finally {
  await browser.close();
}
check("B bound after load", report.B0?.state === "B" && report.B0?.stage === "full", JSON.stringify(report.B0));
check("right after the click no B atlas is bound in A", !report.afterClick || report.afterClick.state === "A", JSON.stringify(report.afterClick));
check("A bound after the switch", report.A1?.state === "A" && report.A1?.stage === "full", JSON.stringify(report.A1));
check("B bound after switching back", report.B2?.state === "B" && report.B2?.stage === "full", JSON.stringify(report.B2));
check("no console errors", report.errors1.length + report.errors2.length === 0, JSON.stringify([...report.errors1, ...report.errors2]).slice(0, 400));
writeFileSync(resolve(outDir, "switch.json"), JSON.stringify(report, null, 1));
console.log("switch35e done; image comparison: blender python cmp_switch.py", outDir);
