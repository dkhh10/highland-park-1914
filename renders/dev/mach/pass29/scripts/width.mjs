// Scratch (machinery pass 29): the member's thickness in a render at R004, in plate px, at plate columns u.
// Half-depth width of the dark band around the projected centre v (the member is dark against what is behind it):
// local background = median of the profile 12-30 render px outside the predicted band on both sides.
//   node build/pass29/width.mjs <png> <plateW> <u:vc,u:vc,...>
import sharp from "sharp";
const [file, pw, list] = process.argv.slice(2);
const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const s = info.width / Number(pw);
const L = (x, y) => { if (y < 0 || y >= info.height) return NaN; const i = (Math.round(y) * info.width + Math.round(x)) * 3; return 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]; };
const med = (a) => { const b = a.filter((x) => !Number.isNaN(x)).sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : NaN; };
for (const item of list.split(",")) {
  const [u, vc] = item.split(":").map(Number);
  const x = u * s, yc = vc * s;
  const prof = [];
  for (let y = Math.round(yc - 40); y <= Math.round(yc + 40); y++) { let t = 0; for (let dx = -2; dx <= 2; dx++) t += L(x + dx, y); prof.push([y, t / 5]); }
  const inner = prof.filter(([y]) => Math.abs(y - yc) <= 14);
  const [ymin, vmin] = inner.reduce((a, b) => (b[1] < a[1] ? b : a));
  const bg = med(prof.filter(([y]) => Math.abs(y - ymin) >= 12 + 0 && Math.abs(y - ymin) <= 30).map((p) => p[1]));
  const half = (bg + vmin) / 2;
  let y0 = ymin, y1 = ymin;
  const at = (y) => prof.find((p) => p[0] === y)?.[1] ?? NaN;
  while (at(y0 - 1) <= half) y0--;
  while (at(y1 + 1) <= half) y1++;
  console.log(`u ${u}: centre v ${(ymin / s).toFixed(1)} (predicted ${vc}); min ${vmin.toFixed(0)} bg ${bg.toFixed(0)}; half-depth width ${((y1 - y0 + 1) / s).toFixed(1)} plate px (${y1 - y0 + 1} render px)`);
}
