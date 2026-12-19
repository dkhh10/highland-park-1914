// fe-crowd-gl2: copy of scorer/ui/render.ts that serves nothing itself (HP_URL = a served build, ports 5880-5889),
// so several builds can be rendered side by side. Also writes <name>.photo.json (lighting.photo, the fit inputs).
// Unchanged otherwise. A diagnostic: never part of a score.
// Headless render entry (world_scene.md §10; scorer.md v0.3 check 4): matched-camera images and
// the check-4c tour for the QA rounds.
//
//   npm run render -- --camera R001 --state A --t 1800 --mode photo1914 --out renders/dev/ui/
//   npm run render -- --pose x,y,z,yawRad,pitchRad[,hfovDeg] --state B --t 600 --mode colour --out renders/dev/ui/
//   npm run render -- --tour --t 1800 --mode colour --out renders/round-NN/tour/          (10 waypoints, 3840 px)
//   npm run render -- --waypoint W03 --t 1800 --mode photo1914 --out renders/dev/ui/tour/
//
// Builds and serves the app, opens it in the system Chrome through playwright-core with
// ?state&seed&t&matched&photo&render=1, waits until the scenario's assets are placed, every
// texture is decoded, the sim has reached t (paused) and the exposure has been keyed on the
// final view, then saves the canvas only. Deterministic for a fixed seed and time: the sim is
// deterministic, the view is paused, the photo grain seed is fixed (photo1914.params.json), the
// exposure comes from the paused frame. Writes <out>/<name>.png and a .json sidecar with the sim
// time, state hash, camera, the VERIFIED final pose, renderer backend, lighting (exposure, key,
// flash), draw calls and the binding's gaps, and (v0.4) the git commit of the build with
// treeClean (false when tracked files were modified) and the list of modified tracked files.
// Waypoints (world/cameras/tour.json) render with the waypoint's state, pose and hfov at
// --width 3840 by default; the final pose is checked against the file (1 mm, 1e-4 rad, 1e-3 deg).
// Options: --seed (1), --width (1600, tour 3840; height from the camera's aspect, tour 16:9),
// --tier (high), --renderer webgl2, --skip-build, --repeat N (reports whether the PNGs are identical).

declare const window: any;

import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { plantToWorld } from "../../../../../world/src/frame";
import { renderBuildInfo } from "../../../../../scorer/lib/round";
import { launchChrome, REPO } from "../../../../../scorer/ui/harness";

function arg(name: string, def: string | null = null): string | null {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && i + 1 < process.argv.length ? process.argv[i + 1] : def;
}

interface Pose {
  position: [number, number, number];
  yaw: number;
  pitch: number;
  hfovDeg: number;
}
interface Job {
  name: string;
  state: "A" | "B";
  camera: string | null;
  waypoint: string | null;
  pose: Pose | null;
  width: number;
  height: number;
}
interface PlantCam {
  id?: string;
  state: "A" | "B";
  position: { X: number; Y: number; Z: number };
  target: { X: number; Y: number; Z: number };
  hfov_deg: number;
  sensorAspect?: number;
}

/** Same formula as world/src/cameras.ts toMatched (rig: yaw about +Y, forward -Z at yaw 0). */
function poseOf(c: PlantCam): Pose {
  const p = plantToWorld(c.position);
  const t = plantToWorld(c.target);
  const dx = t.x - p.x, dy = t.y - p.y, dz = t.z - p.z;
  return { position: [p.x, p.y, p.z], yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), hfovDeg: c.hfov_deg };
}

const tSec = Number(arg("t", "0"));
const mode = arg("mode", "colour") as string;
const outDir = resolve(REPO, arg("out", "renders/dev/ui/") as string);
const seed = Number(arg("seed", "1"));
const tier = arg("tier", "high") as string;
const repeat = Math.max(1, Number(arg("repeat", "1")));
if (mode !== "photo1914" && mode !== "colour") throw new Error("--mode must be photo1914 or colour");

const jobs: Job[] = [];
const camera = arg("camera");
const poseArg = arg("pose");
const waypointArg = arg("waypoint");
const tourAll = process.argv.includes("--tour");
if (tourAll || waypointArg) {
  const tour = JSON.parse(readFileSync(resolve(REPO, "world", "cameras", "tour.json"), "utf8")) as { waypoints: PlantCam[] };
  const want = tourAll ? tour.waypoints : tour.waypoints.filter((w) => w.id === waypointArg);
  if (!want.length) throw new Error(`waypoint ${waypointArg} not in world/cameras/tour.json`);
  const width = Number(arg("width", "3840"));
  for (const w of want) jobs.push({ name: `${w.id}_${w.state}_t${tSec}_${mode}`, state: w.state, camera: null, waypoint: w.id!, pose: poseOf(w), width, height: Math.round((width * 9) / 16) });
} else {
  if (!camera && !poseArg) throw new Error("--camera R0xx, --pose x,y,z,yaw,pitch[,hfov], --waypoint W0x or --tour is required");
  const state = (arg("state", "B") as string).toUpperCase() as "A" | "B";
  if (state !== "A" && state !== "B") throw new Error("--state must be A or B");
  const width = Number(arg("width", "1600"));
  let aspect = 1.5;
  if (camera) {
    const cf = JSON.parse(readFileSync(resolve(REPO, "world", "cameras", `${camera}.json`), "utf8")) as { sensorAspect?: number; state?: string };
    aspect = cf.sensorAspect ?? 1.5;
    if (cf.state && cf.state !== state) console.warn(`note: camera ${camera} was estimated for state ${cf.state}; rendering state ${state}`);
  }
  let pose: Pose | null = null;
  if (poseArg) {
    const [x, y, z, yaw, pitch, hfov] = poseArg.split(",").map(Number);
    pose = { position: [x, y, z], yaw, pitch, hfovDeg: Number.isFinite(hfov) ? hfov : NaN };
  }
  jobs.push({ name: `${camera ?? "pose"}_${state}_t${tSec}_${mode}`, state, camera, waypoint: null, pose, width, height: Math.round(width / aspect) });
}

// The build that rendered (scorer v0.4, QA round 05 N4.6): commit and whether tracked files were modified.
const build = renderBuildInfo(REPO);
if (!build.treeClean) console.warn(`note: tracked files are modified (${build.modifiedTracked.slice(0, 5).join(", ")}${build.modifiedTracked.length > 5 ? ", ..." : ""}); the sidecars record treeClean: false`);

const served = { url: process.env.HP_URL as string, close: async () => undefined };
if (!served.url) throw new Error("HP_URL (a served build) is required");
const { browser, how } = await launchChrome();
mkdirSync(outDir, { recursive: true });
const angDiff = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
try {
  for (const job of jobs) {
    const hashes: string[] = [];
    let meta: Record<string, unknown> = {};
    for (let r = 0; r < repeat; r++) {
      const page = await browser.newPage({ viewport: { width: job.width, height: job.height }, deviceScaleFactor: 1 });
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      const q = new URLSearchParams({ state: job.state, slice: "magneto", seed: String(seed), t: String(tSec), tier, render: "1" });
      if (job.camera) q.set("matched", job.camera);
      if (mode === "photo1914") q.set("photo", "1");
      if (arg("renderer")) q.set("renderer", arg("renderer") as string);
      if (arg("probe")) q.set("diag", "perf");
      await page.goto(`${served.url}?${q}`);
      await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.scene().built, null, { timeout: 180000 });
      await page.waitForFunction((t: number) => window.__hp.simNow() >= t, tSec * 1000, { timeout: 180000 });
      await page.evaluate(() => window.__hp.whenIdle(60000));
      const p = job.pose;
      if (p) {
        if (Number.isFinite(p.hfovDeg)) await page.evaluate((x: Pose) => window.__hp.setPoseFov(x.position, x.yaw, x.pitch, x.hfovDeg), p);
        else await page.evaluate((x: Pose) => window.__hp.teleport(x.position, x.yaw, x.pitch), p);
      }
      // Every texture decoded, then frames until the exposure has been keyed twice on this view.
      // (Strings, not functions: tsx would inject its __name helper into a named inner function.)
      // Progressive load (world.ts loadStage): unit stages, full lightmaps, dressing and worker bodies all in.
      await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
      await page.waitForFunction(() => window.__hp.lighting().pendingTextures === 0, null, { timeout: 180000 });
      await page.evaluate("new Promise((ok) => { let n = 0; const f = () => (++n >= 40 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })");
      await page.waitForFunction(() => window.__hp.lighting().settled, null, { timeout: 60000 });
      await page.evaluate("new Promise((ok) => { let n = 0; const f = () => (++n >= 4 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })");
      // The final pose must be the camera file's (QA round 04, C1) or the waypoint's.
      const checkPose = async (when: string) => {
        const cp = (await page.evaluate(() => window.__hp.cameraPose())) as { mode: string; position: number[]; yaw: number; pitch: number; hfovDeg: number | null; matched: { id: string; position: number[]; yaw: number; pitch: number; hfovDeg: number } | null };
        let want: Pose | null = null;
        if (job.camera) {
          const m = cp.matched;
          if (cp.mode !== "matched" || !m || m.id !== job.camera) throw new Error(`render ${job.name}: camera ${when} the screenshot is not ${job.camera}: mode ${cp.mode}, matched ${m?.id ?? "none"}`);
          want = { position: m.position as [number, number, number], yaw: m.yaw, pitch: m.pitch, hfovDeg: m.hfovDeg };
        } else if (job.waypoint) want = job.pose;
        if (want) {
          const dPos = Math.hypot(cp.position[0] - want.position[0], cp.position[1] - want.position[1], cp.position[2] - want.position[2]);
          const dAng = Math.max(angDiff(cp.yaw, want.yaw), Math.abs(cp.pitch - want.pitch));
          const dFov = cp.hfovDeg !== null ? Math.abs(cp.hfovDeg - want.hfovDeg) : Infinity;
          if (dPos > 1e-3 || dAng > 1e-4 || dFov > 1e-3) throw new Error(`render ${job.name}: camera pose ${when} the screenshot differs: |dp| ${dPos.toFixed(4)} m, |dang| ${dAng.toFixed(5)} rad, |dfov| ${dFov.toFixed(4)} deg`);
        }
        return cp;
      };
      if (arg("probe")) {
        // --probe N: readback every N frames, then 30 samples of the key at 150 ms (a static, paused view).
        await page.evaluate((n: number) => window.__hpReadbackEvery(n), Number(arg("probe")));
        const rows: unknown[] = [];
        for (let k = 0; k < 30; k++) {
          await page.waitForTimeout(150);
          rows.push(await page.evaluate("(() => { const l = window.__hp.lighting(); const g = globalThis.__hpKeyGrid; let s = 0; if (g) for (let i = 1; i < g.length; i += 4) s += g[i]; return { rb: l.key.readbacks, exp: l.photo.exposure, fitHi: l.photo.fitHi, lumLo: l.photo.lumLo, lumHi: l.photo.lumHi, gridSum: s }; })()"));
        }
        mkdirSync(outDir, { recursive: true });
        writeFileSync(resolve(outDir, `${job.name}.probe.json`), JSON.stringify(rows, null, 1));
        await page.evaluate(() => window.__hpReadbackEvery(null));
      }
      await checkPose("before");
      const litPre = await page.evaluate(() => window.__hp.lighting());
      const gridPre = await page.evaluate("(() => { const g = globalThis.__hpKeyGrid; return g ? Array.from(g) : null; })()");
      const frameAt = await page.evaluate("performance.now()");
      const png = await page.locator("canvas#world").screenshot({ type: "png" });
      const poseAfter = await checkPose("after");
      const h = createHash("sha256").update(png).digest("hex");
      hashes.push(h);
      if (r === 0) {
        writeFileSync(resolve(outDir, `${job.name}.png`), png);
        const grid = await page.evaluate("(() => { const g = globalThis.__hpKeyGrid; return g ? Array.from(g) : null; })()");
        if (grid) writeFileSync(resolve(outDir, `${job.name}.grid.json`), JSON.stringify(grid));
        if (gridPre) writeFileSync(resolve(outDir, `${job.name}.gridpre.json`), JSON.stringify(gridPre));
        writeFileSync(resolve(outDir, `${job.name}.pre.json`), JSON.stringify({ frameAt, lighting: litPre }, null, 1));
        const info = await page.evaluate(() => ({ now: window.__hp.simNow(), render: window.__hp.render(), scene: window.__hp.scene(), cam: window.__hp.getState().camera, lighting: window.__hp.lighting() }));
        const stateHash = await page.evaluate(() => window.__hp.stateHash());
        const sc = info.scene as { gaps: string[]; assetErrors: string[]; units: number; workers: number; unitStages: Record<string, number>; crowd?: unknown; bindingMismatches?: string[]; cameraPass?: unknown; materials?: unknown };
        meta = {
          camera: job.camera, waypoint: job.waypoint, pose: job.pose, state: job.state, seed, tSec, mode, width: job.width, height: job.height, tier, browser: how,
          commit: build.commit, treeClean: build.treeClean, modifiedTracked: build.modifiedTracked,
          simNowMs: info.now, stateHash, renderer: info.render, cameraState: info.cam, cameraPose: poseAfter, cameraPoseVerified: !!(job.camera || job.waypoint),
          lighting: info.lighting,
          units: sc.units, workers: sc.workers, unitStages: sc.unitStages, gaps: sc.gaps, assetErrors: sc.assetErrors, pageErrors: errors,
          crowd: sc.crowd ?? null, bindingMismatches: sc.bindingMismatches ?? [], cameraPass: sc.cameraPass ?? null, materials: sc.materials ?? null,
          pngSha256: h,
        };
      }
      await page.close();
    }
    meta.repeats = repeat;
    meta.identicalAcrossRepeats = hashes.every((x) => x === hashes[0]);
    writeFileSync(resolve(outDir, `${job.name}.json`), JSON.stringify(meta, null, 2) + "\n");
    console.log(`${resolve(outDir, `${job.name}.png`)}  (${job.width}x${job.height}, sim t = ${meta.simNowMs} ms, hash ${meta.stateHash}${repeat > 1 ? `, identical over ${repeat} renders: ${meta.identicalAcrossRepeats}` : ""})`);
  }
} finally {
  await browser.close();
  await served.close();
}
