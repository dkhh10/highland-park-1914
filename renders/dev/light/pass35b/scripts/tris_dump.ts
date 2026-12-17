// Light pass 35b: dump lod0 triangles (normal y, area, UV2 centroid) of one glb as JSON for tile_facing.py.
// npx tsx tris_dump.ts <glb> <out.json>
import { writeFileSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { lodNodes, nodeTris } from '../../../../../world/tools/lod_uv2';
const [glb, out, lodArg] = process.argv.slice(2);
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(glb);
const lods = lodNodes(doc);
const node = lods.get(+(lodArg ?? 0)) ?? doc.getRoot().listNodes().find((n) => n.getMesh())!;
const tris = nodeTris(node).map((t) => [t.n[1], t.area, (t.uv[0][0] + t.uv[1][0] + t.uv[2][0]) / 3, (t.uv[0][1] + t.uv[1][1] + t.uv[2][1]) / 3, t.mat, t.n[0], t.n[2]]);
writeFileSync(out, JSON.stringify(tris));
console.log(glb, tris.length);
