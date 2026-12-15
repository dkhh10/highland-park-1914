// three crops side by side at full resolution: node build/lp28/crop3.mjs <a.png> <b.png> <c.png> <x0,y0,x1,y1> <out>
import sharp from "sharp";
const [a, b, c, box, out] = process.argv.slice(2);
const meta = await sharp(a).metadata();
const [x0, y0, x1, y1] = box.split(",").map(Number);
const ex = { left: Math.round(x0 * meta.width), top: Math.round(y0 * meta.height), width: Math.round((x1 - x0) * meta.width), height: Math.round((y1 - y0) * meta.height) };
const pcs = await Promise.all([a, b, c].map((f) => sharp(f).extract(ex).toBuffer()));
await sharp({ create: { width: 3 * ex.width + 16, height: ex.height, channels: 3, background: "#000" } }).composite(pcs.map((p, k) => ({ input: p, left: k * (ex.width + 8), top: 0 }))).jpeg({ quality: 90 }).toFile(out);
console.log(out);
