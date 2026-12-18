// Light pass 38: the floor reflection table (lightmap.json floorRefl) against its file and the coarse probe grid.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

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
