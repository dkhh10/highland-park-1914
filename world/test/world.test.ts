import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  FT_TO_M, lengthToFeet, plantRotZToWorldQuat, plantToWorld, trueAzimuthToPlant, worldToPlant,
} from '../src/frame';
import { loadPlant, validatePlant } from '../src/layout';
import { ENV_ASSETS, divide, expandEnvInstances } from '../src/instances';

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
  it('validates with full provenance', () => {
    const r = validatePlant(raw());
    expect(r.errors).toEqual([]);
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
  const set = expandEnvInstances(loadPlant(raw()));
  it('divides spans into near-module pieces', () => {
    expect(divide(723, 741)).toEqual({ starts: [723], scale: 0.9 });
    const d = divide(268, 307);
    expect(d.starts.length).toBe(2);
    expect(d.scale).toBeCloseTo(0.975, 12);
  });
  it('covers the shop roof without gaps or overlaps outside craneway No. 2', () => {
    const tiles = set.assets[ENV_ASSETS.tile];
    // area check: tiles x 400 ft² x scale = shop halves minus craneway 2
    const area = tiles.reduce((s, t) => s + 20 * 20 * t.sx, 0);
    const shopArea = (741 - 483 + 427 - 268) * (770 - 30);
    const cw2 = (741 - 483) * (630 - 570);
    expect(area).toBeCloseTo(shopArea - cw2, 6);
    // the transmission-assembly bay is roofed
    const over = tiles.filter((t) => t.X <= 560 && t.X + 20 * t.sx > 560 && t.Y <= 150 && t.Y + 20 > 150);
    expect(over.length).toBe(1);
  });
  it('places columns on the grid and never inside a craneway', () => {
    const cols = set.assets[ENV_ASSETS.column];
    for (const c of cols) {
      expect(c.X > 427 && c.X < 483).toBe(false);
      expect([543, 603, 663, 723, 307, 367]).toContain(c.X);
      expect((c.Y - 30) % 20).toBe(0);
    }
    expect(cols.length).toBeGreaterThan(100);
  });
  it('instances every repeated element (interface: >4 occurrences are instanced)', () => {
    for (const id of Object.values(ENV_ASSETS)) expect(set.assets[id]?.length ?? 0).toBeGreaterThan(4);
  });
  it('is deterministic', () => {
    expect(JSON.stringify(expandEnvInstances(loadPlant(raw())))).toBe(JSON.stringify(set));
  });
});
