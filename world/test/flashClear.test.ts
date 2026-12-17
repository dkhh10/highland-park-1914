// fe-flash-clear (D178): the flash pan rule's clearance constraint (world/src/lit/flashClear.ts).

import { describe, expect, it } from "vitest";
import * as THREE from "three/webgpu";
import { candidates, gatherTriangles, lampPoint, placeLamp, type ClearRule, type LampFrame } from "../src/lit/flashClear";
import { flashClearRule } from "../src/lit/litConstants";
import lighting from "../lighting/shop_se.json";
import lamp from "../lighting/flash_lamp.json";

const RULE: ClearRule = { clearance_m: 0.3, step_m: 0.05, side_m: [0.3, 1.2], fore_m: [-0.5, 0.3], heightMin_m: 2.06 };
// camera at the origin, lens 1.5 m up, looking along world -z; right = +x
const frame = (): LampFrame => ({ cp: new THREE.Vector3(0, 1.5, 0), right: new THREE.Vector3(1, 0, 0), fwd: new THREE.Vector3(0, 0, -1), off: new THREE.Vector3() });
const NOMINAL = { side: -0.6, fore: 0, up: 2.438 - 1.5 };

/** A horizontal pipe along world x at height y and depth z, radius r, as a closed triangle mesh. */
function pipe(y: number, z: number, r: number) {
  const g = new THREE.CylinderGeometry(r, r, 20, 16, 1);
  g.rotateZ(Math.PI / 2);
  const m = new THREE.Mesh(g, new THREE.MeshBasicNodeMaterial());
  m.position.set(0, y, z);
  m.name = "test.pipe";
  const root = new THREE.Group();
  root.add(m);
  return root;
}

describe("flash lamp clearance", () => {
  it("reads its constants from the data (flash_lamp.json rule, shop_se.json pan ranges)", () => {
    const r = flashClearRule()!;
    const pan = (lighting as any).flash.pan;
    expect(r.clearance_m).toBe((lamp as any).rule.clearance_m);
    expect(r.step_m).toBe((lamp as any).rule.step_m);
    expect(r.side_m).toEqual(pan.side_src18.range_m);
    expect(r.fore_m).toEqual(pan.fore_src.range_m);
    expect(r.heightMin_m).toBe(pan.height_src.range_m[0]);
  });

  it("search order: nominal first, same side only, never above the nominal, nearest first, down to the lower bound", () => {
    const c = candidates(NOMINAL, 1.5, RULE);
    expect(c[0]).toEqual(NOMINAL);
    expect(c.every((p) => p.side < 0 && -p.side >= 0.3 - 1e-9 && -p.side <= 1.2 + 1e-9)).toBe(true);
    expect(c.every((p) => p.fore >= -0.5 - 1e-9 && p.fore <= 0.3 + 1e-9)).toBe(true);
    expect(Math.max(...c.map((p) => p.up))).toBeCloseTo(NOMINAL.up, 9);
    expect(Math.min(...c.map((p) => p.up + 1.5))).toBeGreaterThanOrEqual(2.06 - 1e-9);
    const level0 = c.filter((p) => Math.abs(p.up - NOMINAL.up) < 1e-9);
    const d = level0.map((p) => Math.hypot(p.side - NOMINAL.side, p.fore - NOMINAL.fore));
    for (let i = 1; i < d.length; i++) expect(d[i]).toBeGreaterThanOrEqual(d[i - 1] - 1e-12);
    // every lower level comes after the whole nominal level
    expect(c.findIndex((p) => p.up < NOMINAL.up - 1e-9)).toBe(level0.length);
  });

  it("a clear nominal is kept exactly", () => {
    const tris = gatherTriangles([pipe(3.5, 0, 0.08)], new THREE.Box3(new THREE.Vector3(-5, 0, -5), new THREE.Vector3(5, 5, 5)));
    const r = placeLamp(frame(), NOMINAL, RULE, (p) => tris.nearest(p));
    expect(r.moved).toBe(false);
    expect(r.placed).toEqual(NOMINAL);
    expect(r.dNominal.d).toBeGreaterThan(0.3);
  });

  it("a pipe under the nominal lamp moves it to the nearest clear spot at the same height", () => {
    // pipe along x, its top 6 cm below the lamp, axis 0.1 m behind the lens line (as R111: lamp against the pipe)
    const tris = gatherTriangles([pipe(2.438 - 0.06 - 0.08, 0.1, 0.08)], new THREE.Box3(new THREE.Vector3(-5, 0, -5), new THREE.Vector3(5, 5, 5)));
    const f = frame();
    const r = placeLamp(f, NOMINAL, RULE, (p) => tris.nearest(p));
    expect(r.dNominal.d).toBeLessThan(0.3);
    expect(r.moved).toBe(true);
    expect(r.blocked).toBe(false);
    expect(r.dPlaced.d).toBeGreaterThanOrEqual(0.3);
    expect(r.placed.up).toBeCloseTo(NOMINAL.up, 9); // height kept
    expect(r.placed.side).toBeCloseTo(NOMINAL.side, 9); // the pipe runs along the side axis: only fore moves
    expect(r.dPlaced.name).toBe("test.pipe");
    // independent check of the result's clearance
    const p = lampPoint(f, r.placed);
    expect(tris.nearest(p).d).toBeCloseTo(r.dPlaced.d, 9);
  });

  it("an obstruction filling the whole box at the nominal height lowers the lamp", () => {
    // a slab 2.30 to 2.60 m over the whole search area: clear only from 2.30 - 0.30 = 2.00 m, below the
    // 2.06 m bound, so blocked; the most clear candidate is at the lowest level
    const g = new THREE.BoxGeometry(10, 0.3, 10);
    const m = new THREE.Mesh(g, new THREE.MeshBasicNodeMaterial());
    m.position.set(0, 2.45, 0);
    const root = new THREE.Group();
    root.add(m);
    const tris = gatherTriangles([root], new THREE.Box3(new THREE.Vector3(-6, 0, -6), new THREE.Vector3(6, 5, 6)));
    const r = placeLamp(frame(), NOMINAL, RULE, (p) => tris.nearest(p));
    expect(r.blocked).toBe(true);
    expect(r.placed.up + 1.5).toBeCloseTo(2.088, 6); // lowest step above 2.06 on the 0.05 grid from 2.438
    // a thinner slab (2.40 up) is cleared at 2.10 m: lowered, not blocked
    m.position.set(0, 2.55, 0);
    m.updateMatrixWorld();
    const t2 = gatherTriangles([root], new THREE.Box3(new THREE.Vector3(-6, 0, -6), new THREE.Vector3(6, 5, 6)));
    const r2 = placeLamp(frame(), NOMINAL, RULE, (p) => t2.nearest(p));
    expect(r2.blocked).toBe(false);
    expect(r2.placed.up + 1.5).toBeCloseTo(2.088, 6);
    expect(r2.placed.side).toBeCloseTo(NOMINAL.side, 9);
  });

  it("hidden meshes and invisible materials are not obstructions", () => {
    const root = pipe(2.438 - 0.06 - 0.08, 0.1, 0.08);
    (root.children[0] as THREE.Mesh).visible = false;
    const tris = gatherTriangles([root], new THREE.Box3(new THREE.Vector3(-5, 0, -5), new THREE.Vector3(5, 5, 5)));
    expect(tris.count).toBe(0);
  });
});
