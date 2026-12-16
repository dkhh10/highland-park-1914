// Light pass 31 follow-up: the probe specular of lightmapped surfaces, alone and against the bake.
// Colour mode, exposure held. Captures (one page): base, specular off (specLm 0), specular
// unoccluded (specOcc 0; only where the build has the diag uniform), decoded baked L (lightTest bakedL).
// Spec = base - nospec (scene-linear, inverse of the colour mapping); diffuse = nospec.
// Floor pixels: a ray-pick grid (material mat.env.wood_plank, hit height < 0.15 m).
//   npx tsx build/p31/spec.ts --cam R004|--waypoint W04 --out build/p31/spec/<tag> [--skip-build] [--no-unocc]
declare const window: any;
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import sharp from "sharp";
import { buildAndServe, launchChrome, REPO } from "../../scorer/ui/harness";
import { COLOUR_MAP } from "../../world/src/photo1914.constants";
import { plantToWorld } from "../../world/src/frame";

const args = process.argv.slice(2);
const opt = (k: string, d: string | null) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const camId = opt("--cam", null);
const wp = opt("--waypoint", null);
const outDir = resolve(REPO, opt("--out", "build/p31/spec/x")!);
mkdirSync(outDir, { recursive: true });
const unocc = !args.includes("--no-unocc");

let state = opt("--state", "B")!, width = 1600, height = 900, pose: any = null, tag = camId ?? wp!;
if (camId) {
  const cf = JSON.parse(readFileSync(resolve(REPO, "world/cameras", `${camId}.json`), "utf8"));
  height = Math.round(width / (cf.sensorAspect ?? 1.5));
  state = opt("--state", camId === "R001" || camId === "R108" ? "A" : "B")!;
} else {
  const w = JSON.parse(readFileSync(resolve(REPO, "world/cameras/tour.json"), "utf8")).waypoints.find((x: any) => x.id === wp);
  state = w.state;
  const p = plantToWorld(w.position), t = plantToWorld(w.target);
  const dx = t.x - p.x, dy = t.y - p.y, dz = t.z - p.z;
  pose = { position: [p.x, p.y, p.z], yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), hfovDeg: w.hfov_deg };
}

type Img = { w: number; h: number; d: Buffer; c: number };
const load = async (png: Buffer): Promise<Img> => { const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true }); return { w: info.width, h: info.height, d: data, c: info.channels }; };
const s2l = (v: number) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
const lin = (img: Img, i: number, ex: number) => { let y = 0; const W = [0.2126, 0.7152, 0.0722]; for (let k = 0; k < 3; k++) { const m = Math.min(s2l(img.d[i * img.c + k] / 255), 0.999); y += W[k] * (m / (COLOUR_MAP.gain - m / COLOUR_MAP.shoulder) / ex); } return y; };
const decL = (img: Img, i: number) => (img.d[i * img.c + 2] < 128 ? NaN : Math.pow(2, ((img.d[i * img.c] * 255 + img.d[i * img.c + 1]) / 255 / 255) * 24 - 20));
const frames = (n: number) => `new Promise((ok) => { let n = 0; const f = () => (++n >= ${n} ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })`;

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
  await page.evaluate(frames(4));
  await page.evaluate(() => window.__hpReadbackEvery(0));
  const shot = async (name: string) => { await page.evaluate(frames(12)); const png = await page.locator("canvas#world").screenshot({ type: "png", timeout: 120000 }); writeFileSync(resolve(outDir, `${tag}_${name}.png`), png); return load(png); };
  const ex = ((await page.evaluate(() => window.__hp.lighting())) as any).exposure as number;
  const base = await shot("base");
  await page.evaluate(() => window.__hpDiag({ specLm: 0 }));
  const nospec = await shot("nospec");
  await page.evaluate(() => window.__hpDiag({ specLm: 1 }));
  let un: Img | null = null;
  if (unocc) { await page.evaluate(() => window.__hpDiag({ specOcc: 0 })); un = await shot("unocc"); await page.evaluate(() => window.__hpDiag({ specOcc: 1 })); }
  await page.evaluate(() => window.__hp.lightTest({ bakedOnly: false, bakedL: true }));
  const Lim = await shot("bakedL");
  await page.evaluate(() => window.__hp.lightTest({ bakedOnly: false }));
  // floor pick grid
  const GX = 100, GY = Math.round((GX * height) / width);
  const pts: [number, number][] = [];
  for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) pts.push([(i + 0.5) / GX, (j + 0.5) / GY]);
  const t0 = Date.now();
  const hits = (await page.evaluate((p: any) => window.__hp.lightPoints({ pick: p }), pts)) as { point?: number[]; material: string | null }[];
  console.log(`pick ${pts.length} rays in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  await page.close();
  // per-pixel maps
  const N = base.w * base.h;
  const S = new Float32Array(N), D = new Float32Array(N), U = new Float32Array(N), L = new Float32Array(N);
  for (let i = 0; i < N; i++) { const b = lin(base, i, ex), n = lin(nospec, i, ex); S[i] = Math.max(b - n, 0); D[i] = n; U[i] = un ? Math.max(lin(un, i, ex) - n, 0) : NaN; L[i] = decL(Lim, i); }
  // floor samples (3x3 px around each grid point)
  const fl: { s: number; d: number; u: number; L: number }[] = [];
  for (let k = 0; k < pts.length; k++) {
    const h = hits[k];
    if (!h.point || h.material !== "mat.env.wood_plank" || Math.abs(h.point[1]) > 0.15) continue;
    const cx = Math.round(pts[k][0] * base.w - 0.5), cy = Math.round(pts[k][1] * base.h - 0.5);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const i = (cy + dy) * base.w + cx + dx; if (Number.isFinite(L[i])) fl.push({ s: S[i], d: D[i], u: U[i], L: L[i] }); }
  }
  const Ls = fl.map((f) => f.L).sort((a, b) => a - b);
  const p20 = Ls[Math.floor(0.2 * (Ls.length - 1))];
  const share = (f: (x: (typeof fl)[0]) => boolean) => +(fl.filter(f).length / Math.max(fl.length, 1)).toFixed(4);
  const mean = (a: number[]) => (a.length ? a.reduce((p, q) => p + q, 0) / a.length : NaN);
  out.exposure = ex;
  out.floorSamples = fl.length;
  out.floorGridCells = fl.length / 9;
  out.L_p20 = p20;
  out.share_spec_gt_2diff_and_L_lt_p20 = share((f) => f.s > 2 * f.d && f.L < p20);
  out.share_unocc_gt_2diff_and_L_lt_p20 = un ? share((f) => f.u > 2 * f.d && f.L < p20) : null;
  out.share_spec_gt_2diff = share((f) => f.s > 2 * f.d);
  out.share_spec_gt_diff = share((f) => f.s > f.d);
  out.specShareOfFloor = +(mean(fl.map((f) => f.s)) / mean(fl.map((f) => f.s + f.d))).toFixed(4);
  out.unoccSpecShareOfFloor = un ? +(mean(fl.map((f) => f.u)) / mean(fl.map((f) => f.u + f.d))).toFixed(4) : null;
  // by baked-L quintile: mean spec, unoccluded spec, diffuse, occlusion factor (spec/unocc)
  out.byLQuintile = [0, 1, 2, 3, 4].map((q) => {
    const lo = Ls[Math.floor((q / 5) * (Ls.length - 1))], hi = Ls[Math.floor(((q + 1) / 5) * (Ls.length - 1))];
    const g = fl.filter((f) => f.L >= lo && (q === 4 ? f.L <= hi : f.L < hi));
    const ms = mean(g.map((f) => f.s)), mu = mean(g.map((f) => f.u)), md = mean(g.map((f) => f.d));
    return { L: [+lo.toExponential(2), +hi.toExponential(2)], n: g.length, spec: +ms.toExponential(3), unocc: +mu.toExponential(3), diffuse: +md.toExponential(3), spec_over_diffuse: +(ms / md).toFixed(3), occFactor: +(ms / mu).toFixed(3) };
  });
  console.log(JSON.stringify(out, null, 1));
  // diagnostic images: spec alone, unoccluded spec, baked L (all on one log scale), and the flag map
  const lo = Math.log2(Math.max(p20 / 64, 1e-7)), hiV = Math.log2(Ls[Ls.length - 1] * 4);
  const grey = (v: number) => (Number.isFinite(v) && v > 0 ? Math.round(255 * Math.min(Math.max((Math.log2(v) - lo) / (hiV - lo), 0), 1)) : 0);
  const mk = async (f: (i: number) => [number, number, number], name: string) => {
    const buf = Buffer.alloc(N * 3);
    for (let i = 0; i < N; i++) { const [r, g, b] = f(i); buf[i * 3] = r; buf[i * 3 + 1] = g; buf[i * 3 + 2] = b; }
    await sharp(buf, { raw: { width: base.w, height: base.h, channels: 3 } }).png().toFile(resolve(outDir, `${tag}_${name}.png`));
  };
  // spec and diffuse scaled so that a spec equal to albedo-0.064 x L reads like L (same log scale, x 1/0.064)
  await mk((i) => { const v = grey(S[i] / 0.064); return [v, v, v]; }, "diag_spec_alone");
  if (un) await mk((i) => { const v = grey(U[i] / 0.064); return [v, v, v]; }, "diag_spec_unoccluded");
  await mk((i) => { const v = grey(L[i]); return [v, v, v]; }, "diag_bakedL");
  await mk((i) => { const fl2 = Number.isFinite(L[i]) && S[i] > 2 * D[i] && L[i] < p20; const v = Math.round(grey(D[i] / 0.064) * 0.5); return fl2 ? [255, 40, 40] : [v, v, v]; }, "diag_flag_spec_gt_2diff_Llow");
} finally {
  await browser.close();
  await served.close();
}
writeFileSync(resolve(outDir, `${tag}_spec.json`), JSON.stringify(out, null, 1) + "\n");
