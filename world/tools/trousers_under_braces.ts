// Crowd r39b (D239 ruling 2d): where trousers vertices lie under the braces, in rest pose, on the packed lod0 glbs.
// check_workers.py counts "trousers/braces" as a trousers vertex more than 2 mm under the brace surface (heights along
// the body normal); here: each trousers vertex whose nearest brace triangle (within 3 cm, the vertex projecting inside
// it) has the vertex more than 2 mm behind it along that triangle's outward normal. Grouped by height above or below
// the trousers' top and by front/back and side. Usage: npx tsx world/tools/trousers_under_braces.ts [checkout root]
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";

const ROOT = process.argv[2] ?? process.cwd();
await MeshoptDecoder.ready;
const V = JSON.parse(readFileSync(resolve(ROOT, "assets/char/char.worker.variants.json"), "utf8"));
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
const TR = V.pieces.indexOf("trousers"), BR = V.pieces.indexOf("braces");
for (const b of ["b1", "b2", "b3", "b4", "b5"]) {
  const doc = await io.read(resolve(ROOT, `assets/char/char.worker.${b}.glb`));
  const p = doc.getRoot().listMeshes().find((m) => m.getName().endsWith("lod0"))!.listPrimitives()[0];
  const flat = (k: string, size: number) => { const a = p.getAttribute(k)!; const o = new Float32Array(a.getCount() * size); const e: number[] = []; for (let i = 0; i < a.getCount(); i++) { a.getElement(i, e); for (let j = 0; j < size; j++) o[i * size + j] = e[j]; } return o; };
  const pos = flat("POSITION", 3), u1 = flat("TEXCOORD_1", 2);
  const idx = p.getIndices()!.getArray()!;
  const n = pos.length / 3;
  const pc = (i: number) => Math.round(u1[i * 2 + 1]);
  const P = (i: number) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
  const sub = (a: number[], c: number[]) => [a[0] - c[0], a[1] - c[1], a[2] - c[2]];
  const dot = (a: number[], c: number[]) => a[0] * c[0] + a[1] * c[1] + a[2] * c[2];
  const cross = (a: number[], c: number[]) => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]];
  let top = -1e9, cx = 0, cz = 0, k = 0;
  for (let i = 0; i < n; i++) if (pc(i) === TR) { top = Math.max(top, pos[i * 3 + 1]); }
  for (let i = 0; i < n; i++) if (pc(i) === TR && pos[i * 3 + 1] > top - 0.05) { cx += pos[i * 3]; cz += pos[i * 3 + 2]; k++; }
  cx /= k; cz /= k;
  const btris: { a: number[]; b: number[]; c: number[]; nrm: number[] }[] = [];
  for (let t = 0; t < idx.length; t += 3) {
    const v = [idx[t], idx[t + 1], idx[t + 2]];
    if (!v.every((i) => pc(i) === BR)) continue;
    const [a, bb, c] = v.map(P);
    let nr = cross(sub(bb, a), sub(c, a));
    const l = Math.hypot(...nr) || 1; nr = nr.map((x) => x / l);
    // outward: away from the body axis
    const m = [(a[0] + bb[0] + c[0]) / 3, 0, (a[2] + bb[2] + c[2]) / 3];
    if (dot(nr, [m[0] - cx, 0, m[2] - cz]) < 0) nr = nr.map((x) => -x);
    btris.push({ a, b: bb, c, nrm: nr });
  }
  const groups = new Map<string, number>();
  let total = 0;
  for (let i = 0; i < n; i++) {
    if (pc(i) !== TR) continue;
    const q = P(i);
    let best = Infinity, depth = 0;
    for (const T of btris) {
      const d = dot(sub(q, T.a), T.nrm);
      if (Math.abs(d) > 0.03) continue;
      const pr = sub(q, T.nrm.map((x) => x * d));
      // inside the triangle (barycentric)
      const v0 = sub(T.c, T.a), v1 = sub(T.b, T.a), v2 = sub(pr, T.a);
      const d00 = dot(v0, v0), d01 = dot(v0, v1), d02 = dot(v0, v2), d11 = dot(v1, v1), d12 = dot(v1, v2);
      const inv = 1 / (d00 * d11 - d01 * d01 || 1);
      const u = (d11 * d02 - d01 * d12) * inv, w = (d00 * d12 - d01 * d02) * inv;
      if (u < 0 || w < 0 || u + w > 1) continue;
      if (Math.abs(d) < best) { best = Math.abs(d); depth = d; }
    }
    if (best === Infinity || depth > -0.002) continue;
    total++;
    const dy = (q[1] - top) * 100;
    const band = dy > -1 ? "top 0-1 cm" : dy > -2.5 ? "1-2.5 cm under top" : dy > -5 ? "2.5-5 cm under" : "over 5 cm under";
    const side = `${q[2] - cz > 0.02 ? "front" : q[2] - cz < -0.02 ? "back" : "side"}`;
    const g = `${side} ${band}`;
    groups.set(g, (groups.get(g) ?? 0) + 1);
  }
  console.log(`${b}: trousers vertices > 2 mm under the braces (rest): ${total}  ${JSON.stringify(Object.fromEntries([...groups.entries()].sort()))}`);
}
