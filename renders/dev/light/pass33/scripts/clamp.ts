// Light pass 32: share of floor, men and machine pixels where the SH clamp (max 0) acts, from the
// diagnosis marker (World.diag shClamp, ?floorterms=1): the marked frame against the unmarked one.
// Men: pixels that change when the crowd is hidden. Floor and machines: a 160-column pick grid
// (lightPoints: floor = env hit at y < 0.15 m; machine = a hit in the mach root, material name).
//   npx tsx build/p33/clamp.ts --cam R004|--waypoint W04 [--skip-build]   -> build/p33/clamp/<tag>.json, pngs
declare const window: any;
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import sharp from "sharp";
import { buildAndServe, launchChrome, REPO } from "../../scorer/ui/harness";
import { plantToWorld } from "../../world/src/frame";

const args = process.argv.slice(2);
const opt = (k: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : null);
const camId = opt("--cam"), wp = opt("--waypoint");
const tag = camId ?? wp!;
const outDir = resolve(REPO, "build/p33/clamp");
mkdirSync(outDir, { recursive: true });
let state = "B", width = 1600, height = 900, pose: any = null;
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
}
const frames = (n: number) => `new Promise((ok) => { let n = 0; const f = () => (++n >= ${n} ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })`;
type Img = { w: number; h: number; d: Buffer; c: number };
const served = await buildAndServe({ skipBuild: args.includes("--skip-build") });
const { browser } = await launchChrome();
const out: any = { tag, state };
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
  await page.evaluate(() => window.__hpReadbackEvery(0));
  await page.evaluate(() => window.__hpDiag({ haze: false, flashScale: 0 }));
  const shot = async (name: string, d: object): Promise<Img> => {
    await page.evaluate((x: object) => window.__hpDiag(x), d);
    await page.evaluate(frames(12));
    const png = await page.locator("canvas#world").screenshot({ type: "png", timeout: 120000 });
    writeFileSync(resolve(outDir, `${tag}_${name}.png`), png);
    const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    return { w: info.width, h: info.height, d: data, c: info.channels };
  };
  const base = await shot("base", { shClamp: 0, crowd: true });
  const mark = await shot("clamp", { shClamp: 1, crowd: true });
  const noCrowd = await shot("nocrowd", { shClamp: 0, crowd: false });
  await page.evaluate(() => window.__hpDiag({ crowd: true, shClamp: 0 }));
  const GX = 160, GY = Math.round((GX * height) / width);
  const pts: [number, number][] = [];
  for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) pts.push([(i + 0.5) / GX, (j + 0.5) / GY]);
  const hits = (await page.evaluate((p: any) => window.__hp.lightPoints({ pick: p }), pts)) as { point?: number[]; material: string | null }[];
  await page.close();
  const at = (img: Img, x: number, y: number) => { const i = (y * img.w + x) * img.c; return [img.d[i], img.d[i + 1], img.d[i + 2]]; };
  const marked = (x: number, y: number) => { const m = at(mark, x, y), b = at(base, x, y); return Math.min(...m) >= 250 && Math.min(...b) < 250; };
  // men: every pixel that changes (> 8 levels) without the crowd
  let men = 0, menMarked = 0, all = 0, allMarked = 0;
  for (let y = 0; y < base.h; y++) for (let x = 0; x < base.w; x++) {
    const b = at(base, x, y), n = at(noCrowd, x, y);
    const mk = marked(x, y);
    all++;
    if (mk) allMarked++;
    if (Math.max(Math.abs(b[0] - n[0]), Math.abs(b[1] - n[1]), Math.abs(b[2] - n[2])) > 8) { men++; if (mk) menMarked++; }
  }
  const cat: Record<string, { n: number; marked: number }> = { floor: { n: 0, marked: 0 }, machine: { n: 0, marked: 0 }, other: { n: 0, marked: 0 } };
  const mats: Record<string, number> = {};
  pts.forEach(([fx, fy], k) => {
    const h = hits[k];
    if (!h || !h.material) return;
    const x = Math.min(base.w - 1, Math.round(fx * base.w - 0.5)), y = Math.min(base.h - 1, Math.round(fy * base.h - 0.5));
    const b = at(base, x, y), n = at(noCrowd, x, y);
    if (Math.max(Math.abs(b[0] - n[0]), Math.abs(b[1] - n[1]), Math.abs(b[2] - n[2])) > 8) return; // a man in front
    const m = h.material;
    const k2 = h.point && h.point[1] < 0.15 && /floor|plank|wood|shell/i.test(m) ? "floor" : /mach|lathe|drill|press|bench|magneto|fly|conveyor|line/i.test(m) ? "machine" : "other";
    cat[k2].n++;
    if (marked(x, y)) cat[k2].marked++;
    if (k2 === "machine") mats[m] = (mats[m] ?? 0) + 1;
  });
  out.pixels = { all, allMarked, share: +(allMarked / all).toFixed(4) };
  out.men = { pixels: men, marked: menMarked, share: men ? +(menMarked / men).toFixed(4) : null };
  for (const [k, v] of Object.entries(cat)) out[k] = { cells: v.n, marked: v.marked, share: v.n ? +(v.marked / v.n).toFixed(4) : null };
  out.machineMaterials = mats;
} finally {
  await browser.close();
  await served.close();
}
writeFileSync(resolve(outDir, `${tag}.json`), JSON.stringify(out, null, 1) + "\n");
console.log(JSON.stringify(out));
process.exit(0);
