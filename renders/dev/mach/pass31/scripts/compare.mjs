// Scratch (machinery pass 31, after machinery pass 29's compare.mjs): pairs (main left, branch right), changed pixels
// by frame quarter, exposure main against branch (render sidecars), bake status from the sidecars, and the per-man
// record comparison by id (tools/who.ts dumps).
//   node build/pass31/compare.mjs <outDir>
import sharp from "sharp";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const out = process.argv[2];
mkdirSync(out, { recursive: true });
const P = [["R001", "A", "photo1914"], ["R002", "B", "photo1914"], ["R003", "B", "photo1914"], ["R004", "B", "photo1914"], ["R108", "A", "photo1914"], ["R110", "B", "photo1914"], ["R111", "B", "photo1914"], ["R112", "B", "photo1914"], ["W04", "A", "colour"], ["W08", "B", "colour"]];
const report = {};
async function raw(f) { const { data, info } = await sharp(f).removeAlpha().raw().toBuffer({ resolveWithObject: true }); return { data, info }; }
const side = (f) => JSON.parse(readFileSync(f.replace(/\.png$/, ".json"), "utf8"));
for (const [cam, st, mode] of P) {
  const name = `${cam}_${st}_t1800_${mode}`;
  const a = `build/pass31/main/${name}.png`, b = `build/pass31/branch/${name}.png`;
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
  const whoName = mode === "colour" ? `${cam}_${st}_t1800` : `${cam}_${st}_t1800`;
  const who = (l) => `build/pass31/${l}/who/${whoName}.who.json`;
  const wa = JSON.parse(readFileSync(who("main"), "utf8")).men, wb = JSON.parse(readFileSync(who("branch"), "utf8")).men;
  const ma = new Map(wa.map((m) => [m.id, JSON.stringify(m)])), mb = new Map(wb.map((m) => [m.id, JSON.stringify(m)]));
  const changed = [...ma.keys()].filter((k) => mb.get(k) !== ma.get(k));
  const onlyB = [...mb.keys()].filter((k) => !ma.has(k));
  report[cam] = { size: [w, h], pxTotal: w * h, changedPx: n, changedPxByQuarterTopToBottom: q, changedPxOver8: n8, over8ByQuarter: q8, bbox: n ? [minX, minY, maxX, maxY] : null,
    exposure: { main: sa.lighting?.exposure ?? null, branch: sb.lighting?.exposure ?? null }, bake: { main: bake(sa), branch: bake(sb) }, stateHash: { main: sa.stateHash, branch: sb.stateHash },
    drawCalls: { main: sa.renderer?.drawCalls ?? null, branch: sb.renderer?.drawCalls ?? null }, triangles: { main: sa.renderer?.triangles ?? null, branch: sb.renderer?.triangles ?? null },
    men: { main: wa.length, branch: wb.length, idsChangedOrMissing: changed, idsOnlyOnBranch: onlyB } };
  const W = mode === "colour" ? 1280 : 800;
  const hh = Math.round((h * W) / w);
  const half = async (f) => sharp(f).removeAlpha().resize({ width: W }).toBuffer();
  await sharp({ create: { width: 2 * W + 8, height: hh, channels: 3, background: "#000" } })
    .composite([{ input: await half(a), left: 0, top: 0 }, { input: await half(b), left: W + 8, top: 0 }])
    .jpeg({ quality: 85 }).toFile(`${out}/${name}_main_left_branch_right.jpg`);
}
writeFileSync(`${out}/compare.json`, JSON.stringify(report, null, 1));
for (const [k, v] of Object.entries(report)) console.log(k, "changed", v.changedPx, `(${((100 * v.changedPx) / v.pxTotal).toFixed(3)} %)`, "by quarter", v.changedPxByQuarterTopToBottom.join("/"), ">8:", v.changedPxOver8, "bbox", JSON.stringify(v.bbox), "exposure", v.exposure.main?.toFixed?.(3), v.exposure.branch?.toFixed?.(3), "bake env/bg", v.bake.branch.env, v.bake.branch.bg, "bgPl", JSON.stringify(v.bake.branch.bgPlacements), "state", v.stateHash.main === v.stateHash.branch ? "same" : "DIFF", "draws", v.drawCalls.main, v.drawCalls.branch, "men", v.men.main, v.men.branch, "changed ids", v.men.idsChangedOrMissing.length, "only branch", v.men.idsOnlyOnBranch.length);
