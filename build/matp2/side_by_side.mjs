// before | after side by side (JPEG, quality 88) for every png in <dir>/before that has a twin in <dir>/after.
import sharp from "sharp";
import { existsSync, readdirSync } from "node:fs";
const dir = process.argv[2];
for (const f of readdirSync(`${dir}/before`).filter((n) => n.endsWith(".png"))) {
  const a = `${dir}/before/${f}`, b = `${dir}/after/${f}`;
  if (!existsSync(b)) continue;
  const m = await sharp(a).metadata();
  const out = `${dir}/${f.replace(".png", "_before_after.jpg")}`;
  await sharp({ create: { width: m.width * 2 + 8, height: m.height, channels: 3, background: "#ffffff" } })
    .composite([{ input: a, left: 0, top: 0 }, { input: b, left: m.width + 8, top: 0 }])
    .jpeg({ quality: 88 })
    .toFile(out);
  console.log(out);
}
