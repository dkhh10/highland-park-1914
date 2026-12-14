// Pins the three causes of the instanced baked-light mismatch (frontend debugging block):
// the atlas texture's GPU allocation on a size change, the instance-to-rect mapping, and the
// tiled slot texture coordinate against the Blender material.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { expandEnvInstances } from '../src/instances';
import { loadPlant } from '../src/layout';
import { lightmapSTArray, type LightmapMeta } from '../src/lighting/lightmap';
import { tiledUVTransform } from '../src/materials/library';
import { swapTextureImage, type SwapImage } from '../src/lit/textureSwap';

const repo = (p: string) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const json = (p: string) => JSON.parse(readFileSync(repo(p), 'utf8'));

/** The parts of THREE.Texture swapTextureImage touches; dispose counted as three's 'dispose' event. */
function fakeTexture(image: SwapImage | null) {
  const t = { image, needsUpdate: false, disposed: 0, dispose() { this.disposed++; } };
  return t;
}
const img = (w: number, h: number) => {
  const o = { width: w, height: h, closed: false, close() { o.closed = true; } };
  return o;
};

describe('swapTextureImage (progressive lightmaps)', () => {
  it('disposes the GPU texture when the image size changes (half-res file, then full)', () => {
    const low = img(2048, 2048), full = img(4096, 4096);
    const t = fakeTexture(low);
    swapTextureImage(t as never, full);
    expect(t.disposed).toBe(1);
    expect(t.image).toBe(full);
    expect(t.needsUpdate).toBe(true);
    expect(low.closed).toBe(true);
  });
  it('keeps the allocation when the size is unchanged', () => {
    const a = img(4096, 4096), b = img(4096, 4096);
    const t = fakeTexture(a);
    swapTextureImage(t as never, b);
    expect(t.disposed).toBe(0);
    expect(t.image).toBe(b);
    expect(a.closed).toBe(true);
  });
  it('first image of a fresh texture: no dispose', () => {
    const t = fakeTexture(null);
    swapTextureImage(t as never, img(512, 512));
    expect(t.disposed).toBe(0);
  });
});

describe('tiled slot texture coordinate (Blender parity)', () => {
  // Blender: image row (bottom-up) = v / tile_m; glTF stores v' = 1 - v; three samples rows top-down.
  for (const tile of [4, 2.032, 1.6, 0.5, 0.25]) {
    it(`tile ${tile} m: three's row = 1 - Blender's row`, () => {
      const [su, sv, ou, ov] = tiledUVTransform(1 / tile);
      for (const [u, v] of [[0, 0], [1.3, 2.7], [-3.1, 0.4], [7.9, -5.2]]) {
        const vPrime = 1 - v;
        expect(u * su + ou).toBeCloseTo(u / tile, 9);
        expect(vPrime * sv + ov).toBeCloseTo(1 - v / tile, 9);
      }
    });
  }
  // light pass 20: the plank slot's board width shown is plant.json's lineFinish.plankWidth
  it('wood_plank shows plant.json plankWidth (single source)', async () => {
    const { loadLibrary, plantPlankWidthIn } = await import('../src/materials/library');
    const { readFileSync } = await import('node:fs');
    const raw = JSON.parse(readFileSync(new URL('../materials/library.json', import.meta.url), 'utf8'));
    const s = loadLibrary(raw).slots.get('mat.env.wood_plank')!;
    const texBoard = s.tile_m / Math.round(s.tile_m / (s.params as { plankWidth_m: number }).plankWidth_m);
    expect(texBoard / s.uvScaleAcross! / 0.0254).toBeCloseTo(plantPlankWidthIn(), 9);
    expect('uvScaleAcross' in raw.slots.find((x: { id: string }) => x.id === 'mat.env.wood_plank')).toBe(false);
  });
  // light pass 20: slot uvScaleAcross k repeats along v only; Blender's Mapping scale is (1/t, k/t)
  it('uvScaleAcross: v repeats k times more often, u unchanged', () => {
    const tile = 4, k = 1.73;
    const [su, sv, ou, ov] = tiledUVTransform(1 / tile, k / tile);
    for (const [u, v] of [[0, 0], [1.3, 2.7], [-3.1, 0.4], [7.9, -5.2]]) {
      expect(u * su + ou).toBeCloseTo(u / tile, 9);
      expect((1 - v) * sv + ov).toBeCloseTo(1 - (k * v) / tile, 9);
    }
  });
});

const metaPath = repo('assets/light/shop_se.lightmap.json');
describe.skipIf(!existsSync(metaPath))('instance-to-rect mapping (assets/light)', () => {
  const meta = json('assets/light/shop_se.lightmap.json') as LightmapMeta & { atlases: { inst: { px: [number, number] } } };
  const inst = expandEnvInstances(loadPlant(json('world/layout/plant.json')));
  it('lightmapSTArray gives instance i the i-th rect of the bake, for every asset', () => {
    for (const [id, rec] of Object.entries(meta.instances)) {
      const n = inst.assets[id]?.length ?? 0;
      const a = lightmapSTArray(meta, id, n);
      rec.lightmapST.forEach((st, i) => expect([...a.slice(i * 4, i * 4 + 4)], `${id}[${i}]`).toEqual(st.map((x) => Math.fround(x))));
    }
  });
  it('instance rects lie inside the atlas and never overlap', () => {
    const [W, H] = meta.atlases.inst.px;
    const rects: { id: string; x0: number; y0: number; x1: number; y1: number }[] = [];
    for (const [id, rec] of Object.entries(meta.instances)) {
      if (rec.atlas !== 'inst') continue;
      rec.lightmapST.forEach(([su, sv, ou, ov], i) => {
        const r = { id: `${id}[${i}]`, x0: Math.round(ou * W), y0: Math.round(ov * H), x1: Math.round((ou + su) * W), y1: Math.round((ov + sv) * H) };
        expect(r.x0, r.id).toBeGreaterThanOrEqual(0);
        expect(r.y0, r.id).toBeGreaterThanOrEqual(0);
        expect(r.x1, r.id).toBeLessThanOrEqual(W);
        expect(r.y1, r.id).toBeLessThanOrEqual(H);
        rects.push(r);
      });
    }
    // Sweep over x: overlapping pairs would share texels (two instances lit by one bake).
    rects.sort((a, b) => a.x0 - b.x0);
    const overlaps: string[] = [];
    for (let i = 0; i < rects.length; i++)
      for (let j = i + 1; j < rects.length && rects[j].x0 < rects[i].x1; j++)
        if (rects[j].y0 < rects[i].y1 && rects[i].y0 < rects[j].y1) overlaps.push(`${rects[i].id} ${rects[j].id}`);
    expect(overlaps).toEqual([]);
  });
});
