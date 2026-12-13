// The sawtooth tiles take their glazing side from plant.json `glazingFaces` (D085 item 3, D086
// ruling 1). Flipping the field in a fixture must flip the tiles of that block and nothing else;
// the shipped plant keeps the transforms it had when the rotation was hard-coded.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { loadPlant, type PlantLayout } from '../src/layout';
import { expandEnvInstances, MODULE_FT, tileTransform, type Instance, type ShopBlock } from '../src/instances';

const raw = () => JSON.parse(readFileSync(fileURLToPath(new URL('../layout/plant.json', import.meta.url)), 'utf8'));
const blocksOf = (p: PlantLayout) => p.structure['bldg.shop'].blocks as ShopBlock[];

/** Plant-frame point of a tile's local (lx, ly), as instances.ts documents the rotation. */
const toPlant = (t: Instance, lx: number, ly: number): [number, number] => {
  const r = (t.rotZ * Math.PI) / 180;
  const ax = lx * t.sx;
  const ay = ly * t.sy;
  return [t.X + ax * Math.cos(r) - ay * Math.sin(r), t.Y + ax * Math.sin(r) + ay * Math.cos(r)];
};
/** Unit plant direction of the tile's local +Y (the way its glass faces). */
const glassDir = (t: Instance): [number, number] => {
  const r = (t.rotZ * Math.PI) / 180;
  return [Math.round(-Math.sin(r) * 1e9) / 1e9 || 0, Math.round(Math.cos(r) * 1e9) / 1e9 || 0];
};
/** Plan footprint [x0, x1, y0, y1] of a tile (its local [0, 20] x [0, 20], scaled). */
const footprint = (t: Instance) => {
  const c = [toPlant(t, 0, 0), toPlant(t, MODULE_FT, 0), toPlant(t, 0, MODULE_FT), toPlant(t, MODULE_FT, MODULE_FT)];
  const r = (v: number) => Math.round(v * 1e3) / 1e3; // instance positions are rounded to 1e-6 ft
  return [r(Math.min(...c.map((p) => p[0]))), r(Math.max(...c.map((p) => p[0]))), r(Math.min(...c.map((p) => p[1]))), r(Math.max(...c.map((p) => p[1])))];
};
const inBlock = (t: Instance, b: ShopBlock) => {
  const [x0, x1, y0, y1] = footprint(t);
  return x0 >= b.X[0] - 1e-3 && x1 <= b.X[1] + 1e-3 && y0 >= b.Y[0] - 1e-3 && y1 <= b.Y[1] + 1e-3;
};
const DIR: Record<string, [number, number]> = { N: [0, 1], S: [0, -1], E: [1, 0], W: [-1, 0] };

describe('sawtooth glazing side from plant.json glazingFaces', () => {
  it('the shipped plant: south-east block glazed east, sourced (S343-S346), west half and north-east block north', () => {
    const p = loadPlant(raw());
    const g = Object.fromEntries(blocksOf(p).map((b) => [b.id, b.glazingFaces]));
    expect(g).toEqual({ west: 'N', se: 'E', ne: 'N' });
    const se = (raw().structure['bldg.shop'].blocks as Record<string, unknown>[]).find((b) => b.id === 'se')!;
    expect((se.glazingFaces_src as { source: string }).source).toBe('S343, S344, S345, S346');
  });

  it('every tile of every block faces the block\'s glazingFaces and covers a cell of the block', () => {
    const p = loadPlant(raw());
    const tiles = expandEnvInstances(p).assets['env.shop.sawtooth_tile'];
    for (const b of blocksOf(p)) {
      const mine = tiles.filter((t) => inBlock(t, b));
      expect(mine.length).toBeGreaterThan(0);
      for (const t of mine) expect(glassDir(t)).toEqual(DIR[b.glazingFaces]);
    }
  });

  it('flipping the field in a fixture flips the tiles of that block, on the same cells, and nothing else', () => {
    for (const [id, flip] of [['se', 'W'], ['west', 'S'], ['ne', 'S']] as const) {
      const base = loadPlant(raw());
      const fx = raw();
      (fx.structure['bldg.shop'].blocks as { id: string; glazingFaces: string }[]).find((b) => b.id === id)!.glazingFaces = flip;
      const flipped = loadPlant(fx);
      const b = blocksOf(base).find((x) => x.id === id)!;
      const t0 = expandEnvInstances(base).assets;
      const t1 = expandEnvInstances(flipped).assets;
      const a0 = t0['env.shop.sawtooth_tile'].filter((t) => inBlock(t, b));
      const a1 = t1['env.shop.sawtooth_tile'].filter((t) => inBlock(t, b));
      expect(a0.length).toBe(Math.round((b.X[1] - b.X[0]) / MODULE_FT) * Math.round((b.Y[1] - b.Y[0]) / MODULE_FT));
      expect(a1.length).toBe(a0.length);
      for (const t of a1) expect(glassDir(t)).toEqual(DIR[flip]);
      for (const t of a0) expect(glassDir(t)).toEqual(DIR[b.glazingFaces]);
      // same plan cells, glass turned 180 degrees
      expect(a1.map(footprint).map(String).sort()).toEqual(a0.map(footprint).map(String).sort());
      a0.forEach((t, i) => expect(((a1[i].rotZ - t.rotZ) % 360 + 360) % 360).toBe(180));
      // tiles of the other blocks and every other asset are untouched
      expect(t1['env.shop.sawtooth_tile'].filter((t) => !inBlock(t, b))).toEqual(t0['env.shop.sawtooth_tile'].filter((t) => !inBlock(t, b)));
      for (const k of Object.keys(t0)) if (k !== 'env.shop.sawtooth_tile') expect(t1[k]).toEqual(t0[k]);
    }
  });

  it('refuses a glazing side across the ridges', () => {
    expect(() => tileTransform({ id: 'se', ridgeDirection: 'N-S', glazingFaces: 'N' }, 0, 0, 1, 1)).toThrow(/does not fit/);
    expect(() => tileTransform({ id: 'west', ridgeDirection: 'E-W', glazingFaces: 'E' }, 0, 0, 1, 1)).toThrow(/does not fit/);
    const fx = raw();
    (fx.structure['bldg.shop'].blocks as { id: string; glazingFaces: string }[]).find((b) => b.id === 'se')!.glazingFaces = 'S';
    expect(() => expandEnvInstances(loadPlant(fx))).toThrow(/does not fit/);
  });
});
