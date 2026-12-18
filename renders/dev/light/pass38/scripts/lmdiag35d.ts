// Light pass 35d: pass 35c's lmdiag.ts plus HP_URL and --pose x,y,z,yaw,pitch,hfov --state --tag. Light pass 35c: decoded baked light (lit.ts debug 2) and instance-atlas rect codes (debug 1) of one view,
// with the tier's LOD bands and with every environment/static set forced to one level (diag envLod),
// plus a rectProbe grid (asset, lod per cell). Crowd, flow and haze off; machinery drawn (as the path trace).
//   npx tsx renders/dev/light/pass35c/scripts/lmdiag.ts --cam R004 | --waypoint W02 [--skip-build] [--out build/p35c/lm]
declare const window: any;
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildAndServe, launchChrome, REPO } from "../../../../../scorer/ui/harness";
import { plantToWorld } from "../../../../../world/src/frame";

const args = process.argv.slice(2);
const opt = (k: string, d: string | null) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const camId = opt("--cam", null), wp = opt("--waypoint", null);
const poseArg = opt("--pose", null);
const tag = opt("--tag", null) ?? camId ?? wp!;
const outDir = resolve(REPO, opt("--out", "build/p38/lm") as string);
mkdirSync(outDir, { recursive: true });
let state = "B", width = 1280, height = 720, pose: any = null;
if (camId) {
  const cf = JSON.parse(readFileSync(resolve(REPO, "world/cameras", `${camId}.json`), "utf8"));
  height = Math.round(width / (cf.sensorAspect ?? 1.5));
  state = cf.state[0];
} else if (poseArg) {
  const v = poseArg.split(",").map(Number);
  pose = { position: [v[0], v[1], v[2]], yaw: v[3], pitch: v[4], hfovDeg: v[5] };
  state = opt("--state", "B") as string;
  height = Math.round(width / 1.5);
  // light pass 36: --size WxH for the portrait pier views
  const sz = opt("--size", null);
  if (sz) [width, height] = sz.split("x").map(Number);
} else {
  const w = JSON.parse(readFileSync(resolve(REPO, "world/cameras/tour.json"), "utf8")).waypoints.find((x: any) => x.id === wp);
  state = w.state;
  const p = plantToWorld(w.position), t = plantToWorld(w.target);
  const dx = t.x - p.x, dy = t.y - p.y, dz = t.z - p.z;
  pose = { position: [p.x, p.y, p.z], yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), hfovDeg: w.hfov_deg };
  height = Math.round((width * 9) / 16);
}
const frames = (n: number) => `new Promise((ok) => { let n = 0; const f = () => (++n >= ${n} ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })`;
// light pass 35d: HP_URL (a running vite preview of any built tree) instead of building this tree
const served = process.env.HP_URL ? { url: process.env.HP_URL, close: async () => {} } : await buildAndServe({ skipBuild: args.includes("--skip-build") });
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
  await page.evaluate(() => window.__hpReadbackEvery(0));
  out.lighting = await page.evaluate(() => window.__hp.lighting());
  await page.evaluate(() => window.__hpDiag({ crowd: false, flow: false, haze: false, flashScale: 0 }));
  const shot = async (name: string) => {
    await page.evaluate(frames(12));
    const png = await page.locator("canvas#world").screenshot({ type: "png", timeout: 120000 });
    writeFileSync(resolve(outDir, `${tag}_${name}.png`), png);
  };
  // light pass 35d: --auto-only (the tier's LOD bands only) and the baked AO the grime model reads (lit.ts debug 5)
  for (const lod of (args.includes("--auto-only") ? [null] : [null, 0, 1, 2])) {
    const k = lod === null ? "auto" : `lod${lod}`;
    await page.evaluate((l: any) => window.__hpDiag({ envLod: l }), lod);
    await page.evaluate(frames(6));
    await page.evaluate(() => window.__hp.lightTest({ bakedOnly: false, bakedL: true }));
    await shot(`L_${k}`);
    await page.evaluate(() => window.__hp.lightTest({ bakedOnly: false, rectIds: true }));
    await shot(`rect_${k}`);
    if (lod === null) {
      await page.evaluate(() => window.__hp.lightTest({ bakedOnly: false, bakedAO: true }));
      await shot(`AO_${k}`);
      await page.evaluate(() => window.__hp.lightTest({ bakedOnly: false, atlasUV: true }));
      await shot(`UV_${k}`);
    }
    await page.evaluate(() => window.__hp.lightTest({ bakedOnly: false }));
    out[`probe_${k}`] = await page.evaluate(() => window.__hp.rectProbe({ grid: [160, 90] }));
  }
  await page.evaluate(() => window.__hpDiag({ envLod: null }));
  out.cameraPose = await page.evaluate(() => window.__hp.cameraPose());
  await page.close();
} finally {
  await browser.close();
  await served.close();
}
writeFileSync(resolve(outDir, `${tag}.json`), JSON.stringify(out) + "\n");
console.log("lmdiag done", tag);
