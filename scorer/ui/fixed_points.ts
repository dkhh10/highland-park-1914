// Fixed-point comparison of the runtime picture with the Blender reference (frontend pass 3).
//
//   npx tsx scorer/ui/fixed_points.ts --pick R001 0.5,0.9 0.3,0.4 ...   ray picks -> world points
//   npx tsx scorer/ui/fixed_points.ts [--skip-build] [--json scorer/out/fixed_points.json]
//
//   npx tsx scorer/ui/fixed_points.ts --probe R003 candidates.json     candidate world points -> suitability, no ratio
//
// World points per matched camera are fixed in scorer/ui/fixed_points.json (picked once, from
// known geometry projected through the camera, with --probe, or by ray with --pick). Each camera
// carries the sha256 of its camera file at pick time; a camera whose file changed is reported as a
// "stale reference" and fails without being measured (fixed_points_guard.ts).
// For each camera the runtime renders the view twice in colour mode at the camera's sensor
// aspect: `baked` (World.lightTest bakedOnly: what light_pass.py preview_baked shows: the static
// shell with its decoded lightmaps, haze, lamps, key, flash, machinery, men and dressing off) and
// `full` (the normal matched render). At each point's pixel a 9 x 9 block is read and the colour
// mapping inverted (sRGB -> /gain -> x / (1 - x / shoulder): scene-linear x exposure); the
// same is done on renders/dev/light/<id>_baked_color.png and <id>_color.png. Each image is
// divided by its own near-field median (both are keyed there), so a ratio runtime / Blender of 1
// means the point sits at the same level relative to the near field in both pictures. Clipped
// pixels (display >= 0.995) are flagged and excluded from the verdict.
//
// The check (used by check:photo): every visible, unclipped point of the `baked` comparison is
// within TOLERANCE (|log2 ratio| <= log2(1 + TOLERANCE)) of the Blender baked preview.

declare const window: any;

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import sharp from "sharp";
import { COLOUR_MAP, NEAR_FIELD, REC709 } from "../../world/src/photo1914.constants";
import { buildAndServe, launchChrome, REPO, type Browser } from "./harness";
import { cameraFileSha256, checkCameraStamp, type StaleVerdict } from "./fixed_points_guard";

/** Allowed deviation of a fixed point from the Blender baked preview (relative to the near-field key). */
export const TOLERANCE = 0.2;
/** Sample block: BLOCK px at a 1600 px wide picture, the same angular size at other widths (the Blender references are 1200 px). */
const BLOCK = 9;
const BLOCK_REF_W = 1600;

export interface FixedPoint {
  id: string;
  surface: string;
  world: [number, number, number];
}
/** One camera's entry in fixed_points.json: the points and the hash of the camera file they were picked for. */
export interface CameraFixture {
  cameraSha256?: string;
  points: FixedPoint[];
}
export function loadFixedPointFixture(): { cameras: Record<string, CameraFixture> } {
  return JSON.parse(readFileSync(resolve(REPO, "scorer", "ui", "fixed_points.json"), "utf8"));
}
export interface PointResult {
  id: string;
  surface: string;
  screen: [number, number] | null;
  visible: boolean;
  material: string | null;
  runtime: number | null;
  blender: number | null;
  ratio: number | null;
  /** Ratio of each repeat, their spread (max / min - 1) and whether it is within REPEAT_TOL. */
  ratios: (number | null)[];
  spread: number | null;
  stable: boolean;
  clipped: boolean;
  /** Share of the block's pixels at display >= 0.995 (the larger over the repeats). */
  clipFrac: { runtime: number; blender: number };
  /** Share of the sample block on the point's own surface (runtime ray picks); diagnostic, not part of the verdict. */
  cover: number;
  pass: boolean | null;
}

function srgbToLin(v: number): number {
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}
/** Display value (0..1 sRGB) -> scene-linear x exposure (inverse of the colour mapping). */
export function invertColour(v: number): number {
  const y = srgbToLin(v) / COLOUR_MAP.gain;
  return y / Math.max(1 - y / COLOUR_MAP.shoulder, 1e-4);
}

interface Img {
  w: number;
  h: number;
  x: Float32Array; // luminance of the inverted colour (scene-linear x exposure)
  clip: Uint8Array;
}
export async function loadImg(src: string | Buffer): Promise<Img> {
  const { data, info } = await sharp(src).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const n = info.width * info.height;
  const x = new Float32Array(n);
  const clip = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const c = [0, 1, 2].map((k) => data[i * info.channels + k] / 255);
    x[i] = REC709[0] * invertColour(c[0]) + REC709[1] * invertColour(c[1]) + REC709[2] * invertColour(c[2]);
    clip[i] = Math.max(...c) >= 0.995 ? 1 : 0;
  }
  return { w: info.width, h: info.height, x, clip };
}
export function nearMedian(im: Img): number {
  const v: number[] = [];
  for (let y = Math.floor(NEAR_FIELD.y[0] * im.h); y < Math.floor(NEAR_FIELD.y[1] * im.h); y++)
    for (let x = Math.floor(NEAR_FIELD.x[0] * im.w); x < Math.floor(NEAR_FIELD.x[1] * im.w); x++) v.push(im.x[y * im.w + x]);
  v.sort((a, b) => a - b);
  return v[Math.floor(v.length / 2)];
}
function sample(im: Img, f: [number, number]): { v: number; clipFrac: number } {
  const cx = Math.round(f[0] * im.w - 0.5), cy = Math.round(f[1] * im.h - 0.5);
  let s = 0, n = 0, clipped = 0;
  const r = Math.max(1, Math.round(((BLOCK - 1) / 2) * (im.w / BLOCK_REF_W)));
  for (let y = cy - r; y <= cy + r; y++)
    for (let x = cx - r; x <= cx + r; x++) {
      if (x < 0 || y < 0 || x >= im.w || y >= im.h) continue;
      s += im.x[y * im.w + x];
      if (im.clip[y * im.w + x]) clipped++;
      n++;
    }
  return { v: n ? s / n : NaN, clipFrac: n ? clipped / n : 0 };
}

/** Inverse of lit.ts debug output 2 (decoded baked light, log-encoded); null where b = 0. */
export function bakedLDecode(r: number, g: number, b: number): number | null {
  if (b < 128) return null;
  const t = (r + g / 255) / 255;
  return Math.pow(2, t * 24 - 20);
}
const DECODE_WIN = 5;
/** Median decoded baked light over a DECODE_WIN window around a screen fraction (pixels without baked light skipped). */
function bakedLAt(d: Buffer, w: number, h: number, ch: number, f: [number, number]): number | null {
  const cx = Math.round(f[0] * w - 0.5), cy = Math.round(f[1] * h - 0.5);
  const r = (DECODE_WIN - 1) / 2;
  const v: number[] = [];
  for (let y = cy - r; y <= cy + r; y++)
    for (let x = cx - r; x <= cx + r; x++) {
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      const i = (y * w + x) * ch;
      const L = bakedLDecode(d[i], d[i + 1], d[i + 2]);
      if (L !== null) v.push(L);
    }
  if (!v.length) return null;
  v.sort((a, b) => a - b);
  return v[Math.floor(v.length / 2)];
}

function sample1(im: Img, f: [number, number]): number {
  const x = Math.min(im.w - 1, Math.max(0, Math.round(f[0] * im.w - 0.5)));
  const y = Math.min(im.h - 1, Math.max(0, Math.round(f[1] * im.h - 0.5)));
  return im.x[y * im.w + x];
}

interface CamFile {
  state: "A" | "B";
  sensorAspect?: number;
}

/** Opens a matched camera, paused at t, every texture decoded, exposure keyed (as scorer/ui/render.ts). */
export async function openMatched(browser: Browser, url: string, id: string, width: number) {
  const cf = JSON.parse(readFileSync(resolve(REPO, "world", "cameras", `${id}.json`), "utf8")) as CamFile;
  const height = Math.round(width / (cf.sensorAspect ?? 1.5));
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  const q = new URLSearchParams({ state: cf.state, slice: "magneto", seed: "1", t: "1800", tier: "high", render: "1", matched: id });
  await page.goto(`${url}?${q}`);
  await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.scene().built, null, { timeout: 180000 });
  await page.waitForFunction(() => window.__hp.simNow() >= 1800000, null, { timeout: 180000 });
  await page.evaluate(() => window.__hp.whenIdle(60000));
  await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
  await page.waitForFunction(() => window.__hp.lighting().pendingTextures === 0, null, { timeout: 180000 });
  // Every atlas the bake ships at full resolution (not the first-view half-resolution files).
  await page.waitForFunction(() => {
    const l = window.__hp.lighting().lightmaps;
    return l && l.floor === "full" && l.inst === "full" && (!l.shellBaked || l.shell === "full");
  }, null, { timeout: 180000, polling: 250 });
  return { page, height };
}

/** Frames, then the exposure keyed from two readbacks and unchanged (< 0.2 %) over 8 frames. */
export async function settle(page: import("playwright-core").Page) {
  const frames = (n: number) => page.evaluate(`new Promise((ok) => { let k = 0; const f = () => (++k >= ${n} ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })`);
  await frames(30);
  await page.waitForFunction(() => window.__hp.lighting().settled, null, { timeout: 60000 });
  let prev = NaN;
  for (let k = 0; k < 40; k++) {
    await frames(8);
    const e = ((await page.evaluate(() => window.__hp.lighting())) as { exposure: number }).exposure;
    if (Math.abs(e / prev - 1) < 0.002) return;
    prev = e;
  }
  throw new Error("settle: exposure did not settle");
}

/**
 * Decoded floor lightmap at a world point (CPU, bilinear): L = (texel)^2.2 x range, the radiance
 * of a white Lambertian floor (assets/light/shop_se.lightmap.json encoding). Rows north-up.
 */
let floorLm: { w: number; h: number; d: Buffer; ch: number } | null = null;
async function floorLightmapL(p: [number, number, number]): Promise<number> {
  const meta = JSON.parse(readFileSync(resolve(REPO, "assets", "light", "shop_se.lightmap.json"), "utf8")) as { atlases: { floor: { file: string; range: number; planar: { X0_ft: number; Y0_ft: number; W_ft: number; H_ft: number } } } };
  const f = meta.atlases.floor;
  if (!floorLm) {
    const { data, info } = await sharp(resolve(REPO, f.file)).raw().toBuffer({ resolveWithObject: true });
    floorLm = { w: info.width, h: info.height, d: data, ch: info.channels };
  }
  const X = p[0] / 0.3048, Y = -p[2] / 0.3048;
  const u = (X - f.planar.X0_ft) / f.planar.W_ft, v = (Y - f.planar.Y0_ft) / f.planar.H_ft;
  const fx = u * floorLm.w - 0.5, fy = (1 - v) * floorLm.h - 0.5;
  const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
  const at = (x: number, y: number) => {
    const i = (Math.min(floorLm!.h - 1, Math.max(0, y)) * floorLm!.w + Math.min(floorLm!.w - 1, Math.max(0, x))) * floorLm!.ch;
    const c = [0, 1, 2].map((k) => Math.pow(floorLm!.d[i + k] / 255, 2.2) * f.range);
    return REC709[0] * c[0] + REC709[1] * c[1] + REC709[2] * c[2];
  };
  return (at(x0, y0) * (1 - tx) + at(x0 + 1, y0) * tx) * (1 - ty) + (at(x0, y0 + 1) * (1 - tx) + at(x0 + 1, y0 + 1) * tx) * ty;
}

/** Decoded instance atlas (CPU, bilinear) at a glTF-convention atlas UV (v down, no flip). */
let instLm: { w: number; h: number; d: Buffer; ch: number; range: number } | null = null;
async function instLightmapL(uv: [number, number]): Promise<number> {
  if (!instLm) {
    const meta = JSON.parse(readFileSync(resolve(REPO, "assets", "light", "shop_se.lightmap.json"), "utf8")) as { atlases: { inst: { file: string; range: number } } };
    const { data, info } = await sharp(resolve(REPO, meta.atlases.inst.file)).raw().toBuffer({ resolveWithObject: true });
    instLm = { w: info.width, h: info.height, d: data, ch: info.channels, range: meta.atlases.inst.range };
  }
  const I = instLm;
  const fx = uv[0] * I.w - 0.5, fy = uv[1] * I.h - 0.5;
  const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
  const at = (x: number, y: number) => {
    const i = (Math.min(I.h - 1, Math.max(0, y)) * I.w + Math.min(I.w - 1, Math.max(0, x))) * I.ch;
    const c = [0, 1, 2].map((k) => Math.pow(I.d[i + k] / 255, 2.2) * I.range);
    return REC709[0] * c[0] + REC709[1] * c[1] + REC709[2] * c[2];
  };
  return (at(x0, y0) * (1 - tx) + at(x0 + 1, y0) * tx) * (1 - ty) + (at(x0, y0 + 1) * (1 - tx) + at(x0 + 1, y0 + 1) * tx) * ty;
}

/** Independent page loads per camera; a point's ratio must agree across them within REPEAT_TOL. */
export const REPEATS = 3;
export const REPEAT_TOL = 0.03;

interface RunPoint {
  r: number;
  q: number;
  ratio: number | null;
  visible: boolean;
  screen: [number, number];
  material: string | null;
  clipRt: number;
  clipBl: number;
  cover: number;
}
interface OneRun {
  baked: RunPoint[];
  full: RunPoint[];
  exposure: { baked: number; full: number };
  decode: { runtimeL: number | null; lightmapL: number | null; ratio: number | null }[];
}

async function measureOnce(browser: Browser, url: string, id: string, points: FixedPoint[], outDir: string | undefined, rep: number): Promise<OneRun> {
  const { page } = await openMatched(browser, url, id, 1600);
  const res = {} as Pick<OneRun, "baked" | "full">;
  const expo = { baked: NaN, full: NaN };
  for (const variant of ["full", "baked"] as const) {
    // `baked`: the Blender baked preview's configuration and shading (World.lightTest preview).
    await page.evaluate((b: boolean) => window.__hp.lightTest({ bakedOnly: b, preview: b }), variant === "baked");
    await settle(page);
    const png = await page.locator("canvas#world").screenshot({ type: "png" });
    if (outDir && rep === 0) writeFileSync(resolve(outDir, `${id}_fixedpoints_${variant}_colour.png`), png);
    expo[variant] = ((await page.evaluate(() => window.__hp.lighting())) as { exposure: number }).exposure;
    const info = (await page.evaluate((p: [number, number, number][]) => window.__hp.lightPoints({ points: p }), points.map((p) => p.world))) as { screen: [number, number]; visible: boolean; material: string | null }[];
    const rt = await loadImg(png);
    const blFile = resolve(REPO, "renders", "dev", "light", `${id}${variant === "baked" ? "_baked" : ""}_color.png`);
    const bl = existsSync(blFile) ? await loadImg(blFile) : null;
    const kRt = nearMedian(rt);
    const kBl = bl ? nearMedian(bl) : NaN;
    // Surface coverage of each sample block (runtime ray picks at the block's pixel centres): the
    // share that hits the point's own material within 0.5 m of it. A block that straddles a
    // silhouette compares different surfaces in the two pictures.
    const W = 1600, Hpx = Math.round(W / (rt.w / rt.h)), rr = (BLOCK - 1) / 2;
    const picks: [number, number][] = [];
    for (const s of info) for (let dy = -rr; dy <= rr; dy++) for (let dx = -rr; dx <= rr; dx++) picks.push([s.screen[0] + dx / W, s.screen[1] + dy / Hpx]);
    const hits = (await page.evaluate((q: [number, number][]) => window.__hp.lightPoints({ pick: q }), picks)) as { point?: [number, number, number]; material: string | null }[];
    const nb = BLOCK * BLOCK;
    const cover = points.map((p, i) => hits.slice(i * nb, (i + 1) * nb).filter((h) => h.material === info[i].material && h.point && Math.hypot(h.point[0] - p.world[0], h.point[1] - p.world[1], h.point[2] - p.world[2]) < 0.5).length / nb);
    res[variant] = points.map((p, i) => {
      const s = info[i];
      const a = sample(rt, s.screen);
      const b = bl ? sample(bl, s.screen) : null;
      const r = a.v / kRt;
      const q = b ? b.v / kBl : NaN;
      return { r, q, ratio: Number.isFinite(q) && q > 0 ? r / q : null, visible: s.visible, screen: s.screen, material: s.material, clipRt: a.clipFrac, clipBl: b ? b.clipFrac : 0, cover: cover[i] };
    });
  }
  // Decode check: the runtime draws the decoded baked light of each fragment itself (World
  // lightTest bakedL: lit.ts debug output 2, no shading, no post), compared with a CPU decode of
  // the same atlas at the same atlas UV (instanced surfaces: TEXCOORD_1 x lightmapST of the hit
  // instance) or world point (floor). Median over a DECODE_WIN x DECODE_WIN window.
  await page.evaluate(() => window.__hp.lightTest({ bakedOnly: true, bakedL: true }));
  await settle(page);
  const lpng = await page.locator("canvas#world").screenshot({ type: "png" });
  if (outDir && rep === 0) writeFileSync(resolve(outDir, `${id}_fixedpoints_bakedL.png`), lpng);
  const winfo = (await page.evaluate((p: [number, number, number][]) => window.__hp.lightPoints({ points: p }), points.map((p) => p.world))) as { screen: [number, number]; instAtlasUV: [number, number] | null }[];
  const lim = await sharp(lpng).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const decode: OneRun["decode"] = [];
  for (let i = 0; i < points.length; i++) {
    const L = bakedLAt(lim.data, lim.info.width, lim.info.height, lim.info.channels, winfo[i].screen);
    const onFloor = Math.abs(points[i].world[1]) < 0.05;
    const iuv = winfo[i].instAtlasUV;
    const ref = onFloor ? await floorLightmapL(points[i].world) : iuv ? await instLightmapL(iuv) : null;
    decode.push({ runtimeL: L, lightmapL: ref, ratio: ref && L !== null ? L / ref : null });
  }
  await page.evaluate(() => window.__hp.lightTest({ bakedOnly: false }));
  await page.close();
  return { ...res, exposure: expo, decode };
}

const median = (v: number[]) => {
  const s = [...v].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : NaN;
};

export interface CameraOutcome {
  /** Set when the camera file changed since the points were picked: nothing is measured for it. */
  stale: StaleVerdict | null;
  baked: PointResult[];
  full: PointResult[];
  exposure: { baked: number[]; full: number[] };
  decode: { id: string; runtimeL: number | null; lightmapL: number | null; ratio: number | null; ratios: (number | null)[] }[];
}

export async function compareFixedPoints(browser: Browser, url: string, outDir?: string, repeats = REPEATS) {
  const fixture = loadFixedPointFixture();
  const out: Record<string, CameraOutcome> = {};
  for (const [id, cam] of Object.entries(fixture.cameras)) {
    const points = cam.points;
    const stale = checkCameraStamp(id, cam.cameraSha256, cameraFileSha256(REPO, id));
    if (stale.stale) {
      // The points belong to another view: a ratio here would compare unrelated pixels.
      out[id] = { stale, baked: [], full: [], exposure: { baked: [], full: [] }, decode: [] };
      continue;
    }
    const runs: OneRun[] = [];
    for (let k = 0; k < repeats; k++) runs.push(await measureOnce(browser, url, id, points, outDir, k));
    const combine = (variant: "baked" | "full"): PointResult[] =>
      points.map((p, i) => {
        const rs = runs.map((r) => r[variant][i]);
        const ratios = rs.map((x) => x.ratio).filter((x): x is number => x !== null && Number.isFinite(x));
        const ratio = ratios.length === rs.length ? median(ratios) : null;
        const spread = ratios.length ? Math.max(...ratios) / Math.min(...ratios) - 1 : NaN;
        const stable = ratios.length === rs.length && spread <= REPEAT_TOL;
        const visible = rs.every((x) => x.visible);
        const clipRt = Math.max(...rs.map((x) => x.clipRt));
        const clipBl = Math.max(...rs.map((x) => x.clipBl));
        const clipped = clipRt > 0 || clipBl > 0;
        const within = ratio !== null && Math.abs(Math.log2(ratio)) <= Math.log2(1 + TOLERANCE);
        // A point that is hidden in the runtime, or has no ratio (no Blender reference, a failed
        // sample), is a broken fixed point and FAILS; only clipping (both pictures saturated, no
        // information) leaves a point out of the verdict.
        const pass = !visible || ratio === null ? false : clipped ? null : within && stable;
        return {
          id: p.id, surface: p.surface, screen: rs[0].screen.map((v) => +v.toFixed(4)) as [number, number], visible, material: rs[0].material,
          runtime: +median(rs.map((x) => x.r)).toFixed(4), blender: Number.isFinite(rs[0].q) ? +rs[0].q.toFixed(4) : null,
          ratio: ratio === null ? null : +ratio.toFixed(3), ratios: rs.map((x) => (x.ratio === null ? null : +x.ratio.toFixed(3))), spread: Number.isFinite(spread) ? +spread.toFixed(4) : null, stable,
          clipped, clipFrac: { runtime: +clipRt.toFixed(3), blender: +clipBl.toFixed(3) }, cover: +Math.min(...rs.map((x) => x.cover)).toFixed(3), pass,
        };
      });
    out[id] = {
      stale: null,
      baked: combine("baked"), full: combine("full"),
      exposure: { baked: runs.map((r) => +r.exposure.baked.toFixed(3)), full: runs.map((r) => +r.exposure.full.toFixed(3)) },
      decode: points.map((p, i) => {
        const ds = runs.map((r) => r.decode[i]);
        const rr = ds.map((d) => d.ratio).filter((x): x is number => x !== null);
        const L = ds.map((d) => d.runtimeL).filter((x): x is number => x !== null);
        return { id: p.id, runtimeL: L.length ? +median(L).toPrecision(4) : null, lightmapL: ds[0].lightmapL === null ? null : +ds[0].lightmapL.toPrecision(4), ratio: rr.length ? +median(rr).toFixed(3) : null, ratios: ds.map((d) => (d.ratio === null ? null : +d.ratio.toFixed(3))) };
      }),
    };
  }
  const verdicts = Object.values(out).flatMap((c) => c.baked.map((p) => p.pass)).filter((p) => p !== null);
  const staleCameras = Object.entries(out).filter(([, c]) => c.stale).map(([id]) => id);
  // A current camera without any point has nothing measured: it fails rather than dropping out.
  const emptyCameras = Object.entries(out).filter(([, c]) => !c.stale && c.baked.length === 0).map(([id]) => id);
  const pass = staleCameras.length === 0 && emptyCameras.length === 0 && verdicts.length > 0 && verdicts.every((p) => p);
  return {
    tolerance: TOLERANCE, repeats, repeatTolerance: REPEAT_TOL,
    measure: `luminance of the inverted colour mapping, mean over a ${BLOCK} x ${BLOCK} block, divided by the image's near-field median; ratio runtime / Blender, median of ${repeats} independent page loads; a point passes when visible, unclipped in both pictures, within the tolerance and stable (max/min of the repeats - 1 <= ${REPEAT_TOL}); a hidden point or one without a ratio fails; a camera whose file hash differs from the one recorded with its points is a stale reference and fails`,
    staleCameras, emptyCameras, pass, cameras: out,
  };
}

function printTable(r: Awaited<ReturnType<typeof compareFixedPoints>>) {
  for (const [id, c] of Object.entries(r.cameras)) {
    if (c.stale) {
      console.log(`FAIL ${id}  ${c.stale.message}`);
      continue;
    }
    console.log(`${id}  exposure baked ${c.exposure.baked.join("/")}  full ${c.exposure.full.join("/")}`);
    for (const d of c.decode) console.log(`  decode ${d.id.padEnd(16)} runtime L ${d.runtimeL}  lightmap L ${d.lightmapL}  ratio ${d.ratio}  (repeats ${d.ratios.join(" ")})`);
    for (const v of ["baked", "full"] as const)
      for (const p of c[v])
        console.log(`  ${v.padEnd(5)} ${p.id.padEnd(16)} ${String(p.material).padEnd(20)} vis ${p.visible ? "y" : "n"}  rt ${p.runtime}  bl ${p.blender}  ratio ${p.ratio} [${p.ratios.join(" ")}] spread ${p.spread} cover ${p.cover}${p.clipped ? ` CLIPPED rt ${p.clipFrac.runtime} bl ${p.clipFrac.blender}` : ""}${p.pass === null ? "" : p.pass ? "  ok" : p.stable ? "  FAIL" : "  FAIL (unstable)"}`);
  }
  console.log(`fixed points vs Blender baked preview (tolerance ${r.tolerance}, ${r.repeats} repeats within ${r.repeatTolerance}): ${r.pass ? "PASS" : "FAIL"}`);
}

/**
 * Suitability of candidate world points as fixed points, judged WITHOUT the ratio: per candidate
 * the projected screen position, whether it is the first visible surface, its material, the
 * clear half-width (largest square, in px of the 1600 px picture, over which every ray hits the
 * same surface near the point; the Blender references are 1200 px wide, so 16 px here is 12 px
 * there), whether a +-12 px window stays inside both frames, and the coefficient of variation
 * (std / mean of the inverted luminance) of a 25 x 25 window in each picture. `minLevel` is the
 * lower of the two pictures' levels relative to their own near-field median (a darkness gate); the
 * two levels are not printed side by side so that picking stays independent of the ratio.
 * `blenderCode` is the brightness gate of the pick rule (2026-12-10): the mean 8-bit code (Rec.709
 * weights on the sRGB codes, 0-255) of the Blender baked reference over the comparison's own sample
 * block at the point. A point under MIN_BLENDER_CODE is not a stable point: at a few codes the 8-bit
 * quantisation and the print stage's toe dominate the ratio (diagnosed fault of R001 column_mid).
 */
export const PROBE_WIN = 12;
/** Pick rule: lowest Blender reference code (0-255) a fixed point may have. */
export const MIN_BLENDER_CODE = 20;
/** Mean Rec.709-weighted 8-bit sRGB code over the comparison's sample block at a screen fraction. */
async function codeAt(file: string, f: [number, number]): Promise<number> {
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const cx = Math.round(f[0] * info.width - 0.5), cy = Math.round(f[1] * info.height - 0.5);
  const r = Math.max(1, Math.round(((BLOCK - 1) / 2) * (info.width / BLOCK_REF_W)));
  let s = 0, n = 0;
  for (let y = cy - r; y <= cy + r; y++)
    for (let x = cx - r; x <= cx + r; x++) {
      if (x < 0 || y < 0 || x >= info.width || y >= info.height) continue;
      const i = (y * info.width + x) * info.channels;
      s += REC709[0] * data[i] + REC709[1] * data[i + 1] + REC709[2] * data[i + 2];
      n++;
    }
  return n ? s / n : NaN;
}
export async function probeCandidates(browser: Browser, url: string, id: string, cands: { id: string; world: [number, number, number] }[]) {
  const { page } = await openMatched(browser, url, id, 1600);
  await page.evaluate(() => window.__hp.lightTest({ bakedOnly: true, preview: true }));
  await settle(page);
  const png = await page.locator("canvas#world").screenshot({ type: "png" });
  const info = (await page.evaluate((p: [number, number, number][]) => window.__hp.lightPoints({ points: p }), cands.map((c) => c.world))) as { screen: [number, number]; visible: boolean; material: string | null; distance: number | null }[];
  const rt = await loadImg(png);
  const blFile = resolve(REPO, "renders", "dev", "light", `${id}_baked_color.png`);
  const bl = await loadImg(blFile);
  const kRt = nearMedian(rt), kBl = nearMedian(bl);
  const Hpx = rt.h, Wpx = rt.w;
  const radii = [4, 8, 12, 16, 20, 24];
  const rows: object[] = [];
  for (let i = 0; i < cands.length; i++) {
    const c = cands[i], s = info[i];
    // clear half-width from ray picks on square rings
    const picks: [number, number][] = [];
    const ringIdx: number[] = [];
    for (const r of radii) {
      for (let dx = -r; dx <= r; dx += 4) for (let dy = -r; dy <= r; dy += 4) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        picks.push([s.screen[0] + dx / Wpx, s.screen[1] + dy / Hpx]);
        ringIdx.push(r);
      }
    }
    const hits = (await page.evaluate((q: [number, number][]) => window.__hp.lightPoints({ pick: q }), picks)) as { point?: [number, number, number]; material: string | null }[];
    const tol = Math.max(0.5, 0.05 * (s.distance ?? 0));
    // A floor point is judged on its plane (a grazing ray's hit runs far along the floor within a few
    // pixels); any other surface by distance from the point.
    const onFloor = Math.abs(c.world[1]) < 0.05;
    let clear = 0;
    for (const r of radii) {
      const ok = hits.every((h, k) => ringIdx[k] !== r || (h.material === s.material && h.point && (onFloor ? Math.abs(h.point[1] - c.world[1]) < 0.02 : Math.hypot(h.point[0] - c.world[0], h.point[1] - c.world[1], h.point[2] - c.world[2]) < tol + r * 0.05)));
      if (!ok) break;
      clear = r;
    }
    const win = (im: Img, w: number) => {
      const cx = Math.round(s.screen[0] * im.w - 0.5), cy = Math.round(s.screen[1] * im.h - 0.5);
      const v: number[] = [];
      let inside = true;
      for (let y = cy - PROBE_WIN; y <= cy + PROBE_WIN; y++) for (let x = cx - PROBE_WIN; x <= cx + PROBE_WIN; x++) {
        if (x < 0 || y < 0 || x >= im.w || y >= im.h) { inside = false; continue; }
        v.push(im.x[y * im.w + x]);
      }
      const m = v.reduce((a, b) => a + b, 0) / v.length;
      const sd = Math.sqrt(v.reduce((a, b) => a + (b - m) * (b - m), 0) / v.length);
      return { cov: sd / m, level: m / w, inside };
    };
    const a = win(rt, kRt), b = win(bl, kBl);
    const code = await codeAt(blFile, s.screen);
    rows.push({
      id: c.id, world: c.world, screen: s.screen.map((v) => +v.toFixed(4)), visible: s.visible, material: s.material, distance: s.distance === null ? null : +s.distance.toFixed(2),
      clearPx1600: clear, clearPx1200: +(clear * 0.75).toFixed(1), insideFrames: a.inside && b.inside,
      covRuntime: +a.cov.toFixed(3), covBlender: +b.cov.toFixed(3), minLevel: +Math.min(a.level, b.level).toFixed(3),
      blenderCode: +code.toFixed(1), brightEnough: code >= MIN_BLENDER_CODE,
    });
  }
  await page.close();
  return rows as { id: string; world: [number, number, number]; screen: [number, number]; visible: boolean; material: string | null; distance: number | null; clearPx1600: number; clearPx1200: number; insideFrames: boolean; covRuntime: number; covBlender: number; minLevel: number; blenderCode: number; brightEnough: boolean }[];
}

const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(REPO, "scorer", "ui", "fixed_points.ts");
if (isMain) {
  const args = process.argv.slice(2);
  const served = await buildAndServe({ skipBuild: args.includes("--skip-build") });
  const { browser } = await launchChrome();
  try {
    if (args.includes("--probe")) {
      // --probe <camera> <candidates.json>: candidates = [{ "id": ..., "world": [x, y, z] }, ...]
      const id = args[args.indexOf("--probe") + 1];
      const cands = JSON.parse(readFileSync(resolve(args[args.indexOf("--probe") + 2]), "utf8"));
      const rows = await probeCandidates(browser, served.url, id, cands);
      for (const r of rows) console.log(JSON.stringify(r));
    } else if (args.includes("--pick")) {
      const id = args[args.indexOf("--pick") + 1];
      const fr = args.filter((a) => /^[\d.]+,[\d.]+$/.test(a)).map((a) => a.split(",").map(Number) as [number, number]);
      const { page } = await openMatched(browser, served.url, id, 1600);
      await page.evaluate(() => window.__hp.lightTest({ bakedOnly: true }));
      await settle(page);
      const hits = await page.evaluate((p: [number, number][]) => window.__hp.lightPoints({ pick: p }), fr);
      writeFileSync(resolve(REPO, "scorer", "out", `pick_${id}.png`), await page.locator("canvas#world").screenshot({ type: "png" }));
      console.log(JSON.stringify(fr.map((f, i) => ({ screen: f, ...(hits as object[])[i] }))));
      console.log("console errors:", JSON.stringify(((await page.evaluate(() => window.__hp.health())) as { consoleErrors: string[] }).consoleErrors).slice(0, 3000));
    } else {
      const dir = resolve(REPO, "scorer", "out");
      mkdirSync(dir, { recursive: true });
      const r = await compareFixedPoints(browser, served.url, dir);
      printTable(r);
      process.exitCode = r.pass ? 0 : 1;
      const jf = args.includes("--json") ? resolve(REPO, args[args.indexOf("--json") + 1]) : resolve(dir, "fixed_points.json");
      mkdirSync(dirname(jf), { recursive: true });
      writeFileSync(jf, JSON.stringify({ schema: "hp-fixed-points/1", measuredAt: new Date().toISOString(), ...r }, null, 2) + "\n");
    }
  } finally {
    await browser.close();
    await served.close();
  }
}
