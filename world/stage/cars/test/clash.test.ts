// The list of clashes itself: does it see what it is there for? Men are put into parts on purpose. The line of 1914 goes at 3 cm/s, and a man in one of its
// wheels was left out as long as only parts quicker than 5 cm/s counted (core's find, 24 December).
import * as THREE from "three/webgpu";
import { describe, expect, it } from "vitest";
import type { ManPose } from "../../contract";
import type { Look } from "../../core/test/led";
import { Plant } from "../../core/test/helpers";
import { B, ZONES } from "../../core/plan";
import { OPENING } from "../../core/tour";
import { wheelMatrix, carMatrix } from "../car";
import { clash, counts, limbsIn, LONG, NEAR, type Clash, type Limb } from "./clash";
import { parts } from "./parts";

describe("the list of clashes", () => {
  it.each([["on the line of 1914", 1], ["that stands still", 0]] as const)("has a man who stands in a wheel %s, for as long as he stands there", async (_, speed) => {
    const P = new Plant("1914"); let f = P.step(OPENING["1914"]); const moving = f.cars.filter((c) => B.southZ - c.z > ZONES[35].mid && B.southZ - c.z < ZONES[43].mid && /* they have their wheels */ B.lineX.some((x) => Math.abs(x - c.x) < 0.05));
    const man = f.men.find((m) => m.action === "work" && !m.handling && moving.some((c) => Math.hypot(c.x - m.x, c.z - m.z) < 2.5))!, car = moving.find((c) => Math.hypot(c.x - man.x, c.z - man.z) < 2.5)!; expect(man).toBeDefined();
    const hub = new THREE.Vector3().setFromMatrixPosition(wheelMatrix(0, 0, 0, new THREE.Matrix4()).premultiply(carMatrix(car, new THREE.Matrix4()))), ways: number[] = [];
    const r = await clash({ play: (each: (l: Look) => void) => { for (let i = 0; i < 45; i++) {
      const z0 = f.cars.find((c) => c.id === car.id)!.z; if (speed || !i) f = P.step(1 / 30); ways.push(Math.abs(f.cars.find((c) => c.id === car.id)!.z - z0) * 30);
      const g = { ...f, dt: 1 / 30, men: f.men.map((m): ManPose => (m.id === man.id ? { ...m, x: hub.x, z: hub.z, y: man.y, speed: 0 } : m)) };
      each({ t: i / 30, shot: 0, year: "1914", at: [hub.x + 3, 1.6, hub.z, Math.PI / 2, 0], f: g, clock: 1, lines: false, plant: OPENING["1914"] + i / 30 });
    } } });
    expect(Math.max(...ways.slice(1)), "m/s").toBeLessThan(0.05); if (speed) expect(Math.max(...ways)).toBeGreaterThan(0.01);
    const rows = r.rows.filter((e) => e.kind === "man" && e.a.startsWith(man.id) && e.b.startsWith("wheel_f")); expect(rows.length).toBe(1);
    expect(rows[0].to - rows[0].from).toBeGreaterThan(1); expect(rows[0].most).toBeGreaterThan(0.05); expect(!!rows[0].moves).toBe(!!speed);
  }, 300_000);
  it("takes a limb right inside a solid part as deep in it, not as far from its surface", () => {
    const p = parts.get("motor")!, c = p.centre, l: Limb = { a: c.clone().add(new THREE.Vector3(0, -0.01, 0)), b: c.clone().add(new THREE.Vector3(0, 0.01, 0)), r: 0.02, name: "trunk" };
    expect(limbsIn([l], { part: "motor", key: "x", m: new THREE.Matrix4(), c }, new THREE.Matrix4()).get("trunk") ?? 0).toBeGreaterThan(0.03);
  });
});

// The finish line of D260 itself, on the whole guided walk. It may be red: then the list below is what is still wrong. Nothing is named here as allowed.
describe("the guided walk", () => {
  it(`shows nobody and nothing inside something else: within ${NEAR} m, in view, ${LONG} s or longer; no turn, leap or empty hand`, async () => {
    const { rows } = await clash(), what = (e: Clash): string => (/skid|turn|leap|frozen|empty/.test(e.kind) ? e.most.toFixed(2) : `${(e.most * 100).toFixed(0)} cm`);
    expect([...new Set(rows.map((e) => e.year))].sort(), "years looked at").toEqual(["1913", "1914"]); // a list that has seen nothing is no proof
    expect(rows.filter(counts).sort((a, b) => a.from - b.from).map((e) => `${e.year} ${e.from.toFixed(1)}-${e.to.toFixed(1)} s ${e.kind}: ${e.a}${e.limbs ? ` (${Object.entries(e.limbs).sort((a, b) => b[1] - a[1]).map(([l, d]) => `${l} ${(d * 100).toFixed(0)}`).join(", ")})` : ""} | ${e.b} | ${what(e)}, ${e.nearest.toFixed(1)} m away`)).toEqual([]);
  }, 1_500_000);
});
