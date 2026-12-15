// light pass 28: decoded bg-atlas statistics per placement rect (covered texels only): mean L, P10/P50/P90, AO mean.
//   node build/lp28/rect_stats.mjs id [id ...]
import sharp from "sharp";
import { readFileSync } from "node:fs";
const lm = JSON.parse(readFileSync("assets/light/shop_se.lightmap.json", "utf8"));
const A = lm.atlases.bg;
const { data, info } = await sharp(A.file).raw().toBuffer({ resolveWithObject: true });
for (const id of process.argv.slice(2)) {
  const st = lm.background.placements[id].lightmapST;
  const x0 = Math.round(st[2] * info.width), y0 = Math.round(st[3] * info.height), w = Math.round(st[0] * info.width), h = Math.round(st[1] * info.height);
  const Ls = [], aos = [];
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
    const k = (y * info.width + x) * info.channels;
    if (data[k] + data[k + 1] + data[k + 2] === 0) continue;
    const lin = [0, 1, 2].map((c) => Math.pow(data[k + c] / 255, 2.2) * A.range);
    Ls.push(0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]);
    if (info.channels === 4) aos.push(data[k + 3] / 255);
  }
  Ls.sort((a, b) => a - b);
  const q = (p) => Ls[Math.floor(p * (Ls.length - 1))];
  const mean = Ls.reduce((s, v) => s + v, 0) / Ls.length;
  console.log(`${id} (${lm.background.placements[id].asset}) rect ${w}x${h}: covered ${Ls.length}; L mean ${(mean * 1000).toFixed(2)}e-3 P10 ${(q(0.1) * 1000).toFixed(2)} P50 ${(q(0.5) * 1000).toFixed(2)} P90 ${(q(0.9) * 1000).toFixed(2)}; AO mean ${(aos.reduce((s, v) => s + v, 0) / Math.max(1, aos.length)).toFixed(3)}`);
}
