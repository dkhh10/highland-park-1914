/**
 * Machinery pass mach-clutter: the clutter layer (world/layout/clutter_se.json, world/src/clutter.ts) expanded in node
 * exactly as the runtime expands it, with a report: props per zone, kind and state, triangles per LOD level, and per
 * matched camera the props in its frustum (within 60 ft) with their triangles at the level the runtime draws
 * (the background layer's rule, world.ts updateCulling: level 1 or above; level 2 beyond lod2M).
 *
 *   npx tsx world/tools/clutter_report.ts [--json]
 */
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { clutterInputsFrom, expandClutter, validateClutter, type ClutterItem, type ClutterRules, type LayoutSources } from '../src/clutter';
import { expandEnvInstances } from '../src/instances';
import { loadPlant } from '../src/layout';
import { BG_ROW_JITTER_M } from '../src/bgJitter';

const REPO = resolve(import.meta.dirname, '..', '..');
const json = (p: string) => JSON.parse(readFileSync(resolve(REPO, p), 'utf8'));

/** Env assets the layer reads: the columns (anchors and obstacles) and the hung sheets (obstacles). */
export const CLUTTER_ENV_ASSETS = ['env.shop.column', 'env.shop.tarpaulin', 'env.shop.tarpaulin_band'];

export function nodeLayoutSources(repo = REPO): LayoutSources {
  const j = (p: string) => JSON.parse(readFileSync(resolve(repo, p), 'utf8'));
  const plant = loadPlant(j('world/layout/plant.json'));
  const env = expandEnvInstances(plant).assets;
  const cameras: LayoutSources['cameras'] = [];
  for (const f of readdirSync(resolve(repo, 'world/cameras')).filter((f) => /^R\d+\.json$/.test(f)).sort()) {
    const c = j(`world/cameras/${f}`);
    cameras.push({ id: f.replace('.json', ''), state: c.state, position: c.position });
  }
  for (const w of j('world/cameras/tour.json').waypoints) cameras.push({ id: w.id, state: w.state, position: w.position });
  return {
    background: j('world/layout/background_se.json'),
    dressing: j('world/layout/dressing_se.json'),
    env: Object.fromEntries(CLUTTER_ENV_ASSETS.map((a) => [a, env[a] ?? []])),
    cameras,
    manifest: j('assets/manifest.json').assets,
    manJitterFt: BG_ROW_JITTER_M / 0.3048,
  };
}

export function nodeClutter(repo = REPO): { rules: ClutterRules; items: ClutterItem[]; src: LayoutSources } {
  const rules = JSON.parse(readFileSync(resolve(repo, 'world/layout/clutter_se.json'), 'utf8')) as ClutterRules;
  const v = validateClutter(rules);
  if (v.length) throw new Error(`clutter_se.json: ${v.join('; ')}`);
  const src = nodeLayoutSources(repo);
  return { rules, items: expandClutter(rules, clutterInputsFrom(src)), src };
}

/** Is a plant point in a matched camera's frustum (pinhole, centred), and how far (ft)? */
export function inView(cam: { position: { X: number; Y: number; Z: number }; target: { X: number; Y: number; Z: number }; hfov_deg: number; sensorAspect: number }, X: number, Y: number, Z: number, pad = 0): number | null {
  const P = cam.position, T = cam.target;
  const f = [T.X - P.X, T.Y - P.Y, T.Z - P.Z];
  const fl = Math.hypot(f[0], f[1], f[2]);
  const F = f.map((x) => x / fl);
  let R = [F[1], -F[0], 0];
  const rl = Math.hypot(R[0], R[1]);
  R = R.map((x) => x / rl);
  const U = [R[1] * F[2] - R[2] * F[1], R[2] * F[0] - R[0] * F[2], R[0] * F[1] - R[1] * F[0]];
  const th = Math.tan((cam.hfov_deg * Math.PI) / 360), tv = th / cam.sensorAspect;
  const d = [X - P.X, Y - P.Y, Z - P.Z];
  const zc = d[0] * F[0] + d[1] * F[1] + d[2] * F[2];
  if (zc < 0.3) return null;
  const xc = d[0] * R[0] + d[1] * R[1] + d[2] * R[2], yc = d[0] * U[0] + d[1] * U[1] + d[2] * U[2];
  if (Math.abs(xc / zc) > th * (1 + pad) || Math.abs(yc / zc) > tv * (1 + pad)) return null;
  return Math.hypot(...d);
}

/** Primitives (draw calls per instanced set) of each LOD level of an asset file. */
export function primitivesPerLevel(file: string, repo = REPO): number[] {
  const b = readFileSync(resolve(repo, file));
  const n = b.readUInt32LE(12);
  const j = JSON.parse(b.subarray(20, 20 + n).toString('utf8'));
  const out = [0, 0, 0];
  for (const node of j.nodes) {
    const m = /_lod(\d)$/.exec(node.name ?? '');
    if (m && node.mesh !== undefined) out[Number(m[1])] += j.meshes[node.mesh].primitives.length;
  }
  return out;
}

function main(): void {
  const asJson = process.argv.includes('--json');
  const { items, src } = nodeClutter();
  const tri = new Map<string, number[]>(src.manifest.map((e: { id: string; triangles?: number[] }) => [e.id, e.triangles ?? [0, 0, 0]]));
  const by = (f: (i: ClutterItem) => string) => {
    const m: Record<string, number> = {};
    for (const i of items) m[f(i)] = (m[f(i)] ?? 0) + 1;
    return m;
  };
  const assets = [...new Set(items.map((i) => i.asset))].sort();
  const level = (i: ClutterItem) => [0, 1, 2].map((l) => (tri.get(i.asset) ?? [0, 0, 0])[l]);
  const triTotal = [0, 1, 2].map((l) => items.reduce((s, i) => s + level(i)[l], 0));
  // per camera: props in frustum (centre within 4 % of the frame edge), state-matched, within 60 ft;
  // the runtime's level: background rule (minLevel 1), high tier lod2M 45 m = 147.6 ft
  const prims = new Map<string, number[]>();
  for (const id of new Set(items.map((i) => i.asset))) prims.set(id, primitivesPerLevel((src.manifest.find((e) => e.id === id) as unknown as { file: string }).file));
  const cams: Record<string, { props: number; tris: number; sets: number; shadowProps: number; drawCalls: number; shadowDrawCalls: number }> = {};
  for (const f of readdirSync(resolve(REPO, 'world/cameras')).filter((f) => /^R\d+\.json$/.test(f)).sort()) {
    const c = json(`world/cameras/${f}`);
    const id = f.replace('.json', '');
    let props = 0, tris = 0, shadowProps = 0;
    const sets = new Set<string>();
    for (const i of items) {
      if (!(i.state === 'AB' || i.state === c.state)) continue;
      const d = inView(c, i.X, i.Y, i.Z + 0.3, 0.04);
      if (d === null || d > 60) continue;
      props++;
      if (i.shadow) shadowProps++;
      sets.add(`${i.state}:${i.asset}`);
      tris += (tri.get(i.asset) ?? [0, 0, 0])[d < 147.6 ? 1 : 2];
    }
    // draw calls: one per primitive of level 1 per set in view (the background rule draws these sets from lod1);
    // the key shadow pass draws the casting sets once more
    let drawCalls = 0, shadowDrawCalls = 0;
    for (const k of sets) {
      const asset = k.slice(k.indexOf(':') + 1);
      const pc = (prims.get(asset) ?? [1, 1, 1])[1];
      drawCalls += pc;
      if (items.some((i) => i.asset === asset && i.shadow)) shadowDrawCalls += pc;
    }
    cams[id] = { props, tris, sets: sets.size, shadowProps, drawCalls, shadowDrawCalls };
  }
  const setsByState = { A: new Set<string>(), B: new Set<string>() };
  for (const i of items) for (const s of ['A', 'B'] as const) if (i.state === 'AB' || i.state === s) setsByState[s].add(`${i.state}:${i.asset}`);
  const report = { items: items.length, byZone: by((i) => i.zone), byKind: by((i) => i.kind), byState: by((i) => i.state), assets, trianglesAllProps: { lod0: triTotal[0], lod1: triTotal[1], lod2: triTotal[2] }, setsInState: { A: setsByState.A.size, B: setsByState.B.size }, cameras: cams, maxTopFt: Math.max(...items.map((i) => i.Z)) };
  if (asJson) console.log(JSON.stringify(report, null, 1));
  else {
    console.log(`clutter: ${items.length} props, ${assets.length} assets; instanced sets per state A ${report.setsInState.A}, B ${report.setsInState.B}`);
    console.log(`by zone: ${JSON.stringify(report.byZone)}`);
    console.log(`by kind: ${JSON.stringify(report.byKind)}`);
    console.log(`triangles of all props: lod0 ${triTotal[0]}, lod1 ${triTotal[1]}, lod2 ${triTotal[2]}`);
    for (const [id, c] of Object.entries(cams)) console.log(`  ${id}: ${c.props} props in view (${c.shadowProps} casting), ${c.sets} sets, ${c.drawCalls} draw calls (+${c.shadowDrawCalls} in the key shadow pass), ${c.tris} triangles at the drawn level`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
