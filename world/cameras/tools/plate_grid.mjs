// Plate inspection helper for camera registration: crops a plate (or any image), scales it and
// draws a labelled pixel grid in crop coordinates, so correspondences can be read off by eye.
// Optional points file (JSON [{id,u,v}] in crop pixels) is drawn as labelled crosses.
//   node world/cameras/tools/plate_grid.mjs <img> <x> <y> <w> <h> <scale> <step> <out.png> [points.json]
import sharp from "sharp";
import { readFileSync } from "node:fs";

const [img, x, y, w, h, scale, step, out, ptsFile] = process.argv.slice(2);
const X = +x, Y = +y, W = +w, H = +h, S = +scale, ST = +step;
const W2 = Math.round(W * S), H2 = Math.round(H * S);
let svg = `<svg width="${W2}" height="${H2}" xmlns="http://www.w3.org/2000/svg">`;
for (let u = 0; u <= W; u += ST)
  svg += `<line x1="${u * S}" y1="0" x2="${u * S}" y2="${H2}" stroke="${u % (ST * 2) === 0 ? "red" : "orange"}" stroke-width="1" opacity="0.55"/><text x="${u * S + 2}" y="12" font-size="11" fill="yellow">${u}</text>`;
for (let v = 0; v <= H; v += ST)
  svg += `<line x1="0" y1="${v * S}" x2="${W2}" y2="${v * S}" stroke="${v % (ST * 2) === 0 ? "red" : "orange"}" stroke-width="1" opacity="0.55"/><text x="2" y="${v * S - 2}" font-size="11" fill="cyan">${v}</text>`;
if (ptsFile) {
  const pts = JSON.parse(readFileSync(ptsFile, "utf8"));
  for (const p of pts) {
    if (p.u1 !== undefined) {
      const c = p.color ?? "magenta";
      svg += `<line x1="${p.u1 * S}" y1="${p.v1 * S}" x2="${p.u2 * S}" y2="${p.v2 * S}" stroke="${c}" stroke-width="2"/><text x="${p.u1 * S + 3}" y="${p.v1 * S + 12}" font-size="12" fill="${c}">${p.id ?? ""}</text>`;
      continue;
    }
    const cx = p.u * S, cy = p.v * S, c = p.color ?? "lime";
    svg += `<line x1="${cx - 6}" y1="${cy}" x2="${cx + 6}" y2="${cy}" stroke="${c}" stroke-width="2"/><line x1="${cx}" y1="${cy - 6}" x2="${cx}" y2="${cy + 6}" stroke="${c}" stroke-width="2"/><text x="${cx + 5}" y="${cy - 5}" font-size="12" fill="${c}">${p.id}</text>`;
  }
}
svg += "</svg>";
await sharp(img).extract({ left: X, top: Y, width: W, height: H }).resize(W2, H2, { kernel: "lanczos3" }).composite([{ input: Buffer.from(svg) }]).png().toFile(out);
console.log(out, W2, H2);
