// Environment pass 10: is lod0 (geometry and TEXCOORD_1, the UV the atlas was baked through) of a
// rebuilt .glb identical to the old one, and what changed in the lower LODs?
//   npx tsx build/env10/cmp_lod0.mts <oldDir> <file.glb ...>
import { basename, join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const [oldDir, ...files] = process.argv.slice(2);
function dump(doc: Awaited<ReturnType<NodeIO['read']>>) {
  const out: Record<string, Record<string, number[]>> = {};
  for (const n of doc.getRoot().listNodes()) {
    const m = n.getMesh();
    if (!m) continue;
    const rec: Record<string, number[]> = {};
    m.listPrimitives().forEach((p, k) => {
      for (const sem of p.listSemantics()) {
        const a = p.getAttribute(sem)!;
        const e: number[] = [];
        const tmp: number[] = [];
        for (let i = 0; i < a.getCount(); i++) e.push(...(a.getElement(i, tmp) as number[]));
        rec[`${k}.${sem}`] = e;
      }
      const ix = p.getIndices();
      if (ix) rec[`${k}.indices`] = Array.from(ix.getArray()!);
    });
    out[n.getName()] = rec;
  }
  return out;
}
for (const f of files) {
  const a = dump(await io.read(join(oldDir, basename(f)))), b = dump(await io.read(f));
  const lines: string[] = [];
  for (const node of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[node] ?? {}, y = b[node] ?? {};
    const diffs: string[] = [];
    for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) {
      const p = x[k], q = y[k];
      if (!p || !q || p.length !== q.length) { diffs.push(`${k} length ${p?.length}/${q?.length}`); continue; }
      let mx = 0;
      for (let i = 0; i < p.length; i++) mx = Math.max(mx, Math.abs(p[i] - q[i]));
      if (mx > 0) diffs.push(`${k} max|d| ${mx.toExponential(2)}`);
    }
    lines.push(`  ${node}: ${diffs.length ? diffs.join('; ') : 'identical'}`);
  }
  console.log(basename(f));
  console.log(lines.join('\n'));
}
