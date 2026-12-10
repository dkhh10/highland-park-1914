// Prints the `npm run render -- --pose x,y,z,yawRad,pitchRad,hfovDeg` argument (world metres,
// rig yaw convention of world/src/cameras.ts toMatched) for a solved plant-frame camera, and the
// camera-file fields (position, target 40 ft along the optical axis, hfov_deg, focal 35 mm eq.).
//   node world/cameras/tools/pose_arg.mjs <solution.json> [variant]
import { readFileSync } from "node:fs";

const [file, variant = "operative"] = process.argv.slice(2);
const sols = JSON.parse(readFileSync(file, "utf8"));
const s = sols.find((x) => x.variant === variant);
if (!s) throw new Error(`variant ${variant} not in ${file}`);
const p = s.params;
const D = Math.PI / 180, FT = 0.3048;
const d = [Math.cos(p.pitch * D) * Math.cos(p.yaw * D), Math.cos(p.pitch * D) * Math.sin(p.yaw * D), Math.sin(p.pitch * D)];
const yawRig = Math.atan2(-d[0], d[1]);
const pitch = p.pitch * D;
const pos = [p.X * FT, p.Z * FT, -p.Y * FT];
const target = { X: +(p.X + 40 * d[0]).toFixed(3), Y: +(p.Y + 40 * d[1]).toFixed(3), Z: +(p.Z + 40 * d[2]).toFixed(3) };
const focal35 = 36 / (2 * Math.tan((s.hfovDeg * D) / 2));
console.log(`--pose ${pos.map((x) => x.toFixed(5)).join(",")},${yawRig.toFixed(6)},${pitch.toFixed(6)},${s.hfovDeg}`);
console.log(JSON.stringify({ position: { X: p.X, Y: p.Y, Z: p.Z }, target, hfov_deg: s.hfovDeg, focalLength_mm_35eq: +focal35.toFixed(1) }));
