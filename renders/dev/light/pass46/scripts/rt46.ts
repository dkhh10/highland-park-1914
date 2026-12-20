// Light pass 46: floor captures for the floor reflection table's effect (D165 band rule), a cut-down rt37.ts.
// Colour mode, high tier, crowd and flow off, flash x 0, haze and GTAO on (the bare scene of pass 38's bands), then
// the same with the table off (diag floorRefl 0). A 160-column ray-pick grid gives each cell's material and distance
// (floor bands: near 2-6 m, mid 6-15 m, far 15-40 m). Offline: band46.py inverts the colour curve (cmp34.py's rule).
//   npx tsx renders/dev/light/pass46/scripts/rt46.ts --cam R111 | --waypoint W02  [--skip-build] --out <dir>
declare const window: any;
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildAndServe, launchChrome, REPO } from "../../../../../scorer/ui/harness";
import { plantToWorld } from "../../../../../world/src/frame";

const args = process.argv.slice(2);
const opt = (k: string, d: string | null) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const camId = opt("--cam", null), wp = opt("--waypoint", null);
const tag = camId ?? wp!;
const outDir = resolve(opt("--out", "build/p46/rt") as string);
mkdirSync(outDir, { recursive: true });
let state = "B", width = 1280, height = 720, pose: any = null;
if (camId) {
  const cf = JSON.parse(readFileSync(resolve(REPO, "world/cameras", `${camId}.json`), "utf8"));
  height = Math.round(width / (cf.sensorAspect ?? 1.5));
  state = cf.state[0];
} else {
  const w = JSON.parse(readFileSync(resolve(REPO, "world/cameras/tour.json"), "utf8")).waypoints.find((x: any) => x.id === wp);
  state = w.state;
  const p = plantToWorld(w.position), t = plantToWorld(w.target);
  const dx = t.x - p.x, dy = t.y - p.y, dz = t.z - p.z;
  pose = { position: [p.x, p.y, p.z], yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), hfovDeg: w.hfov_deg };
  height = Math.round((width * 9) / 16);
}
const frames = (n: number) => `new Promise((ok) => { let n = 0; const f = () => (++n >= ${n} ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })`;
const served = await buildAndServe({ skipBuild: args.includes("--skip-build") });
const { browser } = await launchChrome();
const out: any = { tag, state, width, height };
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  const q = new URLSearchParams({ state, slice: "magneto", seed: "1", t: "1800", tier: "high", render: "1", diag: "perf", floorterms: "1" });
  if (camId) q.set("matched", camId);
  await page.goto(`${served.url}?${q}`);
  await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.scene().built, null, { timeout: 180000 });
  await page.waitForFunction(() => window.__hp.simNow() >= 1800000, null, { timeout: 180000 });
  await page.evaluate(() => window.__hp.whenIdle(60000));
  if (pose) await page.evaluate((x: any) => window.__hp.setPoseFov(x.position, x.yaw, x.pitch, x.hfovDeg), pose);
  await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
  await page.waitForFunction(() => window.__hp.lighting().pendingTextures === 0, null, { timeout: 180000 });
  await page.evaluate(frames(40));
  await page.waitForFunction(() => window.__hp.lighting().settled, null, { timeout: 60000 });
  await page.evaluate(frames(4));
  await page.evaluate(() => window.__hpReadbackEvery(0));
  const L0 = (await page.evaluate(() => window.__hp.lighting())) as any;
  out.exposure = L0.exposure;
  out.bake = L0.bake?.status;
  const shot = async (name: string, d: object) => {
    await page.evaluate((x: object) => window.__hpDiag(x), d);
    await page.evaluate(frames(12));
    const png = await page.locator("canvas#world").screenshot({ type: "png", timeout: 120000 });
    writeFileSync(resolve(outDir, `${tag}_${name}.png`), png);
  };
  await shot("on", { crowd: false, flow: false, flashScale: 0, haze: true, gtao: true, floorRefl: 1 });
  out.exposureOn = ((await page.evaluate(() => window.__hp.lighting())) as any).exposure;
  await shot("off", { floorRefl: 0 });
  out.exposureOff = ((await page.evaluate(() => window.__hp.lighting())) as any).exposure;
  await page.evaluate((x: object) => window.__hpDiag(x), { floorRefl: 1 });
  const GX = 160, GY = Math.round((GX * height) / width);
  const pts: [number, number][] = [];
  for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) pts.push([(i + 0.5) / GX, (j + 0.5) / GY]);
  const hits = (await page.evaluate((p: any) => window.__hp.lightPoints({ pick: p }), pts)) as { point?: number[]; material: string | null; distance: number | null }[];
  out.grid = { GX, GY, cells: pts.map(([fx, fy], k) => ({ fx, fy, mat: hits[k].material, p: hits[k].point ?? null, dist: hits[k].distance })) };
  await page.close();
} finally {
  await browser.close();
  await served.close();
}
writeFileSync(resolve(outDir, `${tag}.json`), JSON.stringify(out) + "\n");
console.log("rt46 done", tag, "exposure", out.exposure, out.exposureOn, out.exposureOff, "bake", out.bake);
