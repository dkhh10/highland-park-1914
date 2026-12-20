// light-johnr: the John R room's light set (assets/light/johnr_fa.*, world/src/lit/roomLight.ts)
// belongs to the shipped room: one lightmap rect per placed instance in expandJohnRInstances order,
// the recorded SHA-256 of every fabric asset equal to the shipped file, the probe file the size its
// record says, the floor mask over the floor atlas's rect, and the room box helpers.
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { loadPlant } from '../src/layout';
import { expandJohnRInstances } from '../src/johnR';
import { JOHNR_LIGHT, checkRoomBake, inRoomBox, roomLightmapST, roomSkyWeight } from '../src/lit/roomLight';

const repo = (p: string) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const plant = loadPlant(JSON.parse(readFileSync(repo('world/layout/plant.json'), 'utf8')));
const tables = [JSON.parse(readFileSync(repo('sim/params/chassis_B.json'), 'utf8'))];
const meta = JOHNR_LIGHT.meta;
const fabric = expandJohnRInstances(plant, tables);

describe('John R light set', () => {
  it('has one lightmapST per placed instance of every atlas asset, inside the unit square', () => {
    for (const [id, rec] of Object.entries(meta.instances)) {
      const list = fabric.assets[id];
      expect(list, id).toBeDefined();
      const st = roomLightmapST(meta, id, list.length);
      for (let i = 0; i < list.length; i++) {
        const [su, sv, ou, ov] = st.subarray(i * 4, i * 4 + 4);
        expect(su > 0 && sv > 0 && ou >= 0 && ov >= 0 && ou + su <= 1 + 1e-6 && ov + sv <= 1 + 1e-6, `${id}#${i}`).toBe(true);
      }
      expect(rec.count).toBe(list.length);
    }
    expect(() => roomLightmapST(meta, 'env.johnR.column', 3)).toThrow();
  });

  it('records the SHA-256 of every shipped fabric asset as it is now (else: re-run world/blender/bake_johnr.sh)', () => {
    const manifest: { assets: { id: string; file: string }[] } = JSON.parse(readFileSync(repo('assets/manifest.json'), 'utf8'));
    const loaded: Record<string, string> = {};
    for (const id of Object.keys(meta.assets)) {
      const f = manifest.assets.find((a) => a.id === id)!.file;
      loaded[id] = createHash('sha256').update(readFileSync(repo(f))).digest('hex');
    }
    expect(checkRoomBake(meta, loaded)).toEqual({ ok: true, reasons: [] });
    const changed = { ...loaded, 'env.johnR.column': '0'.repeat(64) };
    expect(checkRoomBake(meta, changed).ok).toBe(false);
  });

  it('refuses the bake when a placed room asset is missing from its record (light pass 27)', () => {
    const loaded: Record<string, string> = {};
    for (const [id, rec] of Object.entries(meta.assets)) loaded[id] = rec.sha256;
    // the shipped bake records every fabric asset the scene places
    expect(checkRoomBake(meta, loaded, Object.keys(fabric.assets))).toEqual({ ok: true, reasons: [] });
    // an asset the scene places but the bake never saw: refused, named in the reason
    const r = checkRoomBake(meta, loaded, [...Object.keys(fabric.assets), 'env.johnR.not_in_bake']);
    expect(r.ok).toBe(false);
    expect(r.reasons.join(' ')).toContain('env.johnR.not_in_bake');
    // a record without one of the placed assets (the D128 case: shafts added after the bake)
    const { ['env.johnR.column']: _dropped, ...fewer } = meta.assets;
    const r2 = checkRoomBake({ ...meta, assets: fewer }, loaded, Object.keys(fabric.assets));
    expect(r2.ok).toBe(false);
    expect(r2.reasons[0]).toMatch(/no recorded hash for 1 of \d+ room assets \(not in the bake\): env\.johnR\.column/);
  });

  it('light pass 46: the floor mask is a bake input (file and every room part), as the shop\'s', () => {
    const loaded: Record<string, string> = {};
    for (const [id, rec] of Object.entries(meta.assets)) loaded[id] = rec.sha256;
    const shipped = createHash('sha256').update(readFileSync(repo(meta.floorMask.file))).digest('hex');
    // the shipped mask is the recorded file and every room part records its pixels
    expect(checkRoomBake(meta, loaded, Object.keys(fabric.assets), shipped)).toEqual({ ok: true, reasons: [] });
    expect(Object.keys(meta.floorMask.bakedWith ?? {}).sort()).toEqual(['floor', 'inst', 'probes', 'shell']);
    // a mask regenerated after the bake (another file) is refused
    const r = checkRoomBake(meta, loaded, Object.keys(fabric.assets), '0'.repeat(64));
    expect(r.ok).toBe(false);
    expect(r.reasons.join(' ')).toMatch(/floor mask differs/);
    // one part baked with another mask (a partial re-bake) is refused and named
    const fm = { ...meta.floorMask, bakedWith: { ...meta.floorMask.bakedWith, probes: '1'.repeat(64) } };
    const r2 = checkRoomBake({ ...meta, floorMask: fm }, loaded, Object.keys(fabric.assets), shipped);
    expect(r2.ok).toBe(false);
    expect(r2.reasons.join(' ')).toContain('probes');
    // a mask that did not load is refused; callers that pass no mask hash are not affected
    expect(checkRoomBake(meta, loaded, Object.keys(fabric.assets), null).ok).toBe(false);
    expect(checkRoomBake(meta, loaded, Object.keys(fabric.assets)).ok).toBe(true);
  });

  it('ships the probe grid at the size its record states, and the atlases it names', () => {
    const p = meta.probes;
    expect(statSync(repo(p.file)).size).toBe(p.dims[0] * p.dims[1] * p.dims[2] * 6 * 4);
    for (const a of [meta.atlases.floor, meta.atlases.inst, meta.atlases.shell]) {
      expect(statSync(repo(a.file)).size).toBeGreaterThan(0);
      expect(a.range).toBeGreaterThan(0);
    }
    expect(meta.floorMask.planar).toEqual(meta.atlases.floor.planar);
    expect(meta.atlases.shell.asset).toBe('env.bldg.johnR_fa.shell');
  });

  it('places the room box round the built room, and blends the meter to the sky above the building only', () => {
    const d = fabric.derived;
    expect(inRoomBox(JOHNR_LIGHT.spec, (d.westWallInner + d.eastWallInner) / 2, 400)).toBe(true);
    expect(inRoomBox(JOHNR_LIGHT.spec, 700, 400)).toBe(false); // magneto shop side
    expect(roomSkyWeight(JOHNR_LIGHT.spec, 5)).toBe(0);
    expect(roomSkyWeight(JOHNR_LIGHT.spec, 200)).toBe(1);
    const top = d.storeys.reduce((a, b) => a + b, 0) + d.parapet;
    expect(JOHNR_LIGHT.spec.aboveTop_ft).toBe(top);
  });
});
