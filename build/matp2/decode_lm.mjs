// Materials pass 2: the Blender baked preview (light_pass.py --preview) reads the lossless bake
// pngs build/light/shop_se.{floor,shell,inst}.lm.png, which a tree without a bake does not have.
// Decode the shipped atlases to those pngs (RGBA, alpha = baked AO). shell and inst ship
// lossless (exact); floor ships lossy (lightmap.json encodingError: AO |err| p99 0.0275), so the
// preview then sees exactly what the runtime samples.
import sharp from "sharp";
import { mkdirSync, readFileSync } from "node:fs";
const meta = JSON.parse(readFileSync("assets/light/shop_se.lightmap.json", "utf8"));
mkdirSync("build/light", { recursive: true });
for (const k of ["floor", "shell", "inst"]) {
  const src = meta.atlases[k].file;
  const out = `build/light/shop_se.${k}.lm.png`;
  const info = await sharp(src, { limitInputPixels: false }).ensureAlpha().png({ compressionLevel: 6 }).toFile(out);
  console.log(k, src, "->", out, info.width, info.height, meta.atlases[k].encoding);
}
