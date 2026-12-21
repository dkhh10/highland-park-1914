// Crowd r39 (S382; D235 ruling 5): room for the brace ends behind the trousers' waistband, measured on the shipped lod0
// meshes at rest (bind pose). At each brace end (front |x| 0.072 s, back |x| 0.058 s, char_garment_lod.braces), at
// BRACE_TUCK (15 mm x s) under the trousers' top edge there, a ray along the body's front-back axis meets the trousers
// (outer) and the shirt (inner). gap = trousers - shirt (m). The tucked end sits BRACE_TUCK_CLEAR (1.5 mm) over the shirt
// after the resolve (char_resolve; 4 mm elsewhere). outer: hidden behind the trousers' outer surface with 1 mm to spare
// (gap >= 1.5 + 1 mm). facing: also behind the waistband's facing, which lies the cloth thickness (4 mm x s, FABRIC_T)
// inside it (gap >= 1.5 + 4 s mm); short of that the end crosses the facing, seen only looking down into the band.
// glTF frame: +Y up, the man faces +Z, his right is -X.
//   npx tsx world/tools/brace_tuck_check.ts
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const H = { b1: 1.70, b2: 1.80, b3: 1.62, b4: 1.73, b5: 1.65 } as const;   // char_rig.BODY_TYPES
export const TUCK = 0.015, CLEAR = 0.0015, CLOTH = 0.004, MARGIN = 0.001;
export interface TuckRow { body: string; end: string; topY: number; gapMm: number | null; outer: boolean; facing: boolean }

type Tri = [number[], number[], number[]];
function hitZ(tris: Tri[], x: number, y: number, side: 1 | -1): number | null {
  // the outermost crossing of the line (x, y, z) on the given side (front +1: largest z; back -1: smallest z)
  let best: number | null = null;
  for (const [a, b, c] of tris) {
    const d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
    if (Math.abs(d) < 1e-12) continue;
    const u = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / d;
    const v = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / d;
    if (u < 0 || v < 0 || u + v > 1) continue;
    const z = a[2] + u * (b[2] - a[2]) + v * (c[2] - a[2]);
    if (best === null || (side > 0 ? z > best : z < best)) best = z;
  }
  return best;
}

export async function braceTuck(): Promise<TuckRow[]> {
  await MeshoptDecoder.ready;
  const V = JSON.parse(readFileSync(resolve(REPO, "assets/char/char.worker.variants.json"), "utf8"));
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
  const rows: TuckRow[] = [];
  for (const [b, h] of Object.entries(H)) {
    const s = h / 1.7;
    const doc = await io.read(resolve(REPO, `assets/char/char.worker.${b}.glb`));
    const mesh = doc.getRoot().listMeshes().find((m) => m.getName().endsWith("lod0"))!;
    const p = mesh.listPrimitives()[0];
    const P = p.getAttribute("POSITION")!, U1 = p.getAttribute("TEXCOORD_1")!, I = p.getIndices()!.getArray()!;
    const e: number[] = [], f: number[] = [];
    const pos: number[][] = [], pc: number[] = [];
    for (let i = 0; i < P.getCount(); i++) { P.getElement(i, e); U1.getElement(i, f); pos.push([...e]); pc.push(Math.round(f[1])); }
    const tris = (piece: string): Tri[] => {
      const k = V.pieces.indexOf(piece), out: Tri[] = [];
      for (let t = 0; t < I.length; t += 3) if (pc[I[t]] === k && pc[I[t + 1]] === k && pc[I[t + 2]] === k) out.push([pos[I[t]], pos[I[t + 1]], pos[I[t + 2]]]);
      return out;
    };
    const tr = tris("trousers"), sh = [...tris("shirt_long")];
    const kT = V.pieces.indexOf("trousers");
    const zc = pos.filter((_, i) => pc[i] === kT).reduce((a, q) => a + q[2], 0) / pos.filter((_, i) => pc[i] === kT).length;
    for (const [end, x, side] of [["front L", 0.072 * s, 1], ["front R", -0.072 * s, 1], ["back L", 0.058 * s, -1], ["back R", -0.058 * s, -1]] as const) {
      const near = pos.filter((q, i) => pc[i] === kT && Math.abs(q[0] - x) < 0.025 * s && (q[2] - zc) * side > 0);
      const top = Math.max(...near.map((q) => q[1]));
      const y = top - TUCK * s;
      const zt = hitZ(tr, x, y, side), zs = hitZ(sh, x, y, side);
      const gap = zt !== null && zs !== null ? (zt - zs) * side : null;
      rows.push({ body: b, end, topY: +top.toFixed(3), gapMm: gap === null ? null : +(gap * 1000).toFixed(1), outer: gap !== null && gap >= CLEAR + MARGIN, facing: gap !== null && gap >= CLEAR + CLOTH * s });
    }
  }
  return rows;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) for (const r of await braceTuck()) console.log(JSON.stringify(r));
