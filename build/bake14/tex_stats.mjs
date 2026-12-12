// Light bake 14, item 3: albedo texture statistics (linear luminance mean; the same after a
// gamma-space box average, as a mip chain built on sRGB-encoded bytes would give).
//   node build/bake14/tex_stats.mjs <albedo.webp> ...
import sharp from "sharp";
for (const f of process.argv.slice(2)) {
  const { data, info } = await sharp(f).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const n = info.width * info.height;
  let lin = 0;
  const enc = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const c = [0, 1, 2].map((k) => data[i * info.channels + k] / 255);
    const l = c.map((v) => Math.pow(v, 2.2));
    lin += 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2];
    for (let k = 0; k < 3; k++) enc[k] += c[k];
  }
  lin /= n;
  const encLin = enc.map((v) => Math.pow(v / n, 2.2));
  const gm = 0.2126 * encLin[0] + 0.7152 * encLin[1] + 0.0722 * encLin[2];
  console.log(f, `${info.width}x${info.height}`, "linear mean", lin.toFixed(4), "gamma-space mean decoded", gm.toFixed(4), "ratio", (gm / lin).toFixed(3));
}
