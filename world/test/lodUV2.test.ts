// Guard (D062 item 3, environment pass 10): a lower LOD must read the lightmap texels lod0 reads.
// The atlas is baked through lod0's TEXCOORD_1; lod1/lod2 get theirs from
// build_env.lightmap_transfer. Up to pass 9 that transfer could hand a whole lower-LOD face one
// texel: the John R pier fronts of env.wall.bay_4storey (21.9 of 23.1 m2 of hall-facing concrete,
// baked AO 0.13 through lod1 against 0.84 through lod0, renders/dev/light/bake14/pier_uv_ao.txt).
// world/tools/lod_uv2.ts measures every lower-LOD triangle against the coplanar lod0 triangle at
// four sample points; the gate and its tolerances are documented there (gateFailures).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { beforeAll, describe, expect, it } from 'vitest';
import { auditLods, gateFailures, lodNodes, nodeTris, type Tri } from '../tools/lod_uv2';

const repo = (p: string) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const manifest: { assets: { id: string; file: string; lightmapUV2?: { atlasPx: number; texelsPerMetre: number } }[] } =
  JSON.parse(readFileSync(repo('assets/manifest.json'), 'utf8'));
const withUV2 = manifest.assets.filter((a) => a.lightmapUV2);

let io: NodeIO;
beforeAll(async () => {
  await MeshoptDecoder.ready;
  io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
});

async function lodsOf(file: string): Promise<Map<number, Tri[]>> {
  const doc = await io.read(repo(file));
  const lods = new Map<number, Tri[]>();
  for (const [k, n] of lodNodes(doc)) lods.set(k, nodeTris(n));
  return lods;
}

describe('lower-LOD lightmap UV reads the texels lod0 reads (D062 item 3)', () => {
  it('the manifest lists the assets with a lightmap UV', () => {
    expect(withUV2.length).toBeGreaterThanOrEqual(60);
  });
  for (const a of withUV2) {
    it(`${a.id}: no lower-LOD surface on a degenerate lightmap UV where lod0 has texels`, async () => {
      const lods = await lodsOf(a.file);
      expect(lods.has(0), 'no lod0 node').toBe(true);
      const res = auditLods(lods, a.lightmapUV2!.atlasPx, a.lightmapUV2!.texelsPerMetre);
      expect(res.flatMap(gateFailures)).toEqual([]);
    });
  }

  it('the check can fail: the pass-9 fault (lod1 pier fronts collapsed onto one texel) is caught', async () => {
    const a = withUV2.find((x) => x.id === 'env.wall.bay_4storey')!;
    const lods = await lodsOf(a.file);
    const run = () => auditLods(lods, a.lightmapUV2!.atlasPx, a.lightmapUV2!.texelsPerMetre);
    expect(run().flatMap(gateFailures)).toEqual([]);
    // hall-facing (glTF -Z) full-height concrete strips of lod1 and lod2 onto one texel, as shipped up to pass 9
    let hit = 0;
    for (const [lod, tris] of lods) {
      if (lod === 0) continue;
      for (const t of tris) {
        const h = Math.max(...t.p.map((p) => p[1])) - Math.min(...t.p.map((p) => p[1]));
        if (t.mat !== 'mat.env.concrete' || t.n[2] > -0.9 || h < 10) continue;
        t.uv = [[0.494, 0.627], [0.4945, 0.6265], [0.495, 0.627]];
        t.uvArea = 0;
        hit++;
      }
    }
    expect(hit).toBe(8);   // 4 pier-front triangles in each of lod1 and lod2
    const fails = run().flatMap(gateFailures);
    expect(fails.length).toBeGreaterThanOrEqual(2);
    expect(fails.join(' ')).toContain('mat.env.concrete z-');
  });
});
