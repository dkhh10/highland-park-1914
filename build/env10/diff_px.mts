// Environment pass 10: pixels that changed between the before and after renders, their bounding box
// and mean luma (Rec.709 on the 8-bit sRGB values, 0-1) before and after; writes a diff mask png.
//   npx tsx build/env10/diff_px.mts <before.png> <after.png> <mask.png> [threshold/255 = 3]
import sharp from 'sharp';

const [a, b, out, th] = process.argv.slice(2);
const T = +(th ?? 3);
const A = await sharp(a).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const B = await sharp(b).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = A.info;
const mask = Buffer.alloc(W * H);
let n = 0, la = 0, lb = 0, x0 = W, x1 = 0, y0 = H, y1 = 0;
const luma = (d: Buffer, i: number) => (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 3;
  const d = Math.max(Math.abs(A.data[i] - B.data[i]), Math.abs(A.data[i + 1] - B.data[i + 1]), Math.abs(A.data[i + 2] - B.data[i + 2]));
  if (d < T) continue;
  mask[y * W + x] = 255; n++;
  la += luma(A.data, i); lb += luma(B.data, i);
  x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
}
await sharp(mask, { raw: { width: W, height: H, channels: 1 } }).png().toFile(out);
console.log(`${b}: ${n} px changed by >= ${T}/255 (${(100 * n / (W * H)).toFixed(2)} %), bbox x ${x0}-${x1} y ${y0}-${y1}; mean luma before ${n ? (la / n).toFixed(4) : '-'} after ${n ? (lb / n).toFixed(4) : '-'} (ratio ${n ? (lb / la).toFixed(3) : '-'})`);
