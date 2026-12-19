// fe-crowd-gl2: difference stats of two PNGs of the same size (RGB, 0..255): max, mean, share of pixels whose largest
// channel difference is > 2 and > 8. Usage: node diffstat.mjs a.png b.png [label]
import sharp from "sharp";
const [a, b, label] = process.argv.slice(2);
const load = (p) => sharp(p).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const [A, B] = await Promise.all([load(a), load(b)]);
if (A.info.width !== B.info.width || A.info.height !== B.info.height) throw new Error("size differs");
const n = A.info.width * A.info.height;
let max = 0, sum = 0, gt2 = 0, gt8 = 0, signed = 0;
for (let i = 0; i < n; i++) {
  let m = 0;
  for (let c = 0; c < 3; c++) {
    const d = B.data[i * 3 + c] - A.data[i * 3 + c];
    signed += d;
    const ad = Math.abs(d);
    sum += ad;
    if (ad > m) m = ad;
  }
  if (m > max) max = m;
  if (m > 2) gt2++;
  if (m > 8) gt8++;
}
const r = { label: label ?? "", max, mean: +(sum / (3 * n)).toFixed(3), meanSigned: +(signed / (3 * n)).toFixed(3), shareGt2: +(gt2 / n).toFixed(4), shareGt8: +(gt8 / n).toFixed(4) };
console.log(JSON.stringify(r));
