// Scratch (machinery pass 29): 3D distance from every matched camera and tour waypoint to the new pieces
// (drop: vertical segment at the member's NW end, 6.0-9.86 ft, radius 0.342 + flange 0.521; cap at the SE end).
import { readFileSync, readdirSync } from "node:fs";
const D2R = Math.PI / 180;
const SE = [589.96, 141.309], L = 11.588, rot = 125.179 * D2R;
const NW = [SE[0] + L * Math.cos(rot), SE[1] + L * Math.sin(rot)];
const cams = [];
for (const f of readdirSync("world/cameras").filter((f) => /^R\d+\.json$/.test(f))) { const c = JSON.parse(readFileSync(`world/cameras/${f}`, "utf8")); cams.push([f.replace(".json", ""), c.position]); }
for (const w of JSON.parse(readFileSync("world/cameras/tour.json", "utf8")).waypoints) cams.push([w.id, w.position]);
const rows = cams.map(([id, P]) => {
  const dz = Math.max(0, 6.0 - P.Z, P.Z - 9.86);
  const dDrop = Math.hypot(Math.hypot(P.X - NW[0], P.Y - NW[1]) - 0.521, dz);
  const dCap = Math.hypot(P.X - SE[0], P.Y - SE[1], P.Z - 9.55) - 0.29;
  return [id, dDrop, dCap];
}).sort((a, b) => a[1] - b[1]);
for (const [id, a, b] of rows) console.log(`${id.padEnd(5)} drop ${a.toFixed(2)} ft  cap ${b.toFixed(2)} ft`);
