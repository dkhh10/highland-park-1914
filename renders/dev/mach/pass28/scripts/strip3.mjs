// Scratch: three-way vertical stack (plate, main, branch) of one region, each scaled to a width.
//   node build/pass28/strip3.mjs <cam> <x0,y0,x1,y1> <out> [width]
import sharp from "sharp";
const [cam, box, out, ws] = process.argv.slice(2);
const P = { R004: ["docs/reference/photos/S001_leaf133_magneto-line-middle-and-east-end.jpg", [142, 840, 678, 358]], R112: ["docs/reference/photos/S001_leaf130_piston-rod-north-bench-two-views.jpg", [98, 751, 754, 506]] }[cam];
const name = `${cam}_B_t1800_photo1914`;
const a = `build/pass28/main/${name}.png`, b = `build/pass28/branch/${name}.png`;
const meta = await sharp(a).metadata();
const plate = await sharp(P[0]).extract({ left: P[1][0], top: P[1][1], width: P[1][2], height: P[1][3] }).resize({ width: meta.width, height: meta.height, fit: "fill" }).toBuffer();
const [x0, y0, x1, y1] = box.split(",").map(Number);
const ex = { left: Math.round(x0 * meta.width), top: Math.round(y0 * meta.height), width: Math.round((x1 - x0) * meta.width), height: Math.round((y1 - y0) * meta.height) };
const W = Number(ws ?? 900);
const pcs = await Promise.all([plate, a, b].map((f) => sharp(f).extract(ex).resize({ width: W }).toBuffer({ resolveWithObject: true })));
const h = pcs[0].info.height;
await sharp({ create: { width: W, height: 3 * h + 16, channels: 3, background: "#000" } }).composite(pcs.map((p, k) => ({ input: p.data, left: 0, top: k * (h + 8) }))).jpeg({ quality: 90 }).toFile(out);
console.log(out, W, 3 * h + 16);
