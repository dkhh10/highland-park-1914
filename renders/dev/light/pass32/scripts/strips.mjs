// Three-way strips (plate | main | branch) for the scored plates, and main/branch pairs for the
// tour, plus changed-pixel counts (any channel differs; and by more than 8 levels).
//   node build/p31/strips.mjs <mainDir> <branchDir> <outDir>
import sharp from "sharp";
import { readFileSync, mkdirSync, existsSync, writeFileSync } from "node:fs";
const [mainDir, brDir, outDir] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const plates = [["R001", "A"], ["R002", "B"], ["R003", "B"], ["R004", "B"], ["R108", "A"], ["R110", "B"], ["R111", "B"], ["R112", "B"]];
const H = 560, GAP = 6;
async function diff(a, b) {
  const A = await sharp(a).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const B = await sharp(b).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let any = 0, big = 0, sumAbs = 0;
  const n = A.info.width * A.info.height, c = A.info.channels;
  for (let i = 0; i < n; i++) {
    let m = 0;
    for (let k = 0; k < 3; k++) m = Math.max(m, Math.abs(A.data[i * c + k] - B.data[i * c + k]));
    if (m > 0) any++;
    if (m > 8) big++;
    sumAbs += m;
  }
  return { pixels: n, changed: any, changedOver8: big, meanMaxAbs: +(sumAbs / n).toFixed(3) };
}
async function scaled(f, h) { return sharp(f).resize({ height: h }).png().toBuffer({ resolveWithObject: true }); }
const out = {};
for (const [id, st] of plates) {
  const name = `${id}_${st}_t1800_photo1914.png`;
  const m = `${mainDir}/${name}`, b = `${brDir}/${name}`;
  if (!existsSync(m) || !existsSync(b)) continue;
  const cf = JSON.parse(readFileSync(`world/cameras/${id}.json`, "utf8"));
  const [l, t, w, h] = cf.photoCrop;
  const P = await sharp(cf.photoFile).extract({ left: l, top: t, width: w, height: h }).resize({ height: H }).png().toBuffer({ resolveWithObject: true });
  const M = await scaled(m, H), B = await scaled(b, H);
  const same = mainDir === brDir; const W = P.info.width + M.info.width + (same ? 0 : B.info.width + GAP) + GAP;
  await sharp({ create: { width: W, height: H, channels: 3, background: "#000" } })
    .composite([{ input: P.data, left: 0, top: 0 }, { input: M.data, left: P.info.width + GAP, top: 0 }, ...(same ? [] : [{ input: B.data, left: P.info.width + M.info.width + 2 * GAP, top: 0 }])])
    .jpeg({ quality: 88 }).toFile(`${outDir}/strip_${id}_plate_main_branch.jpg`);
  out[id] = await diff(m, b);
  console.log(id, JSON.stringify(out[id]));
}
for (const w of ["W02_A", "W04_A", "W05_A", "W08_B"]) {
  const name = `${w}_t1800_colour.png`;
  const m = `${mainDir}/tour/${name}`, b = `${brDir}/tour/${name}`;
  if (!existsSync(m) || !existsSync(b)) continue;
  const M = await scaled(m, 720), B = await scaled(b, 720);
  await sharp({ create: { width: M.info.width * 2 + GAP, height: 720, channels: 3, background: "#000" } })
    .composite([{ input: M.data, left: 0, top: 0 }, { input: B.data, left: M.info.width + GAP, top: 0 }])
    .jpeg({ quality: 88 }).toFile(`${outDir}/pair_${w}_colour_main_left_branch_right.jpg`);
  out[w] = await diff(m, b);
  console.log(w, JSON.stringify(out[w]));
}
for (const c of ["R004_B", "R111_B", "R112_B", "R108_A"]) {
  const name = `${c}_t1800_colour.png`;
  const m = `${mainDir}/colour/${name}`, b = `${brDir}/colour/${name}`;
  if (!existsSync(m) || !existsSync(b)) continue;
  out[c + "_colour"] = await diff(m, b);
  console.log(c, "colour", JSON.stringify(out[c + "_colour"]));
}
writeFileSync(`${outDir}/changed_pixels.json`, JSON.stringify(out, null, 1) + "\n");
