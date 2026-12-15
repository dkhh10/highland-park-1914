// Scratch (machinery pass 28): profiles of the baked floor lightmap across X (575-595) at Y rows inside and outside
// the removed duct's run (X 585.2, Y 142-156), to look for its baked shadow. Planar mapping from the lightmap record.
import sharp from "sharp";
const W = 1728, H = 3072, X0 = 252, Y0 = 10, WF = 504, HF = 896;
const { data, info } = await sharp("assets/light/shop_se.floor.lm.webp").raw().toBuffer({ resolveWithObject: true });
const ch = info.channels;
const at = (X, Y) => { const u = (X - X0) / WF, v = (Y - Y0) / HF; const c = Math.round(u * W - 0.5), r = Math.round((1 - v) * H - 0.5); const i = (r * W + c) * ch; return (data[i] + data[i + 1] + data[i + 2]) / 3; };
for (const Y of [138, 140, 143, 145, 158, 160]) {
  const row = []; for (let X = 578; X <= 593; X += 0.6) row.push(at(X, Y).toFixed(0).padStart(4));
  console.log(`Y ${String(Y).padEnd(4)}`, row.join(""));
}
console.log("X:     ", Array.from({ length: 26 }, (_, k) => (578 + 0.6 * k).toFixed(0).padStart(4)).join(""));
