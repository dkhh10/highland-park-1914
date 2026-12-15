// R004 camera re-solve as a document (historian, 2026-12-15; docs/research/r004_camera_resolve.md).
//   node docs/research/r004_scripts/solve_r004.mjs            all variants, Monte Carlo, predictions
//   node docs/research/r004_scripts/solve_r004.mjs --quick    no Monte Carlo
// No dependencies beyond the committed camera tool (projection only). Deterministic (seeded).
// Plate pixels: world/cameras/R004.json photoCrop [142, 840, 678, 358] of
// docs/reference/photos/S001_leaf133_magneto-line-middle-and-east-end.jpg (S001 p.110 lower, PD).
// Readings come from measure_r004.mjs. Plant frame in feet: X east, Y north, Z up.
// Nothing here writes a camera file.
import { readFileSync } from "node:fs";
import { project, basis } from "../../../world/cameras/tools/solve_camera.mjs";

const W = 678, H = 358, D2R = Math.PI / 180;
const quick = process.argv.includes("--quick");

// ---------------------------------------------------------------- plan inputs (world/layout/plant.json)
const COL_X = 483 + 5 * 19.85;          // valley line 582.25 (columnGrid: X = 483 + 19.85 n; teeth from S001 leaf 47)
const ROW_S = 141.5, ROW_N = 161.5;     // girder rows (columnGrid.se rowStart 41.5, rowPitch 20: estimate)
const COL_R = 4 / 12;                   // column radius, diameter 8 in (structure.column, low)

// ---------------------------------------------------------------- the current file
const FILE = (() => {
  const P = [608.57, 149.85, 5.2], T = [568.59, 150.76, 4.2];
  const dx = T[0] - P[0], dy = T[1] - P[1], dz = T[2] - P[2];
  return { X: P[0], Y: P[1], Z: P[2], yaw: Math.atan2(dy, dx) / D2R, pitch: Math.atan2(dz, Math.hypot(dx, dy)) / D2R, roll: 0, f: W / 2 / Math.tan(27.5 * D2R), cx: W / 2, cy: H / 2 };
})();

// ---------------------------------------------------------------- observations (plate readings)
// Column axis: centre of the lit stripe per 20-px band (measure_r004.mjs section 1). The stripe of a round
// column lit from one side can sit off the axis by up to about a third of the radius (2-3 px here), so
// sigma 2.5 px per point, few points (they are correlated).
const colL = [[113.5, 35], [113.6, 135], [112.4, 235], [112.0, 295]];
const colR = [[618.9, 35], [620.4, 75], [622.0, 115], [624.5, 155], [624.6, 195]];
// Silhouette widths (checks): L about 22 px at v 20-40 (lit face 104-118 plus a shadow side to 125.5,
// before the pipe at 127); R 16 px (half-maximum edges 611-627, lit across).
const widthL = { v: 30, w: 22, sigma: 4 }, widthR = { v: 60, w: 16, sigma: 3 };
// Left column: sharp brightness step at v 313-317 (79 -> 61) on the shaft; a fainter streak continues to
// the bottom edge (62-53 against a background of 41-45). Read as the foot (fit in variants *_foot).
const footL = { px: [112, 315], sigma: 4 };
// The man in pale trousers (x 0.33-0.37): cap top v 157 +-5, soles v 303 +-4 (pale trousers end at 297).
const man = { foot: [238, 303], top: [238, 157], h: 5.7, sigmaH: 0.25 };
// Long straight overhead members, upper left (ridge tracks, measure_r004.mjs section 3): segments in px.
const members = [
  [20, 8.5, 100, 20.0], [145, 25.6, 329, 51.4],    // member A, both sides of the left column
  [10, 64.8, 96, 71.5], [147, 75.3, 329, 91.8],    // member B
  [10, 78.9, 74, 84.6], [10, 87.8, 84, 93.4], [159, 109.4, 325, 120.9], [145, 96.5, 299, 105.9],
];

// ---------------------------------------------------------------- residual builders
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function vline(p, X, Y, pts) { // vertical 3D line at (X, Y): perpendicular px distance of each point
  const A = project(p, [X, Y, 0]), B = project(p, [X, Y, 12]);
  const du = B[0] - A[0], dv = B[1] - A[1], L = Math.hypot(du, dv);
  return pts.map(([u, v]) => ((u - A[0]) * dv - (v - A[1]) * du) / L);
}
function silhouetteWidth(p, X, Y, vRow) { // px width of a vertical cylinder of radius COL_R at image row vRow
  const ray = [X - p.X, Y - p.Y]; const d = Math.hypot(...ray);
  const n = [-ray[1] / d, ray[0] / d];
  const z = p.Z; // evaluate near lens height, then shift along the line: width changes slowly with v
  const a = project(p, [X + n[0] * COL_R, Y + n[1] * COL_R, z]), b = project(p, [X - n[0] * COL_R, Y - n[1] * COL_R, z]);
  return Math.abs(a[0] - b[0]);
}
function vanishH(p, bearingDeg) { // vanishing point of a horizontal direction, homogeneous
  const { d, R, U } = basis(p); const dir = [Math.cos(bearingDeg * D2R), Math.sin(bearingDeg * D2R), 0];
  const z = dot(dir, d);
  return [p.cx * z + p.f * dot(dir, R), p.cy * z - p.f * dot(dir, U), z];
}
function segRes(h, [u1, v1, u2, v2]) { // distance of the end point from the line midpoint-VP
  const m = [(u1 + u2) / 2, (v1 + v2) / 2, 1];
  const l = [m[1] * h[2] - m[2] * h[1], m[2] * h[0] - m[0] * h[2], m[0] * h[1] - m[1] * h[0]];
  return (l[0] * u2 + l[1] * v2 + l[2]) / Math.hypot(l[0], l[1]);
}
function manRes(p, h) { // image height predicted for a man of height h standing at the foot pixel, minus measured
  const { d, R, U } = basis(p); const [u, v] = man.foot;
  const ray = d.map((x, i) => x + ((u - p.cx) / p.f) * R[i] - ((v - p.cy) / p.f) * U[i]);
  const s = -p.Z / ray[2]; if (!(s > 0)) return 1e3;
  const F = [p.X + ray[0] * s, p.Y + ray[1] * s, 0];
  return project(p, [F[0], F[1], h])[1] - man.top[1];
}

// Each observation: { id, res(p, m) -> px residuals, sigma }. m = measurement set (perturbed in Monte Carlo).
function makeObs(m, ids = {}) {
  const L = ids.L ?? [COL_X, ROW_S], R0 = ids.R ?? [COL_X, ROW_N];
  const R = (p) => (p.s !== undefined ? [R0[0], L[1] + p.s] : R0);
  return {
    colL: { sigma: 2.5, res: (p) => vline(p, L[0], L[1], m.colL) },
    colR: { sigma: 2.5, res: (p) => vline(p, R(p)[0], R(p)[1], m.colR) },
    widthL: { sigma: widthL.sigma, res: (p) => [silhouetteWidth(p, L[0], L[1], widthL.v) - m.widthL] },
    widthR: { sigma: widthR.sigma, res: (p) => [silhouetteWidth(p, R(p)[0], R(p)[1], widthR.v) - m.widthR] },
    footL: { sigma: footL.sigma, res: (p) => { const r = [p.X - L[0], p.Y - L[1]], d = Math.hypot(...r); const q = project(p, [L[0] + (COL_R * r[0]) / d, L[1] + (COL_R * r[1]) / d, 0]); return [q[1] - m.footV]; } },
    man: { sigma: 9, res: (p) => [manRes(p, m.manH)] },
    members: { sigma: 0.8, res: (p) => { const h = vanishH(p, p.beta); return m.members.map((s) => segRes(h, s)); } },
  };
}
const BASE = { colL, colR, widthL: widthL.w, widthR: widthR.w, footV: footL.px[1], manH: man.h, members };
// The two columns lean differently (L -0.3 deg, R +2.1 deg, bottoms apart), which no single pitch or roll explains
// (scan curl near the gutter, or a non-vertical member). NOLEAN keeps one mean point per column, so the lean
// does not drive pitch.
const mean = (a) => [a.reduce((s, x) => s + x[0], 0) / a.length, a.reduce((s, x) => s + x[1], 0) / a.length];
const NOLEAN = { ...BASE, colL: [mean(colL)], colR: [mean(colR)] };

// ---------------------------------------------------------------- Levenberg-Marquardt
const STEP = { X: 1e-3, Y: 1e-3, Z: 1e-3, yaw: 1e-4, pitch: 1e-4, roll: 1e-4, f: 1e-2, cy: 1e-2, beta: 1e-4, s: 1e-3 };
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
  const corr = []; free.forEach((a, i) => free.forEach((b, j) => { if (j > i && inv[i] && inv[j]) { const c = inv[i][j] / Math.sqrt(inv[i][i] * inv[j][j]); if (Math.abs(c) > 0.9) corr.push(`${a}~${b} ${c.toFixed(3)}`); } }));
  return { p, cost, n: r.length, dof, s2, sd, corr };
}

// ---------------------------------------------------------------- variants
const fixF = (hfov) => W / 2 / Math.tan((hfov / 2) * D2R);
const INIT = { ...FILE, beta: 130 };
const FIT_BASE = ["colL", "colR", "man", "members"];
const variants = {
  // operative: what the runtime can render (roll 0, principal point centred), hfov 55 as in the file
  op55: { free: ["X", "Y", "Z", "yaw", "pitch", "beta"], fixed: { f: fixF(55) }, fit: FIT_BASE },
  op55_foot: { free: ["X", "Y", "Z", "yaw", "pitch", "beta"], fixed: { f: fixF(55) }, fit: [...FIT_BASE, "footL"] },
  op55_foot_spacing: { free: ["X", "Y", "Z", "yaw", "pitch", "beta", "s"], fixed: { f: fixF(55) }, init: { s: 20 }, fit: [...FIT_BASE, "footL"] },
  op55_foot_widths: { free: ["X", "Y", "Z", "yaw", "pitch", "beta"], fixed: { f: fixF(55) }, fit: [...FIT_BASE, "footL", "widthL", "widthR"] },
  roll_free: { free: ["X", "Y", "Z", "yaw", "pitch", "roll", "beta"], fixed: { f: fixF(55) }, fit: FIT_BASE },
  f_free_foot_widths: { free: ["X", "Y", "Z", "yaw", "pitch", "beta", "f"], fit: [...FIT_BASE, "footL", "widthL", "widthR"] },
  crop_cy_free: { free: ["X", "Y", "Z", "yaw", "pitch", "beta", "cy"], fixed: { f: fixF(55) }, fit: [...FIT_BASE, "footL"] },
  op55_foot_nomembers: { free: ["X", "Y", "Z", "yaw", "pitch"], fixed: { f: fixF(55), beta: 130 }, fit: ["colL", "colR", "man", "footL"] },
  // H2: the long members are plant-aligned. a: N-S (bearing 90), camera looking about NW; b: E-W (bearing 180), looking about SW.
  // Same column pair; f free; widths and foot fitted, so that depth can separate.
  H2a_NS_members: { free: ["X", "Y", "Z", "yaw", "pitch", "f"], fixed: { beta: 90 }, init: { yaw: 137, X: 600, Y: 135 }, fit: [...FIT_BASE, "footL", "widthL", "widthR"] },
  H2b_EW_members: { free: ["X", "Y", "Z", "yaw", "pitch", "f"], fixed: { beta: 180 }, init: { yaw: 223, X: 600, Y: 170 }, fit: [...FIT_BASE, "footL", "widthL", "widthR"] },
  op55_nolean: { free: ["X", "Y", "Z", "yaw", "pitch", "beta"], fixed: { f: fixF(55) }, base: "NOLEAN", fit: FIT_BASE },
  op55_nolean_foot: { free: ["X", "Y", "Z", "yaw", "pitch", "beta"], fixed: { f: fixF(55) }, base: "NOLEAN", fit: [...FIT_BASE, "footL"] },
  op55_nolean_foot_widths: { free: ["X", "Y", "Z", "yaw", "pitch", "beta"], fixed: { f: fixF(55) }, base: "NOLEAN", fit: [...FIT_BASE, "footL", "widthL", "widthR"] },
  H1_widths_f_free: { free: ["X", "Y", "Z", "yaw", "pitch", "f", "beta"], fit: [...FIT_BASE, "footL", "widthL", "widthR"] },
};
for (const hf of [40, 45, 50, 60, 65]) {
  variants[`op${hf}`] = { free: ["X", "Y", "Z", "yaw", "pitch", "beta"], fixed: { f: fixF(hf) }, fit: FIT_BASE };
  variants[`op${hf}_foot`] = { free: ["X", "Y", "Z", "yaw", "pitch", "beta"], fixed: { f: fixF(hf) }, fit: [...FIT_BASE, "footL"] };
}
const ALL = ["colL", "colR", "widthL", "widthR", "footL", "man", "members"];
const fmt = (x, n = 2) => (Number.isFinite(x) ? x.toFixed(n) : String(x));
function horizonV(p) { const q = project(p, [p.X + 1e5 * Math.cos(p.yaw * D2R), p.Y + 1e5 * Math.sin(p.yaw * D2R), p.Z]); return q[1]; }
function hfovOf(p) { return (2 * Math.atan(W / 2 / p.f)) / D2R; }
function describe(name, sol, obs, fit) {
  const p = sol.p;
  const line = [`${name.padEnd(20)} X ${fmt(p.X)} Y ${fmt(p.Y)} Z ${fmt(p.Z)} yaw ${fmt(p.yaw)} pitch ${fmt(p.pitch)} roll ${fmt(p.roll)} hfov ${fmt(hfovOf(p), 1)} horizon v ${fmt(horizonV(p), 0)} beta ${fmt(p.beta, 1)}${p.s !== undefined ? " spacing " + fmt(p.s) : ""}`];
  line.push(`   1-sigma ${Object.entries(sol.sd).map(([k, v]) => `${k} ${fmt(v, k === "f" ? 0 : 2)}`).join(", ")}; chi2 ${fmt(sol.cost, 1)} on ${sol.dof} dof${sol.corr.length ? "; |corr|>0.9 " + sol.corr.join("; ") : ""}`);
  line.push("   residuals px: " + ALL.map((id) => `${fit.includes(id) ? "" : "(check) "}${id} [${obs[id].res(p).map((x) => fmt(x, 1)).join(" ")}]`).join("; "));
  console.log(line.join("\n"));
}

// ---------------------------------------------------------------- the file pose, as it stands
const obs0 = makeObs(BASE);
{
  // only the members' free bearing is fitted (it does not move the camera)
  const s = lm({ ...INIT }, ["beta"], obs0, ["members"]);
  const p = { ...FILE, beta: s.p.beta };
  console.log("== current file world/cameras/R004.json (nothing fitted except the members' bearing)");
  describe("file", { p, sd: {}, cost: stack(p, obs0, FIT_BASE).reduce((a, x) => a + x * x, 0), dof: NaN, corr: [] }, obs0, FIT_BASE);
  const foot = project(FILE, [COL_X + COL_R, ROW_S, 0]);
  console.log(`   file: left column foot at v ${fmt(foot[1], 1)} (y ${fmt(foot[1] / H, 3)}); horizon at the frame centre v ${fmt(horizonV(FILE), 1)} (y ${fmt(horizonV(FILE) / H, 3)})`);
}

// ---------------------------------------------------------------- solve all variants
console.log("\n== variants (roll 0 and centred principal point unless named)");
const sols = {};
for (const [name, v] of Object.entries(variants)) {
  const init = { ...INIT, ...(v.init ?? {}), ...(v.fixed ?? {}) };
  const o = makeObs(v.base === "NOLEAN" ? NOLEAN : BASE, v.ids ?? {});
  const sol = lm(init, v.free, o, v.fit);
  sols[name] = sol;
  describe(name, sol, o, v.fit);
}

// ---------------------------------------------------------------- Monte Carlo
function gauss(rng) { let u = 0, v = 0; while (u === 0) u = rng(); v = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
if (!quick) {
  for (const name of ["op55", "op55_foot"]) {
    const v = variants[name], rng = mulberry(20261215), out = [];
    for (let k = 0; k < 400; k++) {
      const shift = (pts, sg) => { const off = gauss(rng) * sg; return pts.map(([u, vv]) => [u + off + gauss(rng) * 0.8, vv]); };
      const m = {
        colL: shift(colL, 2.5), colR: shift(colR, 2.5), widthL: widthL.w + gauss(rng) * widthL.sigma, widthR: widthR.w + gauss(rng) * widthR.sigma,
        footV: footL.px[1] + gauss(rng) * footL.sigma, manH: man.h + gauss(rng) * man.sigmaH,
        members: members.map(([a, b, c, d]) => [a, b + gauss(rng) * 0.7, c, d + gauss(rng) * 0.7]),
      };
      // the man's readings themselves
      const mo = makeObs(m); const save = [man.foot[1], man.top[1]];
      man.foot[1] = save[0] + gauss(rng) * 4; man.top[1] = save[1] + gauss(rng) * 5;
      const s = lm({ ...INIT, ...(v.fixed ?? {}) }, v.free, mo, v.fit);
      man.foot[1] = save[0]; man.top[1] = save[1];
      out.push(s.p);
    }
    const q = (k, a) => { const xs = out.map((p) => p[k]).sort((x, y) => x - y); return xs[Math.floor(a * (xs.length - 1))]; };
    console.log(`\n== Monte Carlo ${name}, 400 draws (p5 / p50 / p95)`);
    for (const k of ["X", "Y", "Z", "yaw", "pitch"]) console.log(`   ${k.padEnd(5)} ${fmt(q(k, 0.05))} / ${fmt(q(k, 0.5))} / ${fmt(q(k, 0.95))}`);
  }
}

// ---------------------------------------------------------------- predictions: where modelled items land
function hash01(...k) { let h = 2166136261; for (const v of k) { h ^= v + 0x9e3779b9 + (h << 6) + (h >>> 2); h = Math.imul(h, 16777619) >>> 0; } return (h >>> 0) / 4294967296; }
function shaftPulleys() { // world/src/instances.ts expandEnvInstances, south-east block, rows Y 141.5 (j 5) and 161.5 (j 6)
  const n = Math.round((741 - 483) / 20), len = (741 - 483) / n, out = [];
  for (const [j, y] of [[5, 141.5], [6, 161.5]]) for (let i = 0; i < n; i++) {
    const x = 483 + i * len, slots = [2.5, 8, 11, 12.5, 17.5];
    const cnt = 1 + Math.floor(hash01(j, i, 1) * 3), start = Math.floor(hash01(j, i, 2) * slots.length);
    for (let k = 0; k < cnt; k++) { const px = x + slots[(start + k * 2) % slots.length] * (len / 20); const big = hash01(j, i, k, 3) < 0.3; out.push({ X: +px.toFixed(2), Y: y, d: big ? 36 : 24 }); }
  }
  return out;
}
const PRED = [
  ["R112 duct, south end (585.2, 142, 9.4)", [585.2, 142, 9.4]], ["R112 duct, north end (585.2, 156, 9.4)", [585.2, 156, 9.4]],
  ["girder row S underside at X 582.25 (10 ft)", [582.25, 141.5, 10]], ["girder row N underside at X 582.25 (10 ft)", [582.25, 161.5, 10]],
  ["far column (562.4, 141.5) foot / 10 ft", [562.4, 141.5, 0], [562.4, 141.5, 10]], ["far column (562.4, 161.5) foot / 10 ft", [562.4, 161.5, 0], [562.4, 161.5, 10]],
  ["line end (drive) X 590 on the axis, rail top 35 in", [590, 151.5, 35 / 12]], ["rack prop.rack.magneto_finished (590.9, 154.9) floor", [590.881, 154.9, 0]],
];
const poses = { file: FILE, nolean: sols.op55_nolean.p, nolean_foot: sols.op55_nolean_foot.p };
console.log("\n== predictions (u, v in plate px; x = u/678, y = v/358)");
for (const [label, ...pts] of PRED) console.log(`   ${label.padEnd(52)} ` + Object.entries(poses).map(([k, p]) => `${k}: ` + pts.map((P) => { const q = project(p, P); return q[2] > 0 ? `(${fmt(q[0], 0)}, ${fmt(q[1], 0)})` : "behind"; }).join(" ")).join("  "));
console.log("   shafting pulleys in or near the frame (instances.ts layout; centre 8.25 ft):");
// background_se.json group r001_pulleys (machinery pass 13): d36 at X 555.3, d24 at the others, all on Y 161.5
const R001P = [555.3, 560, 567, 574.5, 579, 584.5, 594, 598.5].map((X, i) => ({ X, Y: 161.5, d: i === 0 ? 36 : 24, tag: "bg.r001_pulleys" }));
for (const pl of [...shaftPulleys(), ...R001P]) {
  const r = pl.d / 24;
  const vis = Object.entries(poses).map(([k, p]) => { const q = project(p, [pl.X, pl.Y, 8.25]); const inF = q[2] > 0 && q[0] > -60 && q[0] < W + 60 && q[1] > -60 && q[1] < H; return inF ? `${k} (${fmt(q[0], 0)}, ${fmt(q[1], 0)}) r ${fmt((p.f * r) / q[2], 0)} px` : null; }).filter(Boolean);
  if (vis.length) console.log(`     ${pl.tag ?? "shaft"} d${pl.d} at (${pl.X}, ${pl.Y}): ${vis.join("; ")}`);
}
// the duct as a full projection (14 ft run, 14-in duct) through the file pose: image span
const span = (p) => { const a = project(p, [585.2, 142, 9.4]), b = project(p, [585.2, 156, 9.4]); const dia = (p.f * (14 / 12)) / ((a[2] + b[2]) / 2); return `x ${fmt(a[0] / W, 2)}-${fmt(b[0] / W, 2)}, y ${fmt(Math.min(a[1], b[1]) / H, 2)}-${fmt(Math.max(a[1], b[1]) / H, 2)}, thickness about ${fmt(dia, 0)} px`; };
console.log(`   duct image span: file ${span(FILE)}; nolean ${span(sols.op55_nolean.p)}; nolean_foot ${span(sols.op55_nolean_foot.p)}`);

// ---------------------------------------------------------------- Part B: the R112 element along the R112 camera's rays
// world/cameras/R112.json as committed (low confidence, Reading A). The element's image band: far_hall_evidence.md R112
// "u 445-754, v 10-38" of the 754 x 506 crop, i.e. x 0.59-1.00, y 0.02-0.075. Each ray is cut at heights 7 to 10 ft
// and the point projected into R004 (file pose and the two no-lean solves).
{
  const c = JSON.parse(readFileSync(new URL("../../../world/cameras/R112.json", import.meta.url), "utf8"));
  const [, , w, h] = c.photoCrop, P = c.position, T = c.target;
  const r112 = { X: P.X, Y: P.Y, Z: P.Z, yaw: Math.atan2(T.Y - P.Y, T.X - P.X) / D2R, pitch: Math.atan2(T.Z - P.Z, Math.hypot(T.X - P.X, T.Y - P.Y)) / D2R, roll: 0, f: w / 2 / Math.tan((c.hfov_deg / 2) * D2R), cx: w / 2, cy: h / 2 };
  const { d, R, U } = basis(r112);
  console.log(`\n== Part B: R112 rays (camera X ${fmt(r112.X)} Y ${fmt(r112.Y)} Z ${fmt(r112.Z)} yaw ${fmt(r112.yaw, 1)} pitch ${fmt(r112.pitch, 1)} hfov ${c.hfov_deg}) cut at heights, seen from R004`);
  for (const fu of [0.59, 0.8, 1.0]) for (const fv of [0.02, 0.075]) for (const Z of [7, 8, 9.4, 10]) {
    const u = fu * w, v = fv * h;
    const ray = d.map((x, i) => x + ((u - r112.cx) / r112.f) * R[i] - ((v - r112.cy) / r112.f) * U[i]);
    const s = (Z - r112.Z) / ray[2]; if (!(s > 0)) continue;
    const Pt = [r112.X + ray[0] * s, r112.Y + ray[1] * s, Z];
    const out = Object.entries(poses).map(([k, p]) => { const q = project(p, Pt); const inF = q[2] > 0 && q[0] >= 0 && q[0] <= W && q[1] >= 0 && q[1] <= H; return `${k} ${inF ? `(${fmt(q[0], 0)}, ${fmt(q[1], 0)}) 14-in ${fmt((p.f * 14 / 12) / q[2], 0)} px` : "outside"}`; }).join("; ");
    console.log(`   R112 x ${fu} y ${fv} Z ${Z}: (${fmt(Pt[0], 1)}, ${fmt(Pt[1], 1)}) range ${fmt(Math.hypot(Pt[0] - r112.X, Pt[1] - r112.Y, Z - r112.Z), 1)} ft -> ${out}`);
  }
}
