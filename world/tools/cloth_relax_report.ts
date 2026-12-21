// Crowd r39 (D233 item 2): how much mid-scale shading modulation (the body's anatomy) the shirt and jacket normals carry
// before and after clothNormals.ts relaxClothNormals, per body and LOD, on the shipped meshes. Metric: mean angle between a
// vertex normal and the mean normal of its 1-ring (deg), over the relaxed vertices (RelaxStats).
//   npx tsx world/tools/cloth_relax_report.ts
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { CLOTH_RELAX_PIECES, CLOTH_RELAX_REGIONS, relaxClothNormals, type RelaxStats } from "../src/clothNormals";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");

export async function clothRelaxReport(): Promise<Record<string, RelaxStats>> {
  await MeshoptDecoder.ready;
  const V = JSON.parse(readFileSync(resolve(REPO, "assets/char/char.worker.variants.json"), "utf8"));
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
  const pcs = new Set(CLOTH_RELAX_PIECES.map((p) => V.pieces.indexOf(p)));
  const rgs = new Set(CLOTH_RELAX_REGIONS.map((r) => V.regions.indexOf(r)));
  const out: Record<string, RelaxStats> = {};
  for (const b of ["b1", "b2", "b3", "b4", "b5"]) {
    const doc = await io.read(resolve(REPO, `assets/char/char.worker.${b}.glb`));
    for (const mesh of doc.getRoot().listMeshes()) {
      const p = mesh.listPrimitives()[0];
      const flat = (k: string, size: number) => { const a = p.getAttribute(k)!; const o = new Float32Array(a.getCount() * size); const e: number[] = []; for (let i = 0; i < a.getCount(); i++) { a.getElement(i, e); for (let j = 0; j < size; j++) o[i * size + j] = e[j]; } return o; };
      const pos = flat("POSITION", 3), nrm = flat("NORMAL", 3), u0 = flat("TEXCOORD_0", 2), u1 = flat("TEXCOORD_1", 2);
      const n = pos.length / 3;
      const sel = (i: number) => pcs.has(Math.round(u1[i * 2 + 1])) && rgs.has(Math.min(15, Math.floor(u0[i * 2] * 16)));
      out[mesh.getName()] = relaxClothNormals(pos, nrm, p.getIndices()!.getArray()!, n, sel, (i) => Math.round(u1[i * 2 + 1]));
    }
  }
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) for (const [k, v] of Object.entries(await clothRelaxReport())) console.log(k.padEnd(22), JSON.stringify(v));
