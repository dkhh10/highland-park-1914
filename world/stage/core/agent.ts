// A man as the choreography moves him: the simulation says what he does, this says how he gets
// there. He never jumps while time runs at walking pace; after a scrub or a load he is placed.

import { hyp } from "./hyp";
import type { Handling, ManAction, ManPose, WorkReach, Posture } from "../contract";
import { freeWay } from "./free";
import { EAST_THINGS } from "./plan";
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
  posture?: Posture;
  /** Key of the place the posture comes from (places.ts). */
  place?: string;
  carrying: string | null;
  heft?: ManPose["heft"];
  /** Simulated ms at which he should be there. */
  by?: number;
  /** Fixed way to the goal instead of the router. */
  via?: P2[];
  /** Carried along at a part with others: the way his place still goes, to where they put it down (x, z). */
  goes?: P2[];
  /** Speed limit (m/s) and, for places that move, tracking without a route. */
  max?: number; track?: boolean;
  /** His work itself goes on, up to so fast (m/s): once he is at it he goes along with his hands on it. */
  along?: number;
  /** The place itself goes at this speed (m/s): he keeps pace with it, and does not only run after it. */
  pace?: number;
  /** He steps back to the first point of `via`, facing as he is, before he turns and goes: there is no room to turn where he stands. */
  back?: boolean;
  /** He walks at a part with others and keeps his place at it: nothing pushes him aside. */
  led?: boolean;
  /** Exactly here, at once: his feet belong to a part in his hands (handling.ts). */
  fixed?: boolean;
  /** He turns this way round (+1: by growing heading), also when the other way is shorter: a long part in his hands would sweep through his neighbour. */
  round?: 1 | -1;
  handling?: Handling | null;
}

export const WALK = 1.35, WALK_MIN = 0.85, WALK_MAX = 1.8;
/** How fast a man turns (rad/s): walking, standing; and how fast he gets into the turn (rad/s2). Estimates within what is measured: healthy adults turn on the spot with a peak of 191 +/- 27 degrees a second and
 * walking with 179 +/- 25 (Sensors 2022, 22, 9322, table 2; facts_men.md). He looks into a bend AHEAD metres before it and keeps his pace; only from STEPS radians on (126 degrees, he goes back) he stops and turns first. */
const TURN = 3.2, TURN_STAND = 2.6, SPIN = 16, AHEAD = 0.4, STEPS = 2.2, SLOW = 0.3;
/** He faces where his way goes this much later (s): much earlier and he would go round a bend sideways. Estimate (F53). */
const SOON = 0.2;
/** Who stands and has to go more than so far beside where he faces (rad) turns first, or his legs swing into what he stands beside; if it is no farther than SHORT (m) he takes a step or two sideways, no faster than PACE (m/s), and keeps facing as he is; who arrives and turns to his work does so for the LAST steps (m). Estimates (F53). */
const FIRST = 0.7, SHORT = 0.6, LAST = 0.35, PACE = 0.6;
/** Setting off he turns with his first steps: at SLOW while his way lies more than ROUND (rad) beside him, then at EDGE (m/s), and turns as quickly as a man can (rad/s; men/stance.ts, Sensors 2022, 22, 9322). Speeds: estimates. */
const ROUND = 1.2, EDGE = 0.6, QUICK = 4.2;
/** With a tank, a dash or a radiator in his hands (rad/s, estimate). */
const TURN_LOADED = 2.2;
/** Loaded, and the way lies more than so far beside where he faces (rad): he goes in side steps, no faster than this (m/s). Estimates. */
/** A place that drifts no quicker than this (m/s) takes him along; the line of 1914 goes 0.03 (estimate). */
const GO_WITH = 0.15;
/** Who gets no nearer for so long (s) goes round the man in his way, so far behind him (m). Estimates. */
const HELD = 0.7, ROOM = 0.62;
/** So long he gets no further before one who stands there: then he squeezes past him (s), sooner when his gang waits for him at a heavy part. Estimates. */
const SQUEEZE = 1.5, HASTE = 0.4;
/** After so many seconds shut in he squeezes past (estimate). */
const SHUT = 2;
/** Pace of the last centimetres to such a place (m/s). */
const FIX = 0.6;
/** A walking man keeps out of the way of others: how far ahead he sees them (m, s), room from middle to middle where they pass, and how fast he steps aside (m/s). He reckons with where both will be: until 26 December he
 * only gave way to who stood in his way just then, and two who met at 2.7 m/s had half a second for it: they went through each other (F122). Estimates. */
const AVOID = { see: 3, soon: 2.2, room: 0.64, close: 0.6, pace: 0.7 } as const;
/** Who comes to a man who lifts a part from the floor waits for him: from so far to so far before him, and so far beside his way (m). Nearer he goes on. Estimates. */
const LETS = [0.75, 1.75, 0.6] as const;
/** Room from the eye of a visitor to the middle of a man who walks past (m, estimate). */
const PASS = 0.85;
/** Who waits makes room for one who comes past: seen so far ahead (s at his pace, m at the least), room between the two, pace, how far from his own place, and how long he stays there after (m, m/s, s). Estimates. */
const YIELD = { see: 1.1, room: 0.62, pace: 0.6, far: 0.4, stay: 0.5 } as const;
/** He goes to a heavy part that his gang lifts together, or to a wheel of 1913, which is lifted at its moment whether he is there or not: the others let him through, and he slows only for who is right before him. */
const urgent = (m: Agent): boolean => !!m.goal && (m.goal.key.startsWith("lift:") || m.goal.key.startsWith("wheels:"));
/** He only waits, at no part: with `out:` or `push:` he stands where he will take hold in a moment, and from half a metre beside it he slid there. */
const idles = (g: Goal): boolean => g.action === "wait" && !/^(lift|wheels|out|push|off|load|grab|put|next|come):/.test(g.key);
/** On a bend sharper than ROUND he goes no faster than this (m/s). What is left of his pace when his way turns off he loses at this rate (m/s2): he was sent back at 2 m/s the moment he had let go of a part. Estimates (F144). */
const BEND = 0.8, STOP = 6;
/** Goes he to a thing that still stands there, farther off than this (m)? Then he walks to it like anybody else, briskly (m/s), and takes hold when he is there. Estimate. */
const REACH = 0.45, BRISK = 1.6, /** and from here on he turns to it (m) */ TAKE = 0.6, waits = (g: Goal): boolean => !!g.track && !g.led && (g.pace ?? g.along ?? 0) < 0.05;
/** So far east (x, m) the middle of a man goes who steps aside or goes round somebody: beyond it are the things at the window wall. */
const WALL = EAST_THINGS - 0.37;
const BESIDE = 0.72, SIDESTEP = 0.75;
/** With Goal.round he takes that way round only for a turn of more than this (rad); the last bit he turns the short way. */
const ABOUT = 1;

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
  /** So long he still stands aside for one who comes past (s): until then he does not go back to his place. */
  yields = 0;
  /** Pace that the man in front of him leaves him in the next step (m/s). */
  cap = Infinity;
  /** On that way his path leads him out by a gap between the parts: nothing shoves him. */
  own = false;
  /** How fast he is just stepping aside (m/s along x and z): a body gets into that and out of it, it does not jump. */
  aside: P2 = [0, 0];
  /** Seconds that he has been walking against something without getting on. */
  held = 0;
  /** How fast he is turning just now (rad/s), and whether he has reached the place a part gives him. */
  private spin = 0;
  private settled = false;
  /** On a short way beside where he faces: steps, not a walk. */
  private steps = false;
  /** The points of his way that lead round something he met (`goRound`). */
  round: P2[] = [];
  /** Pace he still has from the way he has just left (m/s along x and z). */
  private coast: P2 = [0, 0];
  /** Under way to this place: he turns on the spot only before he sets off, not again when somebody jostles him. */
  private off = false; private was: P2 = [0, 0];
  /** As long as his way has so many points he steps back (`back`). */
  private backing = 0;
  readonly pose: ManPose;

  constructor(readonly id: string) {
    this.pose = { id, x: 0, y: 0, z: 0, heading: 0, action: "wait", reach: "waist", op: null, progress: -1, speed: 0, target: null, carrying: null };
  }

  place(g: Goal): void {
    this.goal = g; this.here = true;
    this.x = g.x; this.z = g.z; this.y = g.y ?? 0;
    this.heading = g.heading;
    this.path = [];
    this.left = 0;
    this.v = 0; this.coast = [0, 0];
    this.moving = false;
    this.placed = true;
    this.spin = 0;
    this.settled = true;
  }

  /** Least way that was left so far, and how long he has not got nearer (s). */
  private least = Infinity; stood = 0;
  /** Does he get no farther? Then somebody stands in his way for good. */
  stuck(dt: number): boolean {
    if (this.left < this.least - 0.05 || this.left > this.least + 1.5) { this.least = this.left; this.stood = 0; } else this.stood += dt;
    return this.stood > HELD;
  }
  /** Where he was when he last got on, and for how long he has only marked time since (s). */
  private mark: P2 = [0, 0]; private idle = 0;
  /** On a way from free.ts: it already goes round everything that stood there. */
  free = false;
  /** Has he walked for a second without leaving the spot? */
  marksTime(dt: number): boolean {
    if (hyp(this.x - this.mark[0], this.z - this.mark[1]) > 0.25) { this.mark = [this.x, this.z]; this.idle = 0; } else this.idle += dt;
    if (this.idle < 1) return false; this.idle = 0; return true;
  }
  /** He lets another finish what he is just doing: that is no way that is blocked. */
  lets(): void { this.cap = 0; this.stood = this.idle = 0; }
  /** How often in a row, a second apart, there was no way: shut in between a car and men who stand at their work (29 s at stand 21). Then he squeezes past one of them; at once would be too early, the crews came later with their axles (crews.test.ts). */
  private shut = 0;
  /** Takes a new way as far as the first point of the old one that can be reached, or to his place. */
  goFree(boxes: Box[], men: Agent[]): void {
    const near = boxes.filter((b) => b.x1 > this.x - 4 && b.x0 < this.x + 4 && b.z1 > this.z - 4 && b.z0 < this.z + 4), others = men.filter((o) => o !== this && Math.abs(o.x - this.x) < 4 && Math.abs(o.z - this.z) < 4), last = this.path.length - 1;
    let k = 0; while (k < last && (hyp(this.path[k][0] - this.x, this.path[k][1] - this.z) < 1.5 || near.some((b) => this.path[k][0] > b.x0 - 0.21 && this.path[k][0] < b.x1 + 0.21 && this.path[k][1] > b.z0 - 0.21 && this.path[k][1] < b.z1 + 0.21))) k++;
    const w = freeWay([this.x, this.z], this.path[k], near, others, this.shut >= SHUT); if (!w) { this.shut++; return; } this.shut = 0;
    this.path = [...w, ...this.path.slice(k + (hyp(w[w.length - 1][0] - this.path[k][0], w[w.length - 1][1] - this.path[k][1]) < 0.05 ? 1 : 0))]; this.left = length([this.x, this.z], this.path); this.free = true; this.stood = 0; this.least = Infinity; this.round = [];
  }
  /** Round behind the back of a man who stands at his work, then to his own place from behind. */
  behind(o: Agent): void {
    const g = this.goal!, in_ = this.x < EAST_THINGS ? WALL : Infinity /* not into what stands at the wall */, back = (x: number, z: number, h: number): P2 => [Math.min(in_, x - ROOM * Math.sin(h)), z - ROOM * Math.cos(h)]; this.stood = 0; this.least = Infinity;
    this.path = [back(o.x, o.z, o.heading), back(g.x, g.z, g.heading), [g.x, g.z]]; this.left = length([this.x, this.z], this.path);
  }
  /** He has reached the place he was sent to; being pushed a little aside there does not count as leaving. */
  private here = false;
  /** A place that a part gives him (Goal.fixed): the last centimetres and degrees to it he goes and turns, then he is exactly there. */
  fix(g: Goal, dt: number): void {
    if (!this.placed || (this.settled && this.goal?.fixed)) return this.place(g);
    const d = hyp(g.x - this.x, g.z - this.z), o = this.goal, on = o?.fixed && o.key === g.key ? hyp(g.x - o.x, g.z - o.z) : 0, k = Math.min(1, (FIX * dt + on) / Math.max(d, 1e-9)); // the place itself may be going on
    this.x += (g.x - this.x) * k; this.z += (g.z - this.z) * k; this.y = g.y ?? 0; this.goal = g; this.path = []; this.left = 0; this.v = 0; this.moving = this.steps = false; this.here = true;
    this.turn(g.heading, TURN, dt); this.settled = k === 1 && Math.abs(wrap(g.heading - this.heading)) < 0.02;
  }
  private turn(to: number, max: number, dt: number): void {
    if (dt <= 0) return;
    const r = this.goal?.round, e = wrap(to - this.heading), d = r && Math.abs(e) > ABOUT && Math.sign(e) !== r ? e + r * 2 * Math.PI : e, aim = Math.max(-max, Math.min(max, d * 8)); this.spin += Math.max(-SPIN * dt, Math.min(SPIN * dt, aim - this.spin));
    const s = this.spin * dt; if (Math.abs(s) >= Math.abs(d) && s * d >= 0) { this.heading = wrap(to); this.spin = 0; } else this.heading = wrap(this.heading + s);
  }
  /** Direction to the point of his way AHEAD metres on. */
  private ahead(far = AHEAD): number {
    let x = this.x, z = this.z, r = far; for (const [px, pz] of this.path) { const L = hyp(px - x, pz - z); if (L >= r) { x += ((px - x) * r) / L; z += ((pz - z) * r) / L; break; } r -= L; x = px; z = pz; }
    return hyp(x - this.x, z - this.z) > 1e-4 ? Math.atan2(x - this.x, z - this.z) : this.heading;
  }

  /** dt in seconds of simulated time. */
  step(g: Goal, now: number, dt: number, route: (p: P2, q: P2) => P2[]): void {
    if (!this.placed) return this.place(g);
    const old = this.goal;
    this.goal = g; this.settled = false;
    if (!old || old.key !== g.key || this.left > 0.3 || hyp(g.x - old.x, g.z - old.z) > 0.03 + Math.max(GO_WITH, 1.3 * (g.along ?? 0)) * dt) this.here = false; // also when his work goes on a hand's breadth further
    if (g.led) { this.inside = true; this.own = false; }
    const last: P2 = [this.x - this.was[0], this.z - this.was[1]]; this.was = [this.x, this.z];
    if (!old || old.key !== g.key || (!g.track && hyp(g.x - old.x, g.z - old.z) > 0.5)) { // another place, or his place is suddenly on the other side of something
      const direct = hyp(g.x - this.x, g.z - this.z);
      this.path = g.track || direct < 0.35 ? [[g.x, g.z]] : [...(g.via ?? []), ...(g.via ? [[g.x, g.z] as P2] : route([this.x, this.z], [g.x, g.z]))];
      this.off = this.steps = this.free = false; this.least = Infinity; this.stood = this.idle = 0; // a new way: how long he got no nearer on the last one does not count
      const back = !!g.back && this.path.length > 1 && hyp(this.path[0][0] - this.x, this.path[0][1] - this.z) < SHORT;
      if (this.path.length > 1 && !g.led) this.path = back ? [this.path[0], ...rounded(this.path[0], this.path.slice(1))] : rounded([this.x, this.z], this.path);
      this.backing = back ? this.path.length : 0;
      // his pace has a direction: what does not go the new way runs out, and he sets off anew
      if (this.v > EDGE && this.path.length && !g.led) { const [tx, tz] = this.path[0], a = hyp(tx - this.x, tz - this.z), b = hyp(last[0], last[1]); if (a > 0.05 && b > 1e-4) { const c = ((tx - this.x) * last[0] + (tz - this.z) * last[1]) / a / b; if (c < 0.7) { this.coast = [(last[0] / b) * this.v, (last[1] / b) * this.v]; this.v = 0; } } }
    } else if (this.path.length) this.path[this.path.length - 1] = [g.x, g.z];
    const x0 = this.x, z0 = this.z; if (this.yields > 0) { this.yields = this.goal === g && old?.key === g.key && dt > 0 ? this.yields - dt : 0; if (this.yields > 0) { this.path = []; this.left = this.v = 0; this.moving = this.steps = false; this.turn(g.heading, TURN_STAND, dt); return; } }
    // who stands at his place goes with it, exactly: with a dead band he followed a car in jolts of 5 mm, and stood elsewhere at another picture rate
    if (!this.path.length) { const d = hyp(g.x - this.x, g.z - this.z); if (d <= Math.max(GO_WITH, 1.3 * (g.along ?? 0)) * Math.max(dt, 1 / 30)) { this.x = g.x; this.z = g.z; } else this.path = [[g.x, g.z]]; }
    if (this.path.length && dt > 0) {
      this.left = length([this.x, this.z], this.path);
      const beside = Math.abs(wrap(Math.atan2(this.path[0][0] - this.x, this.path[0][1] - this.z) - this.heading));
      if (this.backing && this.path.length === this.backing) this.steps = true; else if (g.track || g.led || loaded(g) || beside < 0.5 || this.left > SHORT) this.steps = false; else if (beside > FIRST && this.left < (this.v < 0.35 ? SHORT : LAST)) this.steps = true;
      const top = g.max ?? WALK_MAX;
      let want = Math.min(top, WALK);
      if (waits(g) && this.left > REACH) want = Math.min(top, BRISK);
      else if (g.track) want = Math.min(top, Math.max(0.2, (g.pace ?? g.along ?? 0) + this.left * (g.led && g.pace ? 10 : 3)));
      else if (g.by !== undefined) want = g.by > now ? Math.max(WALK_MIN, Math.min(top, this.left / ((g.by - now) / 1000))) : top;
      else if (urgent(this)) want = Math.min(top, Math.max(WALK, this.left / 3)); // still far from his part, with no hour given: briskly
      if (this.left < 0.5) want = Math.min(want, Math.max(0.15, (g.pace ?? g.along ?? 0) + this.left * (g.led && g.pace ? 10 : 2.6))); // ease to a stand
      let brake = 2;
      if (loaded(g) && !g.led && this.left > 0.05) { const [tx, tz] = this.path[0], off = Math.atan2(tx - this.x, tz - this.z) - this.heading; if (Math.cos(off) < Math.cos(BESIDE)) { want = Math.min(want, SIDESTEP); brake = 6; } }
      else if ((!g.track || waits(g)) && !this.steps && this.left > 0.3) { const turn = Math.abs(wrap(this.ahead() - this.heading)); if (!this.off && turn > FIRST) want = Math.min(want, turn > ROUND ? SLOW : EDGE); else if (turn > ROUND && turn <= STEPS) want = Math.min(want, BEND); else if (turn > STEPS) { want = Math.min(want, SLOW); brake = 4; } }
      if (this.v > EDGE + 0.05) this.off = true;
      if (this.steps) want = Math.min(want, PACE);
      if (this.cap < want) { want = this.cap; brake = 4; } this.cap = Infinity;
      const acc = 3 * dt;
      this.v += Math.max(-acc * brake, Math.min(acc, want - this.v));
      this.advance(this.v * dt);
      const c = hyp(this.coast[0], this.coast[1]); if (c > 0) { const k = Math.max(0, 1 - (STOP * dt) / c); this.coast = [this.coast[0] * k, this.coast[1] * k]; this.x += this.coast[0] * dt; this.z += this.coast[1] * dt; }
    } else { this.v = 0; this.steps = false; }
    if (!this.path.length) this.here = true;
    const moved = hyp(this.x - x0, this.z - z0);
    const speed = dt > 0 ? moved / dt : 0;
    this.moving = !this.steps && (this.path.length > 0 && (speed > 0.22 || this.left > 0.3)) || (!this.steps && (g.pace ?? 0) > 0.22 && speed > 0.22);
    const want = this.steps && this.backing && this.path.length === this.backing ? this.heading : this.moving && moved > 1e-5 && (this.left > LAST || !this.path.length) ? (this.path.length ? this.ahead(Math.max(0.12, Math.min(AHEAD, SOON * this.v))) : Math.atan2(this.x - x0, this.z - z0)) : g.heading;
    this.turn(g.track && this.left < (waits(g) ? TAKE : 0.8) ? g.heading : want, loaded(g) ? TURN_LOADED : this.moving ? (this.off ? TURN : QUICK) : TURN_STAND, dt);
    this.y = g.y !== undefined && !this.moving ? g.y : 0;
  }

  private advance(d: number): void {
    while (this.path.length) {
      const [tx, tz] = this.path[0];
      const L = hyp(tx - this.x, tz - this.z);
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
    p.action = this.moving ? (waits(g) && this.left > REACH ? "walk" : g.going ?? (g.carrying ? "carry" : "walk")) : g.action === "work" && !this.here ? "wait" : g.action; // no hands at the work before he is there
    p.reach = g.reach;
    p.op = g.op;
    p.progress = g.progress;
    p.speed = speed;
    p.way = this.moving && this.path.length && !g.led && !g.fixed && !loaded(g) && (!g.track || waits(g)) ? this.path : g.goes;
    p.target = this.moving ? null : g.target;
    p.posture = this.moving || !this.here ? undefined : g.posture;
    p.place = p.posture ? g.place : undefined;
    p.carrying = g.carrying;
    p.heft = this.moving || !this.here ? undefined : g.heft;
    p.handling = g.handling ?? null;
    return p;
  }
}

/** Corners of a way walked round, not to the point: from CORNER before to CORNER behind it (m, estimate); the way passes the corner by a third of that. */
const CORNER = 0.28;
function rounded(from: P2, path: P2[]): P2[] {
  const out: P2[] = []; let p = from;
  path.forEach((c, i) => {
    const q = path[i + 1]; if (!q) { out.push(c); return; }
    const a = hyp(c[0] - p[0], c[1] - p[1]), b = hyp(q[0] - c[0], q[1] - c[1]), R = Math.min(CORNER, a / 2, b / 2); if (R < 0.05) { out.push(c); p = c; return; }
    const A: P2 = [c[0] + ((p[0] - c[0]) * R) / a, c[1] + ((p[1] - c[1]) * R) / a], B: P2 = [c[0] + ((q[0] - c[0]) * R) / b, c[1] + ((q[1] - c[1]) * R) / b];
    out.push(A, [(A[0] + 2 * c[0] + B[0]) / 4, (A[1] + 2 * c[1] + B[1]) / 4], B); p = c;
  });
  return out;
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
export interface Box { x0: number; x1: number; z0: number; z1: number; /** The thing itself, without what stands against it: for a man whose place is beside it. */ bare?: Box; /** A hand truck: its own men, who follow it, are not kept off it. */ cart?: true }
/** Ground that a part and its carriers need in a moment: who only waits stands clear of it. */
export interface Keep { x: number; z: number; r: number }
const R = 0.2, holds = (b: Box, x: number, z: number): boolean => x > b.x0 - R && x < b.x1 + R && z > b.z0 - R && z < b.z1 + R;
/** Is he at a place inside an outline? Later he walks out of it, he is not thrown out; on his way there he goes round it. */
function enters(m: Agent, l: Box[]): void { const g = m.goal; if (g) for (const b of l) if (holds(b, g.x, g.z) && holds(b, m.x, m.z) && (b.bare || hyp(m.x - g.x, m.z - g.z) < 0.3)) { m.inside = true; return; } }
/** Is this place in one of them? Written out: a function made for every man in every step was a good part of what the collector had to clear away. */
function within(l: readonly Box[], x: number, z: number): boolean { for (const b of l) if (holds(b, x, z)) return true; return false; }
/** The boxes for this man: one whose place is at a car beside a column is not pushed away from it by the room kept for the column's coats and buckets. */
export function boxesFor(m: Agent, l: Box[]): Box[] {
  const g = m.goal; if (!g || !within(l, g.x, g.z)) return l;
  return l.map((b) => {
    if (!holds(b, g.x, g.z)) return b; if (b.bare) return b.bare;
    // the search (places.ts) found with the real parts that he can stand there; the outline is coarser and would keep him 10 cm from his place, marking time: for him it ends at his place
    const d = [g.x - (b.x0 - R), b.x1 + R - g.x, g.z - (b.z0 - R), b.z1 + R - g.z], k = d.indexOf(Math.min(...d)), e = d[k] + 0.001;
    return { ...b, x0: b.x0 + (k === 0 ? e : 0), x1: b.x1 - (k === 1 ? e : 0), z0: b.z0 + (k === 2 ? e : 0), z1: b.z1 - (k === 3 ? e : 0) };
  });
}

/**
 * Moving men give way: pushed sideways out of other men (deterministic, in id order) and out of
 * boxes. Men at their place never move for others, so a work place stays exact.
 */
/** A man who walks straight at a column or a standing car and gets nowhere takes the nearer way round it. */
function goRound(m: Agent, l: Box[], x: number, z: number, dt: number): void {
  if (!m.path.length || hyp(m.x - x, m.z - z) < 0.6 * m.v * dt) { m.held = 0; return; }
  if ((m.held += dt) < 0.3) return;
  m.held = 0;
  const b = l.find((q) => x > q.x0 - 0.2 && x < q.x1 + 0.2 && z > q.z0 - 0.2 && z < q.z1 + 0.2);
  if (!b) return;
  // what is left of an earlier way round goes first: they would add up, and he would walk in circles
  if (m.path.some((q) => !m.round.includes(q))) m.path = m.path.filter((q) => !m.round.includes(q));
  // a point of his way inside its outline cannot be reached; the last one is his place, and the column stands beside it
  while (m.path.length > 1 && m.path[0][0] > b.x0 - 0.21 && m.path[0][0] < b.x1 + 0.21 && m.path[0][1] > b.z0 - 0.21 && m.path[0][1] < b.z1 + 0.21) m.path.shift();
  // the side is judged by where he wants to go; a neighbour may have pushed him against it from the side
  const to = m.path[0], dx = to[0] - m.x, dz = to[1] - m.z;
  // both ends may lead into the next thing (a kit laid down close to a car): then the two count as one, or he would stand between them for good
  const r = 0.3, alongZ = Math.abs(dx) > Math.abs(dz), cost = (w: P2[]) => length([m.x, m.z], [...w, to]), shut = (w: P2[], c: Box): Box | undefined => l.find((q) => q !== c && w.some(([px, pz]) => px > q.x0 - 0.2 && px < q.x1 + 0.2 && pz > q.z0 - 0.2 && pz < q.z1 + 0.2));
  let c: Box = b, ways: P2[][] = [];
  for (let i = 0; i < 4; i++) {
    const ends = alongZ ? [c.z0 - r, c.z1 + r] : [c.x0 - r, c.x1 + r], far = alongZ ? (dx > 0 ? c.x1 + r : c.x0 - r) : dz > 0 ? c.z1 + r : c.z0 - r;
    ways = ends.map((e): P2[] => (alongZ ? [[m.x, e], [far, e]] : [[e, m.z], [e, far]]));
    const s = ways.map((w) => shut(w, b)); if (!s[0] || !s[1]) { if (s[0]) ways = [ways[1], ways[1]]; else if (s[1]) ways = [ways[0], ways[0]]; break; }
    const o = s.reduce((x, y) => ({ x0: Math.min(x!.x0, y!.x0), x1: Math.max(x!.x1, y!.x1), z0: Math.min(x!.z0, y!.z0), z1: Math.max(x!.z1, y!.z1) }))!; c = { x0: Math.min(c.x0, o.x0), x1: Math.max(c.x1, o.x1), z0: Math.min(c.z0, o.z0), z1: Math.max(c.z1, o.z1) };
  }
  m.round = cost(ways[0]) <= cost(ways[1]) ? ways[0] : ways[1]; m.path.unshift(...m.round);
}

/** Middle to middle of two places (m), and farthest from the drawn one. Estimates. */
const PLACES = { room: 0.66, far: 1 } as const;
/** Two gangs may wait at the same spot, and a man who is to be fetched for a part was sent to where another already waited: they stood in one another (F122). Who only waits gets the free spot nearest to his place; he keeps
 *  it until his goal changes. `kept` is the memory of the choreography. */
export function apart(men: readonly Agent[], goals: Map<string, Goal>, boxes: readonly Box[], kept: Map<string, { key: string; x: number; z: number; dx: number; dz: number }>, keep: readonly Keep[] = [], /** Who waits for a part that is still on its way stands clear of its carriers too. */ also: (g: Goal) => boolean = () => false, /** Those of `boxes` that are trucks. */ carts: readonly Box[] = boxes.filter((b) => b.cart)): void {
  const C = 1.7, grid = new Map<number, /** x, z, x, z ... */ number[]>(), key = (x: number, z: number): number => Math.floor(x / C) * 4096 + Math.floor(z / C), put = (x: number, z: number): void => { const k = key(x, z), l = grid.get(k); if (l) l.push(x, z); else grid.set(k, [x, z]); };
  const only = (g: Goal): boolean => (idles(g) || also(g)) && !g.fixed && !g.led && !g.track && !g.handling && !g.carrying && !g.target && g.y === undefined, late: Agent[] = [], fresh: Agent[] = [];
  for (const m of men) { const g = goals.get(m.id); if (!g) continue; if (only(g)) (kept.has(m.id) ? late : fresh).push(m); else put(g.x, g.z); }
  const free = (x: number, z: number, room: number): boolean => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = grid.get(key(x + i * C, z + j * C)); if (l) for (let n = 0; n < l.length; n += 2) { const a = l[n] - x, b = l[n + 1] - z; if (a < room && a > -room && b < room && b > -room && hyp(a, b) < room) return false; } } return true; };
  const ground = new Map<number, Keep[]>(); for (const q of keep) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const k = key(q.x, q.z) + i * 4096 + j, l = ground.get(k); if (l) l.push(q); else ground.set(k, [q]); } // laid down in the cells around it as well: it is asked for far oftener than laid
  const clear = (x: number, z: number): boolean => { const l = ground.get(key(x, z)); if (l) for (const q of l) { const a = q.x - x, b = q.z - z; if (a * a + b * b < q.r * q.r) return false; } return true; };
  const off = (x: number, z: number): boolean => { if (!clear(x, z)) return false; for (const b of carts) if (holds(b, x, z)) return false; return true; };
  // who already has a spot of his own keeps it before others choose
  const byId = (a: Agent, b: Agent): number => (a.id < b.id ? -1 : 1); late.sort(byId); late.push(...fresh.sort(byId));
  for (const m of late) {
    const g = goals.get(m.id)!, k = kept.get(m.id); let dx = 0, dz = 0;
    if (k && k.key === g.key && hyp(g.x - k.x, g.z - k.z) < 0.02 && free(g.x + k.dx, g.z + k.dz, PLACES.room - 0.1) && off(g.x + k.dx, g.z + k.dz)) { dx = k.dx; dz = k.dz; }
    else if (free(g.x, g.z, 0.5) && off(g.x, g.z)) kept.delete(m.id); // places drawn close together on purpose stay as they are (0.56 and 0.62 m)
    else {
      kept.delete(m.id); const c = Math.cos(g.heading), s = Math.sin(g.heading);
      out: for (const r of off(g.x, g.z) ? [0.35, 0.5, 0.68, 0.85, PLACES.far] : [0.35, 0.5, 0.68, 0.85, PLACES.far, 1.25, 1.5, 1.8, 2.2]) for (const [b, l] of [[0, 1], [0, -1], [-0.7, 0.7], [-0.7, -0.7], [-1, 0], [0.7, 0.7], [0.7, -0.7], [1, 0]]) { const X = r * (l * c + b * s), Z = r * (-l * s + b * c); if (free(g.x + X, g.z + Z, PLACES.room) && clear(g.x + X, g.z + Z) && !within(boxes, g.x + X, g.z + Z)) { dx = X; dz = Z; kept.set(m.id, { key: g.key, x: g.x, z: g.z, dx, dz }); break out; } }
    }
    if (dx || dz) goals.set(m.id, { ...g, x: g.x + dx, z: g.z + dz });
    put(g.x + dx, g.z + dz);
  }
}

/** Is there room beside the visitor, on this side of him? */
const passes = (guest: { x: number; z: number }, e: number, hx: number, hz: number, solid: readonly Box[]): boolean => { const x = guest.x + e * PASS * hz, z = guest.z - e * PASS * hx; return x < WALL && !within(solid, x, z); };
export function separate(men: Agent[], boxes: Box[], dt: number, guest: { x: number; z: number } | null = null, /** where nobody steps aside to */ solid: Box[] = boxes, /** With these `boxes` begins: things that stay where they are, the same list as long as nothing of it changes. */ still: Box[] | null = null): void {
  const cell = AVOID.see + 0.1;
  const grid = new Map<number, Agent[]>();
  const key = (x: number, z: number) => Math.floor(x / cell) * 4096 + Math.floor(z / cell);
  for (const m of men) {
    const k = key(m.x, m.z), l = grid.get(k);
    if (l) l.push(m);
    else grid.set(k, [m]);
  }
  const maxPush = Math.min(0.2, AVOID.pace * dt);
  for (const m of men) {
    if (!m.moving || m.left < 0.5 || m.goal?.led || m.goal?.fixed) { m.aside[0] = m.aside[1] = 0; continue; }
    let px = 0, pz = 0, by: Agent | null = null, near = 0.75;
    const hx = Math.sin(m.heading), hz = Math.cos(m.heading);
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const l = grid.get(key(m.x + i * cell, m.z + j * cell));
        if (!l) continue;
        for (const o of l) {
          if (o === m || Math.abs(o.y - m.y) > 0.5 || (m.goal?.carrying && o.goal?.carrying && m.goal.key === o.goal.key)) continue; // two at one part keep their places at it
          // he sees who is in his way ahead and steps aside in time, not when their shoulders touch
          const dx = m.x - o.x, dz = m.z - o.z; if (!o.moving && dx < near && dx > -near && dz < near && dz > -near) { const d = hyp(dx, dz); if (d < near) { near = d; by = o; } }
          if (!o.moving && m.stood > (urgent(m) ? HASTE : SQUEEZE)) continue;
          const on = -(dx * hx + dz * hz); if (on < -0.7 || on > AVOID.see) continue;
          // the ways round a car lead over the kits: nobody walks through one who just takes a radiator or a tank from the floor there, nor through the part (F187)
          if (o.goal?.heft && !o.moving && m.left > on && on > LETS[0] && on < LETS[1] && Math.abs(dx * hz - dz * hx) < LETS[2]) m.lets();
          if (dx < AVOID.close && dx > -AVOID.close && dz < AVOID.close && dz > -AVOID.close) { const d = hyp(dx, dz), free = o.moving && !o.goal?.led && !o.goal?.fixed; // shoulder to shoulder already: apart, whichever way; men of one gang take the same way round the same corner
            if (d < AVOID.close && d > 0.01) { const k = Math.min(1, (AVOID.close - d) / 0.15) * (free ? 0.8 : 1); const back = o.moving ? 0 : Math.max(0, on) / d; px += (dx / d + hx * back) * k; pz += (dz / d + hz * back) * k; } } // who stands turns him aside, never back: he hung before a waiting man for 25 s
          if (on < -0.3) continue;
          // when they come closest, and how far apart they are then; `aside`: by how much of it he passes beside him
          const ov = o.moving ? o.v : 0, wx = ov ? hx * m.v - Math.sin(o.heading) * ov : hx * m.v, wz = ov ? hz * m.v - Math.cos(o.heading) * ov : hz * m.v, ww = wx * wx + wz * wz, soon = ww > 1e-3 ? Math.max(0, Math.min(AVOID.soon, -(dx * wx + dz * wz) / ww)) : 0, nx = dx + wx * soon, nz = dz + wz * soon;
          const aside = nx * hz - nz * hx, lack = AVOID.room - Math.abs(aside); if (lack <= 0 || hyp(nx, nz) >= AVOID.room) continue;
          const same = Math.cos(o.heading - m.heading) > 0.5 && o.moving, s = Math.abs(aside) < 0.06 ? (same ? (m.id < o.id ? 1 : -1) : -1) : Math.sign(aside); // straight in front of one another both go to their right
          const k = Math.min(1, (lack * (o.moving && !o.goal?.led && !o.goal?.fixed ? 0.6 : 1.1)) / Math.max(0.2, soon) / AVOID.pace) * (urgent(m) && o.moving && !urgent(o) && !o.goal?.led ? 0.4 : 1); // the one who stands leaves all of it to him
          px += s * hz * k; pz += -s * hx * k;
          const side = Math.abs(dx * hz - dz * hx), d = hyp(dx, dz); // never through him: who follows keeps a stride behind, of two who cross one lets the other go first
          if (urgent(m)) { if ((!o.moving || urgent(o) || o.goal?.led) && on > 0 && on < 0.6 && side < 0.4) m.v = Math.min(m.v, same ? Math.max(0.3, o.v - 0.1) : 0.5); }
          else if (same) { if (on > 0.1 && on < 1.2 && side < 0.45) m.cap = Math.min(m.cap, Math.max(0.3, o.v - 0.9 * (1.2 - on))); }
          else if (on > 0 && on < 0.8 && side < 0.5 && d > 0.5 && (!o.moving || o.goal?.led || urgent(o) || m.id > o.id)) m.cap = Math.min(m.cap, 0.7);
        }
      }
    if (m.stuck(dt) && by && m.left < 3) { m.behind(by); continue; }
    { const on = px * hx + pz * hz; if (on > 0) { px -= on * hx; pz -= on * hz; } } // who comes from behind turns him aside, but does not shove him on: that came on top of his own pace
    px *= maxPush; pz *= maxPush;
    { const l = hyp(px, pz), q = l > maxPush ? maxPush / l : 1, k = 1 - Math.exp(-dt / SWERVE); m.aside[0] += (px * q / dt - m.aside[0]) * k; m.aside[1] += (pz * q / dt - m.aside[1]) * k; px = m.aside[0] * dt; pz = m.aside[1] * dt; }
    if (guest) {
      // the visitor counts as a man who keeps his place, with a little more room round him
      const dx = m.x - guest.x, dz = m.z - guest.z, d = hyp(dx, dz);
      if (d < 0.75) {
        const s = Math.sign(dx * hz - dz * hx) || 1;
        px += s * hz * (0.75 - d);
        pz += -s * hx * (0.75 - d);
      }
      // and he sees him ahead: begun only at 0.75 m, his steps aside came too late, and he brushed past at 0.74 m
      const on = -(dx * hx + dz * hz), aside = dx * hz - dz * hx;
      if (d >= 0.75 && on > 0 && on < AVOID.see && Math.abs(aside) < PASS) {
        // on the side where he is already, unless something stands there: he stopped at it and then squeezed by at 0.39 m
        const own = Math.sign(aside) || -1, s = passes(guest, own, hx, hz, solid) || !passes(guest, -own, hx, hz, solid) ? own : -own;
        const k = ((s * PASS - aside) * dt) / Math.max(0.2, on / Math.max(0.3, m.v)); px += hz * k; pz -= hx * k;
      }
    }
    const L = hyp(px, pz);
    if (L > 1e-6) {
      const k = Math.min(m.goal && loaded(m.goal) ? maxPush * 0.4 : maxPush, L) / L; // a loaded man gives way more slowly
      m.x = Math.min(m.x + px * k, Math.max(m.x, WALL)); // not into what stands at the wall
      m.z += pz * k;
    }
  }
  // who only waits steps aside for the one who comes: between a car and a row of waiting men there is no room to go round them all
  const goers = new Map<number, Agent[]>(); for (const [k, l] of grid) { const q = l.filter((o) => o.moving && !(o.v < 0.3)); if (q.length) goers.set(k, q); }
  if (goers.size) for (const m of men) {
    const g = m.goal; if (!g || m.moving || g.fixed || g.led || g.track || g.handling || g.carrying || g.target || m.left > 0.5 || !idles(g)) continue;
    let px = 0, pz = 0;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = goers.get(key(m.x + i * cell, m.z + j * cell)); if (l) for (const o of l) {
      if (o === m || Math.abs(o.y - m.y) > 0.5) continue;
      const hx = Math.sin(o.heading), hz = Math.cos(o.heading), dx = m.x - o.x, dz = m.z - o.z, on = dx * hx + dz * hz, aside = dx * hz - dz * hx; if (on < -0.35 || on > YIELD.see * Math.max(1, o.v) || Math.abs(aside) >= YIELD.room) continue;
      const s = Math.sign(aside) || 1; px += s * hz * (YIELD.room - Math.abs(aside)); pz -= s * hx * (YIELD.room - Math.abs(aside)); m.yields = YIELD.stay;
    } }
    const L = hyp(px, pz); if (L < 0.01) continue;
    const k = Math.min(L, YIELD.pace * dt) / L, x = Math.min(m.x + px * k, Math.max(m.x, WALL)), z = m.z + pz * k; if (hyp(x - g.x, z - g.z) > YIELD.far || within(solid, x, z)) continue;
    m.x = x; m.z = z;
  }
  // boxes by strips of the hall, so that a man asks only those beside him
  const strip = stripsOf(still ?? boxes), more = still && still.length < boxes.length ? stripsOf(boxes.slice(still.length)) : null;
  for (const m of men) if (!m.goal?.led && !m.goal?.fixed) { const at = Math.floor(m.z / STRIP), base = strip.get(at), add = more?.get(at), near = add ? (base ? [...base, ...add] : add) : base; if (!near) continue; enters(m, near); if (!m.moving) continue; const l = boxesFor(m, m.goal?.track ? near.filter((b) => !b.cart) : near);
    const x = m.x, z = m.z; pushOut(m, l, 0.2);
    { const d = hyp(m.x - x, m.z - z), most = 2 * dt; if (d > most) { m.x = x + ((m.x - x) / d) * most; m.z = z + ((m.z - z) / d) * most; }
      if (d > 0) { const bx = x - Math.sin(m.heading) * m.v * dt, bz = z - Math.cos(m.heading) * m.v * dt, all = hyp(m.x - bx, m.z - bz), top = SHOVED * dt; if (all > top) { m.x = bx + ((m.x - bx) / all) * top; m.z = bz + ((m.z - bz) / all) * top; } } } // round a corner, or out from between two things, in steps: never in one leap on top of his pace
    // a corner of his way that lies in an outline cannot be reached: he goes on to the next, or he would press against it for good
    if (m.path.length > 1 && (m.x !== x || m.z !== z) && hyp(m.path[0][0] - m.x, m.path[0][1] - m.z) < 0.35 && l.some((b) => m.path[0][0] > b.x0 - 0.2 && m.path[0][0] < b.x1 + 0.2 && m.path[0][1] > b.z0 - 0.2 && m.path[0][1] < b.z1 + 0.2)) m.path.shift();
    if (!m.inside && !m.free) goRound(m, l, x, z, dt);
    if (m.path.length && m.left > 0.4 && m.marksTime(dt)) m.goFree(boxesFor(m, m.goal?.track ? boxes.filter((b) => !b.cart) : boxes), men);
    if (!m.inside) continue;
    // not thrown out at once
    const d = hyp(m.x - x, m.z - z), most = 1.2 * dt;
    if (d === 0) m.own = m.inside = false; else if (m.own) { m.x = x; m.z = z; } else if (d > most) { m.x = x + ((m.x - x) / d) * most; m.z = z + ((m.z - z) / d) * most; }
  }
}
/** The things of one list by strips of the hall; kept as long as the list itself. */
const STRIPS = new WeakMap<Box[], Map<number, Box[]>>();
function stripsOf(boxes: Box[]): Map<number, Box[]> {
  let strip = STRIPS.get(boxes); if (strip) return strip; strip = new Map(); STRIPS.set(boxes, strip);
  for (const b of boxes) for (let k = Math.floor((b.z0 - 0.2) / STRIP), e = Math.floor((b.z1 + 0.2) / STRIP); k <= e; k++) { const l = strip.get(k); if (l) l.push(b); else strip.set(k, [b]); }
  return strip;
}
const STRIP = 2, /** His own pace and the push out of a thing together (m/s, estimate): a man who hurries. */ SHOVED = 3.1;
/** Time constant in which he begins and ends to step aside (s, estimate): without it his way bent by up to 90 degrees from one picture to the next, and his feet could not follow. */
const SWERVE = 0.15;
export function pushOut(m: { x: number; z: number }, boxes: Box[], r: number): void {
  for (const b of boxes) {
    if (m.x <= b.x0 - r || m.x >= b.x1 + r || m.z <= b.z0 - r || m.z >= b.z1 + r) continue;
    const d = [m.x - (b.x0 - r), b.x1 + r - m.x, m.z - (b.z0 - r), b.z1 + r - m.z];
    // not into the next thing, when the gap between the two is too small for him: he was thrown to and fro
    const ends = [[b.x0 - r, m.z], [b.x1 + r, m.z], [m.x, b.z0 - r], [m.x, b.z1 + r]], open = ends.map(([x, z]) => !boxes.some((q) => q !== b && x > q.x0 - r && x < q.x1 + r && z > q.z0 - r && z < q.z1 + r)), some = open.includes(true);
    const i = d.reduce((k, v, j) => ((open[j] || !some) && (k < 0 || v < d[k]) ? j : k), -1);
    if (i === 0) m.x = b.x0 - r;
    else if (i === 1) m.x = b.x1 + r;
    else if (i === 2) m.z = b.z0 - r;
    else m.z = b.z1 + r;
  }
}
