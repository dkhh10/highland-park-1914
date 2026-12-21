// main vs branch: share of pixels whose luma differs by > 2 and > 8 levels.  node pixdiff.mjs <dir with main/ and branch/>
import sharp from 'sharp';
const R = process.argv[2];
for (const v of 'R001_A R002_B R003_B R004_B R108_A R110_B R111_B R112_B'.split(' ')) {
  const g = (s) => sharp(`${R}/${s}/${v}.png`).greyscale().raw().toBuffer({ resolveWithObject: true });
  const [a, b] = [await g('main'), await g('branch')];
  let n2 = 0, n8 = 0, mx = 0;
  for (let i = 0; i < a.data.length; i++) { const d = Math.abs(a.data[i] - b.data[i]); if (d > 2) n2++; if (d > 8) n8++; if (d > mx) mx = d; }
  const N = a.data.length;
  console.log(`${v} ${a.info.width}x${a.info.height}: >2 levels ${(100 * n2 / N).toFixed(2)} %, >8 levels ${(100 * n8 / N).toFixed(2)} %, max ${mx}`);
}
