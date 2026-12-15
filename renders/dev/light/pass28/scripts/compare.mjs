// light pass 28 evidence: pairs (main left, branch right), changed pixels by frame quarter (top to bottom),
// exposure main against branch, per-man record comparison by id (tools/who.ts dumps), three-way strips
// (plate, main, branch) for R004 and R112.   node build/lp28/compare.mjs <outDir>
import sharp from "sharp";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const out = process.argv[2];
mkdirSync(out, { recursive: true });
const SHOTS = [["R001_A_t1800_photo1914", "R001_A_t1800"], ["R002_B_t1800_photo1914", "R002_B_t1800"], ["R003_B_t1800_photo1914", "R003_B_t1800"],
  ["R004_B_t1800_photo1914", "R004_B_t1800"], ["R108_A_t1800_photo1914", "R108_A_t1800"], ["R110_B_t1800_photo1914", "R110_B_t1800"],
  ["R111_B_t1800_photo1914", "R111_B_t1800"], ["R112_B_t1800_photo1914", "R112_B_t1800"], ["W02_A_t1800_colour", "W02_A_t1800"], ["W10_B_t1800_colour", "W10_B_t1800"]];
const M = "build/lp28/main", B = "build/lp28/branch";
const report = {};
async function raw(f) { const { data, info } = await sharp(f).removeAlpha().raw().toBuffer({ resolveWithObject: true }); return { data, info }; }
for (const [name, who] of SHOTS) {
  const a = `${M}/${name}.png`, b = `${B}/${name}.png`;
  const A = await raw(a), Bb = await raw(b);
  const { width: w, height: h } = A.info;
  const q = [0, 0, 0, 0], q8 = [0, 0, 0, 0];
  let n = 0, n8 = 0, minX = w, minY = h, maxX = -1, maxY = -1, maxD = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 3;
    const d = Math.max(Math.abs(A.data[i] - Bb.data[i]), Math.abs(A.data[i + 1] - Bb.data[i + 1]), Math.abs(A.data[i + 2] - Bb.data[i + 2]));
    if (d > maxD) maxD = d;
    if (d > 0) { n++; q[Math.min(3, Math.floor((4 * y) / h))]++; if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
    if (d > 8) { n8++; q8[Math.min(3, Math.floor((4 * y) / h))]++; }
  }
  const sa = JSON.parse(readFileSync(`${M}/${name}.json`, "utf8")), sb = JSON.parse(readFileSync(`${B}/${name}.json`, "utf8"));
  const wa = JSON.parse(readFileSync(`${M}/who/${who}.who.json`, "utf8")).men;
  const wb = JSON.parse(readFileSync(`${B}/who/${who}.who.json`, "utf8")).men;
  const ma = new Map(wa.map((m) => [m.id, JSON.stringify(m)])), mb = new Map(wb.map((m) => [m.id, JSON.stringify(m)]));
  report[name] = {
    size: [w, h], changedPx: n, changedPxByQuarterTopToBottom: q, changedPxOver8: n8, over8ByQuarter: q8, maxGreyDiff: maxD, bbox: n ? [minX, minY, maxX, maxY] : null,
    exposure: { main: sa.lighting.exposure, branch: sb.lighting.exposure },
    shadowLum: sa.lighting.photo ? { main: sa.lighting.photo.shadowLum, branch: sb.lighting.photo.shadowLum } : null,
    stateHash: { main: sa.stateHash, branch: sb.stateHash },
    bake: { main: [sa.lighting.bake.status, sa.lighting.bgBake.status], branch: [sb.lighting.bake.status, sb.lighting.bgBake.status] },
    drawCalls: { main: sa.renderer.drawCalls, branch: sb.renderer.drawCalls }, triangles: { main: sa.renderer.triangles, branch: sb.renderer.triangles },
    men: { main: wa.length, branch: wb.length, idsChangedOrMissing: [...ma.keys()].filter((k) => mb.get(k) !== ma.get(k)), idsOnlyOnBranch: [...mb.keys()].filter((k) => !ma.has(k)) },
  };
  const W = name.startsWith("W") ? 960 : 800;
  const half = async (f) => sharp(f).resize({ width: W }).toBuffer();
  const hh = Math.round((h * W) / w);
  await sharp({ create: { width: 2 * W + 8, height: hh, channels: 3, background: "#000" } })
    .composite([{ input: await half(a), left: 0, top: 0 }, { input: await half(b), left: W + 8, top: 0 }])
    .jpeg({ quality: 85 }).toFile(`${out}/${name}_main_left_branch_right.jpg`);
}
const PLATES = { R004: ["docs/reference/photos/S001_leaf133_magneto-line-middle-and-east-end.jpg", [142, 840, 678, 358]], R112: ["docs/reference/photos/S001_leaf130_piston-rod-north-bench-two-views.jpg", [98, 751, 754, 506]] };
const REGION = { R004: [0.0, 0.0, 0.6, 0.3], R112: [0.3, 0.0, 1.0, 0.45] };
for (const [cam, [file, c]] of Object.entries(PLATES)) {
  const name = `${cam}_B_t1800_photo1914`;
  const a = `${M}/${name}.png`, b = `${B}/${name}.png`;
  const meta = await sharp(a).metadata();
  const plate = await sharp(file).extract({ left: c[0], top: c[1], width: c[2], height: c[3] }).resize({ width: meta.width, height: meta.height, fit: "fill" }).toBuffer();
  for (const [tag, box, Wd] of [["full", [0, 0, 1, 1], 640], ["region", REGION[cam], 640]]) {
    const ex = { left: Math.round(box[0] * meta.width), top: Math.round(box[1] * meta.height), width: Math.round((box[2] - box[0]) * meta.width), height: Math.round((box[3] - box[1]) * meta.height) };
    const pieces = await Promise.all([plate, a, b].map((f) => sharp(f).extract(ex).resize({ width: Wd }).toBuffer({ resolveWithObject: true })));
    const hh = pieces[0].info.height;
    await sharp({ create: { width: 3 * Wd + 16, height: hh, channels: 3, background: "#000" } })
      .composite(pieces.map((p, k) => ({ input: p.data, left: k * (Wd + 8), top: 0 })))
      .jpeg({ quality: 88 }).toFile(`${out}/${cam}_${tag}_plate_main_branch.jpg`);
  }
}
writeFileSync(`${out}/compare.json`, JSON.stringify(report, null, 1));
for (const [k, v] of Object.entries(report)) console.log(k, "| changed", v.changedPx, "by quarter", v.changedPxByQuarterTopToBottom.join("/"), "| >8", v.changedPxOver8, v.over8ByQuarter.join("/"), "| max", v.maxGreyDiff, "| exposure", v.exposure.main.toFixed(2), "->", v.exposure.branch.toFixed(2), "| draws", v.drawCalls.main, "->", v.drawCalls.branch, "| bake", v.bake.branch.join(","), "| men", v.men.main, v.men.branch, "changed", JSON.stringify(v.men.idsChangedOrMissing), "only branch", JSON.stringify(v.men.idsOnlyOnBranch));
