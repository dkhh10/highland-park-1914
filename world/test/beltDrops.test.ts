// D207: belt drops with no driven machine near their foot are laid out but neither baked nor drawn
// (world/src/beltDrops.ts, plant.json structure.bldg.shop.lineShafting.beltDrops).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { loadPlant } from '../src/layout';
import { expandEnvInstances, isEnvDrawExcluded, SHAFT_ASSETS } from '../src/instances';
import { expandDressing, type DressingRules } from '../src/dressing';
import { bakeLayoutSets } from '../src/lit/layoutDigest';
import { beltDropFilter, beltDropFoot, beltDropRule, drivenMachines } from '../src/beltDrops';
import { BG_LATE_ASSETS } from '../src/bgLate';

const json = (p: string) => JSON.parse(readFileSync(fileURLToPath(new URL(`../../${p}`, import.meta.url)), 'utf8'));
const plant = loadPlant(json('world/layout/plant.json'));
const dress = json('world/layout/dressing_se.json') as DressingRules;
const bg = json('world/layout/background_se.json') as { placements: { id: string; asset: string; at: { X: number; Y: number; Z: number }; rotZ: number }[] };
const rule = beltDropRule(plant);
const machines = drivenMachines(rule, dress.placements, bg.placements);

describe('D207 belt drop rule', () => {
  it('reads the rule from plant.json and finds the placed machines', () => {
    expect(rule.radius).toBe(5);
    expect(Object.keys(rule.feet).sort()).toEqual(['mach.bg.belt_drop_hung', SHAFT_ASSETS.belt, 'mach.shafting.belt_drop.d14', 'mach.shafting.countershaft'].sort());
    expect(machines.length).toBeGreaterThan(0);
  });

  it('no driven machine is a late background asset (the runtime sees every one before the first view)', () => {
    for (const a of rule.drivenAssets) expect(BG_LATE_ASSETS.has(a), a).toBe(false);
  });

  it('keeps every hung-shaft drop (each was placed over a machine)', () => {
    const hung = dress.placements.filter((p) => p.asset === 'mach.bg.belt_drop_hung');
    expect(hung.length).toBeGreaterThan(0);
    const drawn = beltDropFilter(rule, machines);
    for (const p of hung) expect(drawn(p.asset, { ...p.at, rotZ: p.rotZ }), p.id).toBe(true);
  });

  it('keeps the line shafts and pulleys; drops are kept exactly where a machine stands within the radius', () => {
    const s = bakeLayoutSets(plant, dress, bg.placements);
    const env = expandEnvInstances(plant).assets;
    for (const id of [SHAFT_ASSETS.shaft, SHAFT_ASSETS.pulley24, SHAFT_ASSETS.pulley36])
      expect(s.env[id].length, id).toBe(env[id].filter((i) => !isEnvDrawExcluded(id, i, 'env')).length);
    const near = (a: string, i: { X: number; Y: number; rotZ: number }) => {
      const f = beltDropFoot(rule, a, i);
      return machines.some((m) => Math.hypot(m.X - f.X, m.Y - f.Y) <= rule.radius);
    };
    expect(s.env[SHAFT_ASSETS.belt].length).toBe(env[SHAFT_ASSETS.belt].filter((i) => near(SHAFT_ASSETS.belt, i)).length);
    expect(s.env[SHAFT_ASSETS.belt].length).toBeLessThan(env[SHAFT_ASSETS.belt].length);
    const laid = expandDressing(plant, dress).byState;
    for (const st of ['AB', 'A', 'B'] as const)
      for (const a of Object.keys(rule.feet)) {
        const want = (laid[st][a] ?? []).filter((i) => !isEnvDrawExcluded(a, i, 'dressing') && near(a, i)).length;
        expect((s.dressing[st][a] ?? []).length, `${st} ${a}`).toBe(want);
      }
  });

  it('a machine placed under an idle drop brings the drop back (slice 4)', () => {
    const env = expandEnvInstances(plant).assets[SHAFT_ASSETS.belt];
    const drawn = beltDropFilter(rule, machines);
    const idle = env.find((i) => !drawn(SHAFT_ASSETS.belt, i))!;
    expect(idle).toBeDefined();
    const f = beltDropFoot(rule, SHAFT_ASSETS.belt, idle);
    const lathe = { id: 'slice4.test', asset: 'mach.bg.lathe', at: { X: f.X + 3, Y: f.Y, Z: 0 }, rotZ: 0 };
    const again = beltDropFilter(rule, drivenMachines(rule, dress.placements, [...bg.placements, lathe]));
    expect(again(SHAFT_ASSETS.belt, idle)).toBe(true);
    // an undriven asset at the same place does not
    const block = { ...lathe, asset: 'mach.bg.motor_test_block' };
    expect(beltDropFilter(rule, drivenMachines(rule, dress.placements, [...bg.placements, block]))(SHAFT_ASSETS.belt, idle)).toBe(false);
  });
});
