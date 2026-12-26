// The change of year at the visitor's own place. Not a film of a rebuilding, but a cut in slow steps: the old
// year comes to rest, its men go, stands and cars give way to the other year's plant, cars arrive, men arrive,
// and the clock takes up again. Driven by the frame's dt alone, so a capture shows what a visitor sees.
//
// The sound turns with the plant (audio/engine.ts turn()): silence at once, the three chains take up their
// slack 0.2, 0.35 and 0.5 s later, the hall opens after 0.4 s. The wave of the new plant runs in that time.

import type { StageFrame, Year } from "../contract";

export interface Stagehand {
  /** Keeps the picture shown last. */
  hold(): void;
  /** Shares of the new picture: `amount` 0..1, `far` how much later the end of the hall turns than the visitor's feet. */
  reveal(amount: number, far: number): void;
  release(): void;
  turn(y: Year): void;
}
interface Step { at: number; do?: "men" | "turn" | "cars" | "all"; over: number; far: number }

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
/** On the ride: the same steps closer together, so that the empty track of the new year does not stand there for long. */
const SWIFT: Step[] = [
  { at: 0.8, do: "men", over: 0.7, far: 4 },
  { at: 1.55, do: "turn", over: 1.3, far: 7 },
  { at: 2.9, do: "cars", over: 0.8, far: 5 },
  { at: 3.75, do: "all", over: 0.7, far: 4 },
];
const SHORT: Step[] = [{ at: 0, do: "turn", over: 1.1, far: 2.2 }];
/** The clock never stands quite still: a speed of nought has no meaning for the modules. */
const CREEP = 0.02;
const ease = (x: number) => { const q = Math.max(0, Math.min(1, x)); return q * q * (3 - 2 * q); };

export class Change {
  private t = -1;
  private to: Year = "1913";
  private steps: Step[] = FULL;
  private next = 0;
  private men = true; private cars = true;
  private readonly known = new Set<Year>();
  constructor(private readonly hand: Stagehand) {}

  get running(): boolean { return this.t >= 0; }
  /** Seconds since the key, -1 when nothing changes. */
  get time(): number { return this.t; }
  /** The visitor stands while the hall changes: the held picture follows his head, not his feet. */
  get rooted(): boolean { return this.running && this.steps[0].do !== undefined && this.next > 0 && this.t < this.last.at + this.last.over * 0.7; }
  private get last(): Step { return this.steps[this.steps.length - 1]; }
  private get end(): number { return this.steps === FULL || this.steps === SWIFT ? this.last.at + 0.5 + WAKE : this.last.at + this.last.over; }

  start(to: Year, brief = false, swift = false): void {
    if (this.running) { this.finish(); return; } // the key again: enough of it
    this.steps = brief || (!swift && this.known.has(to)) ? SHORT : swift ? SWIFT : FULL;
    this.known.add(to);
    this.to = to; this.t = 0; this.next = 0;
  }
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
    this.t += dt;
    while (this.next < this.steps.length && this.t >= this.steps[this.next].at) {
      const s = this.steps[this.next++];
      this.hand.hold();
      if (s.do === "men") this.men = false;
      if (s.do === "turn") { this.hand.turn(this.to); this.men = this.cars = this.steps === SHORT; }
      if (s.do === "cars") this.cars = true;
      if (s.do === "all") this.men = this.cars = true;
    }
    if (this.next) { const s = this.steps[this.next - 1]; this.hand.reveal(Math.min(1, (this.t - s.at) / s.over), s.far); }
    if (this.t >= this.end) { this.t = -1; this.hand.release(); }
  }
  /** Factor on the plant's clock. */
  get pace(): number {
    if (!this.running || (this.steps !== FULL && this.steps !== SWIFT)) return 1;
    const down = 1 - ease(this.t / this.steps[0].at), up = ease((this.t - this.last.at - 0.5) / WAKE);
    return CREEP + (1 - CREEP) * Math.max(down, up);
  }
  /** The frame as this moment shows it. */
  view(f: StageFrame): StageFrame {
    if (this.men && this.cars) return f;
    const none: never[] = [];
    return { ...f, men: this.men ? f.men : none, cars: this.cars ? f.cars : none, trucks: this.cars ? f.trucks : none, piles: this.cars ? f.piles : none, events: none };
  }
}
