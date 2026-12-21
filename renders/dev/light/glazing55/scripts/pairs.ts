// light-glazing55 (copied from season54): D137 pairs (left L, right R) and plain numbers of the plates.
//   npx tsx renders/dev/light/glazing55/scripts/pairs.ts main depth49   (reads renders/dev/light/glazing55/{L,R}/<view>.png; meanMain = left, meanBranch = right)
import { readdirSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
const D = "renders/dev/light/glazing55";
const [L, R] = [process.argv[2], process.argv[3]]; // left, right: main, branch
const P = `pairs_${L}_${R}`;
mkdirSync(join(D, P), { recursive: true });
const res: Record<string, unknown> = {};
for (const f of readdirSync(join(D, R)).filter((x) => x.endsWith(".png")).sort()) {
  const v = f.slice(0, -4);
  const load = async (k: string) => sharp(join(D, k, f)).removeAlpha().greyscale().raw().toBuffer({ resolveWithObject: true });
  const a = await load(L), b = await load(R);
  const { width: W, height: H } = a.info;
  if (W !== b.info.width || H !== b.info.height) throw new Error(`${v}: sizes differ`);
  let sa = 0, sb = 0, over10 = 0, blkA = 0, blkB = 0, cA = 0, cB = 0, nc = 0;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x, pa = a.data[i], pb = b.data[i];
      sa += pa; sb += pb;
      if (Math.abs(pa - pb) > 10) over10++;
      if (pa < 13) blkA++;
      if (pb < 13) blkB++;
      if ((x < W * 0.1 || x > W * 0.9) && (y < H * 0.1 || y > H * 0.9)) { cA += pa; cB += pb; nc++; }
    }
  const n = W * H;
  res[v] = { size: [W, H], meanMain: +(sa / n).toFixed(2), meanBranch: +(sb / n).toFixed(2), pctDiffOver10: +((100 * over10) / n).toFixed(2),
    pctBelow13Main: +((100 * blkA) / n).toFixed(2), pctBelow13Branch: +((100 * blkB) / n).toFixed(2), cornerMeanMain: +(cA / nc).toFixed(2), cornerMeanBranch: +(cB / nc).toFixed(2) };
  const w = 1000, h = Math.round((w * H) / W);
  const ra = await sharp(join(D, L, f)).resize(w, h).png().toBuffer();
  const rb = await sharp(join(D, R, f)).resize(w, h).png().toBuffer();
  await sharp({ create: { width: 2 * w + 8, height: h, channels: 3, background: "#ffffff" } }).composite([{ input: ra, left: 0, top: 0 }, { input: rb, left: w + 8, top: 0 }]).jpeg({ quality: 88 }).toFile(join(D, P, `${v}.jpg`));
  console.log(v, JSON.stringify(res[v]));
}
writeFileSync(join(D, P, "pairs.json"), JSON.stringify(res, null, 1));
