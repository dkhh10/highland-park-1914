// Two ways in which the visitor is taken along in the free walk: over the heads of the men to another place of the same hall, so that he sees the way and
// keeps his bearings; and on foot behind a part that is on its way. And the search for a place from which a thing is seen. No source: staging.

import type { StageFrame, WalkBlocker } from "../contract";
import { COLUMN_HALF, COLUMN_X, COLUMN_Z, HALL, START } from "./plan";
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
export class Journey {
  private t = 0; private readonly pts: P2[]; private readonly at: number[] = [0]; readonly secs: number;
  /** `to`: eye and the point he then looks at. `low`: the hall is empty, he goes at the height of his eyes. `wait`: he stands so long first (s). */
  constructor(private readonly from: Pose, private readonly to: P3, private readonly aim: P3, low = false, private readonly wait = 0, private readonly over = low ? START.eye + 0.25 : OVER, /** Not faster than so many seconds: a step aside. */ least = LEAST, /** Men stand on the way: also a short one goes over their heads. */ private readonly high = false) {
    this.t = -wait;
    const c = between([from[0], from[2]], [to[0], to[2]]); this.pts = [];
    for (let i = 0; i < c.length - 1; i++) { const m = Math.max(1, Math.ceil(Math.hypot(c[i + 1][0] - c[i][0], c[i + 1][1] - c[i][1]) / 0.4)); for (let k = 0; k < m; k++) this.pts.push([c[i][0] + ((c[i + 1][0] - c[i][0]) * k) / m, c[i][1] + ((c[i + 1][1] - c[i][1]) * k) / m]); } this.pts.push(c[c.length - 1]);
    for (let n = 0; n < 12; n++) for (let i = 1; i < this.pts.length - 1; i++) this.pts[i] = [(this.pts[i - 1][0] + 2 * this.pts[i][0] + this.pts[i + 1][0]) / 4, (this.pts[i - 1][1] + 2 * this.pts[i][1] + this.pts[i + 1][1]) / 4]; // round corners
    for (let i = 1; i < this.pts.length; i++) this.at.push(this.at[i - 1] + Math.hypot(this.pts[i][0] - this.pts[i - 1][0], this.pts[i][1] - this.pts[i - 1][1]));
    this.secs = Math.max(least, Math.min(MOST, 0.9 + this.length / PACE));
  }
  get length(): number { return this.at[this.at.length - 1]; }
  get done(): boolean { return this.t >= this.secs; }
  advance(dt: number): Pose {
    this.t = Math.min(this.secs, this.t + dt); const u = Math.max(0, this.t) / this.secs, e = ease(u), d = this.length * e; let i = 1; while (i < this.at.length - 1 && this.at[i] < d) i++;
    const k = (d - this.at[i - 1]) / Math.max(1e-6, this.at[i] - this.at[i - 1]), [p, q] = [this.pts[i - 1], this.pts[i]], x = p[0] + (q[0] - p[0]) * k, z = p[1] + (q[1] - p[1]) * k;
    const lift = this.length > 5 || this.high ? Math.min(1, ease(u / 0.35), ease((1 - u) / 0.35)) : 0, flat = this.from[1] + (this.to[1] - this.from[1]) * e, y = flat + (Math.max(this.over, flat) - flat) * lift;
    // his eyes are on the goal first, then he goes: by angles, or the look would sweep across the hall
    const g = ease(u / 0.6), a = towards(x, y, z, this.aim);
    const yaw = this.from[3] + near(a[0] - this.from[3]) * g, pitch = this.from[4] + (a[1] - this.from[4]) * g; return [x, y, z, yaw, pitch];
  }
}

/** On foot with a thing that is moved: along the way it has gone, so far behind its middle and beside the man who pushes it, on the side where there is room, the further the better. All estimates. */
const BEHIND = 2.1, BESIDE = [1.55, 1.25, 0.95, 0.7], LOOK = 5, CLOSE = 7, ROOM = 0.3;
export class Along {
  private readonly way: P2[] = []; private yaw: number; private pitch: number; private x: number; private z: number; private v = 0; private side = 0;
  /** `behind`: so far behind its middle (m); a car needs more than a truck. */
  constructor(from: Pose, private readonly behind = BEHIND) { [this.x, , this.z, this.yaw, this.pitch] = from; }
  /** `at`: the thing now. Null as soon as it is out of his reach (it jumped). */
  advance(dt: number, at: P3, blockers: readonly WalkBlocker[]): Pose | null {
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
    const [y, p] = towards(this.x, START.eye, this.z, [at[0], 0.75, at[2]]), k = 1 - Math.exp(-dt * LOOK * 0.5); this.yaw += near(y - this.yaw) * k; this.pitch += (p - this.pitch) * k;
    return [this.x, START.eye, this.z, this.yaw, this.pitch];
  }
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
