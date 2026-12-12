// Crop (and optionally resize) a region of an image: node crop.mjs src out left top width height [outWidth]
import sharp from "sharp";
const [, , src, out, l, t, w, h, W] = process.argv;
const img = sharp(src).extract({ left: +l, top: +t, width: +w, height: +h });
await (W ? img.resize(+W) : img).toFile(out);
