// Environment pass 10: before | after | diff-mask crops of one region, enlarged, side by side.
//   npx tsx build/env10/crop_pair.mts <before.png> <after.png> <mask.png> x y w h scale out.png
import sharp from 'sharp';

const [a, b, m, xs, ys, ws, hs, ss, out] = process.argv.slice(2);
const [x, y, w, h, s] = [xs, ys, ws, hs, ss].map(Number);
const crop = (f: string) => sharp(f).extract({ left: x, top: y, width: w, height: h }).resize(w * s, h * s, { kernel: 'nearest' }).removeAlpha().toColourspace('srgb').png().toBuffer();
const [A, B, M] = await Promise.all([crop(a), crop(b), crop(m)]);
const gap = 8;
await sharp({ create: { width: 3 * w * s + 2 * gap, height: h * s, channels: 3, background: { r: 255, g: 0, b: 255 } } })
  .composite([{ input: A, left: 0, top: 0 }, { input: B, left: w * s + gap, top: 0 }, { input: M, left: 2 * (w * s + gap), top: 0 }])
  .png().toFile(out);
console.log(out);
