// Machinery pass 27 (R004, check4_target_plate.md W8): the State B drive belt spans to the hung shaft over the
// line bay. lineLayout.ts copies the shaft's place and the pulley's axis height so the line chunk does not import
// the dressing file; this test keeps the copies equal to their sources.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { BELT_SPAN, beltSpan } from '../src/lineLayout';

const repo = (p: string) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const json = (p: string) => JSON.parse(readFileSync(repo(p), 'utf8'));
const FT = 0.3048;

describe('belt span (pass 27)', () => {
  const dressing = json('world/layout/dressing_se.json');
  const plant = json('world/layout/plant.json');
  const manifest = json('assets/manifest.json');
  const asset = (id: string) => manifest.assets.find((a: { id: string }) => a.id === id);

  it('takes the hung shaft over the line bay from the dressing', () => {
    expect(BELT_SPAN.shaftZ_ft).toBe(dressing.dimensions.jackShaft.height.ft);
    const shafts = dressing.placements.filter((p: { asset: string }) => p.asset === 'mach.bg.shaft_hung.20ft');
    expect(shafts.some((p: { at: { Y: number } }) => p.at.Y === BELT_SPAN.shaftY_ft)).toBe(true);
  });

  it('puts the pulley axis where the pulley asset has it', () => {
    expect(BELT_SPAN.pulleyAxisZ_ft).toBe(plant.structure['bldg.shop'].lineShafting.layout.shaftHeight.ft);
    const b = asset(BELT_SPAN.pulley).bbox_m;
    expect(((b.min[1] + b.max[1]) / 2) / FT).toBeCloseTo(BELT_SPAN.pulleyAxisZ_ft, 1);
  });

  it('scales the unit belt from its foot to the shaft', () => {
    const belt = asset('prop.belt.flat');
    expect(belt.bbox_m.max[1] - belt.bbox_m.min[1]).toBeCloseTo(BELT_SPAN.unitLengthM, 3);
    const B = json('world/layout/magneto_B.json');
    const p = B.props.find((x: { id: string }) => x.id === 'magneto.B.prop.belt01');
    expect(p.spanTo).toBeTruthy();
    const s = beltSpan(p.asset, p.at)!;
    expect(s.lengthM).toBeCloseTo((BELT_SPAN.shaftZ_ft - p.at.Z) * FT, 6);
    expect((s.pulley.at.Z ?? 0) + BELT_SPAN.pulleyAxisZ_ft).toBeCloseTo(BELT_SPAN.shaftZ_ft, 6);
    expect(beltSpan('prop.bench.work', p.at)).toBeNull();
  });
});
