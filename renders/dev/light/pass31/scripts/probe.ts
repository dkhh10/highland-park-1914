// Light pass 31 probe: one camera, live, colour or photo mode; captures under diag toggles (no
// reload) and under texture overrides (page.route on the wood_plank maps; one page per override).
// Scene-linear luminance in colour mode = inverse of the colour mapping (photo1914.constants.ts
// sceneLinearForDisplay) at the exposure the frame was drawn with (__hp.lighting().exposure),
// with the exposure held (readback cadence 0) after the first settled frame.
//
//   npx tsx build/p31/probe.ts --cam R004 --state B --mode colour|photo --out build/p31/probe/R004
//        [--diag base,noglobe,nokey,nohaze,nospec,noglass] [--tex base,flatN,seamRough,seamAlb]
//        [--seams] [--lamps] [--skip-build] [--pose x,y,z,yaw,pitch,hfov]
declare const window: any;
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import sharp from "sharp";
import { buildAndServe, launchChrome, REPO } from "../../scorer/ui/harness";
import { COLOUR_MAP } from "../../world/src/photo1914.constants";
import { loadPlant } from "../../world/src/layout";
import { expandEnvInstances, ENV_ASSETS } from "../../world/src/instances";
import { applyLampVariation, lampVariationOf } from "../../world/src/lampVariation";
import { loadLibrary } from "../../world/src/materials/library";

const args = process.argv.slice(2);
const opt = (k: string, d: string | null) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const cam = opt("--cam", "R004")!;
const state = opt("--state", "B")!;
const mode = opt("--mode", "colour")!;
const outDir = resolve(REPO, opt("--out", `build/p31/probe/${cam}_${mode}`)!);
mkdirSync(outDir, { recursive: true });
const diagList = opt("--diag", "base")!.split(",");
const texList = opt("--tex", "base")!.split(",");
const FT = 0.3048;

const DIAG: Record<string, object> = {
  base: {},
  noglobe: { lampGlobeScale: 0 },
  nokey: { key: false },
  nohaze: { haze: false },
  nospec: { specLm: 0 },
  noglass: { glassScale: 0 },
};
const RESET = { lampGlobeScale: 1, key: true, haze: true, specLm: 1, glassScale: 1 };

// ---- texture overrides (wood_plank maps), made from the shipped files ----
const T = resolve(REPO, "assets/tex/mat.env.wood_plank.");
async function rawOf(k: string) {
  const { data, info } = await sharp(T + k + ".webp").raw().toBuffer({ resolveWithObject: true });
  return { d: Buffer.from(data), w: info.width, h: info.height, c: info.channels };
}
const NV = 26;
/** rows within 2.5 px of a seam centre: (y + 0.5) mod per near 0 */
const seamDist = (y: number, H: number) => { const per = H / NV; const f = ((y + 0.5) / per) % 1; return Math.min(f, 1 - f) * per; };
async function texOverride(name: string): Promise<Record<string, Buffer>> {
  if (name === "base") return {};
  const out: Record<string, Buffer> = {};
  const enc = async (r: { d: Buffer; w: number; h: number; c: number }) => sharp(r.d, { raw: { width: r.w, height: r.h, channels: r.c as 3 } }).webp({ lossless: true }).toBuffer();
  if (name === "flatN") {
    const n = await rawOf("normal");
    for (let i = 0; i < n.w * n.h; i++) { n.d[i * n.c] = 128; n.d[i * n.c + 1] = 128; n.d[i * n.c + 2] = 255; }
    out.normal = await enc(n);
  }
  if (name === "seamRough" || name === "seamAll") {
    // seam rows (within 3 px) take the roughness of the plank interior row 6 px away (same column)
    const o = await rawOf("orm");
    const src = Buffer.from(o.d);
    for (let y = 0; y < o.h; y++) {
      if (seamDist(y, o.h) >= 3) continue;
      const per = o.h / NV, k = Math.round((y + 0.5) / per), centre = k * per - 0.5;
      const ys = Math.round(y < centre ? centre - 7 : centre + 7);
      const yy = ((ys % o.h) + o.h) % o.h;
      for (let x = 0; x < o.w; x++) o.d[(y * o.w + x) * o.c + 1] = src[(yy * o.w + x) * o.c + 1];
    }
    out.orm = await enc(o);
  }
  if (name === "seamAll") {
    const n = await rawOf("normal");
    for (let y = 0; y < n.h; y++) if (seamDist(y, n.h) < 3) for (let x = 0; x < n.w; x++) { const i = (y * n.w + x) * n.c; n.d[i] = 128; n.d[i + 1] = 128; n.d[i + 2] = 255; }
    out.normal = await enc(n);
  }
  if (name === "seamFlatN") {
    const n = await rawOf("normal");
    for (let y = 0; y < n.h; y++) if (seamDist(y, n.h) < 3) for (let x = 0; x < n.w; x++) { const i = (y * n.w + x) * n.c; n.d[i] = 128; n.d[i + 1] = 128; n.d[i + 2] = 255; }
    out.normal = await enc(n);
  }
  if (name === "seamAlbPlank") {
    // seams take the board albedo (to see what the dark gap colour contributes)
    const a = await rawOf("albedo");
    const src = Buffer.from(a.d);
    for (let y = 0; y < a.h; y++) {
      if (seamDist(y, a.h) >= 3) continue;
      const per = a.h / NV, k = Math.round((y + 0.5) / per), centre = k * per - 0.5;
      const yy = (((Math.round(y < centre ? centre - 7 : centre + 7)) % a.h) + a.h) % a.h;
      for (let x = 0; x < a.w; x++) for (let c = 0; c < 3; c++) a.d[(y * a.w + x) * a.c + c] = src[(yy * a.w + x) * a.c + c];
    }
    out.albedo = await enc(a);
  }
  return out;
}

// ---- seams: plant Y of the board seams (library uvScaleAcross; texture v = (1 - Y m) s sV + 1 - s) ----
const LIB = loadLibrary(JSON.parse(readFileSync(resolve(REPO, "world/materials/library.json"), "utf8")));
const slot = LIB.slots.get("mat.env.wood_plank")!;
const sV = slot.uvScaleAcross ?? 1, s = 1 / slot.tile_m;
/** v of plant Y (ft) */
const vOf = (Y: number) => (1 - Y * FT) * s * sV + 1 - s;
function seamYs(Y0: number, Y1: number): number[] {
  // v changes by -s sV FT per ft; seams where v*NV is an integer
  const out: number[] = [];
  const va = vOf(Y0) * NV, vb = vOf(Y1) * NV;
  for (let k = Math.ceil(Math.min(va, vb)); k <= Math.floor(Math.max(va, vb)); k++) out.push((1 - ((k / NV - 1 + s) / (s * sV))) / FT);
  return out.sort((a, b) => a - b);
}

type Img = { w: number; h: number; d: Buffer; c: number };
async function load(png: Buffer): Promise<Img> {
  const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { w: info.width, h: info.height, d: data, c: info.channels };
}
const srgbToLin = (v: number) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
/** scene-linear luminance (colour mode) or printed luma 0-1 (photo mode) of a pixel */
function val(img: Img, x: number, y: number, exposure: number): number {
  const i = (Math.round(y) * img.w + Math.round(x)) * img.c;
  if (mode !== "colour") return (0.2126 * img.d[i] + 0.7152 * img.d[i + 1] + 0.0722 * img.d[i + 2]) / 255;
  const ch = [0, 1, 2].map((k) => {
    const m = Math.min(srgbToLin(img.d[i + k] / 255), 0.999);
    return m / (COLOUR_MAP.gain - m / COLOUR_MAP.shoulder) / exposure;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

const cf = JSON.parse(readFileSync(resolve(REPO, "world/cameras", `${cam}.json`), "utf8"));
const width = 1600, height = Math.round(width / (cf.sensorAspect ?? 1.5));
const regionsFile = resolve(REPO, "build/p31/regions.json");
const REG = JSON.parse(readFileSync(regionsFile, "utf8"))[cam] as Record<string, number[]>;

const served = await buildAndServe({ skipBuild: args.includes("--skip-build") });
const { browser } = await launchChrome();
const result: Record<string, unknown> = { cam, mode, regions: REG };
try {
  for (const tx of texList) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    const ov = await texOverride(tx);
    for (const [k, buf] of Object.entries(ov)) await page.route(`**/mat.env.wood_plank.${k}*.webp`, (r) => r.fulfill({ status: 200, contentType: "image/webp", body: buf }));
    const q = new URLSearchParams({ state, slice: "magneto", seed: "1", t: "1800", tier: "high", render: "1", matched: cam, diag: "perf", floorterms: "1" });
    if (mode === "photo") q.set("photo", "1");
    await page.goto(`${served.url}?${q}`);
    await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.scene().built, null, { timeout: 180000 });
    await page.waitForFunction(() => window.__hp.simNow() >= 1800000, null, { timeout: 180000 });
    await page.evaluate(() => window.__hp.whenIdle(60000));
    await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
    await page.waitForFunction(() => window.__hp.lighting().pendingTextures === 0, null, { timeout: 180000 });
    await page.evaluate("new Promise((ok) => { let n = 0; const f = () => (++n >= 40 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })");
    await page.waitForFunction(() => window.__hp.lighting().settled, null, { timeout: 60000 });
    await page.evaluate("new Promise((ok) => { let n = 0; const f = () => (++n >= 4 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })");
    await page.evaluate(() => window.__hpReadbackEvery(0)); // exposure held from here
    // seam and lamp projections (once per page)
    // Seam rows: the slot-texture UV debug view (World.lightTest texUV: G = fract(v), 8 bit) along a
    // horizontal screen row over open floor; a horizontal row meets the floor plane in a line
    // parallel to the image plane, so v is affine in screen x: v = a + b x by least squares on the
    // unwrapped samples, seams where 26 v is an integer (texture rows k x 1024/26).
    const seamRows: { name: string; y: number; x0: number; x1: number; seamsX: number[]; fitRms: number; b: number }[] = [];
    if (args.includes("--seams")) {
      await page.evaluate(() => window.__hp.lightTest({ bakedOnly: false, texUV: true }));
      await page.evaluate("new Promise((ok) => { let n = 0; const f = () => (++n >= 6 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })");
      const uvPng = await page.locator("canvas#world").screenshot({ type: "png", timeout: 120000 });
      writeFileSync(resolve(outDir, `${cam}_${mode}_${tx}_texUV.png`), uvPng);
      await page.evaluate(() => window.__hp.lightTest({ bakedOnly: false }));
      await page.evaluate("new Promise((ok) => { let n = 0; const f = () => (++n >= 6 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })");
      const U = await load(uvPng);
      for (const [name, yf, x0f, x1f] of (JSON.parse(readFileSync(regionsFile, "utf8")).seamRows?.[cam] ?? []) as [string, number, number, number][]) {
        const y = Math.round(yf * U.h), x0 = Math.round(x0f * U.w), x1 = Math.round(x1f * U.w);
        const xs: number[] = [], vs: number[] = [];
        let prev: number | null = null, off = 0;
        for (let x = x0; x <= x1; x++) {
          const i = (y * U.w + x) * U.c;
          if (U.d[i + 2] < 128) { prev = null; continue; }
          const g = (U.d[i + 1] + 0.5) / 256;
          if (prev !== null) { if (g - prev > 0.5) off -= 1; else if (prev - g > 0.5) off += 1; }
          prev = g;
          xs.push(x); vs.push(g + off);
        }
        // trimmed least squares: other slot-textured surfaces on the row (legs, boxes) are dropped
        // start from the median local slope and median intercept (robust to boxes and legs on the row)
        const sl: number[] = [];
        for (let k = 1; k < xs.length; k++) if (xs[k] === xs[k - 1] + 1) sl.push(vs[k] - vs[k - 1]);
        sl.sort((p, q) => p - q);
        let b = sl[Math.floor(sl.length / 2)] ?? 0;
        const ic = xs.map((x, k) => vs[k] - b * x).sort((p, q) => p - q);
        let a = ic[Math.floor(ic.length / 2)] ?? 0, rms = 0;
        let keep = xs.map((_, k) => k).filter((k) => Math.abs(vs[k] - (a + b * xs[k])) < 0.006);
        for (let it = 0; it < 6; it++) {
          const n = keep.length, mx = keep.reduce((q, k) => q + xs[k], 0) / n, mv = keep.reduce((q, k) => q + vs[k], 0) / n;
          let sxy = 0, sxx = 0;
          for (const k of keep) { sxy += (xs[k] - mx) * (vs[k] - mv); sxx += (xs[k] - mx) ** 2; }
          b = sxy / sxx; a = mv - b * mx;
          rms = Math.sqrt(keep.reduce((q, k) => q + (vs[k] - (a + b * xs[k])) ** 2, 0) / n);
          const lim = Math.min(Math.max(2.5 * rms, 0.004), 0.006);
          keep = xs.map((_, k) => k).filter((k) => Math.abs(vs[k] - (a + b * xs[k])) < lim);
        }
        // a row segment is used only where the floor's own UV fits (|residual| < 0.004 in v)
        const onFloor = new Set(keep.map((k) => xs[k]));
        const seamsX: number[] = [];
        const ka = (a + b * x0) * NV, kb = (a + b * x1) * NV;
        for (let k = Math.ceil(Math.min(ka, kb)); k <= Math.floor(Math.max(ka, kb)); k++) seamsX.push((k / NV - a) / b);
        seamRows.push({ name, y, x0, x1, seamsX: seamsX.sort((p, q) => p - q), fitRms: rms, b, onFloor } as any);
        console.log(`   seam row ${name} y ${y}: ${seamsX.length} seams, ${(1 / Math.abs(b * NV)).toFixed(2)} px per board, fit rms ${(rms * NV).toFixed(3)} board, floor px ${keep.length} of ${xs.length}`);
      }
    }
    let lampScreen: { X: number; Y: number; lit: boolean; screen?: [number, number]; visible?: boolean; rpx: number }[] = [];
    if (args.includes("--lamps")) {
      const plant = loadPlant(JSON.parse(readFileSync(resolve(REPO, "world/layout/plant.json"), "utf8")));
      const set = applyLampVariation(expandEnvInstances(plant), lampVariationOf(plant));
      const lamps = (set.assets[ENV_ASSETS.lamp] ?? []) as { X: number; Y: number; Z: number; lit?: boolean }[];
      const zb = (plant.structure["bldg.shop"] as any).lighting.bottomHeight.ft;
      const cp = cf.position;
      const near = lamps.filter((l) => l.X < cp.X - 5 && l.X > cp.X - 120 && Math.abs(l.Y - cp.Y) < 40);
      // dome centre about 0.4 ft above the rim (rim at bottomHeight + dZ; Z carries dZ)
      const P = near.map((l) => [l.X * FT, (zb + (l.Z ?? 0) + 0.4) * FT, -l.Y * FT]);
      const r = (await page.evaluate((p: number[][]) => window.__hp.lightPoints({ points: p }), P)) as { screen?: [number, number]; visible?: boolean }[];
      lampScreen = near.map((l, i) => { const d = Math.hypot((l.X - cp.X) * FT, (l.Y - cp.Y) * FT); return { X: l.X, Y: l.Y, lit: l.lit !== false, ...r[i], rpx: (0.75 * FT * width) / (2 * Math.tan((cf.hfov_deg * Math.PI) / 360) * d) }; });
    }
    for (const dv of diagList) {
      await page.evaluate((x: object) => window.__hpDiag(x), { ...RESET, ...DIAG[dv] });
      await page.evaluate("new Promise((ok) => { let n = 0; const f = () => (++n >= 12 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })");
      const lt = (await page.evaluate(() => window.__hp.lighting())) as { exposure: number };
      const png = await page.locator("canvas#world").screenshot({ type: "png", timeout: 120000 });
      const tag = `${tx}_${dv}`;
      writeFileSync(resolve(outDir, `${cam}_${mode}_${tag}.png`), png);
      const img = await load(png);
      const ex = lt.exposure;
      const reg: Record<string, number> = {};
      for (const [k, r] of Object.entries(REG)) {
        let sum = 0, n = 0;
        for (let y = Math.floor(r[2] * img.h); y < Math.floor(r[3] * img.h); y++) for (let x = Math.floor(r[0] * img.w); x < Math.floor(r[1] * img.w); x++) { sum += val(img, x, y, ex); n++; }
        reg[k] = sum / n;
      }
      if (lampScreen.length) {
        let sum = 0, n = 0;
        for (const l of lampScreen) {
          if (!l.screen || l.screen[0] < 0 || l.screen[0] > 1 || l.screen[1] < 0 || l.screen[1] > 1) continue;
          const cx = l.screen[0] * img.w, cy = l.screen[1] * img.h, rr = Math.max(2, l.rpx);
          for (let y = Math.floor(cy - rr * 0.6); y <= cy + rr * 0.6; y++) for (let x = Math.floor(cx - rr); x <= cx + rr; x++) if (x >= 0 && y >= 0 && x < img.w && y < img.h) { sum += val(img, x, y, ex); n++; }
        }
        reg["lamp domes"] = n ? sum / n : NaN;
        reg["lamp dome px"] = n;
      }
      const seams: unknown[] = [];
      for (const sr of seamRows) {
        // value at the seam: the pixel the seam line falls in, and the max over +-1 px (a bright
        // edge beside a dark gap); plank: median of the middle half between neighbouring seams
        const rows: { x: number; seam: number; seamMax: number; seamMin: number; plank: number }[] = [];
        const S = sr.seamsX;
        for (let i = 1; i + 1 < S.length; i++) {
          const x = S[i];
          const of = (sr as any).onFloor as Set<number>;
          let clean = true;
          for (let xx = Math.ceil(Math.min(S[i - 1], x - 6)); xx <= Math.floor(Math.max(S[i + 1], x + 6)); xx++) if (!of.has(xx)) { clean = false; break; }
          if (!clean) continue;
          const seam = val(img, x, sr.y, ex);
          let seamMax = seam, seamMin = seam;
          for (let dx = -1; dx <= 1; dx++) { const v = val(img, x + dx, sr.y, ex); seamMax = Math.max(seamMax, v); seamMin = Math.min(seamMin, v); }
          const pl: number[] = [];
          for (const o of [S[i - 1], S[i + 1]]) {
            const lo = Math.min(x, o) + Math.abs(o - x) * 0.25, hi = Math.min(x, o) + Math.abs(o - x) * 0.75;
            for (let xx = Math.ceil(lo); xx <= Math.floor(hi); xx++) pl.push(val(img, xx, sr.y, ex));
          }
          if (!pl.length) continue;
          pl.sort((p, q) => p - q);
          const plank = pl[Math.floor(pl.length / 2)];
          const prof = [-6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6].map((d) => val(img, x + d, sr.y, ex) / plank);
          rows.push({ x: +x.toFixed(1), seam, seamMax, seamMin, plank, prof, max3: Math.max(...prof.slice(3, 10)) } as any);
        }
        const profMean = rows.length ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((k) => +(rows.reduce((q, r: any) => q + r.prof[k], 0) / rows.length).toFixed(3)) : [];
        const pick = rows.length > 5 ? [0.1, 0.3, 0.5, 0.7, 0.9].map((f) => rows[Math.floor(f * (rows.length - 1))]) : rows;
        const mean = (f: (r: (typeof rows)[0]) => number) => (rows.length ? rows.reduce((q, r) => q + f(r), 0) / rows.length : null);
        seams.push({ dist: sr.name, y: sr.y, pxPerBoard: +(1 / Math.abs(sr.b * NV)).toFixed(2), five: pick, meanRatio: mean((r) => r.seam / r.plank), meanMaxRatio: mean((r) => r.seamMax / r.plank), meanMinRatio: mean((r) => r.seamMin / r.plank), brighterShare: mean((r) => (r.seamMax > r.plank * 1.05 ? 1 : 0)), max3Ratio: mean((r: any) => r.max3), bright3Share: mean((r: any) => (r.max3 > 1.05 ? 1 : 0)), profMean, n: rows.length });
      }
      (result[tag] = { exposure: ex, regions: reg, seams });
      console.log(`== ${cam} ${mode} ${tag} exposure ${ex.toFixed(3)} ${Object.entries(reg).map(([k, v]) => `${k} ${v.toExponential(3)}`).join(" | ")}`);
      for (const sm of seams as any[]) console.log(`   seams ${sm.dist} y ${sm.y}: n ${sm.n}, ${sm.pxPerBoard} px/board, seam/plank ${sm.meanRatio?.toFixed(3)}, max(+-1px)/plank ${sm.meanMaxRatio?.toFixed(3)}, min(+-1px)/plank ${sm.meanMinRatio?.toFixed(3)}, +5% bright (+-1) ${sm.brighterShare?.toFixed(2)}, max(+-3)/plank ${sm.max3Ratio?.toFixed(3)}, +5% bright (+-3) ${sm.bright3Share?.toFixed(2)}\n      profile -6..6 px: ${sm.profMean.join(" ")}`);
    }
    if (lampScreen.length) result.lamps = lampScreen;
    await page.close();
  }
} finally {
  await browser.close();
  await served.close();
}
writeFileSync(resolve(outDir, `${cam}_${mode}_probe.json`), JSON.stringify(result, null, 1) + "\n");
