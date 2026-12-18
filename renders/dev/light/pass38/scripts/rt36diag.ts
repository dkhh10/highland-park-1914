// Light pass 36: specular split captures (bare scene, flow off): bare_f0, nospec (specLm 0), nospecocc (specOcc 0),
// roughNV (debug 8 of the local diagnosis patch: final roughness, N.V), albedo (debug 7). From rt35d.ts: rt34.ts plus --pose x,y,z,yawRad,pitchRad,hfovDeg --state A|B (1280 x 853, aspect 1.5 as plates.ts poses)
// and --tag <name>. Light pass 34, runtime side of the photo-mode comparison. Colour mode at a held (metered) exposure,
// high tier, haze ON (as photo mode draws it), GTAO on (photo mode measures and prints after it).
// Captures (PNG, inverted offline through the colour curve to scene-linear):
//   men_f0   crowd and flow on, flash x 0        men_f1   crowd and flow on, flash x FS (flash views)
//   bare_f0  crowd and flow off, flash x 0       bare_f1  crowd and flow off, flash x FS (flash views)
//   bare_f0_nohaze, bare_f0_nogtao              diagnostics
//   albedo   lit.ts debug 7 (final albedo^(1/2.2)), crowd on
// Flash term = (f1 - f0) / FS (linear in the light). A 160-column ray-pick grid with crowd on finds
// the nearest man; a dense pick over his screen box gives the material per cell (shirt mask).
//   npx tsx renders/dev/light/pass34/scripts/rt34.ts --cam R111 | --waypoint W02  [--skip-build] [--fs 0.1] [--bare-only] [--out build/p34/rt]
declare const window: any;
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildAndServe, launchChrome, REPO } from "../../../../../scorer/ui/harness";
import { plantToWorld } from "../../../../../world/src/frame";

const args = process.argv.slice(2);
const opt = (k: string, d: string | null) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const camId = opt("--cam", null), wp = opt("--waypoint", null);
const FS = Number(opt("--fs", "0.1"));
const poseArg = opt("--pose", null);
const tag = opt("--tag", null) ?? camId ?? wp!;
const outDir = resolve(REPO, opt("--out", "build/p38/rt") as string);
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
const out: any = { tag, state, width, height, fs: FS };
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
  out.lighting = L0;
  const shot = async (name: string, d: object) => {
    await page.evaluate((x: object) => window.__hpDiag(x), d);
    await page.evaluate(frames(12));
    const png = await page.locator("canvas#world").screenshot({ type: "png", timeout: 120000 });
    writeFileSync(resolve(outDir, `${tag}_${name}.png`), png);
  };
  await shot("bare_f0", { crowd: false, flow: false, flashScale: 0, haze: true, gtao: true });
  await shot("bare_f0_nospec", { specLm: 0 });
  await shot("bare_f0_noocc", { specLm: 1, specOcc: 0 });
  await page.evaluate((x: object) => window.__hpDiag(x), { specOcc: 1 });
  const dbg = async (name: string, o: object) => {
    await page.evaluate((x: any) => window.__hp.lightTest({ bakedOnly: false, ...x }), o);
    await page.evaluate(() => window.__hpDiag({ crowd: false, flow: false })); // lightTest shows every root again
    await page.evaluate(frames(8));
    const png = await page.locator("canvas#world").screenshot({ type: "png", timeout: 120000 });
    writeFileSync(resolve(outDir, `${tag}_${name}.png`), png);
    await page.evaluate(() => window.__hp.lightTest({ bakedOnly: false }));
    await page.evaluate(frames(4));
  };
  if (!process.argv.includes("--no-dbg")) {
    await dbg("roughnv", { roughNV: true });
    await dbg("albedo", { albedo: true });
    await dbg("bakedL", { bakedL: true });
    await dbg("bakedAO", { bakedAO: true });
  }
  out.cameraPose = await page.evaluate(() => window.__hp.cameraPose());
  await page.close();
} finally {
  await browser.close();
  await served.close();
}
writeFileSync(resolve(outDir, `${tag}.json`), JSON.stringify(out) + "\n");
console.log("rt36diag done", tag, "exposure", out.exposure);
