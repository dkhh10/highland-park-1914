// Mean display luminance (Rec.709 on the sRGB-decoded pixels) of rectangles in two renders and
// their ratio: node region_stats.mjs before.png after.png name:x0,y0,x1,y1 [...] (fractions of the frame)
import sharp from "sharp";
const [, , a, b, ...regions] = process.argv;
async function load(f) {
  const { data, info } = await sharp(f).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height };
}
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
function mean(im, [x0, y0, x1, y1]) {
  let s = 0, n = 0;
  for (let y = Math.round(y0 * im.h); y < Math.round(y1 * im.h); y++)
    for (let x = Math.round(x0 * im.w); x < Math.round(x1 * im.w); x++) {
      const i = (y * im.w + x) * 3;
      s += 0.2126 * lin(im.data[i]) + 0.7152 * lin(im.data[i + 1]) + 0.0722 * lin(im.data[i + 2]);
      n++;
    }
  return s / n;
}
const A = await load(a), B = await load(b);
for (const r of regions) {
  const [name, box] = r.split(":");
  const q = box.split(",").map(Number);
  const ma = mean(A, q), mb = mean(B, q);
  console.log(`${name.padEnd(20)} before ${ma.toFixed(4)}  after ${mb.toFixed(4)}  ratio ${(mb / ma).toFixed(3)}`);
}
