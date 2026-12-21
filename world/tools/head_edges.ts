// Crowd r39b (D239 ruling 2a): white torn patches at nape, ears and temples. Offline, on the packed lod0 glbs of one
// checkout: the open edges of the body piece's head (above the neck base), where the skin or hair shell ends with
// nothing of the body behind it, grouped by region and by side of the head; and the hair shell's lowest point at
// the back. Usage: npx tsx world/tools/head_edges.ts [checkout root]
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";

const ROOT = process.argv[2] ?? process.cwd();
await MeshoptDecoder.ready;
const V = JSON.parse(readFileSync(resolve(ROOT, "assets/char/char.worker.variants.json"), "utf8"));
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
const BODY = V.pieces.indexOf("body");
for (const b of ["b1", "b2", "b3", "b4", "b5"]) {
  const doc = await io.read(resolve(ROOT, `assets/char/char.worker.${b}.glb`));
  const mesh = doc.getRoot().listMeshes().find((m) => m.getName().endsWith("lod0"))!;
  const p = mesh.listPrimitives()[0];
  const flat = (k: string, size: number) => { const a = p.getAttribute(k); if (!a) return null; const o = new Float32Array(a.getCount() * size); const e: number[] = []; for (let i = 0; i < a.getCount(); i++) { a.getElement(i, e); for (let j = 0; j < size; j++) o[i * size + j] = e[j]; } return o; };
  const pos = flat("POSITION", 3)!, u0 = flat("TEXCOORD_0", 2)!, u1 = flat("TEXCOORD_1", 2)!;
  const idx = p.getIndices()!.getArray()!;
  const n = pos.length / 3;
  const reg = (i: number) => V.regions[Math.min(15, Math.floor(u0[i * 2] * 16))];
  const pc = (i: number) => Math.round(u1[i * 2 + 1]);
  // head box from the skin_head vertices
  let yTop = -1e9, zMin = 1e9, zMax = -1e9;
  for (let i = 0; i < n; i++) if (pc(i) === BODY && reg(i) === "skin_head") { yTop = Math.max(yTop, pos[i * 3 + 1]); zMin = Math.min(zMin, pos[i * 3 + 2]); zMax = Math.max(zMax, pos[i * 3 + 2]); }
  const yBase = yTop - 0.30;
  const key = (i: number) => `${Math.round(pos[i * 3] * 2e4)},${Math.round(pos[i * 3 + 1] * 2e4)},${Math.round(pos[i * 3 + 2] * 2e4)}`;
  const weld = new Map<string, number>(); const W = new Int32Array(n).fill(-1);
  for (let i = 0; i < n; i++) if (pc(i) === BODY) { const k = key(i); if (!weld.has(k)) weld.set(k, i); W[i] = weld.get(k)!; }
  const ec = new Map<string, [number, number, number]>();
  for (let t = 0; t < idx.length; t += 3) {
    const v = [idx[t], idx[t + 1], idx[t + 2]];
    if (!v.every((i) => pc(i) === BODY)) continue;
    for (let a = 0; a < 3; a++) {
      const x = W[v[a]], y = W[v[(a + 1) % 3]];
      const k = x < y ? `${x}_${y}` : `${y}_${x}`;
      const e = ec.get(k); if (e) e[2]++; else ec.set(k, [x, y, 1]);
    }
  }
  const zc = 0.5 * (zMin + zMax);
  // crack test (r39b): every open edge between neck and skin_head: distance from its midpoint to the nearest open-edge
  // vertex that is not its own; over 1 mm the skin is open there (a gap, see-through to whatever lies behind)
  const openV: number[] = [];
  for (const [x, y, c] of ec.values()) if (c === 1) openV.push(x, y);
  const cracks: number[] = [];
  for (const [x, y, c] of ec.values()) {
    if (c !== 1) continue;
    const rs = [reg(x), reg(y)].sort().join("/");
    if (rs !== "neck/skin_head") continue;
    const m = [0, 1, 2].map((a) => 0.5 * (pos[x * 3 + a] + pos[y * 3 + a]));
    let best = Infinity;
    for (const v of openV) if (v !== x && v !== y) best = Math.min(best, Math.hypot(pos[v * 3] - m[0], pos[v * 3 + 1] - m[1], pos[v * 3 + 2] - m[2]));
    cracks.push(best);
  }
  const groups = new Map<string, { n: number; len: number }>();
  for (const [x, y, c] of ec.values()) {
    if (c !== 1) continue;
    const my = 0.5 * (pos[x * 3 + 1] + pos[y * 3 + 1]);
    if (my < yBase) continue;
    const mz = 0.5 * (pos[x * 3 + 2] + pos[y * 3 + 2]), mx = 0.5 * (pos[x * 3] + pos[y * 3]);
    const side = mz < zc - 0.03 ? "back" : mz > zc + 0.03 ? "front" : Math.abs(mx) > 0.05 ? "side" : "mid";
    const g = `${[reg(x), reg(y)].sort().join("/")} ${side} ${(yTop - my) * 100 < 12 ? "upper" : "lower"}`;
    const len = Math.hypot(pos[x * 3] - pos[y * 3], pos[x * 3 + 1] - pos[y * 3 + 1], pos[x * 3 + 2] - pos[y * 3 + 2]);
    const s = groups.get(g) ?? { n: 0, len: 0 }; s.n++; s.len += len; groups.set(g, s);
  }
  cracks.sort((a, c) => a - c);
  console.log(`${b} neck/skin_head open edges ${cracks.length}; nearest other open vertex (mm): ${cracks.map((d) => (d * 1000).toFixed(1)).join(" ")}`);
  console.log(`${b} (head top y ${yTop.toFixed(3)}, z ${zMin.toFixed(3)}..${zMax.toFixed(3)})`);
  for (const [g, s] of [...groups.entries()].sort((a, c) => c[1].len - a[1].len)) console.log(`  ${g.padEnd(36)} edges ${String(s.n).padStart(4)}  length ${(s.len * 100).toFixed(1)} cm`);
}
