// Light pass 14: frame cost of the occluder term, as tools/crowd_frame_cost.ts measures (median CPU
// ms of the frame callback __hp.frameWork, median frame interval, draw calls), on one page load,
// alternating occluders off / on (World.diag occluders) in blocks of 300 frames. Headless Chrome.
//   npx tsx build/bake17/frame_cost.ts --url http://127.0.0.1:5487/ --camera R001 --state A
//   npx tsx build/bake17/frame_cost.ts --url ... --waypoint W02
declare const window: any;
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { plantToWorld } from "../../world/src/frame";
import { launchChrome, REPO } from "../../scorer/ui/harness";

const arg = (n: string, d: string | null = null) => {
  const i = process.argv.indexOf(`--${n}`);
  return i >= 0 ? process.argv[i + 1] : d;
};
const url = arg("url", "http://127.0.0.1:5487/")!, camera = arg("camera"), wp = arg("waypoint"), tier = arg("tier", "high")!;
let state = (arg("state", "A") as string).toUpperCase();
const width = 1600;
let height = Math.round(width / 1.5);
let pose: { position: number[]; yaw: number; pitch: number; hfovDeg: number } | null = null;
if (wp) {
  const tour = JSON.parse(readFileSync(resolve(REPO, "world/cameras/tour.json"), "utf8"));
  const w = tour.waypoints.find((x: { id: string }) => x.id === wp);
  state = w.state;
  const p = plantToWorld(w.position), t = plantToWorld(w.target);
  const dx = t.x - p.x, dy = t.y - p.y, dz = t.z - p.z;
  pose = { position: [p.x, p.y, p.z], yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), hfovDeg: w.hfov_deg };
  height = Math.round((width * 9) / 16);
}
const med = (a: number[]) => { const s = a.filter((x) => x > 0).sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const { browser } = await launchChrome();
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  const q = new URLSearchParams({ state, slice: "magneto", seed: "1", t: "1800", tier, render: "1" });
  if (camera) q.set("matched", camera);
  await page.goto(`${url}?${q}`);
  await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.scene().built, null, { timeout: 300000 });
  await page.waitForFunction((t: number) => window.__hp.simNow() >= t, 1800 * 1000, { timeout: 300000 });
  await page.evaluate(() => window.__hp.whenIdle(60000));
  if (pose) await page.evaluate((x: any) => window.__hp.setPoseFov(x.position, x.yaw, x.pitch, x.hfovDeg), pose);
  await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
  await page.waitForFunction(() => window.__hp.lighting().pendingTextures === 0, null, { timeout: 180000 });
  // bake 17 step 3: four sphere sets, two rounds each: all, no line furniture, no men, none
  const SETS: [string, Record<string, boolean>][] = [
    ["all", { occluders: true, occStatic: true, occMen: true }],
    ["noFurniture", { occluders: true, occStatic: false, occMen: true }],
    ["noMen", { occluders: true, occStatic: true, occMen: false }],
    ["none", { occluders: false, occStatic: true, occMen: true }],
  ];
  for (let round = 0; round < 2; round++)
    for (const [name, d] of SETS) {
      await page.evaluate((o: Record<string, boolean>) => window.__hpWorld.diag(o), d);
      await page.evaluate("new Promise((ok) => { let n = 0; const f = () => (++n >= 360 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })");
      const r = await page.evaluate(() => ({ work: window.__hp.frameWork(), times: window.__hp.frameTimes(), render: window.__hp.render(), occ: window.__hpWorld.occluders?.n }));
      console.log(JSON.stringify({ view: camera ?? wp, tier, round, set: name, spheres: r.occ, medianCpuMs: +med(r.work.slice(-300)).toFixed(3), medianFrameMs: +med(r.times.slice(-300)).toFixed(3), drawCalls: r.render.drawCalls, triangles: r.render.triangles }));
    }
} finally {
  await browser.close();
}
