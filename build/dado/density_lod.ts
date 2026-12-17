// Texel density per asset LOD of TEXCOORD_1 (environment pass dado-uv2, resume): per triangle
// d = atlasPx * sqrt(uvArea / area) texels per metre (what the surface actually reads, borrowers
// included); area-weighted p10 ("min"), median and the area-weighted overall value
// atlasPx * sqrt(sum uvArea / sum area). One JSON line per asset LOD.
//   npx tsx build/dado/density_lod.ts <rootDir> > out.jsonl
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { lodNodes, nodeTris, type Tri } from '../../world/tools/lod_uv2';

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const dir = process.argv[2];
const man = JSON.parse(readFileSync(join(dir, 'assets/manifest.json'), 'utf8')).assets as any[];
const FLOOR = new Set(['mat.env.wood_block', 'mat.env.wood_plank', 'mat.env.concrete']);
function wq(ds: [number, number][], q: number) {
  const s = ds.filter((x) => x[1] > 0).sort((a, b) => a[0] - b[0]);
  const tot = s.reduce((a, x) => a + x[1], 0);
  let acc = 0;
  for (const [d, w] of s) { acc += w; if (acc >= q * tot) return d; }
  return s.length ? s[s.length - 1][0] : 0;
}
for (const a of man) {
  if (!a.lightmapUV2) continue;
  const doc = await io.read(join(dir, a.file));
  const lods = new Map<number, Tri[]>();
  for (const [k, n] of lodNodes(doc)) lods.set(k, nodeTris(n));
  if (!lods.size) {
    const t: Tri[] = [];
    for (const n of doc.getRoot().listNodes()) if (n.getMesh()) t.push(...nodeTris(n));
    lods.set(0, t);
  }
  const px = a.lightmapUV2.atlasPx;
  for (const [lod, tris0] of [...lods].sort((x, y) => x[0] - y[0])) {
    let tris = tris0;
    if (a.id === 'env.bldg.shop_se.shell') tris = tris.filter((t) => !(FLOOR.has(t.mat) && t.n[1] > 0.99));
    const ds: [number, number][] = tris.map((t) => [t.area > 0 ? px * Math.sqrt(t.uvArea / t.area) : 0, t.area]);
    const A = tris.reduce((s, t) => s + t.area, 0), U = tris.reduce((s, t) => s + t.uvArea, 0);
    console.log(JSON.stringify({ id: a.id, lod, px, tris: tris.length, gen: (a.generator || '').split('/').pop(), tpm: a.lightmapUV2.texelsPerMetre,
      p10: +wq(ds, 0.1).toFixed(3), median: +wq(ds, 0.5).toFixed(3), overall: A > 0 ? +(px * Math.sqrt(U / A)).toFixed(3) : 0, file: a.file }));
  }
}
