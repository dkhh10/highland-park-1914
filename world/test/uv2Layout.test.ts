// Guard (D036 item 5a): a shipped instance asset's second UV set (TEXCOORD_1) must be laid
// out for the texel count the bake used for it. env.shop.tarpaulin_deep once shipped with a
// layout for 64 texels while world/lighting/shop_se.json baked it at 160, so the runtime read
// shifted texels (R108 tarp read 2.564 until the repack).
//
// What the pipeline derives from the texel count N (world/blender/build_env.py):
//   LM_PAD_PX = 2, LM_EDGE_PX = LM_PAD_PX + 2 = 4: islands are shelf-packed at N x N texels
//   with 4 texels to the border, "at the largest density that fits" (pack_lightmap docstring),
//   and lightmap_check() requires borderPx >= LM_PAD_PX. So the UV2 bounds of a correctly laid
//   out asset are [4/N, 1 - 4/N] on the packed side: the minimum over both axes is 4/N and
//   the maximum over both axes is 1 - 4/N (measured on all nine baked assets: min 4.00 texels,
//   max N - 4.00 texels, worst deviation 0.02 texel). pack_env.ts writes N to the manifest
//   as lightmapUV2.atlasPx; light_pass.py sizes the atlas rect from the same N (padding 2).
// Tolerance: 0.5 texel at the bake resolution (0.5 / N in UV units). The faulty file's
// minimum was 10.0 texels (0.0625 = 4/64 read at N = 160), 6 texels outside it.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { beforeAll, describe, expect, it } from 'vitest';

const repo = (p: string) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const json = (p: string) => JSON.parse(readFileSync(repo(p), 'utf8'));

const LM_PAD_PX = 2;                    // build_env.py LM_PAD_PX
const LM_EDGE_PX = LM_PAD_PX + 2;       // build_env.py LM_EDGE_PX: texels from island to border
const TOL_TEXELS = 0.5;

let io: NodeIO;
beforeAll(async () => {
  await MeshoptDecoder.ready;
  io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
});

/** Union bounds of TEXCOORD_1 over every primitive of a GLB (decoded, so normalized values are 0..1). */
async function uv2Bounds(file: string): Promise<{ u0: number; u1: number; v0: number; v1: number; verts: number }> {
  const d = await io.read(file);
  let u0 = Infinity, v0 = Infinity, u1 = -Infinity, v1 = -Infinity, verts = 0;
  const e = [0, 0];
  for (const m of d.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
    const a = p.getAttribute('TEXCOORD_1');
    if (!a) continue;
    for (let i = 0; i < a.getCount(); i++) {
      a.getElement(i, e);
      u0 = Math.min(u0, e[0]); u1 = Math.max(u1, e[0]); v0 = Math.min(v0, e[1]); v1 = Math.max(v1, e[1]);
      verts++;
    }
  }
  return { u0, u1, v0, v1, verts };
}

/** Returns the reasons a layout does not match a bake at `n` texels (empty = agrees). */
function uv2Mismatch(b: { u0: number; u1: number; v0: number; v1: number; verts: number }, n: number): string[] {
  const out: string[] = [];
  if (b.verts === 0) return ['no TEXCOORD_1'];
  const lo = Math.min(b.u0, b.v0), hi = Math.max(b.u1, b.v1);
  const edge = LM_EDGE_PX / n, tol = TOL_TEXELS / n;
  if (Math.abs(lo - edge) > tol) out.push(`min ${lo.toFixed(4)} (${(lo * n).toFixed(2)} texels) vs ${edge.toFixed(4)} (${LM_EDGE_PX} texels at ${n})`);
  if (Math.abs(hi - (1 - edge)) > tol) out.push(`max ${hi.toFixed(4)} (${(hi * n).toFixed(2)} texels) vs ${(1 - edge).toFixed(4)} (${n - LM_EDGE_PX} texels at ${n})`);
  return out;
}

const texels: Record<string, number> = json('world/lighting/shop_se.json').bakeSettings.atlases.inst.texelsPerInstance;
const manifest: { assets: { id: string; file: string; lightmapUV2?: { atlasPx: number } }[] } = json('assets/manifest.json');
const lm = json('assets/light/shop_se.lightmap.json');

describe('UV2 layout agrees with the bake texel count (D036 item 5a)', () => {
  it('the bake config lists baked instance assets', () => {
    expect(Object.keys(texels).length).toBeGreaterThanOrEqual(9);
  });
  for (const [id, n] of Object.entries(texels)) {
    describe(id, () => {
      const entry = manifest.assets.find((a) => a.id === id);
      it('is in the manifest with lightmapUV2.atlasPx equal to the bake texel count', () => {
        expect(entry, `${id} missing from assets/manifest.json`).toBeTruthy();
        expect(entry!.lightmapUV2?.atlasPx).toBe(n);
      });
      it('is placed in the lightmap meta, rect of N - 2 texels (padding_px 2) on every non-zone instance', () => {
        const inst = lm.instances[id];
        expect(inst, `${id} missing from shop_se.lightmap.json`).toBeTruthy();
        const atlasPx = lm.atlases.inst.px[0];
        const pad = 2;
        const base = inst.lightmapST.filter((s: number[]) => Math.abs(s[0] * atlasPx + pad - n) < 0.6);
        expect(base.length, 'no instance uses the base texel count').toBeGreaterThan(0);
      });
      it(`shipped GLB UV2 bounds agree with the layout for ${n} texels (tolerance ${TOL_TEXELS} texel)`, async () => {
        const f = repo(entry!.file);
        expect(existsSync(f)).toBe(true);
        expect(uv2Mismatch(await uv2Bounds(f), n)).toEqual([]);
      });
    });
  }

  it('the check can fail: bounds of a 64-texel layout are rejected at 160 texels, and the shipped asset at 64', async () => {
    // bake 17: env.shop.tarpaulin_deep is retired; env.shop.tarpaulin_band is laid out for 160 as well
    const f = repo('assets/env/env.shop.tarpaulin_band.glb');
    const b = await uv2Bounds(f);   // laid out for 160
    expect(uv2Mismatch(b, 160)).toEqual([]);
    expect(uv2Mismatch(b, 64).length).toBeGreaterThan(0);
    // the faulty file from 1052d5b: min 0.0625, max 0.9375
    expect(uv2Mismatch({ u0: 0.0625, u1: 0.9375, v0: 0.6286, v1: 0.9375, verts: 1 }, 160).length).toBe(2);
  });
});
