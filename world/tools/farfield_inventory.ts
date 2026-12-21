/**
 * Machinery pass mach-farfield (D229 3a, D230 r4): what the far field of each matched camera holds now, by
 * computation from the layout files (no render, no GPU). For every matched camera (world/cameras/R*.json,
 * the eight of D217 r2) it lists every placed thing whose reference point is inside the camera's frustum
 * (pinhole, centred, clutter_report.ts inView), farther than FAR_M (15 m) from the lens and inside the
 * south-east block's walls (plant.json structure.bldg.shop.blocks "se"), counted by category, by distance
 * band and by plan department (plant.json departments, S106 p.20).
 *
 * Layers read, exactly as the runtime expands them: the env expansion (instances.ts expandEnvInstances),
 * the dressing (dressing.ts expandDressing), the background layer (placements and men), the clutter layer
 * (clutter.ts expandClutter) and the far-field layer (farfield.ts expandFarField). The simulated magneto
 * stations (one standing place per station) are counted only when passed in (world/test/farfield.test.ts).
 *
 * Not modelled: occlusion (a man behind a bench or a hung sheet counts as in view), the near clip, LOD
 * and the haze. A count is therefore an upper bound on what the frame can show.
 *
 *   npx tsx world/tools/farfield_inventory.ts [--json] [--no-farfield]
 */
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadPlant } from '../src/layout';
import { expandEnvInstances } from '../src/instances';
import { expandDressing, type DressingRules } from '../src/dressing';
import { expandFarField, farFieldInputsFrom, validateFarField, type FarFieldResult, type FarFieldRules } from '../src/farfield';
import { inView, nodeClutter, primitivesPerLevel } from './clutter_report';

const REPO = resolve(import.meta.dirname, '..', '..');
const json = (p: string) => JSON.parse(readFileSync(resolve(REPO, p), 'utf8'));

export const FAR_M = 15;
const FT = 0.3048;
/** Distance bands (m) for the report. */
export const BANDS: [number, number][] = [[15, 25], [25, 40], [40, 1e9]];
export const MATCHED = ['R001', 'R002', 'R003', 'R004', 'R108', 'R110', 'R111', 'R112'];

export type Cat = 'man' | 'machine' | 'belt' | 'shafting' | 'lamp' | 'wip_stock' | 'bench' | 'structure' | 'other';
export const CATS: Cat[] = ['man', 'machine', 'belt', 'shafting', 'lamp', 'wip_stock', 'bench', 'structure', 'other'];

/** Category of an asset id (the project's naming, docs/interfaces/). */
export function catOf(asset: string): Cat {
  if (asset === 'man') return 'man';
  if (/belt_drop|belt_jack|\.belt/.test(asset)) return 'belt';
  if (/shaft|pulley|hanger/.test(asset)) return 'shafting';
  if (/lamp/.test(asset)) return 'lamp';
  if (/^mach\.(bg\.(lathe|drill_press|miller|motor_test_block|chain_elevator|grinder|press|machine)|magneto|ff\.)/.test(asset) || /machine|lathe|drill_press|miller/.test(asset)) return 'machine';
  if (/bench|vise|inspect_block|work_slide/.test(asset)) return 'bench';
  if (/wip|pile|rack|crate|barrel|tote|flywheel|stock|can_parts|box|keg|part\./.test(asset)) return 'wip_stock';
  if (/column|girder|pipe|duct|cord|tarpaulin|wall|tile|roof|floor|beam|truss|purlin|valley|sash|glaz/.test(asset)) return 'structure';
  return 'other';
}

/** Reference height (ft) for the frustum test when the placement sits on the floor. */
function refZ(cat: Cat, Z: number): number {
  if (cat === 'man') return 5.0;
  if (cat === 'belt' || cat === 'shafting' || cat === 'lamp') return Math.max(Z, 8.5);
  if (cat === 'machine') return Z + 3.5;
  if (cat === 'structure') return Z + 6;
  return Z + 3;
}

export interface Thing { layer: string; id: string; asset: string; cat: Cat; state: string; X: number; Y: number; Z: number }

interface Dept { id: string; name: string; footprint: { X: number[]; Y: number[] } }

/** Every placed thing of every layer, with its state tag (AB, A or B). */
/** The far-field layer expanded in node from the files on disk, exactly as the runtime does (farfieldLayer.ts). */
export function nodeFarField(repo = REPO): FarFieldResult {
  const j = (p: string) => JSON.parse(readFileSync(resolve(repo, p), 'utf8'));
  const rules = j('world/layout/farfield_se.json') as FarFieldRules;
  const v = validateFarField(rules);
  if (v.length) throw new Error(`farfield_se.json: ${v.join('; ')}`);
  const cameras: { id: string; position: { X: number; Y: number } }[] = [];
  for (const f of readdirSync(resolve(repo, 'world/cameras')).filter((f) => /^R\d+\.json$/.test(f)).sort()) cameras.push({ id: f.replace('.json', ''), position: j(`world/cameras/${f}`).position });
  for (const w of j('world/cameras/tour.json').waypoints) cameras.push({ id: w.id, position: w.position });
  return expandFarField(rules, farFieldInputsFrom({
    plant: loadPlant(j('world/layout/plant.json')),
    dressing: j('world/layout/dressing_se.json'),
    background: j('world/layout/background_se.json'),
    clutter: nodeClutter(repo).items,
    manifest: j('assets/manifest.json').assets,
    cameras,
    bodies: j('assets/char/char.worker.variants.json').bodies,
  }));
}

/** `stations`: the simulated stations' standing places (plant ft) per state; lineLayout.ts needs vite's import.meta.glob,
 * so the CLI leaves them out and world/test/farfield.test.ts passes them in (as world/test/sheetClearance.test.ts builds them). */
export function allThings(opts: { farfield?: boolean; stations?: { id: string; state: 'A' | 'B'; X: number; Y: number }[] } = {}): Thing[] {
  const plant = loadPlant(json('world/layout/plant.json'));
  const out: Thing[] = [];
  const push = (layer: string, id: string, asset: string, state: string, X: number, Y: number, Z: number) =>
    out.push({ layer, id, asset, cat: catOf(asset), state: state === 'A' || state === 'B' ? state : 'AB', X, Y, Z });
  for (const [a, list] of Object.entries(expandEnvInstances(plant).assets)) list.forEach((i, k) => push('env', `${a}#${k}`, a, 'AB', i.X, i.Y, i.Z ?? 0));
  const dress = json('world/layout/dressing_se.json') as DressingRules;
  for (const [st, m] of Object.entries(expandDressing(plant, dress).byState)) for (const [a, list] of Object.entries(m)) (list as { X: number; Y: number; Z: number }[]).forEach((i, k) => push('dressing', `${a}#${st}${k}`, a, st, i.X, i.Y, i.Z ?? 0));
  const bg = json('world/layout/background_se.json');
  for (const p of bg.placements) push('background', p.id, p.asset, p.state, p.at.X, p.at.Y, p.at.Z ?? 0);
  for (const m of bg.men) push('background', m.id, 'man', m.state, m.at.X, m.at.Y, 0);
  for (const c of nodeClutter().items) push('clutter', c.id, c.asset, c.state, c.X, c.Y, c.Z);
  if (opts.farfield !== false) {
    const ff = nodeFarField();
    for (const p of ff.props) push('farfield', p.id, p.asset, p.state, p.X, p.Y, p.Z);
    for (const m of ff.men) push('farfield', m.id, 'man', m.state, m.X, m.Y, 0);
  }
  for (const s of opts.stations ?? []) push('sim', s.id, 'man', s.state, s.X, s.Y, 0);
  return out;
}

export interface CamInventory {
  camera: string;
  state: string;
  total: number;
  byCat: Record<string, number>;
  byBand: Record<string, Record<string, number>>;
  byDept: Record<string, Record<string, number>>;
  byLayer: Record<string, number>;
}

export function inventory(things: Thing[]): CamInventory[] {
  const plant = json('world/layout/plant.json');
  const se = (plant.structure['bldg.shop'].blocks as { id: string; X: number[]; Y: number[] }[]).find((b) => b.id === 'se')!;
  const depts = (plant.departments as Dept[]).filter((d) => d.footprint.X[0] >= 480 && d.footprint.Y[1] <= 600);
  const deptOf = (X: number, Y: number) => depts.find((d) => X >= d.footprint.X[0] && X <= d.footprint.X[1] && Y >= d.footprint.Y[0] && Y <= d.footprint.Y[1])?.id.replace('bldg.shop.', '') ?? 'unassigned';
  const out: CamInventory[] = [];
  for (const id of MATCHED) {
    const cam = json(`world/cameras/${id}.json`);
    const inv: CamInventory = { camera: id, state: cam.state, total: 0, byCat: {}, byBand: {}, byDept: {}, byLayer: {} };
    for (const t of things) {
      if (!(t.state === 'AB' || t.state === cam.state)) continue;
      if (t.X < se.X[0] || t.X > se.X[1] || t.Y < se.Y[0] || t.Y > se.Y[1]) continue;
      const d = inView(cam, t.X, t.Y, refZ(t.cat, t.Z));
      if (d === null || d * FT < FAR_M) continue;
      const band = BANDS.find(([a, b]) => d * FT >= a && d * FT < b)!;
      const bk = band[1] > 1e8 ? `>${band[0]} m` : `${band[0]}-${band[1]} m`;
      inv.total++;
      inv.byCat[t.cat] = (inv.byCat[t.cat] ?? 0) + 1;
      (inv.byBand[bk] ??= {})[t.cat] = ((inv.byBand[bk] ?? {})[t.cat] ?? 0) + 1;
      const dp = deptOf(t.X, t.Y);
      (inv.byDept[dp] ??= {})[t.cat] = ((inv.byDept[dp] ?? {})[t.cat] ?? 0) + 1;
      inv.byLayer[t.layer] = (inv.byLayer[t.layer] ?? 0) + 1;
    }
    out.push(inv);
  }
  return out;
}

/**
 * Draw-call and triangle cost of the far-field layer per matched camera: its props in the frustum (any distance) drawn
 * by the background rule (world.ts updateCulling: level 1 under lod2M 45 m, level 2 beyond; one draw per primitive of
 * each level present per instanced set; no key-shadow pass, the layer casts none), and its men at the crowd's far LOD
 * (char.worker.<body>.far; the crowd's sets per body already exist, so men add triangles, not draw calls).
 */
export function farFieldCost(ff: FarFieldResult = nodeFarField()): { camera: string; props: number; men: number; drawCalls: number; propTris: number; menTris: number; nearestPropM: number | null }[] {
  const manifest = json('assets/manifest.json').assets as { id: string; file: string; triangles?: number[] }[];
  const tri = new Map(manifest.map((e) => [e.id, e.triangles ?? [0, 0, 0]]));
  const prims = new Map<string, number[]>();
  for (const a of new Set(ff.props.map((p) => p.asset))) prims.set(a, primitivesPerLevel(manifest.find((e) => e.id === a)!.file));
  const out = [];
  for (const id of MATCHED) {
    const cam = json(`world/cameras/${id}.json`);
    const levels = new Map<string, Set<number>>();
    let props = 0, propTris = 0, men = 0, menTris = 0;
    let nearest: number | null = null;
    for (const p of ff.props) {
      if (!(p.state === 'AB' || p.state === cam.state)) continue;
      const d = inView(cam, p.X, p.Y, p.Z + 2);
      if (d === null) continue;
      const m = d * FT;
      nearest = nearest === null ? m : Math.min(nearest, m);
      const lvl = m < 45 ? 1 : 2;
      (levels.get(p.asset) ?? levels.set(p.asset, new Set()).get(p.asset)!).add(lvl);
      props++;
      propTris += (tri.get(p.asset) ?? [0, 0, 0])[lvl];
    }
    for (const m of ff.men) {
      if (!(m.state === 'AB' || m.state === cam.state)) continue;
      if (inView(cam, m.X, m.Y, 5) === null) continue;
      men++;
      menTris += (tri.get(`char.worker.${m.body}.far`) ?? [1500])[0];
    }
    let drawCalls = 0;
    for (const [a, ls] of levels) for (const l of ls) drawCalls += (prims.get(a) ?? [1, 1, 1])[l];
    out.push({ camera: id, props, men, drawCalls, propTris, menTris, nearestPropM: nearest === null ? null : Math.round(nearest * 10) / 10 });
  }
  return out;
}

function main(): void {
  const asJson = process.argv.includes('--json');
  const inv = inventory(allThings({ farfield: !process.argv.includes('--no-farfield') }));
  if (asJson) {
    console.log(JSON.stringify(inv, null, 1));
    return;
  }
  const row = (m: Record<string, number>) => CATS.map((c) => String(m[c] ?? 0).padStart(5)).join('');
  console.log(`far field (> ${FAR_M} m, in frustum, inside the SE block; no occlusion)`);
  console.log(`camera st ${CATS.map((c) => c.slice(0, 5).padStart(5)).join('')}  total`);
  for (const c of inv) console.log(`${c.camera.padEnd(6)} ${c.state}  ${row(c.byCat)}  ${c.total}`);
  for (const c of inv) {
    console.log(`\n${c.camera} (${c.state}) by band: ${Object.entries(c.byBand).map(([b, m]) => `${b} [${row(m).trim().split(/\s+/).join(' ')}]`).join('; ')}`);
    for (const [d, m] of Object.entries(c.byDept).sort()) console.log(`  ${d.padEnd(28)} ${row(m)}`);
    console.log(`  layers: ${JSON.stringify(c.byLayer)}`);
  }
  console.log(`\ncolumns: ${CATS.join(', ')}`);
  if (!process.argv.includes('--no-farfield')) {
    console.log('\nfar-field layer cost per matched camera (frustum, any distance; no occlusion):');
    for (const c of farFieldCost()) console.log(`  ${c.camera}: ${c.props} props, ${c.drawCalls} draw calls, ${c.propTris} prop triangles; ${c.men} men, ${c.menTris} man triangles (far LOD); nearest prop ${c.nearestPropM ?? '-'} m`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
