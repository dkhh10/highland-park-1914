// Before/after crop pair (crowd r13): the same box (fractions of the frame) from two renders, side by
// side, scaled to a height, written as PNG.
//   node tools/crop_pair.mjs <before.png> <after.png> <x0,y0,x1,y1> <out.png> [height=900]
import sharp from 'sharp';

const [a, b, box, out, hs] = process.argv.slice(2);
const [x0, y0, x1, y1] = box.split(',').map(Number);
const H = Number(hs ?? 900);
async function crop(f) {
  const m = await sharp(f).metadata();
  const left = Math.max(0, Math.round(x0 * m.width)), top = Math.max(0, Math.round(y0 * m.height));
  const width = Math.min(m.width - left, Math.round((x1 - x0) * m.width));
  const height = Math.min(m.height - top, Math.round((y1 - y0) * m.height));
  return sharp(f).extract({ left, top, width, height }).resize({ height: H }).png().toBuffer({ resolveWithObject: true });
}
const [A, B] = [await crop(a), await crop(b)];
const w = A.info.width, gap = 8;
await sharp({ create: { width: 2 * w + gap, height: H, channels: 3, background: '#000' } })
  .composite([{ input: A.data, left: 0, top: 0 }, { input: B.data, left: w + gap, top: 0 }])
  .png().toFile(out);
console.log(out, 2 * w + gap, H);
