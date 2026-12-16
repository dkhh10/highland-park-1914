// Guard (environment pass dado-uv2, D169 fault 1): no lightmap texel of an environment asset is
// shared by faces that face different ways. Up to this pass build_env.lightmap_pack let a small face
// take the UV of the nearest point on ANY packed face, corner by corner; on env.wall.bay_4storey 681
// of 2,549 texels were shared across facings and the shop-side dado read sky-lit window-head texels
// (45.7 times the path trace at R111). world/tools/uv2_facing.ts measures it, borrowers included;
// world/tools/check_uv2_facing.ts is the command-line check over every asset with a TEXCOORD_1.
// Gated here: the assets the environment builders write (build_env.py, build_johnr.py), and the
// background-layer assets (build_background.py) whose UV2 the shop bake reads (background.assets of
// assets/light/shop_se.lightmap.json; rebuilt in environment pass dado-uv2 part 2). Probe-lit
// background assets and the machinery builders' assets use the same packer and pass once rebuilt.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { beforeAll, describe, expect, it } from 'vitest';
import { lodNodes, nodeTris, type Tri } from '../tools/lod_uv2';
import { auditFacing, claimOf } from '../tools/uv2_facing';

const repo = (p: string) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
type Entry = { id: string; file: string; generator?: string; lightmapUV2?: { atlasPx: number; texelsPerMetre: number } };
const manifest: { assets: Entry[] } = JSON.parse(readFileSync(repo('assets/manifest.json'), 'utf8'));
const bgBaked = new Set(Object.keys(JSON.parse(readFileSync(repo('assets/light/shop_se.lightmap.json'), 'utf8')).background.assets));
const envAssets = manifest.assets.filter((a) => a.lightmapUV2 && (/build_(env|johnr)\.py/.test(a.generator ?? '') || (/build_background\.py/.test(a.generator ?? '') && bgBaked.has(a.id))));
const FLOOR_MATS = new Set(['mat.env.wood_block', 'mat.env.wood_plank', 'mat.env.concrete']);

let io: NodeIO;
beforeAll(async () => {
  await MeshoptDecoder.ready;
  io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
});

const tri = (p: number[][], uv: number[][], n: number[]): Tri => {
  const ux = uv.map((q) => q);
  const uvArea = Math.abs((ux[1][0] - ux[0][0]) * (ux[2][1] - ux[0][1]) - (ux[2][0] - ux[0][0]) * (ux[1][1] - ux[0][1])) / 2;
  const a = [p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]], b = [p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]];
  const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  return { p: p as Tri['p'], uv: uv as Tri['uv'], n, area: Math.hypot(c[0], c[1], c[2]) / 2, uvArea, mat: 'm' };
};

describe('uv2_facing: the measurement', () => {
  it('a triangle claims the texel centres it covers, else the texel under its centroid', () => {
    expect(claimOf([[0, 0], [0.6, 0], [0, 0.6]], 4)).toEqual({ texels: [0, 1, 4], covered: true });
    expect(claimOf([[0.6, 0.6], [0.61, 0.6], [0.6, 0.61]], 4)).toEqual({ texels: [2 * 4 + 2], covered: false });
  });
  it('a borrowing face of another facing on a packed face fails; the same facing passes', () => {
    // packed: a 1 m x 1 m wall facing +y over the whole 8 x 8 rect (8 texels per metre)
    const wall = [
      tri([[0, 0, 0], [1, 0, 0], [1, 0, 1]], [[0, 0], [1, 0], [1, 1]], [0, 1, 0]),
      tri([[0, 0, 0], [1, 0, 1], [0, 0, 1]], [[0, 0], [1, 1], [0, 1]], [0, 1, 0]),
    ];
    // borrower: a 1 m x 0.05 m sill top (facing +z) squashed onto the wall's UV (half length, flat)
    const sillUp = tri([[0, 0, 1], [1, 0, 1], [1, 0.05, 1]], [[0.3, 0.3], [0.7, 0.3], [0.7, 0.301]], [0, 0, 1]);
    const sillFront = tri([[0, 0.1, 0], [1, 0.1, 0], [1, 0.1, 0.05]], [[0.3, 0.3], [0.7, 0.3], [0.7, 0.301]], [0, 1, 0]);
    expect(auditFacing(new Map([[0, [...wall, sillUp]]]), 8, 8)[0].sharedTexels).toBeGreaterThan(0);
    expect(auditFacing(new Map([[0, [...wall, sillFront]]]), 8, 8)[0].sharedTexels).toBe(0);
  });
});

describe('environment assets: no lightmap texel shared across facings (D169)', () => {
  it('the manifest lists the environment builders\' lightmapped assets', () => {
    expect(envAssets.length).toBeGreaterThanOrEqual(30);
  });
  for (const a of envAssets) {
    it(`${a.id}: lod0 shares no texel between faces more than 30 deg apart`, async () => {
      const doc = await io.read(repo(a.file));
      const lods = new Map<number, Tri[]>();
      for (const [k, n] of lodNodes(doc)) lods.set(k, nodeTris(n));
      if (!lods.size) {
        const t: Tri[] = [];
        for (const n of doc.getRoot().listNodes()) if (n.getMesh()) t.push(...nodeTris(n));
        lods.set(0, t);
      }
      if (a.id === 'env.bldg.shop_se.shell') {
        lods.set(0, (lods.get(0) ?? []).filter((t) => !(FLOOR_MATS.has(t.mat) && t.n[1] > 0.99 && t.p.every((q) => Math.abs(q[1]) < 0.01))));
      }
      const r = auditFacing(lods, a.lightmapUV2!.atlasPx, a.lightmapUV2!.texelsPerMetre)[0];
      expect(r.sharedTexels, r.examples.join('\n')).toBe(0);
    });
  }
});
