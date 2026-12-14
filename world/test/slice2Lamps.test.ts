// Slice 2c (mach-slice2c): the tank platform's guard rail and the John R room's pendant lamps, as placed by
// world/src/chassisLayout.ts roomHardware, against the built room (plant.json, johnR.ts) and the shipped
// assets (assets/manifest.json). Positions and sizes only; no simulation figure is read.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { loadPlant } from "../src/layout";
import { johnRDerived } from "../src/johnR";
import {
  FT, LAMP_ASSET, LAMP_CLEAR_FT, PLATFORMS, TALL_HALF_FT, TANK_RAIL_ASSET, TANK_RAIL_INSET_FT, TANK_RAIL_LADDER_GAP_FT, TANK_RAIL_NOMINAL_FT,
  TANK_RAIL_WALL_GAP_FT, lampKeepOut, pendantLamps, rectDistance, roomHardware,
} from "../src/chassisLayout";

const repo = (p: string) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
type Entry = { id: string; bbox_m: { min: number[]; max: number[] }; triangles: number[]; materials: string[] };
const manifest: { assets: Entry[] } = JSON.parse(readFileSync(repo("assets/manifest.json"), "utf8"));
const byId = new Map(manifest.assets.map((a) => [a.id, a]));
const plantRaw = JSON.parse(readFileSync(repo("world/layout/plant.json"), "utf8"));
const d = johnRDerived(loadPlant(plantRaw), [JSON.parse(readFileSync(repo("sim/params/chassis_B.json"), "utf8"))]);
const fa = plantRaw.structure["bldg.johnR"].finalAssembly;
const hw = roomHardware(d);
const lamps = hw.filter((h) => h.asset === LAMP_ASSET);
const base = hw.filter((h) => h.asset !== LAMP_ASSET && h.asset !== TANK_RAIL_ASSET);

describe("tank platform guard rail", () => {
  const rails = hw.filter((h) => h.asset === TANK_RAIL_ASSET);
  it("one run on the deck's south edge, from the ladder opening to the east wall", () => {
    expect(rails).toHaveLength(1);
    const r = rails[0];
    expect(r.Y).toBeCloseTo(d.southEndY + PLATFORMS.tank.s[0] + TANK_RAIL_INSET_FT, 6);
    const half = (TANK_RAIL_NOMINAL_FT * (r.sx ?? 1)) / 2;
    expect(r.X - half).toBeCloseTo(Math.min(...d.rowsX) + TANK_RAIL_LADDER_GAP_FT, 6);
    expect(r.X + half).toBeCloseTo(d.eastWallInner - TANK_RAIL_WALL_GAP_FT, 6);
    expect(Math.abs((r.sx ?? 1) - 1)).toBeLessThan(0.1);
  });
  it("the asset stands on the built deck top and its nominal run is the layout's", () => {
    const a = byId.get(TANK_RAIL_ASSET)!;
    const deckTop = fa.platforms.tank.underside.ft + fa.platforms.deck.ft;
    expect(a.bbox_m.min[1] / FT).toBeCloseTo(deckTop, 2);
    // run length between the outer faces of the end posts' rails: nominal + one pipe diameter
    expect((a.bbox_m.max[0] - a.bbox_m.min[0]) / FT).toBeGreaterThan(TANK_RAIL_NOMINAL_FT);
    expect((a.bbox_m.max[0] - a.bbox_m.min[0]) / FT).toBeLessThan(TANK_RAIL_NOMINAL_FT + 0.5);
  });
});

describe("pendant lamps", () => {
  it("are placed, inside the room, at bay centres", () => {
    expect(lamps.length).toBeGreaterThan(30);
    const xb = [d.westWallInner, ...[...d.rowsX].sort((a, b) => a - b), d.eastWallInner];
    const xc = xb.slice(1).map((x, i) => (x + xb[i]) / 2);
    const yc = d.rowsY.slice(1).map((y, i) => (y + d.rowsY[i]) / 2);
    for (const l of lamps) {
      expect(xc.some((x) => Math.abs(x - l.X) < 1e-9)).toBe(true);
      expect(yc.some((y) => Math.abs(y - l.Y) < 1e-9)).toBe(true);
      expect(l.Z).toBe(0);
      expect(l.X).toBeGreaterThan(d.builtExtent.X[0]);
      expect(l.X).toBeLessThan(d.builtExtent.X[1]);
    }
  });
  it("none hangs within the clearance of a deck, a landing or a tall piece", () => {
    const keep = lampKeepOut(d, base);
    for (const l of lamps) for (const r of keep) expect(rectDistance(l.X, l.Y, r), `${r.what} at ${l.X},${l.Y}`).toBeGreaterThanOrEqual(LAMP_CLEAR_FT);
    // the decks themselves are in the keep-out list
    expect(keep.filter((r) => r.what === "tank" || r.what === "dash")).toHaveLength(2);
  });
  it("the same lamps come out of pendantLamps on the hardware without them", () => {
    expect(pendantLamps(d, base)).toEqual(lamps);
  });
  it("every room piece that stands above 7 ft has plan half-extents at least its manifest bbox", () => {
    for (const h of base) {
      const a = byId.get(h.asset)!;
      const top = a.bbox_m.max[1] / FT + h.Z;
      if (top <= 7) continue;
      const half = TALL_HALF_FT[h.asset];
      expect(half, h.asset).toBeDefined();
      expect(half[0] * FT + 1e-9).toBeGreaterThanOrEqual(Math.max(-a.bbox_m.min[0], a.bbox_m.max[0]));
      expect(half[1] * FT + 1e-9).toBeGreaterThanOrEqual(Math.max(-a.bbox_m.min[2], a.bbox_m.max[2]));
    }
  });
  it("the lamp asset hangs between 9 ft and the soffit and has no emissive glass", () => {
    const a = byId.get(LAMP_ASSET)!;
    expect(a.bbox_m.min[1] / FT).toBeGreaterThanOrEqual(9);
    expect(a.bbox_m.max[1] / FT).toBeLessThanOrEqual(fa.groundStorey.clearHeight.ft + 1e-6);
    expect(a.materials).not.toContain("mat.env.lamp_glass");
  });
});
