// Scratch (machinery pass 28): the built member (centre line 9.55 ft, 6 in) projected through the committed R112 and
// R004 cameras: image line, end points and thickness (plate px), against the document's builder checks
// (R112: v = 40.7 - 0.027 u from u 466 to the right edge; R004: member A, u 20-100 v 8.5-20 and u 145-329 v 25.6-51.4).
import { readFileSync } from "node:fs";
import { project } from "../../../../../world/cameras/tools/solve_camera.mjs";
const D2R = Math.PI / 180;
function cam(file, w, h) {
  const c = JSON.parse(readFileSync(file, "utf8")); const P = c.position, T = c.target;
  return { X: P.X, Y: P.Y, Z: P.Z, yaw: Math.atan2(T.Y - P.Y, T.X - P.X) / D2R, pitch: Math.atan2(T.Z - P.Z, Math.hypot(T.X - P.X, T.Y - P.Y)) / D2R, roll: 0, f: w / 2 / Math.tan((c.hfov_deg / 2) * D2R), cx: w / 2, cy: h / 2, w, h };
}
const cams = { R112: cam("world/cameras/R112.json", 754, 506), R004: cam("world/cameras/R004.json", 678, 358) };
const SE = [589.96, 141.309], L = 11.588, rot = 125.179 * D2R, zc = 9.3 + 0.25, r = 0.25;
for (const [k, p] of Object.entries(cams)) {
  const rows = [];
  for (let s = 0; s <= L + 1e-9; s += L / 10) {
    const P = [SE[0] + s * Math.cos(rot), SE[1] + s * Math.sin(rot), zc];
    const q = project(p, P);
    rows.push(`s ${s.toFixed(1).padStart(4)} (${P[0].toFixed(2)}, ${P[1].toFixed(2)}) -> u ${q[0].toFixed(0).padStart(4)} v ${q[1].toFixed(1).padStart(6)} depth ${q[2].toFixed(1)} ft thickness ${((2 * r * p.f) / q[2]).toFixed(1)} px${k === "R112" ? ` (plate band centre at this u: ${(40.7 - 0.0272 * q[0]).toFixed(1)})` : ""}`);
  }
  console.log(`== ${k} (${p.w} x ${p.h} plate px)\n` + rows.join("\n"));
}
// the removed duct for comparison: 14 in, centre 9.4 ft, X 585.2, Y 142 -> 156
for (const [k, p] of Object.entries(cams)) {
  const a = project(p, [585.2, 142, 9.4]), b = project(p, [585.2, 156, 9.4]);
  console.log(`removed duct in ${k}: (${a[0].toFixed(0)}, ${a[1].toFixed(1)}) depth ${a[2].toFixed(1)} -> (${b[0].toFixed(0)}, ${b[1].toFixed(1)}) depth ${b[2].toFixed(1)}; thickness ${((14 / 12) * p.f / a[2]).toFixed(0)}-${((14 / 12) * p.f / b[2]).toFixed(0)} px`);
}
const pu = project(cams.R004, [590.169, 141.5, 8.25]);
console.log(`excluded pulley centre in R004: u ${pu[0].toFixed(0)} v ${pu[1].toFixed(0)} radius ${(cams.R004.f / pu[2]).toFixed(0)} px`);
