/**
 * Slice 2 lighting (light-johnr): input of the John R Final Assembly bake (world/blender/light_johnr.py).
 * Writes build/light_johnr/ (git-ignored):
 *  - scene.json: the room fabric of expandJohnRInstances() (world/src/johnR.ts) and the line hardware
 *    of roomHardware() (world/src/chassisLayout.ts), in plant feet, with the shipped .glb of every
 *    asset, its SHA-256 (the runtime bake check compares the loaded file against it) and the derived
 *    numbers (line axes, rows, extent) the bake and the floor mask need;
 *  - glb/<assetId>.glb: the SHIPPED files with the meshopt compression and quantization removed
 *    (Blender's importer reads neither), so the bake sees exactly the geometry the viewer draws.
 * Run from the repository root: npx tsx world/tools/prep_johnr_bake.ts
 */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dequantize } from "@gltf-transform/functions";
import { MeshoptDecoder } from "meshoptimizer";
import { loadPlant } from "../src/layout";
import { expandJohnRInstances, type ParamTable } from "../src/johnR";
import { roomHardware } from "../src/chassisLayout";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT = join(root, "build/light_johnr");
mkdirSync(join(OUT, "glb"), { recursive: true });

const plant = loadPlant(JSON.parse(readFileSync(join(root, "world/layout/plant.json"), "utf8")));
const tables: ParamTable[] = [JSON.parse(readFileSync(join(root, "sim/params/chassis_B.json"), "utf8"))];
const fabric = expandJohnRInstances(plant, tables);
const hw = roomHardware(fabric.derived);
const manifest = JSON.parse(readFileSync(join(root, "assets/manifest.json"), "utf8")) as { assets: { id: string; file: string }[] };
const fileOf = (id: string) => manifest.assets.find((a) => a.id === id)?.file ?? null;

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
const hardware: Record<string, { X: number; Y: number; Z: number; rotZ: number; sx: number; line: number | null }[]> = {};
for (const h of hw) (hardware[h.asset] ??= []).push({ X: h.X, Y: h.Y, Z: h.Z, rotZ: h.rotZ, sx: h.sx ?? 1, line: h.line });
const assets: Record<string, { file: string; sha256: string; decoded: string }> = {};
for (const id of [...Object.keys(fabric.assets), ...Object.keys(hardware)]) {
  const f = fileOf(id);
  if (!f) {
    console.warn(`not in the manifest: ${id}`);
    continue;
  }
  const bytes = readFileSync(join(root, f));
  const doc = await io.readBinary(new Uint8Array(bytes));
  await doc.transform(dequantize());
  for (const e of doc.getRoot().listExtensionsUsed()) if (/meshopt|quantization/i.test(e.extensionName)) e.dispose();
  const dst = join(OUT, "glb", `${id}.glb`);
  writeFileSync(dst, await io.writeBinary(doc));
  assets[id] = { file: f, sha256: createHash("sha256").update(bytes).digest("hex"), decoded: dst };
}
const scene = {
  generatedFrom: "world/tools/prep_johnr_bake.ts: expandJohnRInstances + roomHardware (State B)",
  derived: fabric.derived,
  fabric: fabric.assets,
  hardware,
  assets,
};
writeFileSync(join(OUT, "scene.json"), JSON.stringify(scene, null, 1) + "\n");
for (const [id, l] of Object.entries(fabric.assets)) console.log(`fabric ${id}: ${l.length}`);
for (const [id, l] of Object.entries(hardware)) console.log(`hardware ${id}: ${l.length}`);
console.log(`wrote ${join(OUT, "scene.json")}`);
