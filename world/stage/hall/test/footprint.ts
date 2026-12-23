// What stands on the floor of the hall, as cells of 5 cm in plan with the height they reach, taken from the kit's own meshes.
import { resolve } from "node:path";
import { readFileSync } from "node:fs";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import type { Year } from "../../contract";
import type { HallLayout } from "../constants";

const DIR = resolve(import.meta.dirname, "../../../../assets/stage/hall"), CELL = 0.05;
export interface Standing { part: string; row: number; /** Plant X and Y (m) of its origin. */ at: [number, number]; /** World x, z, lowest and highest point of every cell. */ cells: Float32Array }

/** Things of a year between two heights (m); `parts` picks classes and names. */
export async function standing(year: Year, low: number, high: number, wanted: (name: string, cls: string) => boolean): Promise<Standing[]> {
  await MeshoptDecoder.ready;
  const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder }).read(resolve(DIR, "kit.glb"));
  const L = JSON.parse(readFileSync(resolve(DIR, "layout.json"), "utf8")) as HallLayout, meta = JSON.parse(readFileSync(resolve(DIR, "parts.json"), "utf8")) as Record<string, { cls: string; lods: number[] }>;
  const nodes = new Map(doc.getRoot().listNodes().filter((n) => n.getMesh()).map((n) => [n.getName().replace(/[._]?L(\d)$/, ".L$1"), n]));
  const out: Standing[] = [];
  for (const [part, rows] of Object.entries(L.sets[year])) {
    if (!wanted(part, meta[part].cls)) continue;
    const pts: number[] = [], seen = new Set<number>(), n = nodes.get(`${part}.L${Math.min(1, meta[part].lods.length - 1)}`)!, m = n.getWorldMatrix();
    for (const p of n.getMesh()!.listPrimitives()) {
      const a = p.getAttribute("POSITION")!, ix = p.getIndices()!, v = [0, 1, 2].map(() => [0, 0, 0]);
      const get = (i: number, o: number[]) => { const e = a.getElement(i, [0, 0, 0]); for (let k = 0; k < 3; k++) o[k] = m[k] * e[0] + m[k + 4] * e[1] + m[k + 8] * e[2] + m[k + 12]; };
      for (let t = 0; t < ix.getCount(); t += 3) {
        for (let k = 0; k < 3; k++) get(ix.getScalar(t + k), v[k]);
        const side = Math.max(...[0, 1, 2].map((k) => Math.hypot(v[k][0] - v[(k + 1) % 3][0], v[k][1] - v[(k + 1) % 3][1], v[k][2] - v[(k + 1) % 3][2]))), s = Math.max(1, Math.ceil(side / 0.04));
        for (let i = 0; i <= s; i++) for (let j = 0; j <= s - i; j++) { const b = i / s, c = j / s, d = 1 - b - c; const q = [0, 1, 2].map((k) => v[0][k] * d + v[1][k] * b + v[2][k] * c), id = (Math.round(q[0] * 50) + 2048) + 4096 * (Math.round(q[1] * 50) + 2048) + 16777216 * (Math.round(q[2] * 50) + 2048);
          if (!seen.has(id)) { seen.add(id); pts.push(...q); } }
      }
    }
    rows.forEach((r, row) => {
      const w = (r[3] * Math.PI) / 180, co = Math.cos(w), si = Math.sin(w), cells = new Map<number, [number, number, number, number]>();
      for (let i = 0; i < pts.length; i += 3) {
        const y = pts[i + 1] * r[5] + r[2]; if (y < low || y > high) continue;
        const px = pts[i] * r[4], pz = pts[i + 2] * r[4], x = r[0] + co * px + si * pz, z = -r[1] - si * px + co * pz, k = Math.round(x / CELL) * 65536 + Math.round(z / CELL), q = cells.get(k);
        if (q) { q[2] = Math.min(q[2], y); q[3] = Math.max(q[3], y); } else cells.set(k, [x, z, y, y]);
      }
      if (cells.size) out.push({ part, row, at: [r[0], r[1]], cells: new Float32Array([...cells.values()].flat()) });
    });
  }
  return out;
}
