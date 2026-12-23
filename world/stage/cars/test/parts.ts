// The parts of the car and of the plant as the runtime has them, read from the built asset without a browser.
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import { resolve } from "node:path";
import * as THREE from "three/webgpu";
import type { Part } from "../batch";
import { makeNut, splitSteering } from "../steering";

export const parts = new Map<string, Part>();
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
for (const file of ["car", "plant"]) for (const n of (await io.read(resolve(import.meta.dirname, `../../../../assets/stage/cars/${file}.glb`))).getRoot().listNodes()) {
  const m = /^(\w+)[._](\d)$/.exec(n.getName()), prim = n.getMesh()?.listPrimitives()[0];
  if (!m || !prim) continue;
  const a = prim.getAttribute("POSITION")!, M = new THREE.Matrix4().fromArray(n.getWorldMatrix()), v = new THREE.Vector3(), e: number[] = [], out = new Float32Array(a.getCount() * 3);
  for (let i = 0; i < a.getCount(); i++) v.fromArray(a.getElement(i, e)).applyMatrix4(M).toArray(out, i * 3);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(out, 3)); const ix = prim.getIndices(); if (ix) g.setIndex([...ix.getArray()!]); g.computeBoundingSphere();
  const p = parts.get(m[1]) ?? { name: m[1], lods: [], centre: new THREE.Vector3(), radius: 0 }; p.lods[Number(m[2])] = g; if (m[2] === "0") { p.centre.copy(g.boundingSphere!.center); p.radius = g.boundingSphere!.radius; } parts.set(m[1], p);
}
splitSteering(parts); makeNut(parts);
