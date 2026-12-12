// Light bake 14, item 2: the baked AO (atlas alpha) and decoded light that the John R pier faces get
// through the lod0 lightmap UV (what the Cycles bake and the Blender preview use) and through the
// lod1/lod2 lightmap UV (what the runtime draws at distance), over every env.wall.bay_4storey
// instance of the shipped instance atlas. Pier front = the two largest concrete triangles pairs
// facing the hall (glTF -Z, i.e. Blender +Y, the facade side).
//   npx tsx build/bake14/pier_uv_ao.mts
import { readFileSync } from "node:fs";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import sharp from "sharp";

const ASSET = "env.wall.bay_4storey";
const meta = JSON.parse(readFileSync("assets/light/shop_se.lightmap.json", "utf8"));
const atlasMeta = meta.atlases.inst;
const STs: number[][] = meta.instances[ASSET].lightmapST;
const { data, info } = await sharp(atlasMeta.file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const { MeshoptDecoder } = await import("meshoptimizer");
await MeshoptDecoder.ready;
io.registerDependencies({ "meshopt.decoder": MeshoptDecoder });
const doc = await io.read(`assets/env/${ASSET}.glb`);
type Face = { area: number; uv: number[] };
function pierFaces(nodeName: string): Face[] {
  const node = doc.getRoot().listNodes().find((n) => n.getName() === nodeName)!;
  const M = node.getWorldMatrix();
  const xf = (p: number[]) => [0, 1, 2].map((r) => M[r] * p[0] + M[4 + r] * p[1] + M[8 + r] * p[2] + M[12 + r]);
  const faces: Face[] = [];
  for (const prim of node.getMesh()!.listPrimitives()) {
    if (prim.getMaterial()?.getName() !== "mat.env.concrete") continue;
    const pos = prim.getAttribute("POSITION")!, uv1 = prim.getAttribute("TEXCOORD_1")!;
    const idx = prim.getIndices()!;
    for (let t = 0; t < idx.getCount(); t += 3) {
      const ii = [0, 1, 2].map((j) => idx.getScalar(t + j));
      const P = ii.map((i) => xf(pos.getElement(i, [0, 0, 0]) as number[]));
      const U = ii.map((i) => uv1.getElement(i, [0, 0]) as number[]);
      const e1 = P[1].map((v, i) => v - P[0][i]), e2 = P[2].map((v, i) => v - P[0][i]);
      const c = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      const a = Math.hypot(...c) / 2;
      if (c[2] / (2 * a) > -0.9) continue; // facade side only (glTF -Z)
      const h = Math.max(...P.map((p) => p[1])) - Math.min(...P.map((p) => p[1]));
      if (h < 10) continue; // full-height pier strips only (not the floor bands or sills)
      faces.push({ area: a, uv: [(U[0][0] + U[1][0] + U[2][0]) / 3, (U[0][1] + U[1][1] + U[2][1]) / 3] });
    }
  }
  return faces;
}
const sample = (u: number, v: number) => {
  const x = Math.min(info.width - 1, Math.floor(u * info.width)), y = Math.min(info.height - 1, Math.floor(v * info.height));
  const i = (y * info.width + x) * 4;
  return { ao: data[i + 3] / 255, rgb: (data[i] + data[i + 1] + data[i + 2]) / 3 / 255 };
};
const med = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
for (const lod of ["lod0", "lod1"]) {
  const faces = pierFaces(`${ASSET}_${lod}`);
  const ao: number[] = [], enc: number[] = [];
  for (const st of STs) for (const f of faces) {
    const s = sample(f.uv[0] * st[0] + st[2], f.uv[1] * st[1] + st[3]);
    ao.push(s.ao); enc.push(s.rgb);
  }
  console.log(`${ASSET} ${lod}: ${faces.length} pier-front triangles x ${STs.length} instances; atlas alpha (baked AO) median ${med(ao).toFixed(3)} min ${Math.min(...ao).toFixed(3)} max ${Math.max(...ao).toFixed(3)}; encoded light median ${med(enc).toFixed(3)}`);
}
