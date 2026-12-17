// Light pass 35c: does the UV2 the bake used (raw build_env export of the bake process, build/assets/env) equal
// the shipped asset's UV2? Per lod0 triangle matched by its corner positions (1 mm), the largest corner
// TEXCOORD_1 difference in layout texels (x px). npx tsx uv1_match.ts <rawDir> <shippedDir> <px> file.glb ...
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { lodNodes, nodeTris } from '../../../../../world/tools/lod_uv2';
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const [rawDir, shipDir, pxs, ...files] = process.argv.slice(2);
const px = +pxs;
const k = (p: number[]) => p.map((v) => Math.round(v * 1000)).join(',');
for (const f of files) {
  const out: any = { file: f };
  for (const lod of [0, 1, 2]) {
    const tr = async (dir: string) => nodeTris(lodNodes(await io.read(join(dir, f))).get(lod)!);
    const A = await tr(rawDir), B = await tr(shipDir);
    const mapA = new Map<string, number[][]>();
    for (const t of A) {
      const ks = t.p.map(k);
      ks.forEach((kk, i) => mapA.set([ks[i], ks[(i + 1) % 3], ks[(i + 2) % 3]].join('|'), [t.uv[i], t.uv[(i + 1) % 3], t.uv[(i + 2) % 3]]));
    }
    let matched = 0, miss = 0, over1 = 0, maxd = 0, area1 = 0, areaAll = 0;
    for (const t of B) {
      const ks = t.p.map(k);
      let ua = mapA.get(ks.join('|'));
      areaAll += t.area;
      if (!ua) {
        // tolerant: the raw triangle with every corner within 5 mm (quantized positions in the shipped file)
        const c = (q: number[][]) => [0, 1, 2].map((j) => (q[0][j] + q[1][j] + q[2][j]) / 3);
        const ct = c(t.p);
        let best: any = null, bd = 0.005;
        for (const a of A) {
          const ca = c(a.p);
          if (Math.hypot(ca[0] - ct[0], ca[1] - ct[1], ca[2] - ct[2]) > bd) continue;
          const perm = t.p.map((q) => a.p.reduce((bi, r, i) => (Math.hypot(r[0] - q[0], r[1] - q[1], r[2] - q[2]) < Math.hypot(a.p[bi][0] - q[0], a.p[bi][1] - q[1], a.p[bi][2] - q[2]) ? i : bi), 0));
          const err = Math.max(...t.p.map((q, i) => Math.hypot(a.p[perm[i]][0] - q[0], a.p[perm[i]][1] - q[1], a.p[perm[i]][2] - q[2])));
          if (err < bd && new Set(perm).size === 3) { bd = err; best = perm.map((i) => a.uv[i]); }
        }
        ua = best;
      }
      if (!ua) { miss++; continue; }
      matched++;
      let d = 0;
      for (let i = 0; i < 3; i++) d = Math.max(d, Math.hypot(ua[i][0] - t.uv[i][0], ua[i][1] - t.uv[i][1]) * px);
      maxd = Math.max(maxd, d);
      if (d > 1) { over1++; area1 += t.area; }
    }
    out[`lod${lod}`] = { tris: B.length, matched, miss, trisOver1Texel: over1, areaShareOver1Texel: +(area1 / areaAll).toFixed(3), maxTexels: +maxd.toFixed(2) };
  }
  console.log(JSON.stringify(out));
}
