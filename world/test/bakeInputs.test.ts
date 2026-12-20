// Light pass 45 (D198 gap): the floor mask is a hashed bake input. A stale mask must fail the bake check
// as a stale .glb does: at runtime (checkBake with the loaded mask's hash) and offline
// (world/tools/check_bake_inputs.ts, and the last test here on the shipped files).
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { checkBake, checkFloorMaskInput, maskReadingParts } from '../src/lit/bakeCheck';
import { bakeInputLines } from '../tools/check_bake_inputs';

const repo = (p: string) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const F = 'f'.repeat(64);
const P = 'e'.repeat(64);
const O = '0'.repeat(64);
const H1 = 'a'.repeat(64);

const meta = (bakedWith: Record<string, string>, extra: object = {}) => ({
  bakeId: 'overcast',
  instances: { 'env.x': { assetSha256: H1 } },
  atlases: { floor: { file: 'f' }, shell: { file: 's' }, inst: { file: 'i' }, bg: { file: 'b' }, floorLine_A: { file: 'la' }, floorLine_B: { file: 'lb' } },
  probes: 'p.json',
  lineAO: { px: [1, 1] },
  lineProbes: { A: { file: 'a.bin' }, B: { file: 'b.bin' } },
  floorMask: { file: 'm.webp', sha256: F, pixelSha256: P, bakedWith },
  ...extra,
});
const ALL = ['floor', 'shell', 'inst', 'bg', 'floorline@A', 'floorline@B', 'probes', 'probes@A', 'probes@B'];
const every = (h: string) => Object.fromEntries(ALL.map((p) => [p, h]));

describe('floor mask as a bake input (bakeCheck.ts)', () => {
  it('the parts that read the mask: every albedo-reading record of the bake, not the line AO', () => {
    expect(maskReadingParts(meta({}))).toEqual(ALL);
  });
  it('verified when the loaded mask is the recorded file and every part was baked with it', () => {
    const r = checkBake(meta(every(P)), { knownBakeIds: ['overcast'], loaded: { 'env.x': H1 }, floorMask: F });
    expect(r.status).toBe('verified');
    expect(r.floorMask?.file).toBe('match');
    expect(Object.values(r.floorMask!.parts).every((v) => v === 'match')).toBe(true);
  });
  it('a changed mask file (regenerated after the bake) is rejected', () => {
    const r = checkBake(meta(every(P)), { knownBakeIds: ['overcast'], loaded: { 'env.x': H1 }, floorMask: O });
    expect(r.status).toBe('rejected');
    expect(r.floorMask?.file).toBe('mismatch');
    expect(r.reasons.join(' ')).toMatch(/floor mask differs/);
  });
  it('one part baked with another mask (a partial re-bake after a mask change) is rejected and named', () => {
    const r = checkBake(meta({ ...every(P), bg: O }), { knownBakeIds: ['overcast'], loaded: { 'env.x': H1 }, floorMask: F });
    expect(r.status).toBe('rejected');
    expect(r.floorMask?.parts.bg).toBe('mismatch');
    expect(r.reasons.join(' ')).toContain('bg');
  });
  it('a part without a recorded mask input, or a record without mask hashes, is rejected', () => {
    const { shell: _s, ...noShell } = every(P);
    expect(checkBake(meta(noShell), { knownBakeIds: ['overcast'], loaded: { 'env.x': H1 }, floorMask: F }).floorMask?.parts.shell).toBe('no-hash');
    const bare = { ...meta(every(P)), floorMask: { file: 'm.webp' } };
    const r = checkFloorMaskInput(bare, F);
    expect(r.file).toBe('no-hash');
    expect(r.reasons.length).toBeGreaterThan(0);
  });
  it('a mask that did not load is rejected; forced still draws', () => {
    expect(checkBake(meta(every(P)), { knownBakeIds: ['overcast'], loaded: { 'env.x': H1 }, floorMask: null }).status).toBe('rejected');
    expect(checkBake(meta(every(P)), { knownBakeIds: ['overcast'], loaded: { 'env.x': H1 }, floorMask: null, force: true }).status).toBe('forced');
  });
  it('callers that do not pass the mask hash are not affected (no floorMask field)', () => {
    const r = checkBake(meta({}), { knownBakeIds: ['overcast'], loaded: { 'env.x': H1 } });
    expect(r.status).toBe('verified');
    expect(r.floorMask).toBeUndefined();
  });
});

const metaPath = repo('assets/light/shop_se.lightmap.json');
describe.skipIf(!existsSync(metaPath))('shipped bake: the floor mask is the one baked (offline check)', () => {
  it('the shipped mask file and every mask-reading part match the record; no AVIF twin of the mask', () => {
    const m = JSON.parse(readFileSync(metaPath, 'utf8'));
    const f = repo(m.floorMask.file);
    const r = checkFloorMaskInput(m, createHash('sha256').update(readFileSync(f)).digest('hex'));
    expect(r.reasons, 'floor mask changed after the bake: re-bake (sh world/blender/bake_all.sh <parts>), see light pass 45').toEqual([]);
    expect(existsSync(f.replace(/\.webp$/, '.avif'))).toBe(false);
  });
  it('world/tools/check_bake_inputs.ts counts the mask among the inputs', async () => {
    const lines = await bakeInputLines();
    expect(lines.filter((l) => l.kind === 'floorMask').length).toBe(1 + maskReadingParts(JSON.parse(readFileSync(metaPath, 'utf8'))).length);
  });
});
