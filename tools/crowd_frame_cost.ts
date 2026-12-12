// Frame cost of the near crowd's cloth atlas (crowd r13): loads a matched camera or a tour waypoint
// as scorer/ui/render.ts does (same seed, time and load waits, high tier), once with ?clothatlas=0
// (no atlas sample) and once with the atlas, lets 360 frames run, and prints the median CPU ms of
// the frame callback (__hp.frameWork), the median frame interval (__hp.frameTimes) and the draw calls.
// A diagnostic, never part of a score; headless Chrome on this machine, so the GPU cost shows only
// as far as it holds back the frame interval.
//
//   npx tsx tools/crowd_frame_cost.ts --camera R001 --state A [--skip-build]
//   npx tsx tools/crowd_frame_cost.ts --waypoint W02 --skip-build

declare const window: any;

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { plantToWorld } from "../world/src/frame";
import { buildAndServe, launchChrome, REPO } from "../scorer/ui/harness";

function arg(name: string, def: string | null = null): string | null {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && i + 1 < process.argv.length ? process.argv[i + 1] : def;
}
interface PlantCam { state: "A" | "B"; position: { X: number; Y: number; Z: number }; target: { X: number; Y: number; Z: number }; hfov_deg: number }

const tSec = Number(arg("t", "1800"));
const camera = arg("camera");
const wp = arg("waypoint");
let state = (arg("state", "A") as string).toUpperCase() as "A" | "B";
const width = Number(arg("width", "1600"));
let height = Math.round(width / 1.5);
let pose: { position: [number, number, number]; yaw: number; pitch: number; hfovDeg: number } | null = null;
if (wp) {
  const tour = JSON.parse(readFileSync(resolve(REPO, "world", "cameras", "tour.json"), "utf8")) as { waypoints: (PlantCam & { id: string })[] };
  const w = tour.waypoints.find((x) => x.id === wp);
  if (!w) throw new Error(`waypoint ${wp} not found`);
  state = w.state;
  const p = plantToWorld(w.position), t = plantToWorld(w.target);
  const dx = t.x - p.x, dy = t.y - p.y, dz = t.z - p.z;
  pose = { position: [p.x, p.y, p.z], yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), hfovDeg: w.hfov_deg };
  height = Math.round((width * 9) / 16);
} else if (!camera) throw new Error("--camera or --waypoint required");

const med = (a: number[]) => { const s = a.filter((x) => x > 0).sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const served = await buildAndServe({ skipBuild: process.argv.includes("--skip-build") });
const { browser } = await launchChrome();
try {
  for (const atlas of ["0", "1", "0", "1"]) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    const q = new URLSearchParams({ state, slice: "magneto", seed: "1", t: String(tSec), tier: "high", render: "1", clothatlas: atlas });
    if (camera) q.set("matched", camera);
    await page.goto(`${served.url}?${q}`);
    await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.scene().built, null, { timeout: 180000 });
    await page.waitForFunction((t: number) => window.__hp.simNow() >= t, tSec * 1000, { timeout: 180000 });
    await page.evaluate(() => window.__hp.whenIdle(60000));
    if (pose) await page.evaluate((x: typeof pose) => window.__hp.setPoseFov(x!.position, x!.yaw, x!.pitch, x!.hfovDeg), pose);
    await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
    await page.waitForFunction(() => window.__hp.lighting().pendingTextures === 0, null, { timeout: 180000 });
    await page.evaluate("new Promise((ok) => { let n = 0; const f = () => (++n >= 360 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })");
    const r = (await page.evaluate(() => ({ work: window.__hp.frameWork(), times: window.__hp.frameTimes(), render: window.__hp.render() }))) as { work: number[]; times: number[]; render: { drawCalls: number; triangles: number } };
    console.log(JSON.stringify({ view: camera ?? wp, clothatlas: atlas, frames: r.work.length, medianCpuMs: +med(r.work.slice(-300)).toFixed(3), medianFrameMs: +med(r.times.slice(-300)).toFixed(3), drawCalls: r.render.drawCalls, triangles: r.render.triangles }));
    await page.close();
  }
} finally {
  await browser.close();
  await served.close();
}
