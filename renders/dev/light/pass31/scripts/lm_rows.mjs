// Floor lightmap along plant Y at fixed X (texel by texel): does the bake carry a per-board pattern?
import sharp from "sharp";
import { readFileSync } from "node:fs";
const M = JSON.parse(readFileSync("assets/light/shop_se.lightmap.json", "utf8")).atlases.floor;
const { data, info } = await sharp(M.file).raw().toBuffer({ resolveWithObject: true });
const p = M.planar;
console.log("texel ft", (p.W_ft / info.width).toFixed(4), (p.H_ft / info.height).toFixed(4), "board 3.5 in =", (3.5 / 12).toFixed(4), "ft");
for (const X of [560, 590]) {
  const x = Math.floor(((X - p.X0_ft) / p.W_ft) * info.width);
  const vals = [];
  for (let Y = 140; Y < 146; Y += p.H_ft / info.height) {
    const y = Math.floor((1 - (Y - p.Y0_ft) / p.H_ft) * info.height);
    const i = (y * info.width + x) * info.channels;
    vals.push((Math.pow(data[i + 1] / 255, 2.2) * M.range).toExponential(2));
  }
  console.log("X", X, "G channel L along Y 140-146 ft:", vals.join(" "));
}
