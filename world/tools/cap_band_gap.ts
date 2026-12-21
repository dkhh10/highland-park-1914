// Crowd r39b (D239 ruling 2c, "caps read oversized or floating"): at rest on the packed lod0 glbs, for each headwear
// piece, the distance from each band vertex (region cap_band) to the nearest head vertex of the body piece (skin_head,
// hair, neck), by side (front, side, back of the head); median and p90 (mm). Usage: npx tsx world/tools/cap_band_gap.ts [root]
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";

const ROOT = process.argv[2] ?? process.cwd();
await MeshoptDecoder.ready;
const V = JSON.parse(readFileSync(resolve(ROOT, "assets/char/char.worker.variants.json"), "utf8"));
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
const HEAD = ["skin_head", "hair", "neck"].map((r) => V.regions.indexOf(r)), BAND = V.regions.indexOf("cap_band");
const PCS = ["cap_flat", "cap_flat_low", "cap_flat_back", "cap_knit", "hat_felt", "hat_bowler"].map((p) => V.pieces.indexOf(p));
for (const b of ["b1", "b2", "b3", "b4", "b5"]) {
  const p = (await io.read(resolve(ROOT, `assets/char/char.worker.${b}.glb`))).getRoot().listMeshes().find((m) => m.getName().endsWith("lod0"))!.listPrimitives()[0];
  const flat = (k: string, size: number) => { const a = p.getAttribute(k)!; const o = new Float32Array(a.getCount() * size); const e: number[] = []; for (let i = 0; i < a.getCount(); i++) { a.getElement(i, e); for (let j = 0; j < size; j++) o[i * size + j] = e[j]; } return o; };
  const pos = flat("POSITION", 3), u0 = flat("TEXCOORD_0", 2), u1 = flat("TEXCOORD_1", 2);
  const n = pos.length / 3;
  const reg = (i: number) => Math.min(15, Math.floor(u0[i * 2] * 16)), pc = (i: number) => Math.round(u1[i * 2 + 1]);
  const head: number[] = [];
  let zc = 0, k = 0;
  for (let i = 0; i < n; i++) if (pc(i) === 0 && HEAD.includes(reg(i)) && pos[i * 3 + 1] > 1.3) { head.push(i); zc += pos[i * 3 + 2]; k++; }
  zc /= k;
  const out: string[] = [];
  for (const pcI of PCS) {
    const bySide: Record<string, number[]> = { front: [], side: [], back: [] };
    for (let i = 0; i < n; i++) {
      if (pc(i) !== pcI || reg(i) !== BAND) continue;
      let best = Infinity;
      for (const j of head) best = Math.min(best, Math.hypot(pos[i * 3] - pos[j * 3], pos[i * 3 + 1] - pos[j * 3 + 1], pos[i * 3 + 2] - pos[j * 3 + 2]));
      const dz = pos[i * 3 + 2] - zc;
      bySide[dz > 0.04 ? "front" : dz < -0.04 ? "back" : "side"].push(best * 1000);
    }
    const st = (a: number[]) => { if (!a.length) return "-"; a.sort((x, y) => x - y); return `${a[a.length >> 1].toFixed(1)}/${a[Math.floor(a.length * 0.9)].toFixed(1)}`; };
    out.push(`${V.pieces[pcI]} f ${st(bySide.front)} s ${st(bySide.side)} b ${st(bySide.back)}`);
  }
  console.log(`${b}: ${out.join(" | ")}`);
}
