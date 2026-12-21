// crowd r38 fix (D226 ruling 2): triangles of the body piece in the skin_hands region (region 1) per worker glb and
// LOD primitive, for comparing a build with r37 (main). A triangle counts when all three vertices are hands.
//   node hand_tris.mjs <glb> [<glb> ...]
// Region: TEXCOORD_0.x = (region + 0.5 [+ 0.25 skin-texture flag]) / 16, so region = floor(x * 16).
// Piece: TEXCOORD_1.y (body = 0).
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
for (const f of process.argv.slice(2)) {
  const doc = await io.read(f);
  const rows = [];
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      const uv0 = prim.getAttribute('TEXCOORD_0'), uv1 = prim.getAttribute('TEXCOORD_1'), idx = prim.getIndices();
      if (!uv0 || !uv1 || !idx) continue;
      const a = idx.getArray(), hand = (v) => Math.floor(uv0.getElement(v, [])[0] * 16 + 1e-4) === 1 && Math.round(uv1.getElement(v, [])[1]) === 0;
      let n = 0;
      for (let i = 0; i < a.length; i += 3) if (hand(a[i]) && hand(a[i + 1]) && hand(a[i + 2])) n++;
      rows.push(`${mesh.getName() || 'mesh'}: ${n} hand triangles of ${a.length / 3}`);
    }
  }
  console.log(f.split('/').pop(), '|', rows.join('; '));
}
