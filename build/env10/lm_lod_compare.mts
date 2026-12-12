// Environment pass 10: baked AO (atlas alpha) and encoded light read through each LOD's TEXCOORD_1,
// per (material, facing) group, area-weighted over 4 sample points per triangle and over every
// instance of the instance atlas (assets/light/shop_se.lightmap.json). Generalises
// build/bake14/pier_uv_ao.mts (which samples triangle centroids of the pier fronts only).
//   npx tsx <repo>/build/env10/lm_lod_compare.mts [minGroupM2]     (cwd = a tree with assets/)
import { readFileSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import { lodNodes, nodeTris } from '../../world/tools/lod_uv2.ts';

const minArea = +(process.argv[2] ?? 1);
const meta = JSON.parse(readFileSync('assets/light/shop_se.lightmap.json', 'utf8'));
const { data, info } = await sharp(meta.atlases.inst.file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const sample = (u: number, v: number) => {
  const x = Math.min(info.width - 1, Math.max(0, Math.floor(u * info.width))), y = Math.min(info.height - 1, Math.max(0, Math.floor(v * info.height)));
  const i = (y * info.width + x) * 4;
  return [data[i + 3] / 255, (data[i] + data[i + 1] + data[i + 2]) / 3 / 255];
};
const S = [[1 / 3, 1 / 3, 1 / 3], [0.6, 0.2, 0.2], [0.2, 0.6, 0.2], [0.2, 0.2, 0.6]];
let worst = 0;
for (const [id, inst] of Object.entries<any>(meta.instances)) {
  if (inst.atlas !== 'inst') continue;
  const doc = await io.read(`assets/env/${id}.glb`);
  const per: Record<string, Record<number, { a: number; ao: number; enc: number }>> = {};
  for (const [lod, node] of lodNodes(doc)) {
    for (const t of nodeTris(node)) {
      const ax = t.n.map(Math.abs), k = ax.indexOf(Math.max(...ax));
      const key = `${t.mat} ${'xyz'[k]}${t.n[k] >= 0 ? '+' : '-'}`;
      const g = ((per[key] ??= {})[lod] ??= { a: 0, ao: 0, enc: 0 });
      for (const st of inst.lightmapST as number[][]) for (const s of S) {
        const u = s[0] * t.uv[0][0] + s[1] * t.uv[1][0] + s[2] * t.uv[2][0], v = s[0] * t.uv[0][1] + s[1] * t.uv[1][1] + s[2] * t.uv[2][1];
        const [ao, enc] = sample(u * st[0] + st[2], v * st[1] + st[3]);
        const w = t.area / S.length;
        g.a += w; g.ao += w * ao; g.enc += w * enc;
      }
    }
  }
  for (const [key, lods] of Object.entries(per)) {
    const l0 = lods[0];
    if (!l0 || l0.a / inst.lightmapST.length < minArea) continue;
    const cells = Object.entries(lods).sort().map(([l, g]) => `lod${l} AO ${(g.ao / g.a).toFixed(3)} enc ${(g.enc / g.a).toFixed(3)}`);
    const d = Math.max(...Object.values(lods).map((g) => Math.abs(g.ao / g.a - l0.ao / l0.a)));
    worst = Math.max(worst, d);
    console.log(`${id.padEnd(30)} ${key.padEnd(28)} ${(l0.a / inst.lightmapST.length).toFixed(2).padStart(7)} m2  ${cells.join('  ')}  max|dAO| ${d.toFixed(3)}`);
  }
}
console.log(`worst |mean AO through a lower LOD - through lod0| over groups >= ${minArea} m2: ${worst.toFixed(3)}`);
