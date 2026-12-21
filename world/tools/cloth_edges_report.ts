// Crowd r39 (D233 item 4): the waistcoat's open-edge loops before and after clothNormals.ts smoothEdgeLoops, per body and
// LOD, on the shipped meshes: mean turning angle per loop vertex (deg) and the largest vertex move (mm).
//   npx tsx world/tools/cloth_edges_report.ts
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { boundaryLoops, EDGE_SMOOTH_PIECES, smoothEdgeLoops, type EdgeStats } from "../src/clothNormals";

/**
 * Crowd r39 (D235 ruling 5): the depth of the teeth between the waistcoat's surface edge and its lip. Surface loops keep
 * every border vertex at lod0 (30 or more); the lip and facing loops were resampled to 14-22 points (r38). For every
 * surface-loop vertex: the distance to the nearest segment of a lip loop (m). With the r39 build (the lip takes the
 * surface's own vertices) it is 0 by construction.
 */
export function lipGap(pos: ArrayLike<number>, index: ArrayLike<number>, count: number, selected: (i: number) => boolean): number[] {
  const { loops, wpos } = boundaryLoops(pos, index, count, selected);
  // r39 build: the lips carry the surface loop's own count (30 or more), so a lip is any other loop of 9 or more
  const big = loops.filter((L) => L.length >= 30), lips = loops.filter((L) => L.length >= 9);
  const P = (i: number) => [wpos[i * 3], wpos[i * 3 + 1], wpos[i * 3 + 2]];
  const segD = (p: number[], a: number[], b: number[]) => {
    const ab = [0, 1, 2].map((k) => b[k] - a[k]), ap = [0, 1, 2].map((k) => p[k] - a[k]);
    const t = Math.max(0, Math.min(1, (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / (ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2 || 1)));
    return Math.hypot(...[0, 1, 2].map((k) => ap[k] - t * ab[k]));
  };
  const out: number[] = [];
  for (const L of big) for (const v of L) {
    const p = P(v);
    let best = Infinity;
    for (const M of lips) if (M !== L) for (let i = 0; i < M.length; i++) best = Math.min(best, segD(p, P(M[i]), P(M[(i + 1) % M.length])));
    if (best < 0.03) out.push(best);
  }
  return out;
}

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");

export let gaps: Record<string, { n: number; p50Mm: number; p95Mm: number; maxMm: number }> = {};

export async function clothEdgesReport(): Promise<Record<string, EdgeStats>> {
  await MeshoptDecoder.ready;
  const V = JSON.parse(readFileSync(resolve(REPO, "assets/char/char.worker.variants.json"), "utf8"));
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
  const pcs = new Set(EDGE_SMOOTH_PIECES.map((p) => V.pieces.indexOf(p)));
  const out: Record<string, EdgeStats> = {};
  gaps = {};
  for (const b of ["b1", "b2", "b3", "b4", "b5"]) {
    const doc = await io.read(resolve(REPO, `assets/char/char.worker.${b}.glb`));
    for (const mesh of doc.getRoot().listMeshes()) {
      const p = mesh.listPrimitives()[0];
      const flat = (k: string, size: number) => { const a = p.getAttribute(k)!; const o = new Float32Array(a.getCount() * size); const e: number[] = []; for (let i = 0; i < a.getCount(); i++) { a.getElement(i, e); for (let j = 0; j < size; j++) o[i * size + j] = e[j]; } return o; };
      const pos = flat("POSITION", 3), u1 = flat("TEXCOORD_1", 2);
      if (mesh.getName().endsWith("lod0")) {
        const g = lipGap(pos, p.getIndices()!.getArray()!, pos.length / 3, (i) => pcs.has(Math.round(u1[i * 2 + 1]))).sort((a, b) => a - b);
        if (g.length) gaps[mesh.getName()] = { n: g.length, p50Mm: +(g[g.length >> 1] * 1000).toFixed(1), p95Mm: +(g[Math.floor(g.length * 0.95)] * 1000).toFixed(1), maxMm: +(g[g.length - 1] * 1000).toFixed(1) };
      }
      out[mesh.getName()] = smoothEdgeLoops(pos, p.getIndices()!.getArray()!, pos.length / 3, (i) => pcs.has(Math.round(u1[i * 2 + 1])));
    }
  }
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  for (const [k, v] of Object.entries(await clothEdgesReport())) console.log(k.padEnd(22), JSON.stringify(v));
  for (const [k, v] of Object.entries(gaps)) console.log(k.padEnd(22), "surface edge to lip (teeth)", JSON.stringify(v));
}
