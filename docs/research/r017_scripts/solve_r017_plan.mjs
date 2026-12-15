// R017 (LoC print 755, 1536 x 1236 px): plan resection of the camera from column centres.
// Historian, 2026-12-15. No dependencies: `node docs/research/r017_scripts/solve_r017_plan.mjs`.
// Note: docs/research/r017_camera_distance.md. Plant frame HP-1914 (ft; X east, Y north).
// Unknowns: camera X, Y, heading psi (deg clockwise from north), focal length f (px).
// Fixed: principal point u0 (default 768, frame centre; varied below).
// Grid (sourced): middle row X 792.917 and west row X 767.917 (25-ft bay, S106 p.672),
// columns every 20 ft from phase Y 243.3 (plant.json columnGrid; S106 p.672).
const D = Math.PI / 180;
const XM = 792.917, XW = 767.917, PH = 243.3;
// Column centres read on the plate (silhouette centres, shaft or capital; px), sigma in px.
const MID = [ // middle row, consecutive columns
  { id: "M1", u: 739, s: 3 }, { id: "M2", u: 1209, s: 3 }, { id: "M3", u: 1418, s: 4 }];
const WEST = [ // west row: offset in bays from W1 (W4 and W6 hidden behind M2 and M3)
  { id: "W1", k: 0, u: 659, s: 4 }, { id: "W2", k: 1, u: 938, s: 6 }, { id: "W3", k: 2, u: 1117, s: 4 }, { id: "W5", k: 4, u: 1331, s: 3 }];
const VP = { id: "VP", vp: true, u: 1990, s: 40 }; // deck-edge vanishing point of the line direction (north)

function proj(p, u0, X, Y) {
  const [cx, cy, psi, f] = p;
  const h = Math.atan2(X - cx, Y - cy) / D;
  return u0 + f * Math.tan((h - psi) * D);
}
function model(p, u0, o) { return o.vp ? p0vp(p, u0) : proj(p, u0, o.X, o.Y); }
function p0vp(p, u0) { return u0 + p[3] * Math.tan(-p[2] * D); }
function gauss(A, b) { const n = b.length, M = A.map((r, i) => [...r, b[i]]); for (let i = 0; i < n; i++) { let m = i; for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[m][i])) m = k; [M[i], M[m]] = [M[m], M[i]]; for (let k = i + 1; k < n; k++) { const t = M[k][i] / M[i][i]; for (let j = i; j <= n; j++) M[k][j] -= t * M[i][j]; } } const x = Array(n).fill(0); for (let i = n - 1; i >= 0; i--) { let s = M[i][n]; for (let j = i + 1; j < n; j++) s -= M[i][j] * x[j]; x[i] = s / M[i][i]; } return x; }
function solve(obs, u0, start = [810, 549, -45, 1200]) {
  let p = start.slice(), lam = 1e-3;
  const cost = (q) => obs.reduce((s, o) => s + ((model(q, u0, o) - o.u) / o.s) ** 2, 0);
  let c = cost(p);
  for (let it = 0; it < 500; it++) {
    const J = [], r = [];
    for (const o of obs) {
      const m = model(p, u0, o); r.push((o.u - m) / o.s);
      J.push([1e-4, 1e-4, 1e-5, 1e-3].map((e, k) => { const q = p.slice(); q[k] += e; return (model(q, u0, o) - m) / e / o.s; }));
    }
    const A = [0, 1, 2, 3].map((a) => [0, 1, 2, 3].map((b) => J.reduce((s, row) => s + row[a] * row[b], 0) * (a === b ? 1 + lam : 1)));
    const g = [0, 1, 2, 3].map((a) => J.reduce((s, row, i) => s + row[a] * r[i], 0));
    const dp = gauss(A, g), q = p.map((v, k) => v + dp[k]), cq = cost(q);
    if (cq < c) { p = q; c = cq; lam /= 3; if (Math.max(...dp.map(Math.abs)) < 1e-7) break; } else lam *= 5;
  }
  return { p, c };
}
function build(km, kw, { mid = MID, west = WEST, vp = VP } = {}) {
  const o = mid.map((m, i) => ({ ...m, X: XM, Y: PH + 20 * (km + i) }));
  for (const w of west) o.push({ ...w, X: XW, Y: PH + 20 * (kw + w.k) });
  if (vp) o.push(vp);
  return o;
}
const fmt = (p, c) => `X ${p[0].toFixed(2)} (to middle row ${(p[0] - XM).toFixed(2)} ft) Y ${p[1].toFixed(2)} heading ${(360 + p[2]).toFixed(1)} f ${p[3].toFixed(0)} px HFOV ${(2 * Math.atan(768 / p[3]) / D).toFixed(1)} chi2 ${c.toFixed(2)}`;

console.log("1. Identification (M1 on Y 563.3; W1 on Y 543.3 / 563.3 / 583.3 / 603.3), u0 768");
for (const kw of [15, 16, 17, 18]) { const { p, c } = solve(build(16, kw), 768); console.log(`  W1 at Y ${PH + 20 * kw}: ${fmt(p, c)}`); }
console.log("2. Principal point");
for (const u0 of [700, 768, 836]) { const { p, c } = solve(build(16, 17), u0); console.log(`  u0 ${u0}: ${fmt(p, c)}`); }
console.log("3. Systematic shifts of the readings (u0 768)");
const shift = (arr, ids, du) => arr.map((o) => (ids.includes(o.id) ? { ...o, u: o.u + du } : o));
const cases = [
  ["middle row +4 px", { mid: shift(MID, ["M1", "M2", "M3"], 4) }], ["middle row -4 px", { mid: shift(MID, ["M1", "M2", "M3"], -4) }],
  ["west row +5 px", { west: shift(WEST, ["W1", "W2", "W3", "W5"], 5) }], ["west row -5 px", { west: shift(WEST, ["W1", "W2", "W3", "W5"], -5) }],
  ["M1 lit face only (745.5)", { mid: shift(MID, ["M1"], 6.5) }], ["drop W2", { west: WEST.filter((w) => w.id !== "W2") }],
  ["drop VP", { vp: null }], ["VP 1957 +-20", { vp: { ...VP, u: 1957, s: 20 } }], ["VP 2030 +-20", { vp: { ...VP, u: 2030, s: 20 } }],
  ["middle row only + VP", { west: [] }]];
for (const [n, o] of cases) { const { p, c } = solve(build(16, 17, o), 768); console.log(`  ${n.padEnd(26)} ${fmt(p, c)}`); }
console.log("4. Monte Carlo: readings ~ N(u, sigma), u0 ~ N(768, 40), VP as above; 2000 draws, seed 17");
let seed = 17; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) + 0.5) / 4294967296;
const randn = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
const S = { X: [], Y: [], h: [], f: [] };
for (let t = 0; t < 2000; t++) {
  const obs = build(16, 17).map((o) => ({ ...o, u: o.u + randn() * o.s }));
  const { p } = solve(obs, 768 + randn() * 40);
  S.X.push(p[0]); S.Y.push(p[1]); S.h.push(360 + p[2]); S.f.push(p[3]);
}
const q = (a, z) => a.slice().sort((x, y) => x - y)[Math.floor(z * (a.length - 1))];
for (const k of Object.keys(S)) console.log(`  ${k}: p5 ${q(S[k], 0.05).toFixed(2)} p50 ${q(S[k], 0.5).toFixed(2)} p95 ${q(S[k], 0.95).toFixed(2)}`);
const base = solve(build(16, 17), 768).p;
console.log("5. Base solution:", fmt(base, solve(build(16, 17), 768).c));
console.log("   predicted u of hidden columns: W4 (Y 643.3)", proj(base, 768, XW, 643.3).toFixed(0), " W6 (Y 683.3)", proj(base, 768, XW, 683.3).toFixed(0), " M4 (Y 623.3)", proj(base, 768, XM, 623.3).toFixed(0));
console.log("   current file R017.json (809.0, 549.0, heading 315, HFOV 64) residuals:");
const fileP = [809, 549, -45, 768 / Math.tan(32 * D)];
for (const o of build(16, 17)) console.log(`     ${o.id} ${(o.u - model(fileP, 768, o)).toFixed(1)} px`);
// 6. Cross-check with the near-side hubs of chassis 1-2 on line 2 (slice2_inputs.md 1.2 readings):
// depth z = f * (tyre diameter) / tyre height px; lateral = z * (u - u0) / f.
const hubs = [{ id: "B", u: 979, t: 210 }, { id: "C", u: 1163, t: 170 }, { id: "D", u: 1371, t: 122 }];
const [cx, cy, psi, f] = base, a = [Math.sin(psi * D), Math.cos(psi * D)], rgt = [Math.cos(psi * D), -Math.sin(psi * D)];
for (const dia of [2.5, 2.5 * 100 / 117.3]) {
  const P = hubs.map((h) => { const z = f * dia / h.t, x = z * (h.u - 768) / f; return { id: h.id, X: cx + z * a[0] + x * rgt[0], Y: cy + z * a[1] + x * rgt[1] }; });
  const cd = Math.hypot(P[2].X - P[1].X, P[2].Y - P[1].Y) * 12;
  console.log(`6. tyre diameter ${(dia * 12).toFixed(1)} in: hub X ${P.map((p) => p.X.toFixed(2)).join(", ")}; C-D ${cd.toFixed(0)} in; line axis (near hubs - 28 in) X ${(P.reduce((s, p) => s + p.X, 0) / 3 - 28 / 12).toFixed(2)}`);
}
