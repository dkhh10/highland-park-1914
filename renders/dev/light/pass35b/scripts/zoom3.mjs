// Light pass 35b: stack the same crop of several plates (2x, nearest) top to bottom with a 6 px black gap.
//   node zoom3.mjs <out.png> <left> <top> <w> <h> <png>...
import sharp from 'sharp';
const [out, l, t, w, h, ...files] = process.argv.slice(2);
const L = +l, T = +t, W = +w, H = +h;
const parts = await Promise.all(files.map((f) => sharp(f).extract({ left: L, top: T, width: W, height: H }).resize(W * 2, H * 2, { kernel: 'nearest' }).png().toBuffer()));
await sharp({ create: { width: W * 2, height: parts.length * (H * 2 + 6) - 6, channels: 3, background: '#000' } })
  .composite(parts.map((p, i) => ({ input: p, left: 0, top: i * (H * 2 + 6) }))).png().toFile(out);
console.log(out);
