// Scratch (machinery pass 29): three-way strip (plate, main, branch) of a region given in plate px, side by side.
//   node build/pass29/strip3.mjs <cam> <state> <u0,v0,u1,v1> <out> [widthEach]
import sharp from "sharp";
import { readFileSync } from "node:fs";
const [cam, st, box, out, ws] = process.argv.slice(2);
const c = JSON.parse(readFileSync(`world/cameras/${cam}.json`, "utf8"));
const [cx, cy, cw, ch] = c.photoCrop;
const name = `${cam}_${st}_t1800_photo1914`;
const a = `build/pass29/main/${name}.png`, b = `build/pass29/branch/${name}.png`;
const meta = await sharp(a).metadata();
const s = meta.width / cw;
const plate = await sharp(c.photoFile).extract({ left: cx, top: cy, width: cw, height: ch }).resize({ width: meta.width, height: meta.height, fit: "fill" }).toBuffer();
const [u0, v0, u1, v1] = box.split(",").map(Number);
const ex = { left: Math.round(u0 * s), top: Math.round(v0 * s), width: Math.round((u1 - u0) * s), height: Math.round((v1 - v0) * s) };
const W = Number(ws ?? 360);
const pcs = await Promise.all([plate, a, b].map((f) => sharp(f).extract(ex).resize({ width: W }).toBuffer({ resolveWithObject: true })));
const h = pcs[0].info.height;
await sharp({ create: { width: 3 * W + 16, height: h, channels: 3, background: "#000" } }).composite(pcs.map((p, k) => ({ input: p.data, left: k * (W + 8), top: 0 }))).jpeg({ quality: 88 }).toFile(out);
console.log(out);
