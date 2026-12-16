// D171 ruling 1d: late background assets are not fetched for the bake check before the first view;
// after they load, a file that is not the baked one is drawn by the probes and reported.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { BG_LATE_ASSETS, BG_NO_SHADOW_ASSETS, checkLateHashes, hashesBeforeFirstView, splitBaked } from '../src/bgLate';

const lightmap = JSON.parse(readFileSync(fileURLToPath(new URL('../../assets/light/shop_se.lightmap.json', import.meta.url)), 'utf8'));
const BG_BAKE: { assets: Record<string, unknown> } | null = lightmap.background?.assets ? lightmap.background : null;

const H = (c: string) => c.repeat(64);
const record = { 'mach.bg.a': { sha256: H('a') }, 'mach.bg.late': { sha256: H('b') }, 'mach.bg.bare': H('c') };

describe('background late assets (D171 1d)', () => {
  it('takes the recorded hash for late ids and never loads them before the first view', async () => {
    const asked: string[] = [];
    const hashes = await hashesBeforeFirstView(record, new Set(['mach.bg.late']), async (id) => {
      asked.push(id);
      return id === 'mach.bg.a' ? H('a') : H('c');
    });
    expect(asked.sort()).toEqual(['mach.bg.a', 'mach.bg.bare']);
    expect(hashes).toEqual({ 'mach.bg.a': H('a'), 'mach.bg.late': H('b'), 'mach.bg.bare': H('c') });
  });

  it('accepts a late file whose hash is the baked one', () => {
    expect(checkLateHashes(record, { 'mach.bg.late': H('b') })).toEqual({ mismatched: [], gaps: [] });
  });

  it('on a mismatch draws that asset by the probes and logs a gap; the others keep the atlas', () => {
    const r = checkLateHashes(record, { 'mach.bg.late': H('d'), 'prop.bg.not_in_record': H('e') });
    expect(r.mismatched).toEqual(['mach.bg.late']);
    expect(r.gaps).toHaveLength(1);
    expect(r.gaps[0]).toMatch(/mach\.bg\.late drawn by the probes/);
    const rects = { 'p.1': { asset: 'mach.bg.late' }, 'p.2': { asset: 'mach.bg.a' } };
    const late = [{ id: 'p.1', asset: 'mach.bg.late' }];
    const early = [{ id: 'p.2', asset: 'mach.bg.a' }];
    const probeOnly = new Set(r.mismatched);
    expect(splitBaked(late, true, rects, probeOnly)).toEqual({ withST: [], without: late });
    expect(splitBaked(early, true, rects, probeOnly)).toEqual({ withST: early, without: [] });
    // Without the mismatch the late placement takes its rect.
    expect(splitBaked(late, true, rects, new Set())).toEqual({ withST: late, without: [] });
  });

  it('skips files that failed to load and works without a bake record', () => {
    expect(checkLateHashes(record, { 'mach.bg.late': null }).mismatched).toEqual([]);
    expect(checkLateHashes(null, { 'mach.bg.late': H('d') }).mismatched).toEqual([]);
  });

  it('every late asset in the shipped bake record has a recorded hash (so the check before the first view passes without it)', async () => {
    if (!BG_BAKE) return;
    const hashes = await hashesBeforeFirstView(BG_BAKE.assets, BG_LATE_ASSETS, async () => H('0'));
    for (const id of BG_LATE_ASSETS) if (id in BG_BAKE.assets) expect(hashes[id], id).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('background assets that cast no key shadow (D171 C)', () => {
  it('holds the late bench and floor dressing, and only late assets', () => {
    for (const id of ['prop.bg.wip.pr_stand', 'prop.bg.wip.litter', 'prop.bg.can_parts', 'prop.bg.work_slide_sheet']) expect(BG_NO_SHADOW_ASSETS.has(id)).toBe(true);
    for (const id of BG_NO_SHADOW_ASSETS) expect(BG_LATE_ASSETS.has(id)).toBe(true);
  });
});
