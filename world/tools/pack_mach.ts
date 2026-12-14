/**
 * Packs the raw Blender exports of the slice 1 machinery, prop and part assets
 * (build/assets/{mach,prop,part}/<id>.glb, world/tools/build_paths.ts; written by world/blender/build_magneto.py) into the
 * shipped runtime files assets/{mach,prop,part}/<id>.glb: Meshopt (EXT_meshopt_compression)
 * + quantisation (KHR_mesh_quantization), LOD nodes, child parts, sockets, pick proxies,
 * material names and extras kept. Updates `bytes`, `bytesRaw` and `compression` of the
 * matching entries in assets/manifest.json (docs/interfaces/world_scene.md §6, §12).
 * Same pipeline as world/tools/pack_env.ts. Replaces world/blender/compress_assets.sh
 * (gltfpack is not installed on the build machine).
 *
 * Run after the Blender build: npx tsx world/tools/pack_mach.ts [--only <id-prefix>] [--generator <tag>]
 * --generator picks the assets of another machinery generator by the tag in their manifest
 * 'generator' field (default build_magneto.py, slice 1; build_chassis.py for slice 2).
 */
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, quantize } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { rawGlb } from './build_paths';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const GENERATOR_DEFAULT = 'build_magneto.py';
const COMPRESSION =
  'EXT_meshopt_compression (level medium) + KHR_mesh_quantization (position 14 bit, normal 10 bit, texcoord 12 bit) via @gltf-transform/functions and meshoptimizer (world/tools/pack_mach.ts)';

interface Entry {
  id: string;
  file: string;
  generator?: string;
  bytes?: number;
  bytesRaw?: number;
  compression?: string;
  [k: string]: unknown;
}

async function main() {
  const args = process.argv.slice(2);
  const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : undefined;
  const GENERATOR_TAG = args.includes('--generator') ? args[args.indexOf('--generator') + 1] : GENERATOR_DEFAULT;
  await MeshoptEncoder.ready;
  await MeshoptDecoder.ready;
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

  const manPath = join(root, 'assets/manifest.json');
  const man = JSON.parse(readFileSync(manPath, 'utf8')) as { assets: Entry[] };
  let raw = 0;
  let packed = 0;
  let n = 0;
  for (const e of man.assets) {
    if (!(e.generator ?? '').includes(GENERATOR_TAG)) continue;
    if (only && !only.split(',').some((p) => e.id.startsWith(p))) continue;
    const src = rawGlb(root, e.id);
    if (!existsSync(src)) throw new Error(`missing ${src}: run world/blender/${GENERATOR_TAG} first`);
    const doc = await io.read(src);
    // Quantisation stores a dequantisation offset and scale in the transform of every node
    // that carries a mesh. Nodes the runtime moves itself (extras.spin: turned about their
    // origin; extras.fill: scaled from their origin) must keep their authored pivot, so their
    // mesh moves onto a child node '<name>.geom' and only that child gets the quantisation
    // transform. Static LOD nodes keep the mesh directly (as in pack_env.ts).
    for (const n of doc.getRoot().listNodes()) {
      const ex = (n.getExtras() ?? {}) as Record<string, unknown>;
      const mesh = n.getMesh();
      if (!mesh || !('spin' in ex || 'fill' in ex)) continue;
      const geom = doc.createNode(`${n.getName()}.geom`).setMesh(mesh);
      n.setMesh(null);
      n.addChild(geom);
    }
    // keepLeaves: socket empties have no mesh and must survive; extras (state, spin, fill,
    // pick) and material names are kept by gltf-transform unless pruned.
    await doc.transform(
      dedup(),
      prune({ keepLeaves: true, keepAttributes: true, keepExtras: true }),
      quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }),
      meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
    );
    const out = join(root, e.file);
    await io.write(out, doc);
    e.bytesRaw = statSync(src).size;
    e.bytes = statSync(out).size;
    e.compression = COMPRESSION;
    raw += e.bytesRaw;
    packed += e.bytes;
    n++;
    console.log(`${e.id.padEnd(40)} ${String(e.bytesRaw).padStart(9)} -> ${String(e.bytes).padStart(8)} B`);
  }
  writeFileSync(manPath, JSON.stringify(man, null, 2) + '\n');
  console.log(`${n} assets: ${raw} -> ${packed} bytes (${((100 * packed) / Math.max(raw, 1)).toFixed(1)} %)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
