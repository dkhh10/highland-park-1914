// The free walk with one car: the visitor makes a car his own, finds it again from anywhere in the hall, reads what stands in front of it now, goes along with
// the part that comes next, and lets the clock run to the next thing that happens to it. What is said about the car comes from need.ts; here is only who sees
// what, and where the camera goes. No numbers are shown: no counts, times or distances (D253, brief section 5).

import * as THREE from "three/webgpu";
import type { CarPose, StageFrame, WalkBlocker, Year } from "../contract";
import type { Visitor } from "./controls";
import { Along, Beside, Journey, LEAST, placeFor, towards, type P2, type P3 } from "./journey";
import { label, reached, spoken, stepOf, SUM, tell, unseen, type Goal, type Need, type PartId, type StepKey, type Told } from "./need";
import { HALL, KIT_BOX, local, START } from "./plan";
import type { Pose } from "./ride";
import { plain, POSTS, sight, type Sight } from "./sight";
import { Worksite } from "./worksite";

export interface FollowHand {
  visitor: Visitor; camera: THREE.PerspectiveCamera;
  about(unit: number): Need | null; blockers(): readonly WalkBlocker[];
  /** Another place of the camera under a dissolve: keeps the picture shown last, and its share of the new one. */
  hold(): void; reveal(a: number): void;
  /** So many seconds of the plant left out, unseen. */
  skip(seconds: number): void;
  /** On, unseen, until somebody comes to his finished car to take it out; absent where it cannot be done. */
  toEnd?(unit: number): void;
  sign(text: string): void;
  /** To the other year. */
  other?(): void;
}
/** At the end he goes out by the door after his car, aside from the way of the next ones, and looks after it (m, world; F150). Estimate. */
const FAREWELL: readonly P2[] = [[HALL.door.x + 1, HALL.door.z - 0.9], [HALL.door.x + 2.9, HALL.door.z - 3.9]];
/** 1913: the words stay on a part for so long after it is on (s of the plant): its man still has his hands on it (F151). Estimate. */
const LETS = 1.8;
/** Times as fast as life while he lets it run (as on the ride); when it slows down again: so many seconds of the plant before the men's hands are on the part, and how gently (s). Estimates. */
const FAST = 20, /** and while he goes along with a truck, or men have their hands on his car */ BRISK = 4, /** or while a part is put on, which he is to see */ HANDS = 2, /** for so long (s of his own time); a long job then runs on faster */ LOOK = 5, SOON = 2.5, SOFT = 0.34, UP = 0.5;
/** Waiting longer than this (s of the plant) is left out, up to so long before; and the longest run when the plant has not decided when. */
const LONG = 150, BEFORE = 45, PATIENCE = 420;
/** How far he may be from a car to make it his own (m), how near his car counts as at hand, and from where the way to a goal is cut short. */
const REACH = 13, HAND = 5.8, CUT = 42, SHORT = 17, DISSOLVE = 0.45;
/** His car hidden so long (s) and he steps aside, in no less than so long; then not again for a while; and only when he has not steered himself for so long. How far behind his car he goes when it leaves (m). Estimates. */
const HIDDEN = 0.9, ASIDE = 1.7, REST = 3, HANDSOFF = 3, TRAIL = 3.6;
/** The next work counts as near when hands are laid on in so many seconds of the plant; and he is moved for a better sight of it only when it is worth so much more (worksite.ts). Estimates. */
const NEXT = 12, GAIN = 0.7;
/** 1914: between two small works of a few seconds the words of the first stay for so long (s), or they flicker. Estimate. */
const HOLD = 2.6;
const S = 0.5; // how long a mark takes to come and go (s)

/** 1914: all its parts are on, and the chain carries it past the last men to its driver. */
const carried = (n: Need): boolean => n.year === "1914" && (n.part === "water" || n.out === "line");
const rack = (n: Need): P3 | undefined => (n.place === "table" ? n.at : undefined);
const posts = (n: Need): readonly P2[] => (n.year === "1914" ? POSTS : []);
/** The car he looks at: the one whose frame lies nearest to the ray. Null when none is near it. */
export function looked(cars: readonly CarPose[], eye: P3, dir: P3, reach = REACH): CarPose | null {
  let best: CarPose | null = null, least = Infinity;
  for (const c of cars) for (const a of [-1.3, -0.5, 0.4, 1.3]) {
    const [x, z] = local(c.x, c.z, c.heading, a, 0), px = x - eye[0], py = c.y + 0.55 - eye[1], pz = z - eye[2], d = px * dir[0] + py * dir[1] + pz * dir[2]; if (d < 0.6 || d > reach) continue;
    const off = Math.hypot(px - d * dir[0], (py - d * dir[1]) * 1.2, pz - d * dir[2]); if (off > 0.75 + d * 0.035) continue;
    const cost = off / 0.75 + d * 0.12; if (cost < least) { least = cost; best = c; }
  }
  return best;
}

/** Whoever has none yet need not aim: the nearest car well in front of him. */
export function nearest(cars: readonly CarPose[], eye: P3, dir: P3, reach = 9): CarPose | null {
  const l = Math.hypot(dir[0], dir[2]) || 1, at = cars.map((c) => ({ c, d: Math.hypot(c.x - eye[0], c.z - eye[2]) })).filter((q) => q.d < reach && ((q.c.x - eye[0]) * dir[0] + (q.c.z - eye[2]) * dir[2]) / l > 0.7 * q.d);
  return at.sort((a, b) => a.d - b.d)[0]?.c ?? null;
}

export class Follow {
  readonly own: Record<Year, number | null> = { "1913": null, "1914": null };
  /** What stands in front of his car, as of the last frame. */
  need: Need | null = null; seen: CarPose | null = null;
  /** Times as fast as life; 1: as the visitor has set it. */
  rate = 1;
  /** Seconds the men's hands are behind the plant's clock since he first let it run (men/timing.ts). */
  behind = 0;
  private year: Year = "1913"; private frame: StageFrame | null = null;
  private journey: Journey | null = null; private along: Along | null = null; private beside: Beside | null = null; /** He has seen his car of this year finished and outside. */ readonly ended: Record<Year, boolean> = { "1913": false, "1914": false }; private withPart: PartId | null = null; private stood: [number, number] = [0, 0]; private shade = 1;
  private run: { was: Need; goal: Goal; t: number; ran: number; end: number } | null = null; private signed = 0; private saw = 0; private skipped = false;
  private missingFor = 0;
  /** 1914: the part and its men were there before his car came. */
  private awaited: PartId | null = null;
  /** How he sees his car now, since when badly (s), since when he stands here, and what looking for a better place gave last. */
  private view: Sight | null = null; private bad = 0; private stands = 0;
  /** He does not see it well, and that not for a moment only: the car key then takes him to a better place. */
  private poor = 0;
  /** `gentle`: whoever asked his computer for less motion is set down there under a dissolve. */
  constructor(private readonly h: FollowHand, private readonly gentle = false) {}

  get leading(): boolean { return this.journey !== null || this.along !== null || this.beside !== null; }
  get running(): boolean { return this.run !== null; }
  get mode(): string { return this.journey ? "going" : this.along || this.beside ? "along" : this.withPart ? "with the part" : "free"; }
  adopt(unit: number, year: Year = this.year): void { this.stop(); this.own[year] = unit; this.ended[year] = false; this.had = null; this.awaited = null; this.op = 0; this.missingFor = 0; this.put = null; if (year === this.year) this.need = this.h.about(unit); }
  /** Nothing takes him along any more; what is his stays his. */
  free(): void { if (this.leading) this.h.visitor.led(null); this.journey = this.along = this.beside = null; this.withPart = null; if (this.shade < 1) { this.shade = 1; this.h.reveal(1); } }
  stop(): void { this.free(); this.halt(); }
  private halt(): void { if (this.run) { this.run = null; this.h.sign(""); this.signed = 0; } this.rate = 1; }

  /** The step the change of year keeps: the very part that the page names now (F128). */
  get step(): StepKey | null { const n = this.need; return !n ? (this.ended[this.year] ? "out" : null) : stepOf(spoken(n)); }
  private pose(): Pose { const v = this.h.visitor; return [v.x, v.y, v.z, v.yaw, v.pitch]; }
  /** Where to look at his car: between it and the part that lies ready beside it. */
  aim(n: Need): P3 { const w = this.work(n); if (w) return w.aim; const dx = n.at[0] - n.x, dz = n.at[2] - n.z, d = Math.hypot(dx, dz), k = d > 5.5 || d < 0.1 ? 0 : 0.4; return [n.x + dx * k, 0.62 + n.y * 0.5, n.z + dz * k]; }
  /** The way there on foot over the heads of the men; a long one is cut in the middle. */
  private travel(to: P3, aim: P3, low = false, wait = 0, least = 0): number {
    let from = this.pose(); const d = Math.hypot(to[0] - from[0], to[2] - from[2]);
    this.h.visitor.fly = false;
    if (this.gentle) { this.h.hold(); if (!wait) this.shade = 0; const [yaw, pitch] = towards(to[0], to[1], to[2], aim); from = [...to, yaw, pitch]; }
    else if (d > CUT) {
      const ux = (from[0] - to[0]) / d, uz = (from[2] - to[2]) / d, x = Math.max(1, Math.abs(ux)) * ux; this.h.hold(); if (!wait) this.shade = 0; // in the change of year its own dissolve does it
      const y = low ? START.eye : 2.6, px = to[0] + x * 2.4, pz = to[2] + Math.sign(uz || 1) * SHORT; from = [px, y, pz, Math.atan2(-(aim[0] - px), -(aim[2] - pz)), -0.1];
    }
    const men = !low && d < 5 && !!this.frame?.men.some((m) => { const t = Math.max(0, Math.min(1, ((m.x - from[0]) * (to[0] - from[0]) + (m.z - from[2]) * (to[2] - from[2])) / Math.max(0.01, d * d))); return Math.hypot(from[0] + (to[0] - from[0]) * t - m.x, from[2] + (to[2] - from[2]) * t - m.z) < 0.5; });
    this.journey = new Journey(from, to, aim, low, wait, undefined, least || undefined, men); this.h.visitor.led(this.journey.advance(0)); return this.journey.secs + wait;
  }
  toCar(): void { this.free(); this.aside(0, true); }
  /** Where he was put to see his car; null, or not where he stands: he has walked himself. */
  private put: P3 | null = null;
  private get kept(): boolean { const p = this.put, v = this.h.visitor; return !!p && !this.leading && !v.fly && Math.hypot(p[0] - v.x, p[2] - v.z) < 0.35; }
  private spot(n: Need, aim: P3): P3 { const w = this.work(n), p = w?.place(this.h.blockers(), [this.h.visitor.x, this.h.visitor.z], true); if (p) return p.at; return placeFor(aim, this.frame!, this.h.blockers(), { dist: this.year === "1914" ? 3.0 : 3.7, unit: n.unit, along: n.heading, rack: rack(n), posts: posts(n), from: [this.h.visitor.x, this.h.visitor.z], see: n }); }
  /** The work that comes next or goes on, when it is done at his car and is near: what there is to see. Reckoned once a frame at most. */
  private work(n: Need): Worksite | null { const v = this.site; if (v && v.n === n && v.f === this.frame) return v.w; const w = this.frame && (n.year === "1914" ? n.going || (n.op > 0 && n.part === "water") || (n.soon !== null && n.soon < NEXT) : n.going || n.finish || (n.place === "floor" && (n.crew === "here" || n.crew === "works" || n.crew === "coming"))) ? Worksite.at(n, this.frame, n.going ? -this.gone : n.year === "1914" ? this.drift * (n.soon ?? 0) : 0) : null; this.site = { n, f: this.frame!, w }; return w; }
  private site: { n: Need; f: StageFrame; w: Worksite | null } | null = null;
  /** 1914: how fast the chain carries his car (m per s of the plant), and how far it has gone since hands were first on the part. */
  private drift = 0; private gone = 0; private was: { x: number; z: number; going: boolean; part: PartId } | null = null;
  private track(n: Need, f: StageFrame, dt: number): void { const w = this.was; if (w) { const d = Math.hypot(n.x - w.x, n.z - w.z), q = d / Math.max(1e-3, dt * Math.max(1, f.speed)); if (d < 1.5 && dt > 0 && n.part !== "out") this.drift += (Math.min(q, 0.2) - this.drift) * Math.min(1, dt * 2); this.gone = n.going ? (w.going && w.part === n.part ? this.gone + (d < 1.5 ? d : 0) : 0) : 0; } this.was = { x: n.x, z: n.z, going: n.going, part: n.part }; }
  private at(n: Need, yaw?: number, eye: P3 = [this.h.visitor.x, this.h.visitor.y, this.h.visitor.z]): Sight { return sight(eye, n, n.unit, this.frame!, yaw); }
  /** To the place from which his car is plain to see; `least`: a step aside, in no less than so many seconds, and only when it helps. */
  private aside(least: number, must = false): void {
    const n = this.need, v = this.h.visitor; this.bad = this.poor = this.stands = 0; if (!n || !this.frame || n.out === "parked" /* it goes its way without him, only his eyes follow */) return;
    const aim = this.aim(n), to = this.spot(n, aim), now = this.at(n, v.yaw), then = this.at(n, undefined, to), bad = (q: Sight): number => q.hidden + (q.face ? 0.6 : 0) + Math.max(0, q.off - 0.5) + Math.max(0, q.far - 6) * 0.2, w = this.work(n);
    if (!must && bad(then) > bad(now) - 0.2 && !(w && this.gain(w, to) > GAIN && !then.face)) { this.stands = -REST; return; }
    this.put = to; this.travel(to, aim, false, 0, least);
  }
  /** A moment before the hands are on the part: his car should be plain to see, whatever he saw while time ran. */
  private better(): void { const n = this.need; if (!n || !this.frame || this.along || this.beside || this.journey) return; if (n.year === "1914") this.withPart = null; if (this.withPart) return; if (this.kept && plain(this.at(n, this.h.visitor.yaw))) { const w = this.work(n), to = w && this.spot(n, w.aim); if (!to || this.gain(w!, to) < GAIN) return; } this.aside(LEAST); }
  /** How much better the hands, their men and his car are seen from there than from here. */
  private gain(w: Worksite, to: P3): number { const v = this.h.visitor; return w.here([to[0], to[2]]) - w.here([v.x, v.z]); }
  /** While he stands where he was put and lets things happen: his eyes stay on the car, he steps aside when somebody comes between, and goes behind it when it leaves. Never when he steers himself. */
  private attend(n: Need, dt: number): void {
    const v = this.h.visitor; this.view = this.at(n, v.yaw); this.stands += dt; if (this.rate <= BRISK + 0.5) this.poor = Math.max(0, Math.min(1.6, this.poor + (plain(this.view) ? -dt : dt))); if (this.beside || !this.kept || this.withPart || (this.rate > 2 * BRISK && n.part !== "out" && !carried(n) /* that one leaves his place while time runs */)) { this.bad = 0; return; }
    const his = v.idle < this.stands + 1; if (v.idle < HANDSOFF || his && this.view.off > 0.9) { this.bad = 0; return; } // he looks about: let him
    if (n.part === "out" && n.x > HALL.door.x + 1) { this.bad = 0; if (!his) this.look(n, dt); return; } // out of the door: his eyes go with it, he does not
    if (carried(n) && (this.rate > 1.5 || !plain(this.view))) { this.beside = new Beside(this.pose(), n); this.put = null; return; }
    if (n.part === "out" && n.out === "rolls") { this.along = new Along(this.pose(), TRAIL); this.put = null; return; }
    if (!his) this.look(n, dt);
    this.bad = plain(this.view) ? Math.max(0, this.bad - 2 * dt) : this.bad + dt; if (this.bad > HIDDEN && this.stands > REST) this.aside(ASIDE);
  }
  private look(n: Need, dt: number): void { const v = this.h.visitor, a = this.aim(n), [yaw, pitch] = towards(v.x, v.y, v.z, a), d = Math.atan2(Math.sin(yaw - v.yaw), Math.cos(yaw - v.yaw)), k = 1 - Math.exp(-dt * 1.3); if (Math.abs(d) > 0.05) v.yaw += d * k; if (Math.abs(pitch - v.pitch) > 0.05) v.pitch += (pitch - v.pitch) * k; }
  /** To the part that comes next, and with it when it goes. 1914: ahead to the men who will put it on, for there the car comes to the part. */
  toPart(): void {
    const n = this.need, f = this.frame; if (!n || !f || n.part === "out" || n.finish) return; this.free(); this.put = null; this.withPart = spoken(n);
    if (n.place === "truck" && Math.hypot(n.at[0] - this.h.visitor.x, n.at[2] - this.h.visitor.z) < 9) { this.along = new Along(this.pose()); return; }
    this.stood = [n.at[0], n.at[2]];
    const aim: P3 = n.year === "1914" ? this.place(n) : [n.at[0], 0.7, n.at[2]];
    const w = n.year === "1914" ? this.work(n) ?? Worksite.at(n, f, this.drift * (n.soon ?? 0)) : null, to = w && (n.soon !== null || n.going) ? w.place(this.h.blockers(), [this.h.visitor.x, this.h.visitor.z], n.going) : null; if (to) { this.travel(to.at, w!.aim); return; }
    this.travel(placeFor(aim, f, this.h.blockers(), { dist: n.year === "1914" ? 3.9 : 3.3, rack: rack(n), posts: posts(n), from: [this.h.visitor.x, this.h.visitor.z] }), aim);
  }
  /** 1914: the spot of the line where the next men stand. */
  private place(n: Need): P3 { const m = this.frame!.men.filter((q) => n.fit.includes(q.id)), z = m.length ? m.reduce((a, q) => a + q.z, 0) / m.length : n.at[2]; return [n.x + (n.at[0] - n.x) * 0.25, 0.8, z]; }
  private get soon(): boolean { const n = this.need; return !!n && !n.missing && n.soon !== null && n.soon < SOON + 1; }
  /** 1914: an operation whose man only shifts his hands is not over; what he does is said for so long after (s). */
  private op = 0; private rests = 0; /** 1913: so long the car has stood still on its way out (s); a shorter halt is not told. */ private halted = 0;
  /** 1913: the part that went on last, and how long ago (s of the plant). */
  private had: { n: Need; t: number } | null = null; private last: Need | null = null;
  private lets(n: Need, dt: number): void { const w = this.last; if (n.year === "1913" && w && w.unit === n.unit && w.going && !w.finish && w.part !== "out" && w.part !== n.part) this.had = { n: w, t: 0 }; else if (this.had && ((this.had.t += dt * Math.max(1, this.rate)) > LETS || n.going || this.had.n.unit !== n.unit)) this.had = null; this.last = n; }
  private get told(): Told | null { if (this.had && this.had.n.unit === this.need?.unit) return tell(this.had.n, false, false); const n = this.need; return n && tell(n.year === "1914" && !n.op && !n.going && n.soon !== 0 && this.rests < HOLD ? { ...n, op: this.op } : n.halts && this.halted < HOLD / 3 ? { ...n, halts: undefined } : n, this.withPart !== null, this.soon); }
  /** Lets the clock run until the next thing happens to his car; while hands are on it, until they are done. */
  hurry(): void {
    if (this.run) { this.halt(); return; }
    if (this.ended[this.year]) { if (this.onward) this.h.other?.(); return; }
    const n = this.need, t = this.told; if (!n || !t?.goal) return;
    if (n.year === "1914" && t.goal === "hands" && !this.withPart) this.toPart();
    else if (!this.withPart && !this.leading && !this.kept) { const v = this.h.visitor; if (!v.fly && plain(this.at(n, v.yaw))) { this.put = [v.x, v.y, v.z]; this.stands = 0; } else this.toCar(); }
    this.run = { was: n, goal: t.goal, t: 0, ran: 0, end: -1 }; this.skipped = false;
  }
  /** After the turn: the car of this year at which the same step comes, and he stands before it at once, while the picture dissolves. No way through the hall: it led through beams and columns, and the men had to wait for it (F139). */
  arrive(year: Year, unit: number, f: StageFrame, need: Need): void {
    this.stop(); this.year = year; this.frame = f; this.own[year] = unit; this.ended[year] = need.out === "parked"; this.had = this.last = null; this.op = 0; this.need = need; this.awaited = year === "1914" && !need.busy ? spoken(need) : null; this.missingFor = 0; this.stands = 0;
    this.was = this.site = null; this.set(need);
  }
  /** He made room for a man: where he was put is now there. */
  shift(dx: number, dz: number): void { const p = this.put; if (p) this.put = [p[0] + dx, p[1], p[2] + dz]; }
  /** Set down where his car is plain to see; the picture is held. */
  private set(n: Need): void { this.beside = null; const v = this.h.visitor, aim = this.aim(n), to = this.spot(n, aim), [yaw, pitch] = towards(...to, aim); v.fly = false; v.led([...to, yaw, pitch]); this.put = [to[0], to[1], to[2]]; this.landed = 2; this.stands = this.bad = this.poor = 0; }
  /** The lead has to be shown once before it is let go; `land`: the plant was moved on unseen, his car stands elsewhere. */
  private landed = 0; private land = false;

  /** Before the frame is made. `still`: something else has the camera or the clock (ride, guided walk, change of year). */
  advance(dt: number, still: boolean, paused: boolean): void {
    if (still && this.run) this.halt();
    if (this.shade < 1) { this.shade = Math.min(1, this.shade + dt / DISSOLVE); this.h.reveal(this.shade); }
    if (this.landed > 0 && --this.landed === 0 && !this.leading) this.h.visitor.led(null);
    if (this.journey) { this.h.visitor.led(this.journey.advance(dt)); if (this.journey.done) { this.journey = null; this.h.visitor.led(null); } }
    const r = this.run; if (r) {
      const n = this.need, through = r.goal === "on" || r.goal === "outside", soon = r.goal === "on" || r.goal === "outside" || r.goal === "here" || r.goal === "fetched" || (r.goal === "away" && n?.part !== "out") ? null : n?.soon ?? null; r.t += dt; r.ran += dt * this.rate; this.saw = n?.going ? this.saw + dt : 0;
      if (!this.skipped && !this.journey && this.shade >= 1 && this.h.toEnd && r.goal === "away" && n?.year === "1914" && n.part === "out" && n.out === "line" && (n.soon ?? 0) > BEFORE) { this.skipped = this.land = true; this.h.hold(); this.shade = 0; this.h.sign("later"); this.signed = 1.6; this.h.toEnd(n.unit); return; }
      if (!this.skipped && !this.journey && this.shade >= 1 && soon !== null && soon > LONG && n!.part !== "out" /* a car that is off the chain is not in the simulation any more: after a jump it would be gone */) { this.skipped = true; this.land = !this.withPart; this.h.hold(); this.shade = 0; this.h.sign("later"); this.signed = 1.6; this.h.skip(soon - BEFORE); return; }
      if (r.end < 0 && (reached(r.goal, r.was, n) || (r.goal === "hands" && soon !== null && soon < SOON && !n?.busy) || r.ran > (n?.part === "out" ? 2 : 1) * PATIENCE)) { r.end = 0; this.better(); }
      if (r.end >= 0) r.end += dt;
      const goal = r.end >= 0 ? Math.max(1, FAST * (1 - r.end / UP)) : this.journey || this.shade < 1 ? 1 : soon !== null ? Math.max(1.5, Math.min(FAST, (soon - SOON + 1) / SOFT)) : through && n && n.going && !n.finish && n.part !== "out" && this.saw < LOOK ? HANDS : this.along || (r.goal === "away" && n?.going) || (through && n && (n.part === "out" || (n.going && !n.finish) || this.soon || n.soon === 0)) ? BRISK : FAST;
      this.rate = paused ? 1 : r.end >= 0 ? Math.min(this.rate, goal) : Math.min(goal, this.rate + (FAST * dt) / UP);
      if (this.signed > 0) this.signed -= dt; else this.h.sign(this.rate > 1.6 ? `${Math.max(2, Math.round(this.rate))}x` : "");
      if (r.end >= UP || (r.end >= 0 && this.rate <= 1.01)) this.halt();
    }
    if (!paused) this.behind += dt * (this.rate - 1);
  }
  /** With the frame that is about to be shown. */
  update(f: StageFrame, dt: number, still: boolean): void {
    if (f.year !== this.year) { this.stop(); this.need = this.awaited = null; this.missingFor = 0; }
    this.year = f.year; this.frame = f;
    const u = this.own[f.year]; const q = u === null ? null : this.h.about(u); this.missingFor = u !== null && !q ? this.missingFor + dt : 0; if (q || u === null || this.missingFor > 1) this.need = q; // for a moment nobody has it: it changes from the chain's hands to the driver's
    { const n = this.need; if (n && n.year === "1914" && !n.going && !(n.soon === 0) && n.part !== "out") this.awaited = n.busy ? null : n.part; }
    const v = this.h.visitor, c = this.h.camera, d = c.getWorldDirection(new THREE.Vector3()); this.seen = still ? null : looked(f.cars, [v.x, v.y, v.z], [d.x, d.y, d.z]) ?? (u === null || this.lost ? nearest(f.cars, [v.x, v.y, v.z], [d.x, d.y, d.z]) : null);
    const n = this.need; if (n) { this.track(n, f, dt); this.halted = n.halts ? this.halted + dt : 0; this.lets(n, dt); } if (!n || still) return;
    if (this.land) { this.land = false; this.set(n); }
    if (n.out === "parked") this.ended[n.year] = true;
    if (this.beside) { if (carried(n) || n.out === "waits" || n.out === "comes" || n.out === "hands") { v.led(dt > 0 ? this.beside.advance(dt, n) : this.pose()); if (n.op) { this.op = n.op; this.rests = 0; } else this.rests += dt; return; } this.beside = null; if (n.out === "rolls") this.along = new Along(this.pose(), TRAIL); else v.led(null); }
    if (n.part === "out" && this.along && !this.withPart) { if (n.x > HALL.door.x + 1) this.along.part(FAREWELL); const p = (n.out === "rolls" || n.out === "parked") && !this.along.stays ? (dt > 0 ? this.along.advance(Math.min(dt * Math.max(1, this.rate), 0.5), [n.x, 0.8, n.z], this.h.blockers()) : this.pose()) : null; if (p) v.led(p); else { this.along = null; v.led(null); this.put = [v.x, v.y, v.z]; this.stands = 0; } return; }
    if (this.withPart && spoken(n) !== this.withPart) { this.withPart = null; if (this.along) { this.along = null; v.led(null); } if (v.idle > HANDSOFF || this.run) this.toCar(); } // what he waited for has come: back to his car
    if (this.withPart && !this.journey && n.year === "1913") {
      if (n.place === "truck" && !this.along) this.along = new Along(this.pose());
      else if (!this.along && n.place !== "stock" && Math.hypot(n.at[0] - this.stood[0], n.at[2] - this.stood[1]) > 1.8) this.toPart(); // the truck stands beside the stock
      if (this.along) {
        const p = dt > 0 ? this.along.advance(Math.min(dt * Math.max(1, this.rate), 0.5), n.at, this.h.blockers()) : this.pose();
        if (!p || n.place !== "truck") { this.along = null; v.led(null); if (n.place !== "truck") { this.withPart = null; this.toCar(); } } else v.led(p);
      }
    }
    this.rests = n.op ? 0 : this.rests + dt; if (n.op) this.op = n.op;
    this.attend(n, dt);
  }
  /** His car has left the hall, or left the year's sight. */
  get lost(): boolean { return this.own[this.year] !== null && !this.need && this.missingFor > 1; }
  get far(): boolean { const n = this.need, v = this.h.visitor; return !!n && (v.fly || v.y > 2.4 || Math.hypot(n.x - v.x, n.z - v.z) > HAND); }
  /** What the car key does now. It never changes his car for another one: to his own while he has one in the hall, and only without one, or when his is finished and out, to a new one (F126). Another car is chosen by a click on it. */
  get offer(): { do: "adopt"; unit: number } | { do: "go" } | { do: "new" } | null {
    const own = this.need, s = this.seen, v = this.h.visitor;
    if (own && own.out !== "parked") return this.journey || this.beside || (this.along && own.part === "out") || (!this.far && (this.along || this.poor < 1)) ? null : { do: "go" };
    if (own || this.lost) return { do: "new" };
    if (this.own[this.year] !== null) return null;
    return s && s.stage !== "driven_off" && Math.hypot(s.x - v.x, s.z - v.z) < REACH ? { do: "adopt", unit: s.id } : { do: "new" }; // none in sight: the key finds one
  }
  car(): void { const o = this.offer; if (!o) return; if (o.do === "go") this.toCar(); else if (o.do === "adopt") { this.adopt(o.unit); const n = this.need; if (n && !plain(this.at(n, this.h.visitor.yaw))) this.toCar(); /* he should see at once which one it is */ } else this.anew(); }
  /** A car at its beginning, the one that gets its next part soonest and lies nearest. */
  private anew(): void {
    const f = this.frame, v = this.h.visitor; if (!f) return; let best = -1, least = Infinity;
    for (const c of f.cars) { const n = c.id === this.own[this.year] ? null : this.h.about(c.id), i = n ? ["axles", "wheels", "tank", "motor"].indexOf(stepOf(n.part)) : -1; if (!n || i < 0) continue; const cost = i * 200 + Math.min(300, n.soon ?? 300) * 0.4 + Math.hypot(n.x - v.x, n.z - v.z) + (unseen(n) ? 60 : 0); if (cost < least) { least = cost; best = c.id; } }
    if (best >= 0) { this.adopt(best); this.toCar(); }
  }
  /** A click or a tap at a place of the picture (-1..1); true when a car is there. */
  pick(x: number, y: number): boolean {
    if (!this.frame) return false; const c = this.h.camera, d = new THREE.Vector3(x, y, 0.5).unproject(c).sub(c.position).normalize(), s = looked(this.frame.cars, [c.position.x, c.position.y, c.position.z], [d.x, d.y, d.z]);
    if (!s || s.stage === "driven_off" || s.id === this.own[this.year]) return !!s; this.adopt(s.id); return true;
  }
  /** The end of a year: what he has seen, and where he can go on. */
  private get both(): boolean { const o = this.year === "1913" ? "1914" : "1913"; return this.own[o] !== null; }
  private get sum(): string { return SUM[this.both ? "both" : this.year]; }
  private get onward(): string { const o = this.year === "1913" ? "1914" : "1913"; return !this.h.other || this.ended[o] ? "" : this.own[o] !== null ? `Back to your car of ${o}` : `See a car of ${o}`; }
  /** What the keys do now, in words; "" hides one. */
  words(): { now: string; next: string; car: string; part: string; run: string; label: string; own: string } {
    const o = this.offer, n = this.need, car = !o ? "" : o.do === "go" ? "To my car" : o.do === "new" ? (this.own[this.year] === null ? "Take me to a car" : "Follow a new car") : "Stay with this car";
    if (this.ended[this.year]) return { now: `Your car of ${this.year} is finished.`, next: this.sum, car, part: "", run: this.onward, label: "", own: n ? "your car" : "" };
    if (!n) return { now: this.lost ? "Your car has left the hall." : this.own[this.year] === null && o ? "Pick one car and see what it waits for." : "", next: "", car, part: "", run: "", label: "", own: "" };
    const t = this.told!, v = this.h.visitor, p = spoken(n), near = n.year === "1914" ? Math.hypot(this.place(n)[0] - v.x, this.place(n)[2] - v.z) < HAND : Math.hypot(n.at[0] - v.x, n.at[2] - v.z) < HAND && n.place !== "truck";
    const go = t.part && !n.going && !near && n.place !== "floor" && !this.withPart ? (n.year === "1914" ? "Ahead to those men" : n.place === "truck" ? `Go with ${n.part === "wheels" || p === "small_parts" ? "them" : "it"}` : `Where ${label(p) === "wheels" || p === "small_parts" ? "they are" : "it is"} now`) : "";
    const next = n.going && this.awaited === n.part && n.year === "1914" && !t.next && !carried(n) && n.part !== "out" ? (n.size === 1 ? "Man and part were here before your car came." : "Men and part were here before your car came.") : t.next;
    return { now: t.now, next, car, part: go, run: this.run ? "Stop here" : t.until ? `Let time run ${t.until}` : "", label: t.part, own: t.car };
  }
}

/** Where the thing itself is, for its mark: the middle of what lies there, not the point its place is reckoned from (F134: the mark hung over the tyre beside the cans). */
export function pointOf(n: Need): P3 {
  const b = n.year === "1913" && n.place === "floor" ? KIT_BOX[n.missing ?? n.part] : undefined; if (b) { const [x, z] = local(n.at[0], n.at[2], n.heading, (b[0] + b[1]) / 2, (b[2] + b[3]) / 2); return [x, b[4], z]; }
  return n.place === "table" ? [n.at[0], n.at[1] + 0.35, n.at[2]] : n.at;
}
/** Height over the floor to which his car has grown (m), as drawn: frame, motor, steering wheel. And where on it the stem of its mark ends. */
const GROWN = (n: Need): number => { const o = n.year === "1914" ? ["axles", "tank", "motor", "dash"] : ["axles", "wheels", "motor", "dash"], i = o.indexOf(stepOf(spoken(n))); return i < 0 ? 1.55 : i > 2 ? 1.05 : 0.8; }, FRAME = 0.72;
/** The frame seen from above: ahead and to the left (m, kit). */
const FRAMED: readonly P2[] = [[-1.36, -0.4], [-1.36, 0.4], [1.3, 0.3], [1.3, -0.3]];
/** The outline of his car's frame is shown for so long after he has come to it or to another one (s). Estimate. */
const SHOWN = 4;

/** The marks over the picture: a ring for his own car, a dot for the part. A stem ties each to its thing: down to the frame of the car itself, for over the bare chassis of 1913 the ring fell on the next car in the row (F134). Beyond the edge of the picture they wait at the edge, so that he knows which way to turn. */
export interface Rect { left: number; top: number; right: number; bottom: number }
export class Marks {
  private readonly own = mark("own"); private readonly part = mark("part"); private readonly pick = mark("pick"); private a = { own: 0, part: 0, pick: 0 }; private readonly frame = outline(); private lit = 0; private last: { unit: number; near: boolean; year: Year } | null = null;
  /** Where words stand: no mark goes there (F127). */
  words: Rect[] = [];
  constructor(root: HTMLElement) { root.append(this.frame, this.pick, this.part, this.own); }
  draw(f: Follow, camera: THREE.PerspectiveCamera, dt: number, W: number, H: number, name: string, none = false, own = "your car"): void {
    const n = f.need, o = f.offer, s = f.seen, ease = (k: "own" | "part" | "pick", on: boolean) => (this.a[k] = Math.max(0, Math.min(1, this.a[k] + (on ? dt : -dt) / S)));
    const at = n && ((n.place === "hands" && n.going) || (n.year === "1914" && (n.part === "pans" || n.part === "axles")) /* of these none lies there to be seen */) ? null : n; // what is in the men's hands needs no mark
    if (none) this.a = { own: 0, part: 0, pick: 0 }; ease("own", !!n); ease("part", !!at && name !== ""); ease("pick", !n && o?.do === "adopt");
    let q: P2 | null = null;
    if (n) q = put(this.own, camera, [n.x, n.y + GROWN(n) + 0.3, n.z], W, H, own, this.a.own, this.words, null, [n.x, n.y + FRAME, n.z]); else this.own.style.opacity = "0";
    this.edge(n, camera, dt, W, H, none);
    const p = at && pointOf(at); if (p && name) put(this.part, camera, [p[0], p[1] + 0.3, p[2]], W, H, name, this.a.part, this.words, q, p); else this.part.style.opacity = "0";
    if (!n && s) put(this.pick, camera, [s.x, s.y + 1.35, s.z], W, H, "", this.a.pick, this.words, null, [s.x, s.y + FRAME, s.z]); else this.pick.style.opacity = "0";
  }
  /** The outline of his car's frame, for a few seconds when he makes it his own and when he comes to it. */
  private edge(n: Need | null, c: THREE.PerspectiveCamera, dt: number, W: number, H: number, none: boolean): void {
    const near = !!n && Math.hypot(n.x - c.position.x, n.z - c.position.z) < 7, l = this.last; if (n && !none && (!l || l.unit !== n.unit || l.year !== n.year || (near && !l.near))) this.lit = SHOWN; if (!none) this.last = n && { unit: n.unit, near, year: n.year }; this.lit = Math.max(0, this.lit - dt);
    const pts = n && this.lit > 0 && !none ? FRAMED.map(([a, l]) => { const [x, z] = local(n.x, n.z, n.heading, a, l); return on(c, [x, n.y + FRAME, z], W, H); }) : []; if (!pts.length || pts.some((p) => !p)) { this.frame.style.opacity = "0"; return; }
    this.frame.style.opacity = Math.min(0.85, this.lit / 1.2, (SHOWN - this.lit) / 0.4 + 0.1).toFixed(3); this.frame.firstElementChild!.setAttribute("points", pts.map((p) => p!.map((v) => v.toFixed(1)).join(",")).join(" "));
  }
}
function mark(kind: string): HTMLElement { const e = document.createElement("div"); e.className = `mark ${kind}`; e.append(document.createElement("b"), document.createElement("i"), document.createElement("span")); return e; }
function outline(): SVGSVGElement { const e = document.createElementNS("http://www.w3.org/2000/svg", "svg"); e.classList.add("outline"); e.append(document.createElementNS("http://www.w3.org/2000/svg", "polygon")); e.style.opacity = "0"; return e; }
/** Where a point stands in the picture (px); null behind the eye. */
function on(c: THREE.PerspectiveCamera, at: P3, W: number, H: number): P2 | null { P.set(at[0], at[1], at[2]).applyMatrix4(c.matrixWorldInverse); if (P.z > -0.1) return null; const k = 1 / Math.tan((c.fov * Math.PI) / 360); return [(((P.x * k) / c.aspect / -P.z + 1) / 2) * W, ((1 - (P.y * k) / -P.z) / 2) * H]; }
const EDGE = 34, P = new THREE.Vector3(), /** Room a mark with its words takes (px): height, and width per letter. */ TALL = 32, LETTER = 8.4;
/** Place of a mark in the picture, clear of the words on it and of the mark drawn before it. */
export function placed(x: number, y: number, text: string, side: string, words: readonly Rect[], other: P2 | null, W = Infinity): P2 {
  const wide = 34 + text.length * LETTER, l = (X: number): number => (side === "right" ? X - wide : X - 14), box = (Y: number): Rect => ({ left: l(x), right: l(x) + wide, top: Y - TALL / 2, bottom: Y + TALL / 2 }), hits = (a: Rect, b: Rect): boolean => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  if (x + wide - 14 > W && side !== "right") x = Math.max(14, W - wide);
  if (other && Math.abs(other[1] - y) < TALL && Math.abs(other[0] - x) < 190) y = other[1] + TALL + 2;
  for (const w of words) if (hits(box(y), w)) y = w.top > 260 ? w.top - TALL / 2 - 4 : w.bottom + TALL / 2 + 4;
  return other && Math.abs(other[1] - y) < TALL && Math.abs(other[0] - x) < 190 ? [x, other[1] - TALL - 2] : [x, y];
}
function put(e: HTMLElement, c: THREE.PerspectiveCamera, at: P3, W: number, H: number, text: string, opacity: number, words: readonly Rect[], other: P2 | null = null, /** Where the stem ends. */ foot: P3 | null = null): P2 {
  P.set(at[0], at[1], at[2]).applyMatrix4(c.matrixWorldInverse); const back = P.z > -0.05, k = 1 / Math.tan((c.fov * Math.PI) / 360); let x = (P.x * k) / c.aspect / Math.max(0.05, Math.abs(P.z)), y = (P.y * k) / Math.max(0.05, Math.abs(P.z));
  const mx = 1 - (2 * EDGE) / W, top = 1 - (2 * 70) / H, low = -1 + (2 * 250) / H, off = back || Math.abs(x) > mx || y > top || y < -mx;
  if (back || Math.abs(x) > mx) { x = Math.sign(P.x || 1) * mx; y = Math.max(low, Math.min(0.25, back ? 0 : y)); } y = Math.max(low - 0.3 * Number(!off), Math.min(top, y));
  const side = off && (back || Math.abs(x) >= mx - 1e-3) ? (x > 0.5 ? "right" : x < -0.5 ? "left" : "up") : "", [X, Y] = placed(((x + 1) / 2) * W, ((1 - y) / 2) * H, text, side, words, other, W);
  e.style.transform = `translate(${X.toFixed(1)}px, ${Y.toFixed(1)}px)`; e.style.opacity = opacity.toFixed(3); if (e.dataset.off !== side) e.dataset.off = side; { const b = e.firstElementChild as HTMLElement, g = foot ? on(c, foot, W, H) : null, f = g && g[0] > EDGE && g[0] < W - EDGE && g[1] > 0 && g[1] < H ? g : null, dx = f ? f[0] - X : 0, dy = f ? f[1] - Y : 0, L = Math.hypot(dx, dy); b.style.height = `${L < 14 ? 0 : (L - 9).toFixed(1)}px`; b.style.opacity = L < 14 ? "0" : "1"; b.style.transform = `rotate(${Math.atan2(-dx, dy).toFixed(4)}rad) translateY(9px)`; }
  const s = e.lastElementChild!; if (s.textContent !== text) s.textContent = text; return [X, Y];
}
