// Light pass 14: side-by-side sheet of renders (same camera, several dirs), 480 px each.
//   npx tsx build/bake17/sheet.ts OUT.jpg FILE1 FILE2 ...
import sharp from "sharp";
const [out, ...files] = process.argv.slice(2);
const W = 480;
const imgs = await Promise.all(files.map((f) => sharp(f).resize({ width: W }).toBuffer({ resolveWithObject: true })));
const H = Math.max(...imgs.map((i) => i.info.height));
await sharp({ create: { width: W * imgs.length, height: H, channels: 3, background: "#000" } })
  .composite(imgs.map((i, k) => ({ input: i.data, left: k * W, top: 0 })))
  .jpeg({ quality: 80 })
  .toFile(out);
