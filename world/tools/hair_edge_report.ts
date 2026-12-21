// Crowd r39b (D239 ruling 2b, "hair reads as a flat faceted dark shell with a sawtooth edge"): the edge loops of the
// lod0 head's hair region (hair shell and hair-coloured scalp), on the packed glbs of one checkout: loops of 20 or
// more vertices, their mean turn per vertex (deg; the sawtooth) and mean edge length (mm), and the shell's facet size
// (mean edge length of the hair triangles, mm). Usage: npx tsx world/tools/hair_edge_report.ts [checkout root]
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import { boundaryLoops } from "../src/clothNormals";

const ROOT = process.argv[2] ?? process.cwd();
await MeshoptDecoder.ready;
const V = JSON.parse(readFileSync(resolve(ROOT, "assets/char/char.worker.variants.json"), "utf8"));
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
const BODY = V.pieces.indexOf("body"), HAIR = V.regions.indexOf("hair");
for (const b of ["b1", "b2", "b3", "b4", "b5"]) {
  const doc = await io.read(resolve(ROOT, `assets/char/char.worker.${b}.glb`));
  const p = doc.getRoot().listMeshes().find((m) => m.getName().endsWith("lod0"))!.listPrimitives()[0];
  const flat = (k: string, size: number) => { const a = p.getAttribute(k)!; const o = new Float32Array(a.getCount() * size); const e: number[] = []; for (let i = 0; i < a.getCount(); i++) { a.getElement(i, e); for (let j = 0; j < size; j++) o[i * size + j] = e[j]; } return o; };
  const pos = flat("POSITION", 3), u0 = flat("TEXCOORD_0", 2), u1 = flat("TEXCOORD_1", 2);
  const idx = p.getIndices()!.getArray()!;
  const n = pos.length / 3;
  const sel = (i: number) => Math.round(u1[i * 2 + 1]) === BODY && Math.min(15, Math.floor(u0[i * 2] * 16)) === HAIR && pos[i * 3 + 1] > 1.2;
  const { loops, wpos } = boundaryLoops(pos, idx, n, sel);
  const W = (i: number) => [wpos[i * 3], wpos[i * 3 + 1], wpos[i * 3 + 2]];
  const rows: string[] = [];
  for (const L of loops.filter((l) => l.length >= 20)) {
    let turn = 0, len = 0;
    for (let k = 0; k < L.length; k++) {
      const a = W(L[(k - 1 + L.length) % L.length]), c = W(L[k]), d = W(L[(k + 1) % L.length]);
      const u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
      const lu = Math.hypot(...u), lv = Math.hypot(...v);
      len += lv;
      if (lu > 0 && lv > 0) turn += Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / (lu * lv))));
    }
    rows.push(`${L.length} v, turn ${((turn / L.length) * 180 / Math.PI).toFixed(1)} deg, edge ${((len / L.length) * 1000).toFixed(1)} mm`);
  }
  let el = 0, ne = 0;
  for (let t = 0; t < idx.length; t += 3) {
    const v = [idx[t], idx[t + 1], idx[t + 2]];
    if (!v.every(sel)) continue;
    for (let a = 0; a < 3; a++) { const x = v[a], y = v[(a + 1) % 3]; el += Math.hypot(pos[x * 3] - pos[y * 3], pos[x * 3 + 1] - pos[y * 3 + 1], pos[x * 3 + 2] - pos[y * 3 + 2]); ne++; }
  }
  console.log(`${b}: hair triangles ${ne / 3}, mean edge ${((el / ne) * 1000).toFixed(1)} mm; loops: ${rows.join(" | ")}`);
}
