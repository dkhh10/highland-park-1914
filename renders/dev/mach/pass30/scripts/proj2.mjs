// Scratch (machinery pass 30): where candidate uprights over the member's NW end fall in R112's and R004's plates.
//   node build/pass30/proj2.mjs   (from the worktree root)
import { readFileSync } from "node:fs";
import { project } from "../../world/cameras/tools/solve_camera.mjs";
const D2R = Math.PI / 180;
function cam(id) {
  const c = JSON.parse(readFileSync(`world/cameras/${id}.json`, "utf8")); const P = c.position, T = c.target; const [, , w, h] = c.photoCrop;
  return { X: P.X, Y: P.Y, Z: P.Z, yaw: Math.atan2(T.Y - P.Y, T.X - P.X) / D2R, pitch: Math.atan2(T.Z - P.Z, Math.hypot(T.X - P.X, T.Y - P.Y)) / D2R, roll: 0, f: w / 2 / Math.tan((c.hfov_deg / 2) * D2R), cx: w / 2, cy: h / 2, w, h };
}
const SE = [589.96, 141.309], L = 11.588, rot = 125.179 * D2R, top = 9.8;
const along = (s) => [SE[0] + s * Math.cos(rot), SE[1] + s * Math.sin(rot)];
const seg = (name, a, b) => {
  for (const k of ["R112", "R004"]) {
    const c = cam(k); const out = [];
    for (let t = 0; t <= 1.0001; t += 0.25) { const P = a.map((x, i) => x + (b[i] - x) * t); const q = project(c, P); out.push(`(${q[0].toFixed(0)},${q[1].toFixed(0)})`); }
    console.log(`${k} ${name}: ${out.join(" ")}; 6 in = ${((0.5 * c.f) / project(c, a)[2]).toFixed(1)} px`);
  }
};
const e = along(L - 0.1);
seg("B strap end->chord Y149.681 z12.725", [e[0], e[1], top], [e[0], 149.681, 12.725]);
const n = along(L);
seg("vertical riser at NW end z9.8->13", [n[0], n[1], top], [n[0], n[1], 13]);
const f = along(10.09);
seg("vertical hanger at frame line Y149.556 z9.8->12.725", [f[0], f[1], top], [f[0], f[1], 12.725]);
const h = along(L - 0.45);
seg("vertical at s L-0.45 z9.8->13", [h[0], h[1], top], [h[0], h[1], 13]);
seg("hung shaft Y149.556 z10.25 X582.23->586", [582.23, 149.556, 10.25], [586, 149.556, 10.25]);
seg("chord Y149.556 z12.8 X582.83->586", [582.83, 149.556, 12.8], [586, 149.556, 12.8]);
for (const d of [0.2, 0.3, 0.4]) {
  const g = along(L - d);
  console.log(`B' foot at s L-${d}: (${g.map((x) => x.toFixed(3)).join(", ")}, ${top}) -> head (${g[0].toFixed(3)}, 149.681, 12.725); Y at z 10.25: ${(g[1] - ((g[1] - 149.681) * (10.25 - top)) / (12.725 - top)).toFixed(3)}`);
  seg(`B' strap foot s L-${d} -> chord north edge`, [g[0], g[1], top], [g[0], 149.681, 12.725]);
}
