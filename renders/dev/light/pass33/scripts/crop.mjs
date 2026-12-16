// node build/p33/crop.mjs in.png x0 y0 w h scale out.png   (fractions if x0 < 1.5)
import sharp from "sharp";
const [inp, a, b, c, d, sc, out] = process.argv.slice(2);
const m = await sharp(inp).metadata();
const f = (v, n) => (Number(v) <= 1.5 ? Math.round(Number(v) * n) : Number(v));
const x0 = f(a, m.width), y0 = f(b, m.height), w = f(c, m.width), h = f(d, m.height);
await sharp(inp).extract({ left: x0, top: y0, width: w, height: h }).resize(Math.round(w * sc), Math.round(h * sc), { kernel: "nearest" }).png().toFile(out);
console.log(out, x0, y0, w, h);
