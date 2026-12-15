// Machinery pass 28 (D144 ruling 3, D145 ruling 3): the draw exclusions (instances.ts ENV_DRAW_EXCLUSIONS)
// skip exactly the instances they cite, never change the laid-out sets (bake order, clearance input), never
// touch a baked env asset (whose lightmap rects are indexed by expandEnvInstances order), and leave no belt
// running to an excluded pulley.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { expandDressing, type DressingRules } from '../src/dressing';
import { ENV_DRAW_EXCLUSIONS, SHAFT_ASSETS, expandEnvInstances, hash01, isEnvDrawExcluded, type Instance } from '../src/instances';
import { loadPlant } from '../src/layout';

const repo = (p: string) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const json = (p: string) => JSON.parse(readFileSync(repo(p), 'utf8'));
const plant = loadPlant(json('world/layout/plant.json'));
const env = expandEnvInstances(plant);
const dressRaw = json('world/layout/dressing_se.json');
const dress = expandDressing(plant, dressRaw as DressingRules);
const dressAll: Record<string, Instance[]> = {};
for (const m of Object.values(dress.byState)) for (const [id, l] of Object.entries(m)) (dressAll[id] ??= []).push(...(l as Instance[]));
const layerSet = (layer: 'env' | 'dressing') => (layer === 'env' ? env.assets : dressAll);

describe('ENV_DRAW_EXCLUSIONS', () => {
  it('each exclusion matches exactly one laid-out instance of its asset in its layer, and nothing else is excluded', () => {
    for (const layer of ['env', 'dressing'] as const) {
      let total = 0;
      for (const [id, list] of Object.entries(layerSet(layer))) total += list.filter((i) => isEnvDrawExcluded(id, i, layer)).length;
      expect(total, layer).toBe(ENV_DRAW_EXCLUSIONS.filter((e) => e.layer === layer).length);
    }
    for (const e of ENV_DRAW_EXCLUSIONS) {
      const hits = (layerSet(e.layer)[e.asset] ?? []).filter((i) => Math.abs(i.X - e.X) < 1e-3 && Math.abs(i.Y - e.Y) < 1e-3);
      expect(hits.length, `${e.layer} ${e.asset} ${e.X} ${e.Y}`).toBe(1);
      if (e.layer === 'env') expect(hits[0].state).toBeUndefined(); // the plain draw path (not the state-tagged or lamp path)
      expect(e.why.length).toBeGreaterThan(40);
    }
  });

  it('a dressing exclusion names its dressing_se.json placement, and nothing (belt, 14-in pulley, machine drop) hangs at it', () => {
    for (const e of ENV_DRAW_EXCLUSIONS.filter((x) => x.layer === 'dressing')) {
      const p = dressRaw.placements.find((q: { id: string }) => q.id === e.placement);
      expect(p, e.placement).toBeDefined();
      expect(p.asset).toBe(e.asset);
      expect(Math.abs(p.at.X - e.X) < 1e-3 && Math.abs(p.at.Y - e.Y) < 1e-3).toBe(true);
      const others = dressRaw.placements.filter((q: { id: string; at: { X: number; Y: number } }) => q.id !== e.placement && Math.abs(q.at.X - e.X) < 0.6 && Math.abs(q.at.Y - e.Y) < 0.6);
      expect(others.map((q: { id: string }) => q.id)).toEqual([]);
    }
  });

  it('touches no baked env asset (lightmap rects stay indexed by layout order)', () => {
    const baked = Object.keys(json('assets/light/shop_se.lightmap.json').instances ?? {});
    for (const e of ENV_DRAW_EXCLUSIONS.filter((x) => x.layer === 'env')) expect(baked).not.toContain(e.asset);
  });

  it('D144 ruling 3: the R004 upper-left pulley is the 24-in slot pulley of row Y 141.5 from the hash, kept in the layout', () => {
    const e = ENV_DRAW_EXCLUSIONS.find((x) => x.layer === 'env' && x.asset === SHAFT_ASSETS.pulley24 && x.Y === 141.5);
    expect(e).toBeDefined();
    // laid out by the unchanged hash: south-east row j 5 (Y 141.5), segment i 5 (X 582.23), pulley k 0 is small
    expect(hash01(5, 5, 0, 3)).toBeGreaterThanOrEqual(0.3);
    expect(env.assets[SHAFT_ASSETS.pulley24].some((i) => Math.abs(i.X - 590.169231) < 1e-6 && i.Y === 141.5)).toBe(true);
    expect(env.assets[SHAFT_ASSETS.pulley24].length).toBe(504);
  });
});
