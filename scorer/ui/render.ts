// Headless render entry (world_scene.md §10): matched-camera images for the QA rounds.
//
//   npm run render -- --camera R001 --state A --t 1800 --mode photo1914 --out renders/dev/ui/
//   npm run render -- --pose x,y,z,yawRad,pitchRad[,hfovDeg] --state B --t 600 --mode colour --out renders/dev/ui/
//
// Builds and serves the app, opens it in the system Chrome through playwright-core with
// ?state&seed&t&matched&photo&render=1, waits until the scenario's assets are placed and the sim
// has reached t (paused), then saves the canvas only. Deterministic for a fixed seed and time:
// the sim is deterministic, the view is paused (no wall-clock interpolation), the photo grain
// seed is fixed (= seed). Writes <out>/<camera>_<state>_t<t>_<mode>.png and a .json sidecar with
// the sim time, state hash, camera, renderer backend, draw calls and the binding's gaps.
// Options: --seed (1), --width (1600; height from the camera's sensor aspect), --tier (high),
// --renderer webgl2, --skip-build, --repeat N (renders N times and reports whether the PNGs are identical).

declare const window: any;
declare const document: any;

import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildAndServe, launchChrome, REPO } from "./harness";

function arg(name: string, def: string | null = null): string | null {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && i + 1 < process.argv.length ? process.argv[i + 1] : def;
}

const camera = arg("camera");
const pose = arg("pose");
const state = (arg("state", "B") as string).toUpperCase();
const tSec = Number(arg("t", "0"));
const mode = arg("mode", "colour") as string;
const outDir = resolve(REPO, arg("out", "renders/dev/ui/") as string);
const seed = Number(arg("seed", "1"));
const width = Number(arg("width", "1600"));
const tier = arg("tier", "high") as string;
const repeat = Math.max(1, Number(arg("repeat", "1")));
if (!camera && !pose) throw new Error("--camera R0xx or --pose x,y,z,yaw,pitch[,hfov] is required");
if (mode !== "photo1914" && mode !== "colour") throw new Error("--mode must be photo1914 or colour");
if (state !== "A" && state !== "B") throw new Error("--state must be A or B");

let aspect = 1.5;
if (camera) {
  const cf = JSON.parse(readFileSync(resolve(REPO, "world", "cameras", `${camera}.json`), "utf8")) as { sensorAspect?: number; state?: string };
  aspect = cf.sensorAspect ?? 1.5;
  if (cf.state && cf.state !== state) console.warn(`note: camera ${camera} was estimated for state ${cf.state}; rendering state ${state}`);
}
const height = Math.round(width / aspect);

const served = await buildAndServe({ skipBuild: process.argv.includes("--skip-build") });
const { browser, how } = await launchChrome();
const hashes: string[] = [];
let meta: Record<string, unknown> = {};
const name = `${camera ?? "pose"}_${state}_t${tSec}_${mode}`;
mkdirSync(outDir, { recursive: true });
try {
  for (let r = 0; r < repeat; r++) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    const q = new URLSearchParams({ state, slice: "magneto", seed: String(seed), t: String(tSec), tier, render: "1" });
    if (camera) q.set("matched", camera);
    if (mode === "photo1914") q.set("photo", "1");
    if (arg("renderer")) q.set("renderer", arg("renderer") as string);
    await page.goto(`${served.url}?${q}`);
    await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.scene().built, null, { timeout: 120000 });
    await page.waitForFunction((t: number) => window.__hp.simNow() >= t, tSec * 1000, { timeout: 120000 });
    await page.evaluate(() => window.__hp.whenIdle(60000));
    if (pose) {
      const [x, y, z, yaw, pitch] = pose.split(",").map(Number);
      await page.evaluate((p: number[]) => window.__hp.teleport([p[0], p[1], p[2]], p[3], p[4]), [x, y, z, yaw, pitch]);
    }
    // Let pending GPU uploads settle: a few frames after the last state change.
    // (A string, not a function: tsx would inject its __name helper into a named inner function.)
    await page.evaluate("new Promise((ok) => { let n = 0; const f = () => (++n >= 12 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })");
    const png = await page.locator("canvas#world").screenshot({ type: "png" });
    const h = createHash("sha256").update(png).digest("hex");
    hashes.push(h);
    if (r === 0) {
      writeFileSync(resolve(outDir, `${name}.png`), png);
      const info = await page.evaluate(() => ({ now: window.__hp.simNow(), render: window.__hp.render(), scene: window.__hp.scene(), cam: window.__hp.getState().camera }));
      const stateHash = await page.evaluate(() => window.__hp.stateHash());
      const sc = info.scene as { gaps: string[]; assetErrors: string[]; units: number; workers: number; unitStages: Record<string, number> };
      meta = {
        camera, pose, state, seed, tSec, mode, width, height, tier, browser: how,
        simNowMs: info.now, stateHash, renderer: info.render, cameraState: info.cam,
        units: sc.units, workers: sc.workers, unitStages: sc.unitStages, gaps: sc.gaps, assetErrors: sc.assetErrors, pageErrors: errors,
        pngSha256: h,
      };
    }
    await page.close();
  }
  meta.repeats = repeat;
  meta.identicalAcrossRepeats = hashes.every((x) => x === hashes[0]);
  writeFileSync(resolve(outDir, `${name}.json`), JSON.stringify(meta, null, 2) + "\n");
  console.log(`${resolve(outDir, `${name}.png`)}  (${width}x${height}, sim t = ${meta.simNowMs} ms, hash ${meta.stateHash}${repeat > 1 ? `, identical over ${repeat} renders: ${meta.identicalAcrossRepeats}` : ""})`);
} finally {
  await browser.close();
  await served.close();
}
