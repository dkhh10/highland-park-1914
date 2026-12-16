// Plate and render printed values (Rec.709 luma, 0-1) inside the projected dome boxes at R004.
//   node build/p33/dome_pixels.mjs probe.json plate.png render.png [render2.png]
import sharp from "sharp";
import { readFileSync } from "node:fs";
const [pj, plate, ...renders] = process.argv.slice(2);
const L = JSON.parse(readFileSync(pj, "utf8")).lamps.filter((l) => l.screen && l.screen[0] >= 0 && l.screen[0] <= 1 && l.screen[1] >= 0 && l.screen[1] <= 1 && l.rpx >= 11).sort((a, b) => b.rpx - a.rpx);
const load = async (f) => { const { data, info } = await sharp(f).removeAlpha().raw().toBuffer({ resolveWithObject: true }); return { d: data, w: info.width, h: info.height, c: info.channels }; };
const imgs = [await load(plate), ...(await Promise.all(renders.map(load)))];
const box = (im, l, k) => {
  // dome: rpx is the dome radius in 1600-px frame pixels; box half-width rpx, height 0.6 rpx (from the centre down to the rim)
  const s = im.w / 1600, cx = l.screen[0] * im.w, cy = l.screen[1] * im.h, r = Math.max(1, l.rpx * s * k);
  let sum = 0, n = 0;
  for (let y = Math.floor(cy - 0.3 * r); y <= cy + 0.3 * r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
    if (x < 0 || y < 0 || x >= im.w || y >= im.h) continue;
    const i = (y * im.w + x) * im.c; sum += (0.2126 * im.d[i] + 0.7152 * im.d[i + 1] + 0.0722 * im.d[i + 2]) / 255; n++;
  }
  return n ? sum / n : NaN;
};
console.log("lamp (X, Y) lit | screen | r px@1600 | plate dome box | plate ring (2-3 r) | " + renders.map((r) => r.split("/").slice(-2).join("/") + " dome").join(" | "));
for (const l of L) {
  const ring = (im) => { const a = box(im, l, 3), b = box(im, l, 1); return (a * 9 - b) / 8; };
  console.log(`(${l.X.toFixed(0)}, ${l.Y}) ${l.lit} | ${l.screen.map((v) => v.toFixed(3)).join(", ")} | ${l.rpx.toFixed(1)} | ${box(imgs[0], l, 1).toFixed(3)} | ${ring(imgs[0]).toFixed(3)} | ${imgs.slice(1).map((im) => box(im, l, 1).toFixed(3) + " (ring " + ring(im).toFixed(3) + ")").join(" | ")}`);
}
