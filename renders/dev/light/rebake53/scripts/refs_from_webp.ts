// light-rebake53 (D225 ruling 2, as light-refs51): the check:photo references see the shipped quality-90 WebP atlases the
// runtime decodes, so build/light/shop_se.{floor,shell,inst}.lm.png are written from assets/light/*.lm.webp (sharp,
// 4 channels, no flip) before light_pass.py --preview reads them.
import sharp from "sharp";
for (const g of ["floor", "shell", "inst"]) {
  const info = await sharp(`assets/light/shop_se.${g}.lm.webp`).ensureAlpha().png().toFile(`build/light/shop_se.${g}.lm.png`);
  console.log(g, info.width, info.height, info.channels);
}
