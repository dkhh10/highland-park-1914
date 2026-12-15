/**
 * crowd r21: vertex-level proof that the spliced head (world/blender/char_mh_build._r21_head) changed nothing outside
 * the head part of a near worker glb, against a reference glb (default: main's committed copy via `git show`).
 *
 *   npx tsx tools/crowd_glb_diff.ts [--id char.worker.b1] [--ref <git rev>] [--out <json>]
 *
 * Meshes other than <id>_lod0, skins, animations and nodes: every accessor must be element-wise identical.
 * <id>_lod0: the build's vertices that are not flagged (TEXCOORD_0.x fract(16 x) <= 0.625) must be an order-preserving
 * subsequence of the reference's vertices with EVERY attribute identical (POSITION, NORMAL, JOINTS_0, WEIGHTS_0,
 * TEXCOORD_0, TEXCOORD_2, COLOR_0 and TEXCOORD_1.y, the piece) except TEXCOORD_1.x, the vertex index, which is
 * renumbered; the build's triangles that use no flagged vertex must be exactly the reference's triangles that use
 * only kept vertices (same corners, same order), less the removed head triangles whose corners all stay (listed). The removed reference vertices and triangles are listed by region.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO, type Accessor, type Document, type Primitive } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k: string, d: string) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d);
const id = arg('--id', 'char.worker.b1');
const ref = arg('--ref', 'main');
const out = join(root, arg('--out', `renders/dev/crowd/r21/glb_diff_${id.split('.').pop()}.json`));
const REGIONS: string[] = JSON.parse(readFileSync(join(root, 'assets/char/char.worker.anim.json'), 'utf8')).regions;

const arr = (a: Accessor | null) => (a ? Array.from(a.getArray() as ArrayLike<number>) : []);
const eqAcc = (a: Accessor | null, b: Accessor | null) => {
  const x = arr(a), y = arr(b);
  return x.length === y.length && x.every((v, i) => v === y[i]) && (a?.getType() ?? '') === (b?.getType() ?? '');
};

async function load(io: NodeIO, buf: Uint8Array): Promise<Document> {
  return io.readBinary(buf);
}

function rows(p: Primitive, name: string): number[][] {
  const a = p.getAttribute(name);
  if (!a) return [];
  // getElement: the stored values, de-normalised when the accessor is normalised (12-bit TEXCOORD_0 etc.)
  const n = a.getCount(), k = a.getElementSize();
  const r: number[][] = [];
  for (let i = 0; i < n; i++) r.push(a.getElement(i, new Array(k).fill(0)));
  return r;
}

async function main() {
  await MeshoptDecoder.ready;
  await MeshoptEncoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
  const path = `assets/char/${id}.glb`;
  const refBuf = execFileSync('git', ['show', `${ref}:${path}`], { cwd: root, maxBuffer: 1 << 28 });
  const A = await load(io, new Uint8Array(refBuf));
  const B = await load(io, new Uint8Array(readFileSync(join(root, path))));
  const problems: string[] = [];
  const report: Record<string, unknown> = { tool: 'tools/crowd_glb_diff.ts', id, ref, problems };
  const mA = A.getRoot().listMeshes(), mB = B.getRoot().listMeshes();
  if (mA.map((m) => m.getName()).join() !== mB.map((m) => m.getName()).join()) problems.push('mesh list differs');
  const meshes: Record<string, unknown> = {};
  for (const ma of mA) {
    const mb = mB.find((m) => m.getName() === ma.getName());
    if (!mb) continue;
    const pa = ma.listPrimitives(), pb = mb.listPrimitives();
    if (pa.length !== pb.length) { problems.push(`${ma.getName()}: primitive count`); continue; }
    pa.forEach((p, k) => {
      const q = pb[k];
      const sem = [...new Set([...p.listSemantics(), ...q.listSemantics()])].sort();
      const label = `${ma.getName()}#${k}`;
      if (!ma.getName().endsWith('_lod0')) {
        const bad = sem.filter((s) => !eqAcc(p.getAttribute(s), q.getAttribute(s)));
        if (!eqAcc(p.getIndices(), q.getIndices())) bad.push('indices');
        if (p.getMaterial()?.getName() !== q.getMaterial()?.getName()) bad.push('material');
        meshes[label] = { identical: bad.length === 0, differs: bad, vertices: p.getAttribute('POSITION')?.getCount() };
        if (bad.length) problems.push(`${label}: ${bad.join(', ')}`);
        return;
      }
      // lod0: alignment
      const RA = Object.fromEntries(sem.map((s) => [s, rows(p, s)]));
      const RB = Object.fromEntries(sem.map((s) => [s, rows(q, s)]));
      const nA = RA.POSITION.length, nB = RB.POSITION.length;
      const flagged = RB.TEXCOORD_0.map((u) => { const f = (u[0] * 16) % 1; return f > 0.625; });
      const same = (i: number, j: number) => sem.every((s) => {
        const a = RA[s][i], b = RB[s][j];
        if (!a || !b) return false;
        if (s === 'TEXCOORD_1') return a[1] === b[1];
        return a.every((v, t) => v === b[t]);
      });
      const map = new Int32Array(nB).fill(-1);       // build vertex -> reference vertex
      let j = 0;
      let kept = 0;
      for (let i = 0; i < nB; i++) {
        if (flagged[i]) continue;
        while (j < nA && !same(j, i)) j++;
        if (j >= nA) { problems.push(`${label}: build vertex ${i} has no identical reference vertex in order`); break; }
        map[i] = j++;
        kept++;
      }
      const firstFlag = flagged.indexOf(true);
      const flagsAfter = firstFlag < 0 || flagged.slice(firstFlag).every(Boolean);
      const keptRef = new Uint8Array(nA);
      for (const v of map) if (v >= 0) keptRef[v] = 1;
      // triangles compared by their corners' content (every attribute but the renumbered TEXCOORD_1.x), so that
      // reference vertices identical in every attribute (seam duplicates) cannot fail the comparison by index alone
      const keyA = RA.POSITION.map((_, i) => sem.map((s) => (s === 'TEXCOORD_1' ? [RA[s][i][1]] : RA[s][i]).join(',')).join('|'));
      // a triangle as its corners from the smallest key on (the same winding; the meshopt encoder may rotate corners)
      const rot = (k: string[]) => { const m = k.indexOf([...k].sort()[0]); return [k[m], k[(m + 1) % 3], k[(m + 2) % 3]].join(';'); };
      const idxOf = new Map<string, number>();
      keyA.forEach((k, i) => { if (!idxOf.has(k)) idxOf.set(k, i); });
      const IA = arr(p.getIndices()), IB = arr(q.getIndices());
      const triA: string[] = [], triB: string[] = [];
      const removedTri: Record<string, number> = {};
      for (let t = 0; t < IA.length; t += 3) {
        const c = [IA[t], IA[t + 1], IA[t + 2]];
        if (c.every((v) => keptRef[v])) triA.push(rot(c.map((v) => keyA[v])));
        else { const r = REGIONS[Math.floor(RA.TEXCOORD_0[c[0]][0] * 16)]; removedTri[r] = (removedTri[r] ?? 0) + 1; }
      }
      let headTris = 0, mixedTris = 0;
      for (let t = 0; t < IB.length; t += 3) {
        const c = [IB[t], IB[t + 1], IB[t + 2]];
        const f = c.map((v) => flagged[v]);
        if (f.every((x) => !x)) triB.push(rot(c.map((v) => keyA[map[v]])));
        else if (f.every(Boolean)) headTris++;
        else mixedTris++;
      }
      // the build's kept triangles must be the reference's in order; a reference triangle whose corners all survive
      // may still have been removed (a head-skin triangle whose corners are shared with kept ones): listed
      const cnt = new Map<string, number>();
      for (const t of triA) cnt.set(t, (cnt.get(t) ?? 0) + 1);
      let notInRef = 0;
      for (const t of triB) { const c = cnt.get(t) ?? 0; if (c > 0) cnt.set(t, c - 1); else notInRef++; }
      const skipped: string[] = [];
      for (const [t, c] of cnt) for (let k = 0; k < c; k++) skipped.push(t);
      const remaining = new Set(skipped);
      const inOrder = triA.filter((t) => !remaining.has(t)).every((t, i) => t === triB[i]);
      const triSame = notInRef === 0 && triA.length - skipped.length === triB.length;
      const skippedDetail = skipped.map((t) => t.split(';').map((k) => { const i = idxOf.get(k)!; return `${i}:${REGIONS[Math.floor(RA.TEXCOORD_0[i][0] * 16)]}@${RA.POSITION[i].map((x) => x.toFixed(3)).join('/')}`; }).join(' '));
      const removedV: Record<string, number> = {};
      for (let v = 0; v < nA; v++) if (!keptRef[v]) { const r = REGIONS[Math.floor(RA.TEXCOORD_0[v][0] * 16)]; removedV[r] = (removedV[r] ?? 0) + 1; }
      const flaggedRegions: Record<string, number> = {};
      flagged.forEach((f, i) => { if (f) { const r = REGIONS[Math.floor(RB.TEXCOORD_0[i][0] * 16)]; flaggedRegions[r] = (flaggedRegions[r] ?? 0) + 1; } });
      if (!triSame) problems.push(`${label}: the triangles outside the head part differ (${triA.length} reference, ${triB.length} build)`);
      if (mixedTris) problems.push(`${label}: ${mixedTris} triangles mix flagged and kept vertices`);
      if (!flagsAfter) problems.push(`${label}: flagged vertices are not all after the kept ones`);
      if (p.getMaterial()?.getName() !== q.getMaterial()?.getName()) problems.push(`${label}: material`);
      meshes[label] = {
        semantics: sem, referenceVertices: nA, buildVertices: nB, keptIdentical: kept, flagged: nB - kept,
        flaggedByRegion: flaggedRegions, removedReferenceVerticesByRegion: removedV,
        referenceTriangles: IA.length / 3, buildTriangles: IB.length / 3, keptTrianglesIdentical: triSame, keptTrianglesInReferenceOrder: inOrder, buildKeptTrianglesNotInReference: notInRef,
        removedReferenceTrianglesWithAllCornersKept: skippedDetail,
        keptTriangles: triB.length, headTriangles: headTris, removedReferenceTrianglesByRegion: removedTri,
        flaggedAllAfterKept: flagsAfter,
      };
    });
  }
  report.meshes = meshes;
  // skins, animations, nodes
  const sA = A.getRoot().listSkins(), sB = B.getRoot().listSkins();
  const skinsSame = sA.length === sB.length && sA.every((s, i) => eqAcc(s.getInverseBindMatrices(), sB[i].getInverseBindMatrices())
    && s.listJoints().map((n) => n.getName()).join() === sB[i].listJoints().map((n) => n.getName()).join());
  if (!skinsSame) problems.push('skins differ');
  const aA = A.getRoot().listAnimations(), aB = B.getRoot().listAnimations();
  let animSame = aA.length === aB.length;
  if (animSame) aA.forEach((a, i) => {
    const b = aB[i];
    if (a.getName() !== b.getName() || a.listSamplers().length !== b.listSamplers().length) animSame = false;
    else a.listSamplers().forEach((s, k) => { const t = b.listSamplers()[k]; if (!eqAcc(s.getInput(), t.getInput()) || !eqAcc(s.getOutput(), t.getOutput())) animSame = false; });
  });
  if (!animSame) problems.push('animations differ');
  const nA_ = A.getRoot().listNodes().map((n) => [n.getName(), n.getTranslation(), n.getRotation(), n.getScale()].flat().join());
  const nB_ = B.getRoot().listNodes().map((n) => [n.getName(), n.getTranslation(), n.getRotation(), n.getScale()].flat().join());
  const nodesSame = nA_.join('|') === nB_.join('|');
  if (!nodesSame) problems.push('nodes differ');
  Object.assign(report, { skinsIdentical: skinsSame, animationsIdentical: animSame, animations: aA.length, nodesIdentical: nodesSame });
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(report, null, 1) + '\n');
  for (const [k, v] of Object.entries(meshes)) console.log(k, JSON.stringify(v));
  console.log(`glb diff ${id} vs ${ref}: ${problems.length} problems${problems.length ? ': ' + problems.join('; ') : ''}; skins ${skinsSame ? 'identical' : 'DIFFER'}, ${aA.length} animations ${animSame ? 'identical' : 'DIFFER'}, nodes ${nodesSame ? 'identical' : 'DIFFER'} (${out})`);
  process.exit(problems.length ? 1 : 0);
}

main();
