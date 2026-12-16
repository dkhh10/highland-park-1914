// Probe irradiance P implied by the occlusion factor: where occ = S/U < 0.95, P = L / occ (L without line AO).
//   node build/p31/pest.mjs build/p31/spec/R004 R004
import sharp from "sharp";
import { readFileSync } from "node:fs";
const COLOUR_MAP = { gain: 1.1397609988749466, shoulder: 1.287912947452943 };
const [dir, tag] = process.argv.slice(2);
const J = JSON.parse(readFileSync(`${dir}/${tag}_spec.json`, "utf8"));
const ex = J.exposure;
const CM = COLOUR_MAP;
const ld = async (n) => { const { data, info } = await sharp(`${dir}/${tag}_${n}.png`).removeAlpha().raw().toBuffer({ resolveWithObject: true }); return { d: data, w: info.width, h: info.height, c: info.channels }; };
const [B, N, U, L] = await Promise.all(["base", "nospec", "unocc", "bakedL"].map(ld));
const s2l = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
const lin = (im, i) => { let y = 0; const W = [0.2126, 0.7152, 0.0722]; for (let k = 0; k < 3; k++) { const q = Math.min(s2l(im.d[i * im.c + k] / 255), 0.999); y += W[k] * (q / (CM.gain - q / CM.shoulder) / ex); } return y; };
const decL = (im, i) => (im.d[i * im.c + 2] < 128 ? NaN : Math.pow(2, ((im.d[i * im.c] * 255 + im.d[i * im.c + 1]) / 255 / 255) * 24 - 20));
const P = [], Lall = [];
// lower half of the frame only (floor-dominated), pixels with bake and visible specular
for (let y = Math.floor(B.h * 0.6); y < B.h; y += 2) for (let x = 0; x < B.w; x += 2) {
  const i = y * B.w + x, l = decL(L, i);
  if (!Number.isFinite(l)) continue;
  const n = lin(N, i), s = lin(B, i) - n, u = lin(U, i) - n;
  if (u <= 1e-6) continue;
  Lall.push(l);
  const occ = s / u;
  if (occ > 0.05 && occ < 0.9) P.push(l / occ);
}
const med = (a) => { const b = [...a].sort((p, q) => p - q); return b[Math.floor(b.length / 2)]; };
const pc = (a, f) => { const b = [...a].sort((p, q) => p - q); return b[Math.floor(f * (b.length - 1))]; };
console.log(tag, "| lower 40 % of frame: baked L median", med(Lall).toExponential(2), "p80", pc(Lall, 0.8).toExponential(2), "| implied probe P (occluded px, n", P.length, ") median", med(P).toExponential(2), "p20", pc(P, 0.2).toExponential(2), "p80", pc(P, 0.8).toExponential(2), "| share of px with L > P_median:", (Lall.filter(((mp) => (l) => l > mp)(med(P))).length / Lall.length).toFixed(3));
