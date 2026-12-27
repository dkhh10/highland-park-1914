// Two ways in which the visitor is taken along in the free walk: over the heads of the men to another place of the same hall, so that he sees the way and
// keeps his bearings; and on foot behind a part that is on its way. And the search for a place from which a thing is seen. No source: staging.

import type { StageFrame, WalkBlocker } from "../contract";
import { B, COLUMN_HALF, COLUMN_X, COLUMN_Z, HALL, START } from "./plan";
import type { Pose } from "./ride";
import { sight } from "./sight";

export type P2 = readonly [x: number, z: number];
export type P3 = readonly [x: number, y: number, z: number];
const ease = (q: number): number => { const v = Math.max(0, Math.min(1, q)); return v * v * v * (v * (6 * v - 15) + 10); }, near = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** Yaw and pitch from an eye to a point. */
export const towards = (x: number, y: number, z: number, at: P3): [number, number] => [Math.atan2(-(at[0] - x), -(at[2] - z)), Math.atan2(at[1] - y, Math.hypot(at[0] - x, at[2] - z))];

/** Height at which he passes over the men (m), under lamps and soffit; pace of a long way (m/s); shortest and longest time (s). */
export const OVER = 2.75, PACE = 11, LEAST = 1.1, MOST = 3.6;
/** Straight there, but across a line of columns squarely and in the middle between two of them. */
function between(a: P2, b: P2): P2[] {
  const out: P2[] = [a]; let from = a;
  for (const X of [...COLUMN_X].sort((p, q) => (b[0] > a[0] ? p - q : q - p))) {
    if ((X - a[0]) * (X - b[0]) >= 0) continue;
    const z = from[1] + ((b[1] - from[1]) * (X - from[0])) / (b[0] - from[0]), k = COLUMN_Z.reduce((m, c) => (Math.abs(c - z) < Math.abs(m - z) ? c : m));
    const half = Math.abs(COLUMN_Z[1] - COLUMN_Z[0]) / 2, w = k + Math.sign(z - k || 1) * half, s = Math.sign(b[0] - a[0]) * 0.8; from = [X + s, w]; out.push([X - s, w], from);
  }
  return [...out, b];
}
/** Round his car and not over it (F148): nearer than NEARBY to it at both ends (m), he goes along a bend about it, no nearer than CLEAR_OF, and a little above the heads of the men. Straight across, he looked down on the car, and left and right had changed places when he was past it. Estimates. */
const NEARBY = 9, CLEAR_OF = 2.4, ROUND = 2.15, /** and how fast (m/s) */ TURNING = 4.2, /** and where the bend begins for one who comes from farther off (m) */ COMES = 6;
const blocked = ([x, z]: P2): boolean => x < HALL.minX + 0.3 || x > HALL.maxX - 0.3 || z < HALL.northZ + 0.5 || z > HALL.southZ - 0.5 || COLUMN_X.some((X) => Math.abs(X - x) < COLUMN_HALF + 0.35) && COLUMN_Z.some((Z) => Math.abs(Z - z) < COLUMN_HALF + 0.35);
function about(a: P2, b: P2, c: P3): P2[] | null {
  const da = Math.hypot(a[0] - c[0], a[1] - c[2]), db = Math.hypot(b[0] - c[0], b[1] - c[2]), dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); if (da > NEARBY && db <= NEARBY) { /* from farther off: the straight way as far as the bend, then into it; before, it went right over the place he looks at (F148) */ for (const R of [COMES, 5, 7, 4.2, 8]) { const g: P2 = [c[0] + ((a[0] - c[0]) * R) / da, c[2] + ((a[1] - c[2]) * R) / da]; if (blocked(g)) continue; const l = about(g, b, c); if (l) return [...between(a, g), ...l.slice(1)]; } return null; }
  if (da > NEARBY || db > NEARBY || da < 0.8 || db < 0.8 || L < 0.5) return null;
  const t = Math.max(0, Math.min(1, ((c[0] - a[0]) * dx + (c[2] - a[1]) * dz) / (L * L))), off = Math.hypot(a[0] + dx * t - c[0], a[1] + dz * t - c[2]); if (off > Math.min(CLEAR_OF, da, db) - 0.05) return null;
  const from = Math.atan2(a[0] - c[0], a[1] - c[2]), short = near(Math.atan2(b[0] - c[0], b[1] - c[2]) - from), way = (turn: number, clear = CLEAR_OF): P2[] => Array.from({ length: 43 }, (_, i) => { const u = i / 42, r = Math.max(da + (db - da) * u, clear * Math.min(1, 6 * Math.min(u, 1 - u) + Math.min(1, Math.min(da, db) / clear))), h = from + turn * u; return [c[0] + Math.sin(h) * r, c[2] + Math.cos(h) * r]; });
  const shut = (l: P2[]): boolean => l.slice(1, -1).some(blocked);
  const long = short - Math.sign(short || 1) * 2 * Math.PI; for (const r of [CLEAR_OF, 1.9, 1.5]) for (const h of Math.abs(short) > 2 ? [short, long] : [short]) { const l = way(h, r); if (!shut(l)) return l; } return null;
}
export class Journey {
  private t = 0; private readonly pts: P2[]; private readonly at: number[] = [0]; readonly secs: number; private readonly bend: boolean; private turn: number | null = null; private readonly past: boolean;
  /** `to`: eye and the point he then looks at. `low`: the hall is empty, he goes at the height of his eyes. `wait`: he stands so long first (s). */
  constructor(private readonly from: Pose, private readonly to: P3, private readonly aim: P3, low = false, private readonly wait = 0, private readonly over = low ? START.eye + 0.25 : OVER, /** Not faster than so many seconds: a step aside. */ least = LEAST, /** Men stand on the way: also a short one goes over their heads. */ private readonly high = false) {
    this.t = -wait;
    const ring = low ? null : about([from[0], from[2]], [to[0], to[2]], aim), c = ring ?? between([from[0], from[2]], [to[0], to[2]]); this.bend = !!ring; this.pts = [];
    for (let i = 0; i < c.length - 1; i++) { const m = Math.max(1, Math.ceil(Math.hypot(c[i + 1][0] - c[i][0], c[i + 1][1] - c[i][1]) / 0.4)); for (let k = 0; k < m; k++) this.pts.push([c[i][0] + ((c[i + 1][0] - c[i][0]) * k) / m, c[i][1] + ((c[i + 1][1] - c[i][1]) * k) / m]); } this.pts.push(c[c.length - 1]);
    for (let n = 0; n < 12; n++) for (let i = 1; i < this.pts.length - 1; i++) this.pts[i] = [(this.pts[i - 1][0] + 2 * this.pts[i][0] + this.pts[i + 1][0]) / 4, (this.pts[i - 1][1] + 2 * this.pts[i][1] + this.pts[i + 1][1]) / 4]; // round corners
    for (let i = 1; i < this.pts.length; i++) this.at.push(this.at[i - 1] + Math.hypot(this.pts[i][0] - this.pts[i - 1][0], this.pts[i][1] - this.pts[i - 1][1]));
    this.past = !ring && this.pts.slice(0, -1).some(([x, z]) => Math.hypot(x - aim[0], z - aim[2]) < 1.8); // no room for a bend: his head turns evenly to the last look, for held on the aim it would whip round as he passes
    this.secs = Math.max(least, Math.min(MOST, ring ? 0.9 + Math.min(this.length, 2 * NEARBY) / TURNING + Math.max(0, this.length - 2 * NEARBY) / PACE : 0.9 + this.length / PACE));
  }
  get length(): number { return this.at[this.at.length - 1]; }
  get done(): boolean { return this.t >= this.secs; }
  advance(dt: number): Pose {
    this.t = Math.min(this.secs, this.t + dt); const u = Math.max(0, this.t) / this.secs, e = ease(u), d = this.length * e; let i = 1; while (i < this.at.length - 1 && this.at[i] < d) i++;
    const k = (d - this.at[i - 1]) / Math.max(1e-6, this.at[i] - this.at[i - 1]), [p, q] = [this.pts[i - 1], this.pts[i]], x = p[0] + (q[0] - p[0]) * k, z = p[1] + (q[1] - p[1]) * k;
    const lift = this.length > 5 || this.high || this.bend ? Math.min(1, ease(u / 0.35), ease((1 - u) / 0.35)) : 0, flat = this.from[1] + (this.to[1] - this.from[1]) * e, y = flat + (Math.max(this.bend ? ROUND : this.over, flat) - flat) * lift;
    // his eyes are on the goal first, then he goes: by angles, or the look would sweep across the hall
    const g = this.past ? e : ease(u / 0.6), a = this.past ? towards(this.to[0], this.to[1], this.to[2], this.aim) : towards(x, y, z, this.aim);
    // how far he has to turn, followed on from picture to picture: taken anew each time it jumped by a whole turn where it passes the half (left and right changed places, F148)
    const want = near(a[0] - this.from[3]); this.turn = this.turn === null ? want : this.turn + near(want - this.turn); const yaw = this.from[3] + this.turn * g, floor = Math.min(this.from[4], towards(this.to[0], this.to[1], this.to[2], this.aim)[1]) - 0.17 /* where there is no room for a bend he goes over it, but does not look down on it */, pitch = Math.max(Math.min(floor, -0.35), this.from[4] + (a[1] - this.from[4]) * g); return [x, y, z, yaw, pitch];
  }
}

/** On foot with a thing that is moved: along the way it has gone, so far behind its middle and beside the man who pushes it, on the side where there is room, the further the better. All estimates. */
const BEHIND = 2.1, BESIDE = [1.55, 1.25, 0.95, 0.7], LOOK = 5, CLOSE = 7, ROOM = 0.3;
export class Along {
  private readonly way: P2[] = []; private yaw: number; private pitch: number; private x: number; private z: number; private y: number; private v = 0; private side = 0; private goals: P2[] | null = null;
  /** `behind`: so far behind its middle (m); a car needs more than a truck. */
  constructor(from: Pose, private readonly behind = BEHIND) { [this.x, this.y, this.z, this.yaw, this.pitch] = from; }
  /** He goes no farther with it: by these points to the last one, his eyes on the thing. */
  part(goals: readonly P2[]): void { this.goals ??= [...goals]; }
  get stays(): boolean { return this.goals?.length === 0; }
  /** `at`: the thing now. Null as soon as it is out of his reach (it jumped). */
  advance(dt: number, at: P3, blockers: readonly WalkBlocker[]): Pose | null {
    this.y += (START.eye - this.y) * (1 - Math.exp(-dt * 1.6)); // from over the heads down to his own height
    if (this.goals) { const g = this.goals[0]; if (g) { const ex = g[0] - this.x, ez = g[1] - this.z, D = Math.hypot(ex, ez), s = Math.min(D, 1.5 * dt); if (D < 0.12) this.goals.shift(); else { this.x += (ex / D) * s; this.z += (ez / D) * s; } } return this.eyes(dt, at); }
    const l = this.way[this.way.length - 1]; if (!l || Math.hypot(at[0] - l[0], at[2] - l[1]) > 0.08) this.way.push([at[0], at[2]]);
    if (Math.hypot(at[0] - this.x, at[2] - this.z) > 3 * CLOSE) return null;
    let i = this.way.length - 1, d = 0; for (; i > 0 && d < this.behind; i--) d += Math.hypot(this.way[i][0] - this.way[i - 1][0], this.way[i][1] - this.way[i - 1][1]);
    if (d >= this.behind) {
      const p = this.way[i], q = this.way[Math.min(this.way.length - 1, i + 6)], n = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, ax = -(q[1] - p[1]) / n, az = (q[0] - p[0]) / n;
      const room = (s: number): boolean => { const x = p[0] + ax * s, z = p[1] + az * s; return x > HALL.minX + 0.5 && x < HALL.maxX - 0.5 && !blockers.some((b) => x > b.minX - ROOM && x < b.maxX + ROOM && z > b.minZ - ROOM && z < b.maxZ + ROOM); };
      const hand = this.side < 0 ? -1 : 1, want_ = BESIDE.flatMap((s) => [s * hand, -s * hand]).find((s) => room(s) && (s * hand > 0 || !room(BESIDE[3] * hand))) ?? 0, turn = 0.9 * dt; this.side += Math.max(-turn, Math.min(turn, want_ - this.side));
      const gx = p[0] + ax * this.side, gz = p[1] + az * this.side;
      const ex = gx - this.x, ez = gz - this.z, D = Math.hypot(ex, ez), want = Math.min(2.4, D * 1.6); this.v += (want - this.v) * Math.min(1, dt * 3); if (D > 1e-3) { const s = Math.min(D, this.v * dt); this.x += (ex / D) * s; this.z += (ez / D) * s; }
    } else this.v *= Math.exp(-dt * 3);
    return this.eyes(dt, at);
  }
  private eyes(dt: number, at: P3): Pose {
    const [y, p] = towards(this.x, this.y, this.z, [at[0], 0.75, at[2]]), k = 1 - Math.exp(-dt * LOOK * 0.5); this.yaw += near(y - this.yaw) * k; this.pitch += (p - this.pitch) * k;
    return [this.x, this.y, this.z, this.yaw, this.pitch];
  }
}
/** 1914, with the car that has all its parts: he goes beside it at the pace of the chain, over the heads of the last men, ahead of it and looking back at it, however fast time runs (F136: at twenty times life it ran out of the picture). Free floor between the lines, clear of the columns. Estimates. */
const RIDES = { beside: 1.9, ahead: 2.3, high: 2.45, comes: 3 } as const;
export class Beside {
  private t = 0; private readonly off: [number, number, number]; private readonly to: readonly [number, number, number]; private yaw: number; private pitch: number;
  constructor(from: Pose, car: { x: number; z: number; heading: number }) { const east = Math.abs(car.x - B.lineX[1]) < 0.5; this.off = [from[0] - car.x, from[1], from[2] - car.z]; this.to = [east ? RIDES.beside : -RIDES.beside, RIDES.high, -RIDES.ahead]; [, , , this.yaw, this.pitch] = from; }
  /** `dt`: his own time. */
  advance(dt: number, car: { x: number; z: number }): Pose { this.t += dt; const e = ease(this.t / RIDES.comes), r0 = Math.hypot(this.off[0], this.off[2]), r1 = Math.hypot(this.to[0], this.to[2]), h0 = Math.atan2(this.off[0], this.off[2]), h = h0 + near(Math.atan2(this.to[0], this.to[2]) - h0) * e /* round the car, not over it */, r = r0 + (r1 - r0) * e, q = [Math.sin(h) * r, this.off[1] + (this.to[1] - this.off[1]) * e, Math.cos(h) * r], x = car.x + q[0], z = car.z + q[2], [yaw, pitch] = towards(x, q[1], z, [car.x, 0.85, car.z - 0.2]), k = 1 - Math.exp(-dt * 3); this.yaw += near(yaw - this.yaw) * k; this.pitch += (pitch - this.pitch) * k; return [x, q[1], z, this.yaw, this.pitch]; }
}

/** Stocks of 1914 that are higher than he sees over: racks of tanks, dashes, wheels and radiators. */
const TALL = /stock\.(tanks|dashes|wheels|radiators)/;
/** A place on the floor from which something is seen well: free for him, nobody and no column between, the light behind him if it can be. `rack`: a slide of 1914 with the next parts, higher than he sees over. `posts`: of the platforms of 1914. `along`: heading of that car: from in front or behind the men at the part and the next cars stand before it. `unit`: the car it is about; other cars should not lie before it. */
export function placeFor(at: P3, f: StageFrame, blockers: readonly WalkBlocker[], o: { dist?: number; from?: P2; unit?: number; along?: number; rack?: P3; posts?: readonly P2[]; /** His car: it should be plain to see from there. */ see?: { x: number; y: number; z: number; heading: number } } = {}): P3 {
  const R = 0.32, far = o.dist ?? 3, free = (x: number, z: number): boolean => x > HALL.minX + 0.6 && x < HALL.maxX - 0.6 && z > HALL.northZ + 1 && z < HALL.southZ - 1 && !blockers.some((b) => x > b.minX - R && x < b.maxX + R && z > b.minZ - R && z < b.maxZ + R);
  const men = f.men.filter((m) => Math.hypot(m.x - at[0], m.z - at[2]) < far + 3), carts = f.trucks.filter((m) => Math.hypot(m.x - at[0], m.z - at[2]) < far + 3);
  const cars = f.cars.filter((c) => c.id !== o.unit && Math.hypot(c.x - at[0], c.z - at[2]) < far + 3), tall = f.piles.filter((p) => TALL.test(p.id) && Math.hypot(p.x - at[0], p.z - at[2]) < far + 3);
  let best: P3 = [at[0], START.eye, at[2] + far], least = Infinity; const all: { cost: number; at: P3 }[] = [];
  for (let a = 0; a < 48; a++) for (const r of [far, far * 0.8, far * 1.25, far * 1.5]) {
    const h = (a / 48) * 2 * Math.PI, dx = Math.sin(h), dz = Math.cos(h), x = at[0] + dx * r, z = at[2] + dz * r; if (!free(x, z)) continue;
    let cost = Math.abs(r - far) * 0.5 + (1 - dx) * 0.8 /* the windows are in the east */ + (o.from ? Math.min(3, Math.hypot(x - o.from[0], z - o.from[1]) / 12) : 0);
    if (o.along !== undefined) cost += 2.2 * (dx * Math.sin(o.along) + dz * Math.cos(o.along)) ** 2;
    for (const m of men) { const px = m.x - x, pz = m.z - z, D = Math.hypot(px, pz); if (D < 0.75) cost += 8 * (0.75 - D) + 2; else if (D < 2) { const a = -(px * dx + pz * dz) / D; if (a > 0.6) cost += (2 - D) * 3.5 * a; } const along = -(px * dx + pz * dz), off = Math.abs(px * dz - pz * dx); if (along > 0 && along < r - 0.5 && off < 0.42) cost += (1.6 - along / r) * 1.6; }
    for (const c of carts) if (Math.hypot(c.x - x, c.z - z) < 1.5) cost += 4;
    for (const X of COLUMN_X) for (const Z of COLUMN_Z) { const px = X - x, pz = Z - z, along = -(px * dx + pz * dz), off = Math.abs(px * dz - pz * dx); if (along > 0 && along < r && off < COLUMN_HALF + 0.1) cost += 6; }
    const before = (px: number, pz: number, wide: number): boolean => { const along = -(px * dx + pz * dz); return along > 0.2 && along < r - 0.6 && Math.abs(px * dz - pz * dx) < wide; };
    for (const [X, Z] of o.posts ?? []) { if (Math.hypot(X - x, Z - z) < 0.7) cost += 4; if (before(X - x, Z - z, 0.4)) cost += 4; }
    for (const c of cars) if (before(c.x - x, c.z - z, 0.9)) cost += 1.2;
    for (const p of tall) { const px = p.x - x, pz = p.z - z; if (Math.hypot(px, pz) < 2.3) cost += 3; if (before(px, pz, 1.4)) cost += 4; }
    if (o.rack) { const px = o.rack[0] - x, pz = o.rack[2] - z; cost += 2.5 * Math.max(0, 3 - Math.hypot(px, pz)); if (before(px, pz, 1.4)) cost += 4; }
    if (o.see) all.push({ cost, at: [x, START.eye, z] }); else if (cost < least) { least = cost; best = [x, START.eye, z]; }
  }
  // the dearer question only for the better ones, best first: nothing can make a place cheaper
  if (o.see) for (const q of all.sort((a, b) => a.cost - b.cost)) { if (q.cost >= least) break; const s = sight(q.at, o.see, o.unit ?? -1, f), cost = q.cost + 9 * s.hidden + (s.face ? 6 : 0); if (cost < least) { least = cost; best = q.at; } }
  return best;
}
