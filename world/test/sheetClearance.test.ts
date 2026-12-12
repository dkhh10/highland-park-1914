// Environment pass 9b (QA round 09 N7, D047 item 4, D049 item 5): no hung canvas sheet may hang
// over a bench or over a man's standing position.
//
// Sheets are every hung-canvas asset of the shop (env.shop.tarpaulin*, env.shop.hanging_dark,
// env.shop.screen_canvas.*, env.shop.panel_pale.*) as placed per state: tarpaulins by
// world/src/instances.ts (plant.json tarpaulins.extents), the rest by the dressing placements
// (world/layout/dressing_se.json). Each sheet's plan footprint is its glTF bounding box
// (assets/manifest.json, which includes folds, batten and straps) moved by the instance; its lower
// edge is the box bottom.
//
// A sheet whose lower edge is below HEAD_CLEAR_FT may not overlap in plan:
//   - a bench footprint (background benches and line-layout benches; manifest footprint_ft, else
//     bounding box), because the men at that bench would stand under it;
//   - a standing man's disc of radius MAN_R_FT around his root: every background man of the state
//     (world/layout/background_se.json) and every simulated station of the state's scenarios
//     (magneto_A, magneto_B: the two states' scenarios; the dev
//     scenario magneto_B_early is not checked), placed as the runtime places them
//     (world/src/lineLayout.ts buildGeometry on the sim's layout()), swept over the station's work
//     zone where it has one.
// A sheet hung above HEAD_CLEAR_FT may pass over men (dress.screen01 across the line bay, 6.4 ft).
//
// MAN_R_FT 1.0: half shoulder width about 0.75 ft plus about 0.25 ft of working sway and the
// crouched stance of the bench clips (estimate). HEAD_CLEAR_FT 6.25: the tallest body with a cap
// is about 6 ft, plus a hand's width (estimate).
//
// KNOWN holds conflicts that are measured and reported but lie in a layer the environment builder
// does not own (the background bench row of world/tools/make_background.ts). The test fails on any
// conflict not listed AND on any listed conflict that no longer occurs, so the list can only shrink
// as the owner fixes it; it is not a tolerance. Clearance values are in ft (negative = overlap).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { loadPlant } from '../src/layout';
import { expandEnvInstances, type Instance } from '../src/instances';
import { dressingFor, expandDressing, type DressingRules } from '../src/dressing';
import { buildGeometry, pointAlong } from '../src/lineLayout';
import { worldToPlant } from '../src/frame';
import { createSim } from '../../sim/src/index';
import { loadScenarioFiles } from '../../sim/node/files';
import { ParamIndex } from '../../ui/src/data/params';

const repo = (p: string) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const json = (p: string) => JSON.parse(readFileSync(repo(p), 'utf8'));

const FT = 0.3048;
const MAN_R_FT = 1.0;
const HEAD_CLEAR_FT = 6.25;
const SHEET = /^env\.shop\.(tarpaulin|hanging_dark|screen_canvas|panel_pale|sheet)/;
const BENCH = /bench/;

type State = 'A' | 'B';
interface ManifestAsset { id: string; bbox_m: { min: number[]; max: number[] }; footprint_ft?: number[] }
const manifest = new Map<string, ManifestAsset>((json('assets/manifest.json').assets as ManifestAsset[]).map((a) => [a.id, a]));

/** Local plan box (ft) and Z range (ft) of an asset: glTF x -> plant x, glTF -z -> plant y, glTF y -> plant z. */
function localBox(id: string): { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number } {
  const a = manifest.get(id);
  if (!a) throw new Error(`asset ${id} not in assets/manifest.json`);
  const [mnx, mny, mnz] = a.bbox_m.min, [mxx, mxy, mxz] = a.bbox_m.max;
  const fp = a.footprint_ft;
  return fp
    ? { x0: fp[0], x1: fp[1], y0: fp[2], y1: fp[3], z0: mny / FT, z1: mxy / FT }
    : { x0: mnx / FT, x1: mxx / FT, y0: -mxz / FT, y1: -mnz / FT, z0: mny / FT, z1: mxy / FT };
}

type P = [number, number];
/** Plan polygon (4 corners, ft) of an asset instance: local box scaled by sx/sy, rotated by rotZ (deg CCW), moved to X,Y. */
function planPoly(id: string, i: Pick<Instance, 'X' | 'Y' | 'rotZ'> & { sx?: number; sy?: number }): { poly: P[]; z0: number; z1: number } {
  const b = localBox(id);
  const sx = i.sx ?? 1, sy = i.sy ?? 1;
  const c = Math.cos((i.rotZ * Math.PI) / 180), s = Math.sin((i.rotZ * Math.PI) / 180);
  const poly = ([[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]] as P[]).map(([x, y]) => [i.X + c * x * sx - s * y * sy, i.Y + s * x * sx + c * y * sy] as P);
  return { poly, z0: b.z0, z1: b.z1 };
}

const dot = (a: P, b: P) => a[0] * b[0] + a[1] * b[1];
/** Signed separation of two convex polygons along their edge normals (max over axes; < 0 = overlap). */
function polySeparation(a: P[], b: P[]): number {
  let best = -Infinity;
  for (const poly of [a, b]) {
    for (let k = 0; k < poly.length; k++) {
      const p = poly[k], q = poly[(k + 1) % poly.length];
      const n: P = [q[1] - p[1], p[0] - q[0]];
      const l = Math.hypot(n[0], n[1]);
      if (l < 1e-9) continue;
      const u: P = [n[0] / l, n[1] / l];
      const pa = a.map((v) => dot(v, u)), pb = b.map((v) => dot(v, u));
      best = Math.max(best, Math.min(...pb) - Math.max(...pa), Math.min(...pa) - Math.max(...pb));
    }
  }
  return best;
}
/** Distance from a point to a convex polygon (0 inside). */
function pointPolyDistance(p: P, poly: P[]): number {
  let inside = true, d = Infinity;
  for (let k = 0; k < poly.length; k++) {
    const a = poly[k], b = poly[(k + 1) % poly.length];
    const ab: P = [b[0] - a[0], b[1] - a[1]], ap: P = [p[0] - a[0], p[1] - a[1]];
    if (ab[0] * ap[1] - ab[1] * ap[0] < 0) inside = false;
    const t = Math.max(0, Math.min(1, dot(ap, ab) / dot(ab, ab)));
    d = Math.min(d, Math.hypot(ap[0] - t * ab[0], ap[1] - t * ab[1]));
  }
  // corners are counter-clockwise for rotZ in [0, 360) with x0 < x1, y0 < y1
  return inside ? 0 : d;
}
const plant = loadPlant(json('world/layout/plant.json'));
const env = expandEnvInstances(plant);
const dress = expandDressing(plant, json('world/layout/dressing_se.json') as DressingRules);
const bg = json('world/layout/background_se.json') as {
  placements: { id: string; asset: string; at: { X: number; Y: number }; rotZ: number; state: 'A' | 'B' | 'AB' }[];
  men: { id: string; at: { X: number; Y: number }; state: 'A' | 'B' | 'AB' }[];
};
const inState = (tag: string, s: State) => tag === 'AB' || tag === s;
const layouts = ['magneto_A', 'magneto_B', 'magneto_B_early'].map((f) => json(`world/layout/${f}.json`)) as {
  scenario: string; state: State;
  props?: { id: string; asset: string; at: { X: number; Y: number }; rotZ?: number }[];
}[];

/** Standing positions of the simulated stations, per scenario: the root at the station stand-off,
 * swept over the station's work zone when it has one (a man may follow the work along it). */
function stationSegments(scenario: string): { id: string; a: P; b: P }[] {
  const f = loadScenarioFiles(scenario);
  if (!f.scenario) throw new Error(f.fileErrors.join('; '));
  const sim = createSim(f.scenario, f.tables, { seed: 1 });
  const layout = sim.layout();
  const geom = buildGeometry(layout, new ParamIndex(Object.fromEntries(f.tables.map((t, k) => [String(k), t]))), layout);
  return Object.values(geom.stations).map((st) => {
    const t = geom.transports[st.transport];
    const at = (u: number): P => { const w = pointAlong(t, u, st.sideSign * st.standOffM, 0); const q = worldToPlant({ x: w[0], y: w[1], z: w[2] }); return [q.X, q.Y]; };
    return { id: `${scenario}:${st.id}`, a: at(st.zone ? st.zone.startM : st.along), b: at(st.zone ? st.zone.endM : st.along) };
  });
}
const STATIONS: Record<State, { id: string; a: P; b: P }[]> = {
  A: stationSegments('magneto_A'),
  B: stationSegments('magneto_B'),
};

interface Sheet { id: string; asset: string; poly: P[]; z0: number }
function sheets(s: State): Sheet[] {
  const out: Sheet[] = [];
  for (const [asset, list] of Object.entries(env.assets)) {
    if (!SHEET.test(asset)) continue;
    list.forEach((i, k) => { if (!i.state || i.state === s) out.push({ id: `${asset}#${k}@X${i.X}`, asset, ...planPoly(asset, i) }); });
  }
  const placements = (json('world/layout/dressing_se.json').placements as { id: string; asset: string; at: { X: number; Y: number }; state: string }[]);
  for (const [asset, list] of Object.entries(dressingFor(dress, s))) {
    if (!SHEET.test(asset)) continue;
    for (const i of list) {
      const p = placements.find((q) => q.asset === asset && Math.abs(q.at.X - i.X) < 1e-6 && Math.abs(q.at.Y - i.Y) < 1e-6 && inState(q.state, s));
      out.push({ id: p?.id ?? `${asset}@X${i.X}`, asset, ...planPoly(asset, i) });
    }
  }
  return out;
}

/** Nearest bench and nearest man (ft, after the man's disc) of every low sheet: diagnostics only. */
function nearest(s: State): string[] {
  return sheets(s).filter((q) => q.z0 < HEAD_CLEAR_FT).map((q) => {
    let bm = { id: '', d: Infinity }, mm = { id: '', d: Infinity };
    for (const p of bg.placements) if (BENCH.test(p.asset) && inState(p.state, s)) { const d = polySeparation(q.poly, planPoly(p.asset, { X: p.at.X, Y: p.at.Y, rotZ: p.rotZ }).poly); if (d < bm.d) bm = { id: p.id, d }; }
    for (const m of bg.men) if (inState(m.state, s)) { const d = pointPolyDistance([m.at.X, m.at.Y], q.poly) - MAN_R_FT; if (d < mm.d) mm = { id: m.id, d }; }
    for (const st of STATIONS[s]) for (const e of [st.a, st.b]) { const d = pointPolyDistance(e, q.poly) - MAN_R_FT; if (d < mm.d) mm = { id: st.id, d }; }
    return `${q.id} (low edge ${q.z0.toFixed(2)} ft): bench ${bm.id} ${bm.d.toFixed(2)} ft, man ${mm.id} ${mm.d.toFixed(2)} ft`;
  });
}

interface Hit { sheet: string; other: string; clearanceFt: number }
function conflicts(s: State): Hit[] {
  const low = sheets(s).filter((q) => q.z0 < HEAD_CLEAR_FT);
  const hits: Hit[] = [];
  const benches: { id: string; poly: P[] }[] = [];
  for (const p of bg.placements) if (BENCH.test(p.asset) && inState(p.state, s)) benches.push({ id: p.id, poly: planPoly(p.asset, { X: p.at.X, Y: p.at.Y, rotZ: p.rotZ }).poly });
  for (const L of layouts.filter((l) => l.state === s)) for (const p of L.props ?? []) if (BENCH.test(p.asset)) benches.push({ id: p.id, poly: planPoly(p.asset, { X: p.at.X, Y: p.at.Y, rotZ: p.rotZ ?? 0 }).poly });
  for (const q of low) {
    for (const b of benches) {
      const d = polySeparation(q.poly, b.poly);
      if (d < 0) hits.push({ sheet: q.id, other: b.id, clearanceFt: +d.toFixed(2) });
    }
    for (const m of bg.men) {
      if (!inState(m.state, s)) continue;
      const d = pointPolyDistance([m.at.X, m.at.Y], q.poly) - MAN_R_FT;
      if (d < 0) hits.push({ sheet: q.id, other: m.id, clearanceFt: +d.toFixed(2) });
    }
    for (const st of STATIONS[s]) {
      let d = Infinity;
      const n = Math.max(1, Math.ceil(Math.hypot(st.b[0] - st.a[0], st.b[1] - st.a[1]) / 0.1));
      for (let k = 0; k <= n; k++) d = Math.min(d, pointPolyDistance([st.a[0] + ((st.b[0] - st.a[0]) * k) / n, st.a[1] + ((st.b[1] - st.a[1]) * k) / n], q.poly));
      d -= MAN_R_FT;
      if (d < 0) hits.push({ sheet: q.id, other: st.id, clearanceFt: +d.toFixed(2) });
    }
  }
  return hits;
}

// Recorded conflicts (environment pass 9b, measured on main 23a5735). The sheets are where the
// plates put them: on the girder row north of the line, 1.75 ft north of it (plant.json tarpaulins;
// R108 shows the column X 542.55 in front of the hanging and R001's sight lines in its pale-sheet
// zone end on that column and the sheet behind it, so the sheet is not on the line side of the
// column row in 1913; R003 shows the 1914 sheets on the same row with a joint on that column).
// The men are the south-side men of the background north-bench row (world/tools/make_background.ts
// benchRow 'north_bench' at Y 167.5, men at Y 164.25, 0.8 ft south of the bench edge): their root is
// 0.78 ft from the sheet's plan box (north face Y 163.47 with the folds), so the canvas hangs just
// behind their heads at head height. Owner of the bench row: background layer generator, not the
// environment builder. Moving the row north by 0.22 ft clears this test; about 1.5 ft (row Y 169)
// gives the men a step back from the canvas.
const BENCH_ROW_NOTE = 'background north-bench row (make_background.ts), not an environment fault';
const KNOWN: Record<State, Hit[]> = {
  A: [
    { sheet: 'env.shop.tarpaulin_deep#0@X531', other: 'bg.man.north_bench.05', clearanceFt: -0.22 },
    { sheet: 'env.shop.tarpaulin_deep#0@X531', other: 'bg.man.north_bench.09', clearanceFt: -0.22 },
  ],
  B: [
    { sheet: 'env.shop.tarpaulin#0@X522.692', other: 'bg.man.north_bench.04', clearanceFt: -0.22 },
    { sheet: 'env.shop.tarpaulin#0@X522.692', other: 'bg.man.north_bench.05', clearanceFt: -0.22 },
    { sheet: 'env.shop.tarpaulin#1@X542.538', other: 'bg.man.north_bench.09', clearanceFt: -0.22 },
  ],
};

describe('hung sheets clear of benches and standing positions (QA round 09 N7)', () => {
  for (const s of ['A', 'B'] as const) {
    it(`State ${s}: no low sheet over a bench or within ${MAN_R_FT} ft of a standing man`, () => {
      const got = conflicts(s);
      if (process.env.PRINT_SHEET_HITS) console.log(s, JSON.stringify(got, null, 1), '\n' + nearest(s).join('\n'));
      expect(got, BENCH_ROW_NOTE).toEqual(KNOWN[s]);
    });
  }
  it('detects a sheet over a bench and a man beside a sheet (self-check of the geometry)', () => {
    const sheet = planPoly('env.shop.tarpaulin', { X: 100, Y: 100, rotZ: 0 }).poly;       // Y 100 to about 102 (local +Y)
    const bench = planPoly('prop.bg.bench_flat', { X: 110, Y: 103, rotZ: 0 }).poly;      // Y 100.55 to 105.45
    expect(polySeparation(sheet, bench)).toBeLessThan(0);
    expect(polySeparation(sheet, planPoly('prop.bg.bench_flat', { X: 110, Y: 106, rotZ: 0 }).poly)).toBeGreaterThan(0);
    expect(pointPolyDistance([110, 101], sheet)).toBe(0);
    expect(pointPolyDistance([110, 102.5], sheet)).toBeLessThan(MAN_R_FT);
    expect(pointPolyDistance([110, 104], sheet)).toBeGreaterThan(MAN_R_FT);
    const turned = planPoly('env.shop.tarpaulin', { X: 100, Y: 100, rotZ: 90 }).poly;   // along +Y, hung towards -X
    expect(pointPolyDistance([99, 110], turned)).toBe(0);
    expect(pointPolyDistance([101.5, 110], turned)).toBeGreaterThan(1);
  });
  it('finds the sheets it checks (tarpaulins in both states, dark hangings in B)', () => {
    expect(sheets('A').some((q) => q.asset.startsWith('env.shop.tarpaulin'))).toBe(true);
    expect(sheets('B').filter((q) => q.asset === 'env.shop.hanging_dark').map((q) => q.id).sort()).toEqual(['dress.hang01', 'dress.hang02']);
  });
});
