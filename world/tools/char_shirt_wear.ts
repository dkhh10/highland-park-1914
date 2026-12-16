// Crowd r31 (QA round 16 N3/N4: "pale near man ... the brightest, smoothest shape" at R111, R112, R003;
// "fold-free white sleeve" at R001): drape folds and work soiling on the shirt, baked into the EXISTING cloth
// atlas (assets/char/tex/tex.char.atlas.normal.webp: R, G tangent-space normal in TEXCOORD_2, B garment tone /
// 1.25; world/src/garmentDetail.ts garmentAtlasNodes). No new texture, binding or sample: the runtime is unchanged.
//
// Why a pass over the shipped file and not a re-run of gen_char_cloth.py: that generator needs the posed-garment
// strain maps of char_cloth_maps.py (build/, from the drape cache), which no tree on this machine holds, and the
// drape solve is not reproducible between fresh solves (D163). This tool reads the shipped atlas, rasterises the
// shirt triangles of b1 lod0 (the TEXCOORD_2 layout is shared and landmark-normalised over the five bodies,
// world/blender/char_uv.py) to find the landmarks, adds folds and soil on the torso and sleeve charts only, and
// re-encodes with the pipeline's own settings (cwebp -q 92 -exact -metadata none). Every other chart is written
// back from the decoded file (one more lossy generation there; measured and reported by --check).
//
// What is added (all ESTIMATES, from what work clothes do; the plates R111, R112, R003 and R001 show creased,
// soiled shirts and were used only as that qualitative reference; no value is read from or fitted to a plate
// grey or ratio, D082):
//   folds   a loose shirt drapes in broad soft folds: on the back from the shoulder blades to the waistband,
//           fanned in towards the centre by the trousers and braces; tension diagonals from each armpit across
//           the back and the chest (arms forward at the bench); short folds across the yoke; on the sleeves
//           twisting folds round the upper arm and bunching above the elbow. 0.6 to 2 cm wide, 2 to 6 mm deep
//           (the r13 folds are 4 to 7 mm wide and vanish at the 1024 px ship size: about 2 texels).
//   soil    an albedo factor: collar band (neck sweat and skin grease), shoulders and yoke (soot and dust settling
//           from the shafting overhead, on upward faces), back between the shoulder blades and under the arms
//           (sweat, a tide line at the edge), the front above the waistband (bench edge, hands wiped on the shirt),
//           the sleeves at the forearm and cuff and behind the elbow (oil, grime, bench contact), and a low
//           mottle over all (uneven wear and washing). Depth of the worst zones x0.72 to 0.80; a shirt between
//           weekly washes is taken as soiled to about half of the long-term pairs of S329 (Bell 1912 p.49, x0.44
//           to x0.50 for surfaces soiled over a long time): x0.72 to 0.78 where soil concentrates, x0.88 to 0.94
//           elsewhere (estimate). The sleeve chart is shared with the jacket sleeves; elbows and cuffs of a coat
//           soil the same way (estimate), the jacket body chart is not touched.
//
//   npx tsx world/tools/char_shirt_wear.ts            write the new atlas and its record in tex.char.atlas.json
//   npx tsx world/tools/char_shirt_wear.ts --dry      write build/assets/char/tex/shirt_wear/*.png previews only
// Input: the atlas as committed BEFORE this tool (git object of the r30 atlas, see SOURCE_BLOB), so a re-run
// reproduces the shipped file instead of stacking the pass twice.
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import sharp from "sharp";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, statSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const ATLAS = resolve(REPO, "assets/char/tex/tex.char.atlas.normal.webp");
const ATLAS_JSON = resolve(REPO, "assets/char/tex/tex.char.atlas.json");
const OUT_DIR = resolve(REPO, "build/assets/char/tex/shirt_wear");
/** The r13..r30 atlas (git blob of assets/char/tex/tex.char.atlas.normal.webp at e63ecf6b): the input of this pass. */
export const SOURCE_BLOB = "e63ecf6b:assets/char/tex/tex.char.atlas.normal.webp";
const TONE_MAX = 1.25;
const WRAP_PAD = 0.035;
const SIZES: Record<string, [number, number]> = { torso: [1.02, 0.66], sleeve_L: [0.34, 0.62], sleeve_R: [0.34, 0.62] };
const SEED = 19140131;

// ---------------------------------------------------------------- parameters (estimates, see the header)
export const WEAR = {
  fold: {
    backSlack: { n: 18, A: [0.003, 0.0055], w: [0.009, 0.016], halfLen: [0.07, 0.15] },
    armpitDiag: { n: 8, A: [0.0025, 0.0045], w: [0.007, 0.012], halfLen: [0.06, 0.12] },
    frontSlack: { n: 11, A: [0.0025, 0.0045], w: [0.008, 0.014], halfLen: [0.06, 0.12] },
    yoke: { n: 5, A: [0.0018, 0.003], w: [0.006, 0.01], halfLen: [0.03, 0.06] },
    sleeveTwist: { n: 12, A: [0.0025, 0.0045], w: [0.006, 0.011], halfLen: [0.04, 0.08] },
    sleeveElbow: { n: 5, A: [0.003, 0.005], w: [0.006, 0.01], halfLen: [0.03, 0.06] },
    /** cloth that is never flat: band-limited relief, stretched along the body (drape), everywhere on the shirt */
    relief: { A: 0.0022, cellM: 0.035, stretchY: 0.4 },
    cavity: { blurM: 0.025, depthM: 0.003, k: 0.45 },
    limitM: 0.005,
  },
  soil: {
    collar: 0.24, shoulderUp: 0.2, backSweat: 0.18, tide: 0.08, underarm: 0.2, frontWaist: 0.2,
    forearm: 0.2, elbow: 0.22, mottle: 0.06, general: 0.06,
  },
};

// ---------------------------------------------------------------- small numerics
function mulberry32(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const g = (x: number, w: number) => Math.exp(-((x / w) ** 2));
const sstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const wrapd = (x: number, c: number) => ((((x - c + 0.5) % 1) + 1) % 1) - 0.5;
function hash3(i: number, j: number, k: number) {
  let h = Math.imul(i, 0x27d4eb2d) ^ Math.imul(j, 0x165667b1) ^ Math.imul(k, 0x9e3779b1) ^ SEED;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Value noise in 3D (bind-pose metres), smooth, in [0,1]; continuous across the chart seams. */
function vnoise(x: number, y: number, z: number, cell: number) {
  const fx = x / cell, fy = y / cell, fz = z / cell;
  const ix = Math.floor(fx), iy = Math.floor(fy), iz = Math.floor(fz);
  const tx = fx - ix, ty = fy - iy, tz = fz - iz;
  const s = (t: number) => t * t * (3 - 2 * t);
  const ux = s(tx), uy = s(ty), uz = s(tz);
  let acc = 0;
  for (let dz = 0; dz < 2; dz++) for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
    acc += hash3(ix + dx, iy + dy, iz + dz) * (dx ? ux : 1 - ux) * (dy ? uy : 1 - uy) * (dz ? uz : 1 - uz);
  }
  return acc;
}
function fbm(x: number, y: number, z: number, cell: number) {
  return 0.55 * vnoise(x, y, z, cell) + 0.3 * vnoise(x + 7.1, y - 3.3, z + 1.7, cell / 2.1) + 0.15 * vnoise(x - 2.9, y + 5.2, z - 4.4, cell / 4.3);
}
function blur(a: Float64Array, W: number, H: number, sigmaPx: number, wrapX: boolean): Float64Array {
  const r = Math.max(1, Math.ceil(3 * sigmaPx));
  const k: number[] = [];
  let s = 0;
  for (let i = -r; i <= r; i++) { const v = Math.exp(-(i * i) / (2 * sigmaPx * sigmaPx)); k.push(v); s += v; }
  for (let i = 0; i < k.length; i++) k[i] /= s;
  const t = new Float64Array(a.length), o = new Float64Array(a.length);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let acc = 0;
    for (let i = -r; i <= r; i++) { let xx = x + i; xx = wrapX ? ((xx % W) + W) % W : Math.min(W - 1, Math.max(0, xx)); acc += a[y * W + xx] * k[i + r]; }
    t[y * W + x] = acc;
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let acc = 0;
    for (let i = -r; i <= r; i++) { const yy = Math.min(H - 1, Math.max(0, y + i)); acc += t[yy * W + x] * k[i + r]; }
    o[y * W + x] = acc;
  }
  return o;
}

// ---------------------------------------------------------------- chart grid
interface Chart {
  name: string; c0: number; c1: number; r0: number; r1: number; W: number; Hh: number;
  cU: Float64Array; cV: Float64Array; Su: number; Sv: number; dx: number; dy: number; wraps: boolean;
  H: Float64Array; T: Float64Array;
  // rasterised bind-pose position and normal of b1's shirt (NaN where no shirt triangle)
  P: Float64Array; N: Float64Array; cover: Uint8Array;
}
function chartGrid(name: string, rect: number[], n: number): Chart {
  const [x0, y0, w, h] = rect;
  const c0 = Math.floor(x0 * n), c1 = Math.ceil((x0 + w) * n), r0 = Math.floor((1 - (y0 + h)) * n), r1 = Math.ceil((1 - y0) * n);
  const W = c1 - c0, Hh = r1 - r0, m = WRAP_PAD;
  const cU = new Float64Array(W * Hh), cV = new Float64Array(W * Hh);
  for (let r = 0; r < Hh; r++) for (let c = 0; c < W; c++) {
    const au = (c0 + c + 0.5) / n, av = (r0 + r + 0.5) / n;
    cU[r * W + c] = ((((au - x0) / w - m) / (1 - 2 * m)) % 1 + 1) % 1;
    cV[r * W + c] = (1 - av - y0) / h;
  }
  const [Su, Sv] = SIZES[name];
  return { name, c0, c1, r0, r1, W, Hh, cU, cV, Su, Sv, dx: Su / (w * n * (1 - 2 * m)), dy: Sv / (h * n), wraps: true,
    H: new Float64Array(W * Hh), T: new Float64Array(W * Hh).fill(1), P: new Float64Array(W * Hh * 3).fill(NaN), N: new Float64Array(W * Hh * 3), cover: new Uint8Array(W * Hh) };
}

/** One fold (gen_char_cloth.py Chart.ridge, without its FOLD_GAIN): a ridge along theta (u right, v up), cosine taper, shallow valleys. */
function ridge(c: Chart, uc: number, vc: number, theta: number, halfLen: number, w: number, A: number, bend: number) {
  const tx = Math.cos(theta), ty = Math.sin(theta);
  for (let i = 0; i < c.W * c.Hh; i++) {
    const Y = (c.cV[i] - vc) * c.Sv;
    if (Math.abs(Y) > halfLen + 3 * w + 0.002) continue;
    const X = wrapd(c.cU[i], uc) * c.Su;
    const al = X * tx + Y * ty;
    if (Math.abs(al) > halfLen) continue;
    const pe = -X * ty + Y * tx + bend * al * al;
    if (Math.abs(pe) > 4 * w) continue;
    const t = al / halfLen;
    c.H[i] += A * (g(pe, w) - 0.35 * g(pe, 2.2 * w)) * 0.5 * (1 + Math.cos(Math.PI * t));
  }
}
const U = (rnd: () => number, [a, b]: number[]) => a + (b - a) * rnd();
const N01 = (rnd: () => number) => { const u = Math.max(1e-9, rnd()), v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

// ---------------------------------------------------------------- rasterise b1's shirt into the charts
async function rasterise(charts: Chart[], n: number) {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
  const V = JSON.parse(readFileSync(resolve(REPO, "assets/char/char.worker.variants.json"), "utf8"));
  const shirt = new Set([V.pieces.indexOf("shirt_long"), V.pieces.indexOf("shirt_rolled")]);
  const doc = await io.read(resolve(REPO, "assets/char/char.worker.b1.glb"));
  const prim = doc.getRoot().listMeshes().find((m) => /lod0/.test(m.getName()))!.listPrimitives()[0];
  const P = prim.getAttribute("POSITION")!.getArray()!, Nn = prim.getAttribute("NORMAL")!.getArray()!;
  const U1 = prim.getAttribute("TEXCOORD_1")!.getArray()!, U2 = prim.getAttribute("TEXCOORD_2")!.getArray()!;
  const idx = prim.getIndices()!.getArray()!;
  for (let t = 0; t < idx.length; t += 3) {
    const v = [idx[t], idx[t + 1], idx[t + 2]];
    if (!shirt.has(Math.round(U1[v[0] * 2 + 1]))) continue;
    const px = v.map((i) => U2[i * 2] * n - 0.5), py = v.map((i) => U2[i * 2 + 1] * n - 0.5);
    const xmin = Math.floor(Math.min(...px)), xmax = Math.ceil(Math.max(...px)), ymin = Math.floor(Math.min(...py)), ymax = Math.ceil(Math.max(...py));
    const c = charts.find((ch) => xmin >= ch.c0 - 2 && xmax <= ch.c1 + 2 && ymin >= ch.r0 - 2 && ymax <= ch.r1 + 2);
    if (!c) continue;
    const den = (py[1] - py[2]) * (px[0] - px[2]) + (px[2] - px[1]) * (py[0] - py[2]);
    if (Math.abs(den) < 1e-12) continue;
    for (let y = ymin; y <= ymax; y++) for (let x = xmin; x <= xmax; x++) {
      const l0 = ((py[1] - py[2]) * (x - px[2]) + (px[2] - px[1]) * (y - py[2])) / den;
      const l1 = ((py[2] - py[0]) * (x - px[2]) + (px[0] - px[2]) * (y - py[2])) / den;
      const l2 = 1 - l0 - l1;
      if (l0 < -1e-3 || l1 < -1e-3 || l2 < -1e-3) continue;
      const cx = x - c.c0, cy = y - c.r0;
      if (cx < 0 || cy < 0 || cx >= c.W || cy >= c.Hh) continue;
      const k = cy * c.W + cx;
      for (let a = 0; a < 3; a++) {
        c.P[k * 3 + a] = l0 * P[v[0] * 3 + a] + l1 * P[v[1] * 3 + a] + l2 * P[v[2] * 3 + a];
        c.N[k * 3 + a] = l0 * Nn[v[0] * 3 + a] + l1 * Nn[v[1] * 3 + a] + l2 * Nn[v[2] * 3 + a];
      }
      // NORMAL may be stored quantised (normalized integers): keep the direction only
      const ln = Math.hypot(c.N[k * 3], c.N[k * 3 + 1], c.N[k * 3 + 2]) || 1;
      for (let a = 0; a < 3; a++) c.N[k * 3 + a] /= ln;
      c.cover[k] = 1;
    }
  }
  // fill the texels no shirt triangle covers (padding, seams) from the nearest covered texel, row-wise then column-wise
  for (const c of charts) {
    for (let pass = 0; pass < 40; pass++) {
      let changed = 0;
      const src = c.cover.slice();
      for (let r = 0; r < c.Hh; r++) for (let x = 0; x < c.W; x++) {
        const k = r * c.W + x;
        if (src[k]) continue;
        for (const [dr, dc] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
          const rr = r + dr, cc = (x + dc + c.W) % c.W;
          if (rr < 0 || rr >= c.Hh) continue;
          const q = rr * c.W + cc;
          if (!src[q]) continue;
          for (let a = 0; a < 3; a++) { c.P[k * 3 + a] = c.P[q * 3 + a]; c.N[k * 3 + a] = c.N[q * 3 + a]; }
          c.cover[k] = 2; changed++;
          break;
        }
      }
      if (!changed) break;
    }
  }
}

// ---------------------------------------------------------------- landmarks from the raster
function rowStat(c: Chart, f: (k: number) => number | null) {
  const out = new Float64Array(c.Hh).fill(NaN);
  for (let r = 0; r < c.Hh; r++) {
    let s = 0, m = 0;
    for (let x = 0; x < c.W; x++) { const k = r * c.W + x; if (c.cover[k] !== 1) continue; const v = f(k); if (v === null) continue; s += v; m++; }
    if (m) out[r] = s / m;
  }
  return out;
}
/** cV at which the rows' mean bind height crosses y (the first row from the top). */
function cvAtHeight(c: Chart, y: number): number {
  const my = rowStat(c, (k) => c.P[k * 3 + 1]);
  let best = NaN, bd = 1e9;
  for (let r = 0; r < c.Hh; r++) if (Number.isFinite(my[r]) && Math.abs(my[r] - y) < bd) { bd = Math.abs(my[r] - y); best = c.cV[r * c.W]; }
  return best;
}

// ---------------------------------------------------------------- the pass
export async function shirtWear(atlasRGB: Uint8Array, n: number, rects: Record<string, number[]>) {
  const charts = ["torso", "sleeve_L", "sleeve_R"].map((k) => chartGrid(k, rects[k], n));
  await rasterise(charts, n);
  const [torso, sL, sR] = charts;
  // landmarks of b1 (bind pose, y up, +z front): the shirt's top (collar) and bottom, shoulders, armpit
  let yTop = -1e9, yBot = 1e9;
  for (let k = 0; k < torso.W * torso.Hh; k++) if (torso.cover[k] === 1) { yTop = Math.max(yTop, torso.P[k * 3 + 1]); yBot = Math.min(yBot, torso.P[k * 3 + 1]); }
  let sTop = -1e9, sBot = 1e9;
  for (const s of [sL, sR]) for (let k = 0; k < s.W * s.Hh; k++) if (s.cover[k] === 1) { sTop = Math.max(sTop, s.P[k * 3 + 1]); sBot = Math.min(sBot, s.P[k * 3 + 1]); }
  const Hb = yTop / 0.87; // b1 stature from the collar height (neck base at about 0.87 H; estimate, only used for proportions)
  const lm = {
    collarV: cvAtHeight(torso, yTop - 0.02), shoulderV: cvAtHeight(torso, yTop - 0.05), armpitV: cvAtHeight(torso, yTop - 0.20),
    bladeV: cvAtHeight(torso, yTop - 0.13), waistV: cvAtHeight(torso, yTop - 0.42), beltV: cvAtHeight(torso, yTop - 0.36),
    yTop, yBot, Hb, sTop, sBot,
  };
  const stats: Record<string, unknown> = { landmarks: lm };
  const rnd = mulberry32(SEED);
  const F = WEAR.fold;
  // ---- torso folds (cU 0 = centre back, 0.5 = centre front, side seams near 0.25 / 0.75; cV up)
  const t = torso;
  for (let i = 0; i < F.backSlack.n; i++) {
    const u = wrapd(rnd() * 0.42 - 0.21, 0);
    const v = lm.beltV + (lm.bladeV - lm.beltV) * (0.25 + 0.6 * rnd());
    // fanned in towards the centre back at the waist (the cloth is gathered by the waistband and braces)
    const theta = Math.PI / 2 + Math.sign(u || 1e-3) * (0.15 + 0.25 * rnd()) * Math.min(1, Math.abs(u) / 0.1) + 0.12 * N01(rnd);
    ridge(t, (u + 1) % 1, v, theta, U(rnd, F.backSlack.halfLen), U(rnd, F.backSlack.w), U(rnd, F.backSlack.A), 3 * N01(rnd));
  }
  for (const sg of [1, -1]) {
    for (let i = 0; i < F.armpitDiag.n; i++) {
      // from the armpit (side seam, u = 0.25 / 0.75) down and in across the back (u -> 0) and the front (u -> 0.5)
      const back = i % 2 === 0;
      const uA = sg > 0 ? 0.25 : 0.75;
      const toward = back ? (sg > 0 ? -1 : 1) : (sg > 0 ? 1 : -1);
      const u = (uA + toward * (0.03 + 0.06 * rnd()) + 1) % 1;
      const v = lm.armpitV - (0.04 + 0.12 * rnd());
      const theta = Math.atan2(-0.5 - 0.3 * rnd(), toward) + 0.15 * N01(rnd);
      ridge(t, u, v, theta, U(rnd, F.armpitDiag.halfLen), U(rnd, F.armpitDiag.w), U(rnd, F.armpitDiag.A), 2 * N01(rnd));
    }
  }
  for (let i = 0; i < F.frontSlack.n; i++) {
    const u = 0.5 + (rnd() - 0.5) * 0.36;
    if (Math.abs(u - 0.5) < 0.025) continue; // not across the placket
    const v = lm.beltV + (lm.armpitV - lm.beltV) * (0.15 + 0.6 * rnd());
    ridge(t, u, v, Math.PI / 2 + 0.25 * N01(rnd), U(rnd, F.frontSlack.halfLen), U(rnd, F.frontSlack.w), U(rnd, F.frontSlack.A), 3 * N01(rnd));
  }
  for (let i = 0; i < F.yoke.n; i++) {
    const u = wrapd(rnd() * 0.3 - 0.15, 0);
    const v = lm.bladeV + (lm.shoulderV - lm.bladeV) * (0.2 + 0.5 * rnd());
    ridge(t, (u + 1) % 1, v, 0.25 * N01(rnd), U(rnd, F.yoke.halfLen), U(rnd, F.yoke.w), U(rnd, F.yoke.A), 4 * N01(rnd));
  }
  // ---- sleeves (cU round the arm, seam under the arm; cV from the shoulder 0 to the wrist 1)
  for (const s of [sL, sR]) {
    // the front of the sleeve: the column whose rasterised normals face +z most (mid sleeve)
    const zc = new Float64Array(s.W);
    const cnt = new Float64Array(s.W);
    for (let r = 0; r < s.Hh; r++) for (let x = 0; x < s.W; x++) { const k = r * s.W + x; if (s.cover[k] === 1 && s.cV[k] > 0.2 && s.cV[k] < 0.5) { zc[x] += s.N[k * 3 + 2]; cnt[x]++; } }
    let fx = 0, best = -1e9;
    for (let x = 0; x < s.W; x++) if (cnt[x] > 3 && zc[x] / cnt[x] > best) { best = zc[x] / cnt[x]; fx = x; }
    const fu = s.cU[fx];
    const bu = (fu + 0.5) % 1;
    // elbow: the sleeve point whose bind height is a fixed share between shoulder and wrist ends of the long sleeve
    const elbowV = 0.45;
    stats[s.name] = { frontU: +fu.toFixed(3), elbowV };
    for (let i = 0; i < F.sleeveTwist.n; i++) {
      const u = rnd();
      const v = 0.1 + (elbowV - 0.15) * rnd();
      ridge(s, u, v, (rnd() < 0.5 ? 1 : -1) * (0.35 + 0.35 * rnd()), U(rnd, F.sleeveTwist.halfLen), U(rnd, F.sleeveTwist.w), U(rnd, F.sleeveTwist.A), 4 * N01(rnd));
    }
    for (let i = 0; i < F.sleeveElbow.n; i++) {
      const u = (fu + (rnd() - 0.5) * 0.4 + 1) % 1;
      const v = elbowV + (rnd() - 0.5) * 0.12;
      ridge(s, u, v, 0.3 * N01(rnd), U(rnd, F.sleeveElbow.halfLen), U(rnd, F.sleeveElbow.w), U(rnd, F.sleeveElbow.A), 5 * N01(rnd));
    }
    (s as unknown as { fu: number; bu: number; elbowV: number }).fu = fu;
    (s as unknown as { fu: number; bu: number; elbowV: number }).bu = bu;
    (s as unknown as { fu: number; bu: number; elbowV: number }).elbowV = elbowV;
  }
  // ---- relief: the cloth is never flat (band-limited noise of the bind position, so continuous over the seams;
  // stretched along y so the undulation hangs with the drape), high-passed so it adds no step at chart edges
  const Rf = F.relief;
  for (const c of charts) {
    const raw = new Float64Array(c.W * c.Hh);
    for (let k = 0; k < c.W * c.Hh; k++) {
      const x = c.P[k * 3], y = c.P[k * 3 + 1], z = c.P[k * 3 + 2];
      if (!Number.isFinite(x)) continue;
      raw[k] = 2 * fbm(x, y * Rf.stretchY, z, Rf.cellM) - 1;
    }
    const lo = blur(raw, c.W, c.Hh, (3 * Rf.cellM) / c.dx, c.wraps);
    for (let k = 0; k < c.W * c.Hh; k++) c.H[k] += Rf.A * (raw[k] - lo[k]);
  }
  // crossing folds do not stack without limit: cloth folds over itself; soft limit of the summed height
  for (const c of charts) for (let k = 0; k < c.W * c.Hh; k++) c.H[k] = F.limitM * Math.tanh(c.H[k] / F.limitM);
  // ---- soil (albedo factor) and fold cavity
  const S = WEAR.soil;
  for (const c of charts) {
    const sl = c.name !== "torso" ? (c as unknown as { fu: number; bu: number; elbowV: number }) : null;
    for (let k = 0; k < c.W * c.Hh; k++) {
      const x = c.P[k * 3], y = c.P[k * 3 + 1], z = c.P[k * 3 + 2];
      if (!Number.isFinite(x)) continue;
      const ny = c.N[k * 3 + 1];
      const cU = c.cU[k], cV = c.cV[k];
      const nz1 = fbm(x, y, z, 0.06), nz2 = fbm(x + 3.3, y - 1.1, z + 2.2, 0.025);
      let f = 1 - S.general - S.mottle * (2 * nz1 - 1);
      // shoulders and yoke: soot and dust on upward faces
      f *= 1 - S.shoulderUp * Math.max(0, ny) ** 1.5 * (0.6 + 0.8 * nz2);
      if (c.name === "torso") {
        const back = Math.abs(wrapd(cU, 0)); // 0 at centre back, 0.5 at centre front
        f *= 1 - S.collar * sstep(lm.collarV - 0.08, lm.collarV - 0.01, cV) * (0.7 + 0.6 * nz2);
        // sweat between the shoulder blades: an irregular patch with a darker tide line at its edge
        const d = Math.hypot(back * c.Su / 0.11, (cV - (lm.bladeV - 0.03)) * c.Sv / 0.13) * (0.8 + 0.4 * nz1);
        f *= 1 - S.backSweat * sstep(1.1, 0.6, d) - S.tide * g(d - 1.0, 0.12);
        // under the arms (both side seams)
        for (const ua of [0.25, 0.75]) {
          const da = Math.hypot(wrapd(cU, ua) * c.Su / 0.07, (cV - lm.armpitV + 0.02) * c.Sv / 0.08) * (0.85 + 0.3 * nz1);
          f *= 1 - S.underarm * sstep(1.1, 0.5, da) - 0.5 * S.tide * g(da - 1.0, 0.15);
        }
        // front above the waistband: bench edge and hands wiped on the shirt, streaky along the body
        const front = sstep(0.32, 0.42, back);
        const band = sstep(lm.beltV - 0.02, lm.beltV + 0.05, cV) * sstep(lm.armpitV - 0.05, lm.beltV + 0.12, cV);
        const streak = Math.max(0, fbm(x * 0.6, y * 3.0, z * 0.6, 0.03) - 0.35) / 0.65;
        f *= 1 - S.frontWaist * front * band * (0.35 + 0.65 * streak);
      } else if (sl) {
        const nearFront = Math.cos(2 * Math.PI * wrapd(cU, sl.fu)) * 0.5 + 0.5;
        const nearBack = 1 - nearFront;
        // forearm and cuff (the long sleeve below the elbow; a rolled sleeve stops near it): oil and grime, front and under side
        f *= 1 - S.forearm * sstep(sl.elbowV, sl.elbowV + 0.25, cV) * (0.45 + 0.55 * nearFront) * (0.6 + 0.8 * nz2);
        // behind the elbow: leaning on the bench
        const de = Math.hypot(wrapd(cU, sl.bu) * c.Su / 0.06, (cV - sl.elbowV) * c.Sv / 0.07);
        f *= 1 - S.elbow * sstep(1.2, 0.4, de) * (0.7 + 0.6 * nz1) * (0.5 + 0.5 * nearBack);
        // under the arm, continuing the torso's patch across the armhole
        f *= 1 - S.underarm * sstep(1.1, 0.5, Math.hypot(wrapd(cU, 0) * c.Su / 0.06, cV * c.Sv / 0.08));
      }
      c.T[k] = Math.max(0.5, f);
    }
    // fold cavity (valleys darker, as gen_char_cloth.py: tone x (1 - kAO * cavity))
    const hb = blur(c.H, c.W, c.Hh, F.cavity.blurM / c.dx / Math.SQRT2, c.wraps);
    for (let k = 0; k < c.W * c.Hh; k++) {
      const cav = Math.min(1, Math.max(0, -(c.H[k] - hb[k]) / F.cavity.depthM)) * 0.5;
      c.T[k] *= 1 - F.cavity.k * cav;
    }
  }
  // ---- composite into the atlas
  const out = new Uint8Array(atlasRGB);
  for (const c of charts) {
    let sumT = 0, m = 0, maxSlope = 0;
    for (let r = 0; r < c.Hh; r++) for (let x = 0; x < c.W; x++) {
      const k = r * c.W + x;
      const xl = (x - 1 + c.W) % c.W, xr = (x + 1) % c.W;
      const ru = Math.max(0, r - 1), rd = Math.min(c.Hh - 1, r + 1);
      const sxAdd = -(c.H[r * c.W + xr] - c.H[r * c.W + xl]) / (2 * c.dx);
      const syAdd = -(c.H[rd * c.W + x] - c.H[ru * c.W + x]) / ((rd - ru) * c.dy);
      const o = ((c.r0 + r) * n + (c.c0 + x)) * 3;
      const nx = out[o] / 255 * 2 - 1, ny = out[o + 1] / 255 * 2 - 1;
      const nz = Math.sqrt(Math.max(1e-4, 1 - nx * nx - ny * ny));
      const sx = nx / nz + sxAdd, sy = ny / nz + syAdd;
      const ln = Math.hypot(sx, sy, 1);
      out[o] = Math.round(Math.min(255, Math.max(0, (0.5 + 0.5 * sx / ln) * 255)));
      out[o + 1] = Math.round(Math.min(255, Math.max(0, (0.5 + 0.5 * sy / ln) * 255)));
      const tone = (out[o + 2] / 255) * TONE_MAX * c.T[k];
      out[o + 2] = Math.round(Math.min(255, Math.max(0, (tone / TONE_MAX) * 255)));
      if (c.cover[k] === 1) { sumT += c.T[k]; m++; maxSlope = Math.max(maxSlope, Math.hypot(sxAdd, syAdd)); }
    }
    let hs: number[] = [];
    for (let k = 0; k < c.W * c.Hh; k++) if (c.cover[k] === 1) hs.push(Math.abs(c.H[k]));
    hs.sort((a, b) => a - b);
    const ts: number[] = [];
    for (let k = 0; k < c.W * c.Hh; k++) if (c.cover[k] === 1) ts.push(c.T[k]);
    ts.sort((a, b) => a - b);
    stats[c.name] = { ...(stats[c.name] as object ?? {}), soilMean: +(sumT / m).toFixed(3), soilP5: +ts[Math.floor(ts.length * 0.05)].toFixed(3), soilP50: +ts[Math.floor(ts.length * 0.5)].toFixed(3),
      foldHeightP99mm: +(hs[Math.floor(hs.length * 0.99)] * 1000).toFixed(2), maxAddedSlope: +maxSlope.toFixed(2) };
    hs = [];
  }
  return { out, stats, charts };
}

async function main() {
  const dry = process.argv.includes("--dry");
  // diagnosis only (never committed output): --diag-general <loss> overrides the uniform soil, to measure how far a
  // clipped garment sits above the print's white
  const dg = process.argv.indexOf("--diag-general");
  if (dg > 0) WEAR.soil.general = Number(process.argv[dg + 1]);
  const meta = JSON.parse(readFileSync(ATLAS_JSON, "utf8"));
  const rects: Record<string, number[]> = {};
  for (const c of meta.layout.charts) rects[c.chart] = c.rect;
  mkdirSync(OUT_DIR, { recursive: true });
  const srcWebp = resolve(OUT_DIR, "source_r30.webp");
  writeFileSync(srcWebp, execFileSync("git", ["-C", REPO, "show", SOURCE_BLOB], { maxBuffer: 1 << 26 }));
  const { data, info } = await sharp(srcWebp).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  if (info.width !== info.height) throw new Error("atlas not square");
  const n = info.width;
  const { out, stats, charts } = await shirtWear(new Uint8Array(data), n, rects);
  const png = resolve(OUT_DIR, "tex.char.atlas.normal.r31.png");
  await sharp(Buffer.from(out), { raw: { width: n, height: n, channels: 3 } }).png().toFile(png);
  // previews: tone and the added height of the three charts
  for (const c of charts) {
    const tone = new Uint8Array(c.W * c.Hh), hgt = new Uint8Array(c.W * c.Hh);
    for (let k = 0; k < c.W * c.Hh; k++) { tone[k] = Math.round(255 * Math.min(1, c.T[k])); hgt[k] = Math.round(127.5 + 127.5 * Math.max(-1, Math.min(1, c.H[k] / 0.006))); }
    await sharp(Buffer.from(tone), { raw: { width: c.W, height: c.Hh, channels: 1 } }).png().toFile(resolve(OUT_DIR, `preview_${c.name}_soil.png`));
    await sharp(Buffer.from(hgt), { raw: { width: c.W, height: c.Hh, channels: 1 } }).png().toFile(resolve(OUT_DIR, `preview_${c.name}_height.png`));
  }
  console.log(JSON.stringify(stats, null, 1));
  if (dry) return;
  execFileSync("cwebp", ["-quiet", "-q", "92", "-exact", "-metadata", "none", png, "-o", ATLAS]);
  const bytes = statSync(ATLAS).size;
  meta.files.normal.bytes = bytes;
  meta.bytes = Object.values(meta.files as Record<string, { bytes: number | Record<string, number> }>).reduce((a, f) => a + (typeof f.bytes === "number" ? f.bytes : 0), 0);
  meta.shirtWear = {
    generator: "world/tools/char_shirt_wear.ts (crowd r31): drape folds and work soil on the torso and sleeve charts, on top of the r13 cloth detail",
    source: SOURCE_BLOB, params: WEAR, charts: stats,
    basis: "estimate: what work shirts do between weekly washes (folds of a loose shirt, sweat, soot on upward faces, oil and grime at forearms, cuffs and elbows); depth of soil half of the long-term clean/dirty pairs of S329 (Bell 1912 p.49); plates R111, R112, R003, R001 as qualitative reference only (creased, soiled shirts); nothing read from or fitted to a plate grey or ratio (D082)",
  };
  // the file is written by Python (json.dump indent 1); keep its float spelling of whole numbers so the diff is the change only
  writeFileSync(ATLAS_JSON, JSON.stringify(meta, null, 1).replace(/("tone_mean": )1(,?\n)/g, "$11.0$2"));
  console.log("atlas", ATLAS, bytes, "bytes");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
