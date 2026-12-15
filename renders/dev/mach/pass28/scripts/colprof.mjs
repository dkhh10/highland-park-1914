// Scratch: luminance column profiles (plate px) of a render at plate columns u, rows v 0..vmax.
//   node build/pass28/colprof.mjs <png> <plateW> <u,u,...> [vmax]
import sharp from "sharp";
const [file, pw, us, vm] = process.argv.slice(2);
const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const s = info.width / Number(pw);
const L = (x, y) => { const i = (Math.round(y) * info.width + Math.round(x)) * 3; return 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]; };
for (const u of us.split(",").map(Number)) {
  const row = [];
  for (let v = 0; v <= Number(vm ?? 45); v += 1) { let t = 0; for (let dx = -2; dx <= 2; dx++) t += L(u * s + dx, v * s); row.push((t / 5).toFixed(0).padStart(4)); }
  console.log(`u ${u}:` + row.join(""));
}
