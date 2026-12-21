// crowd r36: main (left) against branch (right), full frame and crops, JPEG.
//   node pairs.mjs pair <main.png> <branch.png> <out.jpg>
//   node pairs.mjs crop <main.png> <branch.png> <x0,y0,x1,y1> <out.jpg> [height]
import sharp from 'sharp';
const [mode, a, b, ...rest] = process.argv.slice(2);
const box = mode === 'crop' ? rest[0].split(',').map(Number) : [0, 0, 1, 1];
const out = mode === 'crop' ? rest[1] : rest[0];
const H = Number((mode === 'crop' ? rest[2] : null) ?? 0);
async function crop(f) {
  const m = await sharp(f).metadata();
  const left = Math.max(0, Math.round(box[0] * m.width)), top = Math.max(0, Math.round(box[1] * m.height));
  const width = Math.min(m.width - left, Math.round((box[2] - box[0]) * m.width));
  const height = Math.min(m.height - top, Math.round((box[3] - box[1]) * m.height));
  let s = sharp(f).extract({ left, top, width, height });
  if (H) s = s.resize({ height: H });
  return s.png().toBuffer({ resolveWithObject: true });
}
const [A, B] = [await crop(a), await crop(b)];
const gap = 8;
await sharp({ create: { width: A.info.width + B.info.width + gap, height: Math.max(A.info.height, B.info.height), channels: 3, background: '#000' } })
  .composite([{ input: A.data, left: 0, top: 0 }, { input: B.data, left: A.info.width + gap, top: 0 }])
  .jpeg({ quality: 88 }).toFile(out);
