// 07: plate-free print points and reproduction blur, measured on UNMATCHED photographs only
// (light-cleanse50, D223 rulings 2-3; D217 ruling 2). None of the eight check-4 photographs
// (R001, R002, R003, R004, R108, R110, R111, R112) is opened here.
//   node docs/research/photo_process_scripts/07_unmatched_pages.mjs
// Pages: S001 leaves 136, 145, 214, 444 (two plates each) and 308 (two plates; the left one is
// R006's photoCrop, an unmatched camera). Plate frames [L, T, R, B] in file px were read once by eye
// from a 100 px grid drawn over each page (light-cleanse50); the search area is the frame inset by
// INSET px, so the frame's own border and the caption type are never measured.
// Print points per plate (Rec. 709 luma of the stored 8-bit file, as scorer/ui/tone_stats.ts lumaOf):
// plate black = 0.5th percentile and plate white = 99.5th percentile inside the search area (the
// definitions of light passes 6 and 8, unchanged); bare page = median of a 45 px strip 10 px left of
// the frame over the frame's rows (light pass 2's definition, left side only). Per medium: medians.
// Blur: the clean-step search of 06_interior_edges.mjs (same candidate, refinement and CLEAN rules,
// S001 settings), reported in file px (the page's own blur) and per mille of the plate frame width;
// pooled 5th sharpest, 3rd and 10th for the range; sigma = rise / 2.563.
// Photographic print: NARA "Picturing the Century" print 917 (R023, unmatched): 99.5th and 0.5th
// percentiles of the whole scan, as light pass 2 measured R001.
import sharp from "sharp";
import path from "node:path";
import { loadGrey, edgeSpread, f, ROOT } from "./lib.mjs";

const INSET = 25;
const PAGES = {
  "S001_leaf136_motor-assembly-first-operations.jpg": [[117, 210, 793, 610], [117, 727, 793, 1160]],
  "S001_leaf145_motor-assembly-ops59-72.jpg": [[147, 167, 820, 617], [147, 773, 820, 1183]],
  "S001_leaf214_front-axle-moving-line.jpg": [[140, 190, 800, 667], [140, 683, 800, 1160]],
  "S001_leaf444_main-craneway-and-machine-grouping.jpg": [[93, 177, 770, 667], [93, 687, 770, 1160]],
  "S001_leaf308_transmission-magneto-line-chutes.jpg": [[122, 212, 448, 778], [470, 533, 803, 1050]],
};
const PRINT = "NARA_ptc_body-drop-john-r-917.jpg";
const G = 2.563;
const P = { margin: 10, cell: 5, seg: 6, half: 8, plat: 2 };

async function luma(file) {
  const { data, info } = await sharp(path.join(ROOT, "docs/reference/photos", file)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const n = info.width * info.height, v = new Float32Array(n), ch = info.channels;
  for (let i = 0; i < n; i++) v[i] = ch >= 3 ? (0.2126 * data[i * ch] + 0.7152 * data[i * ch + 1] + 0.0722 * data[i * ch + 2]) / 255 : data[i * ch] / 255;
  return { w: info.width, h: info.height, v };
}
const pct = (a, p) => { const b = Float64Array.from(a).sort(); return b[Math.min(b.length - 1, Math.max(0, Math.round((p / 100) * (b.length - 1))))]; };
const r3 = (x) => Math.round(x * 1000) / 1000;

function clean(e) {
  if (!Number.isFinite(e.rise) || e.contrast < 40 || e.overshoot >= 0.25 || e.undershoot >= 0.25) return false;
  if (Math.abs(e.r50 - P.half) > 1.5) return false;
  const p = e.profile, n = p.length, np = Math.round(P.plat / e.dt), c = e.contrast;
  const rng = (a) => Math.max(...a) - Math.min(...a);
  if (rng(p.slice(0, np)) > 0.15 * c || rng(p.slice(n - np)) > 0.15 * c) return false;
  let mx = -Infinity;
  for (let j = np; j < n - np; j++) { mx = Math.max(mx, p[j]); if (mx - p[j] > 0.1 * c) return false; }
  return true;
}
function measure(img, x, y, ang) {
  let best = null;
  for (let da = -10; da <= 10; da += 5) for (let s = -1; s <= 1.0001; s += 0.5) {
    const a = ang + (da * Math.PI) / 180, nx = Math.cos(a), ny = Math.sin(a), tx = -ny, ty = nx;
    const cx = x + nx * s, cy = y + ny * s, h = P.seg / 2;
    const p0 = [cx - tx * h, cy - ty * h], p1 = [cx + tx * h, cy + ty * h];
    const e = edgeSpread(img, p0, p1, { half: P.half, plat: P.plat });
    if (!clean(e)) continue;
    const m0 = [cx, cy];
    const e1 = edgeSpread(img, p0, m0, { half: P.half, plat: P.plat }), e2 = edgeSpread(img, m0, p1, { half: P.half, plat: P.plat });
    if (!(Math.abs(e1.r50 - e2.r50) <= 1 && e1.contrast >= 0.7 * e.contrast && e2.contrast >= 0.7 * e.contrast)) continue;
    if (!best || e.rise < best.e.rise - 1e-9) best = { e, x: cx, y: cy };
  }
  return best;
}

const plates = [], pooled = [];
for (const [file, frames] of Object.entries(PAGES)) {
  const L = await luma(file), img = await loadGrey(path.join("docs/reference/photos", file));
  for (const [l, t, r, b] of frames) {
    const W = r - l, [x0, y0, x1, y1] = [l + INSET, t + INSET, r - INSET, b - INSET];
    const inside = [], strip = [];
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) inside.push(L.v[y * L.w + x]);
    for (let y = t; y < b; y++) for (let x = l - 55; x < l - 10; x++) if (x >= 0) strip.push(L.v[y * L.w + x]);
    const kept = search(img, x0, y0, x1, y1);
    for (const q of kept) pooled.push({ file, px: q.e.rise, pm: (q.e.rise / W) * 1000 });
    const rec = { page: file.slice(0, 13), frame: [l, t, r, b], W, black: r3(pct(inside, 0.5)), white: r3(pct(inside, 99.5)), bare: strip.length ? r3(pct(strip, 50)) : null, steps: kept.length, fifth_px: kept.length >= 5 ? r3(kept[4].e.rise) : null };
    plates.push(rec);
    console.log(JSON.stringify(rec));
  }
}
function search(img, x0, y0, x1, y1) {
    const found = [];
    const d = img.d, w = img.w;
    for (let cy = y0 + P.margin; cy < y1 - P.margin; cy += P.cell) for (let cx = x0 + P.margin; cx < x1 - P.margin; cx += P.cell) {
      let bm = 0, bx = 0, by = 0, bgx = 0, bgy = 0;
      for (let y = cy; y < Math.min(cy + P.cell, y1 - P.margin); y++) for (let x = cx; x < Math.min(cx + P.cell, x1 - P.margin); x++) {
        const i = y * w + x;
        const gx = (d[i - w + 1] + 2 * d[i + 1] + d[i + w + 1] - d[i - w - 1] - 2 * d[i - 1] - d[i + w - 1]) / 8;
        const gy = (d[i + w - 1] + 2 * d[i + w] + d[i + w + 1] - d[i - w - 1] - 2 * d[i - w] - d[i - w + 1]) / 8;
        const m = Math.hypot(gx, gy);
        if (m > bm) { bm = m; bx = x; by = y; bgx = gx; bgy = gy; }
      }
      if (bm < 5) continue;
      const res = measure(img, bx, by, Math.atan2(bgy, bgx));
      if (res) found.push(res);
    }
    found.sort((a, b2) => a.e.rise - b2.e.rise || a.y - b2.y || a.x - b2.x);
    const kept = [];
    for (const q of found) if (!kept.some((k) => Math.hypot(k.x - q.x, k.y - q.y) < 4 * P.seg)) kept.push(q);
    return kept;
}
const med = (k) => r3(pct(plates.map((p) => p[k]).filter((x) => x != null), 50));
console.log(`halftone (unmatched, ${plates.length} plates on 5 pages): plate black median ${med("black")} (range ${Math.min(...plates.map((p) => p.black))}-${Math.max(...plates.map((p) => p.black))}); plate white median ${med("white")} (range ${Math.min(...plates.map((p) => p.white))}-${Math.max(...plates.map((p) => p.white))}); bare page median ${med("bare")}`);
for (const key of ["px", "pm"]) {
  const s = [...pooled].sort((a, b) => a[key] - b[key]);
  const k = (n) => s[Math.min(n, s.length) - 1][key];
  console.log(`blur pooled ${key} (${s.length} clean steps): 3rd ${f(k(3), 3)}, 5th ${f(k(5), 3)}, 10th ${f(k(10), 3)}, median ${f(pct(s.map((x) => x[key]), 50), 3)}; sigma 5th ${f(k(5) / G, 4)} (3rd ${f(k(3) / G, 4)}, 10th ${f(k(10) / G, 4)})`);
}
const N = await luma(PRINT);
const all = Array.from(N.v);
console.log(`photographic print ${PRINT} (${N.w} x ${N.h}): p99.5 ${r3(pct(all, 99.5))}, p0.5 ${r3(pct(all, 0.5))}, p99.9 ${r3(pct(all, 99.9))}, p0.1 ${r3(pct(all, 0.1))}, median ${r3(pct(all, 50))}`);
// Blur of the photographic print: the same search over the whole R023 scan (20 px margin; S001 settings,
// since this copy is 1824 px wide against R001's 3916), per mille of the scan width.
{
  const img = await loadGrey(path.join("docs/reference/photos", PRINT));
  const kept = search(img, 20, 20, img.w - 20, img.h - 20).map((q) => q.e.rise).sort((a, b) => a - b);
  const k = (n) => kept[Math.min(n, kept.length) - 1], pm = (x) => (x / img.w) * 1000;
  console.log(`photographic print blur (${kept.length} clean steps): 3rd ${f(k(3), 3)} px (${f(pm(k(3)), 3)} per mille), 5th ${f(k(5), 3)} px (${f(pm(k(5)), 3)}), 10th ${f(k(10), 3)} px (${f(pm(k(10)), 3)}); sigma_w 5th ${f(pm(k(5)) / G, 4)} per mille (3rd ${f(pm(k(3)) / G, 4)}, 10th ${f(pm(k(10)) / G, 4)})`);
}
