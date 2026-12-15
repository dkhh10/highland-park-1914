// light pass 28: ratio of the shipped floor lightmap (bake 18, duct present) to bake 15's (before machinery
// pass 13 built the duct), in strips under and beside the removed duct and around the two excluded pulleys.
//   node build/lp28/floor_ratio.mjs
import sharp from "sharp";
import { readFileSync } from "node:fs";
async function loader(json, file) {
  const meta = JSON.parse(readFileSync(json, "utf8")).atlases.floor;
  const { X0_ft, Y0_ft, W_ft, H_ft } = meta.planar;
  const { data, info } = await sharp(file ?? meta.file).raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h, channels: ch } = info;
  return (X, Y) => {
    const px = Math.round(((X - X0_ft) / W_ft) * w - 0.5), py = Math.round((1 - (Y - Y0_ft) / H_ft) * h - 0.5);
    const k = (py * w + px) * ch;
    const lin = [0, 1, 2].map((c) => Math.pow(data[k + c] / 255, 2.2) * meta.range);
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  };
}
const now = await loader("assets/light/shop_se.lightmap.json");
const old = await loader("build/lp28/lm_bake15.json", "build/lp28/floor_bake15.webp");
const T = 504 / 1728; // ft per texel
function region(x0, x1, y0, y1) {
  let a = 0, b = 0, n = 0;
  const logs = [];
  for (let X = x0; X <= x1; X += T) for (let Y = y0; Y <= y1; Y += T) {
    const p = now(X, Y), q = old(X, Y);
    if (p > 0 && q > 0) { a += p; b += q; n++; logs.push(Math.log(p / q)); }
  }
  const m = logs.reduce((s, v) => s + v, 0) / logs.length;
  const sd = Math.sqrt(logs.reduce((s, v) => s + (v - m) ** 2, 0) / logs.length);
  return { ratioOfMeans: a / b, n, sdLogPerTexel: sd, se: sd / Math.sqrt(n) };
}
const f = (r) => `ratio ${r.ratioOfMeans.toFixed(4)} (n ${r.n} texels, per-texel sd of ln ratio ${r.sdLogPerTexel.toFixed(3)})`;
console.log("duct footprint X 584.6-585.8 (14-in duct at 585.2), Y 142-156");
const under = region(584.6, 585.8, 142, 156);
const west = region(579, 583.5, 142, 156), east = region(587, 591.5, 142, 156);
console.log(` under: ${f(under)}\n west X 579-583.5: ${f(west)}\n east X 587-591.5: ${f(east)}`);
console.log(` under / mean(flanks) = ${(under.ratioOfMeans / ((west.ratioOfMeans + east.ratioOfMeans) / 2)).toFixed(4)}`);
// shadow shifted west by the east-facing glazing: test offsets
for (const off of [-3, -2, -1, 0, 1, 2]) {
  const u = region(584.6 + off, 585.8 + off, 142, 156);
  console.log(`  strip centred X ${(585.2 + off).toFixed(1)}: ${u.ratioOfMeans.toFixed(4)}`);
}
for (const [name, X, Y] of [["env pulley", 590.169, 141.5], ["dressing pulley", 583.731, 149.556]]) {
  const c = region(X - 1, X + 1, Y - 1.5, Y + 1.5), ring = [region(X - 4, X - 2, Y - 3, Y + 3), region(X + 2, X + 4, Y - 3, Y + 3)];
  console.log(`${name} (${X}, ${Y}): centre 2 x 3 ft ${f(c)}; flanks ${ring.map((r) => r.ratioOfMeans.toFixed(4)).join(", ")}`);
}
// whole region background ratio (global change bake 15 -> 18)
console.log(`region X 570-600, Y 130-170 overall: ${f(region(570, 600, 130, 170))}`);
