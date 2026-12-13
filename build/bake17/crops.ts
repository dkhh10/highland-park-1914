// Light pass 14: near-field crops (heads of the nearest men) of the runtime renders, colour and
// 1914 mode side by side: the band x 0.15-0.85, y 0.15-0.6 of each frame, 1200 px wide JPEG.
//   npx tsx build/bake17/crops.ts renders/dev/light/pass14
import { resolve } from "node:path";
import sharp from "sharp";
const dir = process.argv[2];
for (const c of ["R001:A", "R002:B", "R003:B", "R004:B", "R108:A", "R110:B", "R111:B", "R112:B"]) {
  const [id, st] = c.split(":");
  const parts = [];
  for (const m of ["colour", "photo1914"]) {
    const f = resolve(dir, `${id}_${st}_t1800_${m}.png`);
    const meta = await sharp(f).metadata();
    const W = meta.width!, H = meta.height!;
    parts.push(await sharp(f).extract({ left: Math.round(W * 0.15), top: Math.round(H * 0.15), width: Math.round(W * 0.7), height: Math.round(H * 0.45) }).resize({ width: 600 }).toBuffer({ resolveWithObject: true }));
  }
  const h = Math.max(...parts.map((p) => p.info.height));
  await sharp({ create: { width: 1200, height: h, channels: 3, background: "#000" } })
    .composite(parts.map((p, k) => ({ input: p.data, left: k * 600, top: 0 })))
    .jpeg({ quality: 85 })
    .toFile(resolve(dir, `${id}_faces_crop.jpg`));
}
