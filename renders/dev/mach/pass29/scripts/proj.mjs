// Scratch (machinery pass 29): projections of the member's ends, a riser at its north-west end and candidate
// south-east end pieces through the committed cameras (plate crop px; same camera model as pass 28's member_proj.mjs).
import { readFileSync } from "node:fs";
import { project } from "../../world/cameras/tools/solve_camera.mjs";
const D2R = Math.PI / 180;
function cam(id) {
  const c = JSON.parse(readFileSync(`world/cameras/${id}.json`, "utf8")); const P = c.position, T = c.target;
  const [, , w, h] = c.photoCrop;
  return { id, X: P.X, Y: P.Y, Z: P.Z, yaw: Math.atan2(T.Y - P.Y, T.X - P.X) / D2R, pitch: Math.atan2(T.Z - P.Z, Math.hypot(T.X - P.X, T.Y - P.Y)) / D2R, roll: 0, f: w / 2 / Math.tan((c.hfov_deg / 2) * D2R), cx: w / 2, cy: h / 2, w, h };
}
const ids = ["R001", "R002", "R003", "R004", "R108", "R110", "R111", "R112"];
const C = Object.fromEntries(ids.map((k) => [k, cam(k)]));
const SE = [589.96, 141.309], L = 11.588, rot = 125.179 * D2R, r = 0.25, zc = 9.3 + r;
const NW = [SE[0] + L * Math.cos(rot), SE[1] + L * Math.sin(rot)];
console.log(`NW end ${NW.map((x) => x.toFixed(3))}, SE end ${SE}`);
const p = C.R112;
const fmt = (q) => `u ${q[0].toFixed(1)} v ${q[1].toFixed(1)} depth ${q[2].toFixed(2)}`;
// 1. R112: the post
const d = project(p, [NW[0], NW[1], 6])[2];
console.log(`R112 post at NW end: depth ${d.toFixed(2)} ft; 1 in = ${(p.f / 12 / d).toFixed(2)} px`);
for (const px of [17, 18, 19, 16, 22]) console.log(`  ${px} px -> ${((px * d) / p.f * 12).toFixed(2)} in`);
for (const z of [0, 3, 5, 6, 6.5, 7, 8, 9.05, 9.3, 9.55, 9.8, 10]) console.log(`  z ${z} -> ${fmt(project(p, [NW[0], NW[1], z]))}`);
// height at which the plate's lit field ends (v 121) and the band's lower edge / block
const zAtV = (v) => { let lo = 0, hi = 12; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; project(p, [NW[0], NW[1], m])[1] > v ? (lo = m) : (hi = m); } return (lo + hi) / 2; };
for (const v of [121, 118, 124, 48, 35, 30, 22]) console.log(`  plate v ${v} -> z ${zAtV(v).toFixed(2)} ft on the post's axis`);
// band thickness at the NW end, member 6 in
console.log(`  member 6 in at NW end: ${((0.5 * p.f) / d).toFixed(1)} px; plate band FWHM 14-19, to soft top 22`);
// R112: diameter from the plate band alone (range of the band along the member's line)
for (const s of [0, 2, 4, 6]) {
  const P = [NW[0] - s * Math.cos(rot), NW[1] - s * Math.sin(rot), zc]; const q = project(p, P);
  console.log(`  R112 band at s ${s} from NW: ${fmt(q)}; 14 px = ${((14 * q[2]) / p.f * 12).toFixed(1)} in, 16 = ${((16 * q[2]) / p.f * 12).toFixed(1)}, 19 = ${((19 * q[2]) / p.f * 12).toFixed(1)}, 22 = ${((22 * q[2]) / p.f * 12).toFixed(1)} in; 6 in = ${((0.5 * p.f) / q[2]).toFixed(1)} px`);
}
// 2. R004: the member's width and what member A's 5-9 px give
const q4 = C.R004;
for (let s = 0; s <= L + 1e-9; s += L / 6) {
  const P = [SE[0] + s * Math.cos(rot), SE[1] + s * Math.sin(rot), zc]; const q = project(q4, P);
  console.log(`  R004 s ${s.toFixed(1)}: ${fmt(q)}; 6 in = ${((0.5 * q4.f) / q[2]).toFixed(1)} px; 5 px = ${((5 * q[2]) / q4.f * 12).toFixed(1)} in, 9 px = ${((9 * q[2]) / q4.f * 12).toFixed(1)} in`);
}
// 3. every scored camera: the NW end (post top and z 6 / floor) and the SE end, and a riser at the SE end
const ext = (s) => [SE[0] - s * Math.cos(rot), SE[1] - s * Math.sin(rot)]; // beyond the SE end (s > 0 runs south-east)
for (const k of ids) {
  const c = C[k];
  const show = (P) => { const q = project(c, P); const inF = q[2] > 0 && q[0] >= 0 && q[0] <= c.w && q[1] >= 0 && q[1] <= c.h; return `${inF ? "IN " : "out"} (${q[0].toFixed(0)}, ${q[1].toFixed(0)}, d ${q[2].toFixed(1)})`; };
  const e = ext(0.75);
  console.log(`${k} ${c.w}x${c.h}: NW top ${show([NW[0], NW[1], 9.55])} NW z6 ${show([NW[0], NW[1], 6])} NW floor ${show([NW[0], NW[1], 0])} | SE ${show([SE[0], SE[1], 9.55])} riser@0.75 z9.55 ${show([e[0], e[1], 9.55])} z11.5 ${show([e[0], e[1], 11.5])} z13 ${show([e[0], e[1], 13])} z16 ${show([e[0], e[1], 16])}`);
}
console.log("SE extension points", [0.5, 0.75, 1.0].map((s) => ext(s).map((x) => x.toFixed(3)).join(",")).join(" | "));
