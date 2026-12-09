// Lists material names and vertex attributes per glb (frontend binding check).
//   node tools/inspect_glb_materials.mjs assets/mach/*.glb
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
for (const f of process.argv.slice(2)) {
  const doc = await io.read(f);
  const mats = new Set();
  const attrs = new Set();
  for (const m of doc.getRoot().listMeshes())
    for (const p of m.listPrimitives()) {
      mats.add(p.getMaterial()?.getName());
      attrs.add(p.listSemantics().join(","));
    }
  console.log(f.split("/").pop(), [...mats].join(" "), "|", [...attrs].join(" / "));
}
