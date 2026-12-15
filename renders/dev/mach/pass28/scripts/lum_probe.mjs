// Scratch (pass 28 review): render luminance (8-bit, Rec.709 Y, 3x3 render px mean) at projected world points in
// R004 and R112, branch and main, plus the coarse probe grid's ambient cube at the same points (unit: E/pi relative
// to the overcast zenith radiance; trilinear, as lighting/probes.ts sampleAmbientCube).
import { readFileSync } from "node:fs";
import sharp from "sharp";
import { project } from "../../../../../world/cameras/tools/solve_camera.mjs";
const D2R = Math.PI / 180;
function cam(file, w, h) {
  const c = JSON.parse(readFileSync(file, "utf8")); const P = c.position, T = c.target;
  return { X: P.X, Y: P.Y, Z: P.Z, yaw: Math.atan2(T.Y - P.Y, T.X - P.X) / D2R, pitch: Math.atan2(T.Z - P.Z, Math.hypot(T.X - P.X, T.Y - P.Y)) / D2R, roll: 0, f: w / 2 / Math.tan((c.hfov_deg / 2) * D2R), cx: w / 2, cy: h / 2, w, h };
}
const G = JSON.parse(readFileSync("assets/light/shop_se.probes.json", "utf8"));
function cube(X, Y, Z) {
  const [nx, ny, nz] = G.dims, fx = Math.min(Math.max((X - G.origin_ft.X) / G.step_ft, 0), nx - 1), fy = Math.min(Math.max((Y - G.origin_ft.Y) / G.step_ft, 0), ny - 1);
  let k = 0; while (k < nz - 2 && Z > G.Z_ft[k + 1]) k++;
  const fz = Math.min(Math.max((Z - G.Z_ft[k]) / (G.Z_ft[k + 1] - G.Z_ft[k]), 0), 1) + k;
  const out = new Array(18).fill(0);
  const x0 = Math.min(Math.floor(fx), nx - 2), y0 = Math.min(Math.floor(fy), ny - 2), z0 = Math.min(Math.floor(fz), nz - 2);
  for (let dz = 0; dz < 2; dz++) for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
    const w = (dx ? fx - x0 : 1 - (fx - x0)) * (dy ? fy - y0 : 1 - (fy - y0)) * (dz ? fz - z0 : 1 - (fz - z0));
    const i = ((z0 + dz) * ny * nx + (y0 + dy) * nx + (x0 + dx)) * 18;
    for (let j = 0; j < 18; j++) out[j] += w * G.data[i + j];
  }
  const Y3 = (j) => 0.2126 * out[j * 3] + 0.7152 * out[j * 3 + 1] + 0.0722 * out[j * 3 + 2];
  return ["+x", "-x", "+y", "-y", "+z", "-z"].map((n, j) => `${n} ${Y3(j).toFixed(3)}`).join(" ");
}
async function img(f) { const { data, info } = await sharp(f).removeAlpha().raw().toBuffer({ resolveWithObject: true }); return { data, info }; }
function lum(im, u, v, pw) {
  const s = im.info.width / pw; let t = 0, n = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const x = Math.round(u * s + dx), y = Math.round(v * s + dy);
    if (x < 0 || y < 0 || x >= im.info.width || y >= im.info.height) continue;
    const i = (y * im.info.width + x) * 3; t += 0.2126 * im.data[i] + 0.7152 * im.data[i + 1] + 0.0722 * im.data[i + 2]; n++;
  }
  return n ? (t / n).toFixed(0) : "-";
}
const SE = [589.96, 141.309], L = 11.588, rot = 125.179 * D2R;
const pts = {
  member: [2, 4, 6, 8].map((s) => [SE[0] + s * Math.cos(rot), SE[1] + s * Math.sin(rot), 9.55]),
  girder_bottom_141_5: [584, 587, 590, 593].map((x) => [x, 141.5, 9.95]),
  line_shaft_141_5: [584, 587, 593, 596].map((x) => [x, 141.5, 8.25]),
  removed_duct_main_only: [143, 145, 148, 151].map((y) => [585.2, y, 9.4]),
};
for (const [plate, pw, ph, side] of [["R004", 678, 358, "B"], ["R112", 754, 506, "B"]]) {
  const c = cam(`world/cameras/${plate}.json`, pw, ph);
  const br = await img(`build/pass28/branch/${plate}_${side}_t1800_photo1914.png`), mn = await img(`build/pass28/main/${plate}_${side}_t1800_photo1914.png`);
  console.log(`== ${plate} (render ${br.info.width}x${br.info.height}; exposure in the sidecars)`);
  for (const [k, list] of Object.entries(pts)) for (const P of list) {
    const q = project(c, P);
    if (q[2] <= 0 || q[0] < 0 || q[0] > pw || q[1] < 0 || q[1] > ph) { console.log(`${k.padEnd(24)} (${P.map((v) => v.toFixed(1)).join(", ")}) off frame`); continue; }
    console.log(`${k.padEnd(24)} (${P.map((v) => v.toFixed(1)).join(", ")}) u ${q[0].toFixed(0).padStart(4)} v ${q[1].toFixed(0).padStart(4)}  main ${lum(mn, q[0], q[1], pw).padStart(3)} branch ${lum(br, q[0], q[1], pw).padStart(3)}`);
  }
}
console.log("== coarse probe cube (luminance per face) at:");
for (const [n, P] of [["member mid", [586.6, 146.1, 9.55]], ["member mid z 5", [586.6, 146.1, 5]], ["member mid z 11", [586.6, 146.1, 11]], ["girder 141.5 x 590", [590, 141.5, 9.95]]]) console.log(`${n.padEnd(20)} ${cube(...P)}`);
console.log(`grid origin ${JSON.stringify(G.origin_ft)} step ${G.step_ft} ft, Z levels ${G.Z_ft.join(", ")}`);
