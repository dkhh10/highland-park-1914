// Guard (bake 17, D077 item 6): the committed environment build must be what a fresh rebuild
// (`npm run build:env`) writes. Bake 17 found three drifts on main, all from partial rebuilds, none
// from randomness (two consecutive rebuilds were byte-identical):
//   1. mach.shafting.pulley.d14 / .d24 instance counts in assets/manifest.json (693 / 562 against
//      694 / 561): machinery pass 13 moved one dressing pulley from d24 to d14 in
//      world/layout/dressing_se.json, and pack_env.ts, which writes these counts, was not re-run.
//   2. the env.shop.tarpaulin_band (and the sawtooth tile and craneway bay) meshes inside the
//      assembled preview env.bldg.shop_se.glb: the components were repacked alone (bake 16 band UV2,
//      materials pass 4) and the assembled file kept the old copies.
//   3. env.shop.tarpaulin_deep: retired from the layout (pass 11) and from the bake's texel list, but
//      still generated, so a rebuild laid its UV2 out at the default 64 texels instead of the
//      recorded 160. Since bake 17 it is not built at all (RETIRED_ASSETS).
// This test needs no Blender: (1) recomputes the counts with the packer's own expansion, (2) compares
// every component mesh in the assembled file with the shipped component file, (3) checks retired
// ids. The full byte check is world/tools/check_env_build.sh (rebuild, then git diff).
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NodeIO, type Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { beforeAll, describe, expect, it } from 'vitest';
import { loadPlant } from '../src/layout';
import { RETIRED_ASSETS } from '../src/instances';
import { type DressingRules } from '../src/dressing';
import { bakeLayoutSets } from '../src/lit/layoutDigest';

const repo = (p: string) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const json = (p: string) => JSON.parse(readFileSync(repo(p), 'utf8'));
const GEN = 'world/blender/build_env.py + world/tools/pack_env.ts';
const FOREIGN = new Set(['prop.box.tote']);   // pack_env.ts FOREIGN

type Entry = { id: string; file: string; generator?: string; instances?: number };
const manifest: { assets: Entry[] } = json('assets/manifest.json');
const envEntries = manifest.assets.filter((a) => a.generator === GEN);
const components = envEntries.filter((a) => a.id !== 'env.bldg.shop_se' && a.id !== 'env.bldg.shop_se.shell');

let io: NodeIO;
beforeAll(async () => {
  await MeshoptDecoder.ready;
  io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
});

/** Per LOD node: triangles, instance count and a hash of the decoded POSITION/TEXCOORD_0/TEXCOORD_1. */
function nodeHashes(d: Document): Map<string, { tris: number; inst: number; hash: string }> {
  const out = new Map<string, { tris: number; inst: number; hash: string }>();
  for (const n of d.getRoot().listNodes()) {
    const m = n.getMesh();
    if (!m || !/_lod\d$/.test(n.getName())) continue;
    let tris = 0;
    const h = createHash('sha1');
    for (const p of m.listPrimitives()) {
      tris += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION')!.getCount()) / 3;
      for (const s of ['POSITION', 'TEXCOORD_0', 'TEXCOORD_1']) {
        const a = p.getAttribute(s);
        if (a) h.update(Buffer.from(a.getArray()!.buffer));
      }
    }
    const ext = n.getExtension('EXT_mesh_gpu_instancing') as { getAttribute(s: string): { getCount(): number } | null } | null;
    out.set(n.getName(), { tris, inst: ext?.getAttribute('TRANSLATION')?.getCount() ?? 1, hash: h.digest('hex') });
  }
  return out;
}

describe('environment build: committed outputs equal a fresh rebuild (bake 17)', () => {
  it('manifest instance counts equal the packer expansion (env instances + dressing, all states)', () => {
    const plant = loadPlant(json('world/layout/plant.json'));
    const count: Record<string, number> = {};
    // as world/tools/expand_instances.ts writes the build inputs since light pass 28a: the runtime's
    // draw exclusions are left out (environment pass dado-uv2 found the committed count of
    // mach.shafting.pulley.d24 still at 561, from a build before that change; a fresh build writes 559),
    // and since D207 the belt drops with no driven machine near them (bakeLayoutSets, world/src/beltDrops.ts)
    const s = bakeLayoutSets(plant, json('world/layout/dressing_se.json') as DressingRules, json('world/layout/background_se.json').placements);
    for (const [id, l] of Object.entries(s.env)) count[id] = (count[id] ?? 0) + l.length;
    for (const assets of Object.values(s.dressing)) for (const [id, l] of Object.entries(assets)) if (!FOREIGN.has(id)) count[id] = (count[id] ?? 0) + l.length;
    const bad = components.filter((a) => (a.instances ?? 0) !== (count[a.id] ?? 0)).map((a) => `${a.id}: manifest ${a.instances}, expansion ${count[a.id] ?? 0}`);
    expect(bad, 're-run `npm run build:env` (pack_env.ts writes these counts)').toEqual([]);
  });

  it('the assembled env.bldg.shop_se.glb holds the shipped component meshes, one node per LOD, with the manifest instance counts', async () => {
    const asm = nodeHashes(await io.read(repo('assets/env/env.bldg.shop_se.glb')));
    const bad: string[] = [];
    for (const a of components) {
      const comp = nodeHashes(await io.read(repo(a.file)));
      for (const [name, c] of comp) {
        const s = asm.get(name);
        if (!s) { bad.push(`${name}: missing from the assembled file`); continue; }
        if (s.hash !== c.hash || s.tris !== c.tris) bad.push(`${name}: differs from ${a.file}`);
        if ((a.instances ?? 0) > 0 && s.inst !== a.instances) bad.push(`${name}: ${s.inst} instances, manifest ${a.instances}`);
      }
    }
    const known = new Set(components.flatMap((a) => [0, 1, 2].map((l) => `${a.id}_lod${l}`)));
    for (const name of asm.keys()) if (!known.has(name) && !name.startsWith('env.bldg.shop_se.shell')) bad.push(`${name}: in the assembled file but not a manifest component`);
    expect(bad, 're-run `npm run build:env` (pack_env.ts writes the assembled file)').toEqual([]);
  });

  it('retired assets are neither built, shipped, listed nor baked', () => {
    const lm = json('assets/light/shop_se.lightmap.json');
    const texels = json('world/lighting/shop_se.json').bakeSettings.atlases.inst.texelsPerInstance;
    const src = readFileSync(repo('world/blender/build_env.py'), 'utf8');
    for (const id of RETIRED_ASSETS) {
      expect(manifest.assets.some((a) => a.id === id), `${id} in the manifest`).toBe(false);
      expect(existsSync(repo(`assets/${id.split('.')[0]}/${id}.glb`)), `${id} file shipped`).toBe(false);
      expect(src.includes(`"${id}"`), `${id} still generated by build_env.py`).toBe(false);
      expect(texels[id], `${id} in the bake texel list`).toBeUndefined();
      expect(lm.instances?.[id], `${id} in the bake record`).toBeUndefined();
    }
  });
});
