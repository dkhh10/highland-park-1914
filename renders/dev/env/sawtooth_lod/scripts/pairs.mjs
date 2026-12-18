// Environment pass sawtooth-lod: side-by-side plates of lod_shots.ts captures (main left, branch right) and a
// 3x crop of the roof region where main's tier mask has glazing that its lod0 mask has not.
//   node renders/dev/env/sawtooth_lod/scripts/pairs.mjs renders/dev/env/sawtooth_lod/shots
import sharp from "sharp";
import { resolve } from "node:path";
const dir = process.argv[2];
const P = (n) => resolve(dir, n);
const meta = await sharp(P("main_tier.png")).metadata();
const W = meta.width, H = meta.height;
const pair = async (a, b, out, crop, scale = 1) => {
  const get = (f) => { let s = sharp(P(f)); if (crop) s = s.extract(crop); if (scale !== 1) s = s.resize({ width: Math.round((crop ? crop.width : W) * scale), kernel: "nearest" }); return s.png().toBuffer(); };
  const [ba, bb] = await Promise.all([get(a), get(b)]);
  const m = await sharp(ba).metadata();
  await sharp({ create: { width: m.width * 2 + 8, height: m.height, channels: 3, background: { r: 255, g: 255, b: 255 } } })
    .composite([{ input: ba, left: 0, top: 0 }, { input: bb, left: m.width + 8, top: 0 }]).png().toFile(P(out));
};
await pair("main_tier.png", "branch_tier.png", "pair_tier_main_left.png");
await pair("main_lod0.png", "branch_lod0.png", "pair_envlod0_main_left.png");
await pair("main_tier_glassmask.png", "branch_tier_glassmask.png", "pair_tier_glassmask_main_left.png");
// crop: bounding box of pixels glazed in main tier but not in main lod0
const raw = async (f) => (await sharp(P(f)).removeAlpha().greyscale().raw().toBuffer());
const [mt, m0] = await Promise.all([raw("main_tier_glassmask.png"), raw("main_lod0_glassmask.png")]);
let x0 = W, x1 = 0, y0 = H, y1 = 0, n = 0;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (mt[i] > 128 && m0[i] < 128) { n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
console.log("extra glazing px main tier vs lod0", n, "bbox", x0, y0, x1, y1);
const cw = Math.min(W, 420), ch = 120;
const cx = Math.max(0, Math.min(W - cw, Math.round((x0 + x1) / 2 - cw / 2))), cy = Math.max(0, Math.min(H - ch, Math.round((y0 + y1) / 2 - ch / 2)));
const crop = { left: cx, top: cy, width: cw, height: ch };
console.log("crop", JSON.stringify(crop));
await pair("main_tier.png", "branch_tier.png", "crop_tier_main_left_x3.png", crop, 3);
await pair("main_lod0.png", "branch_tier.png", "crop_mainlod0_left_branchtier_right_x3.png", crop, 3);
