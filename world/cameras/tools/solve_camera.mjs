// Camera registration by least squares (historian camera pass 2, 2026-12-10).
//
//   node world/cameras/tools/solve_camera.mjs <corr.json> [--variant name] [--json out.json]
//
// Solves a pinhole camera (no lens distortion) for a period plate from explicit correspondences
// between plate pixels and plant-frame positions (feet; X east, Y north, Z up), by
// Levenberg-Marquardt with a numeric Jacobian. Parameters:
//   X, Y, Z      lens position (ft)
//   yaw          degrees from +X toward +Y (0 = looking east, 90 = north)
//   pitch        degrees, positive up
//   roll         degrees about the optical axis, positive = image content turns clockwise on screen (v down), i.e. the camera turns counter-clockwise seen from behind (checked numerically: roll +10 moves a point right of centre 34.7 px down at f 1000, u 200)
//   f            focal length in plate pixels of the crop
//   cx, cy       principal point in crop pixels (default the crop centre; free = "is it a crop?")
// A variant (corr.variants[name]) lists which parameters are free and fixes the others.
//
// Observation types (each has id, sigma in px or deg, src = attribution, optional check: true
// which reports the residual without letting it influence the solution):
//   point     world [X,Y,Z] -> px [u,v]; two residuals (du, dv) in px
//   line      world [[X,Y,Z],[X,Y,Z]] an infinite 3D line; px [[u,v],...] points measured on its
//             image; one residual per point: perpendicular distance to the projected line (px)
//   vp        dir [dx,dy,dz] a world direction; segments [[u1,v1,u2,v2],...] image segments of
//             lines with that direction; one residual per segment: distance of the segment's
//             end point from the line through its midpoint and the projected vanishing point (px)
//   hcircle   horizontal circle (flywheel rim): centre [X or the name of an extra free parameter,
//             Y, Z], radius r (ft), px rim points; residual = distance to the projected circle
//   predict   world [[X,Y,Z],...]: no residual; the projection is reported (where a modelled
//             feature without a plate counterpart lands)
//   height    a vertical extent of known world height at an unknown place on the floor:
//             foot px [u,v], top px [u,v], world height h (ft), weak prior; residual = image
//             height predicted from the foot's floor position minus measured (px)
// Output: parameters with 1-sigma from the covariance (J^T W J)^-1 scaled by the a-posteriori
// variance factor, correlations above 0.9, the eigenvector of the weakest direction, residual
// per observation, rms of fitted and of check observations.
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const D2R = Math.PI / 180;
export const PARAMS = ["X", "Y", "Z", "yaw", "pitch", "roll", "f", "cx", "cy"];

export function basis(p) {
  const y = p.yaw * D2R, t = p.pitch * D2R, r = p.roll * D2R;
  const d = [Math.cos(t) * Math.cos(y), Math.cos(t) * Math.sin(y), Math.sin(t)];
  const rt = [Math.sin(y), -Math.cos(y), 0];
  const up = [-Math.sin(t) * Math.cos(y), -Math.sin(t) * Math.sin(y), Math.cos(t)];
  // roll: positive tilts the right vector toward up (camera counter-clockwise seen from behind) -> image content turns clockwise
  const R = rt.map((v, i) => v * Math.cos(r) + up[i] * Math.sin(r));
  const U = up.map((v, i) => v * Math.cos(r) - rt[i] * Math.sin(r));
  return { d, R, U };
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/** Project a world point; returns [u, v, depth]. */
export function project(p, P) {
  const { d, R, U } = basis(p);
  const v = sub(P, [p.X, p.Y, p.Z]);
  const z = dot(v, d);
  return [p.cx + (p.f * dot(v, R)) / z, p.cy - (p.f * dot(v, U)) / z, z];
}
/** Vanishing point of a world direction in homogeneous image coordinates [x, y, w]. */
function vanish(p, dir) {
  const { d, R, U } = basis(p);
  const z = dot(dir, d);
  return [p.cx * z + p.f * dot(dir, R), p.cy * z - p.f * dot(dir, U), z];
}
/** Signed distance of image point q from the line through a and homogeneous point h. */
function distToLineH(a, h, q) {
  // line through a=(u,v,1) and h: l = a x h
  const A = [a[0], a[1], 1];
  const l = [A[1] * h[2] - A[2] * h[1], A[2] * h[0] - A[0] * h[2], A[0] * h[1] - A[1] * h[0]];
  const n = Math.hypot(l[0], l[1]);
  return (l[0] * q[0] + l[1] * q[1] + l[2]) / n;
}

/** Residuals of one observation (array, px). */
export function residuals(p, o) {
  if (o.type === "point") {
    const [u, v] = project(p, o.world);
    return [u - o.px[0], v - o.px[1]];
  }
  if (o.type === "line") {
    const [P1, P2] = o.world;
    // two points on the 3D line in front of the camera, far apart along it
    const dir = sub(P2, P1);
    const n = Math.hypot(...dir);
    const e = dir.map((x) => x / n);
    // closest point of the line to the camera, then +-20 ft along the visible direction
    const C = [p.X, p.Y, p.Z];
    const s0 = dot(sub(C, P1), e);
    const Q = P1.map((x, i) => x + e[i] * s0);
    const { d } = basis(p);
    const sgn = dot(e, d) >= 0 ? 1 : -1;
    const A = project(p, Q.map((x, i) => x + e[i] * sgn * 5));
    const B = project(p, Q.map((x, i) => x + e[i] * sgn * 60));
    const du = B[0] - A[0], dv = B[1] - A[1], L = Math.hypot(du, dv);
    return o.px.map(([u, v]) => ((u - A[0]) * dv - (v - A[1]) * du) / L);
  }
  if (o.type === "vp") {
    const h = vanish(p, o.dir);
    return o.segments.map(([u1, v1, u2, v2]) => {
      const m = [(u1 + u2) / 2, (v1 + v2) / 2];
      return distToLineH(m, h, [u2, v2]);
    });
  }
  if (o.type === "height") {
    // floor point under the foot pixel: intersect the pixel ray with Z = 0
    const { d, R, U } = basis(p);
    const [u, v] = o.foot;
    const ray = d.map((x, i) => x + ((u - p.cx) / p.f) * R[i] - ((v - p.cy) / p.f) * U[i]);
    const s = -p.Z / ray[2];
    if (!(s > 0)) return [1e3];
    const F = [p.X + ray[0] * s, p.Y + ray[1] * s, 0];
    const T = project(p, [F[0], F[1], o.h]);
    return [T[1] - o.top[1]];
  }
  if (o.type === "hcircle") {
    // horizontal circle: centre [X|paramName, Y, Z], radius r (ft); residual per rim point =
    // distance to the projected circle (dense polyline)
    const cx = typeof o.centre[0] === "string" ? p[o.centre[0]] : o.centre[0];
    const C = [cx, o.centre[1], o.centre[2]];
    const poly = [];
    for (let k = 0; k < 720; k++) {
      const a = (k * Math.PI) / 360;
      const r = typeof o.r === "string" ? p[o.r] : o.r;
      const q = project(p, [C[0] + r * Math.cos(a), C[1] + r * Math.sin(a), C[2]]);
      if (q[2] > 0.1) poly.push(q);
    }
    return o.px.map(([u, v]) => Math.min(...poly.map((q) => Math.hypot(q[0] - u, q[1] - v))));
  }
  if (o.type === "predict") return [];
  throw new Error(`unknown observation type ${o.type}`);
}
const sigmaOf = (o) => o.sigma ?? 1;

function stack(p, obs) {
  const r = [];
  for (const o of obs) for (const x of residuals(p, o)) r.push(x / sigmaOf(o));
  return r;
}

function solveLinear(A, b) {
  const n = b.length, M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let piv = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
    [M[c], M[piv]] = [M[piv], M[c]];
    if (Math.abs(M[c][c]) < 1e-300) return null;
    for (let r = 0; r < n; r++) if (r !== c) { const k = M[r][c] / M[c][c]; for (let k2 = c; k2 <= n; k2++) M[r][k2] -= k * M[c][k2]; }
  }
  return M.map((row, i) => row[n] / row[i]);
}
function invert(A) {
  const n = A.length;
  return A.map((_, j) => solveLinear(A, A.map((__, i) => (i === j ? 1 : 0)))).reduce((acc, col, j) => { col.forEach((x, i) => { acc[i] = acc[i] || []; acc[i][j] = x; }); return acc; }, []);
}
function jacobiEigen(S) {
  const n = S.length, A = S.map((r) => [...r]), V = A.map((_, i) => A.map((__, j) => (i === j ? 1 : 0)));
  for (let sweep = 0; sweep < 100; sweep++) {
    let off = 0;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) off += A[i][j] ** 2;
    if (off < 1e-20) break;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
      if (Math.abs(A[p][q]) < 1e-30) continue;
      const th = (A[q][q] - A[p][p]) / (2 * A[p][q]);
      const t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1));
      const c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < n; k++) { const akp = A[k][p], akq = A[k][q]; A[k][p] = c * akp - s * akq; A[k][q] = s * akp + c * akq; }
      for (let k = 0; k < n; k++) { const apk = A[p][k], aqk = A[q][k]; A[p][k] = c * apk - s * aqk; A[q][k] = s * apk + c * aqk; }
      for (let k = 0; k < n; k++) { const vkp = V[k][p], vkq = V[k][q]; V[k][p] = c * vkp - s * vkq; V[k][q] = s * vkp + c * vkq; }
    }
  }
  return { values: A.map((r, i) => r[i]), vectors: V };
}

const STEP = { X: 1e-3, Y: 1e-3, Z: 1e-3, yaw: 1e-4, pitch: 1e-4, roll: 1e-4, f: 1e-2, cx: 1e-2, cy: 1e-2 };

export function solve(init, free, obs) {
  let p = { ...init };
  const fit = obs.filter((o) => !o.check);
  let r = stack(p, fit), cost = r.reduce((s, x) => s + x * x, 0), lambda = 1e-3;
  const jac = (q) => {
    const cols = free.map((k) => {
      const a = { ...q, [k]: q[k] + (STEP[k] ?? 1e-3) }, b = { ...q, [k]: q[k] - (STEP[k] ?? 1e-3) };
      const ra = stack(a, fit), rb = stack(b, fit);
      return ra.map((x, i) => (x - rb[i]) / (2 * (STEP[k] ?? 1e-3)));
    });
    return cols;
  };
  for (let it = 0; it < 500; it++) {
    const J = jac(p);
    const n = free.length;
    const JTJ = free.map((_, i) => free.map((__, j) => J[i].reduce((s, x, k) => s + x * J[j][k], 0)));
    const JTr = free.map((_, i) => J[i].reduce((s, x, k) => s + x * r[k], 0));
    let improved = false;
    for (let tries = 0; tries < 20; tries++) {
      const A = JTJ.map((row, i) => row.map((x, j) => (i === j ? x * (1 + lambda) + 1e-12 : x)));
      const delta = solveLinear(A, JTr.map((x) => -x));
      if (!delta) { lambda *= 10; continue; }
      const q = { ...p };
      free.forEach((k, i) => (q[k] += delta[i]));
      const rq = stack(q, fit), cq = rq.reduce((s, x) => s + x * x, 0);
      if (Number.isFinite(cq) && cq < cost) {
        const rel = (cost - cq) / Math.max(cost, 1e-12);
        p = q; r = rq; cost = cq; lambda = Math.max(lambda / 10, 1e-12); improved = true;
        if (rel < 1e-12) it = 1e9;
        break;
      }
      lambda *= 10;
    }
    if (!improved) break;
  }
  // covariance
  const J = jac(p);
  const m = r.length, n = free.length;
  const JTJ = free.map((_, i) => free.map((__, j) => J[i].reduce((s, x, k) => s + x * J[j][k], 0)));
  const dof = m - n;
  const s2 = dof > 0 ? cost / dof : NaN;
  // weakest direction: eigenvector of JTJ with the smallest eigenvalue, in parameter units
  const eig = jacobiEigen(JTJ);
  // pseudo-inverse: directions with eigenvalue below 1e-10 of the largest are undetermined
  // (their parameters get sigma Infinity)
  const lmax = Math.max(...eig.values);
  const cov = free.map((_, i) => free.map((__, j) => eig.values.reduce((s, l, k) => s + (l > 1e-10 * lmax ? (eig.vectors[i][k] * eig.vectors[j][k]) / l : 0), 0)));
  eig.values.forEach((l, k) => {
    if (l <= 1e-10 * lmax) free.forEach((_, i) => { if (Math.abs(eig.vectors[i][k]) > 0.05) cov[i][i] = Infinity; });
  });
  const order = eig.values.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]);
  const weakest = order.slice(0, 2).map(([val, i]) => ({ eigenvalue: val, vector: Object.fromEntries(free.map((k, j) => [k, +eig.vectors[j][i].toFixed(3)])) }));
  return { p, cost, m, n, dof, s2, cov, weakest, condition: order[order.length - 1][0] / Math.max(order[0][0], 1e-300) };
}

export function report(corr, variantName) {
  const W = corr.plate.crop[2], H = corr.plate.crop[3];
  const variant = corr.variants[variantName];
  const init = { roll: 0, cx: W / 2, cy: H / 2, ...corr.init };
  init.f = init.f ?? W / 2 / Math.tan((init.hfovDeg ?? 55) * D2R / 2);
  delete init.hfovDeg;
  Object.assign(init, variant.fixed ?? {});
  if (variant.fixed?.cx === "centre") init.cx = W / 2;
  if (variant.fixed?.cy === "centre") init.cy = H / 2;
  const obs = corr.observations.filter((o) => !(variant.exclude ?? []).includes(o.id)).map((o) => ((variant.checkOnly ?? []).includes(o.id) ? { ...o, check: true } : (variant.fit ?? []).includes(o.id) ? { ...o, check: false } : o));
  const sol = solve(init, variant.free, obs);
  const p = sol.p;
  const sd = Object.fromEntries(variant.free.map((k, i) => [k, Math.sqrt(Math.max(sol.cov?.[i]?.[i] ?? NaN, 0) * (Number.isFinite(sol.s2) ? Math.max(sol.s2, 1) : 1))]));
  const corrs = [];
  variant.free.forEach((a, i) => variant.free.forEach((b, j) => { if (j > i && sol.cov) { const c = sol.cov[i][j] / Math.sqrt(sol.cov[i][i] * sol.cov[j][j]); if (Math.abs(c) > 0.9) corrs.push(`${a}~${b} ${c.toFixed(3)}`); } }));
  const per = obs.map((o) => {
    const r = { id: o.id, type: o.type, check: !!o.check || o.type === "predict", sigma: sigmaOf(o), residualsPx: residuals(p, o).map((x) => +x.toFixed(2)) };
    if (o.type === "predict") r.projectedPx = o.world.map((P) => project(p, P).slice(0, 2).map((x) => +x.toFixed(1)));
    return r;
  });
  const rmsOf = (list) => { const all = list.flatMap((x) => x.residualsPx); return all.length ? +Math.sqrt(all.reduce((s, x) => s + x * x, 0) / all.length).toFixed(2) : null; };
  const hfovDeg = 2 * Math.atan(W / 2 / p.f) / D2R;
  const { d } = basis(p);
  const target = [p.X + 40 * d[0], p.Y + 40 * d[1], p.Z + 40 * d[2]];
  return {
    camera: corr.camera, variant: variantName, free: variant.free,
    params: Object.fromEntries([...PARAMS, ...Object.keys(p).filter((k) => !PARAMS.includes(k))].map((k) => [k, +p[k].toFixed(k === "f" || k === "cx" || k === "cy" ? 1 : 3)])),
    sigma1: Object.fromEntries(Object.entries(sd).map(([k, v]) => [k, +v.toFixed(3)])),
    hfovDeg: +hfovDeg.toFixed(2),
    principalPointOffsetPx: [+(p.cx - W / 2).toFixed(1), +(p.cy - H / 2).toFixed(1)],
    target: target.map((x) => +x.toFixed(3)),
    nResiduals: sol.m, nFree: sol.n, dof: sol.dof, varianceFactor: +sol.s2.toFixed(3), condition: +sol.condition.toExponential(2),
    highCorrelations: corrs, weakestDirections: sol.weakest,
    rmsFitPx: rmsOf(per.filter((x) => !x.check)), rmsCheckPx: rmsOf(per.filter((x) => x.check)),
    perObservation: per,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = process.argv.slice(2);
  const corr = JSON.parse(readFileSync(a[0], "utf8"));
  const vi = a.indexOf("--variant");
  const names = vi >= 0 ? [a[vi + 1]] : Object.keys(corr.variants);
  const out = names.map((n) => report(corr, n));
  for (const r of out) {
    console.log(`\n== ${r.camera} variant ${r.variant} (free: ${r.free.join(",")})`);
    console.log(" params", JSON.stringify(r.params), "hfov", r.hfovDeg, "pp offset", JSON.stringify(r.principalPointOffsetPx));
    console.log(" 1-sigma", JSON.stringify(r.sigma1));
    console.log(` rms fit ${r.rmsFitPx} px, rms check ${r.rmsCheckPx} px, n ${r.nResiduals}, dof ${r.dof}, variance factor ${r.varianceFactor}, condition ${r.condition}`);
    if (r.highCorrelations.length) console.log(" |corr|>0.9:", r.highCorrelations.join("; "));
    console.log(" weakest:", JSON.stringify(r.weakestDirections[0].vector));
    for (const o of r.perObservation) console.log(`   ${o.check ? "check" : "fit  "} ${o.id.padEnd(28)} ${o.type.padEnd(6)} ${o.projectedPx ? "at " + JSON.stringify(o.projectedPx) : JSON.stringify(o.residualsPx)}`);
  }
  const ji = a.indexOf("--json");
  if (ji >= 0) writeFileSync(a[ji + 1], JSON.stringify(out, null, 1) + "\n");
}
