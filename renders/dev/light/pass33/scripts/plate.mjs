// Crop a camera's plate (photoCrop) and optionally upscale: node build/p33/plate.mjs R004 out.png [scale]
import sharp from "sharp";
import { readFileSync } from "node:fs";
const [id, out, sc] = process.argv.slice(2);
const cf = JSON.parse(readFileSync(`world/cameras/${id}.json`, "utf8"));
const [l, t, w, h] = cf.photoCrop;
let img = sharp(cf.photoFile).extract({ left: l, top: t, width: w, height: h });
if (sc) img = img.resize(Math.round(w * Number(sc)), Math.round(h * Number(sc)), { kernel: "lanczos3" });
await img.png().toFile(out);
console.log(out, w, h);
