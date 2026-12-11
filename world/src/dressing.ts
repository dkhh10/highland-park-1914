/**
 * Environment dressing of the south-east shop block: overhead density (pipe runs, dense small
 * pulleys with belts, countershafts) and clutter near the magneto line, expanded from the rules
 * and placements in world/layout/dressing_se.json on top of expandEnvInstances(plant).
 *
 * Platform-free (no DOM, no three.js), so the Blender build (via expand_instances.ts), the glTF
 * packer and the runtime can all call it: one truth for the placement. Instance conventions are
 * those of world/src/instances.ts (plant feet, rotZ degrees counter-clockwise from above, scale
 * along the asset's local axes). Output instances are grouped by state ("AB", "A", "B").
 * The runtime (envBuild.ts buildDressing) draws the AB set always and toggles the A and B sets
 * with the state switch; world/tools/dressing.ts re-exports this module for the build tools.
 */
import { lengthToFeet } from './frame';
import { expandEnvInstances, hash01, type Instance, SHAFT_ASSETS, ENV_ASSETS } from './instances';
import type { PlantLayout } from './layout';

type Len = number | { ft?: number; in?: number };

export interface DressingPlacement {
  id: string;
  asset: string;
  at: { X: number; Y: number; Z: number };
  rotZ: number;
  state: 'A' | 'B' | 'AB';
  photoRef: string[];
  source: string;
  reason?: string;
  locator?: string;
}

export interface DressingRules {
  schema: 'dressing/0.1';
  dimensions: Record<string, Record<string, unknown>>;
  rules: {
    pipeRuns: { asset: string };
    densePulleys: { asset: string; beltAsset: string; rowsNorthOf: Len; slots: number[]; perSegment: [number, number]; clearance: Len };
    countershafts: { asset: string; departments: string[]; alongSegment: Len };
  };
  placements: DressingPlacement[];
}

export interface DressingSet {
  schema: 'dressing-instances/0.1';
  generatedFrom: string;
  /** assets by state tag; AB = shown in both states */
  byState: Record<'AB' | 'A' | 'B', Record<string, Instance[]>>;
}

/** Asset ids of the dressing (class per world_scene.md §5). Existing machinery props reused by placements are not listed. */
export const DRESSING_ASSETS = {
  pipeRun: 'env.shop.pipe_run.20ft',
  dropCord: 'env.shop.drop_cord',
  pulley14: 'mach.shafting.pulley.d14',
  belt14: 'mach.shafting.belt_drop.d14',
  countershaft: 'mach.shafting.countershaft',
  pipeBench: 'prop.line.pipe_bench_20ft',
  coats: 'prop.clothing.coats_on_hook',
  barrel: 'prop.barrel.parts',
  crate: 'prop.crate.parts',
} as const;

const r6 = (v: number) => Math.round(v * 1e6) / 1e6;
const inside = (x: number, y: number, fp: { X: number[]; Y: number[] }) => x >= fp.X[0] && x <= fp.X[1] && y >= fp.Y[0] && y <= fp.Y[1];

export function validateDressing(raw: unknown): string[] {
  const e: string[] = [];
  const d = raw as DressingRules;
  if (!d || d.schema !== 'dressing/0.1') return ['schema must be dressing/0.1'];
  for (const [k, g] of Object.entries(d.dimensions ?? {})) {
    const src = g.src as { source?: string; reason?: string; locator?: string } | undefined;
    if (!src || !src.source) e.push(`dimensions.${k}: no src`);
    else if (src.source === 'estimate' && !src.reason) e.push(`dimensions.${k}: estimate without reason`);
    else if (src.source !== 'estimate' && !src.locator) e.push(`dimensions.${k}: source without locator`);
  }
  const ids = new Set<string>();
  for (const p of d.placements ?? []) {
    if (ids.has(p.id)) e.push(`duplicate placement id ${p.id}`);
    ids.add(p.id);
    if (!p.source) e.push(`${p.id}: no source`);
    if (p.source === 'estimate' && !p.reason) e.push(`${p.id}: estimate without reason`);
    if (!Array.isArray(p.photoRef) || p.photoRef.length === 0) e.push(`${p.id}: no photograph cited`);
    if (!['A', 'B', 'AB'].includes(p.state)) e.push(`${p.id}: bad state ${p.state}`);
  }
  return e;
}

export function expandDressing(plant: PlantLayout, dress: DressingRules): DressingSet {
  const env = expandEnvInstances(plant);
  const se = (plant.structure['bldg.shop'].blocks as { id: string; X: number[]; Y: number[] }[]).find((b) => b.id === 'se')!;
  const out: DressingSet['byState'] = { AB: {}, A: {}, B: {} };
  const push = (state: 'AB' | 'A' | 'B', id: string, i: Instance) => (out[state][id] ??= []).push(i);
  const inst = (X: number, Y: number, rotZ = 0, sx = 1, Z = 0): Instance => ({ X: r6(X), Y: r6(Y), Z: r6(Z), rotZ, sx: r6(sx), sy: 1, sz: 1 });

  // 1. Pipe runs on every girder segment of the south-east block (girders along plant X there).
  for (const g of env.assets[ENV_ASSETS.girder] ?? []) {
    if (g.rotZ !== 0 || !inside(g.X + 1, g.Y, se)) continue;
    push('AB', dress.rules.pipeRuns.asset, inst(g.X, g.Y, 0, g.sx));
  }

  // 2. Dense small pulleys with belt drops on the shaft rows north of the magneto line.
  const dp = dress.rules.densePulleys;
  const north = lengthToFeet(dp.rowsNorthOf);
  const clear = lengthToFeet(dp.clearance);
  const big = [...(env.assets[SHAFT_ASSETS.pulley24] ?? []), ...(env.assets[SHAFT_ASSETS.pulley36] ?? [])];
  const tarps = [...(env.assets[ENV_ASSETS.tarp] ?? []), ...(env.assets[ENV_ASSETS.tarpDeep] ?? [])];
  const shafts = (env.assets[SHAFT_ASSETS.shaft] ?? []).filter((s) => s.Y > north);
  shafts.forEach((s, k) => {
    const L = 20 * s.sx;
    // no belts through the tarpaulins hung on the same girder row
    if (tarps.some((t) => Math.abs(t.Y - s.Y) < 1e-6 && t.X < s.X + L - 1e-6 && t.X + 20 * t.sx > s.X + 1e-6)) return;
    const taken = big.filter((p) => Math.abs(p.Y - s.Y) < 1e-6 && p.X >= s.X - 2 && p.X <= s.X + L + 2).map((p) => p.X);
    taken.push(s.X + 5 * s.sx, s.X + 15 * s.sx, s.X); // drop hangers and the coupling
    const [lo, hi] = dp.perSegment;
    const n = lo + Math.floor(hash01(k, 7, 1) * (hi - lo + 1));
    const start = Math.floor(hash01(k, 7, 2) * dp.slots.length);
    let placed = 0;
    for (let q = 0; q < dp.slots.length && placed < n; q++) {
      const x = s.X + dp.slots[(start + q * 3) % dp.slots.length] * s.sx;
      if (taken.some((t) => Math.abs(t - x) < clear)) continue;
      taken.push(x);
      push('AB', dp.asset, inst(x, s.Y));
      push('AB', dp.beltAsset, inst(x, s.Y, hash01(k, q, 9) < 0.5 ? 0 : 180));
      placed++;
    }
  });

  // 3. Countershafts in the machining departments, mid-bay, 10 ft north of each shaft row.
  const cs = dress.rules.countershafts;
  const along = lengthToFeet(cs.alongSegment);
  const dist = lengthToFeet((dress.dimensions.countershaft as { lineShaftDistance: Len }).lineShaftDistance);
  const depts = plant.departments.filter((d) => cs.departments.includes(d.id));
  const rowsY = [...new Set((env.assets[SHAFT_ASSETS.shaft] ?? []).map((s) => s.Y))];
  for (const s of env.assets[SHAFT_ASSETS.shaft] ?? []) {
    const x = s.X + along * s.sx;
    const y = s.Y + dist;
    if (!depts.some((d) => inside(x, y, d.footprint))) continue;
    if (rowsY.some((r) => Math.abs(r - y) < 2)) continue; // a girder row at mid-bay: no room
    push('AB', cs.asset, inst(x, y, 0));
  }

  // 4. Explicit placements (clutter near the magneto line, drop cords).
  for (const p of dress.placements) push(p.state, p.asset, inst(p.at.X, p.at.Y, p.rotZ, 1, p.at.Z));

  return { schema: 'dressing-instances/0.1', generatedFrom: 'world/layout/dressing_se.json + world/layout/plant.json', byState: out };
}

/** All dressing instances of one asset for a state ('A' or 'B': its own plus the AB set). */
export function dressingFor(set: DressingSet, state: 'A' | 'B'): Record<string, Instance[]> {
  const r: Record<string, Instance[]> = {};
  for (const tag of ['AB', state] as const) for (const [id, l] of Object.entries(set.byState[tag])) (r[id] ??= []).push(...l);
  return r;
}
