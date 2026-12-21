/**
 * Generates world/layout/background_se.json, the background layer of decision D014: what the
 * slice-1 photographs show around the magneto line (within about 80 ft), as NON-simulated
 * placements of objects and illustrative background men. Deterministic; re-run after any change
 * to the tables below, to plant.json, dressing_se.json, the magneto layouts or the manifest:
 *     npx tsx world/tools/make_background.ts
 *
 * Rules (D014), enforced here and by world/test/background.test.ts:
 *  - every asset entry, placement and man carries simulated: false and the photograph(s) it
 *    comes from with a confidence; men also carry illustrative: true;
 *  - nothing carries a station id, worker id, unit id or any other simulation link;
 *  - State A and B variants only where the photographs differ (state "A" | "B" | "AB").
 * Machines are put on the lower ends of the dressing's small belt drops (dressing_se.json
 * rules.densePulleys), so every placed machine is driven by a belt from the line shaft; a belt
 * whose machine would collide with a column, another belt, another machine or the line keeps its
 * placeholder pulley (counted in the summary).
 *
 * Derived figures (summary counts, per-camera counts, triangle counts per asset) are NOT written
 * into the layout file: world/layout/ holds placements only, and every number there must carry
 * an attribution (scorer v0.5, check 7). They go to build/background_se.report.json (git-ignored,
 * rewritten on every run); triangle counts stay in assets/manifest.json, owned by the packer.
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expandDressing } from './dressing';
import { WORK_PT } from './work_points';
import { expandEnvInstances, hash01, type Instance } from '../src/instances';
import { CLEAR, bgManSegment, bodyClearance } from './cameraClearanceMeasure';
import { RACK, looseWheels } from '../src/stackVary';

const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

export interface BackgroundResult {
  /** Exact text of world/layout/background_se.json. */
  backgroundText: string;
  /** Exact text of world/layout/dressing_se.json (hand-written part kept, far.* lines regenerated). */
  dressingText: string;
  /** Contents of build/background_se.report.json. */
  report: object;
  /** The console summary lines of a run. */
  log: string[];
}

/**
 * The whole generator as a pure function of the files under `root`: reads, writes nothing.
 * (Refactored out of the script body so world/test/backgroundGenerator.test.ts can compare the
 * committed layout files with a re-run in memory; the output is unchanged.)
 */
export function generateBackground(root: string = REPO_ROOT): BackgroundResult {
const J = (p: string) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const plant = J('world/layout/plant.json');
const dressing = J('world/layout/dressing_se.json');
// Environment pass 7: the far-hall fill (section 7) writes its static pieces into dressing_se.json as
// placements with ids far.*; they are this generator's output, so they are dropped from the input
// here and re-written at the end (idempotent).
const FAR_PREFIX = 'far.';
dressing.placements = dressing.placements.filter((p: any) => !String(p.id).startsWith(FAR_PREFIX));
const manifest = J('assets/manifest.json');
const variants = J('assets/char/char.worker.variants.json');
const anim = J('assets/char/char.worker.anim.json');
const man = new Map<string, any>(manifest.assets.map((a: any) => [a.id, a]));

type State = 'A' | 'B' | 'AB';
type Conf = 'low' | 'low-medium' | 'medium';
interface P { X: number; Y: number; Z: number }
interface Placement { id: string; asset: string; at: P; rotZ: number; state: State; simulated: false; photo: string[]; confidence: Conf; group: string; note?: string }
interface Man { id: string; at: P; rotZ: number; body: string; clip: string; state: State; simulated: false; illustrative: true; photo: string[]; confidence: Conf; group: string }
interface Group { id: string; photo: string[]; confidence: Conf; state: State; what: string; why: string; period?: string; farHall?: true }

const r3 = (v: number) => Math.round(v * 1000) / 1000;
const rot = (x: number, y: number, deg: number) => {
  const a = (deg * Math.PI) / 180;
  return { x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a) };
};

// ---- idle-safe clips (looping, not flow-dependent, from assets/char/char.worker.anim.json) ----
const IDLE_SAFE = ['idle.stand', 'work.generic.h35', 'fasten.wrench.h35', 'place.small_part.h35', 'fasten.brace.screw.h35',
  'work.generic.h27', 'fasten.wrench.h27', 'place.small_part.h27', 'fasten.brace.screw.h27',
  // crowd r35: the piston-bench inspectors' own clips (looping, not flow-dependent; char_clips.py inspect_piston_clip)
  'inspect.piston.h35', 'inspect.piston.right.h35'];
for (const c of IDLE_SAFE) {
  const k = anim.clips[c];
  if (!k || !k.loop || k.flowDependent) throw new Error(`clip ${c} is not idle-safe`);
}
const BENCH_CLIPS = ['work.generic.h35', 'fasten.wrench.h35', 'place.small_part.h35', 'fasten.brace.screw.h35'];
const LINE27_CLIPS = ['work.generic.h27', 'fasten.wrench.h27', 'fasten.brace.screw.h27'];   // place.small_part.h27 leans the torso into the work on the 15 in deck
// Work point of each clip in the man's frame (metres; x to his left, y up, z forward): WORK_PT of
// work_points.ts, the one table shared with world/tools/check_men_work.ts (machinery pass 10; measured
// values and their history are there). A man's workpiece is placed at this point (D021 item 3).
const FT = 0.3048;
// Machinery pass 10 (D061 item 2, task 3): where a man may work on more than one kind of piece, the
// piece is the candidate whose top lies nearest his clip's work point height (base Z + the asset's
// manifest bbox top). Before, the piece was fixed per place, and the brace, wrench and small-part
// clips at the motor benches and the wrench at the piston benches stood 0.078 to 0.141 ft above
// it, the generic clip on line 2 0.151 ft below the drill jig (build/height_table.ts in this pass).
const topFt = (asset: string) => (man.get(asset).bbox_m as { max: number[] }).max[1] / FT;
const fitWork = (clip: string, baseZ: number, cands: string[]) => {
  const wz = WORK_PT[clip][1] / FT;
  return cands.reduce((b, a) => (Math.abs(baseZ + topFt(a) - wz) < Math.abs(baseZ + topFt(b) - wz) ? a : b));
};
// Bench pieces. Piston benches: the piston-and-rod assembly or the rod parts (R110-R112, S001 p.106).
// Motor benches: the main-bearing caps (S001 p.118-119 ops 22-34) and, at the clips held higher than the
// caps, the pistons and connecting rods that go into the motor at motor assembly (S001 p.121 ops 49-57:
// "fit pistons", rods pulled to the crank pin and their nuts put on). Illustrative, confidence low.
const PISTON_WIP = ['prop.bg.wip.piston_rod', 'prop.bg.wip.rod_parts'];
const MOTOR_WIP = ['prop.bg.wip.main_caps', 'prop.bg.wip.rod_parts', 'prop.bg.wip.piston_rod'];
// Line 2 (State A, R001): the line's work is unidentified; a rod in a drill jig, or rod parts.
const LINE2_WIP = ['prop.bg.wip.drill_jig', 'prop.bg.wip.rod_parts'];
/** Plant point (feet) of a clip's work point for a man at (X, Y) with rotZ (rotZ 0 faces plant -Y). */
const workPoint = (X: number, Y: number, rotZ: number, clip: string) => {
  const [lx, , lz] = WORK_PT[clip];
  const a = (rotZ * Math.PI) / 180;
  return { X: X + (lx * Math.cos(a) + lz * Math.sin(a)) / FT, Y: Y + (lx * Math.sin(a) - lz * Math.cos(a)) / FT };
};
// Crowd r35: the piston-bench inspector's clip (inspect.piston[.right].h35) stands the assembly on his block G and tries
// it there, so the block is his work: the clip's work point (work_points.ts) is the block's top centre, close in front
// of him, where the slide "delivers the completed assemblies close in front of the inspector" (S001 p.110). Since the
// crowd-r35 merge into mach-blockg the block stays at the p.104 drawing place and the man is placed to it (standFor
// below). The rod that lay at his hands (the placement before the shelves, kept so the layer's ids stay in order) is set
// aside on the bench top by the block (INSPECTOR_ROD_AT, an estimate).
const INSPECTOR_ROD = 'prop.bg.wip.rod_parts';
// The seeded State A walk of section 19 meets the inspector's rod at its pre-r35 place (SEED_AT), so moving it does not
// reshuffle the seeded runs of the bench; the block is left out of that walk and met at its pre-mach-blockg place
// (GHOST_B, section 19).
const SEED_AT = new Map<string, { X: number; Y: number; rotZ?: number }>();
const seedXY = (p: { id?: string; at: { X: number; Y: number } }) => (p.id && SEED_AT.get(p.id)) || p.at;
const seedRot = (p: { id?: string; rotZ: number }): number => (p.id ? SEED_AT.get(p.id)?.rotZ : undefined) ?? p.rotZ;
// Machinery pass mach-blockg (lead's ruling on the crowd-r35 merge): block G stands where S001's p.104 drawing puts it
// (PB.blockX/blockY, D202 ruling 1), and each inspector's stand and turn are set so that his clip's work point lands
// on the block's top centre: the stand is the block minus the work point's offset for that turn. The turns are
// estimates, chosen so that each man stays near the place he had before (North: local (-8.25, -0.5) facing +X, now
// (-8.17, -0.56) at 110 deg; South: (-8.25, +1.6), now (-7.89, +1.05) at 50 deg; at 60 deg the camera check refused him, 1.87 ft from R110).
const INSPECTOR_TURN = { north: 110, south: 90 };
/** Bench-local place of the rod that lay at each inspector's hands before crowd r35, set aside by mach-blockg (estimate). */
const INSPECTOR_ROD_AT = { north: [-6.9, 0.8], south: [-6.9, -0.8] } as const;
/** The inspectors placed with boxAt: their new places, cleared of other-state pieces after the walks (see the end). */
const INSPECTOR_YIELD: { id: string; X: number; Y: number; state: State }[] = [];
const standFor = (g: { X: number; Y: number }, rotZ: number, clip: string) => {
  const w = workPoint(0, 0, rotZ, clip);
  return { X: g.X - w.X, Y: g.Y - w.Y };
};
const bodies: [string, number][] = variants.bodies;
const pickBody = (u: number) => {
  const tot = bodies.reduce((s, b) => s + b[1], 0);
  let c = 0;
  for (const [b, w] of bodies) if (u < (c += w / tot)) return b;
  return bodies[bodies.length - 1][0];
};

// ---- obstacles ---------------------------------------------------------------------------
interface Box { x0: number; x1: number; y0: number; y1: number; tag: string }
const obstacles: Box[] = [];
const hit = (b: Box, ignore?: string) => obstacles.find((o) => o.tag !== ignore && b.x0 < o.x1 && b.x1 > o.x0 && b.y0 < o.y1 && b.y1 > o.y0);
const env = expandEnvInstances(plant);
for (const c of env.assets['env.shop.column'] ?? []) obstacles.push({ x0: c.X - 0.6, x1: c.X + 0.6, y0: c.Y - 0.6, y1: c.Y + 0.6, tag: 'column' });
// the magneto line, its stations, troughs, skids, racks and trucks (both states): one envelope
obstacles.push({ x0: 518, x1: 606.5, y0: 146.5, y1: 157.2, tag: 'line' });
obstacles.push({ x0: 596, x1: 607, y0: 157.2, y1: 161, tag: 'line' });          // platform truck A/B
const dress = expandDressing(plant, dressing);
for (const p of dressing.placements) obstacles.push({ x0: p.at.X - 1.4, x1: p.at.X + 1.4, y0: p.at.Y - 1.4, y1: p.at.Y + 1.4, tag: 'dress' });
obstacles.push({ x0: 505, x1: 545, y0: 158.4, y1: 160.6, tag: 'line2' });          // State A second line (prop.bg.line_pipe_27, section 3)
// belt drops as thin strips from the shaft row to the belt end
const belts: { X: number; Y: number; end: P; s: number; tag: string }[] = [];
(dress.byState.AB['mach.shafting.belt_drop.d14'] ?? []).forEach((b: Instance, i: number) => {
  const s = Math.abs(b.rotZ) < 1 ? 1 : -1;
  const off = 2.0; // dressing_se.json dimensions.beltSmall.offset
  const tag = `belt${i}`;
  belts.push({ X: b.X, Y: b.Y, s, end: { X: b.X, Y: b.Y + s * off, Z: 4 }, tag });
  obstacles.push({ x0: b.X - 0.4, x1: b.X + 0.4, y0: Math.min(b.Y, b.Y + s * off) - 0.3, y1: Math.max(b.Y, b.Y + s * off) + 0.3, tag });
});
const aisles = plant.departments.filter((d: any) => d.id.startsWith('bldg.shop.aisle'));
const inAisle = (x: number, y: number) => aisles.some((d: any) => x >= d.footprint.X[0] && x <= d.footprint.X[1] && y >= d.footprint.Y[0] && y <= d.footprint.Y[1]);

const fp = (asset: string, X: number, Y: number, rotZ: number, margin = 0.4): Box => {
  const f = man.get(asset)?.footprint_ft as number[] | undefined;
  let x0: number, x1: number, y0: number, y1: number;
  if (f) [x0, x1, y0, y1] = f;
  else {
    const b = man.get(asset).bbox_m; // glTF metres: x = X, z = -Y
    [x0, x1, y0, y1] = [b.min[0] / 0.3048, b.max[0] / 0.3048, -b.max[2] / 0.3048, -b.min[2] / 0.3048];
  }
  const cs = [rot(x0, y0, rotZ), rot(x1, y0, rotZ), rot(x0, y1, rotZ), rot(x1, y1, rotZ)];
  return { x0: X + Math.min(...cs.map((c) => c.x)) - margin, x1: X + Math.max(...cs.map((c) => c.x)) + margin, y0: Y + Math.min(...cs.map((c) => c.y)) - margin, y1: Y + Math.max(...cs.map((c) => c.y)) + margin, tag: '' };
};

// ---- output ----------------------------------------------------------------------------
const groups: Group[] = [];
const placements: Placement[] = [];
const men: Man[] = [];
const skipped: string[] = [];
// opts.n (machinery pass 30): a fixed number for the id, so that a placement taken out of a group leaves a gap and the
// ids after it (and anything keyed on them) do not move.
// opts.state (environment pass env-pistonbench, D199): the placement's own state where a group holds both states' pieces.
const place = (g: Group, asset: string, X: number, Y: number, rotZ: number, Z = 0, opts: { check?: boolean; note?: string; n?: number; state?: State } = {}) => {
  if (!man.has(asset)) throw new Error(`asset ${asset} not in manifest`);
  const id = `bg.${g.id}.${String(opts.n ?? placements.filter((p) => p.group === g.id).length + 1).padStart(2, '0')}`;
  if (placements.some((p) => p.id === id)) throw new Error(`placement id ${id} used twice`);
  if (opts.check !== false) {
    const b = { ...fp(asset, X, Y, rotZ), tag: id };
    const o = hit(b);
    if (o) {
      skipped.push(`${id} ${asset} at (${r3(X)}, ${r3(Y)}) hits ${o.tag}`);
      return null;
    }
    obstacles.push(b);
  }
  const p: Placement = { id, asset, at: { X: r3(X), Y: r3(Y), Z: r3(Z) }, rotZ: r3(rotZ), state: opts.state ?? g.state, simulated: false, photo: g.photo, confidence: g.confidence, group: g.id, ...(opts.note ? { note: opts.note } : {}) };
  placements.push(p);
  return p;
};
// Camera clearance (machinery pass 11, chief architect's added task): no background man's body may stand within
// CAM_CLEAR_FT of a tour waypoint (world/cameras/tour.json W01-W10) or a matched camera (world/cameras/R*.json),
// in plan, measured from the camera to his body surface after the runtime's seeded row jitter (bgJitter, as
// background.ts applies it) with a body radius of BODY_R_FT (a 1.5 ft capsule). The generator refuses such a
// man (and so his work piece); ids are numbered by attempt, so a refused man leaves a gap and no other man's
// id (and look) changes. Measured clearances go to the report (cameraClearance).
// Machinery pass 13 (coordinator, crowd r11): the measure is now the shared one of world/tools/cameraClearance.ts
// (world/tools/cameraClearanceMeasure.ts): a vertical capsule of radius CLEAR.BODY_R_FT (1.5 ft) up to 6.25 ft over
// the man's root, swept over the runtime's row jitter both ways, against every camera of his state (3D distance).
// Threshold: CAM_CLEAR_FT 3.0 ft of body clearance (this pass's brief, "no background man within 3 ft of any camera"),
// at least the check's CLEAR.CLEAR_FT (2.0), so a man the generator places always passes the check.
const CAM_CLEAR_FT = Math.max(3.0, CLEAR.CLEAR_FT), BODY_R_FT = CLEAR.BODY_R_FT;
const camPts: { id: string; states: string[]; p: [number, number, number] }[] = [
  ...J('world/cameras/tour.json').waypoints.map((w: any) => ({ id: w.id, states: w.state === 'AB' ? ['A', 'B'] : [w.state], p: [w.position.X, w.position.Y, w.position.Z] as [number, number, number] })),
  ...readdirSync(join(root, 'world/cameras')).filter((f) => /^R\d+\.json$/.test(f)).sort().map((f) => {
    const c = J(`world/cameras/${f}`);
    return { id: f.replace('.json', ''), states: c.state === 'AB' ? ['A', 'B'] : [c.state], p: [c.position.X, c.position.Y, c.position.Z] as [number, number, number] };
  }),
];
/** Smallest body clearance (ft) of a background man at (X, Y, rotZ) in state(s) `state` from any camera of those states. */
const camClear = (X: number, Y: number, rotZ: number, state: string) => {
  const sg = bgManSegment(X, Y, rotZ);
  const sts = state === 'AB' ? ['A', 'B'] : [state];
  let best = { cam: '', ft: Infinity };
  for (const c of camPts) {
    if (!c.states.some((s) => sts.includes(s))) continue;
    const d = bodyClearance(c.p, sg.a, sg.b);
    if (d < best.ft) best = { cam: c.id, ft: d };
  }
  return best;
};
const refusedMen: string[] = [];
const manTries = new Map<string, number>();
// Environment pass env-pistonbench (D199): the crews of the two piston-and-rod benches are a source count (S001
// pp.104-110), not a fill. For them the generator's own margin (CAM_CLEAR_FT, 3.0 ft, a machinery-pass brief) gives
// way to the camera check's threshold (CLEAR.CLEAR_FT, 2.0 ft, world/tools/check_camera_clearance.ts): a crew man
// is refused only where the check itself would fail. Every man placed under the lower threshold is listed here and
// in the report (cameraClearance.crewThreshold).
const minClearOf = new Map<string, number>();
/**
 * Places a background man; false (nothing placed) when his body would stand within the clearance (CAM_CLEAR_FT, or
 * opts.minClear) of a camera. opts.n fixes the id number (env-pistonbench: kept men keep their ids, so their looks do
 * not change); opts.state is the man's own state where a group holds both states' men.
 */
const person = (g: Group, X: number, Y: number, rotZ: number, clip: string, opts: { n?: number; state?: State; minClear?: number; boxAt?: { X: number; Y: number } } = {}): boolean => {
  const n = opts.n ?? (manTries.get(g.id) ?? 0) + 1;
  if (opts.n === undefined) manTries.set(g.id, n);
  const id = `bg.man.${g.id}.${String(n).padStart(2, '0')}`;
  if (men.some((m) => m.id === id) || refusedMen.some((r) => r.startsWith(`${id} `))) throw new Error(`man id ${id} used twice`);
  const st = opts.state ?? g.state;
  const lim = opts.minClear ?? CAM_CLEAR_FT;
  const cc = camClear(X, Y, rotZ, st);
  if (cc.ft < lim) {
    refusedMen.push(`${id} at (${r3(X)}, ${r3(Y)}): body ${r3(cc.ft)} ft from camera ${cc.cam} (< ${lim})`);
    return false;
  }
  if (opts.minClear !== undefined) minClearOf.set(id, lim);
  const u = hash01(...[...id].map((c) => c.charCodeAt(0)));
  men.push({ id, at: { X: r3(X), Y: r3(Y), Z: 0 }, rotZ: r3(rotZ), body: pickBody(u), clip, state: st, simulated: false, illustrative: true, photo: g.photo, confidence: g.confidence, group: g.id });
  // boxAt (mach-blockg, the two inspectors): his obstacle box stays where he stood before, so the later walks place
  // what they placed before; what stands in his new place is drawn in the other state only (INSPECTOR_YIELD, end)
  const bx = opts.boxAt ?? { X, Y };
  obstacles.push({ x0: bx.X - 0.9, x1: bx.X + 0.9, y0: bx.Y - 0.9, y1: bx.Y + 0.9, tag: id });
  if (opts.boxAt) INSPECTOR_YIELD.push({ id, X, Y, state: st });
  return true;
};
const clipFor = (k: number, salt: number) => BENCH_CLIPS[Math.floor(hash01(k, salt, 3) * BENCH_CLIPS.length)];

// A man with rotZ 0 faces plant -Y (the worker asset faces glTF +Z, world_scene.md §2/§8).
const FACE_S = 0, FACE_N = 180, FACE_W = -90;

// 1. Bench rows ------------------------------------------------------------------------------
const BENCH_HALF_W = 2.0;     // 4-ft bench (S001 p.106)
const STAND = 1.25;           // ankles to the bench edge for the h35 clips (anim.json lineHeights.h35 standOff 2 ft from the work line)
const VISE_X = [-5, 0, 5];    // vises 60 in apart (S001 p.109): one man per vise
const BENCH_TOP = 35 / 12;    // build_background.BENCH['H']
const benchRow = (g: Group, asset: string, xs: number[], Y: number, perSideN: number[], perSideS: number[], wipBlocks = false) => {
  xs.forEach((X, i) => {
    if (!place(g, asset, X, Y, 0)) return;
    if (wipBlocks) for (const dx of [-4.5, 0, 4.5]) place(g, 'prop.bg.wip.cylinder_block', X + dx, Y, hash01(i, dx, 5) < 0.5 ? 0 : 180, 35 / 12, { check: false });
    // pass four: each man stands 0.95 ft beside his vise (the vise jaws stood where his tool tip lands)
    // with his workpiece on the bench at his clip's work point: a piston-and-rod assembly for the brace
    // and wrench clips, rod parts for the others (R110-R112; illustrative, confidence low). Pass five:
    // at the motor benches the work is the main-bearing caps with their liners and bolts (S001 p.118-119)
    const atBench = (mx: number, my: number, rz: number, clip: string) => {
      if (!person(g, mx, my, rz, clip)) return;
      const w = workPoint(mx, my, rz, clip);
      const wip = fitWork(clip, BENCH_TOP, wipBlocks ? MOTOR_WIP : PISTON_WIP);   // pass 10: by height
      place(g, wip, w.X, w.Y, rz, BENCH_TOP, { check: false, note: `work of ${men[men.length - 1].id} (${clip})` });
    };
    VISE_X.slice(0, perSideN[i] ?? 0).forEach((dx, k) => atBench(X + dx + 0.95, Y + BENCH_HALF_W + STAND, FACE_S, clipFor(i * 10 + k, 1)));
    VISE_X.slice(0, perSideS[i] ?? 0).forEach((dx, k) => atBench(X + dx - 0.95, Y - BENCH_HALF_W - STAND, FACE_N, clipFor(i * 10 + k, 2)));
  });
};
// bench centres midway between the column lines (X = 483 + 19.846 n) so the 14-ft benches clear the columns
const COLX = [...new Set((env.assets['env.shop.column'] ?? []).map((c: Instance) => r3(c.X)))].sort((a, b) => a - b);
const mid = (a: number) => {
  const i = COLX.findIndex((x) => x > a);
  return (COLX[i - 1] + COLX[i]) / 2;
};

const gNorthBench: Group = { id: 'north_bench', photo: ['R001'], confidence: 'low', state: 'AB', what: 'bench row north of the magneto line, behind the tarpaulins, men at vises on both sides', why: 'R001 centre and left background: men at benches beyond the line facing the camera (a man with a moustache holding two rods), work on bench tops; bench type and size from S001 pp.106/109 (14 x 4 ft, vises 60 in) as in the same department (R110); row position estimated (between the tarpaulin line and the machine rows; machinery pass 8: Y 169, 1.5 ft further north than before, so the south-side men stand 2.28 ft from the hung sheets\' plan box, clear of a 1.0-ft man disc).' };
groups.push(gNorthBench);
// Machinery pass 8 (chief architect via coordinator; W09 "men inside the sheet"): the row moved north from
// Y 167.5 to 169 (estimate). At 167.5 its south-side men stood at Y 164.25, 0.78 ft from the hung sheets'
// plan box (to Y 163.47) against a 1.0-ft man disc (world/test/sheetClearance.test.ts: -0.22 ft for
// bg.man.north_bench.04, .05, .09). The sheets are sourced (R001, R003, R108) and stay. 1.5 ft is the
// largest move asked for; at Y 169 every machine of section 2 and every far.* placement is unchanged
// (scanned 167.75-169 in 0.25-ft steps), so the move costs nothing to the north.
const NORTH_BENCH_Y = 169;
benchRow(gNorthBench, 'prop.bg.bench_flat', [mid(530), mid(550), mid(570)], NORTH_BENCH_Y, [3, 3, 2], [2, 1, 1]);

// 1b. The two piston-and-rod benches (environment pass env-pistonbench, D199; docs/research/piston_bench_count.md and
// docs/research/env_pistonbench.md). S001 pp.104-110 (page images): the plant had two such benches, a south and a north
// bench, and they did the whole piston-and-rod job. Old style (p.106): 7 piston-holding vises on each long side, one man
// at each doing the whole job, no inspector, no slide: State A. New style (p.108, the p.104 drawing): 7 of the 14
// vises taken off; 3 assemblers on each side facing each other at vises 2.5, 7.5 and 12.5 ft from the inspector's end
// (60 in apart, p.109), a seventh vise (the inspector's pin-holding jig) and his block at that end, the slide, and
// the inspector beyond the end with four shelves: State B (D199 ruling 3). The inspector's end is the west end (S001
// p.105 caption text, D199 ruling 5). The South Bench is this row's bench at mid(550); the North Bench is section
// 7a2's. Both keep their places (estimates). The bench itself is prop.bg.bench_piston (the 14 x 4 ft bench without
// vises); the vises are placed per state (group piston_vises). The scored plates give no count or place here (D082).
const PB_ASSET = 'prop.bg.bench_piston', VISE_ASSET = 'prop.bg.vise_piston', BLOCK_ASSET = 'prop.bg.inspect_block';
const PB = {
  // local X of the new-style vises (bench centre 0, inspector's end -7): 2.5, 7.5, 12.5 ft from that end (p.104)
  newViseX: [2.5, 7.5, 12.5].map((d) => d - 7),
  // old style: 7 vises a side (p.106); pitch about 24 in, centred: estimate (seven men on a 14-ft side)
  oldViseX: [-6, -4, -2, 0, 2, 4, 6],
  // the seventh vise near the inspector's end (p.104 drawing: a fourth vise in one row by the block G); the pin-holding
  // jig of operation 4 (p.108). Which long side: estimate (the south one)
  jigX: -6.3, jigSide: -1,
  // the inspector's block G (p.104 drawing): on the bench centre line, its centre about 4.5 in (0.37 ft) from the
  // inspector's (west) end, read off the drawing at 400 dpi (docs/research/mach_slide.md). Machinery pass mach-blockg
  // (D202 ruling 1) moved it there from (-5.8, -0.5), where the D200 layout had kept it clear of the North Bench's tote
  // of finished assemblies (placed from the scored plate R112, a D082 leak; the tote now stands on the low shelf, section 12)
  blockX: -6.63, blockY: 0,
  // machinery pass mach-slide: the work-slide (prop.bg.work_slide_sheet, 14 ft, origin at its middle) on the bench centre
  // line, its high end overhanging the east end by 18 in and its low end 1.5 ft inside the inspector's (west) end, as
  // S001's p.104 drawing dimensions it ("14'-0"" and "18""; docs/research/mach_slide.md): middle at local X +1.5
  slideX: 1.5, slideY: 0,
};
/**
 * Machinery pass mach-slide: the slide's underside over the bench top (ft) at bench-local x, as world/blender/
 * build_background.py SLIDE14 builds it (14 ft; 1.5 ft over the top at the high end, 1.5 ft beyond the east end; flat on
 * the top for its last 0.75 ft at the west end); null off the slide's length. Its half width across the bench is
 * SLIDE_HALF_W (8 in wide).
 */
const SLIDE_HALF_W = 4 / 12;
const slideUnderside = (x: number): number | null => {
  const u = x - PB.slideX;   // slide-local
  if (u < -7 || u > 7) return null;
  return Math.max(0, ((u - (-7 + 0.75)) * 1.5) / (7 - (-7 + 0.75)));
};
const PB_WHY = 'S001 pp.104-110 (leaves 127-133, page images): two piston-and-rod benches, a south and a north bench, did the whole piston-and-rod job ("14 men to each bench, 2 benches, 28 men in all", p.106; "14 men ... than 28 men did before", p.110). Old style (p.106): "each bench had 7 piston-holding special vises on each side, with no inspector, and no inclined work-slide over the bench" and each man did the entire job. New style (p.108): "Bench provided with slide, 3 men on each side of bench and inspector at one end"; "The vises are 60 inches apart" (p.109); the p.104 drawing: bench 14 ft 0 in x 4 ft 0 in, vises at 18 in, 5 ft 0 in and 5 ft 0 in from the high end and 2 ft 6 in to the inspector\'s end, the inspector\'s block G and the inspector beyond that end. State A takes the old style and State B the new (D199 ruling 3; conflict P1: the change came between about December 1913 and April 1914, confidence medium). Old-style pitch about 24 in: estimate. Inspector\'s end west: S001 p.105 caption text (D199 ruling 5).';
const gVise: Group = { id: 'piston_vises', photo: ['R110', 'R111', 'R112'], confidence: 'low', state: 'AB', what: 'the piston-holding vises of the two piston-and-rod benches: in State A 7 on each long side (old style), in State B 3 on each side at 2.5, 7.5 and 12.5 ft from the inspector\'s (west) end and the inspector\'s pin-holding jig by the block at that end (new style)', why: `${PB_WHY} Vise form as the bench vise of prop.bg.bench_flat. Estimate, low.` };
groups.push(gVise);
/** The vises of one bench in one state: a row of xs on each long side (rotZ 0 on the north edge, 180 on the south edge). */
/**
 * The old-style rows (State A) sit 0.65 ft off centre, west on the north side and east on the south side, so that the end
 * man, who stands 0.95 ft beside his vise, has his work on the top and not over the bench end (estimate; the source
 * gives the count, not the places). The new-style rows (State B) are placed as the p.104 drawing gives them.
 */
const sideShift = (state: State, side: number) => (state === 'A' ? -side * 0.65 : 0);
const placeVises = (bx: number, by: number, xs: number[], state: State) => {
  for (const side of [1, -1]) for (const dx of xs) place(gVise, VISE_ASSET, bx + dx + sideShift(state, side), by + side * BENCH_HALF_W, side > 0 ? 0 : 180, BENCH_TOP, { check: false, state });
  if (state === 'B') place(gVise, VISE_ASSET, bx + PB.jigX, by + PB.jigSide * BENCH_HALF_W, PB.jigSide > 0 ? 0 : 180, BENCH_TOP, { check: false, state, note: 'the inspector\'s pin-holding jig (S001 p.108, operation 4; p.104 drawing: the seventh vise, at the inspector\'s end)' });
};
/**
 * One crew at one bench: a man 0.95 ft beside each vise of xs on each long side (as section 1), north side ids from nN,
 * south side from nS, with his workpiece at his clip's work point (put). Camera clearance: the check's threshold (see
 * person()).
 */
const pistonCrew = (g: Group, bx: number, by: number, xs: number[], state: State, nN: number, nS: number, seed: number, put: (asset: string, X: number, Y: number, rz: number, note: string) => void) => {
  const at = (mx: number, my: number, rz: number, clip: string, n: number) => {
    if (!person(g, mx, my, rz, clip, { n, state, minClear: CLEAR.CLEAR_FT })) return;
    const w = workPoint(mx, my, rz, clip);
    put(fitWork(clip, BENCH_TOP, PISTON_WIP), w.X, w.Y, rz, `work of ${men[men.length - 1].id} (${clip})`);
  };
  xs.forEach((dx, k) => at(bx + dx + sideShift(state, 1) + 0.95, by + BENCH_HALF_W + STAND, FACE_S, clipFor(seed + k, 1), nN + k));
  xs.forEach((dx, k) => at(bx + dx + sideShift(state, -1) - 0.95, by - BENCH_HALF_W - STAND, FACE_N, clipFor(seed + k, 2), nS + k));
};
/**
 * Floor left empty by D199 (environment pass env-pistonbench): the benches removed for want of a source keep the plan
 * boxes they held in the generator's obstacle list (the bench footprint of prop.bg.bench_flat with place()'s 0.4-ft
 * margin, and a 1.8-ft box for each man who stood there), so that no later rule (machines on free belt ends, hung-shaft
 * drops, stock) moves into their floor in this pass and nothing but the piston benches changes. The floor stays empty;
 * a later ruling may free it. `men`: the local (dx, dy) of the men who stood there (those refused by the camera rule
 * had no box and are left out).
 */
const vacate = (tag: string, X: number, Y: number, menAt: [number, number][]) => {
  obstacles.push({ ...fp('prop.bg.bench_flat', X, Y, 0), tag: `vacated ${tag}` });
  for (const [dx, dy] of menAt) obstacles.push({ x0: X + dx - 0.9, x1: X + dx + 0.9, y0: Y + dy - 0.9, y1: Y + dy + 0.9, tag: `vacated ${tag}` });
};
/** The men of a bench of the old section-1 layout: perN / perS men at VISE_X (-5, 0, 5) on the north / south side, minus refused ones. */
const oldMen = (perN: number, perS: number, refusedN: number[] = []): [number, number][] => [
  ...[-5, 0, 5].slice(0, perN).map((dx, k) => [dx + 0.95, BENCH_HALF_W + STAND, k] as const).filter(([, , k]) => !refusedN.includes(k)).map(([dx, dy]) => [dx, dy] as [number, number]),
  ...[-5, 0, 5].slice(0, perS).map((dx) => [dx - 0.95, -BENCH_HALF_W - STAND] as [number, number]),
];
const gPiston: Group = { id: 'piston_bench', photo: ['R110', 'R111', 'R112'], confidence: 'low', state: 'AB', what: 'the South Bench for piston-and-rod assembling (S001 p.105), 14 x 4 ft, in both states, and its State B crew (new style): 3 assemblers on each side facing each other at the vises 2.5, 7.5 and 12.5 ft from the inspector\'s (west) end (State A crew: piston_bench_old; inspector, shelves, block and slide: south_piston_bench; vises: piston_vises)', why: `${PB_WHY} Bench place (X 552.46, Y 131.5) is an estimate inside the motor-assembling department (S001 p.111; S106 p.20 plan, MOTOR ASSEMBLY Y 62-133), confidence low. Men stand 0.95 ft beside their vises (section 1). In State B the man at the north side's east vise is not placed: his body would stand under 2 ft from the R111 camera, so the bench shows 5 of its 6 assemblers.` };
groups.push(gPiston);
// the old-style crews have groups of their own (State A): their rows are 2 ft apart, so the runtime's seeded shift along
// the row is the small one (world/src/bgJitter.ts: groups ending in _old)
const OLD_WHAT = 'in State A (September 1913, old style): 7 men on each long side of the bench at the 7 vises, about 24 in apart, each doing the whole piston-and-rod job (3 min 5 s, S001 p.108); no inspector, no slide, no sorting shelves';
const OLD_WHY = `${PB_WHY} p.106: "In the old style, where each man did the entire job ... each bench had 7 piston-holding special vises on each side, with no inspector, and no inclined work-slide over the bench—14 men to each bench, 2 benches, 28 men in all"; "Operations, tools, and benches were the same as now used". That this held in September 1913 is assumed (no source describes the benches then; D199 ruling 3). Pitch about 24 in: estimate (7 vises on a 14-ft side, each row 0.65 ft off centre so the end man's work stays on the top). Men stand 0.95 ft beside their vises (section 1).`;
const gPistonOld: Group = { id: 'piston_bench_old', photo: ['R110', 'R111', 'R112'], confidence: 'low', state: 'A', what: `the crew of the South Bench (piston_bench) ${OLD_WHAT}`, why: `${OLD_WHY} Estimate, low.` };
groups.push(gPistonOld);
const gSouthB: Group = { id: 'south_piston_bench', photo: ['R110'], confidence: 'low', state: 'B', what: 'the inspector\'s end of the South Bench (S001 p.105) in State B: the inspector beyond the west end facing the bench with an assembly at his hands, his four sorting shelves, his block at the low end of the work-slide, and the work-slide along the bench (bench, crew and loads: piston_bench, bench_*)', why: `${PB_WHY} S001 p.106: "After inspection, the inspector places the assemblies on one or another of four shelves, according to center marks on the piston head"; p.108: the inspector "places piston in pin-holding jig". The inspector stands 1.25 ft beyond the bench end (the h35 stand-off) on its north half, and his shelves north of the bench line: S001 p.105 caption text, "inspector at the left front", "four assembling shelves at the left" (D199 ruling 5); exact places estimates. He is placed under the camera check's 2-ft threshold (R110 stands 3.5 ft west of him; S001 p.105 caption text: "inspector at left front"). The slide is the North Bench's (section 12). Estimate, low.` };
groups.push(gSouthB);
{
  const X = mid(550), Y = 131.5;
  place(gPiston, PB_ASSET, X, Y, 0, 0, { n: 7 });
  // the row's other benches before env-pistonbench (mid(530): 3 + 3 men, the north side's third refused by R110;
  // mid(570): 3 + 2; mid(590): 2 + 2), removed (section 7a note): their floor stays empty
  vacate('piston_bench mid(530)', mid(530), Y, oldMen(3, 3, [2]));
  vacate('piston_bench mid(570)', mid(570), Y, oldMen(3, 2));
  vacate('piston_bench mid(590)', mid(590), Y, oldMen(2, 2));
  placeVises(X, Y, PB.oldViseX, 'A');
  placeVises(X, Y, PB.newViseX, 'B');
  const putIn = (g: Group, state: State) => (asset: string, wx: number, wy: number, rz: number, note: string) => { place(g, asset, wx, wy, rz, BENCH_TOP, { check: false, note, state }); };
  // State B: ids 07-09 (north side) and 10-12 (south side), the ids and clips of the men of this bench before (bench i = 1)
  pistonCrew(gPiston, X, Y, PB.newViseX, 'B', 7, 10, 10, putIn(gPiston, 'B'));
  // State A: group piston_bench_old, ids 01-07 (north side) and 08-14 (south side)
  pistonCrew(gPistonOld, X, Y, PB.oldViseX, 'A', 1, 8, 300, putIn(gPistonOld, 'A'));
  // the inspector's end in State B (placed here, before the floor stock of section 11, so the stock keeps clear of him)
  // crowd r35: the inspector plays his own clip (char_clips.py inspect_piston_clip; the right-hand variant). Machinery
  // pass mach-blockg: his block G at the p.104 drawing place, and he stands so that the clip's work point is its top
  // (standFor, INSPECTOR_TURN). S001 p.105 caption text (D199 ruling 5): "inspector at the left front": he stays on
  // the north half of the west end; his shelves north of the bench line. Exact places are estimates.
  const W = X - 7, clip = 'inspect.piston.right.h35';
  const G = { X: X + PB.blockX, Y: Y + PB.blockY };
  if (Math.abs(WORK_PT[clip][1] / FT - (BENCH_TOP + (man.get(BLOCK_ASSET).height_ft as number))) > 0.05) throw new Error(`section 1b: ${clip} work point is not on the block top`);
  const IS = standFor(G, INSPECTOR_TURN.south, clip);
  if (person(gSouthB, IS.X, IS.Y, INSPECTOR_TURN.south, clip, { minClear: CLEAR.CLEAR_FT, boxAt: { X: W - STAND, Y: Y + 1.6 } })) {
    const [rx, ry] = INSPECTOR_ROD_AT.south;
    const rp = place(gSouthB, INSPECTOR_ROD, X + rx, Y + ry, 0, BENCH_TOP, { check: false, note: `a rod set aside by the inspector's block, near ${men[men.length - 1].id} (place an estimate, mach-blockg)` });
    // the seeded walks of section 19 meet it where it lay before crowd r35 (at his hands, work.generic.h35 at local (-8.25, +1.6))
    if (rp) SEED_AT.set(rp.id, { ...workPoint(W - STAND, Y + 1.6, 90, 'work.generic.h35'), rotZ: -90 });
  }
  const sh = place(gSouthB, 'prop.bg.sort_shelves', W - 1.6, Y + 3.3, 90, 0, { check: false, note: 'the inspector\'s four shelves (S001 p.106), north of the bench line ("at the left", S001 p.105 caption text)' });
  if (sh) obstacles.push({ ...fp(sh.asset, sh.at.X, sh.at.Y, sh.rotZ, 0), tag: sh.id });
  place(gSouthB, BLOCK_ASSET, G.X, G.Y, 0, BENCH_TOP, { check: false, note: 'the inspector\'s block G on the centre line about 4.5 in from the west end, beyond the low end of the slide (S001 p.104 drawing); his clip\'s work point (crowd r35)' });
}

const gMotor: Group = { id: 'motor_bench', photo: ['R113', 'R114', 'R115'], confidence: 'low', state: 'AB', what: 'motor benches with cylinder blocks further south (motor assembly)', why: 'R113-R115: men at flat-top or pipe-frame benches with cylinder blocks in a row. Position estimated (row Y 111.5, west of the R006 elevator); photographs are May 1914, the same bench work assumed for Sept 1913 (low).' };
groups.push(gMotor);
benchRow(gMotor, 'prop.bg.bench_motor', [mid(530), mid(550)], 111.5, [2, 2], [2, 1], true);

// 2. Machine tools on the belt ends north of the line -----------------------------------
const gMach: Group = { id: 'machines', photo: ['R001', 'R038', 'R040', 'R118'], confidence: 'low', state: 'AB', what: 'generic machine tools (lathes, upright drills, millers) on the lower ends of the small belt drops north of the line, some with an operator', why: 'R001: dense shafting with rows of small pulleys and belts dropping to machines and benches beyond the line; R038, R040, R118: machine tools in close rows each driven by a flat belt from overhead. Machine types are generic period types (not identified); the department north of the transmission bay is Transmission Cover (S106 plan). One machine per belt end where it fits.' };
groups.push(gMach);
const TYPES = ['mach.bg.lathe', 'mach.bg.drill_press', 'mach.bg.miller'];
let beltsTotal = 0, beltsUsed = 0;
belts
  // within about 80 ft of the line (X 530-590, Y 151.5), not in the monorail aisles
  .filter((b) => b.Y > 155 && b.Y < 215 && Math.hypot(Math.max(0, 530 - b.X, b.X - 590), b.end.Y - 151.5) < 76 && !inAisle(b.end.X, b.end.Y))
  .sort((a, b) => a.Y - b.Y || a.X - b.X)
  .forEach((b, k) => {
    beltsTotal++;
    const rotZ = b.s > 0 ? 180 : 0;               // the machine body away from the shaft row
    const first = Math.floor(hash01(Math.round(b.X * 10), Math.round(b.Y), 11) * 3);
    for (let t = 0; t < 3; t++) {
      const asset = TYPES[(first + t) % 3];
      const so = man.get(asset).sockets_ft as Record<string, number[]>;
      const s = rot(so.belt[0], so.belt[1], rotZ);
      const X = b.end.X - s.x, Y = b.end.Y - s.y;
      const box = { ...fp(asset, X, Y, rotZ, 0.3), tag: `m${k}` };
      const o = obstacles.find((q) => q.tag !== b.tag && box.x0 < q.x1 && box.x1 > q.x0 && box.y0 < q.y1 && box.y1 > q.y0);
      if (o) continue;
      const op = rot(so.operator[0], so.operator[1], rotZ);
      const opBox = { x0: X + op.x - 0.8, x1: X + op.x + 0.8, y0: Y + op.y - 0.8, y1: Y + op.y + 0.8, tag: '' };
      const withMan = hash01(k, 17, 4) < 0.45 && !obstacles.some((q) => opBox.x0 < q.x1 && opBox.x1 > q.x0 && opBox.y0 < q.y1 && opBox.y1 > q.y0);
      obstacles.push(box);
      placements.push({ id: `bg.machines.${String(placements.filter((p) => p.group === 'machines').length + 1).padStart(2, '0')}`, asset, at: { X: r3(X), Y: r3(Y), Z: 0 }, rotZ, state: 'AB', simulated: false, photo: gMach.photo, confidence: 'low', group: 'machines', note: `driven by the belt drop at shaft (${r3(b.X)}, ${r3(b.Y)})` });
      // pass four (D021 item 3): every operator works (no idle man at a machine) and a drill or miller
      // with an operator has its work in it (socket "work" of the machine: on the table under the tool)
      if (withMan) {
        if (person(gMach, X + op.x, Y + op.y, rotZ + 180, 'work.generic.h35') && so.work) {
          const wk = rot(so.work[0], so.work[1], rotZ);
          const wip = asset === 'mach.bg.drill_press' ? 'prop.bg.wip.drill_jig' : 'prop.bg.wip.mill_work';
          placements.push({ id: `bg.machines.${String(placements.filter((p) => p.group === 'machines').length + 1).padStart(2, '0')}`, asset: wip, at: { X: r3(X + wk.x), Y: r3(Y + wk.y), Z: r3(so.work[2]) }, rotZ, state: 'AB', simulated: false, photo: gMach.photo, confidence: 'low', group: 'machines', note: `work in the ${asset.split('.').pop()} of ${men[men.length - 1].id} (illustrative)` });
        }
      }
      beltsUsed++;
      return;
    }
    skipped.push(`belt end (${r3(b.end.X)}, ${r3(b.end.Y)}): no machine fits`);
  });

// 3. State A second line: men (the line itself is in dressing_se.json) ---------------------
// Pass four (D022 item 4): the line stands at its photographed 27 in (prop.bg.line_pipe_27,
// two 20-ft sections from X 505 to 545 on Y 159.5, where the dressing had dress.line2a/b), the men use
// the 27 in clips, stand clear of it with their work on the deck, and the near-side troughs
// (prop.bg.trough_27) stand between them.
const gLine2: Group = { id: 'line2_men', photo: ['R001'], confidence: 'low', state: 'A', what: 'the second pipe line behind the magneto line at 27 in, with men at it, backs to the camera', why: 'R001 left: a second line of pipe construction behind the magneto line, parallel to it, at hip height (27 in, the same as the magneto rails in that photograph, D022 item 4), work heaped on its top, small parts low on its near side; a man in a jacket works at it with his back to the camera, another beyond him. Position as the former dressing placements dress.line2a/b (8 ft north of the line axis, X 505-545); work on it unidentified (illustrative).' };
groups.push(gLine2);
const L2_Y = 159.5;
const l2s = man.get('prop.bg.line_pipe_27').sockets_ft as Record<string, number[]>;
const L2_DECK = l2s.deck[2], L2_NEAR = L2_Y + l2s.nearRail[1];
// The line, its troughs and the work on it are State A static props: they live in dressing_se.json
// (dress.line2_*), because the background bake atlas takes state-tagged placements of one state only
// (light_pass.py, part bg: the B placements of R004/R006). Here the men are placed and the dressing is
// checked to carry each man's work at his clip's work point; a missing or moved piece fails the run
// and prints the entry to put into the dressing.
const dressAt = (asset: string, X: number, Y: number, Z: number) =>
  dressing.placements.find((q: any) => q.asset === asset && q.state === 'A' && Math.abs(q.at.X - X) < 0.01 && Math.abs(q.at.Y - Y) < 0.01 && Math.abs((q.at.Z ?? 0) - Z) < 0.01);
const missingL2: string[] = [];
for (const X of [505, 525]) if (!dressAt('prop.bg.line_pipe_27', X, L2_Y, 0)) missingL2.push(`line section at X ${X}`);
for (const X of [511.5, 519.5, 531]) {
  const clip = LINE27_CLIPS[Math.floor(hash01(Math.round(X), 7, 3) * LINE27_CLIPS.length)];
  // feet so that the work point lands 0.15 ft inside the near rail, on the deck
  const my = L2_NEAR + 0.15 - WORK_PT[clip][2] / FT;
  if (!person(gLine2, X, my, FACE_N, clip)) continue;
  const w = workPoint(X, my, FACE_N, clip);
  // pass 10: the piece by height (LINE2_WIP); rod parts lie with the pin away from the man (rotZ 0) so that
  // it rests on the 15.4 in deck (the pin is 0.17 ft on the man's side of the work point, the point 0.15 ft
  // inside the near rail)
  const wip = fitWork(clip, L2_DECK, LINE2_WIP);
  const wrz = wip === 'prop.bg.wip.rod_parts' ? FACE_N - 180 : FACE_N;
  const q = dressAt(wip, r3(w.X), r3(w.Y), r3(L2_DECK));
  if (!q || (q.rotZ ?? 0) !== wrz)
    missingL2.push(`work of ${men[men.length - 1].id}: {"asset": "${wip}", "at": {"X": ${r3(w.X)}, "Y": ${r3(w.Y)}, "Z": ${r3(L2_DECK)}}, "rotZ": ${wrz}}`);
}
if (missingL2.length) throw new Error(`dressing_se.json lacks the second line's pieces:\n${missingL2.join('\n')}`);

// 4. R004: static flywheel stock racks beyond the simulated finished racks (State B) --------
const gFly: Group = { id: 'flywheel_racks', photo: ['R004'], confidence: 'low', state: 'B', what: 'tall racks stacked with flywheels at the east end, north of the line', why: 'R004 right: racks stacked high with flywheels behind the drive end and one more beyond the right-hand column. The simulated finished racks (magneto_B.json, prop.rack.magneto_finished at Y 156) stay as they are; these static racks stand behind them and show no simulated quantity.' };
groups.push(gFly);
// Machinery pass 13 (R004 plate, hist_r11 / brief task 5): the plate's stacks of white flywheels stand on a rack seen
// broadside at x 0.65-0.88, top y 0.38, left of the heavy column at x 0.86-0.92 (model column (582.23, 161.5), u 0.899),
// and more stacks beyond that column at the right edge (x 0.96-1.0). Before, the racks stood end-on at X 583.5 and
// 591.6 (u 0.75-1.0, 17-25 ft) and read too near and too large. Now rack 1 broadside (rotZ 90) at X 580.3, Y 154.4-161.4
// (u 0.64-0.87, top v 0.355, 28 ft) and rack 2 broadside beyond the column at X 583.8, Y 161.8-168.8 (u 0.94-1.0).
// Load unchanged (the asset is in the background bake). check: false: the coarse line envelope covers X 580 to Y 157.2;
// the nearest line man (s14, north) stands at Y about 153.5 with his body to Y 154.25.
place(gFly, 'prop.bg.rack_flywheel', 580.3, 157.9, 90, 0, { check: false, note: 'R004 x 0.65-0.88 (machinery pass 13; before: 583.5, 158.75, rotZ 0)' });
place(gFly, 'prop.bg.rack_flywheel', 583.8, 165.3, 90, 0, { check: false, note: 'R004 right edge beyond the column (machinery pass 13; before: 591.6, 159.2, rotZ 0)' });
place(gFly, 'prop.bg.rack_flywheel', 597.0, 165.6, 0);

// 5. R006: chain elevator, the pipe line in front of it, the man at the pedal, heaps (B) ----
const gR006: Group = { id: 'r006_elevator', photo: ['R006'], confidence: 'low', state: 'B', period: 'post-B (mid/late 1914): S001 p.285; shown with State B as the nearest modelled state', what: 'inclined chain elevator with two gravity chutes, the pipe-frame line in front, a workman at the switch pedal, heaps beside the line', why: 'R006 upper (S001 p.285). Plant position unknown (conflict C1); placed relative to the matched camera world/cameras/R006.json (looking east and up from X 560, Y 111): the elevator rises to the north (left in the photo) and the chutes run north towards the motor lines (S001 p.285 text).' };
groups.push(gR006);
place(gR006, 'prop.line.pipe_bench_20ft', 571.0, 100.0, 90, 0, { note: 'the line in front of the workman (R006); asset of the dressing reused' });
place(gR006, 'mach.bg.chain_elevator', 577.0, 109.5, 0, 0, { check: false, note: 'foot 12 ft south of girder row Y 121.5 so the chutes clear it (asset notes)' });
obstacles.push({ x0: 575.2, x1: 578.8, y0: 108.0, y1: 140, tag: 'elevator' });
// pass four (D021 item 3): the man at the switch pedal stood idle; re-seated at the line on its
// west side (the trough is on the east side), working at a magneto flywheel on the line top. The
// transmission under the flywheel (98 lb unit, S001 p.285) is not modelled (illustrative).
{
  const clip = 'work.generic.h35', rz = 90;   // rotZ 90 faces plant +X
  const railW = 571.0 - 10 / 12;   // west rail of the 20 in wide pipe line (dressing pipeBench width)
  const fwR = 14.63 / 24;                                                          // flywheel radius (S311)
  const mx = 571.0 - fwR + 0.05 - WORK_PT[clip][2] / FT;
  if (person(gR006, mx, 110.5, rz, clip)) place(gR006, 'part.flywheel.lockwired16', 571.0, 110.5, 0, 34 / 12 + 1.9 / 24, { check: false, note: `work of ${men[men.length - 1].id}: a finished magneto flywheel on the line (rail top 34 in, dressing pipeBench); west rail at X ${r3(railW)}` });
}
place(gR006, 'prop.bg.pile_castings', 576.0, 103.0, 90);

// 6. Stock racks, piles, totes, barrels, trucks -------------------------------------------
const gStock: Group = { id: 'stock', photo: ['R002', 'R109', 'R114', 'R118', 'R041'], confidence: 'low', state: 'AB', what: 'stock racks, floor piles, tote stacks, barrels and hand trucks around the benches', why: 'R002 (stacked parts on shelves at the west end), R109 (barrels and boxes of parts on the floor of the motor-assembling department), R114/R118 (parts racks, pipe-frame racks), R041 (piled stock). Positions estimated.' };
groups.push(gStock);
place(gStock, 'prop.bg.rack_stock', 512.8, 126.0, 0);
place(gStock, 'prop.bg.rack_stock', 592.2, 122.6, 0);
place(gStock, 'prop.bg.rack_stock', 510.5, 166.5, 90);
place(gStock, 'prop.bg.pile_castings', 516.0, 139.0, 20);
place(gStock, 'prop.bg.pile_castings', 598.5, 112.5, 70);   // pass 7: moved from (606.5, 136), clear of the far piston bench (section 7a)
for (const [X, Y] of [[542.5, 131.0], [562.4, 132.0], [582.2, 131.2], [542.5, 170.6], [612.5, 168.0]] as [number, number][]) {
  const p = place(gStock, 'prop.box.tote', X, Y, hash01(X, Y, 1) * 20 - 10);
  if (p) for (let k = 1; k < 3; k++) place(gStock, 'prop.box.tote', X + 0.03 * k, Y, p.rotZ + (k % 2 ? 4 : -3), k * 0.667, { check: false });
}
for (const [X, Y] of [[523.5, 116.0], [521.5, 112.5], [561.8, 116.2], [597.5, 126.8]] as [number, number][]) place(gStock, 'prop.barrel.parts', X, Y, hash01(X, Y, 2) * 90);
for (const [X, Y, r] of [[566.0, 124.0, 30], [507.0, 136.0, 90], [604.0, 117.0, -20]] as [number, number, number][]) place(gStock, 'prop.truck.hand', X, Y, r);
place(gStock, 'prop.truck.platform', 540.0, 121.5 - 3.5, 0);
place(gStock, 'prop.crate.parts', 586.0, 112.0, 10);
place(gStock, 'prop.crate.parts', 586.1, 112.0, 13, 1.667, { check: false });

// 7. Far hall (environment pass 7; D025 item 3, docs/research/far_hall_evidence.md) ---------------
// From the edge of sections 1-6 to the boundaries the 20 Feb 1914 plan gives (S106 p.20): the John R
// building face at X 741, Craneway No. 1 at X 427-483 with the west half beyond, the Manchester wing
// at Y 30; north the fill stops at the depth the matched cameras reach (FAR_Y_MAX). Static pieces go
// to dressing_se.json (ids far.*, drawn as probe-lit instanced sets with distance LOD, no lightmap
// pages); the men join this layer (crowd far LOD, idle-safe clips) with their work in front of them
// (D021 item 3). Groups carry farHall: true (background.test.ts: the 80-ft rule of D014 does not
// apply to them; they must stay inside the shop and the craneway). Everything is illustrative unless
// a photograph or the plan says what stood there; machine types are generic (no plate resolves them).
// Thinning rule (stated in the group texts): beyond FAR_THIN_FT of the line centre one in two static
// pieces and overhead extras is dropped (deterministic hash), and men stand at one machine or stand
// in five instead of about one in two: at 40 m and more a piece is a few pixels in haze; the
// instanced sets keep their draw calls while their instance counts halve.
interface FarPl { id: string; asset: string; at: P; rotZ: number; state: State; photoRef: string[]; source: 'estimate'; reason: string }
const farPl: FarPl[] = [];
const FAR_C = { X: 562, Y: 151.5 };               // line centre (magneto_*.json axis Y 151.5, X 518-606)
const FAR_THIN_FT = 40 / FT;                      // 40 m (thin beyond 40 m), 131.2 ft
const FAR_Y_MAX = 262;                            // deepest floor point the matched cameras reach (R001/R112 frusta at about 150 ft)
const farD = (X: number, Y: number) => Math.hypot(X - FAR_C.X, Y - FAR_C.Y);
const thinned = (X: number, Y: number, salt: number) => farD(X, Y) > FAR_THIN_FT && hash01(Math.round(X * 10), Math.round(Y * 10), salt) < 0.5;
const farReason = (g: Group, extra = '') => `far hall (environment pass 7): see group ${g.id} in world/layout/background_se.json (what, why); illustrative, confidence ${g.confidence}${extra ? `; ${extra}` : ''}`;
const farPlace = (g: Group, asset: string, X: number, Y: number, rotZ: number, Z = 0, opts: { check?: boolean; thin?: boolean; note?: string; state?: State } = {}) => {
  if (!man.has(asset)) throw new Error(`asset ${asset} not in manifest`);
  if (opts.thin !== false && thinned(X, Y, 23)) return null;
  const pre = `${FAR_PREFIX}${g.id}.`;
  const id = `${pre}${String(farPl.filter((p) => p.id.startsWith(pre)).length + 1).padStart(2, '0')}`;
  if (opts.check !== false) {
    const b = { ...fp(asset, X, Y, rotZ), tag: id };
    const o = hit(b);
    if (o) {
      skipped.push(`${id} ${asset} at (${r3(X)}, ${r3(Y)}) hits ${o.tag}`);
      return null;
    }
    obstacles.push(b);
  }
  const p: FarPl = { id, asset, at: { X: r3(X), Y: r3(Y), Z: r3(Z) }, rotZ: r3(rotZ), state: opts.state ?? g.state, photoRef: g.photo, source: 'estimate', reason: farReason(g, opts.note) };
  farPl.push(p);
  return p;
};
const farGroup = (g: Group & { farHall: true }) => (groups.push(g), g);
const inFp = (x: number, y: number, f: { X: number[]; Y: number[] }) => x >= f.X[0] && x <= f.X[1] && y >= f.Y[0] && y <= f.Y[1];

// 7a. (environment pass env-pistonbench, D199 ruling 4) The bench that stood here, east of the South Bench on the row
// Y 131.5 (group far_piston_bench, six men), and the second and third benches of the row Y 143 (far_piston_bench_north
// at mid(590) and mid(610), five men) had no source as piston-and-rod benches: S001 names two benches for the whole
// job. Neither S001 (p.115: transmission-cover work "on flat-top metal tables" in the assembling room, no count or
// place; p.116: motor assembling "on separate benches" in October 1913, no count, crew or place) nor the 20 Feb 1914
// plan (S106 p.20) documents other bench work at these places with a count of men, so they are removed (D199: "an
// empty floor is better than an unsourced crowd"). The same holds for this row's benches at mid(530), mid(570) and
// mid(590) (section 1b). docs/research/env_pistonbench.md section 3.

vacate('far_piston_bench mid(610)', mid(610), 131.5, oldMen(3, 3));
// far_piston_bench_north at mid(590) did not fit before (it hit the dressing's parts stock); at mid(610) the north side's
// first man was refused by R004
vacate('far_piston_bench_north mid(610)', mid(610), 143, oldMen(3, 3, [0]));

// 7a2. The North Bench (environment pass 10, D033 item 3; environment pass env-pistonbench, D199): the bench of the row
// Y 143 at mid(570), in both states, with its crew per state as the South Bench (section 1b).
const gFarPistonN = farGroup({ id: 'far_piston_bench_north', photo: ['R110', 'R111', 'R112'], confidence: 'low', state: 'AB', farHall: true, what: 'the North Bench for piston-and-rod assembling (S001 p.107), 14 x 4 ft, in both states, and its State B crew (new style): 3 assemblers on each side facing each other at the vises 2.5, 7.5 and 12.5 ft from the inspector\'s (west) end (State A crew: far_piston_bench_north_old; inspector, shelves, block, slide and lamp: north_piston_bench; vises: piston_vises)', why: `${PB_WHY} Bench place (X 572.31, Y 143, mid-bay between the column lines) is an estimate (environment pass 10), confidence low: it stands in the plan\'s TRANSMISSION ASSEMBLY bay (S106 p.20, Y 133-170), which the model counts to the same assembling department as the motor-assembly bay (D199 ruling 6, conflict P2). Men stand 0.95 ft beside their vises (section 1).` });
const gFarPistonNOld = farGroup({ id: 'far_piston_bench_north_old', photo: ['R110', 'R111', 'R112'], confidence: 'low', state: 'A', farHall: true, what: `the crew of the North Bench (far_piston_bench_north) ${OLD_WHAT}`, why: `${OLD_WHY} Estimate, low.` });
{
  const X = mid(570), Y = 143;
  if (!farPlace(gFarPistonN, PB_ASSET, X, Y, 0, 0, { thin: false })) throw new Error('section 7a2: the North Bench does not fit');
  placeVises(X, Y, PB.oldViseX, 'A');
  placeVises(X, Y, PB.newViseX, 'B');
  const putIn = (g: Group, state: State) => (asset: string, wx: number, wy: number, rz: number, note: string) => { farPlace(g, asset, wx, wy, rz, BENCH_TOP, { check: false, thin: false, note, state }); };
  // State B: ids 01-03 (north side) and 04-06 (south side), the ids and clips of this bench's men before (bench i = 0)
  pistonCrew(gFarPistonN, X, Y, PB.newViseX, 'B', 1, 4, 90, putIn(gFarPistonN, 'B'));
  // State A: group far_piston_bench_north_old, ids 01-07 (north side) and 08-14 (south side)
  pistonCrew(gFarPistonNOld, X, Y, PB.oldViseX, 'A', 1, 8, 320, putIn(gFarPistonNOld, 'A'));
}

// 7b. Motor benches and parts racks south of the piston row (R110 far right; motor assembly on the plan).
const gFarMotor = farGroup({ id: 'far_motor_bench', photo: ['R110', 'R113', 'R114'], confidence: 'low', state: 'AB', farHall: true, what: 'a second row of motor benches with cylinder blocks (Y 91.5) and a line of parts racks between the rows, one man at each bench', why: 'R110 far right (south of the subject bench, bearings -26 to -16 deg, about 40-80 ft): rows of short horizontal highlights, parts in racks or machines (far_hall_evidence.md); the plan puts Motor Assembly at X 484-627, Y 62-133 (S106 p.20). Bench form from R113/R114 (as section 1, motor_bench); bench row Y 91.5 mid-bay between girder rows 81.5 and 101.5, rack line Y 105.7 (estimates).' });
[mid(530), mid(550), mid(570), mid(590), mid(610)].forEach((X, i) => {
  const Y = 91.5;
  if (!farPlace(gFarMotor, 'prop.bg.bench_motor', X, Y, 0)) return;
  for (const dx of [-4.5, 0, 4.5]) farPlace(gFarMotor, 'prop.bg.wip.cylinder_block', X + dx, Y, hash01(i, dx, 15) < 0.5 ? 0 : 180, 35 / 12, { check: false, thin: false });
  const clip = clipFor(80 + i, 3);
  const my = Y - 2.03 - STAND;   // bench_motor half depth 2.03 ft (manifest footprint)
  if (!person(gFarMotor, X + 2.2, my, FACE_N, clip)) return;
  const w = workPoint(X + 2.2, my, FACE_N, clip);
  farPlace(gFarMotor, fitWork(clip, BENCH_TOP, MOTOR_WIP), w.X, w.Y, FACE_N, 35 / 12, { check: false, thin: false, note: `work of ${men[men.length - 1].id} (${clip})` });
});
for (const X of [585.5, 596, 606.5, 617]) farPlace(gFarMotor, 'prop.bg.rack_stock', X, 105.7, 0);

// 7c. Block Test: electric motor-testing blocks (environment pass 8; pass 7 had belted bench stand-ins).
const gTest = farGroup({ id: 'far_block_test', photo: ['R033', 'R080'], confidence: 'low', state: 'AB', farHall: true, what: 'motor-testing blocks (mach.bg.motor_test_block) in rows across the plan\'s Block Test, an attendant at some', why: 'S106 p.20 (20 Feb 1914) puts Block Test at X 627-691, Y 62-160, between the magneto line and the John R building. S001 pp.130-132 (leaves 153-155; plate p.130 = R033, spring 1914): each motor is run in on a testing block, driven by a direct-current electric motor coupled direct to it, instruments on a board; no belt. R080 (post-B): rows of test stands. Rows mid-bay between the girder rows (Y 71.5-151.5), four blocks per row at a 14-ft pitch (X 634-676): count and spacing are estimates; State A use is not confirmed by a 1913 source (asset note).' });
const TB = { op: [1.8, -2.35] };   // mach.bg.motor_test_block sockets_ft (manifest): operator at local (1.8, -2.35, 0), on local -Y
[71.5, 91.5, 111.5, 131.5, 151.5].forEach((Y, r) => [634, 648, 662, 676].forEach((X, c) => {
  if (!farPlace(gTest, 'mach.bg.motor_test_block', X, Y, 0)) return;
  if (hash01(r * 7 + c, 31, 4) < (farD(X, Y) > FAR_THIN_FT ? 0.2 : 0.45)) {
    const clip = 'work.generic.h35';
    person(gTest, X + TB.op[0], Y + TB.op[1], FACE_N, clip);   // at the operator socket, facing the block (local +Y)
  }
}));

// 7d. Machine tools on every belt end the sections above left empty, to the depth the cameras reach.
const gFarMach = farGroup({ id: 'far_machines', photo: ['R001', 'R038', 'R040', 'R112'], confidence: 'low', state: 'AB', farHall: true, what: 'generic machine tools on the lower ends of the small belt drops north of the line and under the countershafts of the machining departments, beyond section 2, some with an operator; a tote stack beside about one in four', why: 'R112 (S001 p.107 lower): rows of countershafts with flat and cone pulleys at 7-13 ft, 20-50 ft beyond the bench; R001: belts dropping to machines beyond the line; R038/R040: machine tools in close rows, each belt-driven from overhead. The plan (S106 p.20) puts Transmission Cover, Differential Gears, Cylinder Machining and the piston departments here. One machine per belt end where it fits, as section 2; types generic, not identified.' });
const usedBelts = new Set(placements.filter((p) => p.group === 'machines' && p.note).map((p) => p.note));
const farEnds: { X: number; Y: number; s: number; tag: string }[] = [];
for (const b of belts) if (!usedBelts.has(`driven by the belt drop at shaft (${r3(b.X)}, ${r3(b.Y)})`)) farEnds.push({ X: b.end.X, Y: b.end.Y, s: b.s, tag: b.tag });
const csAll = (dress.byState.AB["mach.shafting.countershaft"] ?? []) as Instance[];
const CS_END = { x: 4.5 / 2 - 1.1, y: 1.0 };   // dressing countershaft: machine pulley at (length/2 - 1.1, +1.0) ft, 4 ft up (build_env.py countershaft, dimensions.countershaft.length 4.5 ft)
csAll.forEach((c, i) => {   // pass 8: Block Test has no countershafts any more (dressing_se.json rules.countershafts.departments_pass8)
  const tag = `cs${i}`;
  obstacles.push({ x0: c.X + CS_END.x - 0.4, x1: c.X + CS_END.x + 0.4, y0: c.Y + CS_END.y - 0.3, y1: c.Y + CS_END.y + 0.3, tag });
  farEnds.push({ X: c.X + CS_END.x, Y: c.Y + CS_END.y, s: 1, tag });
});
farEnds
  .filter((e) => e.Y < FAR_Y_MAX && e.X > 486 && e.X < 738 && !inAisle(e.X, e.Y))
  .sort((a, b) => a.Y - b.Y || a.X - b.X)
  .forEach((e, k) => {
    if (thinned(e.X, e.Y, 29)) return;
    const rotZ = e.s > 0 ? 180 : 0;
    const first = Math.floor(hash01(Math.round(e.X * 10), Math.round(e.Y), 13) * 3);
    for (let t = 0; t < 3; t++) {
      const asset = TYPES[(first + t) % 3];
      const so = man.get(asset).sockets_ft as Record<string, number[]>;
      const s = rot(so.belt[0], so.belt[1], rotZ);
      const X = e.X - s.x, Y = e.Y - s.y;
      const box = { ...fp(asset, X, Y, rotZ, 0.3), tag: `fm${k}` };
      if (obstacles.find((q) => q.tag !== e.tag && box.x0 < q.x1 && box.x1 > q.x0 && box.y0 < q.y1 && box.y1 > q.y0)) continue;
      const op = rot(so.operator[0], so.operator[1], rotZ);
      const opBox = { x0: X + op.x - 0.8, x1: X + op.x + 0.8, y0: Y + op.y - 0.8, y1: Y + op.y + 0.8 };
      const pMan = farD(X, Y) > FAR_THIN_FT ? 0.2 : 0.45;
      const withMan = hash01(k, 41, 4) < pMan && !obstacles.some((q) => opBox.x0 < q.x1 && opBox.x1 > q.x0 && opBox.y0 < q.y1 && opBox.y1 > q.y0);
      obstacles.push(box);
      farPlace(gFarMach, asset, X, Y, rotZ, 0, { check: false, thin: false, note: `driven by the belt end at (${r3(e.X)}, ${r3(e.Y)})` });
      if (withMan) {
        if (person(gFarMach, X + op.x, Y + op.y, rotZ + 180, 'work.generic.h35') && so.work) {
          const wk = rot(so.work[0], so.work[1], rotZ);
          farPlace(gFarMach, asset === 'mach.bg.drill_press' ? 'prop.bg.wip.drill_jig' : 'prop.bg.wip.mill_work', X + wk.x, Y + wk.y, rotZ, so.work[2], { check: false, thin: false, note: `work in the machine of ${men[men.length - 1].id}` });
        }
      }
      // floor stock beside about one machine in four: a tote stack (R109, R114)
      if (hash01(k, 43, 2) < 0.25) {
        const side = rot(3.2, -2.9, rotZ);
        const tp = farPlace(gFarMach, 'prop.box.tote', X + side.x, Y + side.y, rotZ + 8, 0, { thin: false, note: 'tote stack beside the machine (R109, R114)' });
        if (tp) farPlace(gFarMach, 'prop.box.tote', X + side.x + 0.02, Y + side.y, rotZ + 4, 0.667, { check: false, thin: false });
      }
      return;
    }
    skipped.push(`far belt end (${r3(e.X)}, ${r3(e.Y)}): no machine fits`);
  });

// 7e. Craneway No. 1: stock piled in rows either side of the siding (the west boundary seen from the line).
const gCw = farGroup({ id: 'far_craneway_stock', photo: ['R041', 'R076'], confidence: 'low', state: 'AB', farHall: true, what: 'stock piled in rows along both sides of the railway siding in Craneway No. 1 (castings, crates, barrels, racks), no men', why: 'S106 p.20: Craneway No. 1 (X 427-483) bounds the south-east block on the west and is open to it (no wall on the plan); S001 p.37: the craneway covers a railway siding. R041 (S001 p.419, 1914): stock piled in neat rows on the craneway floor; R076 (post-B): piles of rough stock, bars, castings, crates and barrels along a central aisle. Rows 10.5 ft either side of the siding axis X 455 (plant.json), every 12 ft from Y 52 to 250 (estimates), clear of the craneway columns.' });
{
  const kinds = ['prop.bg.pile_castings', 'prop.crate.parts', 'prop.bg.pile_castings', 'prop.barrel.parts', 'prop.bg.rack_stock'];
  for (let Y = 52; Y <= 250; Y += 12) for (const X of [444.5, 465.5]) {
    const asset = kinds[Math.floor(hash01(Math.round(Y), Math.round(X), 51) * kinds.length)];
    const r = asset === 'prop.bg.rack_stock' ? 90 : Math.round(hash01(Y, X, 52) * 40 - 20);
    const p = farPlace(gCw, asset, X, Y, r);
    if (p && asset === 'prop.crate.parts') farPlace(gCw, asset, X + 0.05, Y, r + 3, 1.667, { check: false, thin: false });
  }
}
// West end of the line bay, at the craneway opening: shelving with stacked parts across the bay, so the
// view west along the line (R004) closes on stock in front of the craneway rather than on the craneway.
const gWest = farGroup({ id: 'far_west_stock', photo: ['R002', 'R041'], confidence: 'low', state: 'AB', farHall: true, what: 'a row of parts shelving (prop.bg.rack_stock) along X 492, across the line bay (Y 110-176 where free; the belt-driven machines of section 2 take the north part) between the craneway column line X 483 and the line\'s west end, with crate stacks between', why: 'R002 (S001 p.109, West End of Flywheel-Magneto Assembling Line, 1914): stacked parts on shelves at the west end (as bg.stock.03); R041: stock in neat rows at the craneway. R004 (looking west along the line) closes at about 30-80 ft and does not show Craneway No. 1 at 125 ft (far_hall_evidence.md R004). Row position X 492 (9 ft east of the craneway columns), Y 110-176, 9-ft pitch (estimates, low).' });
for (let Y = 110; Y <= 176; Y += 9) {
  if (!farPlace(gWest, 'prop.bg.rack_stock', 492, Y, 90, 0, { thin: false })) continue;
  if (hash01(Math.round(Y * 10), 61) < 0.5) {
    const c = farPlace(gWest, 'prop.crate.parts', 495.5, Y + 4.3, 90, 0, { thin: false });
    if (c) farPlace(gWest, 'prop.crate.parts', 495.55, Y + 4.3, 93, 1.667, { check: false, thin: false });
  }
}

// 7f. Overhead extras: hung pipe runs continued east on the line's south girder row (R004 E-W members,
// R111 a long horizontal at 8-10 ft), drop cords over the far benches and stands (R001 thin verticals).
const gOver = farGroup({ id: 'far_overhead', photo: ['R004', 'R111', 'R001'], confidence: 'low', state: 'AB', farHall: true, what: 'hung pipe runs continued east along girder row Y 141.5 to the John R wall; drop cords over the far benches and test stands', why: 'R004 (S001 p.110 lower): at least 6 to 8 parallel E-W round members at about 8-10 ft over the south half of the line, converging on its vanishing point; R111 (S001 p.107 upper): a long bright horizontal 8-10 ft high at 20-40 ft east of the bench; R001: 8 to 10 thin verticals (belts or lamp cords) per frame. Pipe run asset and height as dress.pipe01-06 (dimensions.pipeHung); cords as dress.cord01 (dimensions.dropCord). Thinned beyond 40 m like the floor.' });
for (let X = 623; X < 741 - 1; X += 20) farPlace(gOver, 'env.shop.pipe_hung.20ft', X, 141.5, 0, 0, { check: false });
// env-pistonbench (D199): the cords of the piston-bench rows stay as main 7f7714fe placed them (same ids, places and
// states), because the drop cords are instances of the environment build (env.bldg.shop_se.glb holds the instance
// count) and of its lightmap atlas: changing them needs an env rebuild and an inst re-bake, outside this pass. Two of
// them (X 609) now hang over the floor of the removed benches, and the North Bench's cord stays State B. Queued for
// the next env build.
for (const [X, Y, st] of [[609, 132, 'AB'], [mid(570) - 3, 143.5, 'B'], [609, 143.5, 'B']] as [number, number, State][]) {
  const c = farPlace(gOver, 'env.shop.drop_cord', X, Y, 0, 0, { check: false });
  if (c) c.state = st;
}
for (const p of farPl.filter((q) => q.asset === 'prop.bg.bench_flat' || q.asset === 'prop.bg.bench_motor' || q.asset === 'mach.bg.motor_test_block')) {
  const c = farPlace(gOver, 'env.shop.drop_cord', p.at.X - 3, p.at.Y + 0.5, 0, 0, { check: false });
  if (c) c.state = p.state;   // a cord over a one-state bench stands in that state only (pass 10)
}

// 8. Bench loads (machinery pass 6, 7; rebuilt in machinery pass 11: QA round 10 N9 machinery item 1, "the bench
// in the centre is a grid of identical cylinders"). prop.bg.bench_flat no longer carries its two rows; every
// piston-and-rod bench (sections 1b, 7a2: the two benches since env-pistonbench) gets two seeded, irregular runs of loads along its centre: standing
// clusters (prop.bg.wip.piston_rod_block), lying piles with a brace on top (prop.bg.wip.pr_pile) and tangles of
// loose rods (prop.bg.wip.rod_heap), each with its own turn (end for end and +-20 deg), its own offset across the
// bench and its own gap (from slightly overlapping to 0.45 ft), now and then an empty stretch, and now and then
// a tote box of finished assemblies (prop.bg.tote_assemblies; R111: a pale open box on the bench; the bench's two fixed boxes are
// gone with the rows). The band they use is |local Y| <= 1.3 ft: the men's work pieces lie at |Y| 1.65-1.85 ft
// and the vises at the edges. No obstacles (on the bench top): no earlier id or obstacle changes. Not on the north bench (R001 shows its men, not its top).
const LOAD_WHY = 'R110 (S001 p.105, "South bench, looking east"), plate crop of world/cameras/R110.json, u 350-550, v 125-498: assemblies standing on their crowns with the rods up and leaning, packed in clusters along the bench centre, others lying, in runs of unequal length; R111 (S001 p.107 upper, u 100-350, v 225-440): parts and assemblies crowding the top beside a pale open box; R112 (S001 p.107 lower, u 150-440, v 240-440): at the near end a jumble of assemblies lying among loose parts, heaps of unequal height. Kinds, counts, turns, offsets and gaps are seeded estimates (make_background.ts section 8); the pieces are those of S001 pp.105-109 (pistons, rods, pins; brace and open wrench).';
const gLoad: Group = { id: 'bench_load', photo: ['R110', 'R111', 'R112'], confidence: 'low', state: 'B', what: 'lying piles of piston-and-rod assemblies with a brace left on top (prop.bg.wip.pr_pile) among the bench-top loads of section 8 (machinery pass 11)', why: `${LOAD_WHY} State B: the lying piles are the jumble of R112, a spring-1914 plate; no State A photograph shows a bench top. Estimate, low.` };
const gLoadAB: Group = { id: 'bench_load_ab', photo: ['R110', 'R111', 'R112'], confidence: 'low', state: 'A', what: 'State A since machinery pass mach-blockg (D202 ruling 2; the State B tops are seeded from S001\'s text in section 21): standing clusters of piston-and-rod assemblies (prop.bg.wip.piston_rod_block) and tangles of loose rods (prop.bg.wip.rod_heap) along the centre of every piston-and-rod bench (machinery pass 11; they replace the two regular rows the bench asset carried in both states)', why: `${LOAD_WHY} Both states: in September 1913 the same assemblies were put together at the same benches by more men, one man doing the whole (S001 p.105: 28 men less than two months before, with no change in the tools used), so the bench tops carried the same pieces; no State A photograph shows a bench top. Machinery pass mach-blockg (D202 ruling 2): State A only; the State B tops follow S001's part supply (section 21, group bench_supply), not the plates. Estimate, low.` };
// Machinery pass mach-blockg (D202 ruling 2): the State B bench tops are no longer seeded from the plates. The walk
// below runs as before (same seeds, same places), but its loads are drawn in State A only and the State B piles
// (gLoad) are not drawn at all; the places they took are kept in GHOST_B, so that the State A walk of section 19 meets
// them as before and the State A top does not change. Section 21 seeds the State B tops from S001's text.
/** Plan places (not drawn) of State B bench-top pieces of the layout before mach-blockg, for section 19's walk. */
const GHOST_B: { asset: string; X: number; Y: number; rotZ: number }[] = [];
// Machinery pass 12: the State B benches of section 7a2 (far_piston_bench_north) took their standing clusters, rod
// tangles and totes from the AB group, so in State A those loads stood in the air where no bench is. They now go
// to a State B group of their own; those benches come last in pistonBenches, so no earlier id changes.
groups.push(gLoadAB);   // mach-blockg: gLoad (State B) draws nothing, so it is not listed
// the two benches (section 1b, 7a2): the inspector's (west) end stays clear of the seeded loads for 1.5 ft (before
// env-pistonbench only the North Bench's did; the South Bench now has its inspector, block and jig there too)
const isInspectorEnd = (_b: { id: string; at: P }) => true;
const pistonBenches = [
  ...placements.filter((p) => p.group === 'piston_bench' && p.asset === PB_ASSET),
  ...farPl.filter((p) => p.id.startsWith(`${FAR_PREFIX}far_piston_bench_north.`) && p.asset === PB_ASSET),
];
if (pistonBenches.length !== 2) throw new Error(`section 8: ${pistonBenches.length} piston-and-rod benches, S001 names two`);
/** Half extents (ft) along plant X and Y of an asset turned by rotZ, and the offset of its box centre (manifest footprint). */
const halfExt = (asset: string, rotZ: number) => {
  const b = fp(asset, 0, 0, rotZ, 0);
  return { hx: (b.x1 - b.x0) / 2, hy: (b.y1 - b.y0) / 2, cx: (b.x0 + b.x1) / 2, cy: (b.y0 + b.y1) / 2 };
};
{
  const KINDS: [string, number, Group][] = [['prop.bg.wip.piston_rod_block', 0.38, gLoadAB], ['prop.bg.wip.pr_pile', 0.27, gLoad], ['prop.bg.wip.rod_heap', 0.23, gLoadAB], ['prop.bg.tote_assemblies', 0.12, gLoadAB]];
  const BAND = 1.3, END = 6.55;
  for (const b of pistonBenches) {
    if (Math.abs(b.rotZ) > 1e-6) throw new Error(`bench ${b.id} is turned; bench loads assume rotZ 0`);
    let n = 0;
    for (const lane of [-1, 1]) {
    const h = (k: number, salt: number) => hash01(Math.round(b.at.X * 10), Math.round(b.at.Y * 10), k * 31 + salt + (lane > 0 ? 5000 : 0));
    let x = -END + (isInspectorEnd(b) ? 1.5 : 0) + h(0, 1) * 0.9, k = 0;
    while (k < 40) {
      k++;
      if (h(k, 2) < 0.2) { x += 0.5 + h(k, 3) * 0.8; continue; }   // an empty stretch
      const u = h(k, 4);
      let acc = 0, pick = KINDS[KINDS.length - 1];
      for (const kd of KINDS) if (u < (acc += kd[1])) { pick = kd; break; }
      const [asset, , g0] = pick;
      const g = g0;   // env-pistonbench: both benches stand in both states (the State B group bench_load_nb is gone)
      const rotZ = (h(k, 5) < 0.5 ? 0 : 180) + (h(k, 6) - 0.5) * 40;
      const e = halfExt(asset, rotZ);
      const lx = x + e.hx;
      if (lx + e.hx > END) break;
      // two lanes along the bench, each item a little off its lane; neighbours across the lanes may touch
      const ly = Math.max(-BAND + e.hy, Math.min(BAND - e.hy, lane * 0.62 + (h(k, 8) - 0.5) * 0.3));
      n++;
      // machinery pass mach-slide: a load under the State B work-slide (plan box within 0.05 ft of the slide's, and its
      // top less than 0.1 ft under the slide's underside anywhere over it) is drawn in State A only (no slide there,
      // S001 p.106) if it belongs to both states, and not at all if it is a State B load; the walk goes on as before,
      // so the State A top is unchanged
      const bx = fp(asset, lx - e.cx, ly - e.cy, rotZ, 0);
      const zs = [bx.x0, bx.x1].map((xx) => slideUnderside(Math.max(PB.slideX - 7, Math.min(PB.slideX + 7, xx))) ?? Infinity);
      const top = (man.get(asset)?.height_ft as number | undefined) ?? man.get(asset).bbox_m.max[1] / 0.3048;
      const underSlide = bx.x1 > PB.slideX - 7 - 0.05 && bx.x0 < PB.slideX + 7 + 0.05 && bx.y1 > PB.slideY - SLIDE_HALF_W - 0.05 && bx.y0 < PB.slideY + SLIDE_HALF_W + 0.05 && top > Math.min(...zs) - 0.1;
      // mach-blockg: every drawn load is State A (group bench_load_ab); a State B pile is not drawn, and its place, as the
      // layout before that pass drew it (not under the slide), goes to GHOST_B
      if (g === gLoad) { if (!underSlide) GHOST_B.push({ asset, X: r3(b.at.X + lx - e.cx), Y: r3(b.at.Y + ly - e.cy), rotZ: r3(rotZ) }); }
      else place(g, asset, b.at.X + lx - e.cx, b.at.Y + ly - e.cy, rotZ, BENCH_TOP, { check: false, note: `on ${b.id}, load ${n} (seeded)` });
      x = lx + e.hx + (h(k, 9) * 0.5 - 0.05);
    }
    }
  }
}

// 9. Hung shafts and the R112 duct over the motor-assembly bays (machinery pass 8; QA round 09: overhead
// density 1.4-1.5 short; D048 item 7). Last section, own group and ids: no earlier id or obstacle changes.
// Dimensions: dressing_se.json dimensions.jackShaft and .duct (estimates with reasons). Per girder row of the
// motor-assembly bays (81.5-141.5), a lighter shaft on the roof-frame line just south of it (frames every
// 9.963 ft from the block's south edge, instances.ts tile transform), one segment per tooth fully inside the
// department's X range; 2-4 pulleys (14/24 in) per segment on slots clear of the two hangers; one belt drive
// from the line shaft per run (on the row next to the line one per segment); belts from the 14-in pulleys only where a machine stands on the belt end.
// Machinery pass 9 (D051 item 1): the pass-8 rule that nothing may enter the frame of R108 is withdrawn; R108 is
// measured, not protected (the frustum filter and its drop count are removed).
const gHung = farGroup({ id: 'far_hung_shafting', photo: ['R004', 'R110', 'R111', 'R112', 'R113'], confidence: 'low', state: 'AB', farHall: true, what: 'a lighter shaft hung from the roof-frame chords beside each girder-row line shaft over the motor-assembly bays (Y 79.8-139.6, X 483-622), with 14- and 24-in pulleys, a belt drive from the line shaft, belts down to drills and small machines between the benches (some with an operator); and the sheet-metal duct across the top of R112 (Y 136, X 594-634)', why: 'R004 (S001 p.110 lower; far_hall_evidence.md): at least 6 to 8 parallel E-W round members, line shafts and pipes, about Y 134-145 south of the line; R110-R112 (S001 pp.105, 107): dense shafting and small pulleys over the piston-and-rod department, and in R112 a large pale horizontal duct across the top of the frame; R113 (S001 p.118): overhead belts and a vertical drill beside a motor bench. Shafts on the frame lines next to the girder rows (the chords carry the hangers); counts, sizes, heights and machine positions are estimates (dressing_se.json dimensions.jackShaft, .duct). Machinery pass 9: the pass-8 exclusion of the frame of R108 is withdrawn (D051 item 1). Estimate, low.' });
{
  const D = dressing.dimensions;
  const ftOf = (v: any) => (v.ft ?? 0) + (v.in ?? 0) / 12;
  const JZ = ftOf(D.jackShaft.height);
  const SHAFT_Z0 = 8.25;                               // line-shaft height (plant.json lineShafting.layout.shaftHeight)
  if (Math.abs(ftOf(plant.structure['bldg.shop'].lineShafting.layout.shaftHeight) - SHAFT_Z0) > 1e-9) throw new Error('line-shaft height changed: rebuild mach.bg.belt_jack');
  const dZ = JZ - SHAFT_Z0;                            // raise of the reused shafting pulleys (axis at the line-shaft height)
  const OFF = ftOf(D.jackShaft.beltOffset);
  const [nMin, nMax] = D.jackShaft.perSegment as [number, number];
  const se = plant.structure['bldg.shop'].blocks.find((b: any) => b.id === 'se');
  const tooth = (se.X[1] - se.X[0]) / Math.round((se.X[1] - se.X[0]) / 20);
  const frame = (se.Y[1] - se.Y[0]) / Math.round((se.Y[1] - se.Y[0]) / 20) / 2;
  const hungPlace = (asset: string, X: number, Y: number, rotZ: number, Z: number, _pts: [number, number, number][], note: string) =>
    farPlace(gHung, asset, X, Y, rotZ, Z, { check: false, thin: false, note });
  // the duct (one placement; its run is dressing_se.json dimensions.duct.run)
  const du = D.duct.run, duZ = ftOf(D.duct.centreHeight);
  hungPlace('mach.bg.duct_run', du.X[0], du.Y, 0, 0, [[du.X[0], du.Y, duZ], [(du.X[0] + du.X[1]) / 2, du.Y, duZ], [du.X[1], du.Y, duZ], [du.X[1], du.Y, 18]], `duct of R112, X ${du.X[0]}-${du.X[1]} on Y ${du.Y} (dimensions.duct)`);
  const motor = plant.departments.find((d: any) => d.id === 'bldg.shop.motor_assembly').footprint;
  const rows: number[] = [];
  for (let y = plant.structure['bldg.shop'].columnGrid.se.rowStart; y <= 141.5 + 1e-9; y += plant.structure['bldg.shop'].columnGrid.se.rowPitch) if (y > motor.Y[0] + 10) rows.push(y);   // 81.5 ... 141.5
  const SLOTS = [1.5, 3.5, 7.6, 10.0, 12.4, 17.2];      // local ft from the west valley; hangers at 5 and 15, drive pulley at 6.4
  const DRIVE = 6.4;
  rows.forEach((row, j) => {
    const Yf = se.Y[0] + Math.floor((row - 0.5 - se.Y[0]) / frame) * frame;   // frame line just south of the row
    const segs: number[] = [];
    for (let x = se.X[0]; x + tooth <= motor.X[1] + 1e-9; x += tooth) {
      // clear of the R006 chain elevator and its chutes (background group r006_elevator, X 575.2-578.8, Y 108-140, head 11.9 ft)
      if (x < 579.5 && x + tooth > 574.5 && Yf > 107 && Yf < 141) continue;
      segs.push(x);
    }
    // the row next to the line (141.5): every segment is a separate section with its own drive belt (the
    // overhead R111/R112 look through), elsewhere one drive per run; next to the line no machine stands west
    // of X 603 (behind the subject benches of R111/R112 the plates show men, not machines)
    const lineRow = row === rows[rows.length - 1];
    const driveSeg = segs[Math.floor(hash01(j, 71) * segs.length)];
    for (const x of segs) {
      if (!hungPlace('mach.bg.shaft_hung.20ft', x, Yf, 0, 0, [[x, Yf, JZ], [x + tooth / 2, Yf, JZ], [x + tooth, Yf, JZ]], `hung shaft segment beside the line shaft on girder row ${row}, frame line Y ${r3(Yf)}`)) continue;
      // the drive is placed whole or not at all (a belt always ends on both its pulleys)
      if (x === driveSeg || lineRow) {
        const px = x + DRIVE;
        hungPlace('mach.shafting.pulley.d24', px, Yf, 0, dZ, [[px, Yf, JZ]], 'drive pulley on the hung shaft');
        hungPlace('mach.shafting.pulley.d24', px, row, 0, 0, [[px, row, SHAFT_Z0]], `drive pulley on the line shaft of girder row ${row}`);
        hungPlace('mach.bg.belt_jack', px, Yf, 0, 0, [[px, Yf, JZ], [px, row, SHAFT_Z0]], `belt drive of the hung shaft from the line shaft on girder row ${row}`);
      }
      const n = nMin + Math.floor(hash01(Math.round(x * 10), j, 73) * (nMax - nMin + 1));
      const start = Math.floor(hash01(Math.round(x * 10), j, 74) * SLOTS.length);
      for (let k = 0; k < n; k++) {
        const s = SLOTS[(start + k * 2) % SLOTS.length];
        const px = x + s;
        const big = hash01(Math.round(px * 10), j, 75) < 0.3;
        if (!hungPlace(big ? 'mach.shafting.pulley.d24' : 'mach.shafting.pulley.d14', px, Yf, 0, dZ, [[px, Yf, JZ]], `pulley on the hung shaft (frame line Y ${r3(Yf)})`)) continue;
        if (big) continue;
        // belt to the south (rotZ 180: the asset's +Y offset turns to plant -Y), only with a machine on its end
        if (lineRow && px < 603) continue;
        const end = { X: px, Y: Yf - OFF };
        const first = Math.floor(hash01(Math.round(px * 10), j, 76) * 3);
        for (let t = 0; t < 3; t++) {
          const asset = TYPES[(first + t) % 3];
          const so = man.get(asset).sockets_ft as Record<string, number[]>;
          const sk = rot(so.belt[0], so.belt[1], 0);
          const MX = end.X - sk.x, MY = end.Y - sk.y;
          const box = { ...fp(asset, MX, MY, 0, 0.3), tag: `hm${j}.${r3(px)}` };
          if (obstacles.find((q) => box.x0 < q.x1 && box.x1 > q.x0 && box.y0 < q.y1 && box.y1 > q.y0)) continue;
          if (inAisle(MX, MY)) continue;
          const op = rot(so.operator[0], so.operator[1], 0);
          const opBox = { x0: MX + op.x - 0.8, x1: MX + op.x + 0.8, y0: MY + op.y - 0.8, y1: MY + op.y + 0.8 };
          const withMan = hash01(Math.round(px * 10), j, 77) < 0.45 && !obstacles.some((q) => opBox.x0 < q.x1 && opBox.x1 > q.x0 && opBox.y0 < q.y1 && opBox.y1 > q.y0);
          obstacles.push(box);
          obstacles.push({ x0: px - 0.4, x1: px + 0.4, y0: end.Y - 0.3, y1: Yf + 0.3, tag: `hb${j}.${r3(px)}` });
          hungPlace('mach.bg.belt_drop_hung', px, Yf, 180, 0, [], `belt from the hung shaft (frame line Y ${r3(Yf)}) to the ${asset.split('.').pop()} at (${r3(MX)}, ${r3(MY)})`);
          farPlace(gHung, asset, MX, MY, 0, 0, { check: false, thin: false, note: `driven by the belt from the hung shaft at (${r3(px)}, ${r3(Yf)})` });
          if (withMan) {
            if (person(gHung, MX + op.x, MY + op.y, 180, 'work.generic.h35') && so.work) {
              const wk = rot(so.work[0], so.work[1], 0);
              farPlace(gHung, asset === 'mach.bg.drill_press' ? 'prop.bg.wip.drill_jig' : 'prop.bg.wip.mill_work', MX + wk.x, MY + wk.y, 0, so.work[2], { check: false, thin: false, note: `work in the machine of ${men[men.length - 1].id}` });
            }
          }
          break;
        }
      }
    }
  });
}

// 10. Hung shafting over the magneto line bay itself, east of about X 585 (machinery pass 9; D051 item 1, QA round 09
// density/overhead 1.39-1.47). Last section, own group and ids: no earlier id or obstacle changes. Dimensions:
// dressing_se.json dimensions.lineBayShaft (estimates with reasons) and .jackShaft (height, shaft, pulleys, belts).
// On the two roof-frame lines between girder rows 141.5 and 161.5 (frames every 9.963 ft from the block's south
// edge), one hung segment per tooth whose whole length lies in dimensions.lineBayShaft.X; every segment has its own
// drive belt from the nearer girder-row line shaft (frame line 149.6 from row 141.5, 8.06 ft away: asset
// mach.bg.belt_jack_8ft; frame line 159.5 from row 161.5, 1.98 ft away: mach.bg.belt_jack_2ft), on the first drive
// slot whose two pulleys clear every pulley already on both shafts by 1.2 ft. 2-4 pulleys per segment as section 9.
// Belts drop from the 14-in pulleys to the north or the south only where a machine stands on the belt end and the
// belt's plan strip (and the machine) clear every obstacle (the magneto line envelope with its stations and men, the
// background men, benches, racks, columns, drop cords, the lamps on Y 151.5) and every hung sheet; a segment whose
// shaft would touch a hung sheet is left out. No belt ends in the air: a pulley without a machine below keeps no belt.
const gBay = farGroup({ id: 'far_line_bay_shafting', photo: ['R001', 'R108', 'R111', 'R112'], confidence: 'low', state: 'AB', farHall: true, what: 'lighter shafts hung from the roof-frame chords on the two frame lines over the magneto line bay (Y 149.6 and 159.5) east of about X 582 to the end of the Transmission Assembly department, each segment with a belt drive from the girder-row line shaft, 14- and 24-in pulleys, and belts down to machines east and north of the line where one fits (some with an operator)', why: 'R001 (NARA 1633486, upper centre): shafting parallel to the line, receding with it, at two levels: a large spoked pulley close under the roof and a row of smaller spoked pulleys about one per 5-10 ft further down, with near-vertical belts dropping from them to the machines and benches beyond the line (medium for the presence and direction, low for heights and spacing); R108 (S001 p.19): lattice roof members over the line and a long horizontal round member with bright collars receding along the line under them (low); R112 (S001 p.107 lower): rows of small bright pulleys at several heights beyond the duct across the whole width of the frame, i.e. over the line bay east of the bench (low); R111 (S001 p.107 upper): bright points and vertical streaks (belts or drops) in the dark upper half beyond the bench (low). Shafts on the frame lines between the girder rows, because the girder-row lines already carry the line shafts; east limit the plan\'s Block Test at X 627 (S106 p.20), whose test blocks are driven electrically, not by belt (S001 pp.130-132). Counts, heights, spacing and machine positions are estimates (dressing_se.json dimensions.lineBayShaft, .jackShaft). Estimate, low.' });
{
  const D = dressing.dimensions;
  const ftOf = (v: any) => (v.ft ?? 0) + (v.in ?? 0) / 12;
  const LB = D.lineBayShaft;
  const JZ = ftOf(D.jackShaft.height), SHAFT_Z0 = 8.25, dZ = JZ - SHAFT_Z0;
  const OFF = ftOf(D.jackShaft.beltOffset);
  const [nMin, nMax] = D.jackShaft.perSegment as [number, number];
  const se = plant.structure['bldg.shop'].blocks.find((b: any) => b.id === 'se');
  const grid = plant.structure['bldg.shop'].columnGrid.se;
  const tooth = (se.X[1] - se.X[0]) / Math.round((se.X[1] - se.X[0]) / 20);
  const frame = (se.Y[1] - se.Y[0]) / Math.round((se.Y[1] - se.Y[0]) / 20) / 2;
  const ROW_S = 141.5, ROW_N = ROW_S + grid.rowPitch;                                  // the girder rows either side of the line axis Y 151.5
  if ((ROW_S - grid.rowStart) % grid.rowPitch !== 0) throw new Error('girder rows moved: section 10 assumes rows at 141.5 and 161.5');
  const k0 = Math.ceil((ROW_S - se.Y[0]) / frame), k1 = Math.floor((ROW_N - se.Y[0]) / frame);
  const lines: { Yf: number; row: number; jack: string; rotZ: number }[] = [];
  for (let k = k0; k <= k1; k++) {
    const Yf = se.Y[0] + k * frame;
    const toS = Yf - ROW_S, toN = ROW_N - Yf;
    // the drive from the nearer row; the asset spans are fixed geometry, so the generator checks them
    const near = toN <= toS ? { row: ROW_N, span: toN, jack: 'mach.bg.belt_jack_2ft', want: ftOf(LB.driveSpans.short), rotZ: 0 } : { row: ROW_S, span: toS, jack: 'mach.bg.belt_jack_8ft', want: ftOf(LB.driveSpans.long), rotZ: 180 };
    if (Math.abs(near.span - near.want) > 0.005) throw new Error(`frame line ${r3(Yf)}: drive span ${r3(near.span)} ft, asset ${near.jack} built for ${near.want}: rebuild it`);
    lines.push({ Yf, row: near.row, jack: near.jack, rotZ: near.rotZ });
  }
  // pulleys already on the two girder-row line shafts (plant line shafting, dressing dense pulleys, section 9 drives)
  const onShaft = (Y: number) => [
    ...['mach.shafting.pulley.d24', 'mach.shafting.pulley.d36'].flatMap((a) => (env.assets[a] ?? []) as Instance[]),
    ...((dress.byState.AB['mach.shafting.pulley.d14'] ?? []) as Instance[]),
    ...farPl.filter((p) => /pulley/.test(p.asset)).map((p) => ({ X: p.at.X, Y: p.at.Y } as Instance)),
  ].filter((i) => Math.abs(i.Y - Y) < 0.05).map((i) => i.X);
  const shaftPulleys = new Map<number, number[]>([[ROW_S, onShaft(ROW_S)], [ROW_N, onShaft(ROW_N)]]);
  // hung sheets (sheetClearance.test.ts set): plan box and Z range in feet, both states
  const SHEET = /^env\.shop\.(tarpaulin|hanging_dark|screen_canvas|panel_pale|sheet)/;
  const sheetInst = [
    ...Object.entries(env.assets).filter(([a]) => SHEET.test(a)).flatMap(([a, v]) => (v as Instance[]).map((i) => ({ a, i }))),
    ...Object.values(dress.byState).flatMap((m: any) => Object.entries(m).filter(([a]) => SHEET.test(a)).flatMap(([a, v]) => (v as Instance[]).map((i) => ({ a, i })))),
  ];
  const sheets = sheetInst.map(({ a, i }) => {
    const b = man.get(a).bbox_m;
    const c = [rot(b.min[0] / FT, -b.max[2] / FT, i.rotZ), rot(b.max[0] / FT, -b.max[2] / FT, i.rotZ), rot(b.min[0] / FT, -b.min[2] / FT, i.rotZ), rot(b.max[0] / FT, -b.min[2] / FT, i.rotZ)];
    return { x0: i.X + Math.min(...c.map((q) => q.x)), x1: i.X + Math.max(...c.map((q) => q.x)), y0: i.Y + Math.min(...c.map((q) => q.y)), y1: i.Y + Math.max(...c.map((q) => q.y)), z0: (i.Z ?? 0) + b.min[1] / FT, z1: (i.Z ?? 0) + b.max[1] / FT };
  });
  const sheetHit = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => sheets.find((s) => x0 < s.x1 && x1 > s.x0 && y0 < s.y1 && y1 > s.y0 && z0 < s.z1 + 0.25 && z1 > s.z0 - 0.25);
  // pendant lamps (plant lighting): a belt may not pass within 1.3 ft of a lamp shade
  const lamps = ((env.assets['env.shop.lamp_pendant'] ?? []) as Instance[]).map((l) => ({ x0: l.X - 1.3, x1: l.X + 1.3, y0: l.Y - 1.3, y1: l.Y + 1.3, tag: 'lamp' }));
  const DRIVE_SLOTS = [6.4, 8.8, 11.2, 13.6, 2.6, 17.6];   // local ft from the west valley, clear of the hangers at 5 and 15
  const SLOTS = [1.5, 3.5, 7.6, 10.0, 12.4, 17.2];          // as section 9
  const bayPlace = (asset: string, X: number, Y: number, rotZ: number, Z: number, note: string) => farPlace(gBay, asset, X, Y, rotZ, Z, { check: false, thin: false, note });
  lines.forEach((ln, j) => {
    for (let x = se.X[0]; x + tooth <= LB.X[1] + 1e-9; x += tooth) {
      if (x < LB.X[0] - 1e-9) continue;
      const s = sheetHit(x - 0.3, x + tooth, ln.Yf - 0.35, ln.Yf + 0.35, JZ - 0.35, JZ + 0.35);
      if (s) { skipped.push(`far_line_bay_shafting: segment X ${r3(x)} on frame line Y ${r3(ln.Yf)} left out: a hung sheet reaches it`); continue; }
      bayPlace('mach.bg.shaft_hung.20ft', x, ln.Yf, 0, 0, `hung shaft segment over the line bay, frame line Y ${r3(ln.Yf)}, driven from girder row ${ln.row}`);
      const own: number[] = [];   // pulleys on this hung segment
      const ds = DRIVE_SLOTS.find((d) => (shaftPulleys.get(ln.row) ?? []).every((q) => Math.abs(q - (x + d)) >= 1.2));
      if (ds === undefined) skipped.push(`far_line_bay_shafting: segment X ${r3(x)} on Y ${r3(ln.Yf)}: no clear drive slot on the line shaft`);
      else {
        const px = x + ds;
        bayPlace('mach.shafting.pulley.d24', px, ln.Yf, 0, dZ, 'drive pulley on the hung shaft');
        bayPlace('mach.shafting.pulley.d24', px, ln.row, 0, 0, `drive pulley on the line shaft of girder row ${ln.row}`);
        bayPlace(ln.jack, px, ln.Yf, ln.rotZ, 0, `belt drive of the hung shaft (frame line Y ${r3(ln.Yf)}) from the line shaft on girder row ${ln.row}`);
        shaftPulleys.get(ln.row)!.push(px);
        own.push(px);
        obstacles.push({ x0: px - 0.4, x1: px + 0.4, y0: Math.min(ln.Yf, ln.row) - 0.3, y1: Math.max(ln.Yf, ln.row) + 0.3, tag: `lbj${j}.${r3(px)}` });
      }
      const n = nMin + Math.floor(hash01(Math.round(x * 10), j, 83) * (nMax - nMin + 1));
      const start = Math.floor(hash01(Math.round(x * 10), j, 84) * SLOTS.length);
      // slots in seeded order; pass 1 puts a 14-in pulley with its belt and machine on every slot where one fits (up
      // to n: a shaft carries its pulleys where machines are driven), pass 2 fills the segment up to n pulleys with
      // undriven 24-in pulleys (no belt), as section 9's 24-in pulleys
      const order = SLOTS.map((_, k) => SLOTS[(start + k * 5) % SLOTS.length]);
      let count = 0;
      for (const sl of order) {
        if (count >= n) break;
        const px = x + sl;
        if (own.some((q) => Math.abs(q - px) < 1.2)) continue;
        if (driveBelt(px)) { bayPlace('mach.shafting.pulley.d14', px, ln.Yf, 0, dZ, `pulley on the hung shaft (frame line Y ${r3(ln.Yf)}), belt below`); own.push(px); count++; }
      }
      for (const sl of order) {
        if (count >= n) break;
        const px = x + sl;
        if (own.some((q) => Math.abs(q - px) < 1.2)) continue;
        bayPlace('mach.shafting.pulley.d24', px, ln.Yf, 0, dZ, `pulley on the hung shaft (frame line Y ${r3(ln.Yf)}), no belt`);
        own.push(px);
        count++;
      }
      // a belt to the north or the south (order by seed) from a 14-in pulley at px, only with a machine on its end;
      // places the belt, the machine and its man; false when nothing fits
      function driveBelt(px: number): boolean {
        const sides = hash01(Math.round(px * 10), j, 86) < 0.5 ? [1, -1] : [-1, 1];
        for (const sd of sides) {
          const end = { X: px, Y: ln.Yf + sd * OFF };
          const strip = { x0: px - 0.4, x1: px + 0.4, y0: Math.min(ln.Yf, end.Y) - 0.3, y1: Math.max(ln.Yf, end.Y) + 0.3, tag: `lbb${j}.${r3(px)}` };
          const ov = (b: { x0: number; x1: number; y0: number; y1: number }, q: { x0: number; x1: number; y0: number; y1: number }) => b.x0 < q.x1 && b.x1 > q.x0 && b.y0 < q.y1 && b.y1 > q.y0;
          if (obstacles.some((q) => ov(strip, q)) || lamps.some((q) => ov(strip, q)) || sheetHit(strip.x0, strip.x1, strip.y0, strip.y1, 4, JZ)) continue;
          // a belt may not pass through the disc of a pulley on a girder-row line shaft (discs in the Y-Z plane, radius
          // up to 1.5 ft at 8.25 ft): no belt within 1.0 ft in X of such a pulley when the row lies within 3.5 ft of it
          if ([ROW_S, ROW_N].some((r) => Math.abs(r - (ln.Yf + end.Y) / 2) < 3.5 && (shaftPulleys.get(r) ?? []).some((q) => Math.abs(q - px) < 1.0))) continue;
          const rotZ = sd > 0 ? 180 : 0;   // the machine body away from the shaft line
          const first = Math.floor(hash01(Math.round(px * 10), j, 87) * 3);
          let placed = false;
          for (let t = 0; t < 3 && !placed; t++) {
            const asset = TYPES[(first + t) % 3];
            const so = man.get(asset).sockets_ft as Record<string, number[]>;
            const sk = rot(so.belt[0], so.belt[1], rotZ);
            const MX = end.X - sk.x, MY = end.Y - sk.y;
            const box = { ...fp(asset, MX, MY, rotZ, 0.3), tag: `lbm${j}.${r3(px)}` };
            if (obstacles.some((q) => ov(box, q)) || inAisle(MX, MY) || sheetHit(box.x0, box.x1, box.y0, box.y1, 0, man.get(asset).height_ft ?? 6.5)) continue;
            const op = rot(so.operator[0], so.operator[1], rotZ);
            const opBox = { x0: MX + op.x - 0.8, x1: MX + op.x + 0.8, y0: MY + op.y - 0.8, y1: MY + op.y + 0.8 };
            const withMan = hash01(Math.round(px * 10), j, 88) < 0.45 && !obstacles.some((q) => ov(opBox, q)) && !sheetHit(opBox.x0, opBox.x1, opBox.y0, opBox.y1, 0, 6.25);
            obstacles.push(box, strip);
            bayPlace('mach.bg.belt_drop_hung', px, ln.Yf, sd > 0 ? 0 : 180, 0, `belt from the hung shaft (frame line Y ${r3(ln.Yf)}) to the ${asset.split('.').pop()} at (${r3(MX)}, ${r3(MY)})`);
            bayPlace(asset, MX, MY, rotZ, 0, `driven by the belt from the hung shaft at (${r3(px)}, ${r3(ln.Yf)})`);
            if (withMan) {
              if (person(gBay, MX + op.x, MY + op.y, rotZ + 180, 'work.generic.h35') && so.work) {
                const wk = rot(so.work[0], so.work[1], rotZ);
                bayPlace(asset === 'mach.bg.drill_press' ? 'prop.bg.wip.drill_jig' : 'prop.bg.wip.mill_work', MX + wk.x, MY + wk.y, rotZ, so.work[2], `work in the machine of ${men[men.length - 1].id}`);
              }
            }
            placed = true;
          }
          if (placed) return true;
        }
        return false;
      }
    }
  });
}

// 11. Stock round the piston-and-rod benches (machinery pass 11; QA round 10 N9 machinery item 1 and the critic's
// third-ranked giveaway, "sparse, ordered layout where the photos are packed"). Last section, own group and ids:
// nothing earlier moves. Per bench (sections 1b, 7a2), seeded:
//  - on the low shelf (top 0.68 ft, build_background.py bench_flat) two or three tote boxes, plain, full of
//    finished assemblies or a tangle of rods, pushed in from either long side so they stick out 0.1-0.5 ft past
//    the shelf, in the four slots between the leg frames that clear the shelf's own two parts boxes;
//  - at each end of the bench, on the floor, with odds 0.8, a stack of one to three totes (the top one full of
//    finished assemblies), turned across the end and set a little off square, or a rod tangle against
//    the end legs;
//  - against the long sides, at the two outer leg frames where no man stands, a rod tangle on the floor.
// Floor pieces are checked against every obstacle (columns, men, machines, other pieces) except the bench they
// belong to, with a 0.15 ft margin, and must keep CAM_CLEAR_FT from every camera (as the men); shelf pieces sit
// inside the bench outline and are not checked.
const gStockB: Group = { id: 'bench_stock', photo: ['R110', 'R111', 'R112', 'R109', 'R114'], confidence: 'low', state: 'AB', what: 'tote boxes and rod tangles on the low shelves of the piston-and-rod benches, tote stacks (some of finished assemblies) and rod tangles on the floor at the bench ends and against the outer legs', why: 'R110 and R112 (S001 pp.105, 107): the floor round the bench and under its top is dark and crowded, boxes and parts at the near end; R111: a pale open box on the bench; R109 (S001 p.284) and R114: barrels and boxes of parts on the floor of the motor-assembling department. Which piece, where and how many are seeded estimates (make_background.ts section 11). Both states, as the benches. Estimate, low.' };
groups.push(gStockB);
{
  const SHELF_Z = 0.68, SHELF_HALF_W = 1.65, TOTE_H = 0.667;
  // shelf slots: [local X centre, allowed sides] (the shelf's parts boxes stand at X -6.2..-4.8 on the -Y half
  // and X 4.4..5.8 on the +Y half; the leg frames at X 0 and +-6.6)
  const SLOTS: [number, number[]][] = [[-4.75, [1]], [-2.15, [-1, 1]], [2.15, [-1, 1]], [4.75, [-1]]];
  const SHELF_KINDS = ['prop.box.tote', 'prop.bg.tote_assemblies', 'prop.bg.wip.rod_heap'];
  const camOk = (X: number, Y: number, asset: string, rotZ: number) => {
    const e = halfExt(asset, rotZ);
    // plan distance from the nearest camera (any state) to the piece's extent, as before machinery pass 13 (3 ft)
    return Math.min(...camPts.map((c) => Math.hypot(X - c.p[0], Y - c.p[1]))) - Math.hypot(e.hx, e.hy) >= 3.0;
  };
  const floorPlace = (gS: Group, benchId: string, asset: string, X: number, Y: number, rotZ: number, note: string) => {
    const b = { ...fp(asset, X, Y, rotZ, 0.15), tag: '' };
    const o = obstacles.find((q) => q.tag !== benchId && b.x0 < q.x1 && b.x1 > q.x0 && b.y0 < q.y1 && b.y1 > q.y0);
    if (o) { skipped.push(`bench_stock ${asset} at (${r3(X)}, ${r3(Y)}) hits ${o.tag}`); return null; }
    if (!camOk(X, Y, asset, rotZ)) { skipped.push(`bench_stock ${asset} at (${r3(X)}, ${r3(Y)}) within ${CAM_CLEAR_FT} ft of a camera`); return null; }
    const p = place(gS, asset, X, Y, rotZ, 0, { check: false, note });
    if (p) obstacles.push({ ...b, tag: p.id });
    return p;
  };
  for (const bn of pistonBenches) {
    const h = (k: number, salt: number) => hash01(Math.round(bn.at.X * 10), Math.round(bn.at.Y * 10), 700 + k * 17 + salt);
    const gS = gStockB;   // env-pistonbench: both benches in both states (bench_stock_nb is gone)
    // shelf
    const nShelf = 2 + (h(0, 1) < 0.45 ? 1 : 0);
    const order = [0, 1, 2, 3].sort((a, c) => h(a, 2) - h(c, 2)).slice(0, nShelf);
    for (const s of order) {
      const [sx, sides] = SLOTS[s];
      const side = sides[Math.floor(h(s, 3) * sides.length)];
      const asset = SHELF_KINDS[Math.floor(h(s, 4) * SHELF_KINDS.length)];
      const rotZ = (h(s, 5) < 0.5 ? 0 : 180) + (h(s, 6) - 0.5) * 10;
      const e = halfExt(asset, rotZ);
      const out = 0.1 + h(s, 7) * 0.4;
      const ly = side * (SHELF_HALF_W - e.hy + out);
      place(gS, asset, bn.at.X + sx + (h(s, 8) - 0.5) * 0.3 - e.cx, bn.at.Y + ly - e.cy, rotZ, SHELF_Z, { check: false, note: `on the low shelf of ${bn.id}, pushed in from the ${side > 0 ? 'north' : 'south'} side` });
    }
    // bench ends
    for (const end of [-1, 1]) {
      if (h(end + 5, 10) > 0.8) continue;
      const ex = bn.at.X + end * 7.0;
      if (h(end + 5, 11) < 0.7) {
        const rotZ = 90 + (h(end + 5, 12) - 0.5) * 16;
        const e = halfExt('prop.box.tote', rotZ);
        const X = ex + end * (e.hx + 0.2 + h(end + 5, 13) * 0.3), Y = bn.at.Y + (h(end + 5, 14) - 0.5) * 1.6;
        const n = 1 + Math.floor(h(end + 5, 15) * 3);
        const base = floorPlace(gS, bn.id, n === 1 ? 'prop.bg.tote_assemblies' : 'prop.box.tote', X, Y, rotZ, `tote stack at the ${end > 0 ? 'east' : 'west'} end of ${bn.id}, 1 of ${n}`);
        if (base) for (let k = 1; k < n; k++) {
          const top = k === n - 1;   // the top box of a stack is a full one (an empty box on top read as a hole)
          place(gS, top ? 'prop.bg.tote_assemblies' : 'prop.box.tote', X + (h(k, 20 + end) - 0.5) * 0.12, Y + (h(k, 22 + end) - 0.5) * 0.12, rotZ + (h(k, 24 + end) - 0.5) * 12, k * TOTE_H, { check: false, note: `tote stack at the ${end > 0 ? 'east' : 'west'} end of ${bn.id}, ${k + 1} of ${n}` });
        }
      } else {
        const rotZ = 90 + (h(end + 5, 12) - 0.5) * 40;
        const e = halfExt('prop.bg.wip.rod_heap', rotZ);
        floorPlace(gS, bn.id, 'prop.bg.wip.rod_heap', ex + end * (e.hx + 0.1), bn.at.Y + (h(end + 5, 14) - 0.5) * 1.4, rotZ, `rods on the floor against the ${end > 0 ? 'east' : 'west'} legs of ${bn.id}`);
      }
    }
    // long sides, at the outer leg frames (X +-6.6), where no man stands
    for (const [lx, side] of [[-6.6, 1], [6.6, -1], [-6.6, -1], [6.6, 1]] as [number, number][]) {
      if (h(lx * side + 20, 30) > 0.55) continue;
      const rotZ = (h(lx * side + 20, 31) - 0.5) * 50;
      const e = halfExt('prop.bg.wip.rod_heap', rotZ);
      floorPlace(gS, bn.id, 'prop.bg.wip.rod_heap', bn.at.X + lx - e.cx, bn.at.Y + side * (2.05 + e.hy) - e.cy, rotZ, `rods on the floor against the ${side > 0 ? 'north' : 'south'} leg at local X ${lx} of ${bn.id}`);
    }
  }
}

// 12. The North Bench of R111/R112 (machinery pass 12; D067 item 6, docs/research/hist_r11.md section 2). The captions
// of S001 p.105 ("South bench, looking east": R110) and p.107 ("North Bench for Piston and Rod Assembling. Looking from
// the southwest corner; inspector at the left front"; "Another View of the North Bench ... Showing four assembling
// shelves at the left; the inspector, also at the left, is trying the stiffness of the rod movement": R111, R112) name
// a south and a north bench, and R111 and R112 show the same men at one bench. The pair in the model: R110's subject on
// the row Y 131.5 (bench centred X 552.5) is the south bench; the State B bench of section 7a2 centred X 572.3, Y 143
// (far.far_piston_bench_north.01, the first bench of that row north of the south row) is the north bench, and the R111
// and R112 cameras now stand at its south-west corner (camera files, pass12 block). What the bench gets here, from
// S001 pp.105-109 (new style: "Bench provided with slide, 3 men on each side of bench and inspector at one end"; the
// inspector "places the assemblies on one or another of four shelves, according to center marks on the piston head"):
// the inspector at its west end facing the bench with an assembly at his hands, the four shelves behind him at the
// end (R112: shelf edge at about 4.5 ft, far left), the work-slide lengthwise over the bench (since machinery pass
// mach-slide as S001's p.104 drawing gives it: 14 ft on the centre line; see section 1b PB.slideX), a tote of finished assemblies
// (on the bench top's west end from R112 until mach-blockg; now on the low shelf at that end, an estimate), and the disc reflector R112 shows at its top centre, hung low
// over the bench. The three men on each side come from section 7a2. Last section, own group and ids: nothing earlier
// moves. Positions from the plate readings in the camera files; sizes estimates; illustrative, confidence low.
// Machinery pass 33 (QA round 17, pale chute pieces at R110): both slides draw prop.bg.work_slide_sheet, the same form and
// footprint in black sheet iron (S001 p.110: "inclined sheet-iron troughs") with smooth pistons; placement ids unchanged.
// The baked prop.bg.work_slide (machined-steel trough, "worn bright", no source) is no longer placed; its bake entries
// stay in the record unused (the runtime matches a bake entry by id and asset, so these two are probe-lit).
const SLIDE_ASSET = 'prop.bg.work_slide_sheet';
const gNorthB: Group = { id: 'north_piston_bench', photo: ['R111', 'R112'], confidence: 'low', state: 'B', what: 'the inspector\'s end of the North Bench (S001 p.107) in State B: the inspector beyond the west end facing the bench with an assembly at his hands, his four sorting shelves, his block at the low end of the work-slide, the work-slide along the bench, a tote of finished assemblies on the low shelf at the inspector\'s end, a disc reflector hung low over the bench (bench and its crew: far_piston_bench_north; vises: piston_vises)', why: `${PB_WHY} S001 p.106: "After inspection, the inspector places the assemblies on one or another of four shelves, according to center marks on the piston head"; p.108: the inspector "places piston in pin-holding jig"; p.110: work-slides are "usually inclined sheet-iron troughs". Caption text of S001 p.107 (D199 ruling 5): "inspector at the left front", "four assembling shelves at the left". Plate features read by machinery pass 12 for the dressing only (no count or man\'s place): shelf edge about 4.5 ft, a disc reflector about 7.1 ft over the bench. The work-slide follows S001\'s p.104 drawing since machinery pass mach-slide (14 ft on the centre line, high end 18 in over the top and 18 in beyond the east end; docs/research/mach_slide.md), no longer the plate reading of pass 12. Block G on the centre line about 4.5 in from the west end as the p.104 drawing places it, and the tote of finished assemblies on the low shelf at the bench's west end (place an estimate; until machinery pass mach-blockg it stood on the bench top at the west end, placed from R112, a D082 leak; D202 ruling 1). Sizes and exact places are estimates; illustrative, confidence low.` };
groups.push(gNorthB);
{
  const nb = farPl.find((p) => p.id.startsWith(`${FAR_PREFIX}far_piston_bench_north.`) && p.asset === PB_ASSET && Math.abs(p.at.X - mid(570)) < 0.01);
  if (!nb) throw new Error('section 12: the north bench (far_piston_bench_north, X mid(570)) is missing');
  const W = nb.at.X - 7;   // the bench top's west end
  // the inspector beyond the west end, south of the centre line, facing the bench. crowd r35: he plays his own clip
  // (char_clips.py inspect_piston_clip). Machinery pass mach-blockg: he stands so that the clip's work point is the top
  // of his block G at the p.104 drawing place (standFor, INSPECTOR_TURN); the rod that lay at his hands is set aside
  const clip = 'inspect.piston.h35';
  const G = { X: nb.at.X + PB.blockX, Y: nb.at.Y + PB.blockY };
  if (Math.abs(WORK_PT[clip][1] / FT - (BENCH_TOP + (man.get(BLOCK_ASSET).height_ft as number))) > 0.05) throw new Error(`section 12: ${clip} work point is not on the block top`);
  const IN_ = standFor(G, INSPECTOR_TURN.north, clip);
  if (person(gNorthB, IN_.X, IN_.Y, INSPECTOR_TURN.north, clip, { boxAt: { X: W - STAND, Y: nb.at.Y - 0.5 } })) {
    const [rx, ry] = INSPECTOR_ROD_AT.north;
    const rp = place(gNorthB, INSPECTOR_ROD, nb.at.X + rx, nb.at.Y + ry, 0, BENCH_TOP, { check: false, note: `a rod set aside by the inspector's block, near ${men[men.length - 1].id} (place an estimate, mach-blockg)` });
    // the seeded walks of section 19 meet it where it lay before crowd r35 (at his hands, work.generic.h35 at local (-8.25, -0.5))
    if (rp) SEED_AT.set(rp.id, { ...workPoint(W - STAND, nb.at.Y - 0.5, 90, 'work.generic.h35'), rotZ: -90 });
  }
  // the four shelves behind him at the end, front (local -Y) turned to the bench (rotZ 90: front faces +X)
  place(gNorthB, 'prop.bg.sort_shelves', W - 1.6, nb.at.Y + 1.3, 90, 0, { check: false, note: 'the inspector\'s four shelves (S001 p.105); clear of the column at (562.38, 141.5) by 0.1 ft and of the bench end by 1.0 ft' });
  // the work-slide on the bench centre line (machinery pass mach-slide: S001 p.104 drawing, section 1b PB.slideX)
  place(gNorthB, SLIDE_ASSET, nb.at.X + PB.slideX, nb.at.Y + PB.slideY, 0, BENCH_TOP, { check: false, note: 'work-slide (S001 pp.104, 108): 14 ft on the centre line, high end 18 in over the top and 18 in beyond the east end, low end at the inspector\'s (west) end' });
  // a tote of finished assemblies set aside on the bench's low shelf at the inspector's (west) end, pushed in from the
  // south side (machinery pass mach-blockg, D202 ruling 1). Until that pass it stood on the bench top across the west
  // end (local -6.28, +1.05), placed from the scored plate R112 (a D082 leak), where the p.104 drawing puts the block G.
  // No source places it: the spot is an estimate. The floor north of the shelves was tried first and is refused by the
  // line's envelope (obstacle 'line', Y >= 146.5); the shelf's west slot on the south side is the one section 11
  // leaves empty (SLOTS[0] is north only). Shelf height 0.68 ft as section 11 (SHELF_Z); 0.54 ft clear of that
  // section's tote at local (-2.2, -1.2) and of its north-side box at (-4.78, +1.24) by the shelf's width.
  place(gNorthB, 'prop.bg.tote_assemblies', W + 2.25, nb.at.Y - 1.18, 183, 0.68, { check: false, note: 'finished assemblies set aside on the low shelf at the inspector\'s end, pushed in from the south side (place an estimate, mach-blockg; before: on the bench top at the west end, from R112)' });
  // env-pistonbench (D199): the inspector's block G (S001 p.104 drawing), as at the South Bench; since mach-blockg on the
  // centre line 4.5 in from the west end (section 1b PB.blockX)
  place(gNorthB, BLOCK_ASSET, G.X, G.Y, 0, BENCH_TOP, { check: false, note: 'the inspector\'s block G on the centre line about 4.5 in from the west end, beyond the low end of the slide (S001 p.104 drawing); his clip\'s work point (crowd r35)' });
  // the disc reflector over the bench (R112 top centre): the pendant dome lowered by 0.87 ft (its rim from 7.97 to 7.1 ft)
  place(gNorthB, 'env.shop.lamp_pendant', 568.5, 144.9, 0, -0.87, { check: false, note: 'disc reflector of R112 (x 29-42 %, y 1-5 %): about 10 ft from the R112 camera at about 7.1 ft; drawn unlit (background layer)' });
}
// 12b. The South Bench of R110 (S001 p.105, "South bench, looking east; inspector at left front"): the section-1b bench
// centred X mid(550) on row Y 131.5. In State B it gets the same work-slide as the North Bench (S001 p.108). Since
// env-pistonbench (D199) its inspector, shelves and block stand at the west end too (placed in section 1b, before the
// floor stock); the generator's 3-ft camera margin, which kept them out before, gives way to the check's 2 ft there.
{
  const sb = placements.find((p) => p.group === 'piston_bench' && p.asset === PB_ASSET && Math.abs(p.at.X - mid(550)) < 0.01 && p.at.Y === 131.5);
  if (!sb) throw new Error('section 12b: the south bench (piston_bench, X mid(550), Y 131.5) is missing');
  place(gSouthB, SLIDE_ASSET, sb.at.X + PB.slideX, sb.at.Y + PB.slideY, 0, BENCH_TOP, { check: false, note: 'work-slide (S001 pp.104, 108): 14 ft on the centre line, high end 18 in over the top and 18 in beyond the east end, low end at the inspector\'s (west) end' });
}

// 13. R003 (machinery pass 13): men at benches between the State B line and its hung sheets. What stands where in the
// plate (S001 p.21 upper, April 1914; crop read in plate fractions x right, y down): a band of fixtures and parts across
// y 0.50-0.60 from x 0.42 to the right edge (the line, with men behind it at the fixtures, x 0.47-0.68, faces to the
// camera); blurred dark men close to the camera in the right half (x 0.62-1.0, heads y 0.15-0.25: the near-side line
// men); four to five men in white aprons at the left (x 0.08-0.40), whole figures; behind all of them, from y 0.27 up to
// the sheets, a dark mass of men and benches with no floor seen; mid-grey sheets hung at y 0.10-0.27 over x 0.15-0.60
// with a gap; a vertical pipe at x 0.33; drop cords at x 0.65. The render had open floor and far machines under the
// sheets there. The free strip between the line envelope (background items keep out of Y 147-156.5,
// world/test/background.test.ts) and the State B sheets (plan edge about Y 161.05, world/test/sheetClearance.test.ts)
// is 4.5 ft: too narrow for the 4-ft department bench with men (a first try with prop.bg.bench_flat on Y 160.9 put the
// benches 1.85 ft under the sheets). Built: four 8 x 2.5 ft work benches (prop.bench.work, the line's own bench type,
// top 34 in) on Y 159.5, edges 0.3 ft clear of the sheets, gaps left for the columns and the R002 flywheel rack; two men
// on the south side of each, facing north (their dark backs to the camera, as the dark mass), each with a flywheel at
// his work point (the work on these benches is not identified; the generic clip, the only one whose work height the
// 34-in top meets; illustrative). The white-apron men at the left stand where the render has the line's west end
// (sim layout): not placed. State B only (the plate); confidence low; check: false (State A obstacles there).
const gR003: Group = { id: 'r003_bench', photo: ['R003'], confidence: 'low', state: 'B', what: 'R003: men at narrow work benches between the State B magneto line and its hung sheets (the dark crowd behind the line)', why: 'R003 (S001 p.21 upper, April 1914): behind the line, from the fixtures (plate y 0.50-0.60) up to the hung sheets (y 0.10-0.27), a dark mass of men and benches with no open floor (machinery pass 13 plate reading, section 13 of the generator). Bench: the line\'s 8 x 2.5 ft work bench, as the only one that fits the 4.5-ft strip between the line envelope and the sheets; places estimated; men and pieces illustrative.' };
groups.push(gR003);
{
  const Yb = 159.5, HALF = 1.25, TOP = 0.8649 / FT;   // prop.bench.work: 2.5 ft deep, top 34 in (manifest bbox)
  const clip = 'work.generic.h35';
  [531, 540, 555, 564].forEach((X) => {
    place(gR003, 'prop.bench.work', X, Yb, 0, 0, { check: false });
    for (const dx of [-2, 2]) {
      const mx = X + dx, my = Yb - HALF - STAND;
      if (!person(gR003, mx, my, FACE_N, clip)) continue;
      const w = workPoint(mx, my, FACE_N, clip);
      place(gR003, 'part.flywheel.lockwired16', w.X, w.Y, FACE_N, TOP, { check: false, note: `work of ${men[men.length - 1].id} (${clip}); piece not identified (illustrative)` });
    }
  });
}

// 14. R108 cloth: in the line layout (make_magneto_layout.py, magneto.A.prop.cloth01): the background keeps out of
// the line envelope (world/test/background.test.ts), and the cloth lies on the line's trough.

// 15. R002 (machinery pass 13, hist_r11 item 5): the line end. The X-braced pipe stand with the spindle fixture is the
// rebuilt mach.magneto.line_b.tail (magneto_B.json); the wheel, the pipe column and the floor box are line-layout
// props (make_magneto_layout.py, magneto.B.prop.r002_*), because they stand inside the line envelope that background
// items keep out of. Nothing is placed here: the flywheel stacks on shelves at the upper left of the plate (x 0-25 %,
// y 10-45 %) are already drawn there by the existing stock (a trial rack at (549, 158.3) stood in the middle of R003's
// frame, where that plate shows no stacks, and was dropped). The men at the fixture (plate: both sides) are not added:
// a background man there would stand inside the line envelope (north side) or in the s01 man's zone (south).

// 16. R001 (machinery pass 13, hist_r11 item 9): "a large spoked pulley at top centre (x 41-48 %, y 0-8 %) and dense
// receding rows of pulleys and belts (x 45-100 %, y 8-25 %)". Sources as section 10 (R001 upper centre: "a large spoked
// pulley close under the roof and a row of smaller spoked pulleys about one per 5-10 ft further down"; medium for
// presence and direction, low for heights and spacing). On the girder-row line shaft Y 161.5 (axis 8.25 ft, the
// shafting assets' origin rule): a 36-in pulley at X 555.3, which projects through the R001 camera at u 0.41-0.48,
// v 0.0-0.10; then 24-in pulleys about one per 5 ft from X 557 to 600 wherever one clears every pulley and belt drop
// already on that shaft by 1.2 ft (faces included), the columns (shaft ends and hangers) and the mid-span points
// (column + 9.92 ft, assumed hanger places) by 1.2 ft. No belts: a pulley without a machine below keeps no belt (as
// section 10); these are read as idler or spare pulleys on the shaft. Both states (shafting); estimate, low.
const gR001: Group = { id: 'r001_pulleys', photo: ['R001'], confidence: 'low', state: 'AB', what: 'R001: a large pulley and a denser row of pulleys on the girder-row line shaft Y 161.5', why: 'R001 (NARA 1633486, upper centre; hist_r11 item 9): a large spoked pulley at top centre and dense receding rows of pulleys (machinery pass 13, make_background.ts section 16). Positions from the plate through the R001 camera and a 1.2-ft clearance rule; sizes are the shop\'s pulley sizes; estimate.' };
groups.push(gR001);
{
  const SY = 161.5;
  const onShaft: number[] = [];
  for (const [a, v] of Object.entries(env.assets)) if (/^mach\.shafting\.(pulley|belt)|^env\.shop\.column$/.test(a)) for (const i of v as Instance[]) if (Math.abs(i.Y - SY) < 0.6) onShaft.push(i.X);
  for (const m of Object.values(dress.byState) as any[]) for (const [a, v] of Object.entries(m)) if (/^mach\.shafting\.(pulley|belt)/.test(a)) for (const i of v as any[]) if (Math.abs(i.Y - SY) < 0.6) onShaft.push(i.X);
  for (const c of COLX) onShaft.push(c + 9.923);
  const FACE = 0.6, CLR = 1.2;
  const free = (X: number) => onShaft.every((x) => Math.abs(x - X) >= CLR + FACE);
  if (!free(555.3)) throw new Error('section 16: the R001 large pulley place is taken');
  place(gR001, 'mach.shafting.pulley.d36', 555.3, SY, 0, 0, { check: false, note: 'R001 top centre (x 41-48 %, y 0-8 %)' });
  onShaft.push(555.3);
  let last = 555.3;
  for (let X = 557; X <= 600; X += 0.5) {
    if (X - last < 4.5 || !free(X)) continue;
    place(gR001, 'mach.shafting.pulley.d24', X, SY, 0, 0, { check: false, note: 'R001 receding pulley row (x 45-100 %, y 8-25 %)' });
    onShaft.push(X);
    last = X;
  }
}

// 17. R112's overhead member (machinery pass 28; D145 rulings 2 and 3; docs/research/r112_camera_resolve.md
// sections 4-6). Machinery pass 13 placed mach.bg.duct_ns here (14-in N-S duct, X 585.2, Y 142-156, 9.4 ft); R112's
// own plate contradicts it in direction, extent and size (D145), so it is removed (its asset file stays: the
// background bake's hash record names it). In its place one level 6-in round member (mach.bg.pipe_6in_r112) on
// the line both plates share: the plane of R112's band intersected with the plane of R004's member A under the two
// committed cameras (bearing 125.2 deg; renders/dev/mach/pass28/scripts/line.mjs repeats solve_r112.mjs's triangulation), from the
// point over R112's post where the band ends (u 466: (583.283, 150.781)) south-east past R112's right frame edge
// (589.15, 142.46) to where R004 last shows member A (u 20: (589.960, 141.309)), 11.59 ft; underside 9.3 ft
// (D145). The origin is the south-east end (origins stay off the magneto line envelope; the run passes 9.3 ft over
// its north-west corner); local +X runs north-west. Re-derive if either camera file changes (D145 ruling 4). The
// pass-8 duct on Y 136 stays.
const gR112: Group = { id: 'r112_member', photo: ['R112', 'R004'], confidence: 'low', state: 'AB', what: 'R112 and R004: one level pale round member, 6 in, underside 9.3 ft, bearing 125 deg, from the top of R112\'s post south-east along R004\'s member A', why: 'R112 (S001 p.107 lower): a straight level band ending on top of a post, bearing 121-124 deg, 7.5-10.4 in if the post is 8 in; R004 (S001 p.110 lower): thin member A on the same line (triangulated 9.4-9.6 ft, 7 ft of common seen length). Diameter 6 in is a decision between the plates (D145 ruling 3), estimate; docs/research/r112_camera_resolve.md sections 4-6.' };
groups.push(gR112);
place(gR112, 'mach.bg.pipe_6in_r112', 589.96, 141.309, 125.179, 0, { check: false, note: 'from R004 member A at u 20 (origin) to R112\'s band end over the post (u 466); D145 ruling 3' });
// 17b. The member's two ends (machinery pass 29; QA round 15 N12: both stopped square in mid-air). Separate assets
// with the member's own transform, so the member's asset and placement (in the background bake record) are not
// touched; probe-lit until the next re-bake. South-east: a cap, the end staying at the girder where R004's plate
// shows no continuation. Sizes and readings in build_background.py. Machinery pass 30 (D152's exit condition, QA
// round 16 (e) and N5): the north-west drop (.01, mach.bg.pipe_r112_drop, R112's post as a pipe drop to 6.0 ft) read
// as a tell at R004 and a mid-air fault at W04 and W08, and is taken out with its asset; the cap keeps its id .02.
// Machinery pass 31 (D161): the north-west end closed with the cap's shape and hung by one flat strap to the north
// flange edge of the frame-line chord on Y 149.556 (.03, mach.bg.pipe_r112_nw_end; in the member's frame because an
// origin at that end would stand in the magneto line envelope).
const gR112Ends: Group = { id: 'r112_member_ends', photo: ['R004', 'R112'], confidence: 'low', state: 'AB', what: 'Ends of bg.r112_member.01: caps; NW strap to the chord', why: 'SE: R004 shows no continuation beyond member A at u 20. NW: estimate (D161). docs/sources.md, machinery passes 29 to 31.' };
groups.push(gR112Ends);
place(gR112Ends, 'mach.bg.pipe_r112_cap', 589.96, 141.309, 125.179, 0, { check: false, n: 2 });
place(gR112Ends, 'mach.bg.pipe_r112_nw_end', 589.96, 141.309, 125.179, 0, { check: false, n: 3, note: 'NW end: cap, strap to the chord (D161)' });

// 18. R004, the target plate (machinery pass 27; D138 ruling 1; docs/research/check4_target_plate.md W2, W3, W9).
// Placed by world position reasoned from the plate (S001 p.110 lower, leaf 133) and the plan, not by frame position
// (D138 ruling 4: the R004 camera may be off); frame positions below are only what each piece shows through the
// current world/cameras/R004.json.
// (a) W3: the plate's tall packed pale stacks (x 0.66-0.88, y 0.38-0.62) stand where rack 1 of section 4 stands
//     (x 0.63-0.87). The racks' file is in the background bake and is not changed (its six lowest wheels per stack
//     stay). Machinery pass mach-stacks (QA round 18: every stack the same height and alignment, R004, W06, W08): the
//     loose wheels on them are single flywheels (prop.bg.flywheel_stock), 0 to 3 per stack, seeded per stack and
//     wheel by world/src/stackVary.ts (count, lean, turn, offset, a few well out of line or tilted); the runtime draws
//     the tilt and a per-wheel tone through the same module. Ids are fixed per slot (rack i, shelf s, stack k, wheel e:
//     n = 36 i + 12 s + 3 k + e + 1), so an empty slot leaves a gap. They replace prop.bg.rack_flywheel_fill (one
//     mesh, the same seeded stacks on both racks). Static stock: the simulated finished racks
//     (prop.rack.magneto_finished, magneto_B.json) are not touched.
const gR004Stacks: Group = { id: 'r004_stacks', photo: ['R004'], confidence: 'low', state: 'B', what: 'R004: loose finished flywheels on the stacks of the flywheel racks of section 4', why: 'R004 (S001 p.110 lower): at x 0.66-0.88, y 0.38-0.62 of the crop at least four tall stacks of pale round parts, six to seven parts high, packed edge to edge into an almost solid wall, irregular in height and lean (check4_target_plate.md W3). The static racks of section 4 carry six wheels per stack in their own mesh; 0 to 3 loose wheels lie on each (six to nine per stack and shelf), with a seeded lean, turn and offset per wheel (world/src/stackVary.ts). Estimate, low.' };
groups.push(gR004Stacks);
placements.filter((p) => p.group === gFly.id).forEach((r, i) => {
  const slot = (sh: number, k: number, e: number) => 36 * i + 12 * sh + 3 * k + e + 1;
  const c = Math.cos((r.rotZ * Math.PI) / 180), s = Math.sin((r.rotZ * Math.PI) / 180);
  for (const w of looseWheels(r.id, (sh, k, e) => `bg.${gR004Stacks.id}.${String(slot(sh, k, e)).padStart(2, '0')}`)) {
    place(gR004Stacks, 'prop.bg.flywheel_stock', r.at.X + c * w.x - s * w.y, r.at.Y + s * w.x + c * w.y, r.rotZ + w.yawDeg, w.z, { check: false, n: slot(w.shelf, w.stack, w.j - RACK.baked), note: `on ${r.id}, shelf ${w.shelf + 1}, stack ${w.stack + 1}, wheel ${w.j + 1}` });
  }
});
// (b) W2 and W9: the overhead pipe lattice and its drop pipes over the east end of the line bay, and the service pipe
//     on the left column. Both states: no plate shows the room without them (rules.statesOnlyWherePhotosDiffer).
//     Lattice segments on the valley lines X 562.4, 582.2 and 602.1 (the bay R004 looks along, the plate's top 40 %),
//     origin on the girder row Y 141.5 (runs at Y 143.0-146.5 and 155.0-157.5, 10.6-11.2 ft; clearances in
//     build_background.py LATTICE_RUNS). Drop pipes from the 10.6-ft runs: on Y 145.0 over the north piston bench of
//     section 7 at X 570.0 (between its men at the vises, 1.5 ft east of the lamp at (568.5, 144.9); the plate's
//     drop at x 0.36), and on Y 157.5 at X 588.9 north of the finished rack (the plate's drop at x 0.85, left of the
//     right-hand column). The plate's verticals at x 0.47 and 0.52 are not given drops: the drop cords on Y 149.5
//     (dress.cord10, x 0.47) and the lamps on the line axis (x 0.53-0.55) and the spanned drive belt (x 0.48) already
//     stand there. The column pipe on the left column (582.231, 141.5), 0.7 ft north of its axis (plate x 0.19-0.205).
const gR004Pipes: Group = { id: 'r004_pipes', photo: ['R004'], confidence: 'low', state: 'AB', what: 'R004: thin pipe runs at several levels over the east end of the line bay, two drop pipes, a service pipe with fittings and a collar on the left column', why: 'R004 (S001 p.110 lower; check4_target_plate.md W2, W9): the top 40 % of the plate is a dense lattice of thin horizontal members at many levels lit along their edges, vertical drop pipes (x 0.36, 0.85) and small pale fittings; the left column carries a collar and a thinner pipe beside it with fittings. Service (steam, air, water) not determinable; sizes and heights estimates reasoned from the plate through world/cameras/R004.json and the existing overhead.' };
groups.push(gR004Pipes);
for (const X of COLX.filter((x) => x > 560 && x < 605)) place(gR004Pipes, 'mach.bg.pipe_lattice', X, 141.5, 0, 0, { check: false, note: 'overhead lattice segment, valley line to valley line' });
place(gR004Pipes, 'mach.bg.pipe_drop', 570.0, 145.0, 0, 0, { check: false, note: 'drop from the 10.6-ft run on Y 145.0 over the north piston bench (plate x 0.36)' });
place(gR004Pipes, 'mach.bg.pipe_drop', 588.9, 157.5, 0, 0, { check: false, note: 'drop from the 10.6-ft run on Y 157.5 north of the finished rack (plate x 0.85)' });
{
  const cx = COLX.find((x) => Math.abs(x - 582.23) < 0.05);
  if (cx === undefined) throw new Error('section 18: column X 582.23 not in the grid');
  place(gR004Pipes, 'mach.bg.pipe_column', cx, 141.5, 0, 0, { check: false, note: 'left column of R004 (plate x 0.155-0.19); pipe 0.7 ft north of the column axis' });
}

// 19. Standing runs on the piston benches (machinery pass 32; QA round 16 N3: R110 "tidy pale blocks and boxes on a
// clean bench", R111 "sparse bench with a few pale objects", R112 "tidy bench with a few blocks"). The baked standing
// clusters of section 8 (prop.bg.wip.piston_rod_block) have eight-sided, hard-edged pistons that render as blocks,
// and their file is in the background bake (its hash is checked), so it cannot be rebuilt. On every piston bench:
// (a) each such cluster is taken out (its id stays a gap, so no other id, and no baked placement's lightmap entry,
//     moves) and two runs of the new round, smooth-shaded prop.bg.wip.pr_stand stand in its place, along its axis;
// (b) the free bench top between the loads of sections 8 and 12 is filled with more runs, in four lanes along the
//     bench, each run seeded (end for end, +-7 deg, a little off its lane, gaps from touching to 0.3 ft, now and then
//     an empty stretch). R110 (S001 p.105) shows the assemblies standing on their crowns in runs along the bench on
//     both sides of the slide, skirts almost touching, from the near end to the far end of the visible top; R112
//     (S001 p.107 lower) a packed mass of open big-end eyes at the near end. Counts and places are seeded estimates.
// No run may overlap (plan boxes of the manifest footprints, rotated, 0.02 ft apart) any other bench-top piece of
// either layer, or leave the band
// |local Y| <= STAND_BAND (the men's work pieces lie at |Y| 1.65-1.85 ft, their hands over them; vises at the edges).
// The State B work-slide (machinery pass mach-slide: 14 ft on the centre line, falling from 1.5 ft over the top to the
// top) is not crossed in State B: a run under its plan box stands in State A only.
// Runs stand at the bench top (BENCH_TOP), so none floats or sinks. Both layers' bench benches come from section 8's
// pistonBenches; a run takes its bench's state (AB benches: bench_stand; State B benches: bench_stand_nb). Fetched
// after the first view and probe-lit (world/src/background.ts BG_LATE_ASSETS).
const STAND_WHY = 'R110 (S001 p.105, "South bench, looking east"; plate crop of world/cameras/R110.json): piston-and-rod assemblies standing on their crowns, rods up and leaning, skirts almost touching, in runs along the bench on both sides of the slide over the whole visible top; R112 (S001 p.107 lower): a packed mass of open big-end eyes at the near end; R111 (S001 p.107 upper): parts crowding the top. The pieces are those of S001 pp.105-109 (Model T piston 3.75 in, S001 p.18; drop-forged rod, S001 p.197). Runs replace the baked standing clusters of section 8, whose eight-sided pistons render as blocks (machinery pass 32). Number, places and turns are seeded estimates (make_background.ts section 19).';
const gStand: Group = { id: 'bench_stand', photo: ['R110', 'R111', 'R112'], confidence: 'low', state: 'A', what: 'State A since machinery pass mach-blockg (D202 ruling 2; the State B tops: section 21): runs of piston-and-rod assemblies standing on their crowns (prop.bg.wip.pr_stand) on the piston-and-rod benches of both states, in place of the standing clusters of section 8 and between the other loads (machinery pass 32)', why: `${STAND_WHY} Both states, as bench_load_ab (S001 p.105: the same work at the same benches in 1913), until machinery pass mach-blockg (D202 ruling 2): State A only; the State B tops follow S001's part supply (section 21). Estimate, low.` };
groups.push(gStand);
// mach-blockg: the State B pieces of the layout before that pass which this walk met and which are now moved or gone:
// the block G at local (-5.8, -0.5) on both benches and the North Bench's tote on its top at the west end (W + 0.72,
// +1.05, 96 deg); with the State B piles of section 8 (GHOST_B) they keep their places in the walk (not drawn), so the
// State A runs stand where they stood. The block G at its new place is left out of the walk.
for (const b of pistonBenches) {
  GHOST_B.push({ asset: BLOCK_ASSET, X: r3(b.at.X - 5.8), Y: r3(b.at.Y - 0.5), rotZ: 0 });
  if (b.id.startsWith(`${FAR_PREFIX}far_piston_bench_north.`)) GHOST_B.push({ asset: 'prop.bg.tote_assemblies', X: r3(b.at.X - 7 + 0.72), Y: r3(b.at.Y + 1.05), rotZ: 96 });
}
{
  const STAND = 'prop.bg.wip.pr_stand', BLOCK = 'prop.bg.wip.piston_rod_block';
  const STAND_BAND = 1.6, STAND_END = 6.85, GAP = 0.02, HAND_CLEAR = 0.45;
  const WORK_PIECES = ['prop.bg.wip.rod_parts', 'prop.bg.wip.piston_rod'];
  const benchTop = (p: { at: P }, b: { at: P }) => Math.abs(p.at.X - b.at.X) <= 7.2 && Math.abs(p.at.Y - b.at.Y) <= 2.6 && Math.abs((p.at.Z ?? 0) - BENCH_TOP) < 0.05;
  // plan rectangles of the manifest footprints, turned with the piece (oriented, not the axis-aligned box of fp():
  // the loads of section 8 are turned up to 20 deg and their axis-aligned boxes cover most of the free top)
  interface Rect { c: [number, number][]; x0: number; x1: number; y0: number; y1: number }
  const rect = (asset: string, X: number, Y: number, rotZ: number, grow = 0): Rect => {
    const f0 = man.get(asset)?.footprint_ft as number[] | undefined;
    if (!f0) throw new Error(`section 19: no footprint for ${asset}`);
    const f = [f0[0] - grow, f0[1] + grow, f0[2] - grow, f0[3] + grow];
    const c = [[f[0], f[2]], [f[1], f[2]], [f[1], f[3]], [f[0], f[3]]].map(([x, y]) => { const q = rot(x, y, rotZ); return [X + q.x, Y + q.y] as [number, number]; });
    return { c, x0: Math.min(...c.map((v) => v[0])), x1: Math.max(...c.map((v) => v[0])), y0: Math.min(...c.map((v) => v[1])), y1: Math.max(...c.map((v) => v[1])) };
  };
  // separating-axis test of two convex quads, with GAP of clearance
  const overlaps = (a: Rect, b: Rect) => {
    for (const q of [a.c, b.c]) for (let i = 0; i < 4; i++) {
      const [x0, y0] = q[i], [x1, y1] = q[(i + 1) % 4];
      const l = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / l, ny = (x1 - x0) / l;
      const pa = a.c.map((v) => v[0] * nx + v[1] * ny), pb = b.c.map((v) => v[0] * nx + v[1] * ny);
      if (Math.max(...pa) + GAP <= Math.min(...pb) || Math.max(...pb) + GAP <= Math.min(...pa)) return false;
    }
    return true;
  };
  const removed = new Set<string>();
  for (const b of pistonBenches) {
    const g = gStand;   // env-pistonbench: both benches in both states (bench_stand_nb is gone)
    const h = (k: number, salt: number) => hash01(Math.round(b.at.X * 10), Math.round(b.at.Y * 10), k * 37 + salt + 9100);
    const onTop = [...placements, ...farPl].filter((p) => p !== b && benchTop(p, b) && p.asset !== STAND && p.asset !== BLOCK_ASSET);
    const blocks = onTop.filter((p) => p.asset === BLOCK);
    for (const p of blocks) removed.add((p as Placement).id);
    // the men's work pieces (the piece at each man's hands, sections 1, 7 and 12) keep HAND_CLEAR all round, so no run
    // stands under a hand or a forearm reaching to it
    // machinery pass mach-slide: the State B work-slide is kept out of the shared list, so the State A top does not
    // depend on it (no slide there, S001 p.106); since mach-blockg every run is State A anyway
    const taken: Rect[] = onTop.filter((p) => p.asset !== BLOCK && p.asset !== SLIDE_ASSET).map((p) => rect(p.asset, seedXY(p).X, seedXY(p).Y, seedRot(p), WORK_PIECES.includes(p.asset) ? HAND_CLEAR : 0));
    for (const q of GHOST_B) if (Math.abs(q.X - b.at.X) <= 7.2 && Math.abs(q.Y - b.at.Y) <= 2.6) taken.push(rect(q.asset, q.X, q.Y, q.rotZ));
    let n = 0;
    const fits = (bx: Rect) => bx.y0 >= b.at.Y - STAND_BAND && bx.y1 <= b.at.Y + STAND_BAND && bx.x0 >= b.at.X - STAND_END && bx.x1 <= b.at.X + STAND_END && !taken.some((t) => overlaps(bx, t));
    const put = (X: number, Y: number, rotZ: number, why: string) => {
      const bx = rect(STAND, X, Y, rotZ);
      if (!fits(bx)) return false;
      taken.push(bx);
      n++;
      place(g, STAND, X, Y, rotZ, BENCH_TOP, { check: false, note: `on ${b.id}, run ${n} (seeded): ${why}` });
      return true;
    };
    // (a) two runs where each standing cluster stood, along its axis (one may not fit beside a neighbour: then it is left out)
    blocks.forEach((p, i) => {
      for (const s of [-1, 1]) {
        const a = (p.rotZ * Math.PI) / 180;
        const off = 0.66 + h(i * 2 + (s > 0 ? 1 : 0), 1) * 0.06;
        const rz = p.rotZ + (h(i * 2 + (s > 0 ? 1 : 0), 2) < 0.5 ? 0 : 180) + (h(i * 2 + (s > 0 ? 1 : 0), 3) - 0.5) * 16;
        put(p.at.X + s * off * Math.cos(a), p.at.Y + s * off * Math.sin(a), rz, `in place of the standing cluster ${(p as Placement).id}`);
      }
    });
    // (b) the free top, four lanes along the bench, west to east
    // (the run's footprint is not centred on its origin, so each try steps the run across its lane until it fits)
    for (const [li, lane] of [-1.12, -0.3, 0.3, 1.12].entries()) {
      let x = -STAND_END + 0.66 + h(li, 4) * 0.3, k = 0, after = false;
      while (x < STAND_END - 0.6 && k < 400) {
        k++;
        // now and then an empty stretch after a run (drawn only after a run, so a blocked stretch does not also skip)
        if (after && h(li * 100 + k, 5) < 0.12) { x += 0.4 + h(li * 100 + k, 6) * 0.8; after = false; continue; }
        const rz = (h(li * 100 + k, 7) < 0.5 ? 0 : 180) + (h(li * 100 + k, 8) - 0.5) * 14;
        const y0 = lane + (h(li * 100 + k, 9) - 0.5) * 0.12;
        const ok = [0, -0.05, 0.05, -0.1, 0.1, -0.15, 0.15, -0.2, 0.2].some((dy) => put(b.at.X + x, b.at.Y + y0 + dy, rz, `free top, lane ${li + 1}`));
        x += ok ? 1.32 + h(li * 100 + k, 10) * 0.3 : 0.1;
        after = ok;
      }
    }
  }
  // the standing clusters taken out leave their ids as gaps (the bake's per-placement entries are keyed by id)
  for (let i = placements.length - 1; i >= 0; i--) if (removed.has(placements[i].id)) placements.splice(i, 1);
}

// 20. Small dressing on and round the piston benches (machinery pass 33; QA round 17: "benches sparse against the
// plates' clutter", "the near strip at R111 bare"). Kinds by source (docs/research/mach_pass33.md, source table):
// loose small parts lying on the bench top and on the floor (prop.bg.wip.litter: S001 pp.106, 197; R112 "among loose
// parts"; R001 floor, S107) and open sheet-iron cans of small parts (prop.bg.can_parts: S001 p.272 "box or can";
// R110 "pistons in cans", hist_r18; R111 parts boxes on the bench). Not added, because no source shows them on or by
// these benches: stools (S001 p.111: the men stand), rags (seen on other lines only, R108 and S001 p.120). Places,
// counts and turns are seeded (no plate pixel positions, D082/D087); density is an estimate (the plates show the
// tops crowded edge to edge, R110 to R112). Per piston bench:
//  (a) along both long edges, in the strip |local Y| 1.0-1.95 ft that section 19 leaves free (the runs keep |Y| <= 1.6),
//      cans and litter patches wherever they clear every other bench-top piece (oriented plan boxes, 0.02 ft apart),
//      the vise bodies (X -5, 0, 5; |Y| >= 1.5) and each man's work piece grown by 0.45 ft (his hands and forearm);
//  (b) on the floor, a litter patch at each bench end and against the outer legs, checked like section 11's floor
//      stock (every obstacle, the men's 1.8-ft boxes included, 0.15 ft margin; 3 ft from every camera in plan).
// Probe-lit, outside the bake record, fetched after the first view (BG_LATE_ASSETS). Group state as the bench.
const DRESS_WHY = 'Kinds: loose pins, nuts, bolts, rods and a wrench (S001 pp.106, 197; R112, S001 p.107 lower: assemblies among loose parts; floor: R001, S107, and hist_r18 item 8); open sheet-iron cans of small parts (S001 p.272: "in a box or can"; R110, hist_r18 item 3: "pistons in cans"; R111: parts boxes on the bench). Places, counts and turns are seeded estimates (make_background.ts section 20), not plate positions.';
const gDress: Group = { id: 'bench_dress', photo: ['R110', 'R111', 'R112'], confidence: 'low', state: 'AB', what: 'loose small parts and cans of small parts along the bench edges and on the floor round the piston-and-rod benches (machinery pass 33)', why: `${DRESS_WHY} Both states, as the benches; the bench tops are dressed per state since env-pistonbench (D199), round each state's vises and work places (7 a side in A, 3 a side in B; S001 pp.106, 108). Since machinery pass mach-blockg (D202 ruling 2) the State B tops carry no seeded dressing (their pieces: S001's part supply, section 21, group bench_supply); the floor litter stays in both states. Estimate, low.` };
groups.push(gDress);
{
  const LITTER = 'prop.bg.wip.litter', CAN = 'prop.bg.can_parts';
  const GAP = 0.02, HAND_CLEAR = 0.45, EDGE_IN = 1.0, EDGE_OUT = 1.95, END = 6.85;
  const WORK_PIECES = ['prop.bg.wip.rod_parts', 'prop.bg.wip.piston_rod'];
  const benchTop = (p: { at: P }, b: { at: P }) => Math.abs(p.at.X - b.at.X) <= 7.2 && Math.abs(p.at.Y - b.at.Y) <= 2.6 && Math.abs((p.at.Z ?? 0) - BENCH_TOP) < 0.05;
  interface Rect { c: [number, number][]; x0: number; x1: number; y0: number; y1: number }
  const rectOf = (f: number[], X: number, Y: number, rotZ: number, grow = 0): Rect => {
    const g = [f[0] - grow, f[1] + grow, f[2] - grow, f[3] + grow];
    const c = [[g[0], g[2]], [g[1], g[2]], [g[1], g[3]], [g[0], g[3]]].map(([x, y]) => { const q = rot(x, y, rotZ); return [X + q.x, Y + q.y] as [number, number]; });
    return { c, x0: Math.min(...c.map((v) => v[0])), x1: Math.max(...c.map((v) => v[0])), y0: Math.min(...c.map((v) => v[1])), y1: Math.max(...c.map((v) => v[1])) };
  };
  const rect = (asset: string, X: number, Y: number, rotZ: number, grow = 0) => {
    const f = man.get(asset)?.footprint_ft as number[] | undefined;
    if (!f) throw new Error(`section 20: no footprint for ${asset}`);
    return rectOf(f, X, Y, rotZ, grow);
  };
  const overlaps = (a: Rect, b: Rect) => {
    for (const q of [a.c, b.c]) for (let i = 0; i < 4; i++) {
      const [x0, y0] = q[i], [x1, y1] = q[(i + 1) % 4];
      const l = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / l, ny = (x1 - x0) / l;
      const pa = a.c.map((v) => v[0] * nx + v[1] * ny), pb = b.c.map((v) => v[0] * nx + v[1] * ny);
      if (Math.max(...pa) + GAP <= Math.min(...pb) || Math.max(...pb) + GAP <= Math.min(...pa)) return false;
    }
    return true;
  };
  for (const b of pistonBenches) {
    const g = gDress;   // env-pistonbench: both benches in both states (bench_dress_nb is gone)
    const h = (k: number, salt: number) => hash01(Math.round(b.at.X * 10), Math.round(b.at.Y * 10), k * 41 + salt + 9300);
    // env-pistonbench: the vises and work places differ by state (7 a side in A, 3 a side in B), so the top is dressed
    // once per state, each walk against that state's pieces (same seeds: what fits in both lies in the same place).
    // Machinery pass mach-blockg (D202 ruling 2): the State B top is no longer dressed here; its pieces are S001's part
    // supply at the vises (section 21). The State A walk is unchanged. The floor (b) stays in both states.
    for (const st of ['A'] as State[]) {
    const onTop = [...placements, ...farPl].filter((p) => p !== b && benchTop(p, b) && (p.state === st || p.state === 'AB'));
    const taken: Rect[] = onTop.map((p) => rect(p.asset, seedXY(p).X, seedXY(p).Y, seedRot(p), WORK_PIECES.includes(p.asset) ? HAND_CLEAR : 0));
    // the vise bodies: since env-pistonbench placements of prop.bg.vise_piston (group piston_vises), already in onTop;
    // before, the fixed vises of prop.bg.bench_flat at X -5, 0, 5
    // (a) the edge strips, west to east, each side its own seeded walk
    for (const side of [-1, 1]) {
      let x = -END + 0.3 + h(side + 2, 1) * 0.4, k = 0;
      while (x < END - 0.3 && k < 200) {
        k++;
        const kk = (side + 2) * 1000 + k;
        if (h(kk, 2) < 0.18) { x += 0.5 + h(kk, 3) * 0.9; continue; }      // an empty stretch
        const asset = h(kk, 4) < 0.45 ? CAN : LITTER;
        const rz = asset === CAN ? h(kk, 5) * 360 : (h(kk, 5) < 0.5 ? 0 : 180) + (h(kk, 6) - 0.5) * 12;
        let ok = false;
        for (const dy of [0, 0.1, -0.1, 0.2, -0.2, 0.3]) {
          const yc = side * (asset === CAN ? 1.55 : 1.45) + side * dy;
          const bx = rect(asset, b.at.X + x, b.at.Y + yc, rz);
          if (bx.y0 < b.at.Y - EDGE_OUT || bx.y1 > b.at.Y + EDGE_OUT || bx.x0 < b.at.X - END || bx.x1 > b.at.X + END) continue;
          if ((side > 0 ? bx.y0 - b.at.Y : b.at.Y - bx.y1) < EDGE_IN) continue;   // wholly inside the edge strip
          if (taken.some((t) => overlaps(bx, t))) continue;
          taken.push(bx);
          place(g, asset, b.at.X + x, b.at.Y + yc, rz, BENCH_TOP, { check: false, state: st, note: `${side > 0 ? 'north' : 'south'} edge of ${b.id} (seeded)` });
          ok = true;
          break;
        }
        x += ok ? (asset === CAN ? 0.6 : 1.2) + h(kk, 7) * 0.4 : 0.2;
      }
    }
    // (a2) loose parts in what is left of the top between the runs and loads (four lanes, as section 19)
    for (const [li, lane] of [-0.95, -0.35, 0.35, 0.95].entries()) {
      let x = -END + 0.6 + h(li + 10, 1) * 0.5, k = 0;
      while (x < END - 0.6 && k < 200) {
        k++;
        const kk = (li + 10) * 1000 + k;
        const rz = (h(kk, 5) < 0.5 ? 0 : 180) + (h(kk, 6) - 0.5) * 24;
        const ok = [0, 0.08, -0.08, 0.16, -0.16].some((dy) => {
          const bx = rect(LITTER, b.at.X + x, b.at.Y + lane + dy, rz);
          if (bx.y0 < b.at.Y - EDGE_OUT || bx.y1 > b.at.Y + EDGE_OUT || bx.x0 < b.at.X - END || bx.x1 > b.at.X + END || taken.some((t) => overlaps(bx, t))) return false;
          taken.push(bx);
          place(g, LITTER, b.at.X + x, b.at.Y + lane + dy, rz, BENCH_TOP, { check: false, state: st, note: `top of ${b.id}, between the loads (seeded)` });
          return true;
        });
        x += ok ? 1.3 + h(kk, 7) * 0.6 : 0.2;
      }
    }
    }
    // (b) floor litter at the ends and against the outer legs
    const tries: [number, number, string][] = [[-7.0 - 0.75, 0, 'west end'], [7.0 + 0.75, 0, 'east end'], [-6.0, -2.55, 'south leg'], [6.0, 2.55, 'north leg'], [-6.0, 2.55, 'north leg'], [6.0, -2.55, 'south leg']];
    tries.forEach(([lx, ly, where], i) => {
      if (h(i + 50, 10) > 0.75) return;
      const rz = (Math.abs(ly) > 0 ? 0 : 90) + (h(i + 50, 11) - 0.5) * 60;
      const X = b.at.X + lx + (h(i + 50, 12) - 0.5) * 0.6, Y = b.at.Y + ly + (h(i + 50, 13) - 0.5) * 0.4;
      const fb = { ...fp(LITTER, X, Y, rz, 0.15), tag: '' };
      const o = obstacles.find((q) => q.tag !== b.id && fb.x0 < q.x1 && fb.x1 > q.x0 && fb.y0 < q.y1 && fb.y1 > q.y0);
      if (o) { skipped.push(`bench_dress ${LITTER} at (${r3(X)}, ${r3(Y)}) hits ${o.tag}`); return; }
      const e = halfExt(LITTER, rz);
      if (Math.min(...camPts.map((c) => Math.hypot(X - c.p[0], Y - c.p[1]))) - Math.hypot(e.hx, e.hy) < 3.0) { skipped.push(`bench_dress ${LITTER} at (${r3(X)}, ${r3(Y)}) within 3 ft of a camera`); return; }
      const p = place(g, LITTER, X, Y, rz, 0, { check: false, note: `floor, ${where} of ${b.id} (seeded)` });
      if (p) obstacles.push({ ...fb, tag: p.id });
    });
  }
}

// 21. State B part supply on the piston benches (machinery pass mach-blockg, D202 ruling 2). The State B bench tops are
// seeded from S001's text, not from the plates (D082): the p.104 drawing marks only the vises V, the inspector's block
// G and the inspector I, so what stands at each vise is read from pp.106-109 and placed by rule. Each long side is one
// crew of three (p.108: "3 men on each side of bench and inspector at one end"), operations 1, 2 and 3 at the vises
// 2.5, 7.5 and 12.5 ft from the inspector's end (PB.newViseX). Which vise does which operation is not printed: an
// estimate, operation 3 at the east vise, under the slide's high end (1.2 ft over the top there, 0.03 ft at the
// west vise; p.109: the finished assembly is dropped on the slide, which "delivers the completed assemblies close in
// front of the inspector"), so the work moves east along the bench and the finished assemblies slide back west.
//   operation 1 (p.108: "Drive out pin, oil pin, enter pin-end in piston"): the pistons as they come, "with the pins in
//     the pistons" (p.106; prop.bg.wip.piston_pins, six), and a box of oil (p.108, old style: "dipping end in box of
//     oil"; p.106: tools the same now; prop.bg.oil_box);
//   between operations 1 and 2, 30 in from each vise (p.109: "The vises are 60 inches apart, so that there is only 30
//     inches reach required for the pistons and pins, which are placed on the bench after operation 1, ready to hand
//     to the man who performs operation 2"): two pistons, pins entered at one end (prop.bg.wip.piston_pin_out);
//   operation 2 ("Place rod in piston, pass pin through rod and piston, ... turn screw in with brace"): the rods, which
//     "come to the bench by themselves" (p.106; prop.bg.wip.rods, four), and a can of pinch screws (prop.bg.can_parts);
//   between operations 2 and 3, 30 in from each vise (p.109: "who in turn places the pistons where they are readily
//     reached for operation 3"): two assemblies lying (prop.bg.wip.piston_rod);
//   operation 3 ("Tighten screw with open wrench, place cotter-pin, by hand, spread cotter-pin ends"): a can of cotter
//     pins (prop.bg.can_parts). Its output goes on the slide (p.109: "The slide is used for the completed assembly only").
// Everything stands inboard of its vise, in the strip between the slide (|local Y| 0.33 ft) and the vises and work
// pieces at the edges. Counts, the exact places and the side of the vise are estimates; the hand tools (hammer,
// screwdriver, brace, open wrench, spreading tool) are not drawn. The generator checks every piece against every other
// State B bench-top piece (oriented plan boxes, SUP_GAP apart), the slide's plan box and the bench edge, and stops on a
// clash. Probe-lit, fetched after the first view (BG_LATE_ASSETS), no key shadow. Last section, own group and ids.
const gSupply: Group = { id: 'bench_supply', photo: ['R110', 'R111', 'R112'], confidence: 'low', state: 'B', what: 'State B part supply at the vises of both piston-and-rod benches, read from S001\'s text (machinery pass mach-blockg): at operation 1 the pistons with their pins and a box of oil, between operations 1 and 2 two pistons with the pins entered, at operation 2 the rods and a can of pinch screws, between operations 2 and 3 two assemblies, at operation 3 a can of cotter pins', why: 'S001 p.106: "The pistons and pins come to the piston-and-rod-assembling bench with the pins in the pistons. The rods come to the bench by themselves."; "Operations, tools, and benches were the same as now used"; p.108 (new style): "3 men on each side of bench and inspector at one end", operation 1 "Drive out pin, oil pin, enter pin-end in piston", operation 2 "Place rod in piston, pass pin through rod and piston, with screw-driver turn pin to position to take screw, turn screw in with brace", operation 3 "Tighten screw with open wrench, place cotter-pin, by hand, spread cotter-pin ends with special tool"; old style operation 2 "Oil pin, by dipping end in box of oil"; p.109: "The vises are 60 inches apart, so that there is only 30 inches reach required for the pistons and pins, which are placed on the bench after operation 1, ready to hand to the man who performs operation 2, who in turn places the pistons where they are readily reached for operation 3. The slide is used for the completed assembly only". The p.104 drawing marks only V, G and I. Which vise does which operation (operation 3 at the east vise, under the slide\'s high end), counts and exact places are estimates (make_background.ts section 21); the photo refs name the plates of these benches, from which nothing here is measured or seeded (D082). Estimate, low.' };
groups.push(gSupply);
{
  const SUP_GAP = 0.05, EDGE = 1.95;
  const [x1, x2, x3] = PB.newViseX;
  interface Rect { c: [number, number][] }
  const rect = (asset: string, X: number, Y: number, rotZ: number, grow = 0): Rect => {
    const f0 = man.get(asset)?.footprint_ft as number[] | undefined;
    if (!f0) throw new Error(`section 21: no footprint for ${asset}`);
    const f = [f0[0] - grow, f0[1] + grow, f0[2] - grow, f0[3] + grow];
    return { c: [[f[0], f[2]], [f[1], f[2]], [f[1], f[3]], [f[0], f[3]]].map(([x, y]) => { const q = rot(x, y, rotZ); return [X + q.x, Y + q.y] as [number, number]; }) };
  };
  const overlaps = (a: Rect, b: Rect) => {
    for (const q of [a.c, b.c]) for (let i = 0; i < 4; i++) {
      const [x0, y0] = q[i], [xx, yy] = q[(i + 1) % 4];
      const l = Math.hypot(xx - x0, yy - y0), nx = -(yy - y0) / l, ny = (xx - x0) / l;
      const pa = a.c.map((v) => v[0] * nx + v[1] * ny), pb = b.c.map((v) => v[0] * nx + v[1] * ny);
      if (Math.max(...pa) + SUP_GAP <= Math.min(...pb) || Math.max(...pb) + SUP_GAP <= Math.min(...pa)) return false;
    }
    return true;
  };
  const benchTop = (p: { at: P }, b: { at: P }) => Math.abs(p.at.X - b.at.X) <= 7.2 && Math.abs(p.at.Y - b.at.Y) <= 2.6 && Math.abs((p.at.Z ?? 0) - BENCH_TOP) < 0.05;
  // [asset, local x, |local y| (towards the side), rotZ, what]: s = +1 north side, -1 south side
  const kit = (s: number): [string, number, number, number, string][] => [
    ['prop.bg.wip.piston_pins', x1, 0.95, 0, 'operation 1: pistons with their pins, as they come to the bench (S001 p.106)'],
    ['prop.bg.oil_box', x1 - s * 0.85, 1.0, 0, 'operation 1: box of oil for the pin (S001 p.108)'],
    ['prop.bg.wip.piston_pin_out', (x1 + x2) / 2, 1.0, 0, 'after operation 1: pistons with the pins entered, 30 in from each vise (S001 p.109)'],
    ['prop.bg.wip.rods', x2 - s * 0.45, 0.95, 0, 'operation 2: rods, which come to the bench by themselves (S001 p.106)'],
    ['prop.bg.can_parts', x2 - s * 1.3, 1.0, 20 + s * 35, 'operation 2: can of pinch screws (S001 p.108)'],
    ['prop.bg.wip.piston_rod', (x2 + x3) / 2 - s * 0.35, 0.70, 90, 'after operation 2: assemblies placed for operation 3, 30 in from each vise (S001 p.109)'],
    ['prop.bg.wip.piston_rod', (x2 + x3) / 2 - s * 0.35, 1.10, 90, 'after operation 2: assemblies placed for operation 3, 30 in from each vise (S001 p.109)'],
    ['prop.bg.can_parts', x3 - s * 0.8, 1.0, 75 - s * 25, 'operation 3: can of cotter pins (S001 p.108)'],
  ];
  for (const b of pistonBenches) {
    const onTop = [...placements, ...farPl].filter((p) => p !== b && benchTop(p, b) && (p.state === 'B' || p.state === 'AB'));
    const taken: { r: Rect; id: string }[] = onTop.map((p) => ({ r: rect(p.asset, p.at.X, p.at.Y, p.rotZ), id: (p as Placement).id }));
    for (const s of [1, -1]) for (const [asset, lx, ay, rz, what] of kit(s)) {
      const X = b.at.X + lx, Y = b.at.Y + s * ay, rotZ = s > 0 ? rz : rz + 180;
      const r = rect(asset, X, Y, rotZ);
      const ys = r.c.map((v) => v[1] - b.at.Y);
      if (Math.min(...ys) < -EDGE || Math.max(...ys) > EDGE) throw new Error(`section 21: ${asset} at local (${lx}, ${s * ay}) of ${b.id} leaves the top`);
      const o = taken.find((t) => overlaps(r, t.r));
      if (o) throw new Error(`section 21: ${asset} at local (${lx}, ${s * ay}) of ${b.id} clashes with ${o.id}`);
      const p = place(gSupply, asset, X, Y, rotZ, BENCH_TOP, { check: false, note: `${s > 0 ? 'north' : 'south'} side of ${b.id}, ${what}` });
      if (p) taken.push({ r, id: p.id });
    }
  }
}

// Machinery pass mach-blockg (crowd-r35 merge): the two inspectors stand where their clip's work point meets block G at
// the drawing's place. Their obstacle boxes were pushed at their old places (person boxAt), so every walk above ran as
// before. A floor piece of both states that stands in an inspector's new box (his 1.8-ft square) is drawn in State A
// only (he is a State B man); a State B piece or any man there stops the run.
for (const q of INSPECTOR_YIELD) {
  const box = { x0: q.X - 0.9, x1: q.X + 0.9, y0: q.Y - 0.9, y1: q.Y + 0.9 };
  const inBox = (b: { x0: number; x1: number; y0: number; y1: number }) => b.x0 < box.x1 && b.x1 > box.x0 && b.y0 < box.y1 && b.y1 > box.y0;
  for (const p of placements) {
    const bb = man.get(p.asset)?.bbox_m;
    // pieces on the floor or a low shelf, up to his head (hung shafting and pipes pass over him)
    if ((p.at.Z ?? 0) > 2.0 || !man.get(p.asset)?.footprint_ft || !bb || (p.at.Z ?? 0) * FT + bb.min[1] > 1.9) continue;
    if (p.asset === 'prop.bg.sort_shelves') continue;   // his own shelves, placed clear of him (checked by check_men_work)
    if (!inBox(fp(p.asset, p.at.X, p.at.Y, p.rotZ, 0))) continue;
    if (p.state === 'AB' && q.state === 'B') { p.state = 'A'; p.note = `${p.note ? p.note + '; ' : ''}State A only: in State B the inspector ${q.id} stands here (mach-blockg)`; }
    else if (p.state === q.state) throw new Error(`mach-blockg: ${p.id} (${p.asset}) stands where inspector ${q.id} stands`);
  }
  for (const m of men) if (m.id !== q.id && (m.state === q.state || m.state === 'AB') && Math.hypot(m.at.X - q.X, m.at.Y - q.Y) < 1.8) throw new Error(`mach-blockg: man ${m.id} within 1.8 ft of inspector ${q.id}`);
}

// ---- camera counts (frustum test of the object centre; no occlusion) -------------------
function inFrame(cam: any, p: P, h: number) {
  const c = cam.position, t = cam.target;
  const f = [t.X - c.X, t.Y - c.Y, t.Z - c.Z];
  const fl = Math.hypot(...f);
  const fw = f.map((v) => v / fl);
  const up = [0, 0, 1];
  const rgt = [fw[1] * up[2] - fw[2] * up[1], fw[2] * up[0] - fw[0] * up[2], fw[0] * up[1] - fw[1] * up[0]];
  const rl = Math.hypot(...rgt);
  const r = rgt.map((v) => v / rl);
  const u = [r[1] * fw[2] - r[2] * fw[1], r[2] * fw[0] - r[0] * fw[2], r[0] * fw[1] - r[1] * fw[0]];
  const d = [p.X - c.X, p.Y - c.Y, p.Z + h - c.Z];
  const z = d[0] * fw[0] + d[1] * fw[1] + d[2] * fw[2];
  if (z < 1 || z > 200) return false;
  const tx = Math.tan(((cam.hfov_deg ?? 55) * Math.PI) / 360);
  const ty = tx / (cam.sensorAspect ?? 1.5);
  const x = (d[0] * r[0] + d[1] * r[1] + d[2] * r[2]) / z;
  const y = (d[0] * u[0] + d[1] * u[1] + d[2] * u[2]) / z;
  return Math.abs(x) <= tx && Math.abs(y) <= ty;
}
const cameras: Record<string, { state: string; objects: number; men: number }> = {};
for (const id of ['R001', 'R003', 'R004', 'R006', 'R108']) {
  const cam = J(`world/cameras/${id}.json`);
  const st = cam.state[0];
  const vis = (s: State) => s === 'AB' || s === st;
  cameras[id] = {
    state: st,
    objects: placements.filter((p) => vis(p.state) && inFrame(cam, p.at, Math.min(3, (man.get(p.asset).height_ft ?? 3) / 2))).length,
    men: men.filter((m) => vis(m.state) && inFrame(cam, m.at, 3)).length,
  };
}

// Machinery pass mach-farfield (D230 ruling 4, D223, D217 r2): the G/A audit of the groups that cite one matched
// photograph only (docs/research/bg_single_photo_audit.md). What is done here changes no bake input: the men are not in
// the layout digest (world/src/lit/layoutDigest.ts: background men are not hashed) and photo/why/note are not hashed
// either. Every PLACEMENT the audit removes stays until the night re-bake, because one placement less stales every
// bake part (D204 ruling 3, D232 lesson); the removal is queued as world/lighting/rebake_queue/mach-farfield_bg_audit.patch.
// (a) r003_bench: class A (a "dark mass" fill, no identifiable object at these places; audit B1). Its men leave now;
//     they are taken out after the walk, so every obstacle box and id the walk made stays as before. Benches and
//     pieces: queued.
// (b) line2_men: R001 shows "a man ... with his back to the camera, another beyond him": two men. The third has no
//     source (class A); and no matched frame holds any of the three under the current R001 pose.
const AUDIT_REMOVED_MEN = new Set(['bg.man.line2_men.03', ...men.filter((m) => m.group === 'r003_bench').map((m) => m.id)]);
for (let i = men.length - 1; i >= 0; i--) if (AUDIT_REMOVED_MEN.has(men[i].id)) men.splice(i, 1);
for (const p of placements) if (p.group === 'r003_bench' && p.note?.startsWith('work of ')) p.note = `${p.note}; the man is removed (D230 r4 audit, class A), the piece goes with the bench at the re-bake (rebake_queue/mach-farfield_bg_audit.patch)`;
// (c) r004_stacks: the extra wheels' heights and lean are amounts read off R004 (class A), kept because an unmatched
//     plate shows the same kind and arrangement: R040 upper (S001 p.420, leaf 445): flywheel discs in tall stacks of
//     uneven height beside the machines; S001 p.276 text: "the piles of fly-wheels at each machine". Re-cited.
gR004Stacks.photo = ['R004', 'R040'];
gR004Stacks.why = `${gR004Stacks.why} Re-cited by the D230 r4 audit (docs/research/bg_single_photo_audit.md): R004 gives the place (G); the stack heights and irregular lean rest on the unmatched R040 upper (S001 p.420, leaf 445: flywheel discs in tall stacks of uneven height) and S001 p.276 ("the piles of fly-wheels at each machine").`;
for (const p of placements) if (p.group === gR004Stacks.id) p.photo = gR004Stacks.photo;
// (d) north_bench: the benches are G (R001: men at benches beyond the line); the crew of 12 on three 14-ft benches is
//     kept on S001 p.108 (a bench of this form worked by 3 men on each side, at most 18 here). Re-cited.
gNorthBench.why = `${gNorthBench.why} D230 r4 audit: bench presence G (R001); the crew count rests on S001 p.108 ("3 men on each side of bench"), at most 18 on three benches, 12 placed.`;
// (e) r001_pulleys: the 36-in pulley is G (the plate's large spoked pulley at that place); the seven 24-in pulleys
//     carry a pitch read off R001 (class A) and are queued for removal with the re-bake (all eight are lightmapped).
gR001.why = `${gR001.why} D230 r4 audit: the 36-in pulley is G; the seven 24-in idlers (pitch from the plate, class A) are queued for removal at the re-bake (world/lighting/rebake_queue/mach-farfield_bg_audit.patch).`;

// Machinery pass 33: background_se.json is bundled into the first-view script, so every byte in it is a first-view
// byte. The seeded bench pieces (sections 8, 11, 19, 20) carry no per-placement note any more: theirs only said where
// and "seeded", which the group's what/why already say (the inspector then shows the asset's note). Section 20's
// pieces are written at 0.01 ft and 1 deg (inside its 0.02 ft clearance).
for (const p of placements) {
  if (/^bench_(load|stock|stand|dress)/.test(p.group)) delete p.note;
  if (p.group.startsWith('bench_dress')) {
    p.at.X = Math.round(p.at.X * 100) / 100;
    p.at.Y = Math.round(p.at.Y * 100) / 100;
    p.rotZ = Math.round(p.rotZ);
  }
}

const assets = [...new Set(placements.map((p) => p.asset))].sort().map((id) => {
  const m = man.get(id);
  return { id, file: m.file, simulated: false as const, own: id.includes('.bg.'), photo: m.photoRefs, confidence: 'low' as Conf, ...(id.includes('.bg.') ? {} : { note: 'existing asset of another layer, reused; placed here only' }) };
});

const out = {
  schema: 'background/0.1',
  about: 'Background layer around the magneto line (decision D014): what the slice-1 photographs show within about 80 ft of the line, as placements that are NOT simulated; since environment pass 7 (D025 item 3) also the men of the far-hall fill out to the plan boundaries (groups with farHall: true; their static pieces are dressing_se.json placements far.*). Nothing here has a station id or any link to the simulation; it has no effect on any KPI and must be excluded from utilisation and heatmap displays; the inspector shows "not yet simulated". The layer is switchable as a whole and is replaced group by group when a slice simulates that area.',
  generator: 'world/tools/make_background.ts (do not edit by hand: change the generator and re-run). Assets: world/blender/build_background.py + world/tools/pack_background.ts.',
  frame: 'plant frame, feet (world_scene.md §2): X east, Y north, Z up; rotZ in degrees counter-clockwise seen from above, applied to the asset as in world/src/instances.ts; asset origin and local axes per its manifest entry.',
  fields: {
    assets: '{id, file, simulated: false, own (true = built for this layer, ids mach.bg.* / prop.bg.*), photo: photograph ids the form comes from, confidence, note?}; triangle counts per LOD are in assets/manifest.json',
    groups: '{id, photo, confidence, state, what, why, period?, farHall?}: provenance of a set of placements and men; period marks items photographed outside the two modelled states; farHall marks the far-hall fill of environment pass 7 (D025 item 3), whose static pieces are dressing_se.json placements far.<group>.<nn> and whose men are listed here',
    placements: '{id (bg.<group>.<nn>), asset, at {X, Y, Z} feet, rotZ, state "A" | "B" | "AB", simulated: false, photo, confidence, group, note?}',
    men: '{id (bg.man.<group>.<nn>), at {X, Y, Z: 0} = feet (ankle midpoint, anim.json standOffDefinition), rotZ (a man with rotZ 0 faces plant -Y, i.e. south), body (b1-b5, char.worker.<body>), clip (idle-safe: looping and not flow-dependent in char.worker.anim.json), state, simulated: false, illustrative: true, photo, confidence, group}. Appearance: decode the id with world/src/workerVariant.ts decodeWorker() but keep the body given here.',
  },
  rules: { simulated: false, idleSafeClips: IDLE_SAFE, statesOnlyWherePhotosDiffer: true },
  assets,
  groups,
  placements,
  men,
};
const backgroundText = JSON.stringify(out, null, 1) + '\n';
// far-hall static pieces (section 7) into dressing_se.json: the generated lines far.* replace the previous
// ones; the hand-written part of the file is kept byte for byte
let dressingText = '';
{
  const dpath = join(root, 'world/layout/dressing_se.json');
  const lines = readFileSync(dpath, 'utf8').split('\n').filter((l) => !l.startsWith(`    {"id": "${FAR_PREFIX}`));
  const close = lines.lastIndexOf('  ]');
  if (close < 0) throw new Error('dressing_se.json: closing bracket of placements not found');
  let k = close - 1;
  while (k > 0 && lines[k].trim() === '') k--;
  const gen = farPl.map((p) => '    ' + JSON.stringify(p).replace(/","/g, '", "').replace(/":/g, '": ').replace(/,"/g, ', "'));
  if (gen.length) {
    if (!lines[k].endsWith(',')) lines[k] += ',';
    gen.forEach((g, i) => (gen[i] = i < gen.length - 1 ? g + ',' : g));
  } else if (lines[k].endsWith(',')) lines[k] = lines[k].slice(0, -1);
  lines.splice(k + 1, 0, ...gen);
  dressingText = lines.join('\n');
}
// derived figures: a generated report outside world/layout/ (see the header)
const report = {
  about: 'Derived figures of world/layout/background_se.json, written by world/tools/make_background.ts on every run. Not a layout: counts computed from the placements, the dressing belts, the matched cameras (frustum test of the object centre, no occlusion) and assets/manifest.json.',
  summary: { placements: placements.length, men: men.length, beltEnds: beltsTotal, beltEndsWithMachine: beltsUsed, skipped },
  farHall: { dressingPlacements: farPl.length, byAsset: Object.fromEntries([...new Set(farPl.map((p) => p.asset))].sort().map((a) => [a, farPl.filter((p) => p.asset === a).length])), men: men.filter((m) => groups.find((g) => g.id === m.group)?.farHall).length },
  cameras,
  triangles: Object.fromEntries(assets.map((a) => [a.id, man.get(a.id).triangles])),
  cameraClearance: { ruleFt: CAM_CLEAR_FT, bodyRadiusFt: BODY_R_FT, crewThreshold: Object.fromEntries([...minClearOf].map(([id, ft]) => [id, { ruleFt: ft, ...camClear(men.find((m) => m.id === id)!.at.X, men.find((m) => m.id === id)!.at.Y, men.find((m) => m.id === id)!.rotZ, men.find((m) => m.id === id)!.state) }])), refusedMen, nearest: men.map((m) => ({ id: m.id, ...camClear(m.at.X, m.at.Y, m.rotZ, m.state) })).sort((x, y) => x.ft - y.ft).slice(0, 8) },
};
// the rule is enforced in person(); a man that slipped past it fails the run
for (const m of men) {
  const c = camClear(m.at.X, m.at.Y, m.rotZ, m.state);
  if (c.ft < (minClearOf.get(m.id) ?? CAM_CLEAR_FT)) throw new Error(`${m.id}: body ${r3(c.ft)} ft from camera ${c.cam}`);
}
const log = [
  `background_se.json: ${placements.length} placements, ${men.length} men; belt ends ${beltsUsed}/${beltsTotal} with a machine; skipped ${skipped.length}`,
  ...skipped.map((s) => `  skipped ${s}`),
  JSON.stringify(cameras),
  `far hall: ${JSON.stringify(report.farHall)}`,
  `camera clearance: refused ${refusedMen.length}`, ...refusedMen.map((x) => `  refused ${x}`),
  `  nearest: ${report.cameraClearance.nearest.slice(0, 4).map((x) => `${x.id} ${r3(x.ft)} ft (${x.cam})`).join('; ')}`,
];
return { backgroundText, dressingText, report, log };
}

// Script run (npx tsx world/tools/make_background.ts): write the three files. Importing the module writes nothing.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const r = generateBackground();
  writeFileSync(join(REPO_ROOT, 'world/layout/background_se.json'), r.backgroundText);
  writeFileSync(join(REPO_ROOT, 'world/layout/dressing_se.json'), r.dressingText);
  mkdirSync(join(REPO_ROOT, 'build'), { recursive: true });
  writeFileSync(join(REPO_ROOT, 'build/background_se.report.json'), JSON.stringify(r.report, null, 1) + '\n');
  for (const l of r.log) console.log(l);
}
