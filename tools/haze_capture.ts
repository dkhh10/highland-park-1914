// Lighting fit captures (light pass 12, task 3): the matched views (1914 mode, each at its
// shop_se.json flash charge) and the tour waypoints (1914 mode and colour, no flash) rendered live
// at a list of shared haze multipliers (World.diag hazeScale: multiplies both extinction layers of
// shop_se.json haze; no per-camera haze exists after pass 12). Seed 1, t 1800 s, tier high, as
// tools/flash_fit.ts. File: <view>_<mode>_h<scale>.png.
//
//   npx tsx tools/haze_capture.ts --out build/light12/haze --scales 0.5,1,2 [--views R001,W01] [--modes photo1914,colour] [--skip-build]
//
// Matched views are captured in photo1914 only; waypoints in every mode listed. Diagnostic for
// the lighting owner; read by tools/haze_fit12.ts; not a scorer input.
declare const window: any;

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { plantToWorld } from "../world/src/frame";
import { buildAndServe, launchChrome, REPO } from "../scorer/ui/harness";

const args = process.argv.slice(2);
const opt = (k: string, d: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const out = resolve(REPO, opt("--out", "build/light12/haze"));
const scales = opt("--scales", "0.5,1,2").split(",").map(Number);
const views = opt("--views", "R001,R002,R003,R004,R108,R110,R111,R112,W01,W02,W10").split(",");
const modes = opt("--modes", "photo1914,colour").split(",");
mkdirSync(out, { recursive: true });
type PlantCam = { id?: string; state: "A" | "B"; position: { X: number; Y: number; Z: number }; target: { X: number; Y: number; Z: number }; hfov_deg: number; sensorAspect?: number };
const tour = JSON.parse(readFileSync(resolve(REPO, "world/cameras/tour.json"), "utf8")).waypoints as PlantCam[];
const fileOf = (v: string, m: string, s: number) => resolve(out, `${v}_${m}_h${s}.png`);
const frames = (n: number) => `new Promise((ok) => { let n = 0; const f = () => (++n >= ${n} ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })`;

const served = await buildAndServe({ skipBuild: args.includes("--skip-build") });
const { browser } = await launchChrome();
try {
  for (const v of views) {
    const isTour = /^W\d+$/.test(v);
    const cam: PlantCam = isTour ? tour.find((w) => w.id === v)! : JSON.parse(readFileSync(resolve(REPO, "world/cameras", `${v}.json`), "utf8"));
    if (!cam) throw new Error(`${v}: no camera`);
    for (const m of isTour ? modes : ["photo1914"]) {
      const todo = scales.filter((s) => !existsSync(fileOf(v, m, s)));
      if (!todo.length) continue;
      const width = 1600, height = isTour ? 900 : Math.round(width / (cam.sensorAspect ?? 1.5));
      const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
      const q = new URLSearchParams({ state: cam.state, slice: "magneto", seed: "1", t: "1800", tier: "high", render: "1", diag: "perf" });
      if (!isTour) q.set("matched", v);
      if (m === "photo1914") q.set("photo", "1");
      await page.goto(`${served.url}?${q}`);
      await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.scene().built, null, { timeout: 180000 });
      await page.waitForFunction(() => window.__hp.simNow() >= 1800000, null, { timeout: 180000 });
      await page.evaluate(() => window.__hp.whenIdle(60000));
      if (isTour) {
        const p = plantToWorld(cam.position), t = plantToWorld(cam.target);
        const dx = t.x - p.x, dy = t.y - p.y, dz = t.z - p.z;
        const pose = { position: [p.x, p.y, p.z], yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), hfovDeg: cam.hfov_deg };
        await page.evaluate((x: typeof pose) => window.__hp.setPoseFov(x.position, x.yaw, x.pitch, x.hfovDeg), pose);
      }
      await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
      await page.waitForFunction(() => window.__hp.lighting().pendingTextures === 0, null, { timeout: 180000 });
      for (const s of todo) {
        await page.evaluate((x: number) => window.__hpDiag({ haze: true, hazeScale: x }), s);
        await page.evaluate(frames(40));
        await page.waitForFunction(() => window.__hp.lighting().settled, null, { timeout: 60000 });
        await page.evaluate(frames(4));
        const png = await page.locator("canvas#world").screenshot({ type: "png", timeout: 120000 });
        writeFileSync(fileOf(v, m, s), png);
        console.log(`${v} ${m} h${s}`);
      }
      await page.evaluate(() => window.__hpDiag({ hazeScale: null }));
      await page.close();
    }
  }
} finally {
  await browser.close();
  await served.close();
}
