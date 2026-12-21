// Machinery pass mach-farfield (D229 ruling 3a): the far-field layer (world/layout/farfield_se.json, world/src/farfield.ts).
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { footprintOf, validateFarField, type FarFieldRules } from '../src/farfield';
import { runtimeFarField } from '../src/farfieldLayer';
import { nodeFarField, inventory, allThings } from '../tools/farfield_inventory';
import { nodeClutter } from '../tools/clutter_report';
import { bakeInputLines } from '../tools/check_bake_inputs';

const repo = (p: string) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const json = (p: string) => JSON.parse(readFileSync(repo(p), 'utf8'));
const rules = json('world/layout/farfield_se.json') as FarFieldRules;
const bg = json('world/layout/background_se.json');
const manifest = new Map((json('assets/manifest.json').assets as { id: string; footprint_ft?: number[]; sockets_ft?: Record<string, number[]> }[]).map((e) => [e.id, e]));
const r = nodeFarField();
const plant = json('world/layout/plant.json');
const se = plant.structure['bldg.shop'].blocks.find((b: { id: string }) => b.id === 'se');
const rot = (x: number, y: number, deg: number) => {
  const a = (deg * Math.PI) / 180;
  return { x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a) };
};

describe('far-field layer', () => {
  it('has valid, sourced rules', () => {
    expect(validateFarField(rules)).toEqual([]);
    for (const s of [rules.keepOut.src, rules.machines.src, rules.operators.src, rules.testers.src, rules.motorBenches.src, ...rules.keepOut.rects.map((x) => x.src)]) expect(s.source.length).toBeGreaterThan(0);
  });

  it('is deterministic, and the runtime expands the same props and men as node', () => {
    expect(nodeFarField()).toEqual(r);
    const rt = runtimeFarField({ placements: bg.placements, men: bg.men }, nodeClutter().items);
    expect(rt).not.toBeNull();
    expect(rt!.props).toEqual(r.props);
    expect(rt!.men).toEqual(r.men);
  });

  it('adds content (machines, operators, testers, bench men)', () => {
    expect(r.props.filter((p) => p.kind === 'machine').length).toBeGreaterThan(100);
    expect(r.men.length).toBeGreaterThan(50);
  });

  it('keeps inside the south-east block, out of the keep-out rects and away from every camera and waypoint', () => {
    const cams = [
      ...readdirSync(repo('world/cameras')).filter((f) => /^R\d+\.json$/.test(f)).map((f) => json(`world/cameras/${f}`).position),
      ...json('world/cameras/tour.json').waypoints.map((w: { position: { X: number; Y: number } }) => w.position),
    ];
    for (const t of [...r.props.map((p) => ({ id: p.id, X: p.X, Y: p.Y })), ...r.men]) {
      expect(t.X > se.X[0] && t.X < se.X[1] && t.Y > se.Y[0] && t.Y < se.Y[1], t.id).toBe(true);
      for (const k of rules.keepOut.rects) expect(t.X >= k.X[0] && t.X <= k.X[1] && t.Y >= k.Y[0] && t.Y <= k.Y[1], `${t.id} in ${k.id}`).toBe(false);
      for (const c of cams) expect(Math.hypot(c.X - t.X, c.Y - t.Y), t.id).toBeGreaterThanOrEqual(rules.keepOut.cameraFt);
    }
  });

  it('puts every machine on a drive end of a listed department, with its belt socket on the end', () => {
    const depts = plant.departments.filter((d: { id: string }) => rules.machines.departments.includes(d.id));
    for (const p of r.props.filter((x) => x.kind === 'machine')) {
      const b = manifest.get(p.asset)!.sockets_ft!.belt;
      const q = rot(b[0], b[1], p.rotZ);
      const e = { X: p.X + q.x, Y: p.Y + q.y };
      expect(depts.some((d: { footprint: { X: number[]; Y: number[] } }) => e.X >= d.footprint.X[0] && e.X <= d.footprint.X[1] && e.Y >= d.footprint.Y[0] && e.Y <= d.footprint.Y[1]), p.id).toBe(true);
    }
  });

  it('overlaps no floor footprint of any layer, nor its own machines', () => {
    const box = (asset: string, X: number, Y: number, rotZ: number) => {
      const f = footprintOf(manifest.get(asset));
      if (!f) return null;
      const cs = [rot(f[0], f[2], rotZ), rot(f[1], f[2], rotZ), rot(f[0], f[3], rotZ), rot(f[1], f[3], rotZ)];
      return { x0: X + Math.min(...cs.map((c) => c.x)), x1: X + Math.max(...cs.map((c) => c.x)), y0: Y + Math.min(...cs.map((c) => c.y)), y1: Y + Math.max(...cs.map((c) => c.y)) };
    };
    const others = [...bg.placements, ...json('world/layout/dressing_se.json').placements]
      .filter((p: { at: { Z?: number } }) => (p.at.Z ?? 0) <= 6.5)
      .map((p: { id: string; asset: string; at: { X: number; Y: number }; rotZ: number; state: string }) => ({ id: p.id, state: p.state, b: box(p.asset, p.at.X, p.at.Y, p.rotZ ?? 0) }))
      .filter((o: { b: unknown }) => o.b);
    const mine = r.props.filter((p) => p.kind === 'machine').map((p) => ({ id: p.id, state: p.state, b: box(p.asset, p.X, p.Y, p.rotZ)! }));
    const meet = (a: string, b: string) => a === 'AB' || b === 'AB' || a === b;
    const hit = (a: { x0: number; x1: number; y0: number; y1: number }, b: { x0: number; x1: number; y0: number; y1: number }) => a.x0 < b.x1 - 1e-6 && a.x1 > b.x0 + 1e-6 && a.y0 < b.y1 - 1e-6 && a.y1 > b.y0 + 1e-6;
    for (const m of mine) {
      for (const o of others) if (meet(m.state, o.state)) expect(hit(m.b, o.b!), `${m.id} hits ${o.id}`).toBe(false);
      for (const n of mine) if (n.id !== m.id) expect(hit(m.b, n.b), `${m.id} hits ${n.id}`).toBe(false);
    }
  });

  it('keeps its men apart from each other and from the background men', () => {
    const all = [...bg.men.map((m: { id: string; at: { X: number; Y: number }; state: string }) => ({ id: m.id, X: m.at.X, Y: m.at.Y, state: m.state })), ...r.men];
    for (const m of r.men) for (const n of all) if (n.id !== m.id && (m.state === 'AB' || n.state === 'AB' || m.state === n.state)) expect(Math.hypot(m.X - n.X, m.Y - n.Y), `${m.id} - ${n.id}`).toBeGreaterThanOrEqual(1.6 - 1e-6);
  });

  it('staffs to the rules: operators at most the department share, a tester at every test block', () => {
    for (const [d, c] of Object.entries(r.byDept)) expect(c.men + c.menAdded, d).toBeLessThanOrEqual(Math.round(rules.operators.menPerMachine * (c.machines + c.added)));
    const blocks = json('world/layout/dressing_se.json').placements.filter((p: { asset: string }) => p.asset === rules.testers.asset);
    const op = manifest.get(rules.testers.asset)!.sockets_ft!.operator;
    const men = [...bg.men.map((m: { at: { X: number; Y: number } }) => m.at), ...r.men];
    for (const b of blocks) {
      const q = rot(op[0], op[1], b.rotZ ?? 0);
      expect(men.some((m: { X: number; Y: number }) => Math.hypot(m.X - (b.at.X + q.x), m.Y - (b.at.Y + q.y)) <= rules.operators.atFt), b.id).toBe(true);
    }
  });

  it('gives its men idle-safe clips and ids the crowd reads as background men', () => {
    for (const m of r.men) {
      expect(bg.rules.idleSafeClips).toContain(m.clip);
      expect(m.id).toMatch(/^bg\.man\.ff_(machines|block_test|motor_bench)\.\d{3}$/);
    }
  });

  it('changes no bake input (the layer is outside the layout digest)', async () => {
    const lines = await bakeInputLines();
    // light-glazing55: material lines are tested in bakeInputs.test.ts (stale on light-glazing55 until its re-bake)
    expect(lines.filter((l) => !l.ok && !/^(material|johnrMaterial)$/.test(l.kind))).toEqual([]);
  });

  it('adds far-field content to the matched views (inventory, > 15 m)', () => {
    const before = inventory(allThings({ farfield: false }));
    const after = inventory(allThings());
    const men = (i: typeof before, cam: string) => i.find((c) => c.camera === cam)!.byCat.man ?? 0;
    for (const cam of ['R001', 'R003', 'R108', 'R110', 'R111', 'R112']) expect(men(after, cam), cam).toBeGreaterThan(men(before, cam));
  });
});
