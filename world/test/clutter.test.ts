// Machinery pass mach-clutter: the clutter layer (world/layout/clutter_se.json, world/src/clutter.ts).
// Holds: the rules validate and are sourced; the layer is deterministic and the runtime's inputs give the node tools'
// props; nothing lands where the simulation, the men, the cameras or the flash lamp need the space; props sit on
// their surfaces; and the layer is outside the bake (its file is not a layout-digest input, so every bake input still
// matches).
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { clutterInputsFrom, expandClutter, overlaps, posedBox, rectOf, validateClutter, boxFromManifest, type ClutterItem, type ClutterRules } from '../src/clutter';
import { runtimeClutter } from '../src/clutterLayer';
import { nodeClutter, nodeLayoutSources } from '../tools/clutter_report';
import { bakeInputLines } from '../tools/check_bake_inputs';

const REPO = resolve(import.meta.dirname, '..', '..');
const rulesText = readFileSync(resolve(REPO, 'world/layout/clutter_se.json'), 'utf8');
const rules = JSON.parse(rulesText) as ClutterRules;
const { items, src } = nodeClutter();
const man = new Map(src.manifest.map((e) => [e.id, e]));
const kinds = new Map(rules.kinds.map((k) => [k.id, k]));
const zones = new Map(rules.zones.map((z) => [z.id, z]));
const FLOOR = (i: ClutterItem) => { const z = zones.get(i.zone)!; return z.surface === 'ends' || z.surface === 'post'; };

describe('clutter layer (mach-clutter)', () => {
  it('rules validate; every kind and zone carries a source; photo ids resolve', () => {
    expect(validateClutter(rules)).toEqual([]);
    const photoIndex = readFileSync(resolve(REPO, 'docs/reference/photo_index.md'), 'utf8');
    for (const z of rules.zones) for (const p of z.photo ?? []) expect(photoIndex.includes(`### ${p} `), `${z.id}: photo ${p}`).toBe(true);
    for (const k of rules.kinds) expect(man.has(k.asset), `${k.id}: asset ${k.asset} in the manifest`).toBe(true);
    for (const k of rules.kinds) expect(existsSync(resolve(REPO, (man.get(k.asset) as unknown as { file: string }).file)), `${k.asset} file`).toBe(true);
  });

  it('is deterministic, and the runtime inputs give the same props as the node tools', () => {
    const again = expandClutter(rules, clutterInputsFrom(nodeLayoutSources()));
    expect(again).toEqual(items);
    const bg = JSON.parse(readFileSync(resolve(REPO, 'world/layout/background_se.json'), 'utf8'));
    // the runtime holds the early and the late placements in another order (BACKGROUND then LATE_PLACEMENTS)
    const late = new Set(['prop.bg.wip.litter', 'prop.bg.can_parts', 'prop.bg.vise_piston']);
    const reordered = [...bg.placements.filter((p: { asset: string }) => !late.has(p.asset)), ...bg.placements.filter((p: { asset: string }) => late.has(p.asset))];
    expect(runtimeClutter({ placements: reordered, men: bg.men })).toEqual(items);
    // a different seed gives a different layer
    expect(expandClutter({ ...rules, seed: rules.seed + 1 }, clutterInputsFrom(src))).not.toEqual(items);
  });

  it('places a sensible number of props in every zone, ids unique', () => {
    expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
    const per: Record<string, number> = {};
    for (const i of items) per[i.zone] = (per[i.zone] ?? 0) + 1;
    console.log(`clutter: ${items.length} props; per zone ${JSON.stringify(per)}`);
    for (const z of ['south_top_B', 'south_top_A', 'north_top_B', 'north_top_A', 'row_top', 'magneto_bench_top', 'post_floor', 'piston_rags']) expect(per[z] ?? 0, z).toBeGreaterThan(3);
    expect(items.length).toBeGreaterThan(250);
    expect(items.length).toBeLessThan(600);
  });

  it('keeps out of cameras, men and the magneto line on the floor', () => {
    const inp = clutterInputsFrom(src);
    const K = rules.keepOut;
    for (const i of items.filter(FLOOR)) {
      const k = kinds.get(i.kind)!;
      const pb = posedBox(k, boxFromManifest(man.get(i.asset) as never)!);
      const r = rectOf(pb.fp, i.X, i.Y, i.rotZ);
      const rad = Math.hypot(r.hx, r.hy);
      for (const c of inp.cameras) if (i.state === 'AB' || c.state === i.state) expect(Math.hypot(c.X - r.cx, c.Y - r.cy), `${i.id} near camera ${c.id}`).toBeGreaterThanOrEqual(K.cameraFt + rad - 0.15);
      for (const q of K.rects) expect(overlaps(r, rectOf([q.X[0], q.X[1], q.Y[0], q.Y[1]], 0, 0, 0)), `${i.id} in ${q.id}`).toBe(false);
    }
    // the line corridor holds every station of both magneto layouts
    for (const f of ['magneto_A', 'magneto_B']) {
      const L = JSON.parse(readFileSync(resolve(REPO, `world/layout/${f}.json`), 'utf8'));
      for (const p of L.transports[0].path) {
        const q = K.rects.find((x) => x.id === 'magneto_line')!;
        expect(p.X >= q.X[0] && p.X <= q.X[1] && p.Y >= q.Y[0] && p.Y <= q.Y[1], `${f} path in the corridor`).toBe(true);
      }
    }
  });

  it('stays under the flash lamp (no top above maxTopFt) and on its surface', () => {
    for (const i of items) {
      const k = kinds.get(i.kind)!;
      const pb = posedBox(k, boxFromManifest(man.get(i.asset) as never)!);
      expect(i.Z - pb.lift + pb.hi, `${i.id} top`).toBeLessThanOrEqual(rules.keepOut.maxTopFt + 1e-6);
      const z = zones.get(i.zone)!;
      if (z.surface === 'top' || z.surface === 'shelf') {
        const lv = Math.round((i.Z - pb.lift - z.z!) / Math.max(1e-6, pb.hi - Math.max(0, pb.lo)));
        expect(Math.abs(i.Z - pb.lift - z.z! - lv * (pb.hi - Math.max(0, pb.lo))), `${i.id} on its surface`).toBeLessThan(1e-3);
      }
      if (FLOOR(i) && !z.onAnchor) expect(i.Z - pb.lift, `${i.id} on the floor`).toBeGreaterThanOrEqual(-1e-3);
    }
  });

  it('is outside the bake: not a layout-digest input, and every bake input still matches', async () => {
    const digestSrc = readFileSync(resolve(REPO, 'world/tools/check_bake_inputs.ts'), 'utf8') + readFileSync(resolve(REPO, 'world/src/lit/layoutDigest.ts'), 'utf8') + readFileSync(resolve(REPO, 'world/blender/layout_digest.py'), 'utf8');
    expect(digestSrc.includes('clutter_se')).toBe(false);
    const lines = await bakeInputLines();
    const bad = lines.filter((l) => !l.ok);
    expect(bad.map((l) => `${l.kind} ${l.id}`)).toEqual([]);
  });
});
