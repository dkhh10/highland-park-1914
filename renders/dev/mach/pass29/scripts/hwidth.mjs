// Scratch (machinery pass 29): width of a vertical object in an image (render or plate), in plate px, at plate rows v,
// around a predicted column uc: the half-contrast width of the band that differs most from the local background
// (median of the profile 12-30 plate px... scaled to image px, outside the band on both sides). Sign: dark or light.
//   node build/pass29/hwidth.mjs <png|plate:R112> <plateW> <uc> <v,v,...>
import sharp from "sharp";
const [file, pw, ucs, vs] = process.argv.slice(2);
let img;
if (file.startsWith("plate:")) {
  const P = { R004: ["docs/reference/photos/S001_leaf133_magneto-line-middle-and-east-end.jpg", [142, 840, 678, 358]], R112: ["docs/reference/photos/S001_leaf130_piston-rod-north-bench-two-views.jpg", [98, 751, 754, 506]] }[file.slice(6)];
  img = sharp(P[0]).extract({ left: P[1][0], top: P[1][1], width: P[1][2], height: P[1][3] });
} else img = sharp(file);
const { data, info } = await img.removeAlpha().raw().toBuffer({ resolveWithObject: true });
const ch = info.channels;
const s = info.width / Number(pw);
const L = (x, y) => { const xi = Math.round(x), yi = Math.round(y); if (xi < 0 || xi >= info.width) return NaN; const i = (yi * info.width + xi) * ch; return ch >= 3 ? 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2] : data[i]; };
const med = (a) => { const b = a.filter((x) => !Number.isNaN(x)).sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : NaN; };
const uc = Number(ucs);
for (const v of vs.split(",").map(Number)) {
  const y = v * s, xc = uc * s;
  const prof = [];
  for (let x = Math.round(xc - 30 * s); x <= Math.round(xc + 30 * s); x++) { let t = 0, k = 0; for (let dy = -Math.round(s); dy <= Math.round(s); dy++) { t += L(x, y + dy); k++; } prof.push([x, t / k]); }
  const bg = med(prof.filter(([x]) => Math.abs(x - xc) >= 14 * s).map((p) => p[1]));
  const inner = prof.filter(([x]) => Math.abs(x - xc) <= 8 * s);
  const ext = inner.reduce((a, b) => (Math.abs(b[1] - bg) > Math.abs(a[1] - bg) ? b : a));
  const sign = Math.sign(ext[1] - bg);
  const half = (bg + ext[1]) / 2;
  const at = (x) => prof.find((p) => p[0] === x)?.[1] ?? NaN;
  const inside = (x) => sign * (at(x) - half) >= 0;
  let x0 = ext[0], x1 = ext[0];
  while (inside(x0 - 1)) x0--;
  while (inside(x1 + 1)) x1++;
  console.log(`v ${v}: ${sign < 0 ? "dark" : "light"} band centre u ${((x0 + x1) / 2 / s).toFixed(1)}, width ${((x1 - x0 + 1) / s).toFixed(1)} plate px (extreme ${ext[1].toFixed(0)}, background ${bg.toFixed(0)})`);
}
