// Slice 2 (frontend, fe-slice2-b): the narrow radiator landing's placement and the John R room's walk
// area (door D, apron, column circles). Positions only.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { loadPlant } from "../src/layout";
import { johnRDerived } from "../src/johnR";
import { FT, RADIATOR_LANDINGS, radiatorLandingHardware, roomHardware } from "../src/chassisLayout";
import { DOOR_D_APRON_FT, clampToRects, johnRWalkArea, pushOutOfCircles, resolveWalk } from "../src/walkArea";

const repo = (p: string) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const manifest: { assets: { id: string; bbox_m: { min: number[]; max: number[] } }[] } = JSON.parse(readFileSync(repo("assets/manifest.json"), "utf8"));
const plantRaw = JSON.parse(readFileSync(repo("world/layout/plant.json"), "utf8"));
const plant = loadPlant(plantRaw);
const tables = [JSON.parse(readFileSync(repo("sim/params/chassis_B.json"), "utf8"))];
const d = johnRDerived(plant, tables);
const bbox = (id: string) => manifest.assets.find((a) => a.id === id)!.bbox_m;
const column = plantRaw.structure["bldg.johnR"].finalAssembly.column.shaft;

describe("narrow radiator landing (mach.chassis.radiator_platform.narrow)", () => {
  const [h] = radiatorLandingHardware(d);
  const plan = RADIATOR_LANDINGS.find((l) => l.X > d.lineX[1] && l.X < d.lineX[0])!;
  it("one landing, between Lines 1 and 2, midway across the gap and within a foot of the plan's X", () => {
    expect(radiatorLandingHardware(d)).toHaveLength(1);
    expect(plan).toBeTruthy();
    expect(h.X).toBeCloseTo((d.lineX[0] + d.lineX[1]) / 2, 6);
    expect(Math.abs(h.X - plan.X)).toBeLessThan(1);
    expect(roomHardware(d).filter((x) => x.asset === h.asset)).toHaveLength(1);
  });
  it("its deck lies inside the plan's landing marks along the lines (ladder included)", () => {
    const b = bbox(h.asset); // local x along the lines (travel, +Y plant once turned north)
    const s0 = h.Y - d.southEndY + b.min[0] / FT;
    const s1 = h.Y - d.southEndY + b.max[0] / FT;
    expect(s0).toBeGreaterThanOrEqual(plan.s[0] - 0.5);
    expect(s1).toBeLessThanOrEqual(plan.s[1] + 0.5);
  });
  it("clears a wheeled chassis on either line and every column", () => {
    const half = Math.max(-bbox(h.asset).min[2], bbox(h.asset).max[2]) / FT; // across the lines, slides included
    const car = Math.max(-bbox("part.chassis.radiator").min[2], bbox("part.chassis.radiator").max[2]) / FT;
    expect(d.lineX[0] - car - (h.X + half)).toBeGreaterThan(0);
    expect(h.X - half - (d.lineX[1] + car)).toBeGreaterThan(0);
    const b = bbox(h.asset);
    const r = Math.hypot(column.in / 2, column.in / 2 - column.chamfer.in) / 12;
    for (const X of d.rowsX) {
      for (const Y of d.rowsY) {
        const dx = Math.max(h.X - half - X, 0, X - (h.X + half));
        const dy = Math.max(h.Y + b.min[0] / FT - Y, 0, Y - (h.Y + b.max[0] / FT));
        expect(Math.hypot(dx, dy), `column ${X}, ${Y}`).toBeGreaterThan(r);
      }
    }
  });
});

describe("walk area", () => {
  const rect = { min: [0, 0] as [number, number], max: [10, 4] as [number, number] };
  it("clamps into the nearest rectangle with the body radius, leaves an inside point alone", () => {
    expect(clampToRects(5, 2, [rect], 0.3)).toEqual([5, 2]);
    expect(clampToRects(12, 2, [rect], 0.3)).toEqual([9.7, 2]);
    const door = { min: [9, 1] as [number, number], max: [14, 3] as [number, number] };
    expect(clampToRects(12, 2, [rect, door], 0.3)).toEqual([12, 2]);
    expect(clampToRects(12, 3.5, [rect, door], 0.3)).toEqual([12, 2.7]);
  });
  it("pushes out of circles radially", () => {
    const [x, z] = pushOutOfCircles(0.1, 0, [{ x: 0, z: 0, r: 0.3 }], 0.3);
    expect(x).toBeCloseTo(0.6, 9);
    expect(z).toBeCloseTo(0, 9);
    expect(pushOutOfCircles(2, 2, [{ x: 0, z: 0, r: 0.3 }], 0.3)).toEqual([2, 2]);
  });

  const area = johnRWalkArea(d, column.in, column.chamfer.in);
  const W = (X: number, Y: number): [number, number] => [X * FT, -Y * FT];
  const P = (p: [number, number]) => ({ X: p[0] / FT, Y: -p[1] / FT });
  const doorMid = (d.door.Y[0] + d.door.Y[1]) / 2;
  const facade = d.eastWallInner + d.eastWallThickness;
  it("a walker goes through door D onto the apron and back, but not through the east wall beside it", () => {
    // walk east along the door's middle from inside the room to the apron's far end in small steps
    let p = W(d.eastWallInner - 10, doorMid);
    for (let X = d.eastWallInner - 10; X <= facade + DOOR_D_APRON_FT + 5; X += 0.25) p = resolveWalk(W(X, doorMid)[0], p[1], area, 0.3, p);
    expect(P(p).X).toBeGreaterThan(facade + DOOR_D_APRON_FT - 2);
    // and back in
    for (let X = facade + DOOR_D_APRON_FT; X >= d.eastWallInner - 10; X -= 0.25) p = resolveWalk(W(X, doorMid)[0], p[1], area, 0.3, p);
    expect(P(p).X).toBeCloseTo(d.eastWallInner - 10, 6);
    // on the apron, walking north past the door bay's end: held on the street apron, not back through the wall
    let a = W(facade + 10, doorMid);
    for (let Y = doorMid; Y <= d.doorBay[1] + 10; Y += 0.25) a = resolveWalk(a[0], W(0, Y)[1], area, 0.3, a);
    expect(P(a).X).toBeGreaterThan(facade);
    expect(P(a).Y).toBeLessThan(d.doorBay[1]);
    // beside the door the wall holds him inside
    let q = W(d.eastWallInner - 10, d.door.Y[0] - 10);
    for (let X = d.eastWallInner - 10; X <= facade + 10; X += 0.25) q = resolveWalk(W(X, d.door.Y[0] - 10)[0], q[1], area, 0.3, q);
    expect(P(q).X).toBeLessThan(d.eastWallInner);
  });
  it("the west lining and the room's ends hold him; every column is a circle he cannot enter", () => {
    expect(P(resolveWalk(...W(700, 400), area, 0.3)).X).toBeGreaterThan(d.westWallInner);
    expect(P(resolveWalk(...W(790, d.builtExtent.Y[1] + 20), area, 0.3)).Y).toBeLessThan(d.builtExtent.Y[1]);
    expect(area.circles).toHaveLength(d.rowsX.length * d.rowsY.length);
    for (const c of area.circles.slice(0, 20)) {
      const [x, z] = resolveWalk(c.x + 0.05, c.z, area, 0.3);
      expect(Math.hypot(x - c.x, z - c.z)).toBeGreaterThanOrEqual(c.r + 0.3 - 1e-9);
    }
  });
  it("D128: he cannot walk into a west-wall shaft, but walks the west bay between them and round them", () => {
    expect(d.westShafts).toHaveLength(2);
    for (const q of d.westShafts) {
      const yc = (q.Y[0] + q.Y[1]) / 2;
      // walking west at the shaft's middle: stopped at its east face
      let p = W(q.X[1] + 10, yc);
      for (let X = q.X[1] + 10; X >= d.westWallInner; X -= 0.25) p = resolveWalk(W(X, yc)[0], p[1], area, 0.3, p);
      expect(P(p).X).toBeGreaterThanOrEqual(q.X[1] + 0.3 / FT - 1e-6);
      // walking north along the west bay towards the shaft: stopped at its south face
      const xw = (d.westWallInner + q.X[1]) / 2;
      let r = W(xw, q.Y[0] - 10);
      for (let Y = q.Y[0] - 10; Y <= yc; Y += 0.25) r = resolveWalk(r[0], W(0, Y)[1], area, 0.3, r);
      expect(P(r).Y).toBeLessThanOrEqual(q.Y[0] - 0.3 / FT + 1e-6);
      // a teleport into the shaft lands outside it
      const t = P(resolveWalk(...W(xw, yc), area, 0.3));
      expect(t.X > q.X[1] || t.Y < q.Y[0] || t.Y > q.Y[1]).toBe(true);
    }
    // the bay west of the column row between the shafts is still floor
    expect(P(resolveWalk(...W(750, 500), area, 0.3))).toEqual({ X: expect.closeTo(750, 6), Y: expect.closeTo(500, 6) });
  });
});
