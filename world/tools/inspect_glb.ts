/** Prints nodes, instancing, vertex attributes and extensions of .glb files: npx tsx world/tools/inspect_glb.ts <files> */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
for (const f of process.argv.slice(2)) {
  const d = await io.read(f);
  const sem = new Set<string>();
  for (const m of d.getRoot().listMeshes()) for (const p of m.listPrimitives()) p.listSemantics().forEach((s) => sem.add(s));
  const nodes = d.getRoot().listNodes().map((n) => {
    const e = n.getExtension<any>('EXT_mesh_gpu_instancing');
    return n.getName() + (e ? `[x${e.getAttribute('TRANSLATION').getCount()}]` : '');
  });
  console.log(`${f}\n  nodes: ${nodes.join(', ')}\n  attributes: ${[...sem].join(', ')}\n  extensions: ${d.getRoot().listExtensionsUsed().map((e) => e.extensionName).join(', ')}\n  materials: ${d.getRoot().listMaterials().map((m) => `${m.getName()}${m.getDoubleSided() ? '(2s)' : ''}`).join(', ')}`);
}
