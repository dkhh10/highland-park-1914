// mach-clutter: background assets drawn from lod0 (bgLate.ts BG_LOD0_ASSETS). The layer's lod1 floor (world.ts
// updateCulling) differs from Blender's copy of the scene, which renders lod0 (render_line.load_asset); for the listed
// assets the two levels differ in what they show (D215 side finding, R110 lower left and R112 left edge). This test
// keeps the list honest: every entry is a background asset with placements, and its lod1 drops a material of lod0.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BG_LOD0_ASSETS } from '../src/bgLate';

const REPO = resolve(import.meta.dirname, '..', '..');

function materialsPerLevel(file: string): string[][] {
  const b = readFileSync(resolve(REPO, file));
  const n = b.readUInt32LE(12);
  const j = JSON.parse(b.subarray(20, 20 + n).toString('utf8'));
  const out: string[][] = [[], [], []];
  for (const node of j.nodes) {
    const m = /_lod(\d)$/.exec(node.name ?? '');
    if (!m || node.mesh === undefined) continue;
    for (const p of j.meshes[node.mesh].primitives) out[Number(m[1])].push(j.materials[p.material].name);
  }
  return out;
}

describe('background assets drawn from lod0', () => {
  const bg = JSON.parse(readFileSync(resolve(REPO, 'world/layout/background_se.json'), 'utf8'));
  const man = new Map(JSON.parse(readFileSync(resolve(REPO, 'assets/manifest.json'), 'utf8')).assets.map((e: { id: string; file: string }) => [e.id, e]));
  it('each is placed by the layer and its lod1 lacks a material its lod0 shows', () => {
    // empty since D219 option (b): the sort shelves are back on lod1 until the queued re-bake (rebake_queue/mach-clutter_sort_shelves.patch)
    expect(BG_LOD0_ASSETS.has('prop.bg.sort_shelves')).toBe(false);
    for (const id of BG_LOD0_ASSETS) {
      expect(bg.placements.some((p: { asset: string }) => p.asset === id), `${id} placed`).toBe(true);
      const lv = materialsPerLevel((man.get(id) as { file: string }).file);
      const lost = lv[0].filter((m) => !lv[1].includes(m));
      expect(lost.length, `${id}: lod1 drops ${lost.join(', ') || 'nothing'}`).toBeGreaterThan(0);
    }
  });
});
