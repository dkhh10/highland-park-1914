// From the plant to sound: reads StageFrames and says which sound begins where and when, and which
// machines, trucks, motors and voices are heard steadily. It knows nothing of Web Audio, so it is
// tested in Node. Up to 4x speed every blow falls at its simulated moment; faster than that the
// blows are drawn at a limited rate from the same work and played soft, as a denser bed.

import type { StageFrame, Year } from "../contract";
import { hash01 } from "../../src/instances";
import { LINES, ROOM } from "./acoustics";
import { density, phrase, type Phrase } from "./phrases";
import { Feet } from "./feet";
import { SEEN, idle, strokes, type Hands } from "./strokes";
import type { RoomId } from "./rooms";
import { BESIDE_FAR, BESIDE_THE_CHAIN, LOOP_LEVEL, SHOTS, type ShotId } from "./sounds";

/** Above this clock speed single blows give way to the bed. */
export const REAL_SPEED = 4;
/** 1914: once the motor runs, the men attach an exhaust hose (S001 p.150 op 44). When, and how much quieter it gets, are estimates. */
const HOSE_AFTER = 11, HOSE_DB = 11;
/** Pace of feet and wheels in the bed, against real time. */
const BED_PACE = 1.5;
/** Chain pitch 4 in: the cars builder's estimate (docs/showpiece/facts_cars.md), so eye and ear agree. */
export const CHAIN_PITCH = 4 * 0.0254;

export interface Sound { /** Seconds after the start of the frame. */ delay: number; shot: ShotId; /** dB at 1 m. */ level: number; x: number; y: number; z: number; /** Belongs to the bed, never a voice of its own. */ soft: boolean; /** Whose hand or tool it is, 0..1: keeps one man's blows alike. */ who?: number; /** The man himself (his number in the plant). */ by?: string }
export type SteadyKind = "truck" | "engine" | "murmur" | "water";
export interface Steady { kind: SteadyKind; key: string; x: number; y: number; z: number; level: number; rate: number; outside: boolean; /** Motors: running idle, under load, or being started now. */ mode?: "idle" | "drive" | "start"; /** Started with the hand crank; otherwise spun by the friction drive in the floor. */ crank?: boolean; seed: number }
export interface ScoreOut {
  sounds: Sound[]; steady: Steady[];
  /** Chains that run now, 0..1 of the three. */
  chains: number;
  /** Seconds until the chain takes hold after a cut to 1914; undefined at all other times. */
  slack?: number;
  /** The guided story directs what is heard (audio/story.ts): how loud its bed is against the usual (dB). */
  mixed?: { bed: number; /** The talk in it against the rest of it (dB). */ talk?: number; /** The place it is told in (rooms.ts), dB. */ rooms?: Partial<Record<RoomId, number>> };
  /** Clock above REAL_SPEED: nothing keeps a place of its own. */
  bed: boolean;
  /** Pace of the plant, 1 at its own speed or faster; below that while the clock comes to rest or wakes (change of year). */
  pace: number;
  /** The clock is on its way between two speeds: only a change of year does that. */
  changing: boolean;
  /** Nobody and no car to be seen: the middle of a change of year. */
  empty: boolean;
  /** How far the clock is above that, 0 at REAL_SPEED to 1 at 1000x. */
  rush: number;
  /** How far the tenth-nearest man at work is (m), slowly following. */
  reach: number;
}
export interface Ear { x: number; y: number; z: number }

interface Man extends Hands { who: number; op: string | null; progress: number; cue: number; stride: number; left: boolean; carrying: string | null; car: number; fresh: boolean }
interface Motor { since: number; seed: number }

const PART: Record<string, [ShotId, number, number]> = {
  // part: sound, extra level, how many pieces
  front_axle: ["axle", -3, 1], rear_axle: ["axle", 0, 1], frame: ["frame", 0, 1], wheels: ["wheel", 0, 4], wheel: ["wheel", 0, 4],
  motor: ["heavy", 1, 1], dash: ["medium", -4, 1], "dash assembly": ["medium", -4, 1], radiator: ["sheet", -2, 1], tank: ["sheet", 0, 1],
  "gasoline tank": ["sheet", 0, 1], muffler: ["sheet", -3, 1], small_parts: ["bin", 0, 1], fluids: ["bin", -4, 1],
};
const partSound = (part: string | null): [ShotId, number, number] => PART[part ?? ""] ?? (/axle/.test(part ?? "") ? PART.rear_axle : /motor|engine/.test(part ?? "") ? PART.motor : /wheel/.test(part ?? "") ? PART.wheel : ["medium", 0, 1]);
/** The three lines share one drive but were not hung to the same link: a third apart, not exactly (estimate). */
const LINE_PHASE = [0, 0.31, 0.65];
/** Seconds from the seating of a link to the drop of its roller: one stroke with a rattle to the ear, not two strokes (estimate). */
const DROP = 0.04;
/** How a voice is told apart: each line has its own ring. */
const LINE_WHO = [0.1, 0.45, 0.8];

export class Score {
  private men = new Map<string, Man>();
  private trucks = new Map<string, { roll: number; next: number; turn: number; v: number }>();
  readonly motors = new Map<number, Motor>();
  private links = new Map<string, number>();
  private carSpeed = new Map<number, number>();
  private dropped: { x: number; z: number; t: number }[] = [];
  private seed: number;
  private last = -1;
  private wall = 0;
  private reach = 0;
  private ear: Ear | null = null;
  private ownStride = 0;
  private dockZ = Infinity;

  private readonly feet = new Feet();
  /** For frames that are not heard: feet are counted from the first frame on, as the picture does. A year has its own Score. */
  follow(f: StageFrame): void { this.feet.follow(f); }

  constructor(readonly year: Year, seed = 7) { this.seed = seed; }

  private rnd(): number {
    this.seed = (this.seed + 0x6d2b79f5) | 0;
    let t = Math.imul(this.seed ^ (this.seed >>> 15), 1 | this.seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  /** Forget what was heard last: after a jump in time or a change of year. */
  reset(): void {
    this.men.clear(); this.trucks.clear(); this.motors.clear(); this.links.clear(); this.carSpeed.clear();
    this.dropped = [];
    this.last = -1;
    this.ear = null;
  }

  frame(f: StageFrame, ear: Ear): ScoreOut {
    this.feet.follow(f);
    const out: ScoreOut = { sounds: [], steady: [], chains: 0, slack: f.slack, bed: f.speed > REAL_SPEED, pace: Math.min(1, f.speed), changing: !Number.isInteger(f.speed), empty: !f.men.length && !f.cars.length, rush: Math.max(0, Math.min(1, Math.log(f.speed / REAL_SPEED) / Math.log(1000 / REAL_SPEED))), reach: this.reach };
    const jump = this.last >= 0 && (f.t < this.last - 1 || f.t - this.last > 3000 * Math.max(1, f.speed));
    if (jump) this.reset();
    const first = this.last < 0, dt = Math.min(0.25, Math.max(0, f.dt)), dtSim = first ? 0 : (f.t - this.last) / 1000;
    this.last = f.t;
    this.wall += dt;
    const bed = f.speed > REAL_SPEED;
    const say = (shot: ShotId, x: number, y: number, z: number, gain = 0, delay = 0, soft = bed, who?: number, by?: string) => {
      const s = SHOTS[shot];
      if (this.year === "1914") {
        gain += BESIDE_THE_CHAIN[shot] ?? 0;
        if (shot !== "link" && shot !== "linkdrop") gain += BESIDE_FAR * Math.max(0, Math.min(1, (Math.hypot(x - ear.x, z - ear.z) - 6.5) / 3));
      }
      out.sounds.push({ delay, shot, level: s.level + gain + (this.rnd() - 0.5) * s.spread, x, y, z, soft, who, by });
    };
    if (!f.paused && dtSim > 0) {
      this.work(f, ear, first, dt, dtSim, bed, say);
      this.floor(f, dt, dtSim, bed, say, ear);
      this.lines(f, bed, dt, say, ear);
      this.deliveries(f, say);
    } else if (first) this.work(f, ear, true, 0, 0, bed, say);
    out.reach = this.near(f, ear, dt);
    this.ownSteps(ear, dt, f, out);
    this.steady(f, out, dtSim, bed, ear);
    out.chains = f.chains.length && !f.slack ? (out.pace * f.chains.filter((c) => c.running).length) / f.chains.length : 0;
    return out;
  }

  // ------------------------------------------------------------------ hands

  private work(f: StageFrame, ear: Ear, first: boolean, dt: number, dtSim: number, bed: boolean, say: Say): void {
    if (!f.men.length) this.men.clear(); // gone for a while (change of year): whoever comes back is met in the middle of his work
    let started: { id: string; m: Man; op: string; car: number }[] | null = null;
    for (const p of f.men) {
      let m = this.men.get(p.id);
      const met = !m;
      if (!m) this.men.set(p.id, (m = { who: this.rnd(), op: null, progress: 0, ...idle(), cue: 0, stride: this.rnd(), left: false, carrying: p.carrying, car: -1, fresh: true }));
      const works = p.op !== null && p.progress >= 0;
      if (works && (m.op !== p.op || p.progress < m.progress - 0.2)) {
        m.op = p.op; m.phrase = null;
        m.fresh = first || met || p.progress > 0.12; // met in the middle: what lies behind is not played again
        m.progress = m.fresh ? p.progress : 0;
        (started ??= []).push({ id: p.id, m, op: p.op!, car: this.carAt(f, p.x, p.z) });
      } else if (!works) { m.op = null; m.phrase = null; }
    }
    if (started) {
      // men who begin the same operation on the same car share it out
      const groups = new Map<string, typeof started>();
      for (const s of started) {
        const k = `${s.op}|${s.car}`, g = groups.get(k);
        if (g) g.push(s);
        else groups.set(k, [s]);
      }
      for (const g of groups.values()) {
        g.sort((a, b) => (a.id < b.id ? -1 : 1));
        const crew = this.year === "1913" && /op04/.test(g[0].op) ? Math.max(4, g.length) : g.length;
        g.forEach((s, i) => {
          s.m.car = s.car;
          s.m.phrase = phrase(s.op, i, crew, Math.floor(hash01(s.car + 500, 17, i) * 8));
          s.m.next = s.m.phrase.hits.findIndex((h) => h.at > s.m.progress);
          if (s.m.next < 0) s.m.next = s.m.phrase.hits.length;
          s.m.cue = s.m.phrase.cues.findIndex((c) => c.at > s.m.progress);
          if (s.m.cue < 0) s.m.cue = s.m.phrase.cues.length;
        });
      }
    }
    if (!dtSim) return;
    for (const p of f.men) {
      const m = this.men.get(p.id)!, q = m.phrase;
      if (!q || p.progress < 0) continue;
      const p0 = m.progress, p1 = p.progress;
      m.progress = Math.max(p0, p1);
      const cue = q.cues[m.cue];
      if (cue && p1 >= cue.at) {
        m.cue++;
        if (cue.cue === "start" && !this.motors.has(m.car)) this.motors.set(m.car, { since: this.wall, seed: hash01(m.car + 900, 3, 1) });
      }
      const x = p.target ? p.target[0] : p.x, y = p.target ? p.target[1] : 0.9, z = p.target ? p.target[2] : p.z;
      if (bed) {
        if (p.action === "work" && this.rnd() < density(q) * (f.speed > 100 ? 4 : f.speed > 20 ? 3 : 2) * dt && q.hits.length) say(q.hits[Math.floor(this.rnd() * q.hits.length)].shot, x, y, z, -4, this.rnd() * dt, true, m.who, p.id);
        strokes(p, this.year, f.t, f.speed, m, p0, p1, false); // moves on, so that a slower clock finds its place
        continue;
      }
      const seen = (p.x - ear.x) ** 2 + (p.z - ear.z) ** 2 <= SEEN * SEEN;
      for (const { hit, when } of strokes(p, this.year, f.t, f.speed, m, p0, p1, seen)) say(hit.shot, x, y, z, hit.gain, dt * when, bed, m.who, p.id);
    }
  }
  private carAt(f: StageFrame, x: number, z: number): number {
    let best = -1, d = 12;
    for (const c of f.cars) {
      const q = (c.x - x) ** 2 + (c.z - z) ** 2;
      if (q < d) [d, best] = [q, c.id];
    }
    return best;
  }

  private near(f: StageFrame, ear: Ear, dt: number): number {
    const d: number[] = [];
    for (const p of f.men) if (p.action === "work" && p.progress >= 0 && this.men.get(p.id)?.phrase?.hits.length) d.push(Math.hypot(p.x - ear.x, p.z - ear.z));
    d.sort((a, b) => a - b);
    const want = Math.max(5, Math.min(18, d[Math.min(9, d.length - 1)] ?? 10));
    return (this.reach = this.reach ? this.reach + (want - this.reach) * (1 - Math.exp(-dt / 1.5)) : want);
  }

  // ------------------------------------------------------------------ feet and wheels

  private floor(f: StageFrame, dt: number, dtSim: number, bed: boolean, say: Say, ear: Ear): void {
    const pace = (bed ? BED_PACE : f.speed) / f.speed;
    for (const p of f.men) {
      const m = this.men.get(p.id)!;
      // a part leaves the hands: on the trucks at the docks, and the frame laid on the rails in 1914
      if (m.carrying && !p.carrying && p.action !== "walk") {
        const frame = m.carrying === "frame" && this.year === "1914";
        if (frame ? !this.dropped.some((d) => f.t - d.t < 1500 && Math.hypot(d.x - p.x, d.z - p.z) < 4) : p.z > this.dockZ - 6) {
          const [shot, gain] = partSound(m.carrying);
          this.dropped.push({ x: p.x, z: p.z, t: f.t });
          say(shot, p.x, 0.6, p.z, gain - (frame ? 0 : 5), 0, bed, undefined, p.id);
        }
      }
      m.carrying = p.carrying;
      if (p.y > 0.2) continue;
      if (!bed) {
        const heels = this.feet.of(p.id);
        if (!heels.length) continue;
        const far = Math.abs(p.x - ear.x) + Math.abs(p.z - ear.z) > 16;
        for (const h of heels) {
          if (far && this.rnd() > 0.16) continue; // out there one step stands for six
          say("step", p.x, 0.05, p.z, (far ? 8 : 0) + (p.action === "push_truck" ? 2 : p.carrying ? 1.5 : 0) + h.gain, dt * h.when, bed, m.who, p.id);
        }
        continue;
      }
      if (p.speed < 0.25) continue;
      m.stride += (Math.min(p.speed, 2.6) * dtSim * pace) / (p.action === "push_truck" ? 0.7 : 0.715);
      if (m.stride < 1) continue;
      m.stride %= 1;
      const far = Math.abs(p.x - ear.x) + Math.abs(p.z - ear.z) > 16;
      if (far && this.rnd() > 0.16) continue; // out there one step stands for six
      m.left = !m.left;
      say("step", p.x, 0.05, p.z, (far ? 8 : 0) + (p.action === "push_truck" ? 2 : p.carrying ? 1.5 : 0) + (m.left ? 0.6 : 0), this.rnd() * dt, bed, m.who, p.id);
    }
    if (this.dropped.length > 20) this.dropped.splice(0, 10);
    const seen = new Set<string>();
    for (const t of f.trucks) {
      seen.add(t.id);
      let s = this.trucks.get(t.id);
      if (!s) this.trucks.set(t.id, (s = { roll: 0, next: 1, turn: hash01(t.id.length, t.id.charCodeAt(t.id.length - 1), t.id.charCodeAt(6)), v: 0 }));
      const v = t.rolled / Math.max(1e-3, dtSim);
      s.v += (v - s.v) * Math.min(1, dt * 8);
      if (t.rolled <= 0) continue;
      const d = t.rolled * pace;
      s.roll += d;
      if (s.roll > s.next) {
        // iron wheels over joints, nuts and rough places
        s.next = s.roll + 0.7 + 2.2 * this.rnd();
        const g = Math.min(2, 8 * (s.v - 1.2));
        say("knock", t.x, 0.15, t.z, g - (t.load ? 4 : 0) - 3 * this.rnd());
        if (this.rnd() < 0.6) say("knock", t.x, 0.15, t.z, g - 5, 0.12 + 0.1 * this.rnd());
      }
      if (s.turn < 0.3) {
        const a = Math.floor((s.roll - d) / 1.07), b = Math.floor(s.roll / 1.07); // one turn of a 13.4-in wheel
        if (b > a) say("squeak", t.x, 0.2, t.z, 0);
      }
    }
    for (const k of this.trucks.keys()) if (!seen.has(k)) this.trucks.delete(k);
  }
  /** The visitor's own boots: they tell him the floor and the room. */
  private ownSteps(ear: Ear, dt: number, f: StageFrame, out: ScoreOut): void {
    const e = this.ear;
    this.ear = { ...ear };
    if (!e || dt <= 0 || ear.y < 1.3 || ear.y > 2.1) return;
    const d = Math.hypot(ear.x - e.x, ear.z - e.z), v = d / dt;
    if (v < 0.4 || v > 5) return;
    this.ownStride += d / (v > 2.4 ? 1.05 : 0.76);
    if (this.ownStride < 1) return;
    this.ownStride %= 1;
    void f;
    out.sounds.push({ delay: 0, shot: "step", level: 66 + 2 * this.rnd() + (v > 2.4 ? 3 : 0), x: ear.x, y: 0.05, z: ear.z - 0.01, soft: false });
  }

  // ------------------------------------------------------------------ chains

  private lines(f: StageFrame, bed: boolean, dt: number, say: Say, ear: Ear): void {
    for (const c of f.chains) {
      const line = Number(/(\d)$/.exec(c.transport)?.[1] ?? 1) - 1;
      const n = Math.floor(c.odometer / CHAIN_PITCH + LINE_PHASE[line]), was = this.links.get(c.transport);
      this.links.set(c.transport, n);
      if (was === undefined || n <= was) continue;
      // the ride, just after the cut to 1914: the chain that has taken hold is heard running under the visitor, every second link, though time runs fast
      if (f.slack === 0 && line === 0) {
        if (Math.floor(n / 2) > Math.floor(was / 2)) { const z = Math.max(LINES.driveZ + 3, Math.min(LINES.idlerZ - 3, ear.z)), r = Math.max(1, Math.hypot(LINES.x[0] - ear.x, LINES.top[0] - 0.15 - ear.y, z - ear.z)); say("link", LINES.x[0], LINES.top[0] - 0.15, z, 10 * Math.log10(r) - 8, 0, false, LINE_WHO[0]); say("linkdrop", LINES.x[0], LINES.top[0] - 0.15, z, 10 * Math.log10(r) - 4, DROP, false, LINE_WHO[0]); }
        continue;
      }
      if (bed && this.rnd() > (2.5 * dt) / (n - was)) continue;
      const x = LINES.x[line], y = LINES.top[line] - 0.15, late = bed ? this.rnd() * dt : 0;
      // a link seats on the idler and on the driving sprocket, then its roller drops
      for (const [z, g] of [[LINES.idlerZ, 0], [LINES.driveZ, 3]] as const) {
        say("link", x, y, z, g, late, bed, LINE_WHO[line]);
        say("linkdrop", x, y, z, g, late + DROP, bed, LINE_WHO[line]);
      }
      // A chain does not run evenly over a sprocket: once per link it is slowed and let go again. That
      // jerk goes through the whole line at once, and rails, frames and axles on it answer together. So it
      // is heard beside the visitor wherever he stands, and fades like a line, not like a point.
      const z = Math.max(LINES.driveZ + 3, Math.min(LINES.idlerZ - 3, ear.z)), r = Math.max(1, Math.hypot(x - ear.x, y - ear.y, z - ear.z)), carry = 10 * Math.log10(r);
      say("link", x, y, z, carry - 6, late, bed, LINE_WHO[line]);
      say("linkdrop", x, y, z, carry - 2, late + DROP, bed, LINE_WHO[line]);
      // cars further up and down the line knock after it, each when the jerk has taken up its play
      for (const d of [-7.6, 7.6]) if (z + d < LINES.idlerZ && z + d > LINES.driveZ) say("linkdrop", x, y + 0.2, z + d, carry - 9, late + DROP + 0.03 + 0.05 * this.rnd(), bed, LINE_WHO[line]);
    }
    if (this.year !== "1914" || bed || !f.chains.some((c) => c.running)) return;
    // axles creak on the rails as the chain takes the cars along
    if (this.rnd() < 0.22 * dt * f.speed && f.cars.length) {
      const c = f.cars[Math.floor(this.rnd() * f.cars.length)];
      if (c.rolled > 0 && c.x < ROOM.eastX) say("squeak", c.x, c.y + 0.4, c.z, -3);
    }
  }

  // ------------------------------------------------------------------ parts set down

  private deliveries(f: StageFrame, say: Say): void {
    if (this.dockZ === Infinity) for (const p of f.piles) if (p.id.startsWith("dock.")) { this.dockZ = p.z; break; }
    for (const e of f.events) {
      if (e.type !== "kit.delivered" && e.type !== "part.arrive") continue;
      const [shot, gain, n] = partSound(e.part);
      for (let i = 0; i < n; i++) say(shot, e.x, 0.1, e.z, gain - i, i * (0.42 + 0.25 * this.rnd()));
      if (shot === "axle" || shot === "frame") say("medium", e.x, 0.1, e.z, -5, 0.13 + 0.1 * this.rnd());
    }
  }

  // ------------------------------------------------------------------ steady sounds

  private steady(f: StageFrame, out: ScoreOut, dtSim: number, bed: boolean, ear: Ear): void {
    /** What goes by the clock dies away with it: motors, talk, water. */
    const calm = 14 * Math.log10(Math.max(0.01, out.pace));
    for (const t of f.trucks) {
      const v = (this.trucks.get(t.id)?.v ?? 0) * out.pace;
      if (v > 0.08) out.steady.push({ kind: "truck", key: t.id, x: t.x, y: 0.2, z: t.z, level: LOOP_LEVEL.truck + 22 * Math.log10(Math.min(2.4, v) / 1.3) + (t.load ? 0 : 2), rate: 0.62 + 0.3 * Math.min(2.2, v), outside: false, seed: hash01(t.id.charCodeAt(6), t.id.length, 5) });
    }
    // talk where men stand together
    const cells = new Map<number, { n: number; x: number; z: number }>();
    for (const p of f.men) {
      if (p.action !== "wait" && p.action !== "rest") continue;
      if (Math.abs(p.z - ear.z) > 45) continue;
      const k = Math.round(p.x / 4) * 4096 + Math.round(p.z / 4), c = cells.get(k);
      if (c) { c.n++; c.x += p.x; c.z += p.z; } else cells.set(k, { n: 1, x: p.x, z: p.z });
    }
    for (const [k, c] of cells) if (c.n > 1) {
      out.steady.push({ kind: "murmur", key: `m${k}`, x: c.x / c.n, y: 1.6, z: c.z / c.n, level: LOOP_LEVEL.murmur + 8 * Math.log10(c.n / 3) - (this.year === "1914" ? 6 : 0) + calm, rate: 0.96 + 0.08 * hash01(k, 1, 1), outside: false, seed: hash01(k, 2, 7) });
    }
    if (!bed) for (const p of f.men) {
      const m = this.men.get(p.id), c = m?.phrase?.cues[0];
      if (c?.cue === "water" && p.progress > c.at && p.progress < c.end) out.steady.push({ kind: "water", key: p.id, x: p.x, y: 1, z: p.z, level: LOOP_LEVEL.water + calm, rate: 1, outside: false, seed: 0.5 });
    }
    // motors
    const here = new Set<number>();
    for (const c of f.cars) {
      const rolls = dtSim > 0 ? c.rolled / dtSim : 0, v = (this.carSpeed.get(c.id) ?? rolls) * 0.85 + rolls * 0.15;
      here.add(c.id);
      this.carSpeed.set(c.id, v);
      if (this.year === "1914") {
        if ((c.stage === "started" || c.stage === "driven_off") && !this.motors.has(c.id)) this.motors.set(c.id, { since: this.wall - 60, seed: hash01(c.id + 900, 3, 1) });
      } else if (this.motors.has(c.id) && !c.work) this.motors.delete(c.id); // tried where it stands, then pushed out (estimate)
      const e = this.motors.get(c.id);
      if (!e) continue;
      const age = this.wall - e.since, own = v > 0.15, outside = c.x > ROOM.eastX + 0.5;
      const mode = age < 0.3 && !bed ? "start" : own ? "drive" : "idle";
      const hose = this.year === "1914" && !own && !outside ? HOSE_DB * Math.min(1, Math.max(0, (age - HOSE_AFTER) / 3)) : 0;
      out.steady.push({ kind: "engine", crank: this.year === "1913", key: String(c.id), x: c.x, y: c.y + 0.6, z: c.z, level: (own ? LOOP_LEVEL.drive : LOOP_LEVEL.idle) + 3 * (e.seed - 0.5) - hose + calm, rate: (own ? 0.8 + 0.2 * Math.min(2, v) + 0.05 * e.seed : 0.9 + 0.2 * e.seed) * (0.55 + 0.45 * out.pace), outside, mode, seed: e.seed });
    }
    for (const id of this.motors.keys()) if (!here.has(id)) this.motors.delete(id);
    for (const id of this.carSpeed.keys()) if (!here.has(id)) this.carSpeed.delete(id);
  }
}
type Say = (shot: ShotId, x: number, y: number, z: number, gain?: number, delay?: number, soft?: boolean, who?: number, by?: string) => void;
