// Light pass 38: the floor reflection table (lightmap.json floorRefl) against its file and the coarse probe grid.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { checkFloorReflInputs, FLOOR_REFL_INPUTS } from '../src/lit/bakeCheck';
import { bakeInputLines } from '../tools/check_bake_inputs';

const repo = (p: string) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const json = (p: string) => JSON.parse(readFileSync(repo(p), 'utf8'));

describe('floor reflection table', () => {
  const lm = json('assets/light/shop_se.lightmap.json');
  const fr = lm.floorRefl;
  it('is recorded and matches its file, the probe grid and the shader layout', () => {
    expect(fr).toBeTruthy();
    const probes = json('assets/light/shop_se.probes.json');
    expect(fr.dims).toEqual([probes.dims[0], probes.dims[1]]);
    expect(fr.level_ft).toBe(probes.Z_ft[0]);
    expect(fr.nv).toHaveLength(4); // one RGBA texel per azimuth and roughness (lit.ts floorReflTerm)
    expect(fr.roughness).toHaveLength(2);
    expect(existsSync(repo(fr.file))).toBe(true);
    const b = readFileSync(repo(fr.file));
    expect(b.length).toBe(fr.bytes);
    expect(createHash('sha256').update(b).digest('hex')).toBe(fr.sha256);
    expect(b.length).toBe(fr.states.length * fr.dims[0] * fr.dims[1] * fr.azimuths * 2 * 4 * 2);
  });
  it('holds finite half floats of a plausible size', () => {
    const b = readFileSync(repo(fr.file));
    const u = new Uint16Array(b.buffer, b.byteOffset, b.length / 2);
    let maxAbs = 0;
    for (const h of u) {
      const e = (h >> 10) & 31;
      expect(e).not.toBe(31); // no Inf / NaN
      const m = h & 1023;
      const v = e ? (1 + m / 1024) * 2 ** (e - 15) : (m / 1024) * 2 ** -14;
      maxAbs = Math.max(maxAbs, v);
    }
    // E/pi-unit radiance: the brightest probe radiance in the grid is of order 0.05
    expect(maxAbs).toBeLessThan(1);
  });
});

// Light pass 46: the table is a derived output of the bake; its record names what it was built from, so a probe
// re-bake (D200, D202 and D204 changed the probes without regenerating it) or a layout change is detected.
describe('floor reflection table: a hashed derived output (light pass 46)', () => {
  const H = (c: string) => c.repeat(64);
  const rec = { floorRefl: { inputs: { probesSH: H('1'), specWindow: [1, 0.9, 0.6], floorMask: H('2'), layout: H('3'), bakeAssets: H('4') } } };
  const cur = { probesSH: H('1'), specWindow: '1,0.9,0.6', floorMask: H('2'), layout: H('3'), bakeAssets: H('4') };
  it('matches when every recorded input is the current one', () => {
    expect(checkFloorReflInputs(rec, cur)).toMatchObject({ ok: true, reasons: [] });
  });
  it.each(FLOOR_REFL_INPUTS.map((k) => [k]))('a changed %s makes the table stale', (k) => {
    const r = checkFloorReflInputs(rec, { ...cur, [k]: k === 'specWindow' ? '1,0.9,0.5' : H('9') });
    expect(r.ok).toBe(false);
    expect(r.inputs[k]).toBe('mismatch');
    expect(r.reasons.join(' ')).toContain(k);
  });
  it('a table that records no inputs (built before pass 46) is stale', () => {
    expect(checkFloorReflInputs({ floorRefl: {} }, cur).ok).toBe(false);
  });
  it('the shipped table records the shipped inputs (world/tools/check_bake_inputs.ts)', async () => {
    const lines = (await bakeInputLines()).filter((l) => l.kind === 'floorRefl');
    expect(lines.length).toBe(1 + FLOOR_REFL_INPUTS.length);
    expect(lines.filter((l) => !l.ok), 'regenerate the table: renders/dev/light/pass46/scripts (light pass 46)').toEqual([]);
  });
});
