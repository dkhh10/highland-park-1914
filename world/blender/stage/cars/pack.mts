// Packs the raw meshes of build.py into assets/stage/cars/<set>.glb: vertex-cache order, quantised, Meshopt.
//   npx tsx world/blender/stage/cars/pack.mts [set ...]
import { Document, NodeIO } from "@gltf-transform/core";
import { EXTMeshoptCompression, KHRMeshQuantization } from "@gltf-transform/extensions";
import { quantize, reorder } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";

const REPO = resolve(import.meta.dirname, "../../../.."), IN = resolve(REPO, "build/stage_cars"), OUT = resolve(REPO, "assets/stage/cars");
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
mkdirSync(OUT, { recursive: true });
const files = readdirSync(IN).filter((f) => /^\w+\.\w+\.\d\.bin$/.test(f));
const sets = process.argv.slice(2).length ? process.argv.slice(2) : [...new Set(files.map((f) => f.split(".")[0]))];
for (const set of sets) {
  const doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene(set);
  doc.createExtension(KHRMeshQuantization).setRequired(true);
  for (const f of files.filter((x) => x.startsWith(set + ".")).sort()) {
    const b = readFileSync(resolve(IN, f)), ab = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), [nv, nf] = new Uint32Array(ab, 0, 2);
    let o = 8;
    const take = <T>(C: new (a: ArrayBuffer, o: number, n: number) => T, n: number, bytes: number) => { const r = new C(ab, o, n); o += n * bytes; return r; };
    const P = take(Float32Array, nv * 3, 4), N = take(Float32Array, nv * 3, 4), U = take(Float32Array, nv * 2, 4), C = take(Uint8Array, nv * 4, 1), I = take(Uint32Array, nf * 3, 4);
    const U16 = new Uint16Array(nv * 2);
    for (let i = 0; i < U16.length; i++) U16[i] = Math.max(0, Math.min(65535, Math.round((U[i] / 8 + 0.5) * 65535)));   // 8 m range, 0.12 mm steps
    const acc = (t: "VEC2" | "VEC3" | "VEC4" | "SCALAR", a: never, norm = false) => doc.createAccessor().setType(t).setArray(a).setNormalized(norm).setBuffer(buf);
    const prim = doc.createPrimitive().setIndices(acc("SCALAR", (nv < 65535 ? new Uint16Array(I) : new Uint32Array(I)) as never))
      .setAttribute("POSITION", acc("VEC3", new Float32Array(P) as never)).setAttribute("NORMAL", acc("VEC3", new Float32Array(N) as never))
      .setAttribute("TEXCOORD_0", acc("VEC2", U16 as never, true)).setAttribute("COLOR_0", acc("VEC4", new Uint8Array(C) as never, true));
    const [, name, lod] = f.split(".");
    scene.addChild(doc.createNode(`${name}.${lod}`).setMesh(doc.createMesh(`${name}.${lod}`).addPrimitive(prim)));
  }
  await doc.transform(reorder({ encoder: MeshoptEncoder, target: "size" }), quantize({ quantizePosition: 14, quantizeNormal: 10, pattern: /^(POSITION|NORMAL)$/ }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });
  const p = resolve(OUT, `${set}.glb`);
  await io.write(p, doc);
  console.log(set, (statSync(p).size / 1e6).toFixed(2), "MB");
}
if (!existsSync(IN)) throw new Error("run build.py first");
