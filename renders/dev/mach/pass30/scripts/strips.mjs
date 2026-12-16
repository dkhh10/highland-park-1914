// Scratch (machinery pass 30): plate | main | branch strips of the member's north-west end region at R004, R111 and
// R112 (plate crop px of world/cameras/R*.json; renders scaled to the crop size), 4x nearest-neighbour.
//   node build/pass30/strips.mjs <outDir>
import sharp from "sharp";
import { readFileSync, mkdirSync } from "node:fs";
const out = process.argv[2];
mkdirSync(out, { recursive: true });
// region [u0, v0, w, h] in plate-crop px
const R = { R004: [270, 0, 160, 160], R111: [220, 0, 180, 140], R112: [380, 0, 160, 140] };
for (const [k, [u0, v0, w, h]] of Object.entries(R)) {
  const c = JSON.parse(readFileSync(`world/cameras/${k}.json`, "utf8"));
  const [px, py, pw, ph] = c.photoCrop;
  const S = 4;
  const crop = await sharp(c.photoFile).extract({ left: px + u0, top: py + v0, width: w, height: h }).greyscale().toColourspace("srgb").png().toBuffer();
  const plate = await sharp(crop).resize(w * S, h * S, { kernel: "nearest" }).png().toBuffer();
  const st = k === "R004" || k === "R111" || k === "R112" ? "B" : "A";
  const ren = async (lab) => {
    const full = await sharp(`build/pass30/${lab}/${k}_${st}_t1800_photo1914.png`).removeAlpha().resize(pw, ph, { fit: "fill" }).png().toBuffer();
    const cut = await sharp(full).extract({ left: u0, top: v0, width: w, height: h }).png().toBuffer();
    return sharp(cut).resize(w * S, h * S, { kernel: "nearest" }).png().toBuffer();
  };
  const parts = [plate, await ren("main"), await ren("branch")];
  const W = w * S, H = h * S, gap = 8;
  await sharp({ create: { width: 3 * W + 2 * gap, height: H, channels: 3, background: { r: 255, g: 255, b: 255 } } })
    .composite(parts.map((input, i) => ({ input, left: i * (W + gap), top: 0 })))
    .jpeg({ quality: 85 }).toFile(`${out}/${k}_nw_end_plate_main_branch.jpg`);
  console.log(`${k}: region u ${u0}-${u0 + w}, v ${v0}-${v0 + h} (plate crop px), x${S}`);
}
