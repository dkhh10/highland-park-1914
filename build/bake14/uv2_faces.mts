// Light bake 14, item 2: TEXCOORD_1 (lightmap UV) per triangle of an asset's first LOD, grouped by
// material and facing; flags triangles whose lightmap-UV area is (near) zero while their 3D area is
// not (the whole face shares one texel: 'borrowing' faces of build_env.lightmap_pack).
//   npx tsx build/bake14/uv2_faces.mts assets/env/env.wall.bay_4storey.glb [atlasPx]
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";

const file = process.argv[2];
const px = +(process.argv[3] ?? 128);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
try { const { MeshoptDecoder } = await import("meshoptimizer"); await MeshoptDecoder.ready; io.registerDependencies({ "meshopt.decoder": MeshoptDecoder }); } catch { /* no meshopt */ }
const doc = await io.read(file);
for (const node of doc.getRoot().listNodes().filter((n) => n.getMesh())) {
const mesh = node.getMesh()!;
const M = node.getWorldMatrix();
const xf = (p: number[]) => [0, 1, 2].map((r) => M[r] * p[0] + M[4 + r] * p[1] + M[8 + r] * p[2] + M[12 + r]);
console.log("mesh", mesh.getName(), "node", node.getName(), "scale", [M[0], M[5], M[10]].map((v) => v.toFixed(4)).join(","));
for (const prim of mesh.listPrimitives()) {
  const mat = prim.getMaterial()?.getName() ?? "?";
  const pos = prim.getAttribute("POSITION")!, uv1 = prim.getAttribute("TEXCOORD_1");
  if (!uv1) { console.log(mat, "no TEXCOORD_1"); continue; }
  const idx = prim.getIndices();
  const n = idx ? idx.getCount() : pos.getCount();
  const I = (k: number) => (idx ? idx.getScalar(k) : k);
  const groups: Record<string, { tris: number; area3: number; areaUV: number; zeroUV: number; zeroArea3: number; ex: string[] }> = {};
  for (let t = 0; t < n; t += 3) {
    const P = [0, 1, 2].map((j) => xf(pos.getElement(I(t + j), [0, 0, 0]) as number[]));
    const U = [0, 1, 2].map((j) => uv1.getElement(I(t + j), [0, 0]) as number[]);
    const e1 = P[1].map((v, i) => v - P[0][i]), e2 = P[2].map((v, i) => v - P[0][i]);
    const c = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const a3 = Math.hypot(...c) / 2;
    const nrm = c.map((v) => v / (2 * a3 || 1));
    const aUV = Math.abs((U[1][0] - U[0][0]) * (U[2][1] - U[0][1]) - (U[2][0] - U[0][0]) * (U[1][1] - U[0][1])) / 2 * px * px;
    const ax = nrm.map(Math.abs);
    const k = ax.indexOf(Math.max(...ax));
    const face = ["x", "y", "z"][k] + (nrm[k] > 0 ? "+" : "-");
    const key = `${mat} ${face}`;
    const g = (groups[key] ??= { tris: 0, area3: 0, areaUV: 0, zeroUV: 0, zeroArea3: 0, ex: [] });
    g.tris++; g.area3 += a3; g.areaUV += aUV;
    if (aUV < 0.05 && a3 > 0.01) {
      g.zeroUV++; g.zeroArea3 += a3;
      if (g.ex.length < 3) g.ex.push(`tri ${P.map((p) => p.map((v) => v.toFixed(2)).join(",")).join(" | ")} uv ${U.map((u) => u.map((v) => (v * px).toFixed(2)).join(",")).join(" | ")}`);
    }
  }
  for (const [k, g] of Object.entries(groups).sort()) {
    console.log(`${k.padEnd(30)} tris ${String(g.tris).padStart(4)}  area ${g.area3.toFixed(2)} m2  UV ${g.areaUV.toFixed(1)} texels  zero-UV tris ${g.zeroUV} (${g.zeroArea3.toFixed(2)} m2)`);
    for (const e of g.ex) console.log("     ", e);
  }
}
}
