// Bake 17 (D077 item 2): per-state line probes. Decoding, packing and blend weight, and the shipped
// files against their bake record (hash, size, finite values, same grid in both states).
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { decodeLineProbes, decodeRgb9e5, lineProbeWeight, packFaces, sampleLineProbes, type LineProbeRecord } from '../src/lighting/lineProbes';

const repo = (p: string) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const json = (p: string) => JSON.parse(readFileSync(repo(p), 'utf8'));

/** Reference rgb9e5 encoder (the bake's light_pass.py rgb9e5, in TS). */
function enc(r: number, g: number, b: number): number {
  const N = 9, B = 15;
  const mc = Math.max(r, g, b, 1e-30);
  let e = Math.max(-B - 1, Math.floor(Math.log2(mc))) + 1 + B;
  let den = Math.pow(2, e - B - N);
  if (Math.floor(mc / den + 0.5) >= 512) { e++; den *= 2; }
  const q = (v: number) => Math.min(511, Math.floor(v / den + 0.5));
  return (q(r) | (q(g) << 9) | (q(b) << 18) | (e << 27)) >>> 0;
}

describe('line probes: encoding, packing, weight', () => {
  it('rgb9e5 decodes to within 0.2 % of the largest channel', () => {
    for (const v of [[1, 0.5, 0.25], [0.0123, 0.0456, 0.0789], [3.2, 0, 1e-4], [1e-5, 2e-5, 3e-5]]) {
      const d = decodeRgb9e5(enc(v[0], v[1], v[2]));
      const m = Math.max(...v);
      for (let c = 0; c < 3; c++) expect(Math.abs(d[c] - v[c])).toBeLessThanOrEqual(m * 0.002 + 1e-12);
    }
    expect(decodeRgb9e5(0)).toEqual([0, 0, 0]);
  });
  it('packFaces stacks the six faces along the depth, face-major', () => {
    const dims: [number, number, number] = [2, 1, 3];
    const data = Array.from({ length: 2 * 1 * 3 * 18 }, (_, i) => i);
    const out = packFaces(dims, data, (v) => v);
    // probe (i 1, j 0, k 2), face 4, channel 1: source index ((2*1+0)*2+1)*18 + 4*3 + 1
    const src = ((2 * 1 + 0) * 2 + 1) * 18 + 4 * 3 + 1;
    const dst = (((4 * 3 + 2) * 1 + 0) * 2 + 1) * 4 + 1;
    expect(out[dst]).toBe(src);
    expect(out.length).toBe(2 * 1 * 3 * 6 * 4);
  });
  it('weight is 0 outside the rect and above the top blend, 1 well inside', () => {
    const rec: LineProbeRecord = { file: 'x', origin_ft: { X: 0, Y: 0 }, step_ft: 2, Z_ft: [1, 3], dims: [11, 6, 2] };
    expect(lineProbeWeight(rec, -1, 5, 2, 2, 2)).toBe(0);
    expect(lineProbeWeight(rec, 10, 5, 2, 2, 2)).toBe(1);
    expect(lineProbeWeight(rec, 1, 5, 2, 2, 2)).toBeCloseTo(0.5, 9);
    expect(lineProbeWeight(rec, 10, 5, 4, 2, 2)).toBeCloseTo(0.5, 9);
    expect(lineProbeWeight(rec, 10, 5, 6, 2, 2)).toBe(0);
  });
});

const lm = json('assets/light/shop_se.lightmap.json');
const recs = (lm.lineProbes ?? {}) as Record<string, LineProbeRecord & { bytes: number; sha256: string; proxyMen: number }>;

describe('line probes: shipped files agree with the bake record', () => {
  it('the bake records both states on one grid', () => {
    expect(Object.keys(recs).sort()).toEqual(['A', 'B']);
    expect(recs.A.dims).toEqual(recs.B.dims);
    expect(recs.A.origin_ft).toEqual(recs.B.origin_ft);
    expect(recs.A.Z_ft).toEqual(recs.B.Z_ft);
    expect(recs.A.step_ft).toBe(recs.B.step_ft);
  });
  for (const st of ['A', 'B']) {
    it(`state ${st}: file present, hash and size as recorded, values finite and non-negative, proxy men baked`, () => {
      const r = recs[st];
      expect(r, `lineProbes.${st}`).toBeTruthy();
      const f = repo(r.file);
      expect(existsSync(f)).toBe(true);
      const buf = readFileSync(f);
      expect(createHash('sha256').update(buf).digest('hex')).toBe(r.sha256);
      expect(buf.length).toBe(r.bytes);
      const g = decodeLineProbes(r, buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length));
      expect(g.data.every((v) => Number.isFinite(v) && v >= 0)).toBe(true);
      expect(r.proxyMen).toBe(json('world/lighting/probe_men.json').states[st].men.length);
      // the grid lights the line: the mean upward face at chest height is not black
      const c = sampleLineProbes(g, [560 * 0.3048, 4.75 * 0.3048, -152 * 0.3048]);
      expect(c[2][1]).toBeGreaterThan(0);
    });
  }
  it('the probes are not stale: line layout, dressing and proxy men are as baked', () => {
    for (const st of ['A', 'B']) {
      const inputs = (recs[st] as unknown as { inputs: Record<string, string> }).inputs;
      expect(Object.keys(inputs)).toContain(`world/layout/magneto_${st}.json`);
      for (const [p, h] of Object.entries(inputs)) expect(createHash('sha256').update(readFileSync(repo(p))).digest('hex'), `${p} changed after bake 17's line probes; re-run sh world/blender/bake_all.sh probes@A probes@B`).toBe(h);
    }
  });
  it('the first-view cost of one state stays inside the +300 kB allowance (D077 task)', () => {
    for (const st of ['A', 'B']) expect(recs[st].bytes).toBeLessThan(300 * 1024);
  });
});
