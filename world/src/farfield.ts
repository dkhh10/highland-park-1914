// Machinery pass mach-farfield (D229 ruling 3a, D230 ruling 4): the far-field layer. Content beyond the slice-1 area
// that the layout and the sources call for and the other layers do not yet hold:
//  - machines: a machine tool on every free drive end (the lower end of a small belt drop of the dressing's dense
//    pulley rows, or the machine pulley of a countershaft) inside the machining departments of the 20 Feb 1914 plan
//    (S106 p.20); the belts are already there and end at placeholder pulleys "until the machinery builder places
//    machines" (dressing_se.json dimensions.beltSmall);
//  - operators: men at the machines, by department, up to the share the rules give (S001 machine-shop text);
//  - testers: one man at every motor-test block (S001 p.132: "one tester to every test-block");
//  - motor-bench men: one man at every cylinder block on a motor bench (S001 pp.116-118, the motor crews).
// Every number of the rules carries its source in world/layout/farfield_se.json; the inventory and the before/after
// counts are world/tools/farfield_inventory.ts; the plan is docs/research/farfield_plan.md.
//
// Pure, no three.js and no DOM: the runtime (farfieldLayer.ts, loaded by background.ts after the first view) and the
// node tools and tests call the same expandFarField() with the same inputs. Like the clutter layer (clutter.ts), this
// layer is in no bake scene and outside the bake's layout digest (world/src/lit/layoutDigest.ts reads plant.json,
// dressing_se.json and background_se.json only): its props are lit by the probes, its men are crowd instances like
// the background men (whose places are not hashed either). Nothing here moves or hides anything the simulation or a
// sourced layout fixes; the layer only adds in free floor space.
//
// Frame: plant feet (world_scene.md §2), rotZ degrees counter-clockwise from above, as world/src/instances.ts. A man
// with rotZ 0 faces plant -Y (background_se.json fields.men).

import type { ClutterItem } from "./clutter";
import { expandDressing, type DressingRules } from "./dressing";
import { expandEnvInstances, type Instance } from "./instances";
import type { PlantLayout } from "./layout";

type Src = { source: string; locator?: string; quote?: string; reason?: string; confidence?: string };

export interface FarFieldRules {
  schema: "farfield/0.1";
  about?: string;
  keepOut: {
    /** No prop or man nearer than this (plan ft) to a matched camera or a tour waypoint. */
    cameraFt: number;
    /** Plan rectangles nothing may take (the simulated line's envelope). */
    rects: { id: string; X: [number, number]; Y: [number, number]; src: Src }[];
    /** Margin round a placed machine's footprint (ft). */
    marginFt: number;
    /** Half-size of a man's plan box (ft). */
    manHalfFt: number;
    src: Src;
  };
  machines: {
    /** Machine tool assets tried at a drive end, in a seeded order (as make_background.ts sections 2 and 7d). */
    types: string[];
    /** Departments (plant.json ids) whose free drive ends take a machine. */
    departments: string[];
    /** A drive end counts as used when a machine's belt socket is this near (ft). */
    usedFt: number;
    /** Work piece in the machine of a man at it, by machine asset (socket "work"). */
    work: Record<string, string>;
    src: Src;
  };
  operators: {
    /** Men per machine in a department (all machines of the department, of every layer, counted). */
    menPerMachine: number;
    clip: string;
    /** A man counts as the operator of a machine when he stands this near its operator socket (ft). */
    atFt: number;
    src: Src;
  };
  testers: { asset: string; menPerBlock: number; clip: string; src: Src };
  motorBenches: { bench: string; block: string; menPerBlock: number; clips: string[]; standFt: number; src: Src };
  seed: number;
}

export interface FarFieldMan {
  id: string;
  /** Section (machines, block_test, motor_bench): the group of his id, bg.man.ff_<section>.<nnn>. */
  group: string;
  state: "A" | "B" | "AB";
  X: number;
  Y: number;
  rotZ: number;
  body: string;
  clip: string;
  /** What he works at (placement or far-field prop id). */
  at: string;
}

/** A placed thing the layer must keep clear of (any layer), with its footprint source. */
export interface FfPlaced {
  id: string;
  asset: string;
  state: string;
  X: number;
  Y: number;
  Z?: number;
  rotZ: number;
}

export interface FfManifestEntry {
  id: string;
  footprint_ft?: number[];
  sockets_ft?: Record<string, number[]>;
  bbox_m?: { min: number[]; max: number[] };
}

export interface FarFieldInputs {
  /** Plant departments (plant.json departments: id, footprint) and the south-east block's walls. */
  departments: { id: string; footprint: { X: number[]; Y: number[] } }[];
  block: { X: number[]; Y: number[] };
  /** Drive ends: the lower end of each dressing small belt drop, and each countershaft's machine pulley (plan ft). */
  driveEnds: { kind: "belt" | "countershaft"; X: number; Y: number; s: 1 | -1 }[];
  /** Every placed thing of the other layers (background and dressing placements, clutter props). */
  placed: FfPlaced[];
  /** Columns (plan centres) and their radius (ft). */
  columns: { X: number; Y: number }[];
  columnR: number;
  /** Men of the other layers (background men), plan places. */
  men: { id: string; state: string; X: number; Y: number }[];
  manifest: FfManifestEntry[];
  /** Matched cameras and tour waypoints (plan places). */
  cameras: { id: string; X: number; Y: number }[];
  /** Body weights of the crowd (assets/char/char.worker.variants.json bodies). */
  bodies: [string, number][];
}

export interface FarFieldResult {
  props: ClutterItem[];
  men: FarFieldMan[];
  /** Per department: machines before, added, men at machines before, added; for the report and the tests. */
  byDept: Record<string, { machines: number; added: number; men: number; menAdded: number }>;
  skipped: string[];
}

// ---------------------------------------------------------------------------------------------------------------
// Seeded randomness: the FNV-1a key hash of clutter.ts, so node and browser agree.
function hashKey(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

const r3 = (v: number) => Math.round(v * 1000) / 1000;
const rot = (x: number, y: number, deg: number) => {
  const a = (deg * Math.PI) / 180;
  return { x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a) };
};

interface Box { x0: number; x1: number; y0: number; y1: number; tag: string; state: string }
const overlap = (a: Box, b: Box) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
const statesMeet = (a: string, b: string) => a === "AB" || b === "AB" || a === b;
const inRect = (x: number, y: number, f: { X: number[]; Y: number[] }) => x >= f.X[0] && x <= f.X[1] && y >= f.Y[0] && y <= f.Y[1];

/** Footprint [x0, x1, y0, y1] of an asset in its own plant-oriented frame (ft), from the manifest. */
export function footprintOf(m: FfManifestEntry | undefined): [number, number, number, number] | null {
  if (!m) return null;
  if (m.footprint_ft && m.footprint_ft.length === 4) return m.footprint_ft as [number, number, number, number];
  if (m.bbox_m) return [m.bbox_m.min[0] / 0.3048, m.bbox_m.max[0] / 0.3048, -m.bbox_m.max[2] / 0.3048, -m.bbox_m.min[2] / 0.3048];
  return null;
}

function boxOf(f: [number, number, number, number], X: number, Y: number, rotZ: number, margin: number, tag: string, state: string): Box {
  const cs = [rot(f[0], f[2], rotZ), rot(f[1], f[2], rotZ), rot(f[0], f[3], rotZ), rot(f[1], f[3], rotZ)];
  return { x0: X + Math.min(...cs.map((c) => c.x)) - margin, x1: X + Math.max(...cs.map((c) => c.x)) + margin, y0: Y + Math.min(...cs.map((c) => c.y)) - margin, y1: Y + Math.max(...cs.map((c) => c.y)) + margin, tag, state };
}

/** Rules the layer relies on; [] when fine. */
export function validateFarField(r: FarFieldRules): string[] {
  const e: string[] = [];
  if (r.schema !== "farfield/0.1") e.push(`schema ${String(r.schema)}`);
  if (!(r.operators.menPerMachine >= 0 && r.operators.menPerMachine <= 1)) e.push("operators.menPerMachine outside 0..1");
  if (!(r.testers.menPerBlock >= 0 && r.testers.menPerBlock <= 1)) e.push("testers.menPerBlock outside 0..1");
  if (!(r.motorBenches.menPerBlock >= 0 && r.motorBenches.menPerBlock <= 2)) e.push("motorBenches.menPerBlock outside 0..2");
  for (const s of [r.keepOut.src, r.machines.src, r.operators.src, r.testers.src, r.motorBenches.src]) if (!s || !s.source) e.push("a rule without src.source");
  if (r.machines.types.length === 0) e.push("machines.types empty");
  return e;
}

export function expandFarField(rules: FarFieldRules, inp: FarFieldInputs): FarFieldResult {
  const man = new Map(inp.manifest.map((m) => [m.id, m]));
  const props: ClutterItem[] = [];
  const men: FarFieldMan[] = [];
  const skipped: string[] = [];
  const byDept: FarFieldResult["byDept"] = {};
  const K = rules.keepOut;
  const obstacles: Box[] = [];
  for (const p of inp.placed) {
    const f = footprintOf(man.get(p.asset));
    if (!f) continue;
    if ((p.Z ?? 0) > 6.5) continue; // overhead pieces (pipes, shafts, lamps) do not take floor
    obstacles.push(boxOf(f, p.X, p.Y, p.rotZ, 0, p.id, p.state));
  }
  for (const c of inp.columns) obstacles.push({ x0: c.X - inp.columnR, x1: c.X + inp.columnR, y0: c.Y - inp.columnR, y1: c.Y + inp.columnR, tag: "column", state: "AB" });
  for (const m of inp.men) obstacles.push({ x0: m.X - K.manHalfFt, x1: m.X + K.manHalfFt, y0: m.Y - K.manHalfFt, y1: m.Y + K.manHalfFt, tag: m.id, state: m.state });
  for (const r of K.rects) obstacles.push({ x0: r.X[0], x1: r.X[1], y0: r.Y[0], y1: r.Y[1], tag: r.id, state: "AB" });
  const blocked = (b: Box, ignore?: string) => obstacles.find((o) => o.tag !== ignore && statesMeet(o.state, b.state) && overlap(o, b));
  const clearOfCameras = (X: number, Y: number) => inp.cameras.every((c) => Math.hypot(c.X - X, c.Y - Y) >= K.cameraFt);
  const insideBlock = (b: Box) => b.x0 >= inp.block.X[0] + 1 && b.x1 <= inp.block.X[1] - 1 && b.y0 >= inp.block.Y[0] + 1 && b.y1 <= inp.block.Y[1] - 1;
  const deptOf = (X: number, Y: number) => inp.departments.find((d) => inRect(X, Y, d.footprint))?.id ?? null;
  const bodyTot = inp.bodies.reduce((s, b) => s + b[1], 0);
  const pickBody = (u: number) => {
    let c = 0;
    for (const [b, w] of inp.bodies) if (u < (c += w / bodyTot)) return b;
    return inp.bodies[inp.bodies.length - 1][0];
  };
  const counters = new Map<string, number>();
  const nextId = (prefix: string) => {
    const n = (counters.get(prefix) ?? 0) + 1;
    counters.set(prefix, n);
    return `${prefix}.${String(n).padStart(3, "0")}`;
  };
  const prop = (section: string, kind: string, asset: string, X: number, Y: number, Z: number, rotZ: number, state: "A" | "B" | "AB"): ClutterItem => {
    const it: ClutterItem = { id: nextId(`ff.${section}`), kind, asset, zone: `ff.${section}`, state, X: r3(X), Y: r3(Y), Z: r3(Z), rotZ: r3(((rotZ % 360) + 360) % 360), tiltXDeg: 0, leanDeg: 0, leanAzDeg: 0, scale: 1, tone: [1, 1, 1], shadow: false };
    props.push(it);
    return it;
  };
  /** A man at (X, Y) facing rotZ, if his box is free and he is clear of the cameras. */
  const person = (section: string, X: number, Y: number, rotZ: number, clip: string, at: string, state: "A" | "B" | "AB"): FarFieldMan | null => {
    const b: Box = { x0: X - K.manHalfFt, x1: X + K.manHalfFt, y0: Y - K.manHalfFt, y1: Y + K.manHalfFt, tag: "man", state };
    const o = blocked(b, at); // he stands at his own machine, bench or block: its box is not in his way
    if (o || !insideBlock(b) || !clearOfCameras(X, Y)) {
      skipped.push(`man at ${at} (${r3(X)}, ${r3(Y)}): ${o ? `hits ${o.tag}` : "camera or wall"}`);
      return null;
    }
    const id = nextId(`bg.man.ff_${section}`);
    b.tag = id;
    obstacles.push(b);
    const m: FarFieldMan = { id, group: `ff_${section}`, state, X: r3(X), Y: r3(Y), rotZ: r3(((rotZ % 360) + 360) % 360), body: pickBody(hashKey(`${rules.seed}:${id}:body`)), clip, at };
    men.push(m);
    return m;
  };
  const sock = (asset: string, name: string) => man.get(asset)?.sockets_ft?.[name];
  const hasManAt = (X: number, Y: number, state: string) =>
    inp.men.some((m) => statesMeet(m.state, state) && Math.hypot(m.X - X, m.Y - Y) <= rules.operators.atFt) || men.some((m) => statesMeet(m.state, state) && Math.hypot(m.X - X, m.Y - Y) <= rules.operators.atFt);

  // 1. Machines on the free drive ends of the machining departments.
  const M = rules.machines;
  const typeRe = new Set(M.types);
  const existing = inp.placed.filter((p) => typeRe.has(p.asset));
  const beltAt = (asset: string, X: number, Y: number, rotZ: number) => {
    const s = sock(asset, "belt");
    if (!s) return null;
    const q = rot(s[0], s[1], rotZ);
    return { X: X + q.x, Y: Y + q.y };
  };
  const existingBelts = existing.map((p) => beltAt(p.asset, p.X, p.Y, p.rotZ)).filter((b): b is { X: number; Y: number } => !!b);
  const machinesByDept = new Map<string, { asset: string; X: number; Y: number; rotZ: number; state: string; id: string }[]>();
  for (const p of existing) {
    const d = deptOf(p.X, p.Y);
    if (d && M.departments.includes(d)) (machinesByDept.get(d) ?? machinesByDept.set(d, []).get(d)!).push({ asset: p.asset, X: p.X, Y: p.Y, rotZ: p.rotZ, state: p.state, id: p.id });
  }
  for (const d of M.departments) byDept[d] = { machines: machinesByDept.get(d)?.length ?? 0, added: 0, men: 0, menAdded: 0 };
  const ends = [...inp.driveEnds].sort((a, b) => a.Y - b.Y || a.X - b.X);
  for (const e of ends) {
    const d = deptOf(e.X, e.Y);
    if (!d || !M.departments.includes(d)) continue;
    if (existingBelts.some((b) => Math.hypot(b.X - e.X, b.Y - e.Y) <= M.usedFt)) continue;
    const rotZ = e.s > 0 ? 180 : 0; // the machine body away from the shaft row (make_background.ts sections 2, 7d)
    const first = Math.floor(hashKey(`${rules.seed}:${r3(e.X)}:${r3(e.Y)}:type`) * M.types.length);
    let placed = false;
    for (let t = 0; t < M.types.length && !placed; t++) {
      const asset = M.types[(first + t) % M.types.length];
      const s = sock(asset, "belt");
      const f = footprintOf(man.get(asset));
      if (!s || !f) continue;
      const q = rot(s[0], s[1], rotZ);
      const X = e.X - q.x, Y = e.Y - q.y;
      const b = boxOf(f, X, Y, rotZ, K.marginFt, "", "AB");
      if (blocked(b) || !insideBlock(b) || !clearOfCameras(X, Y) || deptOf(X, Y) !== d) continue;
      const it = prop("machines", "machine", asset, X, Y, 0, rotZ, "AB");
      b.tag = it.id;
      obstacles.push(b);
      (machinesByDept.get(d) ?? machinesByDept.set(d, []).get(d)!).push({ asset, X: it.X, Y: it.Y, rotZ: it.rotZ, state: "AB", id: it.id });
      byDept[d].added++;
      placed = true;
    }
    if (!placed) skipped.push(`drive end (${r3(e.X)}, ${r3(e.Y)}) in ${d}: no machine fits`);
  }

  // 2. Operators: per department up to menPerMachine x machines (rounded), the men already at machines counted.
  const O = rules.operators;
  for (const [d, list] of [...machinesByDept.entries()].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const opAt = (m: (typeof list)[number]) => {
      const s = sock(m.asset, "operator");
      if (!s) return null;
      const q = rot(s[0], s[1], m.rotZ);
      return { X: m.X + q.x, Y: m.Y + q.y };
    };
    const manned = list.filter((m) => {
      const o = opAt(m);
      return o && hasManAt(o.X, o.Y, m.state);
    });
    byDept[d].men = manned.length;
    const target = Math.round(O.menPerMachine * list.length);
    const free = list.filter((m) => !manned.includes(m)).sort((a, b) => hashKey(`${rules.seed}:${a.id}:op`) - hashKey(`${rules.seed}:${b.id}:op`));
    let have = manned.length;
    for (const m of free) {
      if (have >= target) break;
      const o = opAt(m);
      if (!o) continue;
      const st = (m.state === "A" || m.state === "B" ? m.state : "AB") as "A" | "B" | "AB";
      const p = person("machines", o.X, o.Y, m.rotZ + 180, O.clip, m.id, st);
      if (!p) continue;
      have++;
      byDept[d].menAdded++;
      const w = sock(m.asset, "work");
      const piece = M.work[m.asset];
      if (w && piece) {
        const q = rot(w[0], w[1], m.rotZ);
        prop("machines", "work", piece, m.X + q.x, m.Y + q.y, w[2], m.rotZ, st);
      }
    }
  }

  // 3. Testers: one man at every motor-test block that has none.
  const T = rules.testers;
  if (T.menPerBlock > 0) {
    for (const b of inp.placed.filter((p) => p.asset === T.asset).sort((a, c) => a.Y - c.Y || a.X - c.X)) {
      const s = sock(T.asset, "operator");
      if (!s) continue;
      const q = rot(s[0], s[1], b.rotZ);
      const X = b.X + q.x, Y = b.Y + q.y;
      if (hasManAt(X, Y, b.state)) continue;
      person("block_test", X, Y, b.rotZ + 180, T.clip, b.id, (b.state === "A" || b.state === "B" ? b.state : "AB") as "A" | "B" | "AB");
    }
  }

  // 4. Motor benches: one man per cylinder block (menPerBlock), the men already beside the bench counted.
  const B = rules.motorBenches;
  const bf = footprintOf(man.get(B.bench));
  if (bf) {
    for (const bench of inp.placed.filter((p) => p.asset === B.bench).sort((a, c) => a.Y - c.Y || a.X - c.X)) {
      const st = (bench.state === "A" || bench.state === "B" ? bench.state : "AB") as "A" | "B" | "AB";
      const top = boxOf(bf, bench.X, bench.Y, bench.rotZ, 0, bench.id, st);
      const blocks = inp.placed.filter((p) => p.asset === B.block && inRect(p.X, p.Y, { X: [top.x0, top.x1], Y: [top.y0, top.y1] }));
      const halfW = Math.min(top.y1 - bench.Y, bench.Y - top.y0);
      const near = (X: number) => inp.men.concat(men).filter((m) => statesMeet(m.state, st) && Math.abs(m.X - X) <= 2.5 && Math.abs(Math.abs(m.Y - bench.Y) - (halfW + B.standFt)) <= 1.0).length;
      for (const blk of blocks.sort((a, c) => a.X - c.X)) {
        const want = Math.round(B.menPerBlock);
        let n = near(blk.X);
        for (let k = 0; n < want && k < 2; k++) {
          // side: seeded first choice, the other side if that one is taken (the bench runs along plant X: N and S)
          const north = (hashKey(`${rules.seed}:${blk.id}:side`) < 0.5) !== (k === 1);
          const Y = bench.Y + (north ? 1 : -1) * (halfW + B.standFt);
          const clip = B.clips[Math.floor(hashKey(`${rules.seed}:${blk.id}:clip:${k}`) * B.clips.length)];
          if (person("motor_bench", blk.X, Y, north ? 0 : 180, clip, blk.id, st)) n++;
        }
      }
    }
  }
  return { props, men, byDept, skipped };
}

/** Raw layout files the inputs are made from (node: read from disk; runtime: the bundled JSON). */
export interface FarFieldSources {
  plant: PlantLayout;
  dressing: DressingRules;
  background: { placements: { id: string; asset: string; at: { X: number; Y: number; Z?: number }; rotZ: number; state: string }[]; men: { id: string; at: { X: number; Y: number }; state: string }[] };
  clutter: ClutterItem[];
  manifest: FfManifestEntry[];
  cameras: { id: string; position: { X: number; Y: number } }[];
  bodies: [string, number][];
}

/** Belt end offset of the dressing's small belt drops (dressing_se.json dimensions.beltSmall.offset) and the machine
 * pulley of a countershaft in its frame (make_background.ts section 7d CS_END: length/2 - 1.1, +1.0 ft). */
export const BELT_END_FT = 2.0;
export const CS_END_FT = { x: 4.5 / 2 - 1.1, y: 1.0 };

export function farFieldInputsFrom(s: FarFieldSources): FarFieldInputs {
  const env = expandEnvInstances(s.plant).assets;
  const dress = expandDressing(s.plant, s.dressing).byState;
  const se = (s.plant.structure["bldg.shop"].blocks as { id: string; X: number[]; Y: number[] }[]).find((b) => b.id === "se")!;
  const driveEnds: FarFieldInputs["driveEnds"] = [];
  for (const b of (dress.AB["mach.shafting.belt_drop.d14"] ?? []) as Instance[]) {
    const sg: 1 | -1 = Math.abs(b.rotZ) < 1 ? 1 : -1;
    driveEnds.push({ kind: "belt", X: b.X, Y: b.Y + sg * BELT_END_FT, s: sg });
  }
  for (const c of (dress.AB["mach.shafting.countershaft"] ?? []) as Instance[]) driveEnds.push({ kind: "countershaft", X: c.X + CS_END_FT.x, Y: c.Y + CS_END_FT.y, s: 1 });
  const st = (x: string) => (x === "A" || x === "B" ? x : "AB");
  const placed: FfPlaced[] = [
    ...s.background.placements.map((p) => ({ id: p.id, asset: p.asset, state: st(p.state), X: p.at.X, Y: p.at.Y, Z: p.at.Z ?? 0, rotZ: p.rotZ })),
    ...s.dressing.placements.map((p) => ({ id: p.id, asset: p.asset, state: st(p.state ?? "AB"), X: p.at.X, Y: p.at.Y, Z: p.at.Z ?? 0, rotZ: p.rotZ ?? 0 })),
    ...s.clutter.map((c) => ({ id: c.id, asset: c.asset, state: c.state, X: c.X, Y: c.Y, Z: c.Z, rotZ: c.rotZ })),
  ];
  return {
    departments: (s.plant.departments as { id: string; footprint: { X: number[]; Y: number[] } }[]).map((d) => ({ id: d.id, footprint: d.footprint })),
    block: { X: se.X, Y: se.Y },
    driveEnds,
    placed,
    columns: (env["env.shop.column"] ?? []).map((c) => ({ X: c.X, Y: c.Y })),
    columnR: 0.75,
    men: s.background.men.map((m) => ({ id: m.id, state: st(m.state), X: m.at.X, Y: m.at.Y })),
    manifest: s.manifest,
    cameras: s.cameras.map((c) => ({ id: c.id, X: c.position.X, Y: c.position.Y })),
    bodies: s.bodies,
  };
}
