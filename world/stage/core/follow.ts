// The free walk with one car: the visitor makes a car his own, finds it again from anywhere in the hall, reads what stands in front of it now, goes along with
// the part that comes next, and lets the clock run to the next thing that happens to it. What is said about the car comes from need.ts; here is only who sees
// what, and where the camera goes. No numbers are shown: no counts, times or distances (D253, brief section 5).

import * as THREE from "three/webgpu";
import type { CarPose, StageFrame, WalkBlocker, Year } from "../contract";
import { Supply } from "../cars/supply";
import type { Visitor } from "./controls";
import { Along, Journey, placeFor, towards, type P2, type P3 } from "./journey";
import { label, stepOf, tell, type Need, type PartId, type StepKey } from "./need";
import { local, START } from "./plan";
import type { Pose } from "./ride";

export interface FollowHand {
  visitor: Visitor; camera: THREE.PerspectiveCamera;
  about(unit: number): Need | null; blockers(): readonly WalkBlocker[];
  /** Another place of the camera under a dissolve: keeps the picture shown last, and its share of the new one. */
  hold(): void; reveal(a: number): void;
  /** So many seconds of the plant left out, unseen. */
  skip(seconds: number): void;
  sign(text: string): void;
}
/** Times as fast as life while he lets it run (as on the ride); when it slows down again: so many seconds of the plant before the men's hands are on the part, and how gently (s). Estimates. */
const FAST = 20, /** and while he goes along with a truck */ BRISK = 4, SOON = 2.5, SOFT = 0.34, UP = 0.5;
/** Waiting longer than this (s of the plant) is left out, up to so long before; and the longest run when the plant has not decided when. */
const LONG = 150, BEFORE = 45, PATIENCE = 420;
/** How far he may be from a car to make it his own (m), how near his car counts as at hand, and from where the way to a goal is cut short. */
const REACH = 26, HAND = 5.8, CUT = 42, SHORT = 17, DISSOLVE = 0.45;
const S = 0.5; // how long a mark takes to come and go (s)

const rack = (n: Need): P3 | undefined => (n.place === "table" ? n.at : undefined);
/** Posts of the three platforms, a pair 0.86 m either side of the middle (cars/supply.ts, cars/plant.py bridge_post). */
const POSTS: P2[] = Supply.fixed().filter(([id]) => id === "bridge_post").flatMap(([, m]) => [-0.86, 0.86].map((d): P2 => [m.elements[12], m.elements[14] + d]));
const posts = (n: Need): P2[] => (n.year === "1914" ? POSTS : []);
/** What the visitor sees as one moment in the story of his car; it is over when this changes. */
const moment = (n: Need | null): string => (!n ? "gone" : n.year === "1914" ? `${n.part}|${n.going}` : `${n.part}|${n.going}|${n.missing ?? ""}|${n.crew}|${n.going ? "" : /stock|called|loading/.test(n.place) ? "stock" : n.place}`);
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
  private journey: Journey | null = null; private along: Along | null = null; private withPart: PartId | null = null; private stood: [number, number] = [0, 0]; private shade = 1;
  private run: { was: string; t: number; ran: number; end: number } | null = null; private signed = 0; private skipped = false;
  /** Part put on last and seconds since then: the year may still be changed at that step. */
  private just: { part: PartId; ago: number } | null = null; private missingFor = 0;
  /** `gentle`: whoever asked his computer for less motion is set down there under a dissolve. */
  constructor(private readonly h: FollowHand, private readonly gentle = false) {}

  get leading(): boolean { return this.journey !== null || this.along !== null; }
  get running(): boolean { return this.run !== null; }
  get mode(): string { return this.journey ? "going" : this.along ? "along" : this.withPart ? "with the part" : "free"; }
  adopt(unit: number, year: Year = this.year): void { this.stop(); this.own[year] = unit; this.just = null; this.missingFor = 0; if (year === this.year) this.need = this.h.about(unit); }
  /** Nothing takes him along any more; what is his stays his. */
  free(): void { if (this.leading) this.h.visitor.led(null); this.journey = this.along = null; this.withPart = null; if (this.shade < 1) { this.shade = 1; this.h.reveal(1); } }
  stop(): void { this.free(); this.halt(); }
  private halt(): void { if (this.run) { this.run = null; this.h.sign(""); this.signed = 0; } this.rate = 1; }

  /** The step the change of year keeps: what is being done to his car, was done a moment ago, or comes next. */
  get step(): StepKey | null { const n = this.need; return !n ? null : this.just && this.just.ago < 14 && !n.going ? stepOf(this.just.part) : stepOf(n.part); }
  get lastPart(): PartId | null { return this.just?.part ?? null; }
  private pose(): Pose { const v = this.h.visitor; return [v.x, v.y, v.z, v.yaw, v.pitch]; }
  /** Where to look at his car: between it and the part that lies ready beside it. */
  aim(n: Need): P3 { const dx = n.at[0] - n.x, dz = n.at[2] - n.z, d = Math.hypot(dx, dz), k = d > 5.5 || d < 0.1 ? 0 : 0.4; return [n.x + dx * k, 0.62 + n.y * 0.5, n.z + dz * k]; }
  /** The way there on foot over the heads of the men; a long one is cut in the middle. */
  private travel(to: P3, aim: P3, low = false, wait = 0): number {
    let from = this.pose(); const d = Math.hypot(to[0] - from[0], to[2] - from[2]);
    this.h.visitor.fly = false;
    if (this.gentle) { this.h.hold(); if (!wait) this.shade = 0; const [yaw, pitch] = towards(to[0], to[1], to[2], aim); from = [...to, yaw, pitch]; }
    else if (d > CUT) {
      const ux = (from[0] - to[0]) / d, uz = (from[2] - to[2]) / d, x = Math.max(1, Math.abs(ux)) * ux; this.h.hold(); if (!wait) this.shade = 0; // in the change of year its own dissolve does it
      const y = low ? START.eye : 2.6, px = to[0] + x * 2.4, pz = to[2] + Math.sign(uz || 1) * SHORT; from = [px, y, pz, Math.atan2(-(aim[0] - px), -(aim[2] - pz)), -0.1];
    }
    this.journey = new Journey(from, to, aim, low, wait); this.h.visitor.led(this.journey.advance(0)); return this.journey.secs + wait;
  }
  toCar(): void {
    const n = this.need, f = this.frame; if (!n || !f) return; this.free();
    const aim = this.aim(n); this.put = this.travelled(placeFor(aim, f, this.h.blockers(), { dist: this.year === "1914" ? 3.0 : 3.7, unit: n.unit, along: n.heading, rack: rack(n), posts: posts(n), from: [this.h.visitor.x, this.h.visitor.z] }), aim);
  }
  private put: P3 | null = null;
  private travelled(to: P3, aim: P3): P3 { this.travel(to, aim); return to; }
  /** A moment before the hands are on the part: when somebody has come between, he steps aside; not when he has walked off himself. */
  private better(): void {
    const n = this.need, f = this.frame, p = this.put, v = this.h.visitor; if (!n || !f || !p || this.leading || this.withPart || Math.hypot(p[0] - v.x, p[2] - v.z) > 0.15) return;
    const aim = this.aim(n), to = placeFor(aim, f, this.h.blockers(), { dist: this.year === "1914" ? 3.0 : 3.7, unit: n.unit, along: n.heading, rack: rack(n), posts: posts(n), from: [v.x, v.z] }); if (Math.hypot(to[0] - v.x, to[2] - v.z) > 0.6) this.put = this.travelled(to, aim);
  }
  /** To the part that comes next, and with it when it goes. 1914: ahead to the men who will put it on, for there the car comes to the part. */
  toPart(): void {
    const n = this.need, f = this.frame; if (!n || !f || n.part === "out") return; this.free(); this.withPart = n.missing ?? n.part;
    if (n.place === "truck" && Math.hypot(n.at[0] - this.h.visitor.x, n.at[2] - this.h.visitor.z) < 9) { this.along = new Along(this.pose()); return; }
    this.stood = [n.at[0], n.at[2]];
    const aim: P3 = n.year === "1914" ? this.place(n) : [n.at[0], 0.7, n.at[2]];
    this.travel(placeFor(aim, f, this.h.blockers(), { dist: n.year === "1914" ? 3.9 : 3.3, rack: rack(n), posts: posts(n), from: [this.h.visitor.x, this.h.visitor.z] }), aim);
  }
  /** 1914: the spot of the line where the next men stand. */
  private place(n: Need): P3 { const m = this.frame!.men.filter((q) => n.fit.includes(q.id)), z = m.length ? m.reduce((a, q) => a + q.z, 0) / m.length : n.at[2]; return [n.x + (n.at[0] - n.x) * 0.25, 0.8, z]; }
  /** Lets the clock run until the next thing happens to his car. */
  hurry(): void {
    if (this.run) { this.halt(); return; }
    const n = this.need; if (!n || !tell(n).until || (n.soon !== null && n.soon < SOON + 1)) return;
    if (n.year === "1914" && !this.withPart && n.part !== "out") this.toPart();
    this.run = { was: moment(n), t: 0, ran: 0, end: -1 }; this.skipped = false;
  }
  /** After the turn: the car of this year at which the same step comes, and the way to it through the empty hall; seconds it takes. */
  arrive(year: Year, unit: number, f: StageFrame, need: Need): number {
    this.stop(); this.year = year; this.frame = f; this.own[year] = unit; this.need = need; this.just = null; this.missingFor = 0;
    const aim = this.aim(need); return this.travel(this.put = placeFor(aim, f, this.h.blockers(), { dist: this.year === "1914" ? 3.0 : 3.7, unit, along: need.heading, rack: rack(need), posts: posts(need), from: [this.h.visitor.x, this.h.visitor.z] }), aim, true, 1.0);
  }

  /** Before the frame is made. `still`: something else has the camera or the clock (ride, guided walk, change of year). */
  advance(dt: number, still: boolean, paused: boolean): void {
    if (still && this.run) this.halt();
    if (this.shade < 1) { this.shade = Math.min(1, this.shade + dt / DISSOLVE); this.h.reveal(this.shade); }
    if (this.journey) { this.h.visitor.led(this.journey.advance(dt)); if (this.journey.done) { this.journey = null; this.h.visitor.led(null); } }
    const r = this.run; if (r) {
      const n = this.need, soon = n?.soon ?? null; r.t += dt; r.ran += dt * this.rate;
      if (!this.skipped && !this.journey && this.shade >= 1 && soon !== null && soon > LONG) { this.skipped = true; this.h.hold(); this.shade = 0; this.h.sign("later"); this.signed = 1.6; this.h.skip(soon - BEFORE); return; }
      if (r.end < 0 && (moment(n) !== r.was || (soon !== null && soon < SOON) || r.ran > PATIENCE)) { r.end = 0; this.better(); }
      if (r.end >= 0) r.end += dt;
      const goal = r.end >= 0 ? Math.max(1, FAST * (1 - r.end / UP)) : this.journey || this.shade < 1 ? 1 : soon !== null ? Math.max(1.5, Math.min(FAST, (soon - SOON + 1) / SOFT)) : this.along ? BRISK : FAST;
      this.rate = paused ? 1 : r.end >= 0 ? Math.min(this.rate, goal) : Math.min(goal, this.rate + (FAST * dt) / UP);
      if (this.signed > 0) this.signed -= dt; else this.h.sign(this.rate > 1.6 ? `${Math.max(2, Math.round(this.rate))}x` : "");
      if (r.end >= UP || (r.end >= 0 && this.rate <= 1.01)) this.halt();
    }
    if (!paused) this.behind += dt * (this.rate - 1);
  }
  /** With the frame that is about to be shown. */
  update(f: StageFrame, dt: number, still: boolean): void {
    if (f.year !== this.year) { this.stop(); this.just = null; this.missingFor = 0; }
    this.year = f.year; this.frame = f;
    const u = this.own[f.year], was = this.need; this.need = u === null ? null : this.h.about(u); this.missingFor = u !== null && !this.need ? this.missingFor + dt : 0;
    if (was && this.need && was.unit === this.need.unit && was.going && !(this.need.going && this.need.part === was.part)) this.just = { part: was.part, ago: 0 }; else if (this.just) this.just.ago += dt * Math.min(f.speed, 5);
    const v = this.h.visitor, c = this.h.camera, d = c.getWorldDirection(new THREE.Vector3()); this.seen = still ? null : looked(f.cars, [v.x, v.y, v.z], [d.x, d.y, d.z]) ?? (u === null || this.lost ? nearest(f.cars, [v.x, v.y, v.z], [d.x, d.y, d.z]) : null);
    const n = this.need; if (!n || still) return;
    if (this.withPart && (n.missing ?? n.part) !== this.withPart) { this.withPart = null; if (this.along) { this.along = null; v.led(null); } }
    if (this.withPart && !this.journey && n.year === "1913") {
      if (n.place === "truck" && !this.along) this.along = new Along(this.pose());
      else if (!this.along && n.place !== "stock" && Math.hypot(n.at[0] - this.stood[0], n.at[2] - this.stood[1]) > 1.8) this.toPart(); // the truck stands beside the stock
      if (this.along) {
        const p = dt > 0 ? this.along.advance(Math.min(dt * Math.max(1, this.rate), 0.5), n.at, this.h.blockers()) : this.pose();
        if (!p || n.place !== "truck") { this.along = null; v.led(null); if (n.place !== "truck") { this.withPart = null; this.toCar(); } } else v.led(p);
      }
    }
  }
  /** His car has left the hall, or left the year's sight. */
  get lost(): boolean { return this.own[this.year] !== null && !this.need && this.missingFor > 1; }
  get far(): boolean { const n = this.need, v = this.h.visitor; return !!n && Math.hypot(n.x - v.x, n.z - v.z) > HAND; }
  /** What the car key does now: this car becomes his, or he is taken to his own. */
  get offer(): { do: "adopt"; unit: number } | { do: "go" } | null {
    const own = this.need, s = this.seen, v = this.h.visitor;
    if (own && this.far) return this.journey ? null : { do: "go" };
    return s && s.id !== own?.unit && s.stage !== "driven_off" && Math.hypot(s.x - v.x, s.z - v.z) < (own ? 9 : REACH) ? { do: "adopt", unit: s.id } : null;
  }
  car(): void { const o = this.offer; if (!o) return; if (o.do === "go") this.toCar(); else this.adopt(o.unit); }
  /** A click or a tap at a place of the picture (-1..1); true when a car is there. */
  pick(x: number, y: number): boolean {
    if (!this.frame) return false; const c = this.h.camera, d = new THREE.Vector3(x, y, 0.5).unproject(c).sub(c.position).normalize(), s = looked(this.frame.cars, [c.position.x, c.position.y, c.position.z], [d.x, d.y, d.z]);
    if (!s || s.stage === "driven_off" || s.id === this.own[this.year]) return !!s; this.adopt(s.id); return true;
  }
  /** What the keys do now, in words; "" hides one. */
  words(): { now: string; next: string; car: string; part: string; run: string; label: string } {
    const o = this.offer, n = this.need, car = o ? (o.do === "go" ? "To my car" : n ? "Stay with this car instead" : "Stay with this car") : "";
    if (!n) return { now: this.lost ? "Your car has left the hall. Look at another one." : this.own[this.year] === null && this.seen ? "Pick one car and see what it waits for." : "", next: "", car, part: "", run: "", label: "" };
    const t = tell(n), v = this.h.visitor, p = n.missing ?? n.part, near = n.year === "1914" ? Math.hypot(this.place(n)[0] - v.x, this.place(n)[2] - v.z) < HAND : Math.hypot(n.at[0] - v.x, n.at[2] - v.z) < HAND && n.place !== "truck";
    const go = t.part && !n.going && !near && n.place !== "floor" && !this.withPart ? (n.year === "1914" ? "Ahead to those men" : n.place === "truck" ? `Go with ${n.part === "wheels" || p === "small_parts" ? "them" : "it"}` : `Where ${label(p) === "wheels" || p === "small_parts" ? "they are" : "it is"} now`) : "";
    return { now: t.now, next: t.next, car, part: go, run: this.run ? "Stop here" : t.until && !this.journey && !(n.soon !== null && n.soon < SOON + 1) ? `Let time run ${t.until}` : "", label: t.part };
  }
}

/** The marks over the picture: a ring for his own car, a dot for the part. Beyond the edge of the picture they wait at the edge, so that he knows which way to turn. */
export class Marks {
  private readonly own = mark("own"); private readonly part = mark("part"); private readonly pick = mark("pick"); private a = { own: 0, part: 0, pick: 0 };
  constructor(root: HTMLElement) { root.append(this.pick, this.part, this.own); }
  draw(f: Follow, camera: THREE.PerspectiveCamera, dt: number, W: number, H: number, name: string, none = false): void {
    const n = f.need, o = f.offer, s = f.seen, ease = (k: "own" | "part" | "pick", on: boolean) => (this.a[k] = Math.max(0, Math.min(1, this.a[k] + (on ? dt : -dt) / S)));
    const at = n && n.place === "hands" && n.going ? null : n; // what is in the men's hands needs no mark
    if (none) this.a = { own: 0, part: 0, pick: 0 }; ease("own", !!n); ease("part", !!at && name !== ""); ease("pick", !n && o?.do === "adopt");
    if (n) put(this.own, camera, [n.x, n.y + 1.35, n.z], W, H, "your car", this.a.own * (f.far ? 1 : 0.8)); else this.own.style.opacity = "0";
    if (at && name) put(this.part, camera, [at.at[0], at.at[1] + 0.35, at.at[2]], W, H, name, this.a.part, n && f.far && !f.leading ? 34 : 0); else this.part.style.opacity = "0";
    if (!n && s) put(this.pick, camera, [s.x, s.y + 1.35, s.z], W, H, "", this.a.pick * 0.9); else this.pick.style.opacity = "0";
  }
}
function mark(kind: string): HTMLElement { const e = document.createElement("div"); e.className = `mark ${kind}`; e.append(document.createElement("i"), document.createElement("span")); return e; }
const EDGE = 34, P = new THREE.Vector3();
function put(e: HTMLElement, c: THREE.PerspectiveCamera, at: P3, W: number, H: number, text: string, opacity: number, shift = 0): void {
  P.set(at[0], at[1], at[2]).applyMatrix4(c.matrixWorldInverse); const back = P.z > -0.05, k = 1 / Math.tan((c.fov * Math.PI) / 360); let x = (P.x * k) / c.aspect / Math.max(0.05, Math.abs(P.z)), y = (P.y * k) / Math.max(0.05, Math.abs(P.z));
  const mx = 1 - (2 * EDGE) / W, top = 1 - (2 * 70) / H, low = -1 + (2 * 250) / H, off = back || Math.abs(x) > mx || y > top || y < -mx;
  if (back || Math.abs(x) > mx) { x = Math.sign(P.x || 1) * mx; y = Math.max(low, Math.min(0.25, back ? 0 : y)); } y = Math.max(low - 0.3 * Number(!off), Math.min(top, y));
  const X = ((x + 1) / 2) * W, Y = ((1 - y) / 2) * H + (off ? shift : 0), side = off ? (x > 0.5 ? "right" : x < -0.5 ? "left" : "up") : "";
  e.style.transform = `translate(${X.toFixed(1)}px, ${Y.toFixed(1)}px)`; e.style.opacity = opacity.toFixed(3); if (e.dataset.off !== side) e.dataset.off = side; const s = e.lastElementChild!; if (s.textContent !== text) s.textContent = text;
}
