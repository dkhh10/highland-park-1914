// Light pass 35a, K2: what the R111 near man's shirt pixels actually carry at run time.
// Same view, seed, time and tier as rt34.ts (light pass 34). Serves nothing itself: HP_URL = a build of
// this branch (the ?crowddiag switch is in crowd.ts). Four page loads:
//   who     ?diag=who            nearest men (id, body, position), crowd's own record
//   real    ?diag=perf           men_f0 / men_f1 (flash x FS) and bare_f0 / bare_f1: flash term with the real albedo
//   white   ?crowddiag=white     men lit with albedo 1: flash term = E/pi on the man (white_f0 / white_f1)
//   albedo  ?crowddiag=albedo    lightTest albedo (raw post): final albedo^(1/2.2) of men and bound materials
// PNG captures in colour mode at the held exposure (inverted offline through the colour curve, ratiomap.py inv).
//   HP_URL=http://127.0.0.1:5498/ npx tsx build/p35a/rt35k2.ts [--fs 0.1] [--out build/p35a/k2]
declare const window: any;
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { launchChrome, REPO } from "../../../../../scorer/ui/harness";

const args = process.argv.slice(2);
const opt = (k: string, d: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const FS = Number(opt("--fs", "0.1"));
const outDir = resolve(REPO, opt("--out", "build/p35a/k2"));
mkdirSync(outDir, { recursive: true });
const URL0 = process.env.HP_URL!;
const cf = JSON.parse(readFileSync(resolve(REPO, "world/cameras/R111.json"), "utf8"));
const width = 1280, height = Math.round(width / (cf.sensorAspect ?? 1.5));
const frames = (n: number) => `new Promise((ok) => { let n = 0; const f = () => (++n >= ${n} ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })`;
const out: any = { width, height, fs: FS };
const { browser } = await launchChrome();
async function open(extra: Record<string, string>) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  const q = new URLSearchParams({ state: "B", slice: "magneto", seed: "1", t: "1800", tier: "high", render: "1", matched: "R111", ...extra });
  await page.goto(`${URL0}?${q}`);
  await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.scene().built, null, { timeout: 180000 });
  await page.waitForFunction(() => window.__hp.simNow() >= 1800000, null, { timeout: 180000 });
  await page.evaluate(() => window.__hp.whenIdle(60000));
  await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
  await page.waitForFunction(() => window.__hp.lighting().pendingTextures === 0, null, { timeout: 180000 });
  await page.evaluate(frames(40));
  await page.waitForFunction(() => window.__hp.lighting().settled, null, { timeout: 60000 });
  await page.evaluate(frames(4));
  return page;
}
const shot = async (page: any, name: string, d: object | null) => {
  if (d) await page.evaluate((x: object) => window.__hpDiag(x), d);
  await page.evaluate(frames(12));
  writeFileSync(resolve(outDir, `R111_${name}.png`), await page.locator("canvas#world").screenshot({ type: "png", timeout: 120000 }));
};
try {
  {
    const page = await open({ diag: "who" });
    out.who = (await page.evaluate(() => window.__hpCrowdWho())) as any[];
    out.who = out.who.filter((m: any) => m.pelvis[2] < 1 && m.pelvis[0] > -0.1 && m.pelvis[0] < 1.1 && m.pelvis[1] > -0.2 && m.pelvis[1] < 1.3).sort((a: any, b: any) => a.d - b.d).slice(0, 5);
    await page.close();
  }
  for (const mode of ["real", "white"] as const) {
    const page = await open(mode === "white" ? { diag: "perf", crowddiag: "white" } : { diag: "perf" });
    await page.evaluate(() => window.__hpReadbackEvery(0));
    const L0 = (await page.evaluate(() => window.__hp.lighting())) as any;
    out[mode] = { exposure: L0.exposure, lighting: L0 };
    const p = mode === "white" ? "white" : "men";
    await shot(page, `${p}_f0`, { crowd: true, flow: true, flashScale: 0, haze: true, gtao: true });
    await shot(page, `${p}_f1`, { crowd: true, flow: true, flashScale: FS });
    // the same frames without the haze and GTAO (the man's own radiance, no veil or screen-space AO)
    await shot(page, `${p}_f0_clean`, { flashScale: 0, haze: false, gtao: false });
    await shot(page, `${p}_f1_clean`, { flashScale: FS });
    if (mode === "real") {
      await shot(page, "bare_f0_clean", { crowd: false, flow: false, flashScale: 0 });
      await shot(page, "bare_f1_clean", { flashScale: FS });
      await page.evaluate((x: object) => window.__hpDiag(x), { crowd: true, flow: true, flashScale: 1, haze: true, gtao: true });
      await page.evaluate(frames(4));
      out.flash = await page.evaluate(`(() => { const lit = window.__hpLit; const f = (l) => (l && l.visible ? { type: l.type, intensity: l.intensity, decay: l.decay, distance: l.distance, angle: l.angle, position: [l.matrixWorld.elements[12], l.matrixWorld.elements[13], l.matrixWorld.elements[14]] } : null); return { flash: f(lit.flash), flashShadow: f(lit.flashShadow), flashSpot: f(lit.flashSpot) }; })()`);
      out.cameraPose = await page.evaluate(() => window.__hp.cameraPose());
    }
    await page.close();
  }
  {
    const page = await open({ diag: "perf", crowddiag: "albedo" });
    await page.evaluate(() => window.__hpReadbackEvery(0));
    await page.evaluate(() => window.__hp.lightTest({ bakedOnly: false, albedo: true }));
    await page.evaluate(frames(12));
    writeFileSync(resolve(outDir, "R111_albedo.png"), await page.locator("canvas#world").screenshot({ type: "png", timeout: 120000 }));
    await page.close();
  }
} finally {
  await browser.close();
}
writeFileSync(resolve(outDir, "R111_k2.json"), JSON.stringify(out, null, 1) + "\n");
console.log("rt35k2 done exposure", out.real?.exposure, out.white?.exposure, "who", JSON.stringify(out.who?.map((m: any) => ({ id: m.id, body: m.body, d: m.d }))), "flash", JSON.stringify(out.flash));
