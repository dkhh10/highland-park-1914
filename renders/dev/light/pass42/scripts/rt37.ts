// Light pass 37: rt35d.ts bare captures plus debug captures (albedo 7, bakedL 2, bakedAO 5, rectIds 1) of the bare scene,
// so a band can be split into baked light x albedo + specular per pixel. Light pass 35d: rt34.ts plus --pose x,y,z,yawRad,pitchRad,hfovDeg --state A|B (1280 x 853, aspect 1.5 as plates.ts poses)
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
const outDir = resolve(REPO, opt("--out", "build/p42/rt") as string);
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
  // light pass 41: extra URL parameters (e.g. RT_URLX="crowddiag=white"), diagnosis only
  if (process.env.RT_URLX) for (const [k, v] of new URLSearchParams(process.env.RT_URLX)) q.set(k, v);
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
  const flashView = (L0.flashIntensity ?? 0) > 0;
  const bareOnly = process.argv.includes("--bare-only");
  if (!bareOnly) {
  await shot("men_f0", { crowd: true, flow: true, flashScale: 0, haze: true, gtao: true });
  const Lf = (await page.evaluate(() => window.__hp.lighting())) as any;
  out.lightingFlash0 = Lf;
  if (flashView) await shot("men_f1", { crowd: true, flow: true, flashScale: FS });
  await page.evaluate((x: object) => window.__hpDiag(x), { flashScale: 1 });
  await page.evaluate(frames(4));
  out.lightingFlash1 = (await page.evaluate(() => window.__hp.lighting())) as any;
  if (!process.argv.includes("--no-pick")) {
  // pick grid with the men drawn: nearest man and his screen box
  const GX = 160, GY = Math.round((GX * height) / width);
  const pts: [number, number][] = [];
  for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) pts.push([(i + 0.5) / GX, (j + 0.5) / GY]);
  const hits = (await page.evaluate((p: any) => window.__hp.lightPoints({ pick: p }), pts)) as { point?: number[]; material: string | null; distance: number | null }[];
  out.grid = { GX, GY, cells: pts.map(([fx, fy], k) => ({ fx, fy, mat: hits[k].material, p: hits[k].point ?? null, dist: hits[k].distance })) };
  const albedo = async () => {
    await page.evaluate(() => window.__hp.lightTest({ bakedOnly: false, albedo: true }));
    await page.evaluate(frames(8));
    const png = await page.locator("canvas#world").screenshot({ type: "png", timeout: 120000 });
    writeFileSync(resolve(outDir, `${tag}_albedo.png`), png);
    await page.evaluate(() => window.__hp.lightTest({ bakedOnly: false }));
    await page.evaluate(frames(4));
  };
  await albedo();
  // dense pick over the screen box of the nearest man (cells whose material is not env/mach/prop and lies within 12 m)
  const man = out.grid.cells.filter((c: any) => c.mat && !/^mat\.(env|mach|prop|part)\./.test(c.mat) && c.dist !== null && c.dist < 12);
  out.manMaterials = [...new Set(man.map((c: any) => c.mat))];
  if (man.length) {
    const dmin = Math.min(...man.map((c: any) => c.dist));
    const near = man.filter((c: any) => c.dist < dmin + 1.2);
    const x0 = Math.min(...near.map((c: any) => c.fx)) - 0.02, x1 = Math.max(...near.map((c: any) => c.fx)) + 0.02;
    const y0 = Math.min(...near.map((c: any) => c.fy)) - 0.02, y1 = Math.max(...near.map((c: any) => c.fy)) + 0.02;
    const NX = Math.max(8, Math.round((x1 - x0) * width / 3)), NY = Math.max(8, Math.round((y1 - y0) * height / 3));
    const dp: [number, number][] = [];
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) dp.push([x0 + ((i + 0.5) / NX) * (x1 - x0), y0 + ((j + 0.5) / NY) * (y1 - y0)]);
    const dh = (await page.evaluate((p: any) => window.__hp.lightPoints({ pick: p }), dp)) as { point?: number[]; material: string | null; distance: number | null }[];
    out.manBox = { x0, x1, y0, y1, NX, NY, dmin, cells: dp.map(([fx, fy], k) => ({ fx, fy, mat: dh[k].material, p: dh[k].point ?? null, dist: dh[k].distance })) };
  }
  }
  }
  // light pass 37: RT37_DIAG (JSON) is applied before the bare captures (e.g. {"envLod":0} for the LOD test)
  if (process.env.RT37_DIAG) await page.evaluate((x: object) => window.__hpDiag(x), JSON.parse(process.env.RT37_DIAG));
  await shot("bare_f0", { crowd: false, flow: false, flashScale: 0, haze: true, gtao: true });
  if (flashView) await shot("bare_f1", { flashScale: FS });
  // light pass 42: extra day captures RT42_SHOTS = JSON [[name, diagSet, diagReset], ...] (flash 0)
  if (process.env.RT42_SHOTS) for (const [nm, set, reset] of JSON.parse(process.env.RT42_SHOTS)) {
    await shot(nm, { flashScale: 0, ...set });
    await page.evaluate((x: object) => window.__hpDiag(x), reset);
  }
  await shot("bare_f0_nohaze", { flashScale: 0, haze: false });
  await shot("bare_f0_nogtao", { haze: true, gtao: false });
  // light pass 34: probe specular of lightmapped surfaces off (diag specLm, ?floorterms=1): diffuse vs specular split
  await shot("bare_f0_nospec", { gtao: true, specLm: 0 });
  if (flashView) await shot("bare_f1_nospec", { flashScale: FS });
  // light pass 42: every probe specular off (lightmapped and probe-lit; diag specProbe): the probe-lit surfaces' split
  await shot("bare_f0_nospecall", { flashScale: 0, specProbe: 0 });
  await page.evaluate((x: object) => window.__hpDiag(x), { specLm: 1, specProbe: 1, flashScale: 0 });
  await shot("bare_f0_noocc", { specOcc: 0 });
  await page.evaluate((x: object) => window.__hpDiag(x), { specOcc: 1 });
  // light pass 37: the glazing clips in bare_f0 (89-93 % of its pixels at byte 255); x 1/16 here, scaled back offline
  await shot("bare_f0_glass16", { glassScale: 1 / 16 });
  await shot("bare_f0_glass32", { glassScale: 1 / 32 });
  await page.evaluate((x: object) => window.__hpDiag(x), { glassScale: 1 });
  if (!process.argv.includes("--no-dbg")) {
    const dbg = async (name: string, o: object) => {
      await page.evaluate((x: any) => window.__hp.lightTest({ bakedOnly: false, ...x }), o);
      await page.evaluate(() => window.__hpDiag({ crowd: false, flow: false, haze: false, flashScale: 0 }));
      await page.evaluate(frames(8));
      const png = await page.locator("canvas#world").screenshot({ type: "png", timeout: 120000 });
      writeFileSync(resolve(outDir, `${tag}_${name}.png`), png);
      await page.evaluate(() => window.__hp.lightTest({ bakedOnly: false }));
      await page.evaluate(() => window.__hpDiag({ haze: true }));
      await page.evaluate(frames(4));
    };
    await dbg("albedo", { albedo: true });
    await dbg("bakedL", { bakedL: true });
    await dbg("bakedAO", { bakedAO: true });
    await dbg("rect", { rectIds: true });
  }
  await page.evaluate((x: object) => window.__hpDiag(x), { gtao: true, crowd: true, flow: true, flashScale: 1 });
  out.cameraPose = await page.evaluate(() => window.__hp.cameraPose());
  await page.close();
} finally {
  await browser.close();
  await served.close();
}
writeFileSync(resolve(outDir, `${tag}.json`), JSON.stringify(out) + "\n");
console.log("rt34 done", tag, "exposure", out.exposure, "flashSubjectE", out.lighting?.flashIntensity, "man materials", out.manMaterials);
