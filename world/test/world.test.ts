import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  FT_TO_M, lengthToFeet, plantRotZToWorldQuat, plantToWorld, trueAzimuthToPlant, worldToPlant,
} from '../src/frame';
import { loadPlant, validatePlant } from '../src/layout';
import { ENV_ASSETS, MAX_SCALE_DEV, SHAFT_ASSETS, divide, expandEnvInstances, shopBlocks } from '../src/instances';

const plantPath = fileURLToPath(new URL('../layout/plant.json', import.meta.url));
const raw = () => JSON.parse(readFileSync(plantPath, 'utf8'));

describe('frame', () => {
  it('maps the plant frame to the world frame per world_scene.md §2', () => {
    expect(plantToWorld({ X: 100, Y: 200, Z: 10 })).toEqual({ x: 100 * FT_TO_M, y: 10 * FT_TO_M, z: -200 * FT_TO_M });
    expect(plantToWorld({ X: 0, Y: 0 })).toEqual({ x: 0, y: 0, z: -0 });
  });
  it('round-trips', () => {
    const p = { X: 565.5, Y: 151.25, Z: 2.9 };
    const q = worldToPlant(plantToWorld(p));
    expect(q.X).toBeCloseTo(p.X, 9);
    expect(q.Y).toBeCloseTo(p.Y, 9);
    expect(q.Z).toBeCloseTo(p.Z, 9);
  });
  it('keeps handedness: plant east x north = up', () => {
    const e = plantToWorld({ X: 1, Y: 0 });
    const n = plantToWorld({ X: 0, Y: 1 });
    // world cross(e, n) must point along +y (up)
    const cy = e.z * n.x - e.x * n.z;
    expect(cy).toBeGreaterThan(0);
  });
  it('rotation about plant Z maps to rotation about world Y with the same sign', () => {
    const [x, y, z, w] = plantRotZToWorldQuat(90);
    expect(x).toBe(0);
    expect(z).toBe(0);
    // rotate world +x (plant east) by q: should give plant north = world -z
    const vx = 1, vy = 0, vz = 0;
    // q v q* for a rotation about y: x' = x cos + z sin, z' = -x sin + z cos
    const ang = 2 * Math.atan2(y, w);
    const rx = vx * Math.cos(ang) + vz * Math.sin(ang);
    const rz = -vx * Math.sin(ang) + vz * Math.cos(ang);
    expect(rx).toBeCloseTo(0, 12);
    expect(rz).toBeCloseTo(-1, 12);
    expect(vy).toBe(0);
  });
  it('parses lengths', () => {
    expect(lengthToFeet(12.5)).toBe(12.5);
    expect(lengthToFeet({ ft: 12, in: 8 })).toBeCloseTo(12 + 8 / 12, 12);
    expect(lengthToFeet({ in: 42 })).toBe(3.5);
    expect(() => lengthToFeet({} as never)).toThrow();
  });
  it('rotates true azimuths into the plant frame', () => {
    // plant north lies 15° west of true north: a sun due true north is 15° east of plant north
    expect(trueAzimuthToPlant(0)).toBe(15);
    expect(trueAzimuthToPlant(345)).toBe(0);
  });
});

describe('plant.json', () => {
  it('validates with full provenance and no containment warnings', () => {
    const r = validatePlant(raw());
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
    expect(r.counts.sourced + r.counts.estimate).toBeGreaterThan(200);
  });
  it('contains the slice-1 departments from the Feb 1914 plan', () => {
    const p = loadPlant(raw());
    const ids = p.departments.map((d) => d.id);
    for (const id of ['bldg.shop.motor_assembly', 'bldg.shop.transmission_assembly', 'bldg.shop.block_test']) expect(ids).toContain(id);
    const t = p.departments.find((d) => d.id === 'bldg.shop.transmission_assembly')!;
    expect(t.footprint).toEqual({ X: [503, 627], Y: [133, 170] });
  });
  it('rejects a number without provenance', () => {
    const p = raw();
    p.buildings.push({ id: 'bldg.bad', name: 'x', footprint: { X: [0, 1], Y: [0, 1] }, storeys: 1, roof: 'flat', lod: 'context' });
    const r = validatePlant(p);
    expect(r.errors.some((e) => e.includes('number without provenance'))).toBe(true);
  });
  it('rejects estimates without a reason and unresolved references', () => {
    const p = raw();
    p.buildings[0].src = { source: 'estimate' };
    p.buildings[1].src = '#nope';
    const r = validatePlant(p);
    expect(r.errors.some((e) => e.includes('estimate without a reason'))).toBe(true);
    expect(r.errors.some((e) => e.includes('unresolved src #nope'))).toBe(true);
  });
  it('rejects bad footprints and duplicate ids', () => {
    const p = raw();
    p.departments[0].footprint.X = [10, 5];
    p.buildings.push({ ...p.buildings[0] });
    const r = validatePlant(p);
    expect(r.errors.some((e) => e.includes('min < max'))).toBe(true);
    expect(r.errors.some((e) => e.includes('duplicate id'))).toBe(true);
  });
});

describe('instances', () => {
  const plant = loadPlant(raw());
  const set = expandEnvInstances(plant);
  /** plan-view rectangle covered by a tile instance (20 x 20 ft module, scaled) */
  const tileRect = (t: { X: number; Y: number; rotZ: number; sx: number; sy: number }) =>
    t.rotZ === 0
      ? { x0: t.X, x1: t.X + 20 * t.sx, y0: t.Y, y1: t.Y + 20 * t.sy }
      : { x0: t.X, x1: t.X + 20 * t.sy, y0: t.Y - 20 * t.sx, y1: t.Y };
  it('divides spans into near-module pieces', () => {
    expect(divide(723, 741)).toEqual({ starts: [723], scale: 0.9 });
    const d = divide(268, 307);
    expect(d.starts.length).toBe(2);
    expect(d.scale).toBeCloseTo(0.975, 12);
  });
  it('covers the three roofed blocks of the shop exactly', () => {
    const tiles = set.assets[ENV_ASSETS.tile];
    const area = tiles.reduce((s, t) => s + 20 * 20 * t.sx * t.sy, 0);
    const blocks = shopBlocks(plant);
    const expected = blocks.reduce((s, b) => s + (b.X[1] - b.X[0]) * (b.Y[1] - b.Y[0]), 0);
    expect(Math.abs(area - expected) / expected).toBeLessThan(1e-6); // scales are rounded to 1e-6
    // the transmission-assembly bay (magneto line) is roofed by exactly one tile at (560, 150)
    const over = tiles.map(tileRect).filter((r) => r.x0 <= 560 && r.x1 > 560 && r.y0 <= 150 && r.y1 > 150);
    expect(over.length).toBe(1);
    // nothing is roofed by the shop tiles inside the craneways
    for (const r of tiles.map(tileRect)) {
      expect(r.x0 < 483 - 1e-6 && r.x1 > 427 + 1e-6).toBe(false);
      expect(r.x0 >= 483 - 1e-6 && r.y0 < 621 - 1e-6 && r.y1 > 568 + 1e-6).toBe(false);
    }
  });
  it('runs the south-east ridges N-S with the glazing east (rotZ -90), elsewhere E-W (rotZ 0)', () => {
    for (const t of set.assets[ENV_ASSETS.tile]) {
      const r = tileRect(t);
      const inSE = r.x0 >= 483 - 1e-6 && r.y1 <= 568 + 1e-6;
      expect(t.rotZ).toBe(inSE ? -90 : 0);
    }
  });
  it('keeps every instance scale within ±10 % (world_scene.md §12)', () => {
    for (const list of Object.values(set.assets)) for (const t of list) {
      for (const s of [t.sx, t.sy, t.sz]) expect(Math.abs(s - 1)).toBeLessThanOrEqual(MAX_SCALE_DEV + 1e-9);
    }
  });
  it('places columns on the grid, off the craneways and clear of the magneto line', () => {
    const cols = set.assets[ENV_ASSETS.column];
    const marks = set.assets[ENV_ASSETS.mark];
    expect(marks.length).toBe(cols.length);
    expect(new Set(marks.map((m) => m.label)).size).toBe(marks.length);
    for (const c of cols) {
      expect(c.X > 427 - 1 && c.X < 483 + 1).toBe(false);
      expect(c.Y > 568 && c.Y < 621 && c.X > 483).toBe(false);
      if (c.X > 483 && c.Y < 568) {
        expect(((c.Y - 41.5) % 20 + 20) % 20).toBeCloseTo(0, 9);
        expect(Math.abs(c.Y - 151.5)).toBeGreaterThanOrEqual(4);
      }
    }
    expect(cols.length).toBeGreaterThan(300);
  });
  it('places Craneway No. 2 at its plan position', () => {
    const bays = set.assets[ENV_ASSETS.craneBay].filter((t) => t.rotZ === -90);
    expect(Math.min(...bays.map((b) => b.X))).toBeCloseTo(483, 9);
    const last = bays.reduce((a, b) => (b.X > a.X ? b : a));
    expect(last.X + 20 * last.sy).toBeCloseTo(734, 4);
    for (const b of bays) expect(b.Y).toBeCloseTo((568 + 621) / 2, 9);
  });
  it('hangs line shafting under the south-east girder rows and lamps over the line', () => {
    const shafts = set.assets[SHAFT_ASSETS.shaft];
    const rows = new Set(set.assets[ENV_ASSETS.girder].filter((g) => g.rotZ === 0).map((g) => g.Y));
    for (const s of shafts) expect(rows.has(s.Y)).toBe(true);
    const lamps = set.assets[ENV_ASSETS.lamp].filter((l) => l.Y === 151.5 && l.X > 503 && l.X < 627);
    expect(lamps.length).toBe(12);
    expect([...set.assets[ENV_ASSETS.tarp], ...(set.assets[ENV_ASSETS.tarpBand] ?? [])].every((t) => t.Y === 161.5)).toBe(true);
  });
  it("hangs the tarpaulins over each state's extent only (plant.json tarpaulins.extents, D029 item 4; State A band since environment pass 11)", () => {
    const tarps = set.assets[ENV_ASSETS.tarp];
    const band = set.assets[ENV_ASSETS.tarpBand] ?? [];
    const ext = (plant.structure['bldg.shop'] as { tarpaulins: { extents: Record<'A' | 'B', { X: [number, number]; band?: { sheets: { X: [number, number]; bottomHeight: { ft: number }; topHeight: { ft: number } }[] } }> } }).tarpaulins.extents;
    // State B: girder-bay sheets over its extent, joint on the column at X 542.54 (R003)
    const shownB = tarps.filter((t) => !t.state || t.state === 'B');
    expect(Math.min(...shownB.map((t) => t.X))).toBeCloseTo(ext.B.X[0], 4);
    expect(Math.max(...shownB.map((t) => t.X + 20 * t.sx))).toBeCloseTo(ext.B.X[1], 4);
    const s = [...shownB].sort((p, q) => p.X - q.X);
    for (let k = 1; k < s.length; k++) expect(s[k].X).toBeGreaterThanOrEqual(s[k - 1].X + 20 * s[k - 1].sx - 1e-6);
    for (const t of tarps) {
      expect(t.state).toBe('B');
      expect(t.X).toBeGreaterThanOrEqual(520);
      expect(t.X + 20 * t.sx).toBeLessThanOrEqual(566);
      expect(Math.abs(t.sx - 1)).toBeLessThanOrEqual(MAX_SCALE_DEV);
    }
    const cols = set.assets[ENV_ASSETS.column].filter((c) => c.Y === 161.5).map((c) => c.X);
    expect(tarps.some((t) => cols.some((c) => Math.abs(c - t.X) < 0.01))).toBe(true);
    // State A: one band, unscaled, at the column line X 542.54, no deep sheet placed (pass 11)
    expect(set.assets[ENV_ASSETS.tarpDeep] ?? []).toEqual([]);
    expect(band.length).toBe(1);
    expect(band[0].state).toBe('A');
    expect(band[0].sx ?? 1).toBe(1);
    expect(cols.some((c) => Math.abs(c - band[0].X) < 0.01)).toBe(true);
    expect(band[0].X).toBeCloseTo(ext.A.X[0], 6);
    // the plate (R001, environment pass 11, in the sheet plane Y 163.25): a shallow band, sheet 1 lower
    // edge 4.76-5.00 ft and top 6.07-6.53 ft, right end at the joint X 548.1; sheet 2 to about X 550.3;
    // nothing hung east of about X 551 (open shop right of centre)
    const sh = ext.A.band!.sheets;
    expect(sh.length).toBe(2);
    expect(sh[0].bottomHeight.ft).toBeGreaterThanOrEqual(4.76);
    expect(sh[0].bottomHeight.ft).toBeLessThanOrEqual(5.0);
    expect(sh[0].topHeight.ft).toBeGreaterThanOrEqual(6.07);
    expect(sh[0].topHeight.ft).toBeLessThanOrEqual(6.53);
    expect(sh[0].X[1]).toBeCloseTo(548.1, 1);
    expect(Math.max(...sh.map((q) => q.X[1]))).toBeLessThanOrEqual(551);
    expect(Math.max(...sh.map((q) => q.X[1]))).toBeCloseTo(ext.A.X[1], 6);
    for (const q of sh) expect(q.topHeight.ft - q.bottomHeight.ft).toBeLessThan(1.6);
  });
  it('instances every repeated element (interface: >4 occurrences are instanced)', () => {
    // tarpaulins: one or two sheets per state since D029 item 4 (A on the deep sheet in pass 10, on the band since pass 11; the deep sheet is not placed); still instanced, exempt from the count
    for (const id of [...Object.values(ENV_ASSETS), ...Object.values(SHAFT_ASSETS)]) if (id !== ENV_ASSETS.tarp && id !== ENV_ASSETS.tarpDeep && id !== ENV_ASSETS.tarpBand) expect(set.assets[id]?.length ?? 0).toBeGreaterThan(4);
  });
  it('is deterministic', () => {
    expect(JSON.stringify(expandEnvInstances(loadPlant(raw())))).toBe(JSON.stringify(set));
  });
});
