// The free walk with one car: the visitor makes a car his own and stays with it. He stands over the rear end of its frame (mount.ts) and sees what is put on it, in 1914 at the pace of the chain, in 1913 on the
// spot; he lets the clock run to the next thing that happens to it; a walking key sets him down on the floor beside it, and one key brings him back. What is said about the car comes from need.ts; here is only who
// sees what. No numbers are shown: no counts, times or distances (D253, brief section 5).

import * as THREE from "three/webgpu";
import type { CarPose, StageFrame, WalkBlocker, Year } from "../contract";
import type { Visitor } from "./controls";
import { reached, SUM, spoken, stepOf, tell, unseen, type Goal, type Hands, type Need, type PartId, type StepKey, type Told } from "./need";
import { beside, Down, Mount, type P2, type P3 } from "./mount";
import { headOf } from "./near";
import { HALL, KIT_BOX, local } from "./plan";
import { FINEST, type Pose } from "./ride";

export interface FollowHand {
  visitor: Visitor; camera: THREE.PerspectiveCamera;
  about(unit: number): Need | null; blockers(): readonly WalkBlocker[];
  /** Another place of the camera under a dissolve: keeps the picture shown last, and its share of the new one. */
  hold(): void; reveal(a: number): void;
  /** On, unseen, until somebody comes to his finished car to take it out, or, when it is already pushed, until it is at the door; absent where it cannot be done. */
  toEnd?(unit: number): void;
  sign(text: string): void;
  /** To the other year. */
  other?(): void;
}
/** At the end, when his car is so far out of the door (m), he gets down, goes aside from the way of the next ones at an easy pace (m/s) and looks after it (F150). Estimates. */
const OUTSIDE = 4.2, FAREWELL: P2 = [HALL.door.x + 2.9, HALL.door.z - 3.9], PACE = 1.4, /** from the car to the floor (s) */ STEP = 0.8;
/** 1913: the words stay on a part for so long after it is on (s of the plant): its man still has his hands on it (F151). Estimate. */
const LETS = 1.8;
/** Times as fast as life while a part is put on, which he is to see; for so long (s of his own time), a long job then runs on faster; and how gently it slows down: so many seconds of the plant before the men's hands are on the part (s). Estimates. */
const HANDS = 2, LOOK = 5, BRISK = 4, SOON = 2.5, SOFT = 0.34, UP = 0.5;
/** The long stretches between the jobs (F165, D295). Until 27 December they ran at 20 times life: men snapped from pose to pose. Now they are left out in pieces under a dissolve, and in between he sees the plant at the speed of life: the next
 *  men at their places, and his car at them. So long (s) he looks each time; a stretch of so many seconds of the plant has one such look, and no stretch more than so many. Nearer than this (s of the plant) to what he waits for nothing is left out any more. Estimates. */
const GLIMPSE = 2.4, /** 1914: twice as fast as life in them, or the chain is not seen to move */ GLIDE = 2, EACH = 130, MOST = 3, NIGH = 7, /** worth leaving out (s) */ LEAST = 15, /** 1913 mostly does not know how long it will be: then pieces of this length, one after the other (s) */ STRIDES = [35, 50, 70, 90, 120], /** rather a little later, when somebody works on his car (s) */ LATER = 25;
/** The longest run when the plant has not decided when (s of the plant). */
const PATIENCE = 600, /** 1913: so long he goes along with the men who push his car through the hall (s of the plant); the rest of the way to the door is left out */ PUSHED = 14;
/** The clock while nothing of it is seen: so many seconds of the plant in a picture, one step of the choreography each; then finer, so that men and parts have settled when they are seen again: the last so many seconds of the plant, in such steps. */
const COARSE = 12, SETTLE = 6, STEPS = 0.25;
/** How far he may be from a car to make it his own (m), and how long the picture takes to be another one (s). */
const REACH = 13, DISSOLVE = 0.45;
/** 1914: between two small works of a few seconds the words of the first stay for so long (s), or they flicker. Estimate. */
const HOLD = 2.6, /** another number of men is told when it has stayed so for so long (s) */ STAYS = 0.6;
const S = 0.5; // how long a mark takes to come and go (s)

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
  private year: Year = "1913"; /** The last picture. */ frame: StageFrame | null = null;
  /** He has seen his car of this year finished and outside. */ readonly ended: Record<Year, boolean> = { "1913": false, "1914": false };
  private readonly mount = new Mount(); /** He is on it. */ private on = false; private down: Down | null = null; private shade = 1;
  private run: { was: Need; goal: Goal; ran: number; end: number; /** Looks still to come, null: not known yet; those had; how long this one has lasted (s); second of the plant in the last picture. */ looks: number | null; had: number; look: number; at: number } | null = null; private signed = 0; private saw = 0; private rolled = 0; private skipped = false;
  /** Unseen: until this second of the plant, or until something changes; pictures since it slowed down again. */ private dark: { to: number; last: number; going: boolean; left: number; over: number } | null = null; private said: ReturnType<Follow["words"]> | null = null;
  private missingFor = 0;
  /** 1914: the part and its men were there before his car came. */
  private awaited: PartId | null = null;
  constructor(private readonly h: FollowHand) {}

  get leading(): boolean { return this.on || this.down !== null; }
  get running(): boolean { return this.run !== null; }
  get mode(): string { return this.on ? "with the car" : this.down ? "down" : "free"; }
  adopt(unit: number, year: Year = this.year): void { this.stop(); this.own[year] = unit; this.ended[year] = false; this.had = null; this.awaited = null; this.op = 0; this.missingFor = 0; if (year === this.year) this.need = this.h.about(unit); }
  /** He wants to walk himself: down to the floor beside the car; what is his stays his. */
  free(): void { if (this.down?.stays) return this.stop(); if (!this.on) return; const n = this.need; this.on = false; if (!n) return this.stop(); const p = this.pose(), to = beside(n, p, this.frame?.men ?? [], this.h.blockers()); this.down = new Down(p, to, STEP); this.halt(); }
  /** At once, for something else takes the camera. */
  stop(): void { if (this.leading) { this.h.visitor.led(null); this.h.visitor.steady = this.h.visitor.lingers = false; } this.on = false; this.down = null; if (this.shade < 1) { this.shade = 1; this.h.reveal(1); } this.halt(); }
  /** The other year is being got ready: he stays with this car until it is there. */
  wait(): void { this.halt(); }
  /** To the car, under a dissolve: no way through the hall. */
  private board(): void { if (this.on || !this.need) return; this.h.hold(); this.shade = 0; this.sit(this.need, 0); }
  private sit(n: Need, dt: number): void { const v = this.h.visitor; this.on = true; this.down = null; v.fly = false; v.steady = v.lingers = true; v.led(this.mount.pose(n, dt, this.rate, this.frame!)); }
  private halt(): void { this.dark = null; if (this.run) { this.run = null; this.h.sign(""); this.signed = 0; } this.rate = 1; }

  /** The step the change of year keeps: the very part that the page names now (F128). */
  get step(): StepKey | null { const n = this.need; return !n ? (this.ended[this.year] ? "out" : null) : stepOf(spoken(n)); }
  private pose(): Pose { const v = this.h.visitor; return [v.x, v.y, v.z, v.yaw, v.pitch]; }
  private get soon(): boolean { const n = this.need; return !!n && !n.missing && n.soon !== null && n.soon < SOON + 1; }
  /** 1914: an operation whose man only shifts his hands is not over; what he does is said for so long after (s). */
  private op = 0; private rests = 0; /** 1913: so long the car has stood still on its way out (s); a shorter halt is not told. */ private halted = 0;
  /** 1913: the part that went on last, and how long ago (s of the plant). */
  private had: { n: Need; t: number } | null = null; private last: Need | null = null;
  private lets(n: Need, dt: number): void { const w = this.last; if (n.year === "1914") { if (n.part !== "out" || n.out !== "line") this.before = n; } else this.before = null; if (n.year === "1913" && w && w.unit === n.unit && w.going && !w.finish && w.part !== "out" && w.part !== n.part) this.had = { n: w, t: 0 }; else if (this.had && ((this.had.t += dt * Math.max(1, this.rate, this.frame?.speed ?? 1)) > LETS || n.going || this.had.n.unit !== n.unit)) this.had = null; this.last = n; }
  /** 1914: what stood in front of it before it was finished, for as long as somebody still has his hands at it: the last men had not let go when the page called it finished (F156). */
  private before: Need | null = null;
  /** Who works on his car, in the picture and in all, and for how long it has been another number (s): the words change when it stays so (F163). */
  private hands: Hands = { seen: 0, all: 0 }; private other: Hands & { t: number } = { seen: 0, all: 0, t: 0 }; private about = "";
  private count(n: Need, f: StageFrame, dt: number): void {
    const c = this.h.camera, q = new THREE.Vector3(), now: Hands = { seen: 0, all: 0 }, op = n.op ? new RegExp(`op0?${n.op}\\b`) : null;
    for (const m of f.men) {
      if (Math.abs(m.x - n.x) > 6 || Math.abs(m.z - n.z) > 6) continue; const h = m.handling;
      if (h ? h.carId !== n.unit || h.phase === "reach" || (n.year === "1913" && n.going && !n.finish && n.fit.length > 0 && !n.fit.includes(m.id) && !n.bring.includes(m.id)) : m.action !== "work" || !m.target || Math.hypot(m.target[0] - n.x, m.target[2] - n.z) > 2.2 || (n.year === "1914" && !!op && !op.test(m.op ?? "")) || (n.year === "1913" && n.going && !n.finish && !n.fit.includes(m.id))) continue;
      now.all++; if ([[m.x, m.y + 1.1, m.z] as P3, headOf(m, f.year, f.t, f.speed)].some((p) => { q.fromArray(p).project(c); return q.z < 1 && Math.abs(q.x) < 0.97 && Math.abs(q.y) < 1; })) now.seen++; /* his back or his head */
    }
    const about = `${n.unit} ${n.part} ${n.op} ${n.going}`, o = this.other; if (o.seen !== now.seen || o.all !== now.all) this.other = { ...now, t: 0 }; else o.t += dt;
    if (about !== this.about || this.other.t > STAYS) { this.hands = { seen: now.seen, all: now.all }; this.about = about; }
  }
  private busy(n: Need): boolean { return n.out === "line" && this.before?.unit === n.unit && !!this.frame?.men.some((m) => (m.action === "work" || m.handling) && Math.hypot(m.x - n.x, m.z - n.z) < 2.4 && (m.handling ? m.handling.carId === n.unit : !!m.target && Math.hypot(m.target[0] - n.x, m.target[2] - n.z) < 1.9)); }
  private get told(): Told | null {
    if (this.had && this.had.n.unit === this.need?.unit) return tell(this.had.n); const n = this.need; if (!n) return null;
    if (this.busy(n)) return { ...tell(n), now: tell({ ...this.before!, op: this.before!.op || this.op }).now, next: "" };
    return n.year === "1914" && !n.op && !n.going && n.soon !== 0 && this.rests < HOLD ? tell({ ...n, op: this.op }) : tell(n.halts && this.halted < HOLD / 3 ? { ...n, halts: undefined } : n, this.soon, this.hands);
  }
  /** Lets the clock run until the next thing happens to his car; while hands are on it, until they are done. */
  hurry(): void {
    if (this.run) { this.halt(); return; }
    if (this.ended[this.year]) { if (this.onward) this.h.other?.(); return; }
    const n = this.need, t = this.told; if (!n || !t?.goal) return;
    this.board();
    this.run = { was: n, goal: t.goal, ran: 0, end: -1, looks: null, had: 0, look: GLIMPSE, at: this.now }; this.skipped = false; this.saw = 0;
  }
  /** After the turn: he is with his car of this year at once, at the same place on it, while the picture dissolves. Until 27 December a place on the floor was looked for, and shifted by the metres that the chain of 1914 had
   *  carried the car while hands were on it: he stood 10 to 15 m away at a brick pier (F153). */
  arrive(year: Year, unit: number, f: StageFrame, need: Need): void {
    this.stop(); this.year = year; this.frame = f; this.own[year] = unit; this.ended[year] = need.out === "parked"; this.had = this.last = this.before = null; this.op = 0; this.need = need; this.awaited = year === "1914" && !need.busy ? spoken(need) : null; this.missingFor = 0;
    this.sit(need, 0);
  }

  /** Before the frame is made. `still`: something else has the camera or the clock (ride, guided walk, change of year). */
  advance(dt: number, still: boolean, paused: boolean): void {
    if (still && this.run) this.halt();
    if (this.shade < 1 && !this.dark) { this.shade = Math.min(1, this.shade + dt / DISSOLVE); this.h.reveal(this.shade); } if (this.shade >= 0.5) this.said = null;
    if (this.down) { const n = this.need, v = this.h.visitor; v.led(this.down.advance(dt, n && [n.x, 0.75, n.z])); if (this.down.done) { this.down = null; v.led(null); v.steady = v.lingers = false; } }
    const r = this.run; if (r) {
      const n = this.need, now = this.now, went = Math.max(0, now - r.at), left = this.left; r.at = now; r.ran += went; this.saw = n?.going ? this.saw + dt : 0;
      if (this.dark) { this.pass(dt, left, paused); return; }
      this.rolled = n?.year === "1913" && n.out === "rolls" ? this.rolled + went : 0;
      if (!this.skipped && this.shade >= 1 && this.h.toEnd && this.rolled > PUSHED && Math.hypot(n!.x - HALL.door.x, n!.z - HALL.door.z) > 12) { this.skipped = true; this.keep(); this.h.toEnd(n!.unit); return; }
      if (r.end < 0 && (reached(r.goal, r.was, n) || (r.goal === "hands" && left !== null && left < SOON && !n?.busy) || (left === null && r.ran > (n?.part === "out" ? 2 : 1) * PATIENCE))) r.end = 0;
      if (r.end >= 0) r.end += dt;
      const moves = !!n && (n.out === "rolls" || n.out === "hands"), job = !!n && ((n.going && !moves) || n.soon === 0 || this.soon), seen = r.goal === "on" || r.goal === "away" || r.goal === "outside";
      let goal = n?.year === "1914" ? GLIDE : 1; if (r.end < 0 && this.shade >= 1) {
        if (moves) goal = BRISK; else if (seen && job && (this.saw < LOOK || (r.goal === "on" && !n!.finish))) goal = this.saw < LOOK ? HANDS : BRISK;
        else if (left !== null && left < NIGH + LEAST) goal = r.goal === "hands" ? Math.max(1.5, Math.min(BRISK, (left - SOON + 1) / SOFT)) : BRISK;
        else if ((r.look += dt) > GLIMPSE) { this.leave(left); return; }
      }
      this.rate = paused ? 1 : r.end >= 0 ? Math.max(1, Math.min(this.rate, 1 + (BRISK - 1) * (1 - r.end / UP))) : goal < this.rate ? goal : Math.min(goal, this.rate + (BRISK * dt) / UP);
      if (this.signed > 0) this.signed -= dt; else this.h.sign(this.rate > 1.6 ? `${Math.round(this.rate)}x` : r.had && r.end < 0 ? "later" : "");
      if (r.end >= UP || (r.end >= 0 && this.rate <= 1.01)) this.halt();
    }
    if (!paused) this.behind += dt * (this.rate - 1);
  }
  /** Second of the plant in the last picture. */
  private get now(): number { return (this.frame?.t ?? 0) / 1000; }
  /** Seconds of the plant until what he waits for, null when nobody knows. */
  private get left(): number | null { const n = this.need, g = this.run?.goal; return !n || n.soon === null ? null : g === "hands" || (g === "on" && (!n.going || n.finish)) || (g === "away" && n.part === "out") ? n.soon : null; }
  /** Steps of the choreography while time runs fast (s, Director.finest); 0: one a picture. */
  get finest(): number { return this.dark ? (this.dark.left > SETTLE ? 0 : STEPS) : this.rate > 1 ? FINEST : 0; }
  private keep(): void { this.said = this.words(); this.h.hold(); this.shade = 0; this.h.sign("later"); this.signed = 1.6; }
  /** The picture stays, and under it the plant goes on to the next look. */
  private leave(left: number | null): void {
    const r = this.run!, n = this.need!, all = left === null ? 0 : left - NIGH; r.looks ??= left === null ? 0 : Math.min(MOST, Math.floor(all / EACH));
    const go = left === null ? (n.year === "1914" ? EACH : STRIDES[Math.min(r.had, STRIDES.length - 1)]) : all / (r.looks + 1); if (left !== null) r.looks = Math.max(0, r.looks - 1);
    r.had++; this.keep(); const now = this.now; this.dark = { to: now + go, last: left === null ? Infinity : now + all, going: n.going, left: go, over: 0 }; this.rate = 1;
  }
  private pass(dt: number, left: number | null, paused: boolean): void {
    const d = this.dark!, r = this.run!, n = this.need, now = this.now; d.left = d.to - now;
    const there = !n || paused || d.over > 0 || reached(r.goal, r.was, n) || n.going !== d.going || (left !== null && left < NIGH);
    if (!there && d.left <= 0 && !this.worked && now < d.to + LATER && now < d.last - LEAST) d.left = 2; // nobody has his hands on his car: a moment later, perhaps
    if (there || d.left <= 0) { this.rate = 1; if (d.over++ >= 3) { this.dark = null; r.look = 0; this.shade = 0; } return; } // three pictures at the speed of life first: then nothing runs any more when it is seen
    const step = d.left > SETTLE ? Math.min(COARSE / (n.year === "1913" && left === null ? 2 : 1), d.left - SETTLE + 1) : Math.max(1, Math.min(2, d.left / 3)); this.rate = Math.max(1.01, step / Math.max(dt, 1e-3)); this.h.sign("later");
  }
  /** Is somebody seen at work on his car? */
  private get worked(): boolean { const n = this.need, f = this.frame; return !!n && !!f && f.men.some((m) => (m.action === "work" || (!!m.handling && m.handling.phase !== "reach")) && Math.hypot(m.x - n.x, m.z - n.z) < 2.6 && (m.handling ? m.handling.carId === n.unit : n.year === "1913" || n.op > 0)); }
  /** With the frame that is about to be shown. */
  update(f: StageFrame, dt: number, still: boolean): void {
    if (f.year !== this.year) { this.stop(); this.need = this.awaited = null; this.missingFor = 0; }
    this.year = f.year; this.frame = f;
    const u = this.own[f.year]; const q = u === null ? null : this.h.about(u); this.missingFor = u !== null && !q ? this.missingFor + dt : 0; if (q || u === null || this.missingFor > 1) this.need = q; // for a moment nobody has it: it changes from the chain's hands to the driver's
    { const n = this.need; if (n && n.year === "1914" && !n.going && !(n.soon === 0) && n.part !== "out") this.awaited = n.busy ? null : n.part; }
    const v = this.h.visitor, c = this.h.camera, d = c.getWorldDirection(new THREE.Vector3()); this.seen = still ? null : looked(f.cars, [v.x, v.y, v.z], [d.x, d.y, d.z]) ?? (u === null || this.lost ? nearest(f.cars, [v.x, v.y, v.z], [d.x, d.y, d.z]) : null);
    const n = this.need; if (n) { this.halted = n.halts ? this.halted + dt : 0; this.lets(n, dt); } if (!n) { if (this.on) this.stop(); return; } if (still) { if (this.on) this.sit(n, dt); return; }
    this.count(n, f, dt); if (n.out === "parked") this.ended[n.year] = true;
    if (this.on) {
      if (n.part === "out" && !this.ended[n.year] && n.x > HALL.door.x + OUTSIDE) { this.on = false; this.ended[n.year] = true; const p = this.pose(); this.down = new Down(p, FAREWELL, Math.hypot(p[0] - FAREWELL[0], p[2] - FAREWELL[1]) / PACE, true); this.halt(); /* at the pace of life, that he may look after it */ }
      else this.sit(n, dt);
    }
    this.rests = n.op ? 0 : this.rests + dt; if (n.op) this.op = n.op;
  }
  /** His car has left the hall, or left the year's sight. */
  get lost(): boolean { return this.own[this.year] !== null && !this.need && this.missingFor > 1; }
  /** What the car key does now. It never changes his car for another one: to his own while he has one in the hall, and only without one, or when his is finished and out, to a new one (F126). Another car is chosen by a click on it. */
  get offer(): { do: "adopt"; unit: number } | { do: "go" } | { do: "new" } | null {
    const own = this.need, s = this.seen, v = this.h.visitor;
    if (own && !this.ended[this.year]) return this.leading ? null : { do: "go" };
    if (own || this.lost) return { do: "new" };
    if (this.own[this.year] !== null) return null;
    return s && s.stage !== "driven_off" && Math.hypot(s.x - v.x, s.z - v.z) < REACH ? { do: "adopt", unit: s.id } : { do: "new" }; // none in sight: the key finds one
  }
  car(): void { const o = this.offer; if (!o) return; if (o.do === "go") this.board(); else if (o.do === "adopt") { this.adopt(o.unit); this.board(); } else this.anew(); }
  /** A car at its beginning, the one that gets its next part soonest and lies nearest. */
  private anew(): void {
    const f = this.frame, v = this.h.visitor; if (!f) return; let best = -1, least = Infinity;
    for (const c of f.cars) { const n = c.id === this.own[this.year] ? null : this.h.about(c.id), i = n ? ["axles", "wheels", "tank", "motor"].indexOf(stepOf(n.part)) : -1; if (!n || i < 0) continue; const cost = i * 200 + Math.min(300, n.soon ?? 300) * 0.4 + Math.hypot(n.x - v.x, n.z - v.z) + (unseen(n) ? 60 : 0); if (cost < least) { least = cost; best = c.id; } }
    if (best >= 0) { this.adopt(best); this.board(); }
  }
  /** A click or a tap at a place of the picture (-1..1); true when a car is there. While he is with his own car a click is no choice: the next one of the line lies right before his eyes. */
  pick(x: number, y: number): boolean {
    if (!this.frame || this.on) return false; const c = this.h.camera, d = new THREE.Vector3(x, y, 0.5).unproject(c).sub(c.position).normalize(), s = looked(this.frame.cars, [c.position.x, c.position.y, c.position.z], [d.x, d.y, d.z]);
    if (!s || s.stage === "driven_off" || s.id === this.own[this.year]) return !!s; this.adopt(s.id); this.board(); return true;
  }
  /** The end of a year: what he has seen, and where he can go on. */
  private get both(): boolean { const o = this.year === "1913" ? "1914" : "1913"; return this.own[o] !== null; }
  private get sum(): string { return SUM[this.both ? "both" : this.year]; }
  private get onward(): string { const o = this.year === "1913" ? "1914" : "1913"; return !this.h.other || this.ended[o] ? "" : this.own[o] !== null ? `Back to your car of ${o}` : `See a car of ${o}`; }
  /** What the keys do now, in words; "" hides one. */
  words(): { now: string; next: string; car: string; run: string; label: string; own: string } {
    if (this.said) return { ...this.said, run: this.run ? "Stop here" : this.said.run }; // they belong to the picture that is still shown
    const o = this.offer, n = this.need, car = !o ? "" : o.do === "go" ? "To my car" : o.do === "new" ? (this.own[this.year] === null ? "Take me to a car" : "Follow a new car") : "Stay with this car";
    if (this.ended[this.year]) return { now: `Your car of ${this.year} is finished.`, next: this.sum, car, run: this.onward, label: "", own: n ? "your car" : "" };
    if (!n) return { now: this.lost ? "Your car has left the hall." : this.own[this.year] === null && o ? "Pick one car and see what it waits for." : "", next: "", car, run: "", label: "", own: "" };
    const t = this.told!;
    const next = n.going && this.awaited === n.part && n.year === "1914" && !t.next && n.part !== "water" && n.part !== "out" ? (n.size === 1 ? "Man and part were here before your car came." : "Men and part were here before your car came.") : t.next;
    return { now: t.now, next, car, run: this.run ? "Stop here" : t.until ? `Let time run ${t.until}` : "", label: t.part, own: t.car };
  }
}

/** Where the thing itself is, for its mark: the middle of what lies there, not the point its place is reckoned from (F134: the mark hung over the tyre beside the cans). */
export function pointOf(n: Need): P3 {
  const b = n.year === "1913" && n.place === "floor" ? KIT_BOX[n.missing ?? n.part] : undefined; if (b) { const [x, z] = local(n.at[0], n.at[2], n.heading, (b[0] + b[1]) / 2, (b[2] + b[3]) / 2); return [x, b[4], z]; }
  return n.place === "table" ? [n.at[0], n.at[1] + 0.35, n.at[2]] : n.at;
}
/** Farther off (m) a mark stands on posts and backs. Estimate. */
const CLOSE = 5.5;
/** Does the thing itself lie there to be seen? A mark on the place where a part will come from, or on the man who will bring it, pointed at bystanders and at other parts (F156): only what lies beside the car of 1913, comes on its truck, or lies on the table of 1914 has one. */
export const lies = (n: Need): boolean => !n.going && !n.finish && n.part !== "out" && n.part !== "small_parts" /* irons and pans, strewn about */ && (n.place === "floor" || n.place === "truck" || n.place === "table");
/** Somebody stands between the eye and that point. Half a man's width and his height (m): estimates. */
export function covered(e: P3, p: P3, men: StageFrame["men"]): boolean {
  const dx = p[0] - e[0], dz = p[2] - e[2], L = Math.hypot(dx, dz) || 1; return men.some((m) => { const t = ((m.x - e[0]) * dx + (m.z - e[2]) * dz) / (L * L); return t > 0 && t < 1 - 0.15 / L && Math.abs((m.x - e[0]) * dz - (m.z - e[2]) * dx) / L < 0.27 && e[1] + (p[1] - e[1]) * t < m.y + (m.posture === "kneel" || m.posture === "bend_low" ? 1.2 : 1.76); });
}
/** In the picture, and not at its edge. */
const inside = (c: THREE.PerspectiveCamera, p: P3): boolean => { const q = on(c, p, 1, 1); return !!q && q[0] > 0.06 && q[0] < 0.94 && q[1] > 0.1 && q[1] < 0.9; };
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
    const e = camera.position, at = n && lies(n) && Math.hypot(pointOf(n)[0] - e.x, pointOf(n)[2] - e.z) < (f.leading ? CLOSE : 9) && !(f.frame && covered([e.x, e.y, e.z], pointOf(n), f.frame.men)) ? n : null, rides = f.leading;
    if (none) this.a = { own: 0, part: 0, pick: 0 }; ease("own", !!n && !rides /* he stands on it */); ease("part", !!at && name !== "" && (!rides || inside(camera, pointOf(at)))); ease("pick", !n && o?.do === "adopt");
    let q: P2 | null = null;
    if (n && this.a.own > 0) q = put(this.own, camera, [n.x, n.y + GROWN(n) + 0.3, n.z], W, H, own, this.a.own, this.words, null, [n.x, n.y + FRAME, n.z]); else this.own.style.opacity = "0";
    this.edge(n, camera, dt, W, H, none || rides);
    const p = at && pointOf(at); if (p && name && this.a.part > 0) put(this.part, camera, [p[0], p[1] + 0.3, p[2]], W, H, name, this.a.part, this.words, q, p); else this.part.style.opacity = "0";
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
