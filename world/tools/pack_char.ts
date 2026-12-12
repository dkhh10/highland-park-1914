/**
 * Packs the raw worker glbs (build/assets/char/char.worker.<body>[.far].glb, build_paths.ts rawGlb; written by
 * world/blender/build_workers.py) into the shipped assets/char/<id>.glb with Meshopt
 * (EXT_meshopt_compression) and partial quantisation (KHR_mesh_quantization), and updates
 * `bytes`, `bytesRaw` and `compression` of those entries in assets/manifest.json.
 * Same toolchain as world/tools/pack_mach.ts, with three differences for skinned crowds:
 *  - POSITION is not quantised. Quantising positions puts a dequantisation transform on the mesh
 *    node (and, for skins, into the inverse bind matrices); the far-crowd bone texture
 *    (assets/char/vat/*.bones.bin = pose * inverse(bind) of the raw rig) and the vertex animation
 *    textures (raw positions) would then no longer match the shipped mesh.
 *  - TEXCOORD_1 is not quantised: x is the vertex index the VAT rows are addressed by and y the
 *    piece id; both are exact integers.
 *  - Animations are resampled (redundant keys dropped, tolerance 1e-4) before compression.
 * NORMAL (10 bit), TEXCOORD_0 (12 bit: region index and AO), TEXCOORD_2 (12 bit: the shared atlas,
 * 4 steps per texel at 1024) and WEIGHTS_0 (8 bit) are quantised.
 *
 * Run after the Blender build: npx tsx world/tools/pack_char.ts
 */
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, prune, quantize, resample } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { rawGlb } from './build_paths';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const COMPRESSION =
  'EXT_meshopt_compression (filter method: octahedral normals, quaternion 16 bit rotations, exponential translations) + KHR_mesh_quantization (normal 10 bit, texcoord_0 12 bit, weights 8 bit; ' +
  'positions and texcoord_1 kept float for the VAT and bone textures), animations resampled (1e-4), ' +
  'texcoord_2 (character atlas) kept on the near lod0 meshes only (crowd r13; HP_CHAR_KEEP_UV2=0 drops it), ' +
  'via @gltf-transform/functions and meshoptimizer (world/tools/pack_char.ts)';

const QUANT = {
  pattern: /^(NORMAL|TEXCOORD_0|TEXCOORD_2|WEIGHTS_0)$/,
  quantizeNormal: 10,
  quantizeTexcoord: 12,
  quantizeWeight: 8,
};

interface Entry {
  id: string;
  file: string;
  bytes?: number;
  bytesRaw?: number;
  compression?: string;
  [k: string]: unknown;
}

async function main() {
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
    if (!e.id.startsWith('char.worker.')) continue;
    const src = rawGlb(root, e.id);
    if (!existsSync(src)) throw new Error(`missing ${src}: run world/blender/build_workers.py first`);
    const doc = await io.read(src);
    // TEXCOORD_2, the shared character atlas (char_uv.py). crowd pass 11 left it out (no runtime
    // binding then). crowd r13: the near material binds the cloth atlas (fold and seam normals, tone;
    // world/src/garmentDetail.ts garmentAtlasNodes) and near men draw lod0 only (crowd.ts nearMan),
    // so it is kept on the near glbs' lod0 meshes and left out of lod1, lod2 and the far glbs.
    // Vertex order and count are unchanged (the VAT rows are addressed by TEXCOORD_1.x).
    // HP_CHAR_KEEP_UV2=0 drops it everywhere (as before r13).
    const keepUV2 = process.env.HP_CHAR_KEEP_UV2 !== '0' && !e.id.endsWith('.far');
    for (const m of doc.getRoot().listMeshes()) {
      if (keepUV2 && m.getName().endsWith('_lod0')) continue;
      for (const p of m.listPrimitives()) {
        const a = p.getAttribute('TEXCOORD_2');
        if (a) {
          p.setAttribute('TEXCOORD_2', null);
          if (a.listParents().length <= 1) a.dispose();
        }
      }
    }
    await doc.transform(
      dedup(),
      prune({ keepLeaves: true, keepAttributes: true, keepExtras: true }),
      resample({ tolerance: 1e-4 }),
      quantize(QUANT),
    );
    // EXT_meshopt_compression attached directly instead of functions.meshopt(): that one
    // re-quantises every attribute (POSITION too, splitting the skin per mesh and rewriting the
    // inverse bind matrices) and reorders vertices; here vertex order and float data are kept
    doc
      .createExtension(EXTMeshoptCompression)
      .setRequired(true)
      .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
    const out = join(root, e.file);
    await io.write(out, doc);
    e.bytesRaw = statSync(src).size;
    e.bytes = statSync(out).size;
    e.compression = COMPRESSION;
    raw += e.bytesRaw;
    packed += e.bytes;
    n++;
    console.log(`${e.id.padEnd(28)} ${String(e.bytesRaw).padStart(9)} -> ${String(e.bytes).padStart(8)} B`);
  }
  writeFileSync(manPath, JSON.stringify(man, null, 2) + '\n');
  console.log(`${n} assets: ${raw} -> ${packed} bytes (${((100 * packed) / Math.max(raw, 1)).toFixed(1)} %)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
