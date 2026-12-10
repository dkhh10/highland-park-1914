// Per-instance lamp state from the layout (lit, dZ, tilt), as the light bake reads them
// (world/blender/light_pass.py add_lamps): envPlace.ts lampPlacement.
import { describe, expect, it } from 'vitest';
import { instanceMatrix, lampPlacement } from '../src/envPlace';
import { ENV_ASSETS, expandEnvInstances, type Instance } from '../src/instances';
import { applyLampVariation, lampVariationOf, type VariedLamp } from '../src/lampVariation';
import { loadPlant } from '../src/layout';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const base: Instance = { X: 100, Y: 50, Z: 0, rotZ: 0, sx: 1, sy: 1, sz: 1 };
const FT = 0.3048;
const HANGER = 3.84;
const BULB = 2.55;

describe('lampPlacement', () => {
  it('without per-instance fields equals the plain instance matrix, lit', () => {
    const p = lampPlacement(base, HANGER, BULB);
    expect(p.lit).toBe(true);
    expect(p.matrix.equals(instanceMatrix(base))).toBe(true);
  });

  it('lit: false is carried; the instance Z (which already carries dZ) places the lamp, dZ is not added again', () => {
    const a = lampPlacement(base, HANGER, BULB);
    const b = lampPlacement({ ...base, Z: base.Z - 1.5, lit: false, dZ: -1.5 }, HANGER, BULB);
    expect(b.lit).toBe(false);
    expect(b.bulb.y - a.bulb.y).toBeCloseTo(-1.5 * FT, 6);
    expect(b.bulb.x).toBeCloseTo(a.bulb.x, 6);
    expect(b.bulb.z).toBeCloseTo(a.bulb.z, 6);
  });

  it('the plant lamps through applyLampVariation (the bake input) move by dZ exactly once, as light_pass.py moves the baked bulb', () => {
    const plant = loadPlant(JSON.parse(readFileSync(resolve(__dirname, '../layout/plant.json'), 'utf8')));
    const v = lampVariationOf(plant);
    expect(v).toBeDefined();
    const plain = expandEnvInstances(plant).assets[ENV_ASSETS.lamp];
    const varied = applyLampVariation(expandEnvInstances(plant), v).assets[ENV_ASSETS.lamp] as VariedLamp[];
    expect(varied.length).toBe(plain.length);
    expect(varied.some((l) => l.lit === false)).toBe(true);
    varied.forEach((l, i) => {
      const a = lampPlacement(plain[i], HANGER, BULB);
      const b = lampPlacement({ ...l, tiltDeg: 0 }, HANGER, BULB);
      // bake: bulb at the shop's lamp height + dZ ft (add_lamps); geometry at the instance Z
      expect(b.bulb.y - a.bulb.y).toBeCloseTo((l.dZ ?? 0) * FT, 3);
      expect(b.lit).toBe(l.lit !== false);
    });
  });

  it('tilt swings the bulb about the hanger: the hanger stays, the bulb keeps its distance and rises', () => {
    const a = lampPlacement(base, HANGER, BULB);
    const t = lampPlacement({ ...base, tiltDeg: 10, tiltAzDeg: 30 }, HANGER, BULB);
    const top = (m: typeof a.matrix) => a.bulb.clone().set(0, HANGER, 0).applyMatrix4(m);
    expect(top(t.matrix).distanceTo(top(a.matrix))).toBeLessThan(1e-6);
    const arm = HANGER - BULB;
    expect(t.bulb.distanceTo(top(t.matrix))).toBeCloseTo(arm, 6);
    expect(t.bulb.y - a.bulb.y).toBeCloseTo(arm * (1 - Math.cos((10 * Math.PI) / 180)), 6);
  });
});
