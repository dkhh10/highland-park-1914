/** Geometry and UV0 identity of two builds of the same assets (environment pass dado-uv2): per mesh
 * node, triangle count, glTF vertex count, distinct positions, bounds, an order-free hash of every
 * triangle's corner positions (indices: which corners form a triangle, with winding), of every
 * corner's (position, TEXCOORD_0), (position, NORMAL to 1e-3; added in the resume) and of
 * (position, TEXCOORD_1). Vertex order and vertex splitting may change when only TEXCOORD_1 changes (the
 * exporter splits a vertex wherever any attribute differs), so the hashes are taken over triangle
 * corners, not over vertex buffers.
 *   npx tsx world/tools/compare_glb_geometry.ts <beforeDir> <afterDir> file.glb [file.glb ...]
 * (file paths relative to both dirs). Prints a JSON line per file; exit 1 if any position or UV0
 * hash, normal hash, triangle count or bound differs. */
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { NodeIO, type Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const [before, after, ...files] = process.argv.slice(2);

type NodeStat = { tris: number; verts: number; positions: number; min: number[]; max: number[]; posHash: string; uv0Hash: string; uv1Hash: string; nrmHash: string };
const r = (v: number) => (Math.round(v * 1e5) / 1e5).toFixed(5);

function stats(doc: Document): Record<string, NodeStat> {
  const out: Record<string, NodeStat> = {};
  for (const n of doc.getRoot().listNodes()) {
    const m = n.getMesh();
    if (!m) continue;
    const triPos: string[] = [], c0: string[] = [], c1: string[] = [], cn: string[] = [];
    const pset = new Set<string>();
    let verts = 0;
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (const p of m.listPrimitives()) {
      const pos = p.getAttribute('POSITION')!, t0 = p.getAttribute('TEXCOORD_0'), t1 = p.getAttribute('TEXCOORD_1'), nm = p.getAttribute('NORMAL');
      verts += pos.getCount();
      const idx = p.getIndices();
      const cnt = idx ? idx.getCount() : pos.getCount();
      const mat = p.getMaterial()?.getName() ?? '';
      for (let k = 0; k + 2 < cnt; k += 3) {
        const corners: string[] = [];
        for (let j = 0; j < 3; j++) {
          const i = idx ? idx.getScalar(k + j) : k + j;
          const P = pos.getElement(i, [0, 0, 0]) as number[];
          for (let a = 0; a < 3; a++) { min[a] = Math.min(min[a], P[a]); max[a] = Math.max(max[a], P[a]); }
          const ps = P.map(r).join(',');
          pset.add(ps);
          corners.push(ps);
          c0.push(`${mat}|${ps}|${t0 ? (t0.getElement(i, [0, 0]) as number[]).map(r).join(',') : '-'}`);
          c1.push(`${ps}|${t1 ? (t1.getElement(i, [0, 0]) as number[]).map(r).join(',') : '-'}`);
          cn.push(`${ps}|${nm ? (nm.getElement(i, [0, 0, 0]) as number[]).map((v) => (Math.round(v * 1e3) / 1e3).toFixed(3)).join(',') : '-'}`);
        }
        // a triangle as its corner set in cyclic order starting at the smallest corner (keeps winding)
        const s = corners.indexOf([...corners].sort()[0]);
        triPos.push(`${mat}|${[0, 1, 2].map((j) => corners[(s + j) % 3]).join(';')}`);
      }
    }
    const h = (a: string[]) => createHash('sha256').update(a.sort().join('\n')).digest('hex').slice(0, 16);
    out[n.getName()] = { tris: triPos.length, verts, positions: pset.size, min: min.map((v) => +r(v)), max: max.map((v) => +r(v)), posHash: h(triPos), uv0Hash: h(c0), uv1Hash: h(c1), nrmHash: h(cn) };
  }
  return out;
}

let bad = 0;
for (const f of files) {
  const A = stats(await io.read(join(before, f))), B = stats(await io.read(join(after, f)));
  const nodes = [...new Set([...Object.keys(A), ...Object.keys(B)])].sort();
  const rows = nodes.map((k) => {
    const a = A[k], b = B[k];
    if (!a || !b) return { node: k, missing: !a ? 'before' : 'after' };
    const same = a.tris === b.tris && a.posHash === b.posHash && a.uv0Hash === b.uv0Hash && a.nrmHash === b.nrmHash && a.positions === b.positions &&
      a.min.every((v, i) => v === b.min[i]) && a.max.every((v, i) => v === b.max[i]);
    return { node: k, same, tris: a.tris, positions: a.positions, verts: [a.verts, b.verts], posHash: [a.posHash, b.posHash], uv0Hash: [a.uv0Hash, b.uv0Hash], nrmHash: [a.nrmHash, b.nrmHash], uv1Changed: a.uv1Hash !== b.uv1Hash, min: a.min, max: a.max };
  });
  const ok = rows.every((x) => 'same' in x && x.same);
  if (!ok) bad++;
  console.log(JSON.stringify({ file: f, geometryAndUV0Identical: ok, nodes: rows }));
}
process.exit(bad ? 1 : 0);
