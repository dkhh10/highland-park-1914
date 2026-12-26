// Where can each man stand at his work without standing in something? (lead, 24 December) For every work point of both years: all sides the part allows, all directions round it, every
// posture that reaches its height, measured with the clothed bodies the men are drawn with (men module, the clips it really plays) against the car and its neighbours, everything that
// stands still along the whole stretch the car travels meanwhile, and the men who work or handle a part there at the same time. The least depth wins. Among choices within NEAR_EQUAL
// of it: he sees his work, something lies under his left hand, his posture is not that of his neighbours, his way is short; a fixed seed decides what is left. Nothing here is random and
// nothing depends on the order of a clock: the same clips and the same plant give the same table. Crews, times and operations come from the simulation and are only read.
//   npx tsx world/stage/core/test/search.cli.ts 1914 [--write]
import * as THREE from "three/webgpu";
import type { ManPose, Posture, StageFrame, Year } from "../../contract";
import { hall, inside, type Limb, limbs, type Solid } from "../../cars/test/clash";
import { contact } from "../../cars/test/contact";
import { parts } from "../../cars/test/parts";
import { CLIPS, type ClipName } from "../../men/clipdata";
import { LIFT, pivotOf } from "../../men/stance";
import { numberOf, sizeOf, widthOf } from "../../men/timing";
import { hash01 } from "../../../src/instances";
import type { ChoreoA } from "../choreoA";
import type { ChoreoB } from "../choreoB";
import { FETCHED, GANG_PLACES, LINE_OPS, opNumber, PLACES } from "../ops";
import type { WorkPlace } from "../places";
import { B, CAR, HALL, NORTH, standAt, standHeading, wx, ZONES } from "../plan";
import { CLEAR_OF_HOIST, DROP, hoistSpot, PLANK } from "../../hoist";
import { OPENING } from "../tour";
import { clothed } from "./bodies";
import { CELL, Field } from "./field";
import { Plant } from "./helpers";
import type { Look } from "./led";

const MAIN: Record<Posture, ClipName> = { high: "line_fit", line: "line_wrench", low: "line_low", frame: "frame_low", kneel: "kneel", bend_low: "bend_low" };
export const POSTURES = Object.keys(MAIN) as Posture[];
/** Depths (m) this close count as equal (half a cell of the grid is 1.5 cm); cloth gives way by ALLOW (as DEEP in bodies.ts); air between heads (m). */
export const NEAR_EQUAL = 0.015, ALLOW = 0.03, AIR = 0.1;
/** Directions are tried in steps of this (rad); moments of a man's round of work; the round is about a minute. */
/** So deep (m) in the outline of a car he may stand, no deeper: the bound of measure.ts and choreo.test.ts. */
const INSIDE = 0.24;
/** Where the hoist leaves its two men, ahead and out: they stay there for the rest of operation 10. */
const LEFT_AT = (slot: number): [number, number] => { const z = B.southZ - ZONES[10].startM - DROP.unhook, p = hoistSpot(slot, { x: 0, z } as Parameters<typeof hoistSpot>[1], DROP.unhook); return [z - p.z, Math.abs(p.x)]; };
/** The second man of operation 10 stands on the platform beside the car (hoist.ts), 0.2 m up, from the moment the hoist is clear of him until his operation ends; so far ahead of mid wheelbase it still carries him all that way (m). */
const onPlank = (op: number, k: number): boolean => op === 10 && k === 1, ON_PLANK = [PLANK.from - ZONES[10].startM - CLEAR_OF_HOIST, PLANK.to - ZONES[10].startM - 0.95] as const;
const STEP = Math.PI / 24, MOMENTS = 10, APART_S = 6.1;
/** Fields of limbs: ax ay az bx by bz r, seven numbers a limb; x to his left, y up from the floor, z ahead, all from the work point. */
export interface Body { l: Float32Array; names: string[]; palm: [number, number, number]; eye: [number, number, number]; head: number }
const W = 7;

/** How far ahead of a man his hands reach the height H (m, floor), and by how much they miss it. */
export function reachOf(k: Posture, H: number, n: number): { d: number; miss: number } {
  const c = MAIN[k], hand = CLIPS[c].hand!, [sy, sz] = pivotOf(c), b = hand[2] - sz, a = hand[1] - sy, r = Math.hypot(a, b), at = Math.atan2(a, b), size = sizeOf(n);
  const up = Math.max(-LIFT, Math.min(LIFT, Math.asin(Math.max(-1, Math.min(1, (H / size - sy) / r))) - at)); return { d: (sz + r * Math.cos(at + up)) * size * widthOf(n), miss: Math.abs((sy + r * Math.sin(at + up)) * size - H) };
}

export interface Want { man: string; op: string; kind: Posture; H: number; /** How far from the work he stands (m): in 1913 one place serves men of all sizes, so for most of them it is not their own best distance, and they lean. */ d: number; /** Height of what he stands on (m). */ up: number }
const wantKey = (w: Want): string => `${w.man}|${w.op}|${w.kind}|${w.H.toFixed(3)}|${w.d.toFixed(4)}|${w.up}`;
/** The bodies of all men in all postures asked for, as the men module draws them at MOMENTS of their round. */
export async function draw(year: Year, wants: Want[]): Promise<Map<string, Body[]>> {
  const out = new Map<string, Body[]>(), P = new Plant(year); P.seek(OPENING[year]); const f0 = P.step(1), X = wx(790), Z = HALL.southZ - 40, spots: [number, number][] = [];
  for (let i = -5; i <= 5; i++) for (let k = -5; k <= 5; k++) spots.push([X + i * 2, Z + k * 2]);
  // a man can be there only once in a picture
  const rows: Want[][] = []; for (const q of wants) { let r = rows.find((l) => l.length < spots.length && !l.some((e) => e.man === q.man)); if (!r) rows.push((r = [])); r.push(q); }
  let row: Want[] = [], n = 0; const v = (): THREE.Vector3 => new THREE.Vector3();
  await contact({ play: (each) => { for (const r of rows) for (let j = 0; j < MOMENTS; j++) {
    row = r; const men = r.map((q, i): ManPose => ({ id: q.man, x: spots[i][0], y: q.up, z: spots[i][1] - q.d, heading: 0, action: "work", reach: "waist", op: q.op, progress: 0.5, speed: 0, target: [spots[i][0], q.H, spots[i][1]], carrying: null, handling: null, posture: q.kind }));
    each({ t: ++n, shot: 0, year, at: [X, 1.6, Z, 0, 0], f: { ...f0, t: f0.t + n * APART_S * 1000, dt: 1 / 30, men, cars: [], trucks: [], piles: [] } as StageFrame, clock: 1, lines: false, plant: n });
  } }, look: (P) => row.forEach((q, i) => {
    const raw = limbs(P, q.man); if (!raw) throw new Error(`${q.man} is not drawn`); const L = clothed(raw), [x, z] = spots[i], l = new Float32Array(L.length * W), to = (p: THREE.Vector3): [number, number, number] => [p.x - x, p.y, p.z - z];
    L.forEach((e, k) => l.set([...to(e.a), ...to(e.b), e.r], k * W)); const head = L.findIndex((e) => e.name === "head"), top = v().lerpVectors(L[head].a, L[head].b, 0.5), palm = P.hands.find((h) => h.man.id === q.man && h.side === "L")!.p;
    const b: Body = { l, names: L.map((e) => e.name), head, palm: to(palm), eye: to(top.add(v().set(0, 0, 0.09))) }; const k = wantKey(q), have = out.get(k); if (have) have.push(b); else out.set(k, [b]);
  }) });
  return out;
}

/** One man at one work point. */
export interface Seat { key: string; what: string; men: string[]; op: string; /** Work point, chassis-local, on the left side if both are allowed. */ a: number; l: number; h: number; sides: (1 | -1)[]; /** Now, before the search. */ was: { ahead: number; out: number; side: 1 | -1 }; line: number; field: Field; still: Field | null; /** Middle of the car while he works (world z), from to (1914). */ z0: number; z1: number; y: number; /** Height of what he stands on (m): the platform of the hoist. */ up: number; /** Other seats of the same place in time: how far their car is ahead of his, and beside it (m). */ with: Map<string, [number, number][]>; /** Men with a part in their hands there meanwhile (chassis-local). */ stand: [number, number][]; next: string[]; /** The work lies on a rail: the point may slide along it, by these (ahead, left, m). */ slide: [number, number][] }
interface Choice { side: 1 | -1; /** Work point: ahead of mid wheelbase, to the left (1914: on his side). */ at: number; atL: number; posture: Posture; /** Facing against the car's, to the left above 0. */ turn: number; ahead: number; left: number; own: number; blame: string; hidden: number; far: number; bare: number }
export interface Found { key: string; what: string; place: WorkPlace; /** How far the hands of the best posture miss the height of the work (m). */ miss: number; /** Depth left against things and against men (m), and in what. */ deep: number; blame: string; men: number; other: string; choice: Choice; tried: number; clear: number; why: string; /** How far the hands went along the part from the point of ops.ts (m). */ slid: number; /** Least depth against things with the hands at that point (m): the reason for sliding. */ unslid: number }

/** Along a limb, chassis-local (left, up, ahead): how deep in the field. */
export function sink(F: Field, B: Body, c: number, s: number, a0: number, l0: number, da: number, dl: number, worst: { d: number; id: string }): void {
  const L = B.l; for (let i = 0; i < B.names.length; i++) { const o = i * W, r = L[o + 6];
    for (let k = 0; k <= 5; k++) { const u = k / 5, x = L[o] + (L[o + 3] - L[o]) * u, y = L[o + 1] + (L[o + 4] - L[o + 1]) * u, z = L[o + 2] + (L[o + 5] - L[o + 2]) * u; const q = F.at(l0 + z * s + x * c + dl, y, a0 + z * c - x * s + da); if (q < 0) continue; const d = r - F.d[q]; if (d > worst.d) { worst.d = d; worst.id = `${B.names[i]} in ${F.names[F.id[q]]}`; } } }
}
/** Shortest way between two limbs given as numbers. */
function near(A: Float32Array, i: number, C: Float32Array, j: number): number {
  const ux = A[i + 3] - A[i], uy = A[i + 4] - A[i + 1], uz = A[i + 5] - A[i + 2], vx = C[j + 3] - C[j], vy = C[j + 4] - C[j + 1], vz = C[j + 5] - C[j + 2], wx_ = A[i] - C[j], wy = A[i + 1] - C[j + 1], wz_ = A[i + 2] - C[j + 2], a = ux * ux + uy * uy + uz * uz, b = ux * vx + uy * vy + uz * vz, e = vx * vx + vy * vy + vz * vz, d = ux * wx_ + uy * wy + uz * wz_, f = vx * wx_ + vy * wy + vz * wz_, D = a * e - b * b, cl = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
  let s = D > 1e-9 ? cl((b * f - d * e) / D) : 0, t = (b * s + f) / e; if (t < 0) { t = 0; s = cl(-d / a); } else if (t > 1) { t = 1; s = cl((b - d) / a); }
  return Math.hypot(wx_ + ux * s - vx * t, wy + uy * s - vy * t, wz_ + uz * s - vz * t);
}
/** A body turned and moved into the frame of a car. */
function placed(B: Body, turn: number, a0: number, l0: number, da: number, dl: number): Float32Array {
  const c = Math.cos(turn), s = Math.sin(turn), o = new Float32Array(B.l.length); for (let i = 0; i < o.length; i += W) { for (const q of [0, 3]) { const x = B.l[i + q], z = B.l[i + q + 2]; o[i + q] = l0 + z * s + x * c + dl; o[i + q + 1] = B.l[i + q + 1]; o[i + q + 2] = a0 + z * c - x * s + da; } o[i + 6] = B.l[i + 6]; } return o;
}
/** Two bodies: how deep in one another, and how much their heads lack of AIR. */
function clash(A: Float32Array, ha: number, C: Float32Array, hc: number): { deep: number; heads: number } {
  let deep = 0; for (let i = 0; i < A.length; i += W) for (let j = 0; j < C.length; j += W) { const R = A[i + 6] + C[j + 6]; if (Math.abs(A[i] + A[i + 3] - C[j] - C[j + 3]) / 2 > R + 0.5 || Math.abs(A[i + 2] + A[i + 5] - C[j + 2] - C[j + 5]) / 2 > R + 0.5) continue; const d = R - near(A, i, C, j); if (d > deep) deep = d; }
  return { deep, heads: ha < 0 || hc < 0 ? 0 : Math.max(0, AIR + A[ha * W + 6] + C[hc * W + 6] - near(A, ha * W, C, hc * W)) };
}
const POST = (a: number, l: number): Float32Array => new Float32Array([l, 0.25, a, l, 1.55, a, 0.17]);

/** Neither machine nor part (bodies.ts), and what is in hands or rolls past. */
// The tool box of 1913 lies beside its car at a place drawn by chance (cars/plant.ts, estimate): it has to keep clear of the men's places, not they of it.
const LOOSE = /^(links|sling|hook|hoist|saddle|chain|sprocket|dog|skid|slide|friction|truck\w*|cradle)$/;
interface Thing { part: string; key: string; m: THREE.Matrix4 }
const lod = (n: string): THREE.BufferGeometry => { const l = parts.get(n)!.lods; return l[Math.min(2, l.length - 1)]; };
function put(F: Field, t: Thing, m: THREE.Matrix4): void { const id = F.name(t.part); if (/^wheel_[fr]$/.test(t.part)) F.disc(m, 0.38, 0.035, id); else F.mesh(lod(t.part), m, id); }
/** Rows (left, up, ahead) of a car: world to car. */
const into = (x: number, y: number, z: number, h: number): THREE.Matrix4 => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), h), new THREE.Vector3(1, 1, 1)).invert();

async function snapshots(year: Year, times: number[], each: (t: number, things: Thing[], f: StageFrame, P: Plant, eye: THREE.Vector3) => void): Promise<void> {
  const P = new Plant(year); P.seek(OPENING[year]); let n = 0;
  await contact({ play: (go: (l: Look) => void) => { for (let i = 0; i < times.length; i++) { const f = { ...P.step(Math.max(0.1, times[i] - (times[i - 1] ?? 0))), dt: 1 / 30, men: [] }; for (let z = HALL.southZ - 4; z > HALL.northZ; z -= 12) for (const yaw of [0, Math.PI]) go({ t: ++n, shot: i, year, at: [wx(790), 1.6, z, yaw, 0], f, clock: 1, lines: false, plant: P.t }); } },
    look: (Q) => each(Q.f.t, [...Q.now.values()].filter((s) => !LOOSE.test(s.part) && !(year === "1913" && s.part === "tools") && !s.key.startsWith("h/") && Math.hypot(s.c.x - Q.eye.x, s.c.z - Q.eye.z) < 13).map((s) => ({ part: s.part, key: s.key, m: s.m })), Q.f, P, Q.eye) });
}
/** The car a thing belongs to, NaN for what stands in the hall: rails, benches and barrels are numbered too, from 0, and must not be taken for a car. */
const own = (t: Thing, cars: Map<number, unknown>): number => { const n = Number(t.key); return t.key !== "" && Number.isInteger(n) ? ((c: number): number => (cars.has(c) || t.part === "nut" ? c : NaN))(/^(wheel_|nut$)/.test(t.part) ? Math.floor(n / 4) : n) : NaN; };

// ------------------------------------------------------------------ 1914
export async function seats14(seconds: number, only: ((op: number) => boolean) | null): Promise<Seat[]> {
  type Rec = { man: string; op: number; k: number; line: number; station: string; side: 1 | -1; z0: number; z1: number; y: number; with: Map<string, [number, number][]>; stand: Map<string, [number, number]>; was: { ahead: number; out: number }[] };
  const P = new Plant("1914"); P.seek(OPENING["1914"]); const B14 = P.director.choreo as ChoreoB, inner = B14 as unknown as { seats: Map<string, { m: string; line: number; side: 1 | -1; k: number; st: string }>; body: Map<number, { x: number; y: number; z: number }>; view: { workers: { id: string; state: string; unit?: number | null; op?: { id: string } | null }[] } }, recs = new Map<string, Rec>();
  for (let t = 0; t < seconds; t += 4) {
    const f = P.step(4), at = new Map(f.men.map((m) => [m.id, m])), on: { r: Rec; c: { x: number; y: number; z: number } }[] = [];
    for (const w of inner.view.workers) { const s = inner.seats.get(w.id), op = opNumber(s?.st); if (!s || !s.line || w.state !== "working" || w.unit == null || !LINE_OPS[op]) continue; const c = inner.body.get(w.unit); if (!c || B.southZ - c.z < 0) continue;
      const key = `${op}.${s.k}.${s.line}`; let r = recs.get(key); if (!r) recs.set(key, (r = { man: w.id, op, k: s.k, line: s.line, station: w.op?.id ?? `chassis.B.op${op}.work`, side: s.side, z0: c.z, z1: c.z, y: c.y, with: new Map(), stand: new Map(), was: [] }));
      r.z0 = Math.min(r.z0, c.z); r.z1 = Math.max(r.z1, c.z); on.push({ r, c }); const m = at.get(w.id)!; if (m.action === "work" && m.target) r.was.push({ ahead: c.z - m.z, out: Math.abs(m.x - c.x) }); }
    for (const p of on) { for (const q of on) if (p !== q && Math.abs(p.c.z - q.c.z) < 5.5 && Math.abs(p.c.x - q.c.x) < 4.2) { const k = `${q.r.op}.${q.r.k}.${q.r.line}`, l = p.r.with.get(k) ?? [], d: [number, number] = [Math.round((p.c.z - q.c.z) * 10) / 10, p.c.x - q.c.x]; if (!l.some((e) => e[0] === d[0])) l.push(d); p.r.with.set(k, l); }
      for (const m of f.men) if (m.handling && m.id !== p.r.man && Math.hypot(m.x - p.c.x, m.z - p.c.z) < 3) { const a = Math.round((p.c.z - m.z) * 10) / 10, l = Math.round((p.c.x - m.x) * 10) / 10; p.r.stand.set(`${a} ${l}`, [a, l]); } }
  }
  const list = [...recs].filter(([, r]) => !only || only(r.op)).sort(([, a], [, b]) => a.line - b.line || a.op - b.op || a.k - b.k), cars = new Map<number, Field>(), still = new Map<string, Field>(), solids = (await hall())["1914"].filter((s) => s.name !== "hoist_plank"); // a man steps up on the low platform (hoist.ts, plankAt)
  for (const [, r] of list) { if (!cars.has(r.op)) cars.set(r.op, new Field([-1.5, 0, -2.7], [1.5, 2, 3])); still.set(`${r.op}.${r.line}`, new Field([B.lineX[r.line - 1] - 1.6, 0, Math.min(r.z0 - 2.9, still.get(`${r.op}.${r.line}`)?.lo[2] ?? 1e9)], [B.lineX[r.line - 1] + 1.6, 2, r.z1 + 2.7])); }
  for (const [k, F] of still) { const x1 = F.lo[0] + F.n[0] * CELL, z1 = F.lo[2] + F.n[2] * CELL; for (const s of solids) if (s.c.x > F.lo[0] - s.r && s.c.x < x1 + s.r && s.c.z > F.lo[2] - s.r && s.c.z < z1 + s.r) fill(F, s); void k; }
  const marked = new Set<string>(), seen = new Map<number, Set<string>>();
  await snapshots("1914", [15, 50, 85, 120, 155, 190, 225, 260, 295, 330], (_t, things, f, Q, eye) => {
    const now = (Q.director.choreo as unknown as typeof inner), busy = now.view.workers.filter((w) => w.state === "working" && w.unit != null), fixed = things.filter((t) => Number.isNaN(own(t, now.body)));
    for (const [k, F] of still) for (const t of fixed) { const id = `${k}|${t.part}|${t.key}`; if (marked.has(id)) continue; marked.add(id); const c = parts.get(t.part)!, p = c.centre.clone().applyMatrix4(t.m); if (p.x + c.radius < F.lo[0] || p.x - c.radius > F.lo[0] + F.n[0] * CELL || p.z + c.radius < F.lo[2] || p.z - c.radius > F.lo[2] + F.n[2] * CELL) continue; put(F, t, t.m); }
    for (const w of busy) { const s = now.seats.get(w.id), op = opNumber(s?.st), F = cars.get(op), c = now.body.get(w.unit!); if (!s?.line || !F || !c || Math.abs(c.z - eye.z) > 7) continue; const id = `${w.unit}@${f.t}`, had = seen.get(op) ?? new Set<string>(); if (had.has(id) || had.size >= 3) continue; had.add(id); seen.set(op, had);
      const M = into(c.x, 0, c.z, NORTH); for (const t of things) { const n = own(t, now.body); if (Number.isNaN(n)) continue; const q = now.body.get(n); if (!q || Math.abs(q.x - c.x) > 0.5 || Math.abs(q.z - c.z) > 6.5) continue; put(F, t, new THREE.Matrix4().multiplyMatrices(M, t.m)); } }
  });
  for (const F of [...cars.values(), ...still.values()]) F.finish();
  const bare = [...cars].filter(([op]) => !seen.has(op)).map(([op]) => op); if (bare.length) console.log("no car seen at operation", bare.join(" "));
  return list.map(([key, r]): Seat => {
    const l = LINE_OPS[r.op], base = l[r.k % l.length], extra = Math.floor(r.k / l.length), a = Math.max(-1.45, Math.min(1.6, base.a - 0.7 * extra)), w = r.was[r.was.length >> 1] ?? { ahead: base.stand ?? a, out: B.standOff };
    return { key, what: `op ${r.op} man ${r.k + 1} line ${r.line}`, men: [r.man], op: r.station, a, l: base.l, h: base.h, sides: base.side ? [base.side] : FETCHED[r.op] ? [r.side] : [r.side, -r.side as 1 | -1], was: { ...w, side: r.side }, line: r.line, field: cars.get(r.op)!, still: still.get(`${r.op}.${r.line}`)!, z0: r.z0, z1: r.z1, y: r.y, up: onPlank(r.op, r.k) ? PLANK.top : 0, with: r.with, stand: [...r.stand.values()], next: [], slide: [[0, 0]] };
  });
}
function fill(F: Field, s: Solid): void {
  const id = F.name(s.name), v = new THREE.Vector3(), i0 = Math.max(0, Math.floor((s.c.x - s.r - F.lo[0]) / CELL)), i1 = Math.min(F.n[0] - 1, Math.ceil((s.c.x + s.r - F.lo[0]) / CELL)), k0 = Math.max(0, Math.floor((s.c.z - s.r - F.lo[2]) / CELL)), k1 = Math.min(F.n[2] - 1, Math.ceil((s.c.z + s.r - F.lo[2]) / CELL));
  for (let i = i0; i <= i1; i++) for (let k = k0; k <= k1; k++) for (let j = 0; j < F.n[1]; j++) { v.set(F.lo[0] + i * CELL, F.lo[1] + j * CELL, F.lo[2] + k * CELL); if (inside(s, v) > 0) F.mark(v.x, v.y, v.z, id); }
}

// ------------------------------------------------------------------ 1913
/** Where on the side rail of the frame (cars' part `frame`: straight and free from -1.1 to 1.05 m) the hands of the four men beside it may work: front men ahead, rear men behind. */
const RAIL = Array.from({ length: 20 }, (_, i) => -0.95 + i * 0.1);
/** Only where the operation names no fixed place (lead, 24 December): op02 joins the springs to the axles, op03 puts wheels on the axles, op01 sets the axles down, so those hands stay where the joint is.
 * op04 "add remaining components" and op05 "completion" name none (chassis_A.json: "S001 does not list them", "is not described").
 * Beside the frame along its side rail; at the front along the cross member under the radiator (to 0.3 m each side), at the rear along the axle (to 0.5 m). */
const slides = (step: number, id: string, at: readonly number[]): [number, number][] => step < 4 ? [[0, 0]] : /^S/.test(id) ? [[0, 0] as [number, number], ...RAIL.filter((q) => (at[0] > 0 ? q > 0.05 : q < 0.05)).map((q): [number, number] => [q - at[0], 0])] : id === "F" ? [0, -0.1, 0.1, -0.2, 0.2, -0.3, 0.3].map((q) => [0, q]) : id === "R" ? [0, -0.1, 0.1, -0.2, 0.2, -0.3, 0.3, -0.4, 0.4, -0.5, 0.5].map((q) => [Math.abs(q) > 0.15 ? 0.09 : 0, q]) /* beside the round housing the axle tube lies farther forward */ : [[0, 0]];
/** Every man who ever has the place, small to tall: with six of twenty the search called places clear in which one of the others had his thigh 10 cm in a wheel. */
export async function seats13(seconds: number): Promise<Seat[]> {
  const P = new Plant("1913"); P.seek(OPENING["1913"]); type G = { id: string; men: string[]; location: number | null }; const c = P.director.choreo as unknown as { gangs: Map<string, G>; agents: Map<string, { goal: { key: string } | null }> };
  const men = new Map<string, Set<string>>(), at: { cell: string; stand: number; t: number }[] = [], count = new Map<string, number>(), ops = new Map<string, string>(); let last = "";
  for (let t = 8; t <= seconds; t += 8) { const f = P.step(8), g = new Map([...c.gangs.values()].flatMap((q) => q.men.map((m, i) => [m, { q, i }] as const)));
    for (const m of f.men) { if (m.action !== "work" || !m.target || m.handling) continue; const k = /^stand:(\d+):(\d+):(\d+)$/.exec(c.agents.get(m.id)?.goal?.key ?? ""), who = g.get(m.id); if (!k || !who) continue; const step = GANG_PLACES[+k[2]] ? k[2] : "4", T = GANG_PLACES[+step][+k[3]], cell = `${step}.${k[3]}`, slot = `${cell}.${who.i % T.length}`;
      const l = men.get(slot) ?? new Set<string>(); l.add(m.id); men.set(slot, l); ops.set(slot, m.op!); const id = `${cell}@${k[1]}@${t}`; if (id !== last && (count.get(cell) ?? 0) < 3 && !at.some((q) => q.cell === cell && (q.stand === +k[1] || q.t === t))) { at.push({ cell, stand: +k[1], t }); count.set(cell, (count.get(cell) ?? 0) + 1); last = id; } } }
  const cars = new Map([...new Set(at.map((q) => q.cell))].map((q) => [q, new Field([-1.9, 0, -2.7], [1.9, 2, 3])])), times = [...new Set(at.map((q) => q.t))].sort((a, b) => a - b), solids = (await hall())["1913"], t0 = OPENING["1913"], got = new Set<string>();
  await snapshots("1913", times, (_t, things, _f, Q, eye) => { const now = at.filter((q) => Math.abs(q.t - (Q.t - t0)) < 0.6); for (const q of now) { const s = standAt(q.stand), id = `${q.cell}@${q.stand}`; if (got.has(id) || Math.abs(s.z - eye.z) > 7) continue; got.add(id); const h = standHeading(s.row), M = into(s.x, 0, s.z, h), F = cars.get(q.cell)!; for (const t of things) { const m = new THREE.Matrix4().multiplyMatrices(M, t.m), p = parts.get(t.part)!, e = p.centre.clone().applyMatrix4(m); if (Math.abs(e.x) < 1.9 + p.radius && Math.abs(e.z) < 2.9 + p.radius) put(F, t, m); }
    const I = M.clone().invert(), v = new THREE.Vector3(); for (const d of solids) if (Math.hypot(d.c.x - s.x, d.c.z - s.z) < d.r + 3.5) { const n = F.name(d.name); for (let i = 0; i < F.n[0]; i++) for (let k = 0; k < F.n[2]; k++) for (let j = 0; j < F.n[1]; j += 1) { v.set(F.lo[0] + i * CELL, F.lo[1] + j * CELL, F.lo[2] + k * CELL).applyMatrix4(I); if (Math.hypot(v.x - d.c.x, v.z - d.c.z) < d.r && inside(d, v) > 0) F.mark(F.lo[0] + i * CELL, F.lo[1] + j * CELL, F.lo[2] + k * CELL, n); } } } });
  for (const F of cars.values()) F.finish(); const empty = [...cars.keys()].filter((q) => ![...got].some((g) => g.startsWith(`${q}@`))); if (empty.length) console.log("no car seen at", empty.join(" "));
  const all = Object.entries(GANG_PLACES).flatMap(([step, rows]) => rows.flatMap((r, ph) => r.map((_, i) => `${step}.${ph}.${i}`)));
  return all.filter((k) => men.has(k)).map((key): Seat => { const [step, ph, i] = key.split(".").map(Number), row = GANG_PLACES[step][ph], p = PLACES[row[i]], sorted = [...men.get(key)!].sort((x, y) => sizeOf(numberOf(x)) * widthOf(numberOf(x)) - sizeOf(numberOf(y)) * widthOf(numberOf(y)) || (x < y ? -1 : 1)), left = (p.at[1] || p.l) < 0 ? -1 : 1;
    const beside: [string, [number, number][]][] = row.flatMap((_, j) => (j === i || !men.has(`${step}.${ph}.${j}`) ? [] : [[`${step}.${ph}.${j}`, [[0, 0]]]]));
    return { key, what: `step ${step} stretch ${ph + 1} man ${i + 1} (${row[i]})`, men: sorted, op: ops.get(key)!, a: p.at[0], l: p.at[1], h: p.at[2], sides: [1], was: { ahead: p.a, out: p.l, side: left }, line: 0, field: cars.get(`${step}.${ph}`)!, still: null, up: 0, z0: 0, z1: 0, y: 0, with: new Map(beside), stand: [], next: [ph ? `${step}.${ph - 1}.${i}` : "", `${step}.${ph + 1}.${i}`], slide: slides(step, row[i], p.at) }; });
}

// ------------------------------------------------------------------ the choice
export async function search(year: Year, o: { seconds?: number; only?: (op: number) => boolean } = {}): Promise<Found[]> {
  const S = year === "1914" ? await seats14(o.seconds ?? 420, o.only ?? null) : await seats13(o.seconds ?? 480), wants = new Map<string, Want>(), off = (s: Seat, k: Posture): number => Math.max(...s.men.map((m) => reachOf(k, s.h + s.y - s.up, numberOf(m)).miss)), least = (s: Seat): number => Math.min(...POSTURES.map((k) => off(s, k))),
    fits = (s: Seat): Posture[] => { const l = least(s); return POSTURES.filter((k) => off(s, k) < Math.max(0.02, l + 0.01)); }; // no clip reaches it: the nearest one, and the list says by how much it misses
  const apart = (s: Seat, k: Posture): number => s.men.reduce((a, m) => a + reachOf(k, s.h + s.y - s.up, numberOf(m)).d, 0) / s.men.length;
  for (const s of S) for (const kind of fits(s)) for (const man of s.men) { const q = { man, op: s.op, kind, H: s.h + s.y, d: apart(s, kind), up: s.up }; wants.set(wantKey(q), q); }
  const bodies = await draw(year, [...wants.values()]), of = (s: Seat, k: Posture): Body[][] => s.men.map((m) => bodies.get(wantKey({ man: m, op: s.op, kind: k, H: s.h + s.y, d: apart(s, k), up: s.up }))!);
  const list = new Map<string, Choice[]>(), count = new Map<string, { tried: number; clear: number; unslid: number }>();
  for (const s of S) {
    const all: Choice[] = []; let tried = 0; const wide = year === "1914";
    for (const side of s.sides) for (const k of fits(s)) { const B_ = of(s, k), d = apart(s, k), Tl0 = wide ? s.l * side : s.l;
      for (const [da, dl] of s.slide) for (let i = 0; i < 48; i++) {
        const A0 = s.a + da, Tl = Tl0 + dl;
        const turn = i * STEP, c = Math.cos(turn), q = Math.sin(turn), ahead = A0 - d * c, left = Tl - d * q; if (wide ? left * side < 0.3 || left * side > B.standOff || ahead < -2.4 || ahead > 2.6 || s.key.startsWith("10.") && (s.up ? left * side < PLANK.near || left * side > PLANK.far || ahead > ON_PLANK[1] || ahead < ON_PLANK[0] : Math.hypot(ahead - LEFT_AT(+s.key[3])[0], left * side - LEFT_AT(+s.key[3])[1]) > 0.25) || Math.min(CAR.hub - left * side, CAR.front - ahead, CAR.rear + ahead) > INSIDE : Math.abs(ahead) > 2.5 || Math.abs(left) > 1.6) continue; tried++;
        const worst = { d: 0, id: "" }; let hidden = 0, far = 0, bare = 0, n = 0;
        for (const L of B_) { for (const b of L) {
          n++; sink(s.field, b, c, q, A0, Tl, 0, 0, worst); if (worst.d > 0.16) break;
          if (s.still) for (let z = s.z0; z <= s.z1 + 1e-6; z += 0.15) stillSink(s.still, b, c, q, A0, Tl, B.lineX[s.line - 1], z, worst);
          // his eyes on the work: the last 10 cm belong to the part itself
          const e = b.eye, ex = Tl + e[2] * q + e[0] * c, ez = A0 + e[2] * c - e[0] * q, dx = Tl - ex, dy = s.h + s.y - e[1], dz = A0 - ez, D = Math.hypot(dx, dy, dz); far += D; for (let u = 0.08; u < D - 0.1; u += 0.03) { const w = s.field.at(ex + (dx * u) / D, e[1] + (dy * u) / D, ez + (dz * u) / D); if (w >= 0 && s.field.d[w] < 0.015) { hidden++; break; } }
          const p = b.palm, w = s.field.at(Tl + p[2] * q + p[0] * c, p[1], A0 + p[2] * c - p[0] * q); if (w < 0 || s.field.d[w] > 0.05) bare++;
        } }
        // the way in, upright: from the lane beside the car (1914), or from farther out on the same line of sight (1913), up to a hand's breadth before the place
        const oa = wide ? ahead : ahead - 0.5 * c, ol = wide ? side * B.standOff : left - 0.5 * q, way = Math.hypot(oa - ahead, ol - left); for (let u = 0; u < way - 0.1; u += 0.08) for (const y of [0.3, 0.6, 0.9, 1.2, 1.5]) { const w = s.field.at(ol + ((left - ol) * u) / way, y, oa + ((ahead - oa) * u) / way); if (w >= 0 && 0.17 - s.field.d[w] > worst.d) { worst.d = 0.17 - s.field.d[w]; worst.id = `way in blocked by ${s.field.names[s.field.id[w]]}`; } }
        for (const [a, l] of s.stand) { const g = POST(a, l); for (const b of B_[0]) { const r = clash(placed(b, turn, A0, Tl, 0, 0), -1, g, -1); if (r.deep > worst.d) { worst.d = r.deep; worst.id = "man with a part in his hands"; } } }
        all.push({ side, at: A0, atL: Tl, posture: k, turn, ahead, left, own: worst.d, blame: worst.id, hidden: hidden / n, far: far / n, bare: bare / n });
      } }
    count.set(s.key, { unslid: Math.min(...all.filter((q) => s.slide.length === 1 || (Math.abs(q.at - s.a) < 1e-6 && Math.abs(q.atL - s.l) < 1e-6)).map((q) => q.own)), tried, clear: all.filter((q) => q.own <= ALLOW).length });
    if (!all.length) { console.log("NO CANDIDATE", s.what); continue; }
    const off = (q: Choice): number => (s.slide.length > 1 ? Math.hypot(q.at - s.a, q.atL - s.l) : 0), even = (q: Choice): number => Math.max(q.own, ALLOW - NEAR_EQUAL); all.sort((a, b) => even(a) - even(b) || off(a) - off(b) || a.own - b.own); const best = all[0].own; list.set(s.key, all.filter((q, i) => i < 48 || q.own < best + 0.02).slice(0, s.slide.length > 1 ? 300 : 90));
  }
  // the men who are there together: one after the other in a fixed order, each against the choices of the others, until nobody changes
  const by = new Map(S.map((s) => [s.key, s])), pick = new Map<string, number>(), T = S.filter((s) => list.has(s.key)), few = [0, 3, 6, 9], cache = new Map<string, { deep: number; heads: number }>();
  const beside = (s: Seat, i: number, t: Seat, j: number): { deep: number; heads: number } => { const k = `${s.key}#${i}|${t.key}#${j}`, h = cache.get(k); if (h) return h; const a = list.get(s.key)![i], b = list.get(t.key)![j], out = { deep: 0, heads: 0 }; for (const [dz, dx] of s.with.get(t.key)!) { if (Math.hypot(a.ahead - b.ahead - dz, a.left - b.left - dx) > 2.1) continue; const A = of(s, a.posture), C = of(t, b.posture), wide = year === "1914";
    for (const x of A.length > 2 ? [A[0], A[A.length - 1]] : A) for (const y of C.length > 2 ? [C[0], C[C.length - 1]] : C) for (const p of few) { const P1 = placed(x[p], a.turn, a.at, a.atL, 0, 0); for (const q of few) { const r = clash(P1, x[p].head, placed(y[q], b.turn, b.at, b.atL, dz, dx), y[q].head); out.deep = Math.max(out.deep, r.deep); out.heads = Math.max(out.heads, r.heads); } } }
    cache.set(k, out); return out; };
  const judge = (s: Seat, i: number): { deep: number; soft: number; men: number; other: string } => {
    const a = list.get(s.key)![i]; let men = 0, other = "", same = 0; for (const k of s.with.keys()) { const j = pick.get(k), t = by.get(k); if (j === undefined || !t) continue; const r = beside(s, i, t, j), d = Math.max(r.deep, r.heads); if (d > men) { men = d; other = `${r.heads > r.deep ? "head at head" : "body"} of ${t.what}`; } if (list.get(k)![j].posture === a.posture && Math.abs(list.get(k)![j].at - a.at) < 1.6) same++; }
    let way = Math.hypot(a.ahead - s.was.ahead, a.left - (year === "1914" ? s.was.out * s.was.side : s.was.out)); for (const k of s.next) { const j = pick.get(k); if (j !== undefined) { const b = list.get(k)![j]; way += Math.hypot(a.ahead - b.ahead, a.left - b.left); } }
    return { deep: Math.max(a.own, men), men, other, soft: a.hidden + 0.4 * a.bare + 0.35 * Math.min(2, same) + 0.4 * way + (s.slide.length > 1 ? ((d: number) => (d > 1e-6 ? 0.25 + 0.3 * d : 0))(Math.hypot(a.at - s.a, a.atL - s.l)) : 0) + 2 * Math.max(0, a.far - 0.8) + 0.05 * hash01(numberOf(s.men[0]), i, 7) };
  };
  for (const s of T) pick.set(s.key, 0);
  for (let sweep = 0, moved = 1; moved && sweep < 12; sweep++) { moved = 0; for (const s of T) { const L = list.get(s.key)!, J = L.map((_, i) => judge(s, i)), least = Math.max(ALLOW - NEAR_EQUAL, Math.min(...J.map((q) => q.deep))); let best = -1; J.forEach((q, i) => { if (q.deep <= least + NEAR_EQUAL && (best < 0 || q.soft < J[best].soft)) best = i; }); if (best !== pick.get(s.key)) { const now = J[pick.get(s.key)!]; if (sweep > 6 && now.deep <= J[best].deep + 1e-6) continue; pick.set(s.key, best); moved++; } } console.log(`round ${sweep + 1}: ${moved} men changed`); }
  return S.map((s): Found => { const n = count.get(s.key)!, i = pick.get(s.key); if (i === undefined) return { key: s.key, what: s.what, place: null as never, slid: 0, miss: least(s), deep: NaN, blame: "", men: 0, other: "", choice: null as never, ...n, why: "no posture reaches this height from outside the car" }; const a = list.get(s.key)![i], j = judge(s, i), tight = Math.max(a.own, j.men) > ALLOW;
    const why = !tight ? "clear" : a.own > ALLOW && !n.clear ? `nothing free: the least against things alone is ${(Math.min(...list.get(s.key)!.map((q) => q.own)) * 100).toFixed(0)} cm (${list.get(s.key)!.reduce((p, q) => (q.own < p.own ? q : p)).blame}); postures that reach ${(s.h + s.y).toFixed(2)} m: ${[...new Set(list.get(s.key)!.map((q) => q.posture))].join(", ")}` : `${n.clear} places are free of things, in all of them he stands closer to ${j.other || "other men"}`;
    return { key: s.key, what: s.what, place: { ahead: +a.ahead.toFixed(3), out: +(year === "1914" ? Math.abs(a.left) : a.left).toFixed(3), posture: a.posture, ...(year === "1914" ? { side: a.side } : {}), ...(s.slide.length > 1 ? { at: [+a.at.toFixed(2), +a.atL.toFixed(2)] as [number, number] } : {}) }, slid: s.slide.length > 1 ? Math.hypot(a.at - s.a, a.atL - s.l) : 0, miss: least(s), deep: a.own, blame: a.blame, men: j.men, other: j.other, choice: a, ...n, why }; });
}
/** As sink, in the world: the car heads north (its ahead is -z, its left is -x). */
export function stillSink(F: Field, B_: Body, c: number, s: number, a0: number, l0: number, X: number, Z: number, worst: { d: number; id: string }): void {
  const L = B_.l; for (let i = 0; i < B_.names.length; i++) { const o = i * W, r = L[o + 6]; for (let k = 0; k <= 4; k++) { const u = k / 4, x = L[o] + (L[o + 3] - L[o]) * u, y = L[o + 1] + (L[o + 4] - L[o + 1]) * u, z = L[o + 2] + (L[o + 5] - L[o + 2]) * u, q = F.at(X - (l0 + z * s + x * c), y, Z - (a0 + z * c - x * s)); if (q < 0) continue; const d = r - F.d[q]; if (d > worst.d) { worst.d = d; worst.id = `${B_.names[i]} in ${F.names[F.id[q]]}`; } } }
}
