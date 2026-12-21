// Crowd r39 (D233 item 4): the waistcoat's open-edge loops before and after clothNormals.ts smoothEdgeLoops, per body and
// LOD, on the shipped meshes: mean turning angle per loop vertex (deg) and the largest vertex move (mm).
//   npx tsx world/tools/cloth_edges_report.ts
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { EDGE_SMOOTH_PIECES, smoothEdgeLoops, type EdgeStats } from "../src/clothNormals";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");

export async function clothEdgesReport(): Promise<Record<string, EdgeStats>> {
  await MeshoptDecoder.ready;
  const V = JSON.parse(readFileSync(resolve(REPO, "assets/char/char.worker.variants.json"), "utf8"));
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
  const pcs = new Set(EDGE_SMOOTH_PIECES.map((p) => V.pieces.indexOf(p)));
  const out: Record<string, EdgeStats> = {};
  for (const b of ["b1", "b2", "b3", "b4", "b5"]) {
    const doc = await io.read(resolve(REPO, `assets/char/char.worker.${b}.glb`));
    for (const mesh of doc.getRoot().listMeshes()) {
      const p = mesh.listPrimitives()[0];
      const flat = (k: string, size: number) => { const a = p.getAttribute(k)!; const o = new Float32Array(a.getCount() * size); const e: number[] = []; for (let i = 0; i < a.getCount(); i++) { a.getElement(i, e); for (let j = 0; j < size; j++) o[i * size + j] = e[j]; } return o; };
      const pos = flat("POSITION", 3), u1 = flat("TEXCOORD_1", 2);
      out[mesh.getName()] = smoothEdgeLoops(pos, p.getIndices()!.getArray()!, pos.length / 3, (i) => pcs.has(Math.round(u1[i * 2 + 1])));
    }
  }
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) for (const [k, v] of Object.entries(await clothEdgesReport())) console.log(k.padEnd(22), JSON.stringify(v));
