// Scratch (machinery pass 29, after machinery pass 28's compare.mjs): pairs (main left, branch right), changed pixels
// by frame quarter, exposure main against branch (render sidecars), bake status from the sidecars, three-way strips
// (plate, main, branch) for R004 and R112, and the per-man record comparison by id (tools/who.ts dumps).
//   node build/pass29/compare.mjs <outDir>
import sharp from "sharp";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const out = process.argv[2];
mkdirSync(out, { recursive: true });
const P = [["R001", "A", "photo1914"], ["R002", "B", "photo1914"], ["R003", "B", "photo1914"], ["R004", "B", "photo1914"], ["R108", "A", "photo1914"], ["R110", "B", "photo1914"], ["R111", "B", "photo1914"], ["R112", "B", "photo1914"], ["W06", "B", "colour"]];
const W = 800;
const report = {};
async function raw(f) { const { data, info } = await sharp(f).removeAlpha().raw().toBuffer({ resolveWithObject: true }); return { data, info }; }
const side = (f) => JSON.parse(readFileSync(f.replace(/\.png$/, ".json"), "utf8"));
for (const [cam, st, mode] of P) {
  const name = `${cam}_${st}_t1800_${mode}`;
  const a = `build/pass29/main/${name}.png`, b = `build/pass29/branch/${name}.png`;
  const A = await raw(a), B = await raw(b);
  const { width: w, height: h } = A.info;
  const q = [0, 0, 0, 0], q8 = [0, 0, 0, 0];
  let n = 0, n8 = 0, minX = w, minY = h, maxX = -1, maxY = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 3;
    const d = Math.max(Math.abs(A.data[i] - B.data[i]), Math.abs(A.data[i + 1] - B.data[i + 1]), Math.abs(A.data[i + 2] - B.data[i + 2]));
    if (d > 0) { n++; q[Math.min(3, Math.floor((4 * y) / h))]++; if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
    if (d > 8) { n8++; q8[Math.min(3, Math.floor((4 * y) / h))]++; }
  }
  const sa = side(a), sb = side(b);
  const bake = (s) => ({ env: s.lighting?.bake?.status ?? s.lighting?.envBake?.status ?? null, bg: s.lighting?.bgBake?.status ?? null, bgReasons: s.lighting?.bgBake?.reasons ?? null, bgPlacements: s.lighting?.bgBake?.placements ?? null });
  const who = (l) => `build/pass29/${l}/who/${cam}_${st}_t1800.who.json`;
  const wa = JSON.parse(readFileSync(who("main"), "utf8")).men, wb = JSON.parse(readFileSync(who("branch"), "utf8")).men;
  const ma = new Map(wa.map((m) => [m.id, JSON.stringify(m)])), mb = new Map(wb.map((m) => [m.id, JSON.stringify(m)]));
  const changed = [...ma.keys()].filter((k) => mb.get(k) !== ma.get(k));
  const onlyB = [...mb.keys()].filter((k) => !ma.has(k));
  report[cam] = { size: [w, h], pxTotal: w * h, changedPx: n, changedPxByQuarterTopToBottom: q, changedPxOver8: n8, over8ByQuarter: q8, bbox: n ? [minX, minY, maxX, maxY] : null,
    exposure: { main: sa.lighting?.exposure ?? null, branch: sb.lighting?.exposure ?? null }, bake: { main: bake(sa), branch: bake(sb) }, stateHash: { main: sa.stateHash, branch: sb.stateHash },
    men: { main: wa.length, branch: wb.length, idsChangedOrMissing: changed, idsOnlyOnBranch: onlyB } };
  const hh = Math.round((h * W) / w);
  const half = async (f) => sharp(f).resize({ width: W }).toBuffer();
  await sharp({ create: { width: 2 * W + 8, height: hh, channels: 3, background: "#000" } })
    .composite([{ input: await half(a), left: 0, top: 0 }, { input: await half(b), left: W + 8, top: 0 }])
    .jpeg({ quality: 85 }).toFile(`${out}/${name}_main_left_branch_right.jpg`);
}
// three-way strips (plate, main, branch): full frame and the member's region
const PLATES = { R004: ["docs/reference/photos/S001_leaf133_magneto-line-middle-and-east-end.jpg", [142, 840, 678, 358]], R112: ["docs/reference/photos/S001_leaf130_piston-rod-north-bench-two-views.jpg", [98, 751, 754, 506]] };
const REGION = { R004: [0.0, 0.0, 0.6, 0.45], R112: [0.5, 0.0, 1.0, 0.32] };
// the new pieces: R004 around the drop (u 290-410, v 20-170) and the cap (u 0-80, v 0-40); R112 around the post (u 420-520, v 0-140)
const PIECES = { R004: [["drop", [290 / 678, 20 / 358, 410 / 678, 170 / 358]], ["cap", [0, 0, 80 / 678, 40 / 358]]], R112: [["post", [420 / 754, 0, 520 / 754, 140 / 506]]] };
for (const [cam, [file, c]] of Object.entries(PLATES)) {
  const name = `${cam}_B_t1800_photo1914`;
  const a = `build/pass29/main/${name}.png`, b = `build/pass29/branch/${name}.png`;
  const meta = await sharp(a).metadata();
  const plate = await sharp(file).extract({ left: c[0], top: c[1], width: c[2], height: c[3] }).resize({ width: meta.width, height: meta.height, fit: "fill" }).toBuffer();
  for (const [tag, box, Wd] of [["full", [0, 0, 1, 1], 640], ["region", REGION[cam], 640], ...PIECES[cam].map(([t, b]) => [t, b, 400])]) {
    const ex = { left: Math.round(box[0] * meta.width), top: Math.round(box[1] * meta.height), width: Math.round((box[2] - box[0]) * meta.width), height: Math.round((box[3] - box[1]) * meta.height) };
    const pieces = await Promise.all([plate, a, b].map((f) => sharp(f).extract(ex).resize({ width: Wd }).toBuffer({ resolveWithObject: true })));
    const hh = pieces[0].info.height;
    await sharp({ create: { width: 3 * Wd + 16, height: hh, channels: 3, background: "#000" } })
      .composite(pieces.map((p, k) => ({ input: p.data, left: k * (Wd + 8), top: 0 })))
      .jpeg({ quality: 88 }).toFile(`${out}/${cam}_${tag}_plate_main_branch.jpg`);
  }
}
writeFileSync(`${out}/compare.json`, JSON.stringify(report, null, 1));
for (const [k, v] of Object.entries(report)) console.log(k, "changed", v.changedPx, `(${(100 * v.changedPx / v.pxTotal).toFixed(3)} %)`, "by quarter", v.changedPxByQuarterTopToBottom.join("/"), ">8:", v.changedPxOver8, v.over8ByQuarter.join("/"), "bbox", JSON.stringify(v.bbox), "exposure", v.exposure.main?.toFixed(2), v.exposure.branch?.toFixed(2), "bake", JSON.stringify(v.bake.branch.env), JSON.stringify(v.bake.branch.bg), JSON.stringify(v.bake.branch.bgPlacements), "men", v.men.main, v.men.branch, "changed ids", v.men.idsChangedOrMissing.length, "only branch", v.men.idsOnlyOnBranch.length);
