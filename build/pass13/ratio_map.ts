// Ratio map runtime / path trace for one object class (9x9 same-label sums), log2 colour
// (red runtime brighter, blue darker, white equal, saturating at 4x); grey runtime image elsewhere.
//   npx tsx build/pass13/ratio_map.ts R001 base+nocrowd nohaze_nomen nohaze_cls 5
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import sharp from "sharp";
import { REPO } from "../../scorer/ui/harness";
const [cam, rtN, ptN, labN, clsS] = process.argv.slice(2);
const D = resolve(REPO, "build/pass13");
const f32 = (f: string) => new Float32Array(readFileSync(resolve(D, f)).buffer.slice(0));
const m = JSON.parse(readFileSync(resolve(D, `${cam}_pt_${ptN}.json`), "utf8"));
const W = m.width, H = m.height, cls = Number(clsS);
const rt = f32(`${cam}_${rtN}.f32`), pt = f32(`${cam}_pt_${ptN}.Combined.f32`), ob = f32(`${cam}_pt_${labN}.ObjectIndex.f32`);
const L = (a: Float32Array, p: number) => 0.2126 * a[p * 3] + 0.7152 * a[p * 3 + 1] + 0.0722 * a[p * 3 + 2];
const img = Buffer.alloc(W * H * 3);
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    const p = y * W + x;
    const g = Math.min(255, Math.round(255 * Math.pow(Math.min(1, (L(rt, p) || 0) * 90), 1 / 2.2) * 0.5));
    img[p * 3] = img[p * 3 + 1] = img[p * 3 + 2] = g;
    if (cls >= 1000 ? Math.round(ob[p]) < 1000 : Math.round(ob[p]) !== cls) continue;
    let a = 0, b = 0;
    for (let dy = -4; dy <= 4; dy++)
      for (let dx = -4; dx <= 4; dx++) {
        const q = Math.min(H - 1, Math.max(0, y + dy)) * W + Math.min(W - 1, Math.max(0, x + dx));
        if (Math.round(ob[q]) !== Math.round(ob[p])) continue;
        a += L(rt, q) || 0;
        b += L(pt, q);
      }
    const t = Math.max(-2, Math.min(2, Math.log2(a / b))) / 2;
    img[p * 3] = t > 0 ? 255 : Math.round(255 * (1 + t));
    img[p * 3 + 1] = Math.round(255 * (1 - Math.abs(t)));
    img[p * 3 + 2] = t < 0 ? 255 : Math.round(255 * (1 - t));
  }
await sharp(img, { raw: { width: W, height: H, channels: 3 } }).png().toFile(resolve(D, `${cam}_ratio_${clsS}_${rtN}.png`));
