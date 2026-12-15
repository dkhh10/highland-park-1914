// light pass 28: baked light on the bottom face of girder 357 (X 582.23-602.08, Y 141.5) along its length, in
// bake 15 (no duct) and the shipped bake 18 (duct ending at Y 142 under X 585.2). Each side with its own girder
// .glb (TEXCOORD_1), lightmapST and inst atlas.   node build/lp28/girder_ratio.mjs
import sharp from "sharp";
import { readFileSync } from "node:fs";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dequantize } from "@gltf-transform/functions";
import { MeshoptDecoder } from "meshoptimizer";
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
const IDX = 357, FT = 0.3048, SX = 0.992308;

async function side(glb, lmJson, atlasFile) {
  const doc = await io.read(glb);
  await doc.transform(dequantize());
  const node = doc.getRoot().listNodes().find((n) => n.getName().endsWith("_lod0") && n.getMesh());
  const prim = node.getMesh().listPrimitives()[0];
  const P = prim.getAttribute("POSITION"), U = prim.getAttribute("TEXCOORD_1"), I = prim.getIndices();
  const m = node.getWorldMatrix();
  const pos = (i) => { const p = P.getElement(i, []); return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]]; };
  let ymin = Infinity;
  for (let i = 0; i < P.getCount(); i++) ymin = Math.min(ymin, pos(i)[1]);
  // bottom-facing triangles at ymin
  const tris = [];
  for (let t = 0; t < I.getCount(); t += 3) {
    const v = [I.getScalar(t), I.getScalar(t + 1), I.getScalar(t + 2)];
    const p = v.map(pos);
    if (p.every((q) => Math.abs(q[1] - ymin) < 0.003)) tris.push({ p, uv: v.map((i) => U.getElement(i, [])) });
  }
  const lm = JSON.parse(readFileSync(lmJson, "utf8"));
  const st = lm.instances["env.shop.girder.20ft"].lightmapST[IDX];
  const range = lm.atlases.inst.range;
  const { data, info } = await sharp(atlasFile).raw().toBuffer({ resolveWithObject: true });
  const sample = (x, z) => {
    for (const tr of tris) {
      const [a, b, c] = tr.p;
      const d = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]);
      if (Math.abs(d) < 1e-12) continue;
      const l1 = ((x - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (z - a[2])) / d;
      const l2 = ((b[0] - a[0]) * (z - a[2]) - (x - a[0]) * (b[2] - a[2])) / d;
      const l0 = 1 - l1 - l2;
      if (l0 < -1e-6 || l1 < -1e-6 || l2 < -1e-6) continue;
      const u = l0 * tr.uv[0][0] + l1 * tr.uv[1][0] + l2 * tr.uv[2][0], v = l0 * tr.uv[0][1] + l1 * tr.uv[1][1] + l2 * tr.uv[2][1];
      const px = Math.floor((u * st[0] + st[2]) * info.width), py = Math.floor((v * st[1] + st[3]) * info.height);
      const k = (py * info.width + px) * info.channels;
      const lin = [0, 1, 2].map((ch) => Math.pow(data[k + ch] / 255, 2.2) * range);
      return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
    }
    return NaN;
  };
  return { sample, ntris: tris.length, zr: [Math.min(...tris.flatMap((t) => t.p.map((q) => q[2]))), Math.max(...tris.flatMap((t) => t.p.map((q) => q[2])))] };
}
const A = await side("build/lp28/girder_bake15.glb", "build/lp28/lm_bake15.json", "build/lp28/inst_bake15.webp");
const B = await side("assets/env/env.shop.girder.20ft.glb", "assets/light/shop_se.lightmap.json", "assets/light/shop_se.inst.lm.webp");
console.log(`bottom-face triangles: bake15 ${A.ntris}, bake18 ${B.ntris}; local z range ${A.zr.map((v) => v.toFixed(3))}`);
const z = (A.zr[0] + A.zr[1]) / 2;
const rows = [];
for (let X = 582.6; X <= 601.8; X += 0.4) {
  const x = ((X - 582.230769) / SX) * FT;
  const a = A.sample(x, z), b = B.sample(x, z);
  rows.push([X, a, b, b / a]);
}
for (const r of rows) console.log(`X ${r[0].toFixed(1)}  bake15 ${(r[1] * 1000).toFixed(3)}  bake18 ${(r[2] * 1000).toFixed(3)}  ratio ${r[3].toFixed(3)}`);
const near = rows.filter((r) => r[0] >= 584.2 && r[0] <= 586.2), far = rows.filter((r) => r[0] >= 588 && r[0] <= 600);
const mean = (s) => s.reduce((t, r) => t + r[3], 0) / s.length;
console.log(`mean ratio X 584.2-586.2 (at the duct end): ${mean(near).toFixed(4)}; X 588-600: ${mean(far).toFixed(4)}`);
