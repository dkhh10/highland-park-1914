// 06: automated search for the sharpest clean interior steps on the eight scored plates
// (addendum to section 4 and 5, light pass 29, lighting agent; asked for by the lead, D153 amended).
//   node docs/research/photo_process_scripts/06_interior_edges.mjs [outDir]
// Reads the plates only (never a render). Deterministic: no randomness, fixed scan order, fixed
// tie-breaks. Writes the numbers to stdout and, for the five sharpest steps per medium, a contact
// sheet (crop, measured segment, profile) to <outDir>/interior_edges_<medium>.jpg
// (default renders/dev/light/pass29).
//
// Search area: the printed frame of 03_edges.mjs (R001: the whole scan) inset by a margin
// (10 file px on the S001 plates, about 1.5 frame rises; 40 px on R001).
// Candidates: 3x3 Sobel gradient; in each cell (5 px S001, 10 px R001) the pixel of largest
// gradient magnitude, if at least 5 grey levels per px.
// Measurement: lib.mjs edgeSpread() on a short segment along the local edge tangent (6 px S001,
// 12 px R001; profile +-8 / +-10 px at 0.25 px, plateaus the outer 2 / 2.5 px), refined over
// rotations -10..10 deg (5 deg steps) and normal shifts -1..1 px (0.5 px), sharpest valid kept
// (as 03 does: misalignment only widens, so the figure is a lower bound for that step).
// CLEAN (all must hold):
//   contrast >= 40 grey levels; overshoot and undershoot < 25 % of the step;
//   50 % point within 1.5 px of the window centre;
//   plateau on both sides: range inside each outer plateau <= 15 % of the step;
//   monotone: through the transition no fall of more than 10 % of the step below the running max;
//   straight and isolated along its length: the two halves of the segment give 50 % points within
//   1 px of each other and each half at least 70 % of the full contrast (rejects specks and corners).
// Distinct steps: sorted sharpest first, a step is kept only if no kept step lies within 4 segment
// lengths (so one long edge can still contribute several, at least 24 / 48 px apart).
// Reported per plate: clean count; 5th sharpest; 5th percentile; median (file px and per mille of
// the plate width = frame width), next to the frame-border figure of section 3. Pooled per medium:
// the halftone page over the seven S001 plates, each rise normalised by its plate width; the
// photographic print: R001. Sigma = rise / 2.563.
import sharp from "sharp";
import path from "node:path";
import { mkdirSync } from "node:fs";
import { camera, loadGrey, edgeSpread, f, ROOT, PLATES } from "./lib.mjs";

const OUT = path.resolve(ROOT, process.argv[2] ?? "renders/dev/light/pass29");
const FRAME = {
  R001: [0, 0, 3916, 2826], R002: [458.1, 432.2, 790.9, 840.3], R003: [138.5, 207.0, 826.7, 577.6],
  R004: [139.5, 837.5, 822.1, 1202.5], R108: [66.8, 610.3, 850.4, 1232.4], R110: [101.1, 748.5, 865.9, 1257.6],
  R111: [91.7, 149.8, 856.7, 680.2], R112: [92.6, 745.6, 856.8, 1261.6],
};
// Frame-border (S001) or near-field (R001) 10-90 rise, file px and per mille, from section 3.
const FRAME_RISE = {
  R001: "3.8-4.7 px, 0.97-1.20 per mille (near field)", R002: "5.4 px, 16.3 per mille", R003: "6.2 px, 9.1 per mille",
  R004: "4.5-6.2 px, 6.6-9.1 per mille", R108: "5.3 px, 6.7 per mille", R110: "6.0 px, 7.8 per mille",
  R111: "6.1 px, 7.9 per mille", R112: "5.1 px, 6.7 per mille",
};
const G = 2.563;

function measure(img, x, y, ang, P) {
  let best = null;
  for (let da = -10; da <= 10; da += 5) for (let s = -1; s <= 1.0001; s += 0.5) {
    const a = ang + (da * Math.PI) / 180; // gradient direction
    const nx = Math.cos(a), ny = Math.sin(a), tx = -ny, ty = nx;
    const cx = x + nx * s, cy = y + ny * s, h = P.seg / 2;
    const p0 = [cx - tx * h, cy - ty * h], p1 = [cx + tx * h, cy + ty * h];
    const e = edgeSpread(img, p0, p1, { half: P.half, plat: P.plat });
    if (!clean(e, P)) continue;
    const m0 = [cx, cy];
    const e1 = edgeSpread(img, p0, m0, { half: P.half, plat: P.plat }), e2 = edgeSpread(img, m0, p1, { half: P.half, plat: P.plat });
    if (!(Math.abs(e1.r50 - e2.r50) <= 1 && e1.contrast >= 0.7 * e.contrast && e2.contrast >= 0.7 * e.contrast)) continue;
    if (!best || e.rise < best.e.rise - 1e-9) best = { e, p0, p1, x: cx, y: cy, deg: ((((a * 180) / Math.PI) % 180) + 180) % 180 };
  }
  return best;
}
function clean(e, P) {
  if (!Number.isFinite(e.rise) || e.contrast < 40 || e.overshoot >= 0.25 || e.undershoot >= 0.25) return false;
  if (Math.abs(e.r50 - P.half) > 1.5) return false;
  const p = e.profile, n = p.length, np = Math.round(P.plat / e.dt), c = e.contrast;
  const rng = (a) => Math.max(...a) - Math.min(...a);
  if (rng(p.slice(0, np)) > 0.15 * c || rng(p.slice(n - np)) > 0.15 * c) return false;
  let mx = -Infinity;
  for (let j = np; j < n - np; j++) { mx = Math.max(mx, p[j]); if (mx - p[j] > 0.1 * c) return false; }
  return true;
}
const q = (a, t) => a[Math.min(a.length - 1, Math.max(0, Math.round(t * (a.length - 1))))];

const pooled = { halftonePage: [], photographicPrint: [] };
for (const id of PLATES) {
  const cam = camera(id), img = await loadGrey(cam.photoFile);
  const P = id === "R001" ? { margin: 40, cell: 10, seg: 12, half: 10, plat: 2.5 } : { margin: 10, cell: 5, seg: 6, half: 8, plat: 2 };
  const [L, T, R, B] = FRAME[id], W = R - L;
  const x0 = Math.ceil(L + P.margin), x1 = Math.floor(R - P.margin), y0 = Math.ceil(T + P.margin), y1 = Math.floor(B - P.margin);
  const d = img.d, w = img.w;
  const found = [];
  for (let cy = y0; cy < y1; cy += P.cell) for (let cx = x0; cx < x1; cx += P.cell) {
    let bm = 0, bx = 0, by = 0, bgx = 0, bgy = 0;
    for (let y = cy; y < Math.min(cy + P.cell, y1); y++) for (let x = cx; x < Math.min(cx + P.cell, x1); x++) {
      const i = y * w + x;
      const gx = (d[i - w + 1] + 2 * d[i + 1] + d[i + w + 1] - d[i - w - 1] - 2 * d[i - 1] - d[i + w - 1]) / 8;
      const gy = (d[i + w - 1] + 2 * d[i + w] + d[i + w + 1] - d[i - w - 1] - 2 * d[i - w] - d[i - w + 1]) / 8;
      const m = Math.hypot(gx, gy);
      if (m > bm) { bm = m; bx = x; by = y; bgx = gx; bgy = gy; }
    }
    if (bm < 5) continue;
    const r = measure(img, bx, by, Math.atan2(bgy, bgx), P);
    if (r) found.push(r);
  }
  found.sort((a, b) => a.e.rise - b.e.rise || a.y - b.y || a.x - b.x);
  const kept = [];
  for (const r of found) if (!kept.some((k) => Math.hypot(k.x - r.x, k.y - r.y) < 4 * P.seg)) kept.push(r);
  const rises = kept.map((r) => r.e.rise);
  const pm = (v) => (v / W) * 1000;
  const medium = id === "R001" ? "photographicPrint" : "halftonePage";
  for (const r of kept) pooled[medium].push({ id, pm: pm(r.e.rise), r, W, img });
  if (!rises.length) { console.log(`${id}: no clean interior step (frame: ${FRAME_RISE[id]})`); continue; }
  console.log(`${id} (plate width ${f(W, 1)} px; frame/near-field figure ${FRAME_RISE[id]}): ${rises.length} clean steps; ` +
    `sharpest ${f(rises[0])} px (${f(pm(rises[0]))}); 5th sharpest ${f(rises[Math.min(4, rises.length - 1)])} px (${f(pm(rises[Math.min(4, rises.length - 1)]))}); ` +
    `5th percentile ${f(q(rises, 0.05))} px (${f(pm(q(rises, 0.05)))}); median ${f(q(rises, 0.5))} px (${f(pm(q(rises, 0.5)))}) per mille; ` +
    `3rd to 10th sharpest ${f(pm(rises[Math.min(2, rises.length - 1)]))} to ${f(pm(rises[Math.min(9, rises.length - 1)]))} per mille`);
}

mkdirSync(OUT, { recursive: true });
for (const [medium, list] of Object.entries(pooled)) {
  list.sort((a, b) => a.pm - b.pm || a.id.localeCompare(b.id));
  if (list.length < 10) { console.log(`${medium}: only ${list.length} clean steps pooled`); }
  const k = (n) => list[Math.min(n, list.length) - 1];
  console.log(`${medium} pooled (${list.length} clean steps): 5th sharpest ${f(k(5).pm)} per mille (${k(5).id}) -> sigma ${f(k(5).pm / G, 3)} per mille; ` +
    `3rd ${f(k(3).pm)} (${k(3).id}), 10th ${f(k(10).pm)} (${k(10).id}) -> sigma ${f(k(3).pm / G, 3)} to ${f(k(10).pm / G, 3)}; ` +
    `5th percentile ${f(q(list, 0.05).pm)}, median ${f(q(list, 0.5).pm)} per mille`);
  // The S001 files carry compression artefacts on the axes (section 4): is the sharp tail axis-bound?
  const axial = (r) => Math.min(r.deg % 90, 90 - (r.deg % 90)) <= 10;
  const top = list.slice(0, 20), all = list;
  console.log(`  gradient within 10 deg of an axis: ${top.filter((x) => axial(x.r)).length} of the 20 sharpest, ${all.filter((x) => axial(x.r)).length} of all ${all.length} (${f((100 * all.filter((x) => axial(x.r)).length) / all.length, 0)} %)`);
  const off = list.filter((x) => !axial(x.r));
  if (off.length >= 10) console.log(`  off-axis steps only (${off.length}): 5th sharpest ${f(off[4].pm)} per mille (${off[4].id}), 3rd ${f(off[2].pm)}, 10th ${f(off[9].pm)}`);
  for (let i = 0; i < Math.min(10, list.length); i++) {
    const { id, pm, r } = list[i];
    console.log(`  ${i + 1}. ${id} at (${f(r.x, 1)}, ${f(r.y, 1)}) file px: rise ${f(r.e.rise)} px = ${f(pm)} per mille; contrast ${f(r.e.contrast, 0)} (${f(r.e.lo, 0)}-${f(r.e.hi, 0)}); over ${f(r.e.overshoot * 100, 0)} %, under ${f(r.e.undershoot * 100, 0)} %; gradient ${f(r.deg, 0)} deg`);
  }
  // contact sheet: five sharpest, crop (6x, nearest) with the segment, and the profile
  const tiles = [];
  for (let i = 0; i < Math.min(5, list.length); i++) {
    const { id, pm, r } = list[i];
    const cam = camera(id), half = medium === "photographicPrint" ? 30 : 20, S = 6;
    const left = Math.max(0, Math.round(r.x) - half), top = Math.max(0, Math.round(r.y) - half);
    const crop = await sharp(path.join(ROOT, cam.photoFile)).extract({ left, top, width: 2 * half, height: 2 * half }).greyscale().resize(2 * half * S, 2 * half * S, { kernel: "nearest" }).toColourspace("srgb").png().toBuffer();
    const sz = 2 * half * S, ph = 140;
    const prof = r.e.profile, pmin = Math.min(...prof), pmax = Math.max(...prof);
    const pts = Array.from(prof, (v, j) => `${((j / (prof.length - 1)) * (sz - 20) + 10).toFixed(1)},${(ph - 10 - ((v - pmin) / Math.max(1, pmax - pmin)) * (ph - 40)).toFixed(1)}`).join(" ");
    const lx = (v) => ((v - left) * S).toFixed(1), ly = (v) => ((v - top) * S).toFixed(1);
    const svg = `<svg width="${sz}" height="${sz + ph}" xmlns="http://www.w3.org/2000/svg">
      <line x1="${lx(r.p0[0])}" y1="${ly(r.p0[1])}" x2="${lx(r.p1[0])}" y2="${ly(r.p1[1])}" stroke="#f00" stroke-width="2"/>
      <rect y="${sz}" width="${sz}" height="${ph}" fill="#fff"/>
      <polyline points="${pts.replace(/,(\S+)/g, (m, y) => "," + (Number(y) + sz))}" fill="none" stroke="#000" stroke-width="1.5"/>
      <text x="6" y="${sz + 18}" font-family="Helvetica" font-size="14" fill="#000">${i + 1}. ${id} (${Math.round(r.x)},${Math.round(r.y)}) rise ${f(r.e.rise)} px = ${f(pm)} per mille, contrast ${f(r.e.contrast, 0)}</text>
    </svg>`;
    const tile = await sharp({ create: { width: sz, height: sz + ph, channels: 3, background: "#fff" } }).composite([{ input: crop, left: 0, top: 0 }, { input: Buffer.from(svg), left: 0, top: 0 }]).png().toBuffer();
    tiles.push({ tile, w: sz, h: sz + ph });
  }
  if (tiles.length) {
    const Wt = tiles.reduce((a, t) => a + t.w + 8, -8), Ht = Math.max(...tiles.map((t) => t.h));
    let x = 0;
    const comp = tiles.map((t) => { const c = { input: t.tile, left: x, top: 0 }; x += t.w + 8; return c; });
    const file = path.join(OUT, `interior_edges_${medium}.jpg`);
    await sharp({ create: { width: Wt, height: Ht, channels: 3, background: "#888" } }).composite(comp).jpeg({ quality: 88 }).toFile(file);
    console.log(`  sheet: ${path.relative(ROOT, file)}`);
  }
}
