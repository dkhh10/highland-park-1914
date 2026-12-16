// Scratch (machinery pass 30): projections through the committed cameras (plate crop px, the same camera model as
// renders/dev/mach/pass29/scripts/proj.mjs) of the member's north-west end and of the candidate ends/supports.
//   node build/pass30/proj.mjs   (run from the worktree root)
import { readFileSync } from "node:fs";
import { project } from "../../world/cameras/tools/solve_camera.mjs";
const D2R = Math.PI / 180;
function cam(id) {
  const c = JSON.parse(readFileSync(`world/cameras/${id}.json`, "utf8")); const P = c.position, T = c.target;
  const [, , w, h] = c.photoCrop;
  return { id, X: P.X, Y: P.Y, Z: P.Z, yaw: Math.atan2(T.Y - P.Y, T.X - P.X) / D2R, pitch: Math.atan2(T.Z - P.Z, Math.hypot(T.X - P.X, T.Y - P.Y)) / D2R, roll: 0, f: w / 2 / Math.tan((c.hfov_deg / 2) * D2R), cx: w / 2, cy: h / 2, w, h };
}
const ids = ["R004", "R111", "R112"];
const C = Object.fromEntries(ids.map((k) => [k, cam(k)]));
const SE = [589.96, 141.309], L = 11.588, rot = 125.179 * D2R, r = 0.25, zc = 9.3 + r, top = 9.3 + 2 * r;
const along = (s) => [SE[0] + s * Math.cos(rot), SE[1] + s * Math.sin(rot)];
const NW = along(L);
const VALLEY_X = 483 + 5 * (258 / 13); // valley line n = 5 (SE block X 483-741, 13 teeth)
const sV = (VALLEY_X - SE[0]) / Math.cos(rot);
const V = along(sV);
const sF = (149.556 - SE[1]) / Math.sin(rot);
const F = along(sF);
console.log(`NW end (${NW.map((x) => x.toFixed(3))}); member meets frame line Y 149.556 at s ${sF.toFixed(2)} (${F.map((x) => x.toFixed(3))}); valley line X ${VALLEY_X.toFixed(3)} at s ${sV.toFixed(2)} (${V.map((x) => x.toFixed(3))}), ${(sV - L).toFixed(2)} ft past the NW end`);
const pts = {
  "NW end axis z9.55": [NW[0], NW[1], zc],
  "NW end top z9.8": [NW[0], NW[1], top],
  "NW end z6 (old drop foot)": [NW[0], NW[1], 6.0],
  "A: valley-line point axis": [V[0], V[1], zc],
  "A: strap top at valley beam 11.5": [V[0], V[1], 11.5],
  "A: new end 0.23 past strap": [...along(sV + 0.23), zc],
  "C: bracket on valley beam east face z11.5": [VALLEY_X + 0.25, NW[1], 11.5],
  "C: bracket corner over NW end z11.5": [NW[0], NW[1], 11.5],
  "C: hanger foot on member z9.8 (0.25 in from end)": [...along(L - 0.25), top],
  "B: strap foot on member top (0.1 from end)": [...along(L - 0.1), top],
  "B: strap head on chord Y 149.556+0.125 z12.725": [along(L - 0.1)[0], 149.681, 12.725],
  "B: strap at shaft height 10.25": [along(L - 0.1)[0], along(L - 0.1)[1] - (along(L - 0.1)[1] - 149.681) * (10.25 - top) / (12.725 - top), 10.25],
  "valley beam at Y 148": [VALLEY_X, 148, 11.5],
  "valley beam at Y 156": [VALLEY_X, 156, 11.5],
  "shaft west coupling (582.23,149.556,10.25)": [VALLEY_X, 149.556, 10.25],
};
for (const k of ids) {
  const c = C[k];
  console.log(`\n${k} crop ${c.w}x${c.h}`);
  for (const [n, P] of Object.entries(pts)) {
    const q = project(c, P);
    const inF = q[2] > 0 && q[0] >= 0 && q[0] <= c.w && q[1] >= 0 && q[1] <= c.h;
    console.log(`  ${inF ? "IN " : "out"} ${n.padEnd(48)} u ${q[0].toFixed(1).padStart(7)} v ${q[1].toFixed(1).padStart(7)} depth ${q[2].toFixed(1)} ft; 6 in = ${((0.5 * c.f) / q[2]).toFixed(1)} px`);
  }
}
