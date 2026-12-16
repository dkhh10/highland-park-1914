// Printed-value (Rec.709 luma 0-1) means of the probe regions on any images of a camera's frame.
//   node build/p33/region_means.mjs R004 img1.png [img2.png ...]
import sharp from "sharp";
import { readFileSync } from "node:fs";
const [cam, ...files] = process.argv.slice(2);
const REG = JSON.parse(readFileSync("build/p33/regions.json", "utf8"))[cam];
for (const f of files) {
  const { data, info } = await sharp(f).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const out = [];
  for (const [k, r] of Object.entries(REG)) {
    let s = 0, n = 0;
    for (let y = Math.floor(r[2] * info.height); y < Math.floor(r[3] * info.height); y++)
      for (let x = Math.floor(r[0] * info.width); x < Math.floor(r[1] * info.width); x++) { const i = (y * info.width + x) * info.channels; s += (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255; n++; }
    out.push(`${k} ${(s / n).toFixed(3)}`);
  }
  console.log(f.split("/").slice(-2).join("/"), "|", out.join(" | "));
}
