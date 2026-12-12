// Light bake 14, item 4: Blender albedo-debug float output (build/light/debug_<id>_albedo.npy, the
// unquantised values behind the png) at the pixels where the runtime albedo picture (debug output 7)
// shows the interior_dark factor colour (linear 0.00155, byte 13 or 14 after ^(1/2.2)).
//   node build/bake14/dark_pixels.mjs R001
import { readFileSync } from "node:fs";
import sharp from "sharp";
const id = process.argv[2] ?? "R001";
const buf = readFileSync(`build/light/debug_${id}_albedo.npy`);
const hlen = buf.readUInt16LE(8);
const header = buf.subarray(10, 10 + hlen).toString();
const shape = header.match(/\(([^)]*)\)/)[1].split(",").map((s) => s.trim()).filter(Boolean).map(Number);
const dtype = header.match(/'descr': '([^']+)'/)[1];
const off = 10 + hlen;
const f32 = dtype.endsWith("f4");
const val = (i) => (f32 ? buf.readFloatLE(off + 4 * i) : buf.readDoubleLE(off + 8 * i));
const [H, W, C] = shape;
console.log("npy", shape, dtype, header.includes("True") ? "fortran" : "C order");
const { data, info } = await sharp(`build/bake14/albedo/${id}_runtime_albedo.png`).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const vals = [];
for (let y = 2; y < info.height - 2; y += 2) for (let x = 2; x < info.width - 2; x += 2) {
  let ok = true;
  for (let dy = -2; dy <= 2 && ok; dy++) for (let dx = -2; dx <= 2 && ok; dx++) {
    const i = ((y + dy) * info.width + x + dx) * 3;
    if (data[i + 1] < 12 || data[i + 1] > 15) ok = false;
  }
  if (!ok) continue;
  const bx = Math.floor((x + 0.5) * W / info.width), by = Math.floor((y + 0.5) * H / info.height);
  const j = (by * W + bx) * C;
  // npy holds albedo^(1/2.2) or linear? report both readings of its green channel
  vals.push(val(j + 1));
}
vals.sort((a, b) => a - b);
const q = (p) => vals[Math.floor(p * (vals.length - 1))];
console.log(id, "runtime 5x5 blocks at byte 12-15 (interior_dark):", vals.length, "Blender npy G at those pixels: p10", q(0.1)?.toFixed(5), "median", q(0.5)?.toFixed(5), "p90", q(0.9)?.toFixed(5));
