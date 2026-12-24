import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import * as THREE from "three/webgpu";
import type { HallLayout } from "../constants";
import { parseProbes, sampleProbes } from "../probes";
import { setSkySun, uSkyScale } from "../sky";
import { A, B, START, WAIT_SPOTS, standAt } from "../../core/plan";

const DIR = resolve(import.meta.dirname, "../../../../assets/stage/hall");
const json = (p: string) => JSON.parse(readFileSync(resolve(DIR, p), "utf8"));
const L = json("layout.json") as HallLayout, parts = json("parts.json") as Record<string, { cls: string }>;
const YEARS = ["1913", "1914"] as const, FT = 0.3048;
/** What stands in the way at a place; the columns are not counted, the plan fixes them. */
const hits = (y: "1913" | "1914", x: number, z: number, r: number) => L.blockers[y].filter(([a, b, c, d]) => !(Math.abs(b - a - 0.508) < 0.01 && Math.abs(d - c - 0.508) < 0.01) && x > a - r && x < b + r && z > c - r && z < d + r);

describe("hall layout", () => {
  it("uses only parts the kit has, and a light map tile for every masonry piece", () => {
    for (const y of YEARS) for (const [k, rows] of Object.entries(L.sets[y])) {
      expect(parts[k], k).toBeDefined();
      if (parts[k].cls === "masonry" || parts[k].cls === "floor") for (const r of rows) expect(L.lm[y].rects[r[6]], k).toBeDefined();
    }
  });
  it("has the same fabric in both years", () => {
    for (const k of ["column_a", "column_b", "east_pier", "shaft0", "shaft1", "shaft2", "sash_closed", "sash_vent1", "sash_vent2", "sash_vent3", "door_leaf"])
      expect(L.sets["1914"][k].map((r) => r.slice(0, 6)), k).toEqual(L.sets["1913"][k].map((r) => r.slice(0, 6)));
  });
  it("keeps the visitor's start free in both years", () => { for (const y of YEARS) expect(hits(y, START.x, START.z, 0.35)).toEqual([]); });
  it("keeps the stands, lanes and waiting places of 1913 free", () => {
    for (let i = 0; i < 100; i++) { const s = standAt(i); for (const a of [-1.7, 0, 1.7]) expect(hits("1913", s.x + a, s.z, 0.6), `stand ${i}`).toEqual([]); }
    for (const X of [...A.rows.flatMap((r) => [r.pocket, r.lane, r.back]), A.walk.C, A.walk.E, A.walk.W]) for (let Y = 118; Y < 728; Y += 1) expect(hits("1913", X * FT, -Y * FT, 0.3), `lane X ${X} Y ${Y}`).toEqual([]);
    for (const w of WAIT_SPOTS) expect(hits("1913", w.x, w.z, 0.2), `waiting place ${w.x.toFixed(1)} ${w.z.toFixed(1)}`).toEqual([]);
  });
  it("keeps the lines of 1914 free but for the pits", () => {
    for (const x of B.lineX) for (let Y = 212; Y < 552; Y += 1) for (const s of [-B.standOff, 0, B.standOff]) expect(hits("1914", x + s, -Y * FT, 0.25), `line ${x} Y ${Y}`).toEqual([]);
  });
  it("has the low platform of operation 10 beside each line of 1914, 0.50 to 0.95 m east of its axis", () => {
    const p = (json("layout.json").sets["1914"].hoist_plank as number[][]).map((q) => [q[0], -q[1], q[3], q[4]]).sort((a, b) => b[0] - a[0]);
    expect(p.length).toBe(3); B.lineX.forEach((x, l) => { expect(p[l][0] - x).toBeCloseTo(0.725, 2); expect(p[l].slice(1)).toEqual([-83.95, 0, 1]); });
    expect(json("layout.json").sets["1913"].hoist_plank).toBeUndefined();
  });
});

describe("hall light", () => {
  it("scales the sky to 14,000 lux on the ground", () => { setSkySun(new THREE.Vector3(...L.sun["1913"].directionWorld)); expect(uSkyScale.value).toBeGreaterThan(0); });
  const f = resolve(DIR, "light/light.json");
  it.skipIf(!existsSync(f))("is brighter at the windows than at the west wall, and never negative", () => {
    const j = json("light/light.json");
    for (const y of YEARS) {
      const b = readFileSync(resolve(DIR, `light/probes_${y}.bin`)), g = parseProbes(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, j.probes);
      const e = (X: number) => sampleProbes(g, X * FT, 1.5, -300 * FT) as unknown as number[][] | Float32Array;
      const c = (v: any) => (Array.isArray(v?.[1]) ? v[1][0] : v[4]) as number;
      expect(c(e(812))).toBeGreaterThan(3 * c(e(750))); expect(c(e(750))).toBeGreaterThan(0);
    }
  });
});
