// Light pass 32: W02 near-man box at 3x, path trace | main | branch (runtime captures without crowd,
// path trace mapped at main's runtime exposure). Nearest-neighbour; box as fractions of the frame.
//   node build/p32/w02man3.mjs <out.png>
import sharp from "sharp";
const [O] = process.argv.slice(2);
const [x, y, w, h] = [0.78, 0.28, 0.22, 0.6];
const files = ["build/p32/ptW02/W02_pt_total.png", "build/p32/mainrt/rt/W02_base.png", "build/p32/branchrt2/rt/W02_base.png"];
const W0 = Math.round(w * 1600 / 2), H0 = Math.round(h * 900 / 2); // common size: the 800x450 path-trace grid
const bufs = [];
for (const f of files) {
  const m = await sharp(f).metadata();
  const ext = { left: Math.round(x * m.width), top: Math.round(y * m.height), width: Math.round(w * m.width), height: Math.round(h * m.height) };
  bufs.push(await sharp(f).extract(ext).resize(W0 * 3, H0 * 3, { kernel: "nearest" }).png().toBuffer());
}
await sharp({ create: { width: W0 * 9 + 16, height: H0 * 3, channels: 3, background: "#f00" } })
  .composite(bufs.map((b, i) => ({ input: b, left: i * (W0 * 3 + 8), top: 0 }))).png().toFile(O);
console.log("written", O, W0 * 9 + 16, H0 * 3);
