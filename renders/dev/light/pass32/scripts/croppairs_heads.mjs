// Light pass 32: 3x crops, main left | branch right (nearest-neighbour), fractions of the frame.
//   node build/p32/croppairs.mjs <mainDir> <branchDir> <outDir>
import sharp from "sharp";
const [M, B, O] = process.argv.slice(2);
const list = [
  ["R108_man", "colour/R108_A_t1800_colour.png", 0.0, 0.28, 0.20, 0.45],
  ["W02_man", "tour/W02_A_t1800_colour.png", 0.78, 0.28, 0.22, 0.60],
];
for (const [name, f, x, y, w, h] of list) {
  const bufs = [];
  for (const d of [M, B]) {
    const p = `${d}/${f}`;
    const m = await sharp(p).metadata();
    const W0 = Math.round(w * m.width), H0 = Math.round(h * m.height);
    const sc = Math.min(3, 1400 / W0);
    bufs.push(await sharp(p).extract({ left: Math.round(x * m.width), top: Math.round(y * m.height), width: W0, height: H0 }).resize(Math.round(W0 * sc), Math.round(H0 * sc), { kernel: "nearest" }).png().toBuffer({ resolveWithObject: true }));
  }
  const [a, b] = bufs;
  await sharp({ create: { width: a.info.width * 2 + 8, height: a.info.height, channels: 3, background: "#f00" } })
    .composite([{ input: a.data, left: 0, top: 0 }, { input: b.data, left: a.info.width + 8, top: 0 }]).png().toFile(`${O}/crop3x_${name}_after_crowd30_main75b2_left_branch_right.png`);
  console.log(name, a.info.width, a.info.height);
}
