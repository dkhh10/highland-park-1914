// The free walk with one car: the visitor makes a car his own and stays with it. He stands over the rear end of its frame (mount.ts) and sees what is put on it, in 1914 at the pace of the chain, in 1913 on the
// spot; he lets the clock run to the next thing that happens to it; a walking key sets him down on the floor beside it, and one key brings him back. What is said about the car comes from need.ts; here is only who
// sees what. No numbers are shown: no counts, times or distances (D253, brief section 5).

import * as THREE from "three/webgpu";
import type { CarPose, StageFrame, WalkBlocker, Year } from "../contract";
import type { Visitor } from "./controls";
import { price, reached, SUM, spoken, stepOf, sunny, tell, truths, WHEELS, type Goal, type Need, type StepKey, type Told } from "./need";
import { beside, Down, Mount, type P2, type P3 } from "./mount";
import { Seen, type Deed } from "./seen";
import { foul } from "./clean";
import { toDoor } from "./out";
import { HALL, local, START, START_LOOK } from "./plan";
import { FINEST, type Pose } from "./ride";

export interface FollowHand {
  visitor: Visitor; camera: THREE.PerspectiveCamera;
  about(unit: number): Need | null; blockers(): readonly WalkBlocker[];
  /** Another place of the camera under a dissolve: keeps the picture shown last, and its share of the new one. */
  hold(): void; reveal(a: number): void;
  sign(text: string): void;
  /** To the other year. */
  other?(): void;
  /** 1913: the plant on, unseen, until his pushed car nears the door (simhost.ts, leave). */
  leave?(unit: number): void;
}
/** At the end, when his car is so far out of the door (m), he gets down, goes aside from the way of the next ones at an easy pace (m/s) and looks after it (F150). Estimates. */
const OUTSIDE = 4.2, FAREWELL: P2 = [HALL.door.x + 2.9, HALL.door.z - 3.9], PACE = 1.4, /** from the car to the floor (s) */ STEP = 0.8;
/** Times as fast as life (F165, D302). One unbroken run: every second of the plant and every metre of the chain passes in the picture. Nobody seen at his car: WAIT; men seen at work on it: WORK; a part is seen in hands, brought or set on:
 *  HANDS, for so long (LOOK, s of his own time), a long job then runs on faster (BRISK); his car is pushed or driven: MOVES. Seconds of the plant before the men's hands are on the part at which it is slow again (SOON); the shorter the time to it, the slower (SOFT). Chosen from films; estimates. */
const WAIT = 20, WORK = 12, HANDS = 2, LOOK = 5, BRISK = 6, MOVES = 5, SOON = 2.5, SOFT = 0.4;
/** 1914, everything is on the car and nobody is at it: it only rides on to its driver, and time runs faster than on the way before (D305). The steps of the choreography are longer then (s). Estimates. */
const EMPTY = 50, LONGER = 0.25;
/** 1913, his finished car is pushed out while he lets time run (D306): from the moment the two men have hold of it time is slow, the push is shown for so long (PUSHED, s of his own time), or until something comes so near to the car or its men (CLOSER, m), but at least so long (LEASTS); then the aisle is left out, unless he is so near the door already (m). The sign for it stands so long (s). Estimates. */
const PUSHED = 4, CLOSER = 0.12, LEASTS = 1.3, TO_GO = 9, SIGN = 1.8;
/** How soon time runs so many times faster, and slower (s of his own time for a factor of e); it ends within END (s). Estimates. */
const FASTER = 0.55, SLOWER = 0.22, UP = 0.6;
/** The longest run when the plant has not decided when (s of the plant). */
const PATIENCE = 600;
/** How far he may be from a car to make it his own (m), and how long the picture takes to be another one (s). */
const REACH = 13, DISSOLVE = 0.45;
/** What hands do is said when it has been seen for so long (SEEN), and goes when it has not been seen for so long (GONE); but it stands until it can be read (READ), however fast time runs, and the words that name no hands at least so long (LEAST; D305). All s of his own time. Estimates. */
const SEEN = 0.3, GONE = 0.45, READ = 1.6, LEAST = 1.55;
/** That no men are there is not said under a sentence of men who are at it. */
const MEN = /^(No men have been sent to it yet|Its next men are on their way)\. ?/;
/** That it goes on now is not said under a sentence that tells how. */
const GOES = /^The [a-z ]+ goe?s? on now\.$/;
/** So long his car has not moved before it is said to stand (s of his own time). */
const RESTS = 0.8;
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

/** Has he moved or turned his head since he came in? The first look is ours, not his: in 1914 it lies by chance on a car of the line at the wall (D301). */
export const aims = (v: { x: number; z: number; yaw: number; pitch: number }): boolean => Math.hypot(v.x - START.x, v.z - START.z) > 0.5 || Math.hypot(v.yaw - START_LOOK.yaw, v.pitch - START_LOOK.pitch) > 0.01;
/** Whoever has none yet need not aim: the nearest car well in front of him, one in the light before all others (D301). */
export function nearest(year: Year, cars: readonly CarPose[], eye: P3, dir: P3, reach = 9): CarPose | null {
  const l = Math.hypot(dir[0], dir[2]) || 1, at = cars.map((c) => ({ c, d: Math.hypot(c.x - eye[0], c.z - eye[2]) })).filter((q) => q.d < reach && ((q.c.x - eye[0]) * dir[0] + (q.c.z - eye[2]) * dir[2]) / l > 0.7 * q.d);
  return at.sort((a, b) => +sunny(year, b.c.x) - +sunny(year, a.c.x) || a.d - b.d)[0]?.c ?? null;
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
  private run: { was: Need; goal: Goal; ran: number; end: number; /** Second of the plant in the last picture. */ at: number } | null = null; private saw = 0; private push = 0; private later = 0;
  private missingFor = 0;
  private readonly eyes: Seen; /** What the men in the picture do at his car. */ deeds: Deed[] = [];
  constructor(private readonly h: FollowHand) { this.eyes = new Seen(h.camera); }

  get leading(): boolean { return this.on || this.down !== null; }
  get running(): boolean { return this.run !== null; }
  get mode(): string { return this.on ? "with the car" : this.down ? "down" : "free"; }
  adopt(unit: number, year: Year = this.year): void { this.stop(); this.own[year] = unit; this.ended[year] = false; this.missingFor = 0; if (year === this.year) this.need = this.h.about(unit); }
  /** He wants to walk himself: down to the floor beside the car; what is his stays his. */
  free(): void { if (this.down?.stays) return this.stop(); if (!this.on) return; const n = this.need; this.on = false; if (!n) return this.stop(); const p = this.pose(), to = beside(n, p, this.frame?.men ?? [], this.h.blockers()); this.down = new Down(p, to, STEP); this.halt(); }
  /** At once, for something else takes the camera. */
  stop(): void { if (this.leading) { this.h.visitor.led(null); this.h.visitor.steady = this.h.visitor.lingers = false; } this.on = false; this.down = null; if (this.shade < 1) { this.shade = 1; this.h.reveal(1); } this.halt(); }
  /** The other year is being got ready: he stays with this car until it is there. */
  wait(): void { this.halt(); }
  /** To the car, under a dissolve: no way through the hall. */
  private board(): void { if (this.on || !this.need) return; this.lineOf = ""; /* from here he sees something else */ this.h.hold(); this.shade = 0; this.sit(this.need, 0); }
  private sit(n: Need, dt: number): void { const v = this.h.visitor; this.on = true; this.down = null; v.fly = false; v.steady = v.lingers = true; v.led(this.mount.pose(n, dt, this.rate, this.frame!)); }
  private halt(): void { if (this.run) { this.run = null; this.h.sign(""); } this.later = 0; this.rate = 1; }

  /** The step the change of year keeps: the very part that the page names now (F128). */
  get step(): StepKey | null { const n = this.need; return !n ? (this.ended[this.year] ? "out" : null) : stepOf(spoken(n)); }
  private pose(): Pose { const v = this.h.visitor; return [v.x, v.y, v.z, v.yaw, v.pitch]; }
  /** So long his car has stood still in the picture (s of his own time), and where and when it was last drawn. */
  private still = 0; private was = { x: 0, z: 0, t: 0 };
  /** The sentence that stands: of which car, whether it tells of hands, how long it has stood and how long nothing like it is seen any more; and what hands do just now, and since when (s of his own time). */
  private lineOf = ""; private age = 0; private line = { text: "", hands: false, t: 0, gone: 0 }; private true_ = { text: "", t: 0 };
  /** The hands in the picture decide (D303): neither the operation that runs, nor its crew, nor the part that is next. One sentence stands at a time, and each long enough to be read (D305). */
  private listen(n: Need, f: StageFrame, dt: number): void {
    const of = `${n.year} ${n.unit}`; this.age += dt; if (of !== this.lineOf) { this.lineOf = of; this.age = 0; this.line = { text: "", hands: false, t: 0, gone: 0 }; this.true_ = { text: "", t: 0 }; }
    this.deeds = this.eyes.at(n, f); const all = truths(n, this.deeds), now = all[0] ?? "", w = this.true_, else_ = this.told!.now; if (now !== w.text) this.true_ = { text: now, t: 0 }; else w.t += dt;
    const l = this.line, holds = l.hands && (all.includes(l.text) || (l.text === WHEELS && n.part === "wheels" && n.going /* he goes for the next one */)), ripe = now !== "" && this.true_.t >= SEEN - 1e-6, put = (text: string, hands: boolean): void => { this.line = { text, hands, t: 0, gone: 0 }; };
    l.t += dt; l.gone = holds ? 0 : l.gone + dt;
    if (!l.text) put(ripe ? now : else_, ripe); else if (n.out === "rolls" || n.out === "parked") { if (l.text !== else_) put(else_, false); }
    else if (l.hands) { if (l.t >= READ && now !== l.text && ripe && !(holds && l.text === WHEELS)) put(now, true); else if (l.t >= READ && l.gone > GONE && !now) put(else_, false); }
    else if (now && (this.age < SEEN /* he has only just come: no word has been read yet */ || l.t >= LEAST && (ripe || else_ !== l.text))) put(now, true); else if (else_ !== l.text && (l.t >= LEAST || n.out) && !now) put(else_, false);
  }
  /** The second line: of what it is, how long it has stood, and how long nothing more is said of a truck because one with that part is there before his eyes (s). */
  private second = { of: "", text: "", t: 0 }; private hush = 0;
  /** Why his car waits is said for as long as it can be read, also when the plant has got further meanwhile; and nothing of a truck when it stands before him or men have the part already (D305). */
  private because(n: Need, f: StageFrame, dt: number): void {
    const t = this.told!, of = `${n.unit} ${n.part} ${n.going}`, s = this.second; if (f.trucks.some((k) => k.load && k.component === n.part && Math.hypot(k.x - n.x, k.z - n.z) < 5) || f.men.some((m) => m.carrying === n.part && Math.hypot(m.x - n.x, m.z - n.z) < 5)) this.hush = READ; else this.hush = Math.max(0, this.hush - dt);
    const hands = this.line.hands || !!this.true_.text /* hands are seen, though the first line does not tell of them yet: then it is not said for a moment that no men are there */, held = f.men.some((m) => m.carrying === n.part && Math.hypot(m.x - n.x, m.z - n.z) < 6); // the part itself is just being laid down beside his car: "next" is said of it again when it lies there
    const said = this.hush && /truck/.test(t.next) ? "" : hands ? t.next.replace(MEN, "").replace(this.line.hands ? GOES : MEN, "") /* that it goes on now is left out only once the first line tells of it: else both were empty */ : t.next, now = held && n.year === "1913" ? said.replace(/ ?Next: .*$/, "") : said; s.t += dt; if (now !== s.text && (of !== s.of || !now || !s.text || (this.hush && /truck/.test(s.text)) || (hands && MEN.test(s.text)) || s.t >= LEAST || !/ (truck|men) /.test(s.text))) this.second = { of, text: now, t: 0 };
  }
  /** What is always true of his car, put right by the picture: whether it moves, whether hands are on it, and whether the part that is spoken of is in hands already (D303). */
  private get told(): Told | null {
    const n = this.need; if (!n) return null; const out = n.out, moves = this.still === 0, hands = this.deeds.length > 0 || this.eyes.busy;
    if (out) return tell({ ...n, out: out === "rolls" || out === "parked" || out === "pushed" ? out : out === "line" ? (this.still > RESTS ? "waits" : out) : moves ? (n.year === "1914" ? "line" : "rolls") : out, halts: out === "rolls" && this.still > RESTS ? true : undefined }, hands);
    return tell(this.deeds.some((d) => d.part === spoken(n)) ? { ...n, part: spoken(n), missing: null, going: true } : n, hands);
  }
  /** Lets the clock run until the next thing happens to his car; while hands are on it, until they are done. */
  hurry(): void {
    if (this.run) { this.halt(); return; }
    if (this.ended[this.year]) { if (this.onward) this.h.other?.(); return; }
    const n = this.need, t = this.told; if (!n || !t?.goal) return;
    this.board();
    this.run = { was: n, goal: t.goal, ran: 0, end: -1, at: this.now }; this.saw = this.push = 0;
  }
  /** After the turn: he is with his car of this year at once, at the same place on it, while the picture dissolves. Until 27 December a place on the floor was looked for, and shifted by the metres that the chain of 1914 had
   *  carried the car while hands were on it: he stood 10 to 15 m away at a brick pier (F153). */
  arrive(year: Year, unit: number, f: StageFrame, need: Need): void {
    this.stop(); this.year = year; this.frame = f; this.own[year] = unit; this.ended[year] = need.out === "parked"; this.need = need; this.missingFor = 0;
    this.sit(need, 0);
  }

  /** Before the frame is made. `still`: something else has the camera or the clock (ride, guided walk, change of year). */
  advance(dt: number, still: boolean, paused: boolean): void {
    if (still && this.run) this.halt();
    if (this.shade < 1) { this.shade = Math.min(1, this.shade + dt / DISSOLVE); this.h.reveal(this.shade); }
    if (this.down) { const n = this.need, v = this.h.visitor; v.led(this.down.advance(dt, n && [n.x, 0.75, n.z])); if (this.down.done) { this.down = null; v.led(null); v.steady = v.lingers = false; } }
    const r = this.run; if (r) {
      const n = this.need, now = this.now, left = this.left; r.ran += Math.max(0, now - r.at); r.at = now;
      if (r.end < 0 && (reached(r.goal, r.was, n) || (left === null && r.ran > (n?.part === "out" ? 2 : 1) * PATIENCE))) r.end = 0;
      if (r.end >= 0) r.end += dt;
      if (n?.year === "1913" && n.out === "rolls" && r.goal === "outside" && this.h.leave && this.shade >= 1 && !this.later) {
        this.push += dt; if (toDoor(n) > TO_GO && (this.push > PUSHED || (this.push > LEASTS && foul(this.frame!, n.unit).deep > -CLOSER))) { this.h.hold(); this.shade = 0; this.later = SIGN; this.rate = 1; this.h.sign("later"); r.at = Infinity; /* what is left out is not time he has waited */ this.h.leave(n.unit); return; }
      }
      const moves = !!n && (n.out === "rolls" || n.out === "hands" || n.out === "pushed"), held = this.deeds.some((d) => d.part && d.does !== "fix") || !!n && n.going && n.place === "hands", job = held || !!n && !n.missing && n.soon !== null && n.soon < SOON + 1 && !n.busy; this.saw = held ? this.saw + dt : 0;
      const goal = r.end >= 0 || this.shade < 1 ? 1 : moves ? (n.year === "1913" && this.h.leave ? HANDS : MOVES) : held && this.saw < LOOK ? HANDS : job ? BRISK : Math.min(this.deeds.length || this.eyes.busy ? WORK : n?.year === "1914" && (n.part === "water" || n.out === "line") ? EMPTY : WAIT, left === null ? EMPTY : Math.max(HANDS, (left - SOON + 1) / SOFT));
      this.rate = paused ? 1 : goal < this.rate ? Math.max(goal, this.rate * Math.exp(-dt / SLOWER)) : Math.min(goal, this.rate * Math.exp(dt / FASTER));
      this.later = Math.max(0, this.later - dt); this.h.sign(this.later ? "later" : this.rate > 1.6 ? `${Math.round(this.rate)}x` : "");
      if (r.end >= UP || (r.end >= 0 && this.rate <= 1.01)) this.halt();
    }
    if (!paused) this.behind += dt * (this.rate - 1);
  }
  /** Second of the plant in the last picture. */
  private get now(): number { return (this.frame?.t ?? 0) / 1000; }
  /** Seconds of the plant until what he waits for, null when nobody knows. */
  private get left(): number | null { const n = this.need, g = this.run?.goal; return !n || n.soon === null ? null : (g === "on" && (!n.going || n.finish)) || (g === "away" && n.part === "out") ? n.soon : null; }
  /** Steps of the choreography while time runs fast (s, Director.finest); 0: one a picture. */
  get finest(): number { return this.rate > WAIT + 1 ? LONGER : this.rate > 1 ? FINEST : 0; }
  /** With the frame that is about to be shown. */
  update(f: StageFrame, dt: number, still: boolean): void {
    if (f.year !== this.year) { this.stop(); this.need = null; this.missingFor = 0; }
    this.year = f.year; this.frame = f;
    const u = this.own[f.year]; const q = u === null ? null : this.h.about(u); this.missingFor = u !== null && !q ? this.missingFor + dt : 0; if (q || u === null || this.missingFor > 1) this.need = q; // for a moment nobody has it: it changes from the chain's hands to the driver's
    const v = this.h.visitor, c = this.h.camera, d = c.getWorldDirection(new THREE.Vector3()); this.seen = still ? null : (aims(v) ? looked(f.cars, [v.x, v.y, v.z], [d.x, d.y, d.z]) : null) ?? (u === null || this.lost ? nearest(f.year, f.cars, [v.x, v.y, v.z], [d.x, d.y, d.z]) : null);
    const n = this.need; if (n && f.t !== this.was.t) { this.still = Math.hypot(n.x - this.was.x, n.z - this.was.z) > 1e-4 ? 0 : this.still + dt; this.was = { x: n.x, z: n.z, t: f.t }; } if (!n) { if (this.on) this.stop(); return; } if (still) { if (this.on) this.sit(n, dt); return; }
    if (n.out === "parked") this.ended[n.year] = true;
    if (this.on) {
      if (n.part === "out" && !this.ended[n.year] && n.x > HALL.door.x + OUTSIDE) { this.on = false; this.ended[n.year] = true; const p = this.pose(); this.down = new Down(p, FAREWELL, Math.hypot(p[0] - FAREWELL[0], p[2] - FAREWELL[1]) / PACE, true); this.halt(); /* at the pace of life, that he may look after it */ }
      else this.sit(n, dt);
    }
    this.listen(n, f, dt); this.because(n, f, dt);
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
  /** A car at its beginning and in the light, the one that gets its next part soonest and lies nearest. */
  private anew(): void {
    const f = this.frame, v = this.h.visitor; if (!f) return; let best = -1, least = Infinity;
    for (const c of f.cars) { const n = c.id === this.own[this.year] ? null : this.h.about(c.id), cost = n && price(n, v.x, v.z); if (cost !== null && cost < least) { least = cost; best = c.id; } }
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
    const o = this.offer, n = this.need, car = !o ? "" : o.do === "go" ? "To my car" : o.do === "new" ? (this.own[this.year] === null ? "Take me to a car" : "Follow a new car") : "Stay with this car";
    if (this.ended[this.year]) return { now: `Your car of ${this.year} is finished.`, next: this.sum, car, run: this.onward, label: "", own: n ? "your car" : "" };
    if (!n) return { now: this.lost ? "Your car has left the hall." : this.own[this.year] === null && o ? "Pick one car and see what it waits for." : "", next: "", car, run: "", label: "", own: "" };
    const t = this.told!;
    return { now: (this.lineOf === `${n.year} ${n.unit}` && this.line.text) || t.now, next: this.lineOf === `${n.year} ${n.unit}` ? this.second.text : t.next, car, run: this.run ? "Stop here" : t.until ? `Let time run ${t.until}` : "", label: t.part, own: t.car };
  }
}

/** Where the thing itself is, for its mark: the middle of what lies there. */
export const pointOf = (n: Need): P3 => (n.place === "table" ? [n.at[0], n.at[1] + 0.35, n.at[2]] : n.at);
/** Farther off (m) a mark stands on posts and backs. Estimate. */
const CLOSE = 5.5;
/** Does the thing itself lie there to be seen? A mark on the place where a part will come from, or on the man who will bring it, pointed at bystanders and at other parts (F156): only what comes on its truck in 1913 or lies on the table of 1914 has one. Not what lies on the
 *  floor of 1913: as long as nobody unloads the trucks it is not drawn before hands reach for it (cars/plant.ts), and the mark pointed at the bare floor (D304). */
export const lies = (n: Need): boolean => !n.going && !n.finish && n.part !== "out" && n.part !== "small_parts" /* irons and pans, strewn about */ && (n.place === "truck" || n.place === "table");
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
