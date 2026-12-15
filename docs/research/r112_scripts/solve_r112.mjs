// R112 camera re-solve as a document (historian, 2026-12-15; docs/research/r112_camera_resolve.md).
//   node docs/research/r112_scripts/solve_r112.mjs            all solves, Monte Carlo, hypotheses, projections
//   node docs/research/r112_scripts/solve_r112.mjs --quick    no Monte Carlo
// No dependencies beyond the committed camera tool (projection only). Deterministic (seeded).
// Plate pixels: world/cameras/R112.json photoCrop [98, 751, 754, 506] of
// docs/reference/photos/S001_leaf130_piston-rod-north-bench-two-views.jpg (S001 p.107 lower, PD).
// Readings come from measure_r112.mjs. Plant frame in feet: X east, Y north, Z up.
// Nothing here writes a camera file or a layout file.
import { readFileSync } from "node:fs";
import { project, basis } from "../../../world/cameras/tools/solve_camera.mjs";

const W = 754, H = 506, CX = W / 2, CY = H / 2, D2R = Math.PI / 180;
const quick = process.argv.includes("--quick");
const fmt = (x, n = 2) => (Number.isFinite(x) ? x.toFixed(n) : String(x));
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const n = Math.hypot(...a); return a.map((x) => x / n); };
const sub = (a, b) => a.map((x, i) => x - b[i]);
const add = (a, b) => a.map((x, i) => x + b[i]);
const mul = (a, k) => a.map((x) => x * k);

// ---------------------------------------------------------------- the bench (S001 p.104, leaf 127, drawing read on the page image)
// "Piston & Rod Assembling Bench": top 14'0" x 4'0"; slide 14'0", its high end 18" above the top and 18" beyond the
// bench end away from the inspector's block G; vises on the near side 18" + 5'0" + 5'0" + 2'6" from the slide end.
// The side elevation drops the slide by about 1.4 ft over about 13.3 ft (about 6 deg; drawing scale, +-2 deg).
const BENCH_L = 14, BENCH_W = 4;
const HB = 2.917;                       // bench-top height (35 in): model value (prop.bg.bench_flat), not in the drawing; MC +-0.15 ft

// ---------------------------------------------------------------- readings (measure_r112.mjs)
const R = {
  longEdge: [[286, 434.3], [329, 413.8], [372, 393.3]],   // lit near edge of the top, corner -> right (section 1)
  endEdge: [[204, 403.9], [237, 421.9], [270, 439.9]],    // lit edge, left -> corner
  slide: [[300, 286.8, 426, 248.2]],                      // inclined work-slide, lengthwise
  horizonV: 135, horizonSigma: 12,                        // eyes of standing men in the middle distance (v 122-155)
  // overhead band, top right (section 2): half-maximum centre line and lower edge (u 470-700)
  bandCentre: (u) => 40.70 - 0.0272 * u, bandLower: (u) => 43.13 - 0.0175 * u,
  bandLeftU: 466,                                         // the band's body ends over the post (v 22-30 profile)
  bandFWHM: 16, bandFWHMsd: 2, bandExtent: 22, bandExtentSd: 3,   // u 510-690, no trend beyond the scatter
  post: { u: 459.5, w: 19, wSd: 3, blur: 2, fieldTopV: 48, fieldBottomV: 121 },   // silhouette u 450-469 (section 3)
};
const ZPRIOR = { m: 5.3, sd: 0.3 };    // lens height: not measured (hist_r11: 5.0-5.6); fixes the scale with HB
const SPRIOR = { m: 6, sd: 2 };        // slide incline from the drawing

// ---------------------------------------------------------------- the current file
const FILE = (() => {
  const c = JSON.parse(readFileSync(new URL("../../../world/cameras/R112.json", import.meta.url), "utf8"));
  const P = c.position, T = c.target;
  return { X: P.X, Y: P.Y, Z: P.Z, yaw: Math.atan2(T.Y - P.Y, T.X - P.X) / D2R, pitch: Math.atan2(T.Z - P.Z, Math.hypot(T.X - P.X, T.Y - P.Y)) / D2R, roll: 0, f: W / 2 / Math.tan((c.hfov_deg / 2) * D2R), cx: CX, cy: CY };
})();
const FILE_CORNER = [565.3, 141.0];    // SW corner of the bench centred (572.3, 143) (file match.pass12)

// ---------------------------------------------------------------- helpers
function ray(p, u, v) { const { d, R: Rt, U } = basis(p); return norm(d.map((x, i) => x + ((u - p.cx) / p.f) * Rt[i] - ((v - p.cy) / p.f) * U[i])); }
function lineRes(p, A, B, pts) { const a = project(p, A), b = project(p, B); const du = b[0] - a[0], dv = b[1] - a[1], L = Math.hypot(du, dv); return pts.map(([u, v]) => ((u - a[0]) * dv - (v - a[1]) * du) / L); }
function vanishDir(p, dir) { const { d, R: Rt, U } = basis(p); const z = dot(dir, d); return [p.cx * z + p.f * dot(dir, Rt), p.cy * z - p.f * dot(dir, U), z]; }
function segRes(h, [u1, v1, u2, v2]) { const m = [(u1 + u2) / 2, (v1 + v2) / 2, 1]; const l = cross(m, h); return (l[0] * u2 + l[1] * v2 + l[2]) / Math.hypot(l[0], l[1]); }
function horizonV(p) { return project(p, [p.X + 1e5 * Math.cos(p.yaw * D2R), p.Y + 1e5 * Math.sin(p.yaw * D2R), p.Z])[1]; }
const hfovOf = (p) => (2 * Math.atan(W / 2 / p.f)) / D2R;

// ---------------------------------------------------------------- relative solve (bench frame: near corner at the origin,
// long axis +x, end +y, z up; Reading A maps it to the plant by a translation, Reading B by a 180-deg turn)
function makeObs(m) {
  return {
    longEdge: { sigma: 1.5, res: (p) => lineRes(p, [2, 0, m.hb], [12, 0, m.hb], m.longEdge) },
    endEdge: { sigma: 1.5, res: (p) => lineRes(p, [0, 0.5, m.hb], [0, 3.5, m.hb], m.endEdge) },
    slide: { sigma: 1.0, res: (p) => m.slide.map((s) => segRes(vanishDir(p, [Math.cos(p.s * D2R), 0, Math.sin(p.s * D2R)]), s)) },
    horizon: { sigma: m.hSigma, res: (p) => [horizonV(p) - m.horizonV] },
    zPrior: { sigma: ZPRIOR.sd, res: (p) => [p.Z - m.zPrior] },
    sPrior: { sigma: SPRIOR.sd, res: (p) => [p.s - SPRIOR.m] },
  };
}
const STEP = { X: 1e-3, Y: 1e-3, Z: 1e-3, yaw: 1e-4, pitch: 1e-4, roll: 1e-4, f: 1e-2, s: 1e-4 };
function stack(p, obs, ids) { const r = []; for (const id of ids) for (const x of obs[id].res(p)) r.push(x / obs[id].sigma); return r; }
function solveLinear(A, b) {
  const n = b.length, M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let piv = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
    [M[c], M[piv]] = [M[piv], M[c]]; if (Math.abs(M[c][c]) < 1e-300) return null;
    for (let r = 0; r < n; r++) if (r !== c) { const k = M[r][c] / M[c][c]; for (let j = c; j <= n; j++) M[r][j] -= k * M[c][j]; }
  }
  return M.map((row, i) => row[n] / row[i]);
}
function lm(init, free, obs, ids) {
  let p = { ...init }, r = stack(p, obs, ids), cost = r.reduce((s, x) => s + x * x, 0), lam = 1e-3;
  const jac = (q) => free.map((k) => { const h = STEP[k]; const a = stack({ ...q, [k]: q[k] + h }, obs, ids), b = stack({ ...q, [k]: q[k] - h }, obs, ids); return a.map((x, i) => (x - b[i]) / (2 * h)); });
  for (let it = 0; it < 300; it++) {
    const J = jac(p); const JTJ = free.map((_, i) => free.map((__, j) => J[i].reduce((s, x, k) => s + x * J[j][k], 0)));
    const g = free.map((_, i) => J[i].reduce((s, x, k) => s + x * r[k], 0)); let ok = false;
    for (let t = 0; t < 25; t++) {
      const d = solveLinear(JTJ.map((row, i) => row.map((x, j) => (i === j ? x * (1 + lam) + 1e-12 : x))), g.map((x) => -x));
      if (!d) { lam *= 10; continue; }
      const q = { ...p }; free.forEach((k, i) => (q[k] += d[i]));
      const rq = stack(q, obs, ids), cq = rq.reduce((s, x) => s + x * x, 0);
      if (Number.isFinite(cq) && cq < cost) { const rel = (cost - cq) / cost; p = q; r = rq; cost = cq; lam = Math.max(lam / 10, 1e-12); ok = true; if (rel < 1e-13) it = 1e9; break; }
      lam *= 10;
    }
    if (!ok) break;
  }
  const J = jac(p); const JTJ = free.map((_, i) => free.map((__, j) => J[i].reduce((s, x, k) => s + x * J[j][k], 0)));
  const inv = free.map((_, j) => solveLinear(JTJ, free.map((__, i) => (i === j ? 1 : 0))));
  const dof = r.length - free.length, s2 = dof > 0 ? cost / dof : NaN;
  const sd = Object.fromEntries(free.map((k, i) => [k, inv[i] ? Math.sqrt(Math.max(inv[i][i], 0) * Math.max(s2 || 1, 1)) : Infinity]));
  const corr = []; free.forEach((a, i) => free.forEach((b, j) => { if (j > i && inv[i] && inv[j]) { const c = inv[i][j] / Math.sqrt(inv[i][i] * inv[j][j]); if (Math.abs(c) > 0.8) corr.push(`${a}~${b} ${c.toFixed(2)}`); } }));
  return { p, cost, n: r.length, dof, s2, sd, corr };
}
const BASE = { longEdge: R.longEdge, endEdge: R.endEdge, slide: R.slide, horizonV: R.horizonV, hSigma: R.horizonSigma, zPrior: ZPRIOR.m, hb: HB };
const ALL = ["longEdge", "endEdge", "slide", "horizon", "zPrior", "sPrior"];
// the file pose expressed in the bench frame (Reading A: translation by the SW corner)
const FILE_REL = { ...FILE, X: FILE.X - FILE_CORNER[0], Y: FILE.Y - FILE_CORNER[1], s: 6 };
const INIT = { ...FILE_REL };
const variants = {
  rel_full: { free: ["X", "Y", "Z", "yaw", "pitch", "f", "s"], fit: ALL },
  rel_f61: { free: ["X", "Y", "Z", "yaw", "pitch", "s"], fixed: { f: W / 2 / Math.tan(30.5 * D2R) }, fit: ALL },
  rel_noslide: { free: ["X", "Y", "Z", "yaw", "pitch", "f"], fixed: { s: 6 }, fit: ["longEdge", "endEdge", "horizon", "zPrior"] },
  rel_nohorizon: { free: ["X", "Y", "Z", "yaw", "pitch", "f", "s"], fit: ["longEdge", "endEdge", "slide", "zPrior", "sPrior"] },
};
function describe(name, sol, obs) {
  const p = sol.p;
  const corner = project(p, [0, 0, HB]);
  console.log(`${name.padEnd(14)} x ${fmt(p.X)} y ${fmt(p.Y)} Z ${fmt(p.Z)} yaw_rel ${fmt(p.yaw)} pitch ${fmt(p.pitch)} hfov ${fmt(hfovOf(p), 1)} slide ${fmt(p.s, 1)} deg; horizon v ${fmt(horizonV(p), 0)}; corner dist ${fmt(Math.hypot(p.X, p.Y))} ft at (${fmt(corner[0], 0)}, ${fmt(corner[1], 0)})`);
  console.log(`   1-sigma ${Object.entries(sol.sd).map(([k, v]) => `${k} ${fmt(v, k === "f" ? 0 : 2)}`).join(", ")}; chi2 ${fmt(sol.cost, 2)} on ${sol.dof} dof${sol.corr.length ? "; |corr|>0.8 " + sol.corr.join("; ") : ""}`);
  console.log("   residuals px: " + ALL.map((id) => `${id} [${obs[id].res(p).map((x) => fmt(x, 1)).join(" ")}]`).join("; "));
}

console.log("== file pose in the bench frame (Reading A, SW corner (565.3, 141.0)): nothing fitted");
{
  const o = makeObs(BASE);
  const p = { ...FILE_REL };
  const c = stack(p, o, ALL).reduce((s, x) => s + x * x, 0);
  describe("file", { p, sd: {}, cost: c, dof: NaN, corr: [] }, o);
}
console.log("\n== relative solves");
const sols = {};
for (const [name, v] of Object.entries(variants)) {
  const o = makeObs(BASE);
  const sol = lm({ ...INIT, ...(v.fixed ?? {}) }, v.free, o, v.fit);
  sols[name] = sol; describe(name, sol, o);
}

// ---------------------------------------------------------------- Monte Carlo (relative)
function gauss(rng) { let u = 0, v = 0; while (u === 0) u = rng(); v = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const MC = [];
if (!quick) {
  const rng = mulberry(20261215), v = variants.rel_full;
  for (let k = 0; k < 400; k++) {
    const jit = (pts, sg) => { const off = gauss(rng) * sg; return pts.map(([u, vv]) => [u, vv + off + gauss(rng) * 0.7]); };
    const m = { ...BASE, longEdge: jit(R.longEdge, 1.5), endEdge: jit(R.endEdge, 2.5), slide: R.slide.map(([a, b, c, d]) => [a, b + gauss(rng), c, d + gauss(rng)]),
      horizonV: R.horizonV + gauss(rng) * R.horizonSigma, hSigma: R.horizonSigma, zPrior: ZPRIOR.m + gauss(rng) * ZPRIOR.sd, hb: HB + gauss(rng) * 0.15 };
    const o = makeObs(m);
    const s = lm({ ...INIT }, v.free, o, ["longEdge", "endEdge", "slide", "horizon", "zPrior", "sPrior"]);
    MC.push({ ...s.p, hfov: hfovOf(s.p), dist: Math.hypot(s.p.X, s.p.Y) });
  }
  const q = (k, a) => { const xs = MC.map((p) => p[k]).sort((x, y) => x - y); return xs[Math.floor(a * (xs.length - 1))]; };
  console.log("\n== Monte Carlo rel_full, 400 draws (p5 / p50 / p95); readings, horizon, lens-height prior and bench height perturbed");
  for (const k of ["X", "Y", "Z", "yaw", "pitch", "hfov", "s", "dist"]) console.log(`   ${k.padEnd(6)} ${fmt(q(k, 0.05))} / ${fmt(q(k, 0.5))} / ${fmt(q(k, 0.95))}`);
}

// ---------------------------------------------------------------- the overhead band under a pose
// The band is read as a straight horizontal member whose image is the half-maximum centre line. Under a pose its
// plan bearing follows from the plane through the lens and that line; its range at the left end follows from the
// post if the band meets the post there (post width -> range for a column diameter D).
function bandBearing(p) {
  const C = [p.X, p.Y, p.Z], a = ray(p, 480, R.bandCentre(480)), b = ray(p, 700, R.bandCentre(700));
  const n = cross(a, b);                      // plane normal; horizontal lines in the plane run along n x z
  const dir = norm(cross(n, [0, 0, 1]));
  let brg = Math.atan2(dir[1], dir[0]) / D2R; if (brg < 0) brg += 180; if (brg >= 180) brg -= 180;
  return { brg, dir, n, C };
}
function bandAtPost(p, Dpost_in, Dpost_ft = Dpost_in / 12) {
  const wEff = R.post.w - R.post.blur;
  const range = (p.f * Dpost_ft) / wEff;      // horizontal-ish range to the post (ft)
  const r = ray(p, R.bandLeftU, R.bandLower(R.bandLeftU));
  const horiz = Math.hypot(r[0], r[1]);
  const s = range / horiz; const P = add([p.X, p.Y, p.Z], mul(r, s));
  const thickFWHM = (R.bandFWHM / p.f) * range * 12, thickExt = (R.bandExtent / p.f) * range * 12;   // inches
  return { range, P, thickFWHM, thickExt };
}
function bandSegment(p, Pleft) {
  // the band's 3D segment: from Pleft along its horizontal direction to the ray through the right frame edge (u 753)
  const { dir, C } = bandBearing(p);
  const r = ray(p, 753, R.bandCentre(753));
  // intersect the line Pleft + t dir with the plane through C containing r and the vertical (closest approach in plan)
  const nrm = norm(cross(r, [0, 0, 1]));
  const t = dot(sub(C, Pleft), nrm) / dot(dir, nrm);
  const Pright = add(Pleft, mul(dir, t));
  return { Pleft, Pright };
}

// ---------------------------------------------------------------- plan features and their projections
const VALLEYS = Array.from({ length: 14 }, (_, n) => 483 + 19.85 * n);
const ROWS = Array.from({ length: 27 }, (_, m) => 41.5 + 20 * m);
function columnsInFrame(p, maxRange = 70) {
  const out = [];
  for (const X of VALLEYS) for (const Y of ROWS) {
    const rng = Math.hypot(X - p.X, Y - p.Y); if (rng > maxRange || rng < 1) continue;
    const a = project(p, [X, Y, 0]), b = project(p, [X, Y, 10]);
    if (a[2] <= 0 && b[2] <= 0) continue;
    const u = (a[0] + b[0]) / 2;
    if (u < -15 || u > W + 15) continue;
    out.push({ X: +X.toFixed(2), Y, range: +rng.toFixed(1), u: +u.toFixed(0), footV: +a[1].toFixed(0), topV: +b[1].toFixed(0), w8: +((p.f * (8 / 12)) / a[2]).toFixed(1) });
  }
  return out.sort((x, y) => x.range - y.range);
}
function structureInFrame(p) {
  // plant.json: girders E-W on the rows (underside 10 ft, 18 in deep), valley beams N-S on the valleys (about 11.5 ft)
  const out = [];
  const seg = (label, A, B, depthFt) => {
    const pts = []; for (let k = 0; k <= 400; k++) { const P = add(A, mul(sub(B, A), k / 400)); const q = project(p, P); if (q[2] > 1 && q[0] >= 0 && q[0] <= W && q[1] >= 0 && q[1] <= H) pts.push([...q, P]); }
    if (pts.length < 2) return;
    const a = pts[0], b = pts[pts.length - 1], near = pts.reduce((m, q) => (q[2] < m[2] ? q : m));
    out.push(`${label} (${fmt(a[0], 0)}, ${fmt(a[1], 0)})-(${fmt(b[0], 0)}, ${fmt(b[1], 0)}) up to ${fmt((p.f * depthFt) / near[2], 0)} px`);
  };
  for (const Y of ROWS) if (Math.abs(Y - p.Y) < 60) seg(`girder Y ${Y}`, [p.X - 80, Y, 10], [p.X + 80, Y, 10], 1.5);
  for (const X of VALLEYS) if (Math.abs(X - p.X) < 60) seg(`valley X ${X.toFixed(2)}`, [X, p.Y - 80, 11.5], [X, p.Y + 80, 11.5], 10 / 12);
  return out.length ? out : ["none"];
}
function toPlant(rel, reading, corner) {
  // bench frame -> plant: A = translation (corner = SW); B = turn by 180 deg about the corner (corner = NE)
  if (reading === "A") return { ...rel, X: corner[0] + rel.X, Y: corner[1] + rel.Y, yaw: rel.yaw };
  return { ...rel, X: corner[0] - rel.X, Y: corner[1] - rel.Y, yaw: rel.yaw + 180 };
}

// R004 file pose (world/cameras/R004.json) and its plate readings (r004_camera_resolve.md section 2)
const R004 = (() => {
  const c = JSON.parse(readFileSync(new URL("../../../world/cameras/R004.json", import.meta.url), "utf8"));
  const P = c.position, T = c.target, w = 678, h = 358;
  return { X: P.X, Y: P.Y, Z: P.Z, yaw: Math.atan2(T.Y - P.Y, T.X - P.X) / D2R, pitch: Math.atan2(T.Z - P.Z, Math.hypot(T.X - P.X, T.Y - P.Y)) / D2R, roll: 0, f: w / 2 / Math.tan((c.hfov_deg / 2) * D2R), cx: w / 2, cy: h / 2, w, h };
})();
const R004_MEMBERS = { A: [145, 25.6, 329, 51.4], B: [147, 75.3, 329, 91.8], C: [10, 78.9, 74, 84.6], D: [10, 87.8, 84, 93.4], E: [159, 109.4, 325, 120.9], F: [145, 96.5, 299, 105.9] };
const R004_MEMBER_PX = { A: [5, 9], B: [4, 12] };   // measure_r112.mjs section 7: half-maximum thickness along the members
function inR004(P) { const q = project(R004, P); return { u: q[0], v: q[1], z: q[2], inside: q[2] > 0 && q[0] >= 0 && q[0] <= R004.w && q[1] >= 0 && q[1] <= R004.h }; }
function projectSegR004(A, B, Dft) {
  const pts = []; for (let k = 0; k <= 20; k++) { const P = add(A, mul(sub(B, A), k / 20)); const q = inR004(P); pts.push({ ...q, px: (R004.f * Dft) / q.z }); }
  const ins = pts.filter((q) => q.inside);
  if (!ins.length) return { inside: false, text: "outside the R004 frame" };
  const us = ins.map((q) => q.u), vs = ins.map((q) => q.v), px = ins.map((q) => q.px);
  return { inside: true, frac: ins.length / pts.length, text: `inside on ${ins.length}/21 samples: x ${fmt(Math.min(...us) / R004.w)}-${fmt(Math.max(...us) / R004.w)}, y ${fmt(Math.min(...vs) / R004.h)}-${fmt(Math.max(...vs) / R004.h)}, thickness ${fmt(Math.min(...px), 0)}-${fmt(Math.max(...px), 0)} px` };
}
// triangulation: the 3D line common to the plane of R112's band and the plane of an R004 member
function plane(p, u1, v1, u2, v2) { const a = ray(p, u1, v1), b = ray(p, u2, v2); return { n: norm(cross(a, b)), C: [p.X, p.Y, p.Z] }; }
function intersectPlanes(P1, P2) {
  const d = norm(cross(P1.n, P2.n));
  // point: solve n1.x = n1.C1, n2.x = n2.C2, d.x = 0 (closest to the origin along d)
  const A = [P1.n, P2.n, d], b = [dot(P1.n, P1.C), dot(P2.n, P2.C), 0];
  const x = solveLinear(A, b);
  return { d, x };
}

function evaluate(label, pose, opts = {}) {
  console.log(`\n-- ${label}: camera (${fmt(pose.X)}, ${fmt(pose.Y)}, ${fmt(pose.Z)}) yaw ${fmt(pose.yaw, 1)} pitch ${fmt(pose.pitch, 1)} hfov ${fmt(hfovOf(pose), 1)}`);
  const cols = columnsInFrame(pose).slice(0, 8);
  console.log("   grid columns in frame (nearest 8): " + cols.map((c) => `(${c.X}, ${c.Y}) ${c.range} ft u ${c.u} w8 ${c.w8} px foot v ${c.footV} top10 v ${c.topV}`).join("; "));
  console.log("   on-grid overhead the plan predicts (girder underside 10 ft on the rows, E-W; valley beam 11.5 ft on the valleys, N-S), in-frame image spans: " + structureInFrame(pose).join("; "));
  const postBrg = Math.atan2(ray(pose, R.post.u, 90)[1], ray(pose, R.post.u, 90)[0]) / D2R;
  const bb = bandBearing(pose);
  console.log(`   post ray bearing ${fmt(postBrg, 1)} deg; band (if horizontal) bearing ${fmt(bb.brg, 1)} deg (mod 180; plant grid 0 / 90)`);
  // D = the post's diameter; the band's size follows by the ratio band/post. "post 13 in" is the case in which the band
  // itself is about 14 in (14 / 1.1), i.e. the built size, carried to the range and height the plate then implies.
  for (const D of [6, 8, 10, 13]) {
    const b = bandAtPost(pose, D);
    const seg = bandSegment(pose, b.P);
    const len = Math.hypot(...sub(seg.Pright, seg.Pleft));
    const r4ext = projectSegR004(seg.Pleft, seg.Pright, b.thickExt / 12);
    console.log(`   post ${D} in -> range ${fmt(b.range, 1)} ft; band left end (${fmt(b.P[0], 1)}, ${fmt(b.P[1], 1)}) underside ${fmt(b.P[2], 2)} ft; band thickness ${fmt(b.thickFWHM, 1)} in (FWHM) / ${fmt(b.thickExt, 1)} in (extent); visible run ${fmt(len, 1)} ft to (${fmt(seg.Pright[0], 1)}, ${fmt(seg.Pright[1], 1)}); in R004: ${r4ext.text}`);
  }
  if (opts.triangulate) {
    const pb = plane(pose, 480, R.bandCentre(480), 700, R.bandCentre(700));
    for (const [k, s] of Object.entries(R004_MEMBERS)) {
      const pm = plane(R004, ...s);
      const L = intersectPlanes(pb, pm);
      // where along L does R112 see the band (u 466-753) and R004 see the member (its segment)?
      const tOf = (p, u, v) => { // parameter on L of the point closest to the pixel ray of camera p
        const r = ray(p, u, v), C = [p.X, p.Y, p.Z], w0 = sub(L.x, C);
        const a = dot(L.d, L.d), b = dot(L.d, r), c = dot(r, r), d = dot(L.d, w0), e = dot(r, w0);
        return (b * e - c * d) / (a * c - b * b);
      };
      const t112 = [tOf(pose, 466, R.bandCentre(466)), tOf(pose, 753, R.bandCentre(753))].sort((a, b) => a - b);
      const t004 = [tOf(R004, s[0], s[1]), tOf(R004, s[2], s[3])].sort((a, b) => a - b);
      const lo = Math.max(t112[0], t004[0]), hi = Math.min(t112[1], t004[1]);
      const Pm = add(L.x, mul(L.d, (t112[0] + t112[1]) / 2));
      const z112 = [add(L.x, mul(L.d, t112[0]))[2], add(L.x, mul(L.d, t112[1]))[2]];
      const slopeDeg = Math.asin(Math.abs(L.d[2])) / D2R;
      let brg = Math.atan2(L.d[1], L.d[0]) / D2R; if (brg < 0) brg += 180; if (brg >= 180) brg -= 180;
      const r112 = Math.hypot(...sub(Pm, [pose.X, pose.Y, pose.Z])), r004 = Math.hypot(...sub(Pm, [R004.X, R004.Y, R004.Z]));
      console.log(`   triangulate with R004 member ${k}: common line bearing ${fmt(brg, 1)}, slope ${fmt(slopeDeg, 1)} deg; over R112's band span z ${fmt(z112[0], 1)} to ${fmt(z112[1], 1)} ft, mid (${fmt(Pm[0], 1)}, ${fmt(Pm[1], 1)}) at ${fmt(r112, 1)} ft from R112, ${fmt(r004, 1)} ft from R004; overlap of the two seen spans ${hi > lo ? fmt(hi - lo, 1) + " ft" : "none (" + fmt(lo - hi, 1) + " ft apart)"}`);
    }
  }
  return { cols, bb };
}

// ---------------------------------------------------------------- hypotheses in the plant frame
console.log("\n== hypotheses in the plant frame (relative pose = rel_full unless named; bench drawing 14 x 4 ft)");
const rel = sols.rel_full.p;
// the bench SW corner that makes the post the grid column `col` at the range its width gives for diameter D (Reading A)
function postColumnCorner(Din, col) {
  const range = (rel.f * (Din / 12)) / (R.post.w - R.post.blur);
  const pA = toPlant(rel, "A", FILE_CORNER), r = ray(pA, R.post.u, 90), h = Math.hypot(r[0], r[1]);
  return [col[0] - range * r[0] / h - rel.X, col[1] - range * r[1] / h - rel.Y];
}
const HYP = {
  "A: post = column (582.25, 141.5), post 8 in": toPlant(rel, "A", postColumnCorner(8, [582.25, 141.5])),
  "A: post = column (582.25, 141.5), post 10 in": toPlant(rel, "A", postColumnCorner(10, [582.25, 141.5])),
  "file (as committed)": FILE,
  "A: file bench (572.3, 143), SW corner, re-solved relative pose": toPlant(rel, "A", FILE_CORNER),
  "A: bench on R110's row (572.3, 131.5), SW corner": toPlant(rel, "A", [565.3, 129.5]),
  "A: bench on R110's row (592.15, 131.5), SW corner (pass-12 'before' bench)": toPlant(rel, "A", [585.15, 129.5]),
  "A: file bench one valley west (552.5, 143)": toPlant(rel, "A", [545.45, 141.0]),
  "A: file bench one valley east (592.15, 143)": toPlant(rel, "A", [585.15, 141.0]),
  "A: file bench one row south (572.3, 123)": toPlant(rel, "A", [565.3, 121.0]),
  "B: file bench, NE corner (579.3, 145), looking SW": toPlant(rel, "B", [579.3, 145.0]),
  "B: bench on R110's row (572.3, 131.5), NE corner": toPlant(rel, "B", [579.3, 133.5]),
};
const evals = {};
for (const [k, p] of Object.entries(HYP)) evals[k] = evaluate(k, p, { triangulate: k.startsWith("file") || k.startsWith("A: file bench (") || k.startsWith("A: post") });

// ---------------------------------------------------------------- where must the camera stand for the post to be a grid column?
// For the solved relative pose (Reading A yaw, pitch, f) and the post's range from its width (D 8 in, and 6 / 10 in),
// the camera position = column - range * (post ray in plan). Candidate columns within 40 ft of the file camera.
console.log("\n== the post as a grid column: implied camera and bench SW corner (Reading A orientation, relative pose rel_full)");
for (const D of [6, 8, 10]) {
  const range = (rel.f * (D / 12)) / (R.post.w - R.post.blur);
  const pA = toPlant(rel, "A", FILE_CORNER);
  const r = ray(pA, R.post.u, 90); const h = Math.hypot(r[0], r[1]); const dirP = [r[0] / h, r[1] / h];
  const rows = [];
  for (const X of VALLEYS) for (const Y of ROWS) {
    const cam = [X - range * dirP[0], Y - range * dirP[1]];
    if (Math.hypot(cam[0] - FILE.X, cam[1] - FILE.Y) > 40) continue;
    const corner = [cam[0] - rel.X, cam[1] - rel.Y];
    const benchY = [corner[1], corner[1] + BENCH_W], benchX = [corner[0], corner[0] + BENCH_L];
    const onLine = benchX[1] > 510 && benchX[0] < 592 && benchY[1] > 149 && benchY[0] < 154;   // magneto line footprint (Y 151.5 +-2.5)
    const camOnLine = cam[0] > 510 && cam[0] < 592 && cam[1] > 149 && cam[1] < 154;
    rows.push(`column (${X.toFixed(2)}, ${Y}): camera (${fmt(cam[0], 1)}, ${fmt(cam[1], 1)}), bench SW corner (${fmt(corner[0], 1)}, ${fmt(corner[1], 1)}), ${fmt(Math.hypot(cam[0] - FILE.X, cam[1] - FILE.Y), 1)} ft from the file camera${onLine || camOnLine ? " [bench or camera on the magneto line]" : ""}`);
  }
  console.log(`   post ${D} in, range ${fmt(range, 1)} ft:\n     ` + rows.join("\n     "));
}

// ---------------------------------------------------------------- the built element and the brief's reading, through the file pose
console.log("\n== the built element bg.r112_duct.01 (14-in duct, 14 ft, centre 9.4 ft, X 585.2, Y 142-156) through the R112 file pose");
for (const Y of [142, 146, 150, 154, 156]) {
  const q = project(FILE, [585.2, Y, 9.4]);
  console.log(`   (585.2, ${Y}, 9.4): u ${fmt(q[0], 0)} v ${fmt(q[1], 0)} range ${fmt(q[2], 1)} ft -> 14-in thickness ${fmt((FILE.f * 14 / 12) / q[2], 0)} px (plate band FWHM ${R.bandFWHM}, extent ${R.bandExtent})`);
}
console.log("   the far_hall_evidence reading 'about 8 ft high, about 14 ft away, about 6 in thick': under the file pose a point on the band at 8 ft:");
for (const u of [480, 600, 700]) {
  const r = ray(FILE, u, R.bandCentre(u)); const s = (8 - FILE.Z) / r[2]; const P = add([FILE.X, FILE.Y, FILE.Z], mul(r, s));
  console.log(`   u ${u}: (${fmt(P[0], 1)}, ${fmt(P[1], 1)}) range ${fmt(s, 1)} ft -> FWHM ${R.bandFWHM} px = ${fmt((R.bandFWHM / FILE.f) * s * 12, 1)} in, extent ${R.bandExtent} px = ${fmt((R.bandExtent / FILE.f) * s * 12, 1)} in`);
}
console.log("   ratio method (independent of f and of the pose): band / post width = " + `${fmt(R.bandFWHM / (R.post.w - R.post.blur), 2)} (FWHM) to ${fmt(R.bandExtent / (R.post.w - R.post.blur), 2)} (extent)` + "; with the post 8 in: " + `${fmt(8 * R.bandFWHM / (R.post.w - R.post.blur), 1)}-${fmt(8 * R.bandExtent / (R.post.w - R.post.blur), 1)} in`);

// ---------------------------------------------------------------- MC on the band bearing and the post range under Reading A
if (!quick) {
  const brgs = [], ranges = [], unders = [];
  const rng = mulberry(7);
  for (const p of MC) {
    const pose = toPlant(p, "A", FILE_CORNER);
    // perturb the band's slope by its fit sigma and a roll of +-1 deg (rotates the line about the frame centre)
    const dSlope = gauss(rng) * 0.005 + Math.tan(gauss(rng) * 1 * D2R);
    const save = R.bandCentre; R.bandCentre = (u) => save(u) + dSlope * (u - 590);
    brgs.push(bandBearing(pose).brg);
    R.bandCentre = save;
    const D = 8 + gauss(rng) * 1.0, w = R.post.w + gauss(rng) * R.post.wSd;
    const range = (pose.f * D / 12) / (w - R.post.blur); ranges.push(range);
    const r = ray(pose, R.bandLeftU, R.bandLower(R.bandLeftU)); unders.push(pose.Z + range * r[2] / Math.hypot(r[0], r[1]));
  }
  const qq = (xs, a) => { const s = [...xs].sort((x, y) => x - y); return s[Math.floor(a * (s.length - 1))]; };
  console.log(`\n== Monte Carlo (Reading A, file bench): band bearing p5/p50/p95 ${fmt(qq(brgs, 0.05), 1)} / ${fmt(qq(brgs, 0.5), 1)} / ${fmt(qq(brgs, 0.95), 1)} deg; post range ${fmt(qq(ranges, 0.05), 1)} / ${fmt(qq(ranges, 0.5), 1)} / ${fmt(qq(ranges, 0.95), 1)} ft (D 8 +-1 in); band underside at the post ${fmt(qq(unders, 0.05), 2)} / ${fmt(qq(unders, 0.5), 2)} / ${fmt(qq(unders, 0.95), 2)} ft`);
}
