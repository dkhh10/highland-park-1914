// R004 plate measurements (historian, 2026-12-15; docs/research/r004_camera_resolve.md section 3).
//   node docs/research/r004_scripts/measure_r004.mjs
// Reads the S001 page scan in place (public domain, S001 p.110 lower, leaf 133) and prints the
// readings used by solve_r004.mjs. Nothing is written. Pixels are plate-crop pixels of
// world/cameras/R004.json photoCrop [142, 840, 678, 358] (u right, v down).
// Needs `sharp` (resolved from the repository's node_modules).
import sharp from "sharp";

const PHOTO = "docs/reference/photos/S001_leaf133_magneto-line-middle-and-east-end.jpg";
const CROP = [142, 840, 678, 358];
const { data, info } = await sharp(PHOTO).extract({ left: CROP[0], top: CROP[1], width: CROP[2], height: CROP[3] }).greyscale().raw().toBuffer({ resolveWithObject: true });
const W = info.width;
const g = (u, v) => data[v * W + u];
const rowMean = (u, v0, v1) => { let s = 0; for (let v = v0; v <= v1; v++) s += g(u, v); return s / (v1 - v0 + 1); };
const colMean = (v, u0, u1) => { let s = 0; for (let u = u0; u <= u1; u++) s += g(u, v); return s / (u1 - u0 + 1); };

// 1. Column silhouettes: in each 10-px band, the column is the bright run around the expected centre; its
//    edges are the half-maximum crossings between the run's peak and the darker side minima within +-14 px.
function edges(uc, v0, v1, halfW = 14) {
  const prof = []; for (let u = uc - halfW - 6; u <= uc + halfW + 6; u++) prof.push([u, rowMean(u, v0, v1)]);
  const inner = prof.filter(([u]) => Math.abs(u - uc) <= halfW);
  const [up, peak] = inner.reduce((a, b) => (b[1] > a[1] ? b : a));
  const left = prof.filter(([u]) => u < up), right = prof.filter(([u]) => u > up);
  const minL = Math.min(...left.map((x) => x[1])), minR = Math.min(...right.map((x) => x[1]));
  const cross = (arr, lvl, dir) => {
    const s = dir < 0 ? [...arr].reverse() : arr; // walk outward from the peak
    for (let i = 0; i + 1 < s.length; i++) if (s[i][1] >= lvl && s[i + 1][1] < lvl) return s[i][0] + (s[i + 1][0] - s[i][0]) * (s[i][1] - lvl) / (s[i][1] - s[i + 1][1]);
    return NaN;
  };
  const uL = cross([...left, [up, peak]], (peak + minL) / 2, -1);
  const uR = cross([[up, peak], ...right], (peak + minR) / 2, 1);
  return { band: [v0, v1], peakU: up, peak: Math.round(peak), left: +uL.toFixed(1), right: +uR.toFixed(1), centre: +((uL + uR) / 2).toFixed(1), width: +(uR - uL).toFixed(1), contrast: Math.round(peak - Math.max(minL, minR)) };
}
console.log("== left column (expected centre u 113)");
for (let v = 10; v < 350; v += 20) console.log(JSON.stringify(edges(113 - Math.round((v - 10) / 120), v, v + 9, 11)));
console.log("== right column (expected centre u 620 at the top, 625 at v 200)");
for (let v = 10; v < 230; v += 20) console.log(JSON.stringify(edges(620 + Math.round(v / 40), v, v + 9, 11)));

// 2. Left column, vertical profile on the shaft (u 109-113) against the background left of it (u 92-98).
console.log("== left column, vertical profile (shaft u 109-113 / background u 92-98), v 296-357");
const vp = [];
for (let v = 296; v <= 357; v++) vp.push(`${v}:${Math.round(colMean(v, 109, 113))}/${Math.round(colMean(v, 92, 98))}`);
console.log(vp.join(" "));

// 3. Ridge tracking of long near-horizontal members (bright), as in build scratch track.mjs.
function track(u0, v0, u1, v1, w = 4) {
  const pts = [];
  const f = (u, v) => (g(u - 1, v) + g(u, v) + g(u + 1, v)) / 3;
  for (let u = u0; u <= u1; u += 2) {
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
console.log("== long members, upper left (seed lines; the column at u 103-140 interrupts A and B)");
const seeds = {
  A_left: [20, 9, 100, 19], A_right: [145, 27, 330, 53],
  B_left: [10, 62, 100, 69], B_right: [145, 76, 330, 91],
  C_left: [10, 78, 100, 84], D_left: [10, 88, 100, 94], E_right: [145, 110, 330, 118], F_right: [145, 99, 300, 104],
};
for (const [k, s] of Object.entries(seeds)) console.log(k, JSON.stringify(track(...s)));

// 4. The pale-trousered man at x 0.33-0.37 (u 224-251): vertical profile of the figure's centre band.
console.log("== man at u 232-244: v profile 140-320 (figure / background u 205-212)");
const mp = [];
for (let v = 140; v <= 320; v += 2) mp.push(`${v}:${Math.round(colMean(v, 232, 244))}/${Math.round(colMean(v, 205, 212))}`);
console.log(mp.join(" "));
