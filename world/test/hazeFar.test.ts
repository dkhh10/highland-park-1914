// Light pass 39: the haze source west of the coarse probe grid (assets/light/shop_se.hazeFar.json) against the plant
// layout and the probe grid it continues.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const repo = (p: string) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const json = (p: string) => JSON.parse(readFileSync(repo(p), 'utf8'));

describe('haze source west of the probe grid', () => {
  const hf = json('assets/light/shop_se.hazeFar.json');
  const probes = json('assets/light/shop_se.probes.json');
  const plant = json('world/layout/plant.json');
  const blocks = plant.structure['bldg.shop'].blocks as { id: string; X: [number, number] }[];
  const craneway = (plant.buildings as { id: string; footprint: { X: [number, number] } }[]).find((b) => b.id === 'bldg.craneway1')!;

  it('uses the probe levels', () => {
    expect(hf.levels_ft).toEqual(probes.Z_ft);
  });

  it('starts the regions where the south-east block (the probe grid) ends', () => {
    const se = blocks.find((b) => b.id === 'se')!;
    expect(hf.gridFrom_ft).toBe(se.X[0]);
    expect(probes.origin_ft.X).toBeGreaterThanOrEqual(se.X[0]);
  });

  it('places the regions on the craneway and the west half, without overlap', () => {
    const cw = hf.regions.find((r: { id: string }) => r.id === 'craneway1');
    const west = hf.regions.find((r: { id: string }) => r.id === 'west');
    expect(cw.X_ft).toEqual(craneway.footprint.X);
    expect(west.X_ft).toEqual(blocks.find((b) => b.id === 'west')!.X);
    expect(west.X_ft[1]).toBeLessThanOrEqual(cw.X_ft[0]);
    expect(cw.X_ft[1]).toBeLessThanOrEqual(hf.gridFrom_ft);
  });

  it('holds one non-negative source per level with |band 1| within the physical bound', () => {
    for (const r of hf.regions) {
      expect(r.c0).toHaveLength(hf.levels_ft.length);
      expect(r.bUp).toHaveLength(hf.levels_ft.length);
      r.c0.forEach((c: number[], k: number) => {
        const lum = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
        expect(Math.min(...c)).toBeGreaterThan(0);
        // a non-negative field: |mean(L w)| <= mean(L), so |bUp| = 3 |mean(L sin e)| <= 3 c0
        expect(Math.abs(r.bUp[k])).toBeLessThanOrEqual(3 * lum);
      });
    }
  });
});
