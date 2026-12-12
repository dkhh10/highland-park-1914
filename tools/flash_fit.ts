// Lighting fit (light pass 10, D043 items 1 and 2): one flash-pan geometry shared by every
// flash-lit plate, only the charge per plate. Surfaces are world/lighting/flash_fit_surfaces.json
// (plate and render rectangles, role fit or holdout).
//
//   capture: npx tsx tools/flash_fit.ts capture --out build/light10/grid --geom 'up=0.6;side=0;cutoff=-1,45;soft=45' --charge 'R001=10,20,42;R108=3,9.75' [--skip-build]
//   measure: npx tsx tools/flash_fit.ts measure --dir build/light10/grid [--json out.json] [--only 'up=0.6;cutoff=45']
//
// capture renders each camera in the live 1914 mode (seed 1, t 1800 s, tier high), as
// tools/light_zone_variants.ts does, once per geometry x charge, through World.diag (flashCharge =
// the absolute charge, light pass 11: a camera whose shop_se.json strength is 0 can be scanned; flashUp, flashSide, flashCutoff, flashSoft; cutoff
// -1 = plain point source). File name: <cam>__up<u>_side<s>_cut<c>_soft<f>_q<charge>.png.
// measure reads every capture in the folder, takes the median printed luma per surface and per
// zone, and for each geometry picks, per plate, the charge with the least rms log2(render/plate)
// over the FIT surfaces plus a clip term; the geometry with the least rms over the fit plates
// (default R001 and R108) wins. Holdout surfaces are reported for the chosen setting only and
// never enter the choice. A diagnostic for the lighting owner; not a scorer input.
declare const window: any;

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import sharp from "sharp";
import { NEAR_FIELD } from "../world/src/photo1914.constants";

const REPO = resolve(import.meta.dirname, "..");
type Rect = [number, number, number, number];
type Surf = { role: "fit" | "holdout"; plate: Rect | "NEAR_FIELD"; render: Rect | "NEAR_FIELD"; what: string };
const NF: Rect = [NEAR_FIELD.x[0], NEAR_FIELD.x[1], NEAR_FIELD.y[0], NEAR_FIELD.y[1]];
const SURF = JSON.parse(readFileSync(resolve(REPO, "world/lighting/flash_fit_surfaces.json"), "utf8")).plates as Record<string, { surfaces: Record<string, Surf> }>;
const LIGHT = JSON.parse(readFileSync(resolve(REPO, "world/lighting/shop_se.json"), "utf8"));
const ZONES = JSON.parse(readFileSync(resolve(REPO, "world/materials/tone_regions.json"), "utf8")).regions as Record<string, Record<string, Rect>>;
/** Clip-term offset: shares below about 0.1 % are noise on both sides (pass 7b). */
const CLIP_EPS = 0.001;

const args = process.argv.slice(2);
const mode = args[0];
const opt = (k: string, d: string | null = null) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);

export type Geom = { up: number; side: number; cut: number; soft: number };
const gkey = (g: Geom) => `up${g.up}_side${g.side}_cut${g.cut}_soft${g.soft}`;
const fname = (cam: string, g: Geom, q: number) => `${cam}__${gkey(g)}_q${q}.png`;
function parseName(f: string) {
  const m = /^(R\d+)__up([-\d.]+)_side([-\d.]+)_cut([-\d.]+)_soft([-\d.]+)_q([-\d.]+)\.png$/.exec(f);
  return m ? { cam: m[1], g: { up: +m[2], side: +m[3], cut: +m[4], soft: +m[5] }, q: +m[6] } : null;
}
function parseList(s: string): Record<string, number[]> {
  return Object.fromEntries(s.split(";").filter(Boolean).map((kv) => { const [k, v] = kv.split("="); return [k.trim(), v.split(",").map(Number)]; }));
}

async function lumaOf(file: string, crop?: number[] | null) {
  let img = sharp(file).removeAlpha();
  if (crop) img = img.extract({ left: crop[0], top: crop[1], width: crop[2], height: crop[3] });
  const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
  const n = info.width * info.height, ch = info.channels, v = new Float32Array(n);
  for (let i = 0; i < n; i++) v[i] = (0.2126 * data[i * ch] + 0.7152 * data[i * ch + 1] + 0.0722 * data[i * ch + 2]) / 255;
  return { w: info.width, h: info.height, v };
}
type Img = Awaited<ReturnType<typeof lumaOf>>;
function region(img: Img, r: Rect) {
  const o: number[] = [];
  for (let y = Math.floor(r[2] * img.h); y < Math.floor(r[3] * img.h); y++) for (let x = Math.floor(r[0] * img.w); x < Math.floor(r[1] * img.w); x++) o.push(img.v[y * img.w + x]);
  return Float64Array.from(o).sort();
}
const med = (a: ArrayLike<number>) => a[Math.floor(a.length / 2)];

/** Printed values of one image: surfaces, zones (absolute), frame, thirds, clip share. */
export async function measureImage(file: string, cam: string, side: "plate" | "render", crop?: number[] | null) {
  const img = await lumaOf(file, crop);
  const o: Record<string, number> = {};
  for (const [k, s] of Object.entries(SURF[cam].surfaces)) {
    const r = s[side];
    o[k] = med(region(img, r === "NEAR_FIELD" ? NF : r));
  }
  for (const [k, r] of Object.entries(ZONES[cam] ?? {})) o[`zone.${k}`] = med(region(img, r));
  o.frame = med(region(img, [0, 1, 0, 1]));
  o.top = med(region(img, [0, 1, 0, 1 / 3]));
  o.bottom = med(region(img, [0, 1, 2 / 3, 1]));
  const all = Float32Array.from(img.v).sort();
  const top = all[Math.floor(0.999 * all.length)];
  const nf = region(img, NF);
  o.clip = nf.filter((x) => x >= 0.95 * top).length / nf.length;
  return o;
}
const platesCache: Record<string, Record<string, number>> = {};
export async function plateValues(cam: string) {
  if (!platesCache[cam]) {
    const cf = JSON.parse(readFileSync(resolve(REPO, "world/cameras", `${cam}.json`), "utf8"));
    platesCache[cam] = await measureImage(resolve(REPO, cf.photoFile), cam, "plate", cf.photoCrop);
  }
  return platesCache[cam];
}
/** log2 render/plate per surface; rms over the role's surfaces (fit adds the clip term). */
export function errors(cam: string, r: Record<string, number>, p: Record<string, number>) {
  const e: Record<string, number> = {};
  for (const k of Object.keys(SURF[cam].surfaces)) e[k] = Math.log2(Math.max(r[k], 1e-4) / Math.max(p[k], 1e-4));
  e.clip = Math.log2((r.clip + CLIP_EPS) / (p.clip + CLIP_EPS));
  const fitK = Object.entries(SURF[cam].surfaces).filter(([, s]) => s.role === "fit").map(([k]) => k).concat("clip");
  const holdK = Object.entries(SURF[cam].surfaces).filter(([, s]) => s.role === "holdout").map(([k]) => k);
  const rms = (ks: string[]) => Math.sqrt(ks.reduce((a, k) => a + e[k] * e[k], 0) / Math.max(1, ks.length));
  return { e, fit: rms(fitK), holdout: rms(holdK), fitK, holdK };
}

async function capture() {
  const { buildAndServe, launchChrome } = await import("../scorer/ui/harness");
  const out = resolve(REPO, opt("--out", "build/light10/grid")!);
  mkdirSync(out, { recursive: true });
  const G = parseList(opt("--geom", "up=0.6;side=0;cut=34;soft=45")!.replace("cutoff=", "cut="));
  const Q = parseList(opt("--charge", "")!);
  const geoms: Geom[] = [];
  for (const up of G.up ?? [0.6]) for (const side of G.side ?? [0]) for (const cut of G.cut ?? [-1]) for (const soft of G.soft ?? [0]) geoms.push({ up, side, cut, soft: cut < 0 ? 0 : soft });
  const uniq = [...new Map(geoms.map((g) => [gkey(g), g])).values()];
  const served = await buildAndServe({ skipBuild: args.includes("--skip-build") });
  const { browser } = await launchChrome();
  try {
    for (const cam of Object.keys(Q)) {
      if (!LIGHT.flash.perCamera[cam]) throw new Error(`${cam}: no flash entry in shop_se.json`);
      const todo = uniq.flatMap((g) => Q[cam].map((q) => ({ g, q }))).filter(({ g, q }) => !existsSync(resolve(out, fname(cam, g, q))));
      if (!todo.length) continue;
      const cf = JSON.parse(readFileSync(resolve(REPO, "world/cameras", `${cam}.json`), "utf8"));
      const width = 1600, height = Math.round(width / (cf.sensorAspect ?? 1.5));
      const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
      const qs = new URLSearchParams({ state: cf.state, slice: "magneto", seed: "1", t: "1800", tier: "high", render: "1", matched: cam, photo: "1", diag: "perf" });
      await page.goto(`${served.url}?${qs}`);
      await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.scene().built, null, { timeout: 180000 });
      await page.waitForFunction(() => window.__hp.simNow() >= 1800000, null, { timeout: 180000 });
      await page.evaluate(() => window.__hp.whenIdle(60000));
      await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
      await page.waitForFunction(() => window.__hp.lighting().pendingTextures === 0, null, { timeout: 180000 });
      for (const { g, q } of todo) {
        const d = { haze: true, hazeScale: null, flashScale: 1, flashCharge: q, flashUp: g.up, flashSide: g.side, flashCutoff: g.cut, flashSoft: g.soft };
        await page.evaluate((o: object) => window.__hpDiag(o), d);
        await page.evaluate("new Promise((ok) => { let n = 0; const f = () => (++n >= 40 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })");
        await page.waitForFunction(() => window.__hp.lighting().settled, null, { timeout: 60000 });
        await page.evaluate("new Promise((ok) => { let n = 0; const f = () => (++n >= 4 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })");
        let png: Buffer | null = null;
        for (let attempt = 0; !png; attempt++) {
          try {
            png = await page.locator("canvas#world").screenshot({ type: "png", timeout: 120000 });
          } catch (err) {
            if (attempt >= 2) throw err;
            console.log(`${cam} ${gkey(g)} q${q}: screenshot retry (${(err as Error).name})`);
          }
        }
        writeFileSync(resolve(out, fname(cam, g, q)), png);
        console.log(`${cam} ${gkey(g)} q${q}`);
      }
      await page.evaluate((o: object) => window.__hpDiag(o), { flashScale: 1, flashCharge: null, flashUp: null, flashSide: null, flashCutoff: null, flashSoft: null });
      await page.close();
    }
  } finally {
    await browser.close();
    await served.close();
  }
}

async function measure() {
  const dir = resolve(REPO, opt("--dir", "build/light10/grid")!);
  const fitCams = (opt("--fit", "R001,R108") as string).split(",");
  const only = opt("--only") ? parseList(opt("--only")!) : null;
  const rows: { cam: string; g: Geom; q: number; file: string; r: Record<string, number>; E: ReturnType<typeof errors> }[] = [];
  for (const f of readdirSync(dir).sort()) {
    const n = parseName(f);
    if (!n || !SURF[n.cam]) continue;
    if (only && Object.entries(only).some(([k, v]) => !v.includes((n.g as Record<string, number>)[k]))) continue;
    const r = await measureImage(resolve(dir, f), n.cam, "render");
    rows.push({ ...n, file: f, r, E: errors(n.cam, r, await plateValues(n.cam)) });
  }
  // best charge per (geometry, camera), charges bounded to [0, --bound] (D045 item 2: 42, the
  // best-constrained plate). A scan whose least fit sits at the upper bound has no minimum inside
  // the bound and does not identify the charge: the plate's present shop_se.json strength is used
  // (it must be among the captures) and the row is flagged "kept".
  const bound = +(opt("--bound", "42") as string);
  const byG = new Map<string, { g: Geom; best: Record<string, (typeof rows)[number]>; kept: Record<string, boolean> }>();
  for (const row of rows) {
    if (row.q > bound) continue;
    const k = gkey(row.g);
    if (!byG.has(k)) byG.set(k, { g: row.g, best: {}, kept: {} });
    const b = byG.get(k)!.best;
    if (!b[row.cam] || row.E.fit < b[row.cam].E.fit) b[row.cam] = row;
  }
  for (const x of byG.values()) {
    for (const [cam, r] of Object.entries(x.best)) {
      const qs = rows.filter((o) => o.cam === cam && gkey(o.g) === gkey(x.g) && o.q <= bound).map((o) => o.q);
      const top = Math.max(...qs);
      if (r.q === top && top >= bound && qs.length > 1) {
        const present = LIGHT.flash.perCamera[cam]?.flash ? LIGHT.flash.rule.charge : 0; // bake 16: the rule's strength
        const pr = rows.find((o) => o.cam === cam && gkey(o.g) === gkey(x.g) && o.q === present);
        if (pr && present !== top) { x.best[cam] = pr; x.kept[cam] = true; }
      }
    }
  }
  const table = [...byG.values()]
    .filter((x) => fitCams.every((c) => x.best[c]))
    .map((x) => ({ ...x, joint: Math.sqrt(fitCams.reduce((a, c) => a + x.best[c].E.fit ** 2, 0) / fitCams.length) }))
    .sort((a, b) => a.joint - b.joint);
  const lines: string[] = [];
  lines.push(`geometry                          joint  ${fitCams.map((c) => `${c}: q  fit  hold`.padEnd(24)).join("")}`);
  for (const t of table) lines.push(`${gkey(t.g).padEnd(32)} ${t.joint.toFixed(3)}  ${fitCams.map((c) => `${(String(t.best[c].q) + (t.kept[c] ? "k" : "")).padStart(7)} ${t.best[c].E.fit.toFixed(2)} ${t.best[c].E.holdout.toFixed(2)}`.padEnd(24)).join("")}`);
  console.log(lines.join("\n"));
  const plates: Record<string, Record<string, number>> = {};
  for (const c of new Set(rows.map((r) => r.cam))) plates[c] = await plateValues(c);
  const j = opt("--json");
  if (j) writeFileSync(resolve(REPO, j), JSON.stringify({ dir: opt("--dir", "build/light10/grid"), fitCams, plates, ranking: table.map((t) => ({ geom: t.g, joint: +t.joint.toFixed(4), perCam: Object.fromEntries(Object.entries(t.best).map(([c, r]) => [c, { charge: r.q, kept: !!t.kept[c], fit: +r.E.fit.toFixed(3), holdout: +r.E.holdout.toFixed(3), e: Object.fromEntries(Object.entries(r.E.e).map(([k, v]) => [k, +v.toFixed(3)])), render: Object.fromEntries(Object.entries(r.r).map(([k, v]) => [k, +v.toFixed(4)])) }])) })), all: rows.map((r) => ({ cam: r.cam, geom: r.g, charge: r.q, fit: +r.E.fit.toFixed(3), holdout: +r.E.holdout.toFixed(3) })) }, null, 1) + "\n");
}

if (mode === "capture") await capture();
else if (mode === "measure") await measure();
else if (mode === "plates") { for (const c of Object.keys(SURF)) console.log(c, JSON.stringify(Object.fromEntries(Object.entries(await plateValues(c)).map(([k, v]) => [k, +v.toFixed(4)])))); }
else if (mode) {
  // single images: npx tsx tools/flash_fit.ts R001 a.png b.png
  const cam = mode;
  const p = await plateValues(cam);
  console.log("plate", JSON.stringify(Object.fromEntries(Object.entries(p).map(([k, v]) => [k, +v.toFixed(4)]))));
  for (const f of args.slice(1)) {
    const r = await measureImage(resolve(f), cam, "render");
    const E = errors(cam, r, p);
    console.log(f, `fit ${E.fit.toFixed(3)} holdout ${E.holdout.toFixed(3)}`, JSON.stringify(Object.fromEntries(Object.entries(E.e).map(([k, v]) => [k, +v.toFixed(2)]))));
    console.log(`  render/plate: frame ${(r.frame / p.frame).toFixed(2)} top ${(r.top / p.top).toFixed(2)} bottom ${(r.bottom / p.bottom).toFixed(2)}; top/near ${(r.top / r.nearField).toFixed(2)} (plate ${(p.top / p.nearField).toFixed(2)}); clip ${r.clip.toFixed(4)} (plate ${p.clip.toFixed(4)})`);
  }
}
