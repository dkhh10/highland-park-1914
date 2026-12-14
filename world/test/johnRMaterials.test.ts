// John R materials pass (D112 rulings 1 to 3): the room's own material slots are bound only on the
// listed room assets; the slots ship their textures; the room's key softness is a per-room value;
// the colour exposure's adaptation limit never binds in the magneto shop (its output unchanged).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { JOHNR_LIGHT, roomMaterialAs } from '../src/lit/roomLight';
import { ANCHOR_SAMPLES_PER_STEP, meterAnchor } from '../src/lit/adaptLimit';
import { COLOUR_ADAPT_LIMIT, limitedMeter } from '../src/photo1914.constants';
import { sampleAmbientCube, type ProbeGrid } from '../src/lighting/probes';
import { EYE_HEIGHT } from '../src/eyeHeight';

const repo = (p: string) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const json = (p: string) => JSON.parse(readFileSync(repo(p), 'utf8'));
const spec = JOHNR_LIGHT.spec;
const FT = 0.3048;
const W = [0.2126, 0.7152, 0.0722];

describe('John R room material slots', () => {
  it('rebinds timber and the lining on the listed room assets only', () => {
    expect(roomMaterialAs(spec, 'env.johnR.platforms_B', 'mat.wood_raw')).toBe('mat.johnr.timber');
    expect(roomMaterialAs(spec, 'mach.chassis.side_track', 'mat.wood_oiled.001')).toBe('mat.johnr.timber');
    expect(roomMaterialAs(spec, 'mach.chassis.radiator_platform', 'mat.wood_oiled')).toBe('mat.johnr.timber');
    expect(roomMaterialAs(spec, 'env.bldg.johnR_fa.shell', 'mat.env.paint_white')).toBe('mat.johnr.lining_white');
    // not rebound: the columns' paint, the motor trucks' and the chassis parts' wood, other materials
    expect(roomMaterialAs(spec, 'env.johnR.column', 'mat.env.paint_white')).toBeUndefined();
    expect(roomMaterialAs(spec, 'prop.truck.motor', 'mat.wood_oiled')).toBeUndefined();
    expect(roomMaterialAs(spec, 'part.chassis.wheels', 'mat.wood_oiled')).toBeUndefined();
    expect(roomMaterialAs(spec, 'mach.chassis.side_track', 'mat.steel_rolled')).toBeUndefined();
  });

  it('the room slots are library slots with shipped textures; slice 1 assets never name them', () => {
    const lib = json('world/materials/library.json');
    const idx = json('assets/tex/index.json');
    for (const o of spec.overrides ?? []) {
      const s = lib.slots.find((x: { id: string }) => x.id === o.to);
      expect(s, o.to).toBeDefined();
      expect(s.room).toBe('johnR');
      const e = idx.slots.find((x: { id: string }) => x.id === o.to);
      expect(e?.files && Object.keys(e.files).sort(), o.to).toEqual(['albedo', 'normal', 'orm']);
    }
    // the lining keeps the shared white's mean (the bake's bounce albedo), the timber is S329's dirty deal
    expect(lib.slots.find((x: { id: string }) => x.id === 'mat.johnr.lining_white').meanY).toBe(0.379);
    expect(lib.slots.find((x: { id: string }) => x.id === 'mat.johnr.timber').meanY).toBe(0.2);
  });

  it('the key light is softer in the room than in the shop, per tier', () => {
    const shop = json('world/lighting/shop_se.json').keyLight.tiers;
    for (const t of ['high', 'medium'] as const) {
      expect(spec.keyPcfRadius_px?.[t], t).toBeGreaterThan(shop[t].pcfRadius_px);
    }
  });
});

describe('colour exposure adaptation limit', () => {
  it('limits the meter from below by anchor / maxRatio, and not at all without an anchor', () => {
    const R = COLOUR_ADAPT_LIMIT.maxRatio;
    expect(limitedMeter(0.01, 0.05)).toBe(0.01);
    expect(limitedMeter(0.001, 0.05)).toBeCloseTo(0.05 / R, 12);
    expect(limitedMeter(0.001, 0)).toBe(0.001);
  });

  it('the anchor is the stated percentile of the sampled readings', () => {
    const a = meterAnchor((x) => x, [0, 99], [0, 0], 0, 0.95, ANCHOR_SAMPLES_PER_STEP);
    expect(a).toBe(95);
  });

  it('never binds in the magneto shop: its lowest reading anywhere is above anchor / maxRatio', () => {
    const g = json('assets/light/shop_se.probes.json') as ProbeGrid;
    const lum = (x: number, y: number, z: number) =>
      Math.max(...sampleAmbientCube(g, [x * FT, z * FT, -y * FT]).map((f) => f[0] * W[0] + f[1] * W[1] + f[2] * W[2]));
    const X: [number, number] = [g.origin_ft.X, g.origin_ft.X + (g.dims[0] - 1) * g.step_ft];
    const Y: [number, number] = [g.origin_ft.Y, g.origin_ft.Y + (g.dims[1] - 1) * g.step_ft];
    const anchor = meterAnchor(lum, X, Y, EYE_HEIGHT / FT, COLOUR_ADAPT_LIMIT.anchorPercentile, g.step_ft);
    // dense scan (the scratch tool build/johnr_mat/anchor.mts used 1 ft and 0.5 ft: lowest 0.00180):
    // every 2 ft in plan, every 1 ft from the floor to above the top probe level
    let low = Infinity;
    for (let z = 0; z <= 16; z += 1) for (let x = X[0]; x <= X[1]; x += 2) for (let y = Y[0]; y <= Y[1]; y += 2) low = Math.min(low, lum(x, y, z));
    expect(low).toBeGreaterThan(anchor / COLOUR_ADAPT_LIMIT.maxRatio);
  });
});
