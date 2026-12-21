// light-rebake53: the John R bake records its bake settings (light_johnr.py finalize) and check_bake_inputs compares them.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { bakeSettingsRecord, jsonEqual } from '../src/lit/bakeCheck';

const REPO = resolve(import.meta.dirname, '..', '..');

describe('bake settings record', () => {
  it('drops prose keys and keeps settings', () => {
    const r = bakeSettingsRecord({ aoDistance_m: 1, aoDistance_why: 'x', aoDistance_src50: {}, aoDistance_m_withdrawn50: 0.6, samples_why37: 'y', note: 'n', atlases: { floor: { px: 512, px_why: 'z' } } });
    expect(r).toEqual({ aoDistance_m: 1, atlases: { floor: { px: 512 } } });
  });
  it('compares by value, key order and 1 vs 1.0 ignored', () => {
    expect(jsonEqual({ a: 1.0, b: [1, { c: 2 }] }, { b: [1, { c: 2 }], a: 1 })).toBe(true);
    expect(jsonEqual({ a: 1 }, { a: 1.5 })).toBe(false);
    expect(jsonEqual({ a: 1 }, { a: 1, b: 2 })).toBe(false);
  });
  it('the John R settings carry the AO distance the bake must see', () => {
    const j = JSON.parse(readFileSync(resolve(REPO, 'world/lighting/johnr_fa.json'), 'utf8'));
    expect((bakeSettingsRecord(j.bakeSettings) as { aoDistance_m: number }).aoDistance_m).toBe(1.0);
  });
  it('light_johnr.py strips with the same rule', () => {
    const py = readFileSync(resolve(REPO, 'world/blender/light_johnr.py'), 'utf8');
    expect(py).toContain('(_why\\w*|_src\\w*|_withdrawn\\w*|^note)$');
    expect(py).toContain('meta["bakeSettings"] = bake_settings_record(BS)');
  });
});
