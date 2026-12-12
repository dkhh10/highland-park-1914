// Machinery pass 8 diagnostic: top-third bright and dark shares of a rendered matched view, as in
// renders/dev/light/pass11/top_third_bright_dark.txt (luma Rec. 709 of the PNG; levels relative to the
// image's own near-field median, world/src/photo1914.constants.ts NEAR_FIELD; bright >= 3x, dark <= 0.7x).
//
//   npx tsx tools/mach_top_third.ts renders/dev/mach/pass8/R112_B_t1800_photo1914.png [...]
//
// Prints one line per image. Render side only; the plate values are those of the light pass 11 table.
import sharp from "sharp";
import { NEAR_FIELD } from "../world/src/photo1914.constants";

async function measure(file: string) {
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  const v = new Float32Array(W * H);
  for (let i = 0; i < v.length; i++) v[i] = (0.2126 * data[i * 3] + 0.7152 * data[i * 3 + 1] + 0.0722 * data[i * 3 + 2]) / 255;
  const nf: number[] = [];
  for (let y = Math.floor(NEAR_FIELD.y[0] * H); y < Math.floor(NEAR_FIELD.y[1] * H); y++)
    for (let x = Math.floor(NEAR_FIELD.x[0] * W); x < Math.floor(NEAR_FIELD.x[1] * W); x++) nf.push(v[y * W + x]);
  nf.sort((a, b) => a - b);
  const m = nf[Math.floor(nf.length / 2)];
  let bright = 0, dark = 0, n = 0;
  for (let y = 0; y < Math.floor(H / 3); y++)
    for (let x = 0; x < W; x++) {
      const l = v[y * W + x];
      if (l >= 3 * m) bright++;
      if (l <= 0.7 * m) dark++;
      n++;
    }
  return { bright: (100 * bright) / n, dark: (100 * dark) / n, nf: m };
}

for (const f of process.argv.slice(2)) {
  const r = await measure(f);
  console.log(`${f}: top third bright ${r.bright.toFixed(1)} % dark ${r.dark.toFixed(1)} % (near-field median ${r.nf.toFixed(3)})`);
}
