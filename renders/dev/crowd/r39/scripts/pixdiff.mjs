// crowd r39b: exact pixel comparison of two plate folders (same file names): differing pixels, max channel delta.
//   node pixdiff.mjs <dirA> <dirB>
import sharp from 'sharp';
import { readdirSync } from 'node:fs';
const [A, B] = process.argv.slice(2);
for (const f of readdirSync(A).filter((x) => x.endsWith('.png')).sort()) {
  const a = await sharp(`${A}/${f}`).raw().toBuffer({ resolveWithObject: true });
  let b;
  try { b = await sharp(`${B}/${f}`).raw().toBuffer({ resolveWithObject: true }); } catch { console.log(`${f} missing in B`); continue; }
  if (a.info.width !== b.info.width || a.info.height !== b.info.height) { console.log(`${f} size differs`); continue; }
  const c = a.info.channels; let n = 0, mx = 0;
  for (let i = 0; i < a.data.length; i += c) { let d = 0; for (let k = 0; k < 3; k++) d = Math.max(d, Math.abs(a.data[i + k] - b.data[i + k])); if (d) { n++; if (d > mx) mx = d; } }
  console.log(`${f} differing px ${n} of ${a.info.width * a.info.height}, max delta ${mx}${n === 0 ? '  IDENTICAL' : ''}`);
}
