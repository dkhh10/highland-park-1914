// Instances per node of an assembled glb (EXT_mesh_gpu_instancing), old vs new.
//   npx tsx build/env10/count_inst.mts old.glb new.glb
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const counts = async (f: string) => {
  const d = await io.read(f);
  const m = new Map<string, string>();
  for (const n of d.getRoot().listNodes()) {
    const e = n.getExtension<any>('EXT_mesh_gpu_instancing');
    const tris = n.getMesh()?.listPrimitives().reduce((s, p) => s + (p.getIndices()?.getCount() ?? 0) / 3, 0) ?? 0;
    m.set(n.getName(), `${e ? e.getAttribute('TRANSLATION').getCount() : 1} x ${tris}`);
  }
  return m;
};
const [a, b] = await Promise.all(process.argv.slice(2).map(counts));
for (const k of new Set([...a.keys(), ...b.keys()])) if (a.get(k) !== b.get(k)) console.log(k, a.get(k), '->', b.get(k));
