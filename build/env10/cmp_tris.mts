// Environment pass 10: are the lower-LOD triangles (positions, by material) the same set before and
// after, so that only the vertex split / order and TEXCOORD_1 changed?
//   npx tsx build/env10/cmp_tris.mts <oldDir> <file.glb ...>
import { basename, join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const [oldDir, ...files] = process.argv.slice(2);
const key = (p: number[]) => p.map((v) => v.toFixed(4)).join(',');
async function tris(f: string) {
  const out: Record<string, string[]> = {};
  for (const n of (await io.read(f)).getRoot().listNodes()) {
    const m = n.getMesh();
    if (!m) continue;
    const list: string[] = [];
    for (const p of m.listPrimitives()) {
      const pos = p.getAttribute('POSITION')!, ix = p.getIndices();
      const cnt = ix ? ix.getCount() : pos.getCount();
      for (let t = 0; t < cnt; t += 3) {
        const c = [0, 1, 2].map((j) => key(pos.getElement(ix ? ix.getScalar(t + j) : t + j, []) as number[]));
        const r = c.indexOf([...c].sort()[0]);       // rotate to a canonical start, keep winding
        list.push(`${p.getMaterial()?.getName()}|${[c[r], c[(r + 1) % 3], c[(r + 2) % 3]].join('|')}`);
      }
    }
    out[n.getName()] = list.sort();
  }
  return out;
}
let bad = 0;
for (const f of files) {
  const a = await tris(join(oldDir, basename(f))), b = await tris(f);
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) { bad++; console.log(`${basename(f)} ${k}: triangle sets differ (${a[k]?.length} / ${b[k]?.length})`); }
  }
}
console.log(`${files.length} files, ${bad} nodes with different triangle sets`);
