// CC0 garment pilot: pack one glb with the settings of world/tools/pack_char.ts (dedup, prune,
// resample 1e-4, quantize normal 10 / texcoord 12 / weights 8, EXT_meshopt_compression FILTER).
// TEXCOORD_2 (the garment UVs the pilot's fabric textures need) is kept, as HP_CHAR_KEEP_UV2=1.
// Writes nothing into assets/ or the manifest.
//   node build/pilot_cc0/pilot_pack.mjs <in.glb> <out.glb>
import { statSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, prune, quantize, resample } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const [src, out] = process.argv.slice(2);
await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(src);
await doc.transform(
  dedup(),
  prune({ keepLeaves: true, keepAttributes: true, keepExtras: true }),
  resample({ tolerance: 1e-4 }),
  quantize({ pattern: /^(NORMAL|TEXCOORD_0|TEXCOORD_2|WEIGHTS_0)$/, quantizeNormal: 10, quantizeTexcoord: 12, quantizeWeight: 8 }),
);
doc.createExtension(EXTMeshoptCompression).setRequired(true)
  .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
await io.write(out, doc);
console.log(JSON.stringify({ src, bytesRaw: statSync(src).size, out, bytes: statSync(out).size }));
