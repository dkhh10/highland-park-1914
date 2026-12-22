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
import { Shares, groupsOf } from "../car";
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
    const here = new Set<string>(); let at = 0, far = 0, who = "", lean = 0, leanAt = "", tilt = 0; const hoist = new Map<number, THREE.Vector3>();
    const plant = new Plant(new Loads(parts), (part, key, m) => {
      if (!parts.has(part)) bad.add(part);
      for (const x of m.elements) if (!Number.isFinite(x)) throw new Error(`${part} ${key}: not finite`);
      count.set(part, (count.get(part) ?? 0) + 1);
      if (part === "hoist") hoist.set(Number(key), new THREE.Vector3().setFromMatrixPosition(m));
      if (part === "hook") { const h = hoist.get(Number(key))!, q = new THREE.Vector3().setFromMatrixPosition(m); const v = (Math.atan2(Math.hypot(q.x - h.x, q.z - h.z), h.y - q.y) * 180) / Math.PI; if (v > lean) { lean = v; leanAt = `${at.toFixed(1)} s, chain ${(h.y - q.y).toFixed(2)} m`; } }
      if (part === "motor" && /hang|^op/.test(String(key))) tilt = Math.max(tilt, (Math.acos(Math.min(1, m.elements[5])) * 180) / Math.PI);
      if (/hang|^op|^hook$|^sling$/.test(`${part === "hook" || part === "sling" ? part : key}`)) { const k = `${part}/${key}`, q = new THREE.Vector3().setFromMatrixPosition(m), p = last.get(k); if (p && p.distanceTo(q) > far) { far = p.distanceTo(q); who = `${k} at ${at.toFixed(1)} s`; } last.set(k, q); here.add(k); }
    });
    let kitsAndCars = 0, motors = -1, stock = 0, was = ""; const lost: string[] = [], shares = new Shares();
    run(year, seconds, (g) => {
      const f = { ...g, cars: shares.apply(g) };
      at += 0.1; count.clear(); for (const k of last.keys()) if (!here.has(k)) last.delete(k);
      here.clear();
      if (year === "1913") plant.year1913(f, []); else plant.year1914(f, []);
      // a motor never vanishes or comes from nowhere: stock, hoist and frames together hold the same number until a load arrives
      if (year === "1914") {
        const n = (count.get("motor") ?? 0) + f.cars.filter((c) => groupsOf(year, c.stage, c.fitted).has("motor")).length, now = String(f.cars.map((c) => c.id)), pile = f.piles.reduce((a, p) => a + (/motors/.test(p.id) ? p.count : 0), 0);
        if (motors >= 0 && now === was && pile <= stock && n !== motors) lost.push(`${at.toFixed(1)} s: ${motors} -> ${n}`);
        stock = pile;
        motors = n; was = now;
      }
      for (const [k, n] of count) most.set(k, Math.max(most.get(k) ?? 0, n));
      kitsAndCars = Math.max(kitsAndCars, f.cars.length);
    }, { dtMs: 100, viewMs: 100 });
    console.log(year, "cars", kitsAndCars, "largest step of a hanging motor or hook", far.toFixed(3), who, `chains lean ${lean.toFixed(2)} deg (${leanAt}), motor tilts ${tilt.toFixed(2)} deg`, JSON.stringify(Object.fromEntries(most)));
    expect([...bad]).toEqual([]);
    expect(lost).toEqual([]);
    expect(far).toBeLessThan(0.25);
    expect(lean).toBeLessThan(4);
    expect(tilt).toBeLessThan(1);
    for (const [k, n] of most) expect(n, k).toBeLessThanOrEqual(CAP[k] ?? 220);
  }, 240_000);
});
