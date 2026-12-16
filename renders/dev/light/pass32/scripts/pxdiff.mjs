// Light pass 32: changed pixels between two renders (>2 and >8 levels, max abs diff), plus sidecar renderer and stateHash.
//   node build/p32/pxdiff.mjs <a.png> <b.png>
import sharp from "sharp";
import { readFileSync } from "node:fs";
const [a, b] = process.argv.slice(2);
const A = await sharp(a).raw().toBuffer(), B = await sharp(b).raw().toBuffer();
let n2 = 0, n8 = 0, mx = 0;
for (let i = 0; i < A.length; i += 3) {
  const d = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2]));
  if (d > 2) n2++;
  if (d > 8) n8++;
  if (d > mx) mx = d;
}
const sa = JSON.parse(readFileSync(a.replace(".png", ".json"))), sb = JSON.parse(readFileSync(b.replace(".png", ".json")));
console.log(JSON.stringify({ a, b, pixels: A.length / 3, gt2: n2, gt8: n8, maxDiff: mx, stateHash: [sa.stateHash, sb.stateHash], renderer: [sa.renderer, sb.renderer], identicalAcrossRepeats: [sa.identicalAcrossRepeats, sb.identicalAcrossRepeats] }));
