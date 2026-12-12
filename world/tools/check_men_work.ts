/**
 * Geometric check of the background men's work (D021 item 3: no man without his work).
 *
 *   npx tsx world/tools/check_men_work.ts [root]
 *
 * For every man in world/layout/background_se.json it computes his clip's work point in plant feet
 * (WORK_PT, the same table as make_background.ts) and looks for a placed object that holds it: a
 * placement of world/layout/background_se.json or world/layout/dressing_se.json whose box (assets/
 * manifest.json bbox_m, turned by rotZ) contains the point within 0.1 ft sideways, with the point from
 * 0.10 ft below to 0.15 ft above its top (the tool tip or fingers rest on or just above the work); a
 * machine tool (mach.*) also holds a point anywhere inside its body. Benches, racks, troughs and overhead pipes do not count as work. Near men (64) must all pass;
 * the far men are reported. `root` lets the same check read another checkout's files (baseline runs).
 * Exit code 1 when a near man fails.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(process.argv[2] ?? '.');
const json = (p: string) => JSON.parse(readFileSync(resolve(root, p), 'utf8'));
const bg = json('world/layout/background_se.json');
const dr = json('world/layout/dressing_se.json');
const man = json('assets/manifest.json');
const FT = 0.3048;
// metres in the man's frame (x left, y up, z forward); keep in step with make_background.ts WORK_PT
// crowd r10: the brace rows re-measured after the worker rebuild (build/r10/brace_tip.py, frame 0, b1-b5 identical):
// the clips now take the 0.36 m prop's own tip socket (0.1016 m below the prop joint; the shipped r09 clips still
// held the joint 0.1524 m above the tip, so the bit stood 5.1 cm above the work). Hold unchanged (r09, left palm on
// the head; char_clips.BRACE_HEAD_HAND "L").
// Was: brace h35 [-0.035, 1.031, 0.436], brace h27 [0.034, 0.828, 0.283].
const WORK_PT: Record<string, [number, number, number]> = {
  'fasten.brace.screw.h35': [-0.035, 0.980, 0.435], 'fasten.wrench.h35': [0.005, 0.961, 0.432],
  'work.generic.h35': [0.024, 0.936, 0.491], 'place.small_part.h35': [0.046, 0.961, 0.477],
  'fasten.brace.screw.h27': [0.034, 0.777, 0.283], 'fasten.wrench.h27': [0.005, 0.758, 0.279],
  'work.generic.h27': [0.024, 0.733, 0.338], 'place.small_part.h27': [0.046, 0.758, 0.325],
};
const NOT_WORK = /bench_flat|bench_motor|line_pipe|trough|rack_|drop_cord|pipe_hung|crate|tote|barrel|pile_castings/;
const SIDE = 0.1, BELOW = 0.1, ABOVE = 0.15;

type At = { X: number; Y: number; Z: number };
type Pl = { id: string; asset: string; at: At; rotZ?: number };
const assets: Record<string, { bbox_m: { min: number[]; max: number[] } }> = {};
for (const a of Array.isArray(man.assets) ? man.assets : Object.values(man.assets ?? man)) if ((a as any)?.id) assets[(a as any).id] = a as any;
const places: Pl[] = [...bg.placements, ...dr.placements].filter((p: Pl) => p?.asset && p?.at && !NOT_WORK.test(p.asset));

const holds = (p: Pl, w: At) => {
  const a = assets[p.asset];
  if (!a?.bbox_m) return null;
  const { min, max } = a.bbox_m;   // glTF metres: x = local X, y = up, z = -local Y
  const r = ((p.rotZ ?? 0) * Math.PI) / 180;
  const dx = w.X - p.at.X, dy = w.Y - p.at.Y;
  const lx = dx * Math.cos(r) + dy * Math.sin(r), ly = -dx * Math.sin(r) + dy * Math.cos(r);
  const x0 = min[0] / FT, x1 = max[0] / FT, y0 = -max[2] / FT, y1 = -min[2] / FT;
  const top = (p.at.Z ?? 0) + max[1] / FT;
  const inside = lx >= x0 - SIDE && lx <= x1 + SIDE && ly >= y0 - SIDE && ly <= y1 + SIDE;
  const dz = w.Z - top;   // positive: the point is above the top
  // a machine tool holds the work inside its body (a lathe man's hands at the carriage, under the head)
  const body = p.asset.startsWith('mach.') && w.Z >= (p.at.Z ?? 0) && dz <= ABOVE;
  return { inside, dz, ok: inside && ((dz >= -BELOW && dz <= ABOVE) || body) };
};

let nearN = 0, nearFail = 0, farN = 0, farFail = 0;
const fails: string[] = [];
for (const m of bg.men) {
  const k = WORK_PT[m.clip];
  const far = /\.far_/.test(m.id);
  far ? farN++ : nearN++;
  if (!k) { fails.push(`${m.id}: clip ${m.clip} has no work point`); far ? farFail++ : nearFail++; continue; }
  const a = ((m.rotZ ?? 0) * Math.PI) / 180;
  const w = { X: m.at.X + (k[0] * Math.cos(a) + k[2] * Math.sin(a)) / FT, Y: m.at.Y + (k[0] * Math.sin(a) - k[2] * Math.cos(a)) / FT, Z: (m.at.Z ?? 0) + k[1] / FT };
  let best: { id: string; asset: string; dz: number } | null = null;
  let near: string | null = null;
  for (const p of places) {
    const h = holds(p, w);
    if (h?.ok) { best = { id: p.id, asset: p.asset, dz: h.dz }; break; }
    if (h?.inside && !near) near = `${p.id} (${p.asset}) top off by ${h.dz.toFixed(3)} ft`;
  }
  if (!best) { far ? farFail++ : nearFail++; fails.push(`${far ? 'far ' : ''}${m.id} ${m.clip} at work point (${w.X.toFixed(2)}, ${w.Y.toFixed(2)}, ${w.Z.toFixed(2)}): ${near ?? 'nothing under it'}`); }
}
for (const f of fails) console.log('FAIL', f);
console.log(`men's work: near ${nearFail} of ${nearN} failing; far ${farFail} of ${farN} failing`);
process.exit(nearFail ? 1 : 0);
