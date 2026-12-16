// Overlay predicted seam positions on a crop: node build/p31/seam_overlay.mjs probe.json image.png tag dist x0 y0 w h scale out.png
import sharp from "sharp";
import { readFileSync } from "node:fs";
const [pj, img, tag, dist, x0, y0, w, h, sc, out] = process.argv.slice(2);
const P = JSON.parse(readFileSync(pj, "utf8"));
const S = P[tag].seams.find((s) => s.dist === dist);
const X0 = +x0, Y0 = +y0, W = +w, H = +h, K = +sc;
// all rows are not stored; recompute from five + use 'five' only -> store all? use five
const marks = S.five.map((r) => `<circle cx="${(r.x - X0) * K}" cy="${(r.y - Y0) * K + 10}" r="3" fill="red"/>`).join("");
const svg = Buffer.from(`<svg width="${W * K}" height="${H * K}">${marks}</svg>`);
await sharp(img).extract({ left: X0, top: Y0, width: W, height: H }).resize(W * K, H * K, { kernel: "nearest" }).composite([{ input: svg }]).png().toFile(out);
console.log(out);
