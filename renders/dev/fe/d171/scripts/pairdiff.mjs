// D171 a: before/after pair and pixel difference per plate.
//   node pairdiff.mjs <beforeDir> <afterDir> <outDir> [noiseDir]
// For each PNG name present in both dirs: writes <outDir>/<name>_pair.png (before | after, full size)
// and <outDir>/<name>_diff.png (|after - before| grey, x8, clipped), and prints per plate: share of
// pixels differing by more than 0, 2, 5 and 10 grey levels (max over RGB), mean absolute difference,
// max difference. With noiseDir (a second render of the before build), the same figures for
// before vs noiseDir: the render-to-render noise floor.
import sharp from 'sharp';
import { readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [bDir, aDir, outDir, nDir] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const raw = async (f) => {
  const { data, info } = await sharp(f).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height };
};
function stats(A, B) {
  if (A.w !== B.w || A.h !== B.h) return { sizeMismatch: true };
  const n = A.w * A.h;
  const th = [0, 2, 5, 10];
  const cnt = th.map(() => 0);
  let sum = 0, mx = 0;
  const diff = Buffer.alloc(n);
  for (let i = 0; i < n; i++) {
    const d = Math.max(Math.abs(A.data[3 * i] - B.data[3 * i]), Math.abs(A.data[3 * i + 1] - B.data[3 * i + 1]), Math.abs(A.data[3 * i + 2] - B.data[3 * i + 2]));
    sum += d;
    if (d > mx) mx = d;
    for (let k = 0; k < th.length; k++) if (d > th[k]) cnt[k]++;
    diff[i] = Math.min(255, d * 8);
  }
  const pct = (c) => +((100 * c) / n).toFixed(4);
  return { pctOver0: pct(cnt[0]), pctOver2: pct(cnt[1]), pctOver5: pct(cnt[2]), pctOver10: pct(cnt[3]), meanAbs: +(sum / n).toFixed(4), max: mx, diff, w: A.w, h: A.h };
}
const rows = [];
for (const f of readdirSync(bDir).filter((x) => x.endsWith('.png')).sort()) {
  let A, B;
  try { A = await raw(join(bDir, f)); B = await raw(join(aDir, f)); } catch { continue; }
  const s = stats(A, B);
  const name = f.replace(/\.png$/, '');
  if (!s.sizeMismatch) {
    await sharp(s.diff, { raw: { width: s.w, height: s.h, channels: 1 } }).png().toFile(join(outDir, `${name}_diff.png`));
    const gap = 16;
    await sharp({ create: { width: 2 * A.w + gap, height: A.h, channels: 3, background: '#000' } })
      .composite([{ input: join(bDir, f), left: 0, top: 0 }, { input: join(aDir, f), left: A.w + gap, top: 0 }])
      .png().toFile(join(outDir, `${name}_pair.png`));
  }
  let noise = null;
  if (nDir) { try { const N = await raw(join(nDir, f)); const ns = stats(A, N); delete ns.diff; noise = ns; } catch { /* none */ } }
  delete s.diff;
  rows.push({ plate: name, beforeVsAfter: s, noiseBeforeVsBefore2: noise });
}
writeFileSync(join(outDir, 'pixel_diff.json'), JSON.stringify(rows, null, 1));
for (const r of rows) console.log(r.plate.padEnd(28), JSON.stringify(r.beforeVsAfter), r.noiseBeforeVsBefore2 ? 'noise ' + JSON.stringify(r.noiseBeforeVsBefore2) : '');
