// Plate-versus-render comparison images for camera registration.
//   node world/cameras/tools/overlay.mjs <corr.json> <render.png> <outPrefix> --edges <plate_edges.png> [--solution sol.json --variant name]
// Writes, at plate-crop resolution (scaled by --scale, default 1.5):
//   <outPrefix>_edges.png  the render (greyscale) with the plate edge map (--edges, from plate_edges.mjs) in red
//   <outPrefix>_pair.png   plate above, render below, the same grid on both (crop pixels)
//   <outPrefix>_blend.png  50 % blend of plate and render
// With --solution, the correspondences (plate positions, green) and the reprojection of their
// world features with that solution (yellow) are drawn on the edge overlay as well.
import sharp from "sharp";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { project } from "./solve_camera.mjs";

const a = process.argv.slice(2);
const opt = (n, d) => { const i = a.indexOf(`--${n}`); return i >= 0 ? a[i + 1] : d; };
const [corrFile, renderFile, prefix] = a;
const corr = JSON.parse(readFileSync(corrFile, "utf8"));
const [cx0, cy0, W, H] = corr.plate.crop;
const S = +opt("scale", "1.5");
const W2 = Math.round(W * S), H2 = Math.round(H * S);
const REPO = fileURLToPath(new URL("../../../", import.meta.url));
const plateFile = corr.plate.file.startsWith("/") ? corr.plate.file : REPO + corr.plate.file;

const plate = await sharp(plateFile).extract({ left: cx0, top: cy0, width: W, height: H }).greyscale().resize(W2, H2).raw().toBuffer();
const render = await sharp(renderFile).greyscale().resize(W2, H2, { fit: "fill" }).raw().toBuffer();

// plate edges: the thinned edge map of plate_edges.mjs (--edges <prefix>_edges.png, crop size),
// which survives the halftone screen far better than a plain gradient threshold
const edgesFile = opt("edges", null);
if (!edgesFile) throw new Error("--edges <plate_edges.mjs _edges.png of the same crop> is required");
const edge = await sharp(edgesFile).greyscale().resize(W2, H2, { kernel: "nearest" }).raw().toBuffer();
const rgb = Buffer.alloc(W2 * H2 * 3);
for (let i = 0; i < W2 * H2; i++) {
  const r = render[i] * 0.85;
  if (edge[i] > 127) { rgb[3 * i] = 255; rgb[3 * i + 1] = 40; rgb[3 * i + 2] = 40; }
  else { rgb[3 * i] = r; rgb[3 * i + 1] = r; rgb[3 * i + 2] = r; }
}
let svg = `<svg width="${W2}" height="${H2}" xmlns="http://www.w3.org/2000/svg">`;
const solFile = opt("solution", null);
if (solFile) {
  const sols = JSON.parse(readFileSync(solFile, "utf8"));
  const sol = sols.find((s) => s.variant === opt("variant", "operative")) ?? sols[0];
  const p = sol.params;
  for (const o of corr.observations) {
    const col = o.check ? "cyan" : "yellow";
    if (o.type === "point") {
      const [u, v] = project(p, o.world);
      svg += `<circle cx="${o.px[0] * S}" cy="${o.px[1] * S}" r="4" fill="none" stroke="lime" stroke-width="2"/><line x1="${o.px[0] * S}" y1="${o.px[1] * S}" x2="${u * S}" y2="${v * S}" stroke="${col}" stroke-width="2"/><circle cx="${u * S}" cy="${v * S}" r="3" fill="${col}"/><text x="${u * S + 4}" y="${v * S - 4}" font-size="12" fill="${col}">${o.id}</text>`;
    } else if (o.type === "line") {
      const [P1, P2] = o.world;
      const pts = [];
      for (let t = -2; t <= 3; t += 0.02) {
        const Q = P1.map((x, i) => x + (P2[i] - x) * t);
        const [u, v, z] = project(p, Q);
        if (z > 0.5 && u > -W && u < 2 * W && v > -H && v < 2 * H) pts.push(`${(u * S).toFixed(1)},${(v * S).toFixed(1)}`);
      }
      if (pts.length > 1) svg += `<polyline points="${pts.join(" ")}" fill="none" stroke="${col}" stroke-width="1.5" stroke-dasharray="6,4"/>`;
      for (const [u, v] of o.px) svg += `<circle cx="${u * S}" cy="${v * S}" r="3" fill="lime"/>`;
    }
  }
}
svg += "</svg>";
await sharp(rgb, { raw: { width: W2, height: H2, channels: 3 } }).composite([{ input: Buffer.from(svg) }]).png().toFile(`${prefix}_edges.png`);

// pair with grid
const step = +opt("grid", "50");
let g = `<svg width="${W2}" height="${H2}" xmlns="http://www.w3.org/2000/svg">`;
for (let u = 0; u <= W; u += step) g += `<line x1="${u * S}" y1="0" x2="${u * S}" y2="${H2}" stroke="orange" stroke-width="1" opacity="0.5"/><text x="${u * S + 2}" y="11" font-size="10" fill="yellow">${u}</text>`;
for (let v = 0; v <= H; v += step) g += `<line x1="0" y1="${v * S}" x2="${W2}" y2="${v * S}" stroke="orange" stroke-width="1" opacity="0.5"/><text x="2" y="${v * S - 2}" font-size="10" fill="cyan">${v}</text>`;
g += "</svg>";
const pg = await sharp(plate, { raw: { width: W2, height: H2, channels: 1 } }).composite([{ input: Buffer.from(g) }]).png().toBuffer();
const rg = await sharp(render, { raw: { width: W2, height: H2, channels: 1 } }).composite([{ input: Buffer.from(g) }]).png().toBuffer();
await sharp({ create: { width: W2, height: 2 * H2 + 6, channels: 3, background: "#000" } }).composite([{ input: pg, top: 0, left: 0 }, { input: rg, top: H2 + 6, left: 0 }]).png().toFile(`${prefix}_pair.png`);
const blend = Buffer.alloc(W2 * H2);
for (let i = 0; i < W2 * H2; i++) blend[i] = (plate[i] + render[i]) / 2;
await sharp(blend, { raw: { width: W2, height: H2, channels: 1 } }).png().toFile(`${prefix}_blend.png`);
console.log(`${prefix}_edges.png ${prefix}_pair.png ${prefix}_blend.png (${W2}x${H2})`);
