// A man as the choreography moves him: the simulation says what he does, this says how he gets
// there. He never jumps while time runs at walking pace; after a scrub or a load he is placed.

import type { Handling, ManAction, ManPose, WorkReach } from "../contract";
import { length, type P2 } from "./route";

export interface Goal {
  /** Same key = same place (its position may drift with a car); a new key plans a new route. */
  key: string;
  x: number; z: number; y?: number;
  heading: number;
  action: ManAction;
  /** Action shown on the way; default walk (carry when something is in the hands). */
  going?: ManAction;
  reach: WorkReach;
  op: string | null;
  progress: number;
  target: [number, number, number] | null;
  carrying: string | null;
  /** Simulated ms at which he should be there. */
  by?: number;
  /** Fixed way to the goal instead of the router. */
  via?: P2[];
  /** Speed limit (m/s) and, for places that move, tracking without a route. */
  max?: number; track?: boolean;
  /** The place itself goes at this speed (m/s): he keeps pace with it, and does not only run after it. */
  pace?: number;
  /** He walks at a part with others and keeps his place at it: nothing pushes him aside. */
  led?: boolean;
  /** Exactly here, at once: his feet belong to a part in his hands (handling.ts). */
  fixed?: boolean;
  handling?: Handling | null;
}

export const WALK = 1.35, WALK_MIN = 0.85, WALK_MAX = 1.8;
const TURN = 7; // rad/s
/** With a tank, a dash or a radiator in his hands (rad/s, estimate). */
const TURN_LOADED = 2.2;
/** Loaded, and the way lies more than so far beside where he faces (rad): he goes in side steps, no faster than this (m/s). Estimates. */
const BESIDE = 0.72, SIDESTEP = 0.75;

/** With a part in his hands on the way. */
const loaded = (g: Goal): boolean => !!g.carrying || (g.handling?.phase === "move" && g.handling.part !== "car");

export class Agent {
  x = 0; y = 0; z = 0; heading = 0;
  v = 0;
  goal: Goal | null = null;
  path: P2[] = [];
  /** Metres left on the route. */
  left = 0;
  moving = false;
  placed = false;
  /** He has set a part down inside the outline of a car and is still stepping out of it. */
  inside = false;
  /** Seconds that he has been walking against something without getting on. */
  held = 0;
  readonly pose: ManPose;

  constructor(readonly id: string) {
    this.pose = { id, x: 0, y: 0, z: 0, heading: 0, action: "wait", reach: "waist", op: null, progress: -1, speed: 0, target: null, carrying: null };
  }

  place(g: Goal): void {
    this.goal = g;
    this.x = g.x; this.z = g.z; this.y = g.y ?? 0;
    this.heading = g.heading;
    this.path = [];
    this.left = 0;
    this.v = 0;
    this.moving = false;
    this.placed = true;
  }

  /** dt in seconds of simulated time. */
  step(g: Goal, now: number, dt: number, route: (p: P2, q: P2) => P2[]): void {
    if (!this.placed) return this.place(g);
    const old = this.goal;
    this.goal = g;
    if (g.led) this.inside = true;
    if (!old || old.key !== g.key) {
      const direct = Math.hypot(g.x - this.x, g.z - this.z);
      this.path = g.track || direct < 0.35 ? [[g.x, g.z]] : [...(g.via ?? []), ...(g.via ? [[g.x, g.z] as P2] : route([this.x, this.z], [g.x, g.z]))];
    } else if (this.path.length) this.path[this.path.length - 1] = [g.x, g.z];
    else if (Math.hypot(g.x - this.x, g.z - this.z) > 0.004) this.path = [[g.x, g.z]];

    const x0 = this.x, z0 = this.z;
    if (this.path.length && dt > 0) {
      this.left = length([this.x, this.z], this.path);
      const top = g.max ?? WALK_MAX;
      let want = Math.min(top, WALK);
      if (g.track) want = Math.min(top, Math.max(0.2, (g.pace ?? 0) + this.left * (g.led && g.pace ? 10 : 3)));
      else if (g.by !== undefined) want = g.by > now ? Math.max(WALK_MIN, Math.min(top, this.left / ((g.by - now) / 1000))) : top;
      if (this.left < 0.5) want = Math.min(want, Math.max(0.15, (g.pace ?? 0) + this.left * (g.led && g.pace ? 10 : 2.6))); // ease to a stand
      let brake = 2;
      if (loaded(g) && !g.led && this.left > 0.05) { const [tx, tz] = this.path[0], off = Math.atan2(tx - this.x, tz - this.z) - this.heading; if (Math.cos(off) < Math.cos(BESIDE)) { want = Math.min(want, SIDESTEP); brake = 6; } }
      const acc = 3 * dt;
      this.v += Math.max(-acc * brake, Math.min(acc, want - this.v));
      this.advance(this.v * dt);
    } else this.v = 0;
    const moved = Math.hypot(this.x - x0, this.z - z0);
    const speed = dt > 0 ? moved / dt : 0;
    this.moving = (this.path.length > 0 && (speed > 0.22 || this.left > 0.4)) || ((g.pace ?? 0) > 0.22 && speed > 0.22);
    const want = this.moving && moved > 1e-5 ? Math.atan2(this.x - x0, this.z - z0) : g.heading;
    this.heading = turnTo(this.heading, g.track && this.left < 0.8 ? g.heading : want, (loaded(g) ? TURN_LOADED : TURN) * dt);
    this.y = g.y !== undefined && !this.moving ? g.y : 0;
  }

  private advance(d: number): void {
    while (this.path.length) {
      const [tx, tz] = this.path[0];
      const L = Math.hypot(tx - this.x, tz - this.z);
      if (L > d) {
        this.x += ((tx - this.x) / L) * d;
        this.z += ((tz - this.z) / L) * d;
        this.left = Math.max(0, this.left - d);
        return;
      }
      this.x = tx; this.z = tz;
      d -= L;
      this.path.shift();
    }
    this.left = 0;
  }

  write(speed: number): ManPose {
    const p = this.pose, g = this.goal!;
    p.x = this.x; p.y = this.y; p.z = this.z;
    p.heading = this.heading;
    p.action = this.moving ? (g.going ?? (g.carrying ? "carry" : "walk")) : g.action;
    p.reach = g.reach;
    p.op = g.op;
    p.progress = g.progress;
    p.speed = speed;
    p.target = this.moving ? null : g.target;
    p.carrying = g.carrying;
    p.handling = g.handling ?? null;
    return p;
  }
}

export function wrap(a: number): number {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}
export function turnTo(from: number, to: number, max: number): number {
  const d = wrap(to - from);
  return wrap(from + Math.max(-max, Math.min(max, d)));
}
export const faceTo = (x: number, z: number, tx: number, tz: number): number => Math.atan2(tx - x, tz - z);

/** Obstacle rectangle in world axes. */
export interface Box { x0: number; x1: number; z0: number; z1: number }

/**
 * Moving men give way: pushed sideways out of other men (deterministic, in id order) and out of
 * boxes. Men at their place never move for others, so a work place stays exact.
 */
/** A man who walks straight at a column or a standing car and gets nowhere takes the nearer way round it. */
function goRound(m: Agent, l: Box[], x: number, z: number, dt: number): void {
  const next = m.path[0], dx = m.x - x, dz = m.z - z;
  if (!next || Math.hypot(dx, dz) < 0.6 * m.v * dt) { m.held = 0; return; }
  if ((m.held += dt) < 0.3) return;
  m.held = 0;
  const b = l.find((q) => x > q.x0 - 0.2 && x < q.x1 + 0.2 && z > q.z0 - 0.2 && z < q.z1 + 0.2);
  if (!b) return;
  // a point of his way inside its outline cannot be reached; the last one is his place, and the column stands beside it
  while (m.path.length > 1 && m.path[0][0] > b.x0 - 0.21 && m.path[0][0] < b.x1 + 0.21 && m.path[0][1] > b.z0 - 0.21 && m.path[0][1] < b.z1 + 0.21) m.path.shift();
  const to = m.path[0];
  const r = 0.3, alongZ = Math.abs(dx) > Math.abs(dz), ends = alongZ ? [b.z0 - r, b.z1 + r] : [b.x0 - r, b.x1 + r], far = alongZ ? (dx < 0 ? b.x1 + r : b.x0 - r) : dz < 0 ? b.z1 + r : b.z0 - r;
  const ways = ends.map((e): P2[] => (alongZ ? [[m.x, e], [far, e]] : [[e, m.z], [e, far]])), cost = (w: P2[]) => length([m.x, m.z], [...w, to]);
  m.path.unshift(...(cost(ways[0]) <= cost(ways[1]) ? ways[0] : ways[1]));
}

export function separate(men: Agent[], boxes: Box[], dt: number, guest: { x: number; z: number } | null = null, radius = 0.42): void {
  const cell = 1.0;
  const grid = new Map<number, Agent[]>();
  const key = (x: number, z: number) => Math.floor(x / cell) * 4096 + Math.floor(z / cell);
  for (const m of men) {
    const k = key(m.x, m.z), l = grid.get(k);
    if (l) l.push(m);
    else grid.set(k, [m]);
  }
  const maxPush = Math.min(0.2, 0.9 * dt);
  for (const m of men) {
    if (!m.moving || m.left < 0.5 || m.goal?.led) continue;
    let px = 0, pz = 0;
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const l = grid.get(key(m.x + i * cell, m.z + j * cell));
        if (!l) continue;
        for (const o of l) {
          if (o === m || (m.goal?.carrying && o.goal?.carrying && m.goal.key === o.goal.key)) continue; // two at one part keep their places at it
          const dx = m.x - o.x, dz = m.z - o.z, d = Math.hypot(dx, dz);
          if (d >= radius) continue;
          // push along the perpendicular of the walking direction, away from the other
          const hx = Math.sin(m.heading), hz = Math.cos(m.heading);
          const side = d > 1e-4 ? dx * hz - dz * hx : m.id < o.id ? 1 : -1;
          const s = side === 0 ? (m.id < o.id ? 1 : -1) : Math.sign(side);
          px += s * hz * (radius - d);
          pz += -s * hx * (radius - d);
        }
      }
    if (guest) {
      // the visitor counts as a man who keeps his place, with a little more room round him
      const dx = m.x - guest.x, dz = m.z - guest.z, d = Math.hypot(dx, dz);
      if (d < 0.75) {
        const hx = Math.sin(m.heading), hz = Math.cos(m.heading), s = Math.sign(dx * hz - dz * hx) || 1;
        px += s * hz * (0.75 - d);
        pz += -s * hx * (0.75 - d);
      }
    }
    const L = Math.hypot(px, pz);
    if (L > 1e-6) {
      const k = Math.min(m.goal && loaded(m.goal) ? maxPush * 0.4 : maxPush, L) / L; // a loaded man gives way more slowly
      m.x += px * k;
      m.z += pz * k;
    }
  }
  // boxes by strips of the hall, so that a man asks only those beside him
  const strip = new Map<number, Box[]>();
  for (const b of boxes) for (let k = Math.floor((b.z0 - 0.2) / STRIP); k <= Math.floor((b.z1 + 0.2) / STRIP); k++) {
    const l = strip.get(k);
    if (l) l.push(b);
    else strip.set(k, [b]);
  }
  for (const m of men) if (m.moving && !m.goal?.led && !m.goal?.fixed) { const l = strip.get(Math.floor(m.z / STRIP)); if (!l) continue;
    const x = m.x, z = m.z; pushOut(m, l, 0.2);
    if (!m.inside) goRound(m, l, x, z, dt);
    if (!m.inside) continue;
    // not thrown out at once
    const d = Math.hypot(m.x - x, m.z - z), most = 1.2 * dt;
    if (d > most) { m.x = x + ((m.x - x) / d) * most; m.z = z + ((m.z - z) / d) * most; } else if (d === 0) m.inside = false;
  }
}
const STRIP = 2;
export function pushOut(m: { x: number; z: number }, boxes: Box[], r: number): void {
  for (const b of boxes) {
    if (m.x <= b.x0 - r || m.x >= b.x1 + r || m.z <= b.z0 - r || m.z >= b.z1 + r) continue;
    const d = [m.x - (b.x0 - r), b.x1 + r - m.x, m.z - (b.z0 - r), b.z1 + r - m.z];
    const i = d.indexOf(Math.min(...d));
    if (i === 0) m.x = b.x0 - r;
    else if (i === 1) m.x = b.x1 + r;
    else if (i === 2) m.z = b.z0 - r;
    else m.z = b.z1 + r;
  }
}
