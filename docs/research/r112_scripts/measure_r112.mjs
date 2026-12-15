// R112 plate measurements (historian, 2026-12-15; docs/research/r112_camera_resolve.md section 2).
//   node docs/research/r112_scripts/measure_r112.mjs
// Reads the S001 page scan in place (public domain; S001 p.107 lower, leaf 130) and prints the
// readings used by solve_r112.mjs. Nothing is written. Pixels are plate-crop pixels of
// world/cameras/R112.json photoCrop [98, 751, 754, 506] (u right, v down). The scan on disk
// (docs/reference/photos/S001_leaf130_*.jpg, 970 x 1452) is the same image as the Internet Archive
// jp2 of leaf 130 (970 x 1452, pdfimages -list); there is no sharper copy on disk.
// Edges are located on brightness profiles (ridge maxima, half-maximum crossings, steepest steps):
// that is geometry. No tone is fitted to anything.
// Needs `sharp` (resolved from the repository's node_modules).
import sharp from "sharp";

const PHOTO = "docs/reference/photos/S001_leaf130_piston-rod-north-bench-two-views.jpg";
const CROP = [98, 751, 754, 506];
const { data, info } = await sharp(PHOTO).extract({ left: CROP[0], top: CROP[1], width: CROP[2], height: CROP[3] }).greyscale().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height;
const g = (u, v) => data[Math.max(0, Math.min(H - 1, v)) * W + Math.max(0, Math.min(W - 1, u))];
const colAvg = (u, v, half = 2) => { let s = 0; for (let k = -half; k <= half; k++) s += g(u + k, v); return s / (2 * half + 1); };
const rowAvg = (u, v, n = 6) => { let s = 0; for (let k = 0; k < n; k++) s += g(u, v + k); return s / n; };
const f1 = (x) => x.toFixed(1);

// 1. Ridge tracking of bright straight edges (same routine as measure_r004.mjs section 3): for each u the
//    brightest v within +-w of the seed line, sub-pixel by a parabola; iterated line fit with 1.5 px gating.
function track(u0, v0, u1, v1, w = 4, step = 2) {
  const pts = [];
  const f = (u, v) => (g(u - 1, v) + g(u, v) + g(u + 1, v)) / 3;
  for (let u = u0; u <= u1; u += step) {
    const vp0 = v0 + ((v1 - v0) * (u - u0)) / (u1 - u0);
    let best = null;
    for (let v = Math.round(vp0 - w); v <= Math.round(vp0 + w); v++) if (!best || f(u, v) > best[1]) best = [v, f(u, v)];
    const v = best[0], a = f(u, v - 1), b = f(u, v), c = f(u, v + 1), den = a - 2 * b + c;
    const dv = den !== 0 ? Math.max(-0.5, Math.min(0.5, (0.5 * (a - c)) / den)) : 0;
    pts.push([u, v + dv, b - (f(u, v - 6) + f(u, v + 6)) / 2]);
  }
  let use = pts.filter((p) => p[2] > 3), m = 0, q = 0;
  for (let it = 0; it < 5; it++) {
    const n = use.length, su = use.reduce((s, p) => s + p[0], 0), sv = use.reduce((s, p) => s + p[1], 0);
    const suu = use.reduce((s, p) => s + p[0] * p[0], 0), suv = use.reduce((s, p) => s + p[0] * p[1], 0);
    m = (n * suv - su * sv) / (n * suu - su * su); q = (sv - m * su) / n;
    use = pts.filter((p) => p[2] > 3 && Math.abs(p[1] - (m * p[0] + q)) < 1.5);
  }
  const rms = Math.sqrt(use.reduce((s, p) => s + (p[1] - (m * p[0] + q)) ** 2, 0) / use.length);
  const ua = use[0][0], ub = use[use.length - 1][0];
  return { used: `${use.length}/${pts.length}`, slope: +m.toFixed(4), seg: [ua, +(m * ua + q).toFixed(1), ub, +(m * ub + q).toFixed(1)], rms: +rms.toFixed(2) };
}

console.log("== 1. bench top edges and work-slide (ridge tracks of the lit edges)");
const benchSeeds = {
  // the lit front edge of the bench top: near corner about (280, 442)
  long_edge_right: [284, 440, 372, 395],      // corner -> right: the long axis (hist_r11)
  end_edge_left: [182, 390, 276, 439],         // left -> corner: the 4-ft end
  slide: [300, 286, 430, 252],                 // inclined work-slide on the bench
};
for (const [k, s] of Object.entries(benchSeeds)) console.log(k, JSON.stringify(track(...s, 5)));
// near corner: intersection of the two edge lines
{
  const a = track(...benchSeeds.long_edge_right, 5), b = track(...benchSeeds.end_edge_left, 5);
  const [ua1, va1, ua2, va2] = a.seg, [ub1, vb1, ub2, vb2] = b.seg;
  const ma = (va2 - va1) / (ua2 - ua1), mb = (vb2 - vb1) / (ub2 - ub1);
  const u = (vb1 - va1 + ma * ua1 - mb * ub1) / (ma - mb), v = va1 + ma * (u - ua1);
  console.log(`near corner (intersection of the two edge lines): u ${f1(u)}, v ${f1(v)}`);
}

console.log("\n== 2. overhead band, top right: per column of the plate (5-px column mean)");
console.log("   u: lower edge (steepest fall below the peak), peak v, half-maximum upper / lower, FWHM, extent (upper rise above background + 10)");
const band = [];
for (let u = 470; u <= 750; u += 10) {
  const prof = []; for (let v = 0; v <= 60; v++) prof.push(colAvg(Math.min(u, 751), v));
  // peak in v 10-40
  let vp = 10; for (let v = 10; v <= 40; v++) if (prof[v] > prof[vp]) vp = v;
  const peak = prof[vp];
  const bgLow = Math.min(...prof.slice(vp + 1, Math.min(60, vp + 14)));
  const bgHigh = Math.min(...prof.slice(Math.max(0, vp - 22), vp));
  const half = (lvl0) => (peak + lvl0) / 2;
  let lo = NaN, up = NaN, step = NaN, stepV = NaN;
  for (let v = vp; v < 59; v++) if (prof[v] >= half(bgLow) && prof[v + 1] < half(bgLow)) { lo = v + (prof[v] - half(bgLow)) / (prof[v] - prof[v + 1]); break; }
  for (let v = vp; v > 0; v--) if (prof[v] >= half(bgHigh) && prof[v - 1] < half(bgHigh)) { up = v - (prof[v] - half(bgHigh)) / (prof[v] - prof[v - 1]); break; }
  for (let v = vp; v < Math.min(59, vp + 14); v++) { const d = prof[v] - prof[v + 1]; if (!(d <= step)) { step = d; stepV = v + 0.5; } }
  let ext = NaN; for (let v = vp; v > 0; v--) if (prof[v] < bgHigh + 10) { ext = v; break; }
  band.push({ u, lower: stepV, peakV: vp, up, lo, fwhm: lo - up, extent: stepV - ext });
  console.log(`   u ${u}: lower edge v ${f1(stepV)}, peak v ${vp} (${Math.round(peak)}), half-max ${f1(up)} / ${f1(lo)}, FWHM ${f1(lo - up)}, extent ${f1(stepV - ext)}`);
}
{
  const fit = (pts) => { const n = pts.length, su = pts.reduce((s, p) => s + p[0], 0), sv = pts.reduce((s, p) => s + p[1], 0), suu = pts.reduce((s, p) => s + p[0] ** 2, 0), suv = pts.reduce((s, p) => s + p[0] * p[1], 0); const m = (n * suv - su * sv) / (n * suu - su * su); return [m, (sv - m * su) / n, Math.sqrt(pts.reduce((s, p) => s + (p[1] - (m * p[0] + (sv - m * su) / n)) ** 2, 0) / n)]; };
  const lowerPts = band.filter((b) => b.u <= 700).map((b) => [b.u, b.lower]);
  const [m, q, r] = fit(lowerPts);
  console.log(`   lower edge line (u 470-700): v = ${q.toFixed(2)} + ${m.toFixed(4)} u, rms ${r.toFixed(2)} px; at u 470 v ${f1(q + m * 470)}, at u 754 v ${f1(q + m * 754)}`);
  const midPts = band.filter((b) => b.u <= 700 && Number.isFinite(b.fwhm)).map((b) => [b.u, (b.up + b.lo) / 2]);
  const [m2, q2, r2] = fit(midPts);
  console.log(`   half-maximum centre line (u 470-700): v = ${q2.toFixed(2)} + ${m2.toFixed(4)} u, rms ${r2.toFixed(2)} px`);
  const wPts = band.filter((b) => Number.isFinite(b.fwhm) && b.u <= 700).map((b) => [b.u, b.fwhm]);
  const [m3, q3, r3] = fit(wPts);
  console.log(`   FWHM trend (u 470-700): ${f1(q3 + m3 * 470)} px at u 470 -> ${f1(q3 + m3 * 700)} px at u 700 (slope ${m3.toFixed(4)} px/px, scatter ${r3.toFixed(1)})`);
  const eP = band.filter((b) => Number.isFinite(b.extent) && b.u <= 700).map((b) => [b.u, b.extent]);
  const [m4, q4] = fit(eP);
  console.log(`   extent trend (u 470-700): ${f1(q4 + m4 * 470)} px at u 470 -> ${f1(q4 + m4 * 700)} px at u 700`);
}
console.log("   left end: horizontal profile along v 22-30 (band body) and v 31-35 (lower edge row), u 430-500");
{
  const a = [], b = [];
  for (let u = 430; u <= 500; u += 2) { let s1 = 0, s2 = 0; for (let v = 22; v <= 30; v++) s1 += g(u, v); for (let v = 31; v <= 35; v++) s2 += g(u, v); a.push(`${u}:${Math.round(s1 / 9)}`); b.push(`${u}:${Math.round(s2 / 5)}`); }
  console.log("   v 22-30 " + a.join(" "));
  console.log("   v 31-35 " + b.join(" "));
}

console.log("\n== 3. the vertical post under the band's left end (u 445-475): half-maximum edges per 6-px row band");
for (let v = 44; v <= 160; v += 6) {
  const prof = []; for (let u = 436; u <= 492; u++) prof.push([u, rowAvg(u, v)]);
  const inner = prof.filter(([u]) => u >= 448 && u <= 472);
  const [up, peak] = inner.reduce((a, b) => (b[1] > a[1] ? b : a));
  const left = prof.filter(([u]) => u < up), right = prof.filter(([u]) => u > up);
  const minL = Math.min(...left.map((x) => x[1])), minR = Math.min(...right.map((x) => x[1]));
  const cross = (arr, lvl) => { for (let i = 0; i + 1 < arr.length; i++) if (arr[i][1] >= lvl && arr[i + 1][1] < lvl) return arr[i][0] + (arr[i + 1][0] - arr[i][0]) * (arr[i][1] - lvl) / (arr[i][1] - arr[i + 1][1]); return NaN; };
  const uL = cross([[up, peak], ...[...left].reverse()], (peak + minL) / 2), uR = cross([[up, peak], ...right], (peak + minR) / 2);
  console.log(`   v ${v}-${v + 5}: peak u ${up} (${Math.round(peak)}), edges ${f1(uL)} / ${f1(uR)}, width ${f1(uR - uL)}, contrast ${Math.round(peak - Math.max(minL, minR))}`);
}
console.log("   vertical profile on the post axis (u 458-464) against the background left of it (u 438-444), v 20-170, every 2 px");
{
  const out = []; for (let v = 20; v <= 170; v += 2) { let s = 0, t = 0; for (let u = 458; u <= 464; u++) s += g(u, v); for (let u = 438; u <= 444; u++) t += g(u, v); out.push(`${v}:${Math.round(s / 7)}/${Math.round(t / 7)}`); }
  console.log("   " + out.join(" "));
}

console.log("\n== 4. the vertical at left (u 120-140): half-maximum edges per 10-px row band");
for (let v = 4; v <= 140; v += 10) {
  const prof = []; for (let u = 112; u <= 148; u++) prof.push([u, rowAvg(u, v, 10)]);
  const inner = prof.filter(([u]) => u >= 120 && u <= 138);
  const [up, peak] = inner.reduce((a, b) => (b[1] > a[1] ? b : a));
  const left = prof.filter(([u]) => u < up), right = prof.filter(([u]) => u > up);
  const minL = Math.min(...left.map((x) => x[1])), minR = Math.min(...right.map((x) => x[1]));
  const cross = (arr, lvl) => { for (let i = 0; i + 1 < arr.length; i++) if (arr[i][1] >= lvl && arr[i + 1][1] < lvl) return arr[i][0] + (arr[i + 1][0] - arr[i][0]) * (arr[i][1] - lvl) / (arr[i][1] - arr[i + 1][1]); return NaN; };
  const uL = cross([[up, peak], ...[...left].reverse()], (peak + minL) / 2), uR = cross([[up, peak], ...right], (peak + minR) / 2);
  console.log(`   v ${v}-${v + 9}: peak u ${up} (${Math.round(peak)}), edges ${f1(uL)} / ${f1(uR)}, width ${f1(uR - uL)}, contrast ${Math.round(peak - Math.max(minL, minR))}`);
}

console.log("\n== 5. disc reflector, top centre: horizontal extent of the lit rim (row means), v 0-30");
for (let v = 0; v <= 28; v += 4) {
  const row = []; for (let u = 190; u <= 330; u += 1) row.push(rowAvg(u, v, 4));
  const mx = Math.max(...row), lvl = (mx + Math.min(...row)) / 2;
  const idx = row.map((x, i) => (x >= lvl ? i : -1)).filter((i) => i >= 0);
  console.log(`   v ${v}-${v + 3}: above half level from u ${190 + idx[0]} to u ${190 + idx[idx.length - 1]} (span ${idx[idx.length - 1] - idx[0]} px), max ${Math.round(mx)}`);
}

console.log("\n== 6. vertical structures in the upper band (v 40-118, above the heads): local maxima of the column mean");
{
  const mean = [];
  for (let u = 0; u < W; u++) { let s = 0; for (let v = 40; v <= 118; v++) s += g(u, v); mean.push(s / 79); }
  const peaks = [];
  for (let i = 3; i < W - 3; i++) if (mean[i] >= Math.max(...mean.slice(i - 3, i + 4)) && mean[i] > 34) peaks.push(`u ${i} (${Math.round(mean[i])})`);
  console.log("   above 34: " + peaks.join("; "));
}

// 7. R004 plate (S001 p.110 lower, leaf 133; crop of world/cameras/R004.json [142, 840, 678, 358]): the thickness of the
//    long members A and B (the measure_r004.mjs section 3 tracks) along their length: vertical half-maximum width.
console.log("\n== 7. R004 plate: half-maximum thickness of the long overhead members A and B (vertical profiles, 3-px column mean)");
{
  const P4 = "docs/reference/photos/S001_leaf133_magneto-line-middle-and-east-end.jpg";
  const C4 = [142, 840, 678, 358];
  const r = await sharp(P4).extract({ left: C4[0], top: C4[1], width: C4[2], height: C4[3] }).greyscale().raw().toBuffer({ resolveWithObject: true });
  const W4 = r.info.width, g4 = (u, v) => r.data[Math.max(0, v) * W4 + u];
  const lines = { A: [[20, 8.5, 100, 20.0], [145, 25.6, 329, 51.4]], B: [[10, 64.8, 96, 71.5], [147, 75.3, 329, 91.8]] };
  for (const [k, segs] of Object.entries(lines)) {
    const out = [];
    for (const [u1, v1, u2, v2] of segs) for (let u = u1 + 5; u <= u2 - 5; u += 20) {
      const vc = v1 + ((v2 - v1) * (u - u1)) / (u2 - u1);
      const prof = new Map(); for (let v = Math.round(vc) - 10; v <= Math.round(vc) + 10; v++) prof.set(v, (g4(u - 1, v) + g4(u, v) + g4(u + 1, v)) / 3);
      let vp = Math.round(vc); for (let v = Math.round(vc) - 3; v <= Math.round(vc) + 3; v++) if (prof.get(v) > prof.get(vp)) vp = v;
      const pk = prof.get(vp), lo = Math.min(...prof.values()), lvl = (pk + lo) / 2;
      let a = vp, b = vp; while (prof.has(a - 1) && prof.get(a - 1) >= lvl) a--; while (prof.has(b + 1) && prof.get(b + 1) >= lvl) b++;
      out.push(`u ${u}: ${b - a + 1} px (peak ${Math.round(pk)}, floor ${Math.round(lo)})`);
    }
    console.log(`   member ${k}: ` + out.join("; "));
  }
}
