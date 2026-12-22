// Stands, trucks, lines and hoists of both years on frames of the real simulation: every part exists, every
// number is finite, nothing exceeds its instance budget, and a hanging motor never jumps.
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import { resolve } from "node:path";
import * as THREE from "three/webgpu";
import { describe, expect, it } from "vitest";
import { run } from "../../core/test/helpers";
import type { Part } from "../batch";
import { CAP } from "../caps";
import { Shares } from "../car";
import { Loads, Plant } from "../plant";

const parts = new Map<string, Part>();
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
for (const set of ["car", "plant"]) for (const n of (await io.read(resolve(import.meta.dirname, `../../../../assets/stage/cars/${set}.glb`))).getRoot().listNodes()) {
  const m = /^(\w+)[._](\d)$/.exec(n.getName()), prim = n.getMesh()?.listPrimitives()[0];
  if (!m || !prim) continue;
  const a = prim.getAttribute("POSITION")!, M = new THREE.Matrix4().fromArray(n.getWorldMatrix()), v = new THREE.Vector3(), e: number[] = [], out = new Float32Array(a.getCount() * 3);
  for (let i = 0; i < a.getCount(); i++) v.fromArray(a.getElement(i, e)).applyMatrix4(M).toArray(out, i * 3);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(out, 3));
  const p = parts.get(m[1]) ?? { name: m[1], lods: [], centre: new THREE.Vector3(), radius: 0 }; p.lods[Number(m[2])] = g; parts.set(m[1], p);
}

describe.each([["1913", 30], ["1914", 200]] as const)("plant %s", (year, seconds) => {
  it("draws known parts, finite, within budget, without jumps", () => {
    const count = new Map<string, number>(), most = new Map<string, number>(), last = new Map<string, THREE.Vector3>(), bad = new Set<string>();
    const here = new Set<string>(); let at = 0, far = 0, who = "";
    const plant = new Plant(new Loads(parts), (part, key, m) => {
      if (!parts.has(part)) bad.add(part);
      for (const x of m.elements) if (!Number.isFinite(x)) throw new Error(`${part} ${key}: not finite`);
      count.set(part, (count.get(part) ?? 0) + 1);
      if (/hang|^hook$/.test(`${part === "hook" ? part : key}`)) { const k = `${part}/${key}`, q = new THREE.Vector3().setFromMatrixPosition(m), p = last.get(k); if (p && p.distanceTo(q) > far) { far = p.distanceTo(q); who = `${k} at ${at.toFixed(1)} s`; } last.set(k, q); here.add(k); }
    });
    let kitsAndCars = 0; const shares = new Shares();
    run(year, seconds, (g) => {
      const f = { ...g, cars: shares.apply(g) };
      at += 0.1; count.clear(); for (const k of last.keys()) if (!here.has(k)) last.delete(k);
      here.clear();
      if (year === "1913") plant.year1913(f, []); else plant.year1914(f, []);
      for (const [k, n] of count) most.set(k, Math.max(most.get(k) ?? 0, n));
      kitsAndCars = Math.max(kitsAndCars, f.cars.length);
    }, { dtMs: 100, viewMs: 100 });
    console.log(year, "cars", kitsAndCars, "largest step of a hanging motor or hook", far.toFixed(3), who, JSON.stringify(Object.fromEntries(most)));
    expect([...bad]).toEqual([]);
    expect(far).toBeLessThan(0.25);
    for (const [k, n] of most) expect(n, k).toBeLessThanOrEqual(CAP[k] ?? 220);
  }, 240_000);
});
