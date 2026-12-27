// The change of year at the visitor's own place. Not a film of a rebuilding, but a cut in slow steps: the old
// year comes to rest, its men go, stands and cars give way to the other year's plant, cars arrive, men arrive,
// and the clock takes up again. Driven by the frame's dt alone, so a capture shows what a visitor sees.
//
// The sound turns with the plant (audio/engine.ts turn()): silence at once, the three chains take up their
// slack 0.2, 0.35 and 0.5 s later, the hall opens after 0.4 s. The wave of the new plant runs in that time.

import type { ManPose, StageFrame, Year } from "../contract";
import { hash01 } from "../../src/instances";

export interface Stagehand {
  /** Keeps the picture shown last. */
  hold(): void;
  /** Shares of the new picture: `amount` 0..1, `far` how much later the end of the hall turns than the visitor's feet. */
  reveal(amount: number, far: number): void;
  release(): void;
  turn(y: Year): void;
}
interface Step { at: number; do?: "men" | "turn" | "cars" | "all" | "leave" | "come"; over: number; far: number }

/** Seconds. The first time in full; whoever goes back and forth to compare gets the short one. */
const REST = 1.0, WAKE = 1.1;
// Each step runs down the hall as a wave: at any one place it takes over / (far + 1), about a fifth of a second, so that no
// man and no car is seen half there.
const FULL: Step[] = [
  { at: REST, do: "men", over: 0.9, far: 4 },
  { at: 2.05, do: "turn", over: 1.9, far: 7 },
  { at: 4.1, do: "cars", over: 1.1, far: 5 },
  { at: 5.35, do: "all", over: 0.95, far: 4 },
];
/**
 * On the ride. Time does not stop: the men and cars of 1913 go one after the other, from the visitor's feet to the end of the hall, each
 * at once and in the middle of what he does, so that nobody freezes and nobody is seen half there. Only the empty hall goes over into
 * the empty hall of 1914 with its line; and that into the hall at work, as one wave from the visitor's feet on that takes a quarter of a
 * second at any one place: the first he sees of the men of 1914 is that they stand at their places (F113). Nobody walks up, nobody pops in.
 */
const RIDDEN: Step[] = [
  { at: 0, do: "leave", over: 1.0, far: 0 },
  { at: 1.15, do: "turn", over: 1.2, far: 5 },
  { at: 2.45, do: "all", over: 1.1, far: 3 },
];
/** With a car of his own: the same, but in the empty hall of the other year he goes to the car where the same step is done. The turn waits for the plant to be there (`gate`); how long the way takes is told after it (`way`). */
const kept = (far: number): Step[] => [{ at: 0, do: "leave", over: 1.0, far: 0 }, { at: 1.1, do: "turn", over: 1.0, far }, { at: Infinity, do: "come", over: 1.8, far: 0 }];
/** Seconds in which that wave runs down the hall. With a car of his own the men beside him do not stand there all at once: they walk down the line towards him to their places, so far (m), in so long (s) with the last part to come to a stand, each up to so much later than the next (s). Staging, estimates. */
const WAVE = 0.7, WALK = { far: 1.9, secs: 1.55, stop: 0.6, late: 0.1 } as const;
/** Who walks: whoever waits so near ahead of him (m) and so near beside his way (m). */
const NEAR = 7, BESIDE = 1.6;
/** How far down the hall such a wave is at a share of its time (m): to the eye it runs evenly. */
const front = (q: number): number => (q <= 0 ? -Infinity : q >= 1 ? Infinity : 2 * 75 ** q);
/** The men come so much later than the cars (share of the wave). */
const AFTER = 0.35;
const SHORT: Step[] = [{ at: 0, do: "turn", over: 1.1, far: 2.2 }];
/**
 * The free walk (F139): the other year comes with its men and cars at once, in one wave down the hall that takes a quarter of a second at any one place, so that nobody is
 * seen half there for longer. Before, the hall stood empty for 3 to 5 s. The first time the few words over the picture get their time before the page takes up its panel again.
 */
const WHOLE: Step[] = [{ at: 0.35, do: "turn", over: 1.7, far: 6 }], TAIL = 2.4;
/** With a car of his own: the old year goes on in front of him until the other plant is there; then one dissolve to his car in the other year, at work. No way through the hall: it led through beams and columns. */
const ACROSS: Step[] = [{ at: 0.02, do: "turn", over: 0.9, far: 0 }];
/** The clock never stands quite still: a speed of nought has no meaning for the modules. */
const CREEP = 0.02;
const ease = (x: number) => { const q = Math.max(0, Math.min(1, x)); return q * q * (3 - 2 * q); };

const arrives = (m: ManPose, x: number, z: number): boolean => m.action === "wait" && !m.handling && z - m.z > 0 && z - m.z < NEAR && Math.abs(m.x - x) < BESIDE;
/** A man on his way to his place from further down the line (north), `t` seconds after the first men of the year come; nobody before he sets off. */
function arriving(m: ManPose, t: number): ManPose[] {
  const s = t - 0.15 - WALK.late * hash01(Number(/\d+/.exec(m.id)?.[0] ?? 0), 14, 3), { far, secs, stop } = WALK, v = far / (secs - stop / 2), left = secs - s;
  if (s < 0) return [];
  if (left <= 0) return [m];
  const way = left > stop ? v * (left - stop / 2) : (v * left * left) / (2 * stop), turn = Math.max(0, 1 - left / stop);
  return [{ ...m, z: m.z - way, heading: Math.atan2(Math.sin(m.heading), Math.cos(m.heading)) * turn * turn * (3 - 2 * turn), action: "walk", speed: left > stop ? v : (v * left) / stop, posture: undefined, place: undefined, target: null, op: null }];
}

export class Change {
  private t = -1;
  private to: Year = "1913";
  private steps: Step[] = FULL;
  private next = 0;
  private men = true; private cars = true;
  private readonly known = new Set<Year>();
  private readonly keeps = new Set<Step[]>();
  /** While true the hall stands empty and the turn waits. */
  gate = false;
  constructor(private readonly hand: Stagehand) {}
  private get whole(): boolean { return this.steps === WHOLE || this.steps === ACROSS; }
  private get walked(): boolean { return this.steps === RIDDEN || this.keeps.has(this.steps); }

  get running(): boolean { return this.t >= 0; }
  /** Seconds since the key, -1 when nothing changes. */
  get time(): number { return this.t; }
  /** The visitor stands while the hall changes: the held picture follows his head, not his feet. */
  get rooted(): boolean { return this.running && this.steps !== ACROSS && !this.keeps.has(this.steps) && this.steps[0].do !== undefined && this.next > 0 && this.t < this.last.at + this.last.over * 0.7; }
  private get last(): Step { return this.steps[this.steps.length - 1]; }
  /** The hall is still changing: keys must wait. */
  get turning(): boolean { return this.running && !(this.whole && this.next > 0 && this.t >= this.last.at + this.last.over); }
  private get end(): number { return this.steps === WHOLE ? this.last.at + this.last.over + TAIL : this.steps === FULL ? this.last.at + 0.5 + WAKE : this.last.at + this.last.over; }

  start(to: Year, brief = false, ridden = false): void {
    if (this.running) { if (!this.gate) this.finish(); return; } // the key again: enough of it; not while the other plant is being got ready
    this.keeps.clear(); this.steps = brief || (!ridden && this.known.has(to)) ? SHORT : ridden ? RIDDEN : FULL;
    this.known.add(to);
    this.to = to; this.t = 0; this.next = 0;
  }
  /** The change that keeps the step of his car. */
  keep(to: Year): void { this.steps = kept(5); this.keeps.clear(); this.keeps.add(this.steps); this.known.add(to); this.to = to; this.t = 0; this.next = 0; this.gate = true; }
  /** The key of the free walk without a car of his own. */
  plain(to: Year, brief = false): void { if (this.running) return this.start(to); if (brief || this.known.has(to)) return this.start(to, true); this.begin(to, WHOLE); }
  /** The key of the free walk with a car of his own; the turn waits for the gate. */
  across(to: Year): void { this.begin(to, ACROSS); this.gate = true; }
  private begin(to: Year, steps: Step[]): void { this.keeps.clear(); this.steps = steps; this.known.add(to); this.to = to; this.t = 0; this.next = 0; }
  /** Told in the turn: so long until the men and cars may come (s). */
  way(secs: number): void { this.steps[2].at = this.t + Math.max(1.05, secs); }
  /** From the turn until the men come the clock of the new plant stands: his way must not cost him the step. */
  private get stands(): boolean { return this.keeps.has(this.steps) && this.next === 2; }
  /** Straight to the end, at once. */
  private finish(): void {
    const turned = this.steps.slice(0, this.next).some((s) => s.do === "turn");
    this.hand.hold();
    if (!turned) this.hand.turn(this.to);
    this.men = this.cars = true;
    this.steps = [{ at: 0, over: 0.45, far: 0 }]; this.next = 1; this.t = 0;
  }
  /** Moves on; call before the frame is made. */
  advance(dt: number): void {
    if (!this.running) return;
    this.t += dt; if (this.gate && this.keeps.has(this.steps) && this.next === 1) this.t = Math.min(this.t, this.steps[1].at - 0.02); if (this.gate && this.steps === ACROSS) this.t = 0;
    while (this.next < this.steps.length && this.t >= this.steps[this.next].at) {
      const s = this.steps[this.next++];
      if (s.do !== "leave" && s.do !== "come") this.hand.hold();
      if (s.do === "men") this.men = false;
      if (s.do === "turn") { this.hand.turn(this.to); this.men = this.cars = this.steps === SHORT || this.whole; if (this.keeps.has(this.steps) && this.steps[2].at === Infinity) this.way(0); }
      if (s.do === "cars") this.cars = true;
      if (s.do === "all" || s.do === "come") this.men = this.cars = true;
    }
    if (this.next) { const s = this.steps[this.next - 1]; if (s.do !== "leave" && s.do !== "come") this.hand.reveal(Math.min(1, (this.t - s.at) / s.over), s.far); }
    if (this.t >= this.end) { this.t = -1; this.hand.release(); }
  }
  /** Factor on the plant's clock. */
  get pace(): number {
    if (this.stands) return CREEP;
    if (!this.running || this.steps !== FULL) return 1;
    const down = 1 - ease(this.t / this.steps[0].at), up = ease((this.t - this.last.at - 0.5) / WAKE);
    return CREEP + (1 - CREEP) * Math.max(down, up);
  }
  /** The frame as this moment shows it, to a visitor at this place. */
  view(f: StageFrame, z = 0, x?: number): StageFrame {
    const s = this.steps[this.next - 1]; if (this.running && s && s.do !== "all" && this.walked) {
      const come = s.do === "come", q = (this.t - s.at) / (come ? WAVE : s.over), seen = (k: number) => { const to = front(k); return (o: { z: number }) => s.do !== "turn" && z - o.z < to === come; };
      const thing = seen(come ? q * (1 + AFTER) : q), man = seen(come ? q * (1 + AFTER) - AFTER : q);
      const men = come && x !== undefined ? f.men.flatMap((m) => (arrives(m, x, z) ? arriving(m, this.t - s.at) : man(m) ? [m] : [])) : f.men.filter(man);
      return { ...f, men, cars: f.cars.filter(thing), trucks: f.trucks.filter(thing), piles: f.piles.filter(thing), events: q > 1 || s.do === "turn" ? [] : f.events };
    }
    if (this.men && this.cars) return f;
    const none: never[] = [];
    return { ...f, men: this.men ? f.men : none, cars: this.cars ? f.cars : none, trucks: this.cars ? f.trucks : none, piles: this.cars ? f.piles : none, events: none };
  }
}
