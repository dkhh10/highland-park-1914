// Pixel difference of two renders of the same view (environment pass env-beltdrops, D207): prints the share of
// pixels whose largest channel differs by more than 8 of 255, the largest difference and the bounding box of the
// changed pixels (fractions of the frame); with an output path also writes before | after | difference (x4).
//   node tools/diff_pair.mjs <before.png> <after.png> [out.png]
import sharp from 'sharp';

const [a, b, out] = process.argv.slice(2);
const load = (f) => sharp(f).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const [A, B] = [await load(a), await load(b)];
const { width: w, height: h } = A.info;
if (w !== B.info.width || h !== B.info.height) throw new Error('sizes differ');
const D = Buffer.alloc(w * h * 3);
let n = 0, max = 0, x0 = w, y0 = h, x1 = -1, y1 = -1;
for (let p = 0; p < w * h; p++) {
  let m = 0;
  for (let c = 0; c < 3; c++) m = Math.max(m, Math.abs(A.data[p * 3 + c] - B.data[p * 3 + c]));
  max = Math.max(max, m);
  const v = Math.min(255, m * 4);
  D[p * 3] = D[p * 3 + 1] = D[p * 3 + 2] = v;
  if (m > 8) {
    n++;
    const x = p % w, y = Math.floor(p / w);
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
}
const box = x1 < 0 ? 'none' : [x0 / w, y0 / h, (x1 + 1) / w, (y1 + 1) / h].map((v) => v.toFixed(3)).join(',');
console.log(JSON.stringify({ before: a.split('/').slice(-2).join('/'), changedShare: +(n / (w * h)).toFixed(5), maxDiff: max, box }));
if (out) {
  const gap = 8;
  const dPng = await sharp(D, { raw: { width: w, height: h, channels: 3 } }).png().toBuffer();
  const full = await sharp({ create: { width: 3 * w + 2 * gap, height: h, channels: 3, background: '#000' } })
    .composite([{ input: a, left: 0, top: 0 }, { input: b, left: w + gap, top: 0 }, { input: dPng, left: 2 * (w + gap), top: 0 }])
    .png().toBuffer();
  await sharp(full).resize({ width: Math.min(3 * w + 2 * gap, 3000) }).jpeg({ quality: 82 }).toFile(out);
}
