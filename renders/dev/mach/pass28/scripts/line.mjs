// Scratch (machinery pass 28): the common line of R112's band and R004's member A under both file poses,
// with the parameter of every seen end; same math as docs/research/r112_scripts/solve_r112.mjs (triangulation).
import { readFileSync } from "node:fs";
import { project, basis } from "../../../../../world/cameras/tools/solve_camera.mjs";
const D2R = Math.PI / 180;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const n = Math.hypot(...a); return a.map((x) => x / n); };
const sub = (a, b) => a.map((x, i) => x - b[i]);
const add = (a, b) => a.map((x, i) => x + b[i]);
const mul = (a, k) => a.map((x) => x * k);
function solveLinear(A, b) {
  const n = b.length, M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let piv = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
    [M[c], M[piv]] = [M[piv], M[c]];
    for (let r = 0; r < n; r++) if (r !== c) { const k = M[r][c] / M[c][c]; for (let j = c; j <= n; j++) M[r][j] -= k * M[c][j]; }
  }
  return M.map((row, i) => row[n] / row[i]);
}
function cam(file, w, h) {
  const c = JSON.parse(readFileSync(file, "utf8"));
  const P = c.position, T = c.target;
  return { X: P.X, Y: P.Y, Z: P.Z, yaw: Math.atan2(T.Y - P.Y, T.X - P.X) / D2R, pitch: Math.atan2(T.Z - P.Z, Math.hypot(T.X - P.X, T.Y - P.Y)) / D2R, roll: 0, f: w / 2 / Math.tan((c.hfov_deg / 2) * D2R), cx: w / 2, cy: h / 2, w, h };
}
const R112 = cam("world/cameras/R112.json", 754, 506), R004 = cam("world/cameras/R004.json", 678, 358);
const bandCentre = (u) => 40.70 - 0.0272 * u;
function ray(p, u, v) { const { d, R: Rt, U } = basis(p); return norm(d.map((x, i) => x + ((u - p.cx) / p.f) * Rt[i] - ((v - p.cy) / p.f) * U[i])); }
function plane(p, u1, v1, u2, v2) { const a = ray(p, u1, v1), b = ray(p, u2, v2); return { n: norm(cross(a, b)), C: [p.X, p.Y, p.Z] }; }
const pb = plane(R112, 480, bandCentre(480), 700, bandCentre(700));
const pm = plane(R004, 145, 25.6, 329, 51.4);
const d0 = norm(cross(pb.n, pm.n));
const x0 = solveLinear([pb.n, pm.n, d0], [dot(pb.n, pb.C), dot(pm.n, pm.C), 0]);
const d = d0[0] > 0 ? d0 : mul(d0, -1);   // run towards +X (south-east)
const tOf = (p, u, v) => { const r = ray(p, u, v), C = [p.X, p.Y, p.Z], w0 = sub(x0, C); const a = dot(d, d), b = dot(d, r), c = dot(r, r), dd = dot(d, w0), e = dot(r, w0); return (b * e - c * dd) / (a * c - b * b); };
const P = (t) => add(x0, mul(d, t));
const show = (lbl, t) => { const q = P(t); const a = project(R112, q), b = project(R004, q); console.log(`${lbl.padEnd(28)} t ${t.toFixed(2)} -> (${q.map((x) => x.toFixed(2)).join(", ")}) R112 (${a[0].toFixed(0)}, ${a[1].toFixed(1)}) R004 (${b[0].toFixed(0)}, ${b[1].toFixed(1)})`); };
let brg = Math.atan2(d[1], d[0]) / D2R; if (brg < 0) brg += 180;
console.log(`line: bearing ${brg.toFixed(2)} (mod 180), slope ${(Math.asin(d[2]) / D2R).toFixed(2)} deg, dir ${d.map((x) => x.toFixed(4))}`);
const marks = {
  "R112 u466 (band end, post)": tOf(R112, 466, bandCentre(466)),
  "R112 u753 (right edge)": tOf(R112, 753, bandCentre(753)),
  "R004 A u329 (NW seen end)": tOf(R004, 329, 51.4),
  "R004 A u145 (column gap)": tOf(R004, 145, 25.6),
  "R004 A u100 (column gap)": tOf(R004, 100, 8.5 + 0.144 * 80),
  "R004 A u20 (SE seen end)": tOf(R004, 20, 8.5),
};
for (const [k, t] of Object.entries(marks)) show(k, t);
// closest point of the line to the D145 points (plan)
for (const q of [[583.3, 150.8], [588.4, 142.3]]) { const t = dot(sub([...q, 0], x0), d) / dot(d, d); const r = P(t); console.log(`D145 point (${q}) nearest on line at t ${t.toFixed(2)}: (${r[0].toFixed(2)}, ${r[1].toFixed(2)}, ${r[2].toFixed(2)}); plan offset ${Math.hypot(r[0] - q[0], r[1] - q[1]).toFixed(2)} ft`); }
// R004 frame edge: where does the line leave R004's frame (top edge v 0 or left edge u 0)?
for (let t = marks["R004 A u20 (SE seen end)"]; t < marks["R004 A u20 (SE seen end)"] + 30; t += 0.25) { const b = project(R004, P(t)); if (b[0] < 0 || b[1] < 0) { show("R004 frame exit", t); break; } }
console.log(JSON.stringify({ x0, d, marks }));
