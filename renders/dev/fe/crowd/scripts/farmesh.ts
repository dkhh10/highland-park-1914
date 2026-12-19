// fe-crowd: the far (lod2) mesh of each body: vertices, triangles, vertices per piece (uv1.y), and the number of
// non-zero skin weights per vertex. Usage: tsx farmesh.ts
import { readFileSync } from "node:fs";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
const WT = decodeURIComponent(new URL("../../../../../", import.meta.url).pathname);
const V = JSON.parse(readFileSync(`${WT}assets/char/char.worker.variants.json`, "utf8"));
const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
for (const b of [1, 2, 3, 4, 5]) {
  const buf = readFileSync(`${WT}assets/char/char.worker.b${b}.glb`);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const g: any = await new Promise((res, rej) => loader.parse(ab, "", res, rej));
  let m: any = null;
  g.scene.traverse((o: any) => { if (o.isSkinnedMesh && o.name.endsWith("_lod2")) m = o; });
  const geo = m.geometry;
  const n = geo.attributes.position.count;
  const u1 = geo.attributes.uv1, sw = geo.attributes.skinWeight;
  const per: Record<string, number> = {};
  const wc = [0, 0, 0, 0, 0];
  let sorted = 0;
  for (let i = 0; i < n; i++) {
    const p = Math.round(u1.getY(i));
    const name = V.pieces?.[p] ?? String(p);
    per[name] = (per[name] ?? 0) + 1;
    const w = [sw.getX(i), sw.getY(i), sw.getZ(i), sw.getW(i)];
    wc[w.filter((x) => x > 0).length]++;
    if (w[0] >= w[1] && w[1] >= w[2] && w[2] >= w[3]) sorted++;
  }
  console.log(JSON.stringify({ body: b, verts: n, tris: geo.index.count / 3, weightsNonZero: wc, sortedDesc: sorted, perPiece: per }));
}
// Coherence: vertices in order of first use by the index, in groups of 32 (one SIMD group): groups whose vertices
// all share one piece, and the sum over groups of the largest non-zero weight count (bones a group must fetch).
for (const b of [1, 2, 3, 4, 5]) {
  const buf = readFileSync(`${WT}assets/char/char.worker.b${b}.glb`);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const g: any = await new Promise((res, rej) => loader.parse(ab, "", res, rej));
  let m: any = null;
  g.scene.traverse((o: any) => { if (o.isSkinnedMesh && o.name.endsWith("_lod2")) m = o; });
  const geo = m.geometry, idx = geo.index.array, u1 = geo.attributes.uv1, sw = geo.attributes.skinWeight;
  const pc = (v: number) => Math.round(u1.getY(v));
  let mixed = 0;
  for (let t = 0; t < idx.length; t += 3) if (pc(idx[t]) !== pc(idx[t + 1]) || pc(idx[t]) !== pc(idx[t + 2])) mixed++;
  const seen = new Set<number>(), order: number[] = [];
  for (const v of idx) if (!seen.has(v)) { seen.add(v); order.push(v); }
  const nz = (v: number) => [sw.getX(v), sw.getY(v), sw.getZ(v), sw.getW(v)].filter((x) => x > 0).length;
  let uni = 0, groups = 0, ideal = 0, grp = 0, gIdx = 0;
  for (let i = 0; i < order.length; i += 32) {
    const s = order.slice(i, i + 32);
    groups++;
    if (s.every((v) => pc(v) === pc(s[0]))) uni++;
    grp += Math.max(...s.map(nz)) * s.length;
    ideal += s.reduce((a, v) => a + nz(v), 0);
  }
  // index-order-sequential in vertex id? (first-use order equals 0..n-1)
  for (let i = 0; i < order.length; i++) if (order[i] === i) gIdx++;
  console.log(JSON.stringify({ body: b, mixedTris: mixed, groups, pieceUniformGroups: uni, bonesIdeal: ideal, bonesGroupMax: grp, bones4: order.length * 4, firstUseEqualsId: gIdx }));
}
// Shown share of the lod2 vertices for the men of a who.json (who_url.ts): per man his own pieces (decodeWorker) on
// his body's lod2 mesh. Usage: tsx farmesh.ts <who.json> [state]
const whoFile = process.argv[2];
if (whoFile) {
  const { decodeWorker } = await import("../../../../../world/src/workerVariant");
  const who = JSON.parse(readFileSync(whoFile, "utf8")).men as { id: string; body: string; near: boolean }[];
  const counts: Record<string, Record<string, number>> = {};
  for (const b of [1, 2, 3, 4, 5]) {
    const buf = readFileSync(`${WT}assets/char/char.worker.b${b}.glb`);
    const g: any = await new Promise((res, rej) => loader.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), "", res, rej));
    let m: any = null;
    g.scene.traverse((o: any) => { if (o.isSkinnedMesh && o.name.endsWith("_lod2")) m = o; });
    const u1 = m.geometry.attributes.uv1, c: Record<string, number> = {};
    for (let i = 0; i < u1.count; i++) { const p = V.pieces[Math.round(u1.getY(i))]; c[p] = (c[p] ?? 0) + 1; }
    counts[`b${b}`] = c;
  }
  let shown = 0, total = 0, n = 0;
  for (const w of who) {
    if (w.near) continue;
    const look = decodeWorker(w.id, V, process.argv[3]);
    const c = counts[w.body];
    total += Object.values(c).reduce((a, x) => a + x, 0);
    shown += look.pieces.reduce((a, p) => a + (c[p] ?? 0), 0);
    n++;
  }
  console.log(JSON.stringify({ farMen: n, shownShare: +(shown / total).toFixed(3) }));
}
