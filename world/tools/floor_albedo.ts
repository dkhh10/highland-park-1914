/**
 * Light pass 20: CPU evaluation of the runtime floor albedo (lit.ts fromSlot, mode "floor",
 * isFloorFrag = 1), the same chain in the same order, sampled by stratified Monte Carlo over each
 * room's floor. Used to state the area-mean floor albedo per room before and after a floor-mask
 * change (D097 ruling 2: the mean must stay so the baked bounce stays valid without a rebake),
 * and the tone profile across the magneto line.
 *
 * Left out (unchanged by a mask change, and multiplicative): AO grime (baked AO) and the per-state
 * line AO; the litter speck is taken at its sharp-image value (fade 0, rim = edge).
 * Luminance Y = Rec.709 weights of linear RGB.
 *
 *   npx tsx world/tools/floor_albedo.ts [--mask path.webp|png] [--n 4000000] [--json out.json]
 */
import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { grimeFlattenBound, grimeFlattenK, loadLibrary } from "../src/materials/library";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const arg = (k: string, d?: string) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? process.argv[i + 1] : d;
};
const LIB = JSON.parse(fs.readFileSync(path.join(ROOT, "world/materials/library.json"), "utf8"));
const PLANT = JSON.parse(fs.readFileSync(path.join(ROOT, "world/layout/plant.json"), "utf8"));
const LM = JSON.parse(fs.readFileSync(path.join(ROOT, "assets/light/shop_se.lightmap.json"), "utf8"));
const G = LIB.grimeModel;
const LOADED = loadLibrary(JSON.parse(fs.readFileSync(path.join(ROOT, "world/materials/library.json"), "utf8")));
const FM = G.floorMask;
const FT = 0.3048;

type Img = { w: number; h: number; c: number; d: Float32Array };
async function load(p: string, srgb: boolean): Promise<Img> {
  const { data, info } = await sharp(p).raw().toBuffer({ resolveWithObject: true });
  const n = info.width * info.height * info.channels;
  const d = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const v = data[i] / 255;
    d[i] = srgb ? (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)) : v;
  }
  return { w: info.width, h: info.height, c: info.channels, d };
}
const fract = (x: number) => x - Math.floor(x);
/** Bilinear sample, texture coords (u, v) with v = 0 at image row 0 (flipY false); repeat or clamp. */
function samp(t: Img, u: number, v: number, ch: number, repeat: boolean): number {
  let x = u * t.w - 0.5, y = v * t.h - 0.5;
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const fx = x - x0, fy = y - y0;
  const at = (xi: number, yi: number) => {
    if (repeat) {
      xi = ((xi % t.w) + t.w) % t.w;
      yi = ((yi % t.h) + t.h) % t.h;
    } else {
      xi = Math.min(Math.max(xi, 0), t.w - 1);
      yi = Math.min(Math.max(yi, 0), t.h - 1);
    }
    return t.d[(yi * t.w + xi) * t.c + ch];
  };
  return (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy;
}
const sstep = (a: number, b: number, x: number) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};
const B_FIT = LIB.macroTextures[0].bQuantileFit;

async function main() {
  const maskPath = arg("--mask", path.join(ROOT, LM.floorMask.file))!;
  const N = Number(arg("--n", "3000000"));
  const mask = await load(maskPath, false);
  const macro = await load(path.join(ROOT, `assets/tex/${G.macro.texture}.webp`), false);
  const slots: Record<string, { alb: Img; orm: Img; tile: number; scaleV: number }> = {};
  for (const s of ["mat.env.wood_plank", "mat.env.wood_block", "mat.env.concrete"]) {
    const def = LIB.slots.find((x: { id: string }) => x.id === s);
    slots[s] = {
      alb: await load(path.join(ROOT, `assets/tex/${s}.albedo.webp`), true),
      orm: await load(path.join(ROOT, `assets/tex/${s}.orm.webp`), false),
      tile: def.tile_m,
      scaleV: arg("--scale-across") ? Number(arg("--scale-across")) : (LOADED.slots.get(s)!.uvScaleAcross ?? 1),
    };
  }
  const pl = LM.atlases.floor.planar;
  const MACRO = G.macro;
  const bigCh = MACRO.large ? ["R", "G", "B", "A"].indexOf(MACRO.large.channel) : -1;

  /** Runtime floor albedo (linear RGB -> Y) at plant (X, Y) ft. Returns [Y, oil, wear, dens]. */
  function albedoAt(slot: string, X: number, Y: number, texUV?: [number, number]): [number, number, number, number] {
    const S = slots[slot];
    const xm = X * FT, zm = -Y * FT; // three: x = X m, z = -Y m
    // slot texture: uv0 = (X m, 1 - Y m) (glTF flips v), uvT = uv0 * s + (0, 1 - s), flipY false
    const s = 1 / S.tile;
    const [u, v] = texUV ?? [xm * s, (1 - Y * FT) * s * S.scaleV + 1 - s];
    let r = samp(S.alb, u, v, 0, true), g = samp(S.alb, u, v, 1, true), b = samp(S.alb, u, v, 2, true);
    const ormR = samp(S.orm, u, v, 0, true);
    // macro octaves
    const m1 = samp(macro, xm / MACRO.scale_m, zm / MACRO.scale_m, 0, true);
    let k = (m1 * 2 - 1) * MACRO.amplitude + 1;
    if (MACRO.large) k *= (samp(macro, xm / MACRO.large.scale_m, zm / MACRO.large.scale_m, bigCh, true) * 2 - 1) * MACRO.large.amplitude + 1;
    k *= ormR * 0.5 + 0.5;
    const t0 = [r * (ormR * 0.5 + 0.5), g * (ormR * 0.5 + 0.5), b * (ormR * 0.5 + 0.5)]; // texture x cavity (soak flattening)
    r *= k; g *= k; b *= k;
    const AS = LOADED.slots.get(slot)?.floorTerms?.albedoScale ?? 1; // materials pass 24 (lit.ts)
    r *= AS; g *= AS; b *= AS;
    // floor mask: u = (X - X0)/W, v = (Y - Y0)/H, flipY true -> image row from the top = 1 - v
    const mu = (X - pl.X0_ft) / pl.W_ft, mv = 1 - (Y - pl.Y0_ft) / pl.H_ft;
    const mR = samp(mask, mu, mv, 0, false), mG = samp(mask, mu, mv, 1, false), mB = samp(mask, mu, mv, 2, false);
    let oilT = mR;
    let mf = 0.5;
    if (FM.film) {
      mf = samp(macro, xm / FM.film.scale_m, zm / FM.film.scale_m, 0, true);
      const film = Math.min(Math.max(((mf - 0.5) * 2 * FM.film.mottle + 1) * FM.film.base, 0), 1);
      oilT = 1 - (1 - oilT) * (1 - film);
    }
    let stainT = 0;
    if (FM.stain) {
      const sA = samp(macro, xm / FM.stain.scale_m, zm / FM.stain.scale_m, 1, true);
      const sc = FM.stain.scale_m * 0.37;
      const sB = samp(macro, xm / sc + 0.31, zm / sc + 0.17, 1, true);
      const work = Math.min(Math.max((mR + mB) * 2, 0), 1);
      const st = sstep(FM.stain.threshold, FM.stain.threshold + FM.stain.edge, sA * 0.6 + sB * 0.4) * (FM.stain.away + (FM.stain.near - FM.stain.away) * work) * FM.stain.strength;
      oilT = 1 - (1 - oilT) * (1 - st);
      stainT = st;
    }
    let wearT = mG;
    let snAlong = 0.5;
    if (FM.strands) {
      const sn = samp(macro, xm / FM.strands.along_m, zm / FM.strands.across_m, 2, true);
      wearT = Math.min(Math.max(wearT * (sn * FM.strands.amp + FM.strands.low), 0), 1);
      snAlong = sn;
    }
    const oil = oilT, wear = wearT;
    const FT_ = LOADED.slots.get(slot)?.floorTerms;
    const od = oil * (FT_?.oilDarken ?? FM.oilDarken);
    r = r + (r * 0.25 - r) * od; g = g + (g * 0.22 - g) * od; b = b + (b * 0.2 - b) * od;
    const wl = wear * (FT_?.wearLighten ?? FM.wearLighten);
    r = 1 - (1 - r) * (1 - wl * 0.55); g = 1 - (1 - g) * (1 - wl * 0.5); b = 1 - (1 - b) * (1 - wl * 0.45);
    // materials pass 24: soak (library.ts FloorSoak), the litter sample shared with the specks below
    const litN = FM.litter ? samp(macro, xm / FM.litter.scale_m, zm / FM.litter.scale_m, 2, true) : 0.5;
    const SK = FT_?.soak;
    let soak = 0;
    if (SK) {
      soak = sstep(SK.from, SK.to, oil + (0.5 * snAlong + 0.5 * litN - 0.5) * SK.rag);
      const c = soak * SK.cover;
      const fr = (r * SK.flatten[0] * SK.wet) / Math.max(t0[0], 1e-3), fg = (g * SK.flatten[1] * SK.wet) / Math.max(t0[1], 1e-3), fb = (b * SK.flatten[2] * SK.wet) / Math.max(t0[2], 1e-3);
      if (FT_?.grimeFlatten) {
        // light pass 44 (lit.ts, library.ts GrimeFlatten): dirt film below the soak, texture -> its mean by 1 - exp(-k oil)
        const gc = 1 - Math.exp(-grimeFlattenK(SK) * oil);
        const q = grimeFlattenBound(LOADED.slots.get(slot)?.params ?? {});
        const cl = (x: number, k: number) => Math.min(Math.max(x, 1 / q[k]), q[k]);
        r *= 1 + (cl(SK.flatten[0] / Math.max(t0[0], 1e-3), 0) - 1) * gc;
        g *= 1 + (cl(SK.flatten[1] / Math.max(t0[1], 1e-3), 1) - 1) * gc;
        b *= 1 + (cl(SK.flatten[2] / Math.max(t0[2], 1e-3), 2) - 1) * gc;
      }
      r += (fr - r) * c; g += (fg - g) * c; b += (fb - b) * c;
    }
    void stainT;
    if (FM.dust) {
      const D = FM.dust;
      const mott = FM.film ? (mf - 0.5) * 2 * D.mottle + 1 : 1;
      const dAmt = Math.min(Math.max(mB * D.strength * mott * (1 - oil * D.oilBind), 0), 1);
      r += (D.color[0] - r) * dAmt; g += (D.color[1] - g) * dAmt; b += (D.color[2] - b) * dAmt;
    }
    if (FM.litter) {
      const LT = FM.litter;
      const dens = mB;
      const n = litN;
      const sc2 = LT.scale_m * 0.53;
      const n2 = samp(macro, xm / sc2 + 0.43, zm / sc2 + 0.71, 0, true);
      const cover = dens * LT.cover;
      const t = B_FIT.a - Math.sqrt(Math.max(cover, 0)) * B_FIT.b;
      const w = LT.edge ?? 0.015;
      const live = sstep(0.02, 0.08, dens);
      const speck = sstep(t - w * 0.5, t + w * 0.5, n) * live;
      const tH = t - 0.07;
      const halo = sstep(tH - w * 0.5, t, n) * dens * LT.gritHalo;
      r *= 1 - halo; g *= 1 - halo; b *= 1 - halo;
      const isSteel = sstep(0.47, 0.49, n2);
      let cr = LT.grit[0] + (LT.steel[0] - LT.grit[0]) * isSteel, cg = LT.grit[1] + (LT.steel[1] - LT.grit[1]) * isSteel, cb = LT.grit[2] + (LT.steel[2] - LT.grit[2]) * isSteel;
      // materials pass 24: grit and chips in a soak bound into the paste (lit.ts)
      const bnd = SK && FM.dust ? soak * FM.dust.oilBind : 0;
      cr += (r - cr) * bnd; cg += (g - cg) * bnd; cb += (b - cb) * bnd;
      r += (cr - r) * speck; g += (cg - g) * speck; b += (cb - b) * speck;
    }
    return [0.2126 * r + 0.7152 * g + 0.0722 * b, oil, wear, mB];
  }

  const B = Object.fromEntries(PLANT.structure["bldg.shop"].blocks.map((b: { id: string; X: number[]; Y: number[] }) => [b.id, b]));
  const fin = PLANT.structure["bldg.shop"].floor.finishByBlock;
  const cw1 = PLANT.buildings.find((b: { id: string }) => b.id === "bldg.craneway1").footprint;
  const rooms: { id: string; slot: string; X: number[]; Y: number[] }[] = [
    ...["west", "se", "ne"].map((id) => ({ id, slot: "mat.env." + fin[id], X: B[id].X, Y: B[id].Y })),
    { id: "craneway1", slot: "mat.env.concrete", X: cw1.X, Y: [B.se.Y[0] - 20, Math.max(B.west.Y[1], B.se.Y[1], B.ne.Y[1])] },
    { id: "craneway2", slot: "mat.env.concrete", X: [cw1.X[1], B.se.X[1]], Y: [B.se.Y[1], B.ne.Y[0]] },
  ];
  // deterministic generator
  let seed = 1914;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const out: Record<string, unknown> = { mask: path.relative(ROOT, maskPath), samples: N, rooms: {} };
  const totalArea = rooms.reduce((a, r) => a + (r.X[1] - r.X[0]) * (r.Y[1] - r.Y[0]), 0);
  for (const r of process.argv.includes("--profile-only") ? [] : rooms) {
    const A = (r.X[1] - r.X[0]) * (r.Y[1] - r.Y[0]);
    const n = Math.max(200000, Math.round((N * A) / totalArea));
    const g = Math.ceil(Math.sqrt(n));
    let sum = 0, sum2 = 0, cnt = 0, so = 0, sw = 0, sb = 0;
    for (let i = 0; i < g; i++)
      for (let j = 0; j < g; j++) {
        const X = r.X[0] + ((i + rnd()) / g) * (r.X[1] - r.X[0]);
        const Y = r.Y[0] + ((j + rnd()) / g) * (r.Y[1] - r.Y[0]);
        const [y, o, w, d] = albedoAt(r.slot, X, Y);
        sum += y; sum2 += y * y; cnt++; so += o; sw += w; sb += d;
      }
    const mean = sum / cnt;
    (out.rooms as Record<string, unknown>)[r.id] = { slot: r.slot, area_ft2: A, samples: cnt, meanY: +mean.toFixed(5), seMean: +(Math.sqrt(sum2 / cnt - mean * mean) / Math.sqrt(cnt)).toFixed(6), meanOil: +(so / cnt).toFixed(4), meanWear: +(sw / cnt).toFixed(4), meanLitterDens: +(sb / cnt).toFixed(4) };
  }
  // Profile across the magneto line (axis Y 151.5 ft, X 530-590): mean Y in 0.5-ft strips, signed
  // distance north (+) / south (-), averaged along X 532-588 (both states share the floor).
  const prof: number[][] = [];
  for (let d = -16; d < 16; d += 0.5) {
    let s = 0, so = 0, sw = 0, sd = 0, c = 0;
    for (let k = 0; k < 20000; k++) {
      const X = 532 + rnd() * 56, Y = 151.5 + d + rnd() * 0.5;
      // slot texture at a random place: the expected tone over the plank-to-plank variation, so the
      // profile shows the pattern, not which plank row happens to lie at that distance
      const [y, o, w, dn] = albedoAt("mat.env.wood_plank", X, Y, [rnd(), rnd()]);
      s += y; so += o; sw += w; sd += dn; c++;
    }
    prof.push([d + 0.25, +(s / c).toFixed(4), +(so / c).toFixed(3), +(sw / c).toFixed(3), +(sd / c).toFixed(3)]);
  }
  out.profileAcrossLine = { note: "[signed distance ft (+ north), mean Y, mean oil, mean wear, litter density] over X 532-588; slot texture sampled at random places (expected tone over the plank variation)", rows: prof };
  // Tone distribution in the SE room at a 1-ft cell scale (box means over 1 x 1 ft, the scale the
  // historian's box means read; litter included) and texel-level percentiles
  const cells: number[] = [];
  for (let c = 0; c < 6000; c++) {
    const X0 = B.se.X[0] + rnd() * (B.se.X[1] - B.se.X[0] - 1), Y0 = B.se.Y[0] + rnd() * (B.se.Y[1] - B.se.Y[0] - 1);
    let s = 0;
    for (let k = 0; k < 400; k++) s += albedoAt("mat.env.wood_plank", X0 + rnd(), Y0 + rnd())[0];
    cells.push(s / 400);
  }
  cells.sort((a, b) => a - b);
  const pc = (p: number) => +cells[Math.min(cells.length - 1, Math.floor(p * cells.length))].toFixed(4);
  out.seCells1ft = { p01: pc(0.01), p05: pc(0.05), p25: pc(0.25), p50: pc(0.5), p75: pc(0.75), p95: pc(0.95), p99: pc(0.99), min: +cells[0].toFixed(4), max: +cells[cells.length - 1].toFixed(4) };
  const js = JSON.stringify(out, null, 1);
  const jo = arg("--json");
  if (jo) fs.writeFileSync(jo, js);
  console.log(js);
}
main();
