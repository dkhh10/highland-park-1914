// Plays the scenes of the guided story one after the other (scene.ts, scenes.ts). It moves with the time of whoever looks, before each picture is made; the page
// (main.ts) asks it where the plant's clock stands, where the eye is and what of the picture is shown.
import type { StageFrame, Year } from "../contract";
import { overlay } from "../core/overlay";
import { FINEST } from "../core/ride";
import { Clock, along, towards, type Pose, type Scene } from "./scene";

export interface StoryHand {
  /** Keeps the picture shown last; then the share of the new one; then done with it. */
  hold(): void; reveal(amount: number): void; release(): void;
  /** Shows the year of this scene, with its plant at the scene's beginning. No picture is made until it is there. */
  place(s: Scene): void;
  words(big: string, small: string, seconds: number): void;
  /** The plant's time, for the clock on the wall of the picture; null: none is shown. */
  time(plant: number | null, rate: number): void;
  over(finished: boolean): void;
}
/** Faster than this the clock is shown. */
const FAST = 1.5;
const soft = (x: number) => { const q = Math.max(0, Math.min(1, x)); return q * q * (3 - 2 * q); };

export class Story {
  /** Scene, seconds in it, seconds since the beginning. */
  i = -1; s = 0; t = 0;
  private readonly clocks: Clock[];
  private emptied = false; private said = false; private through: { from: number; over: number } | null = null; private filled = true; private fading = { at: 0, over: 1 };
  constructor(readonly scenes: readonly Scene[], private readonly hand: StoryHand) { this.clocks = scenes.map((q) => new Clock(q.plant.from, q.plant.pace)); }
  get running(): boolean { return this.i >= 0; }
  get scene(): Scene { return this.scenes[this.i]; }
  get next(): Scene | null { return this.scenes[this.i + 1] ?? null; }
  get plant(): number { return this.clocks[this.i].at(this.s).plant; }
  get rate(): number { return this.clocks[this.i].at(this.s).rate; }
  /** Longest step of the choreography (s of the plant): the faster time runs, the longer, so that a picture takes one or two of them and never ten. */
  get finest(): number { return Math.max(FINEST, this.rate * 0.02); }
  /** Seconds by which hands, which always keep the pace of life, are behind the plant's clock; below nought while the plant is at rest. */
  get behind(): number { return this.plant - this.scene.plant.from - this.s; }
  /** For the sound: seconds until the chains take hold, nought from then on (contract.ts). */
  get slack(): number | undefined { const j = this.scene.jolt; return j === undefined ? undefined : Math.max(0, j - this.s); }

  start(at = 0): void { this.t = 0; overlay.window = 3600; overlay.cars = false; this.go(at); }
  stop(finished = false): void {
    if (!this.running) return;
    this.i = -1; overlay.on = false; overlay.shown = 0; overlay.uShown.value = 0; overlay.window = 600; overlay.cars = true; overlay.kept = null; overlay.uOne.value = 0; overlay.uBold.value = 1;
    this.hand.release(); this.hand.time(null, 1); this.hand.over(finished);
  }
  private go(i: number): void {
    const was = this.running ? this.scene : null; this.i = i; this.s = 0; this.emptied = this.said = false; const q = this.scene; this.filled = !q.fill;
    if (was && q.dissolve) { this.hand.hold(); this.through = { from: 0, over: q.dissolve }; } else { this.through = null; this.hand.release(); }
    if (was?.lines && !q.lines) { overlay.kept = was.year; this.fading = q.linesFade ?? { at: 0, over: 1 }; } else { overlay.kept = null; overlay.on = false; }
    this.hand.place(q);
  }
  /** Moves on; before the picture is made. */
  advance(dt: number): void {
    if (!this.running) return;
    this.t += dt; this.s += dt;
    if (this.s >= this.scene.seconds) { if (!this.next) return this.stop(true); this.go(this.i + 1); }
    const q = this.scene;
    if (q.empty && !this.emptied && this.s >= q.empty.at) { this.emptied = true; this.hand.hold(); this.through = { from: this.s, over: q.empty.over }; }
    if (q.fill && !this.filled && this.s >= q.fill.at) { this.filled = true; this.hand.hold(); this.through = { from: this.s, over: q.fill.over }; }
    if (this.through) { const a = (this.s - this.through.from) / this.through.over; if (a >= 1) { this.through = null; this.hand.release(); } else this.hand.reveal(soft(a)); }
    if (q.words && !this.said && this.s >= q.words.at) { this.said = true; this.hand.words(q.words.big, q.words.small, q.words.secs); }
    this.light(dt);
    this.hand.time(this.rate > FAST ? this.plant : null, this.rate);
  }
  /** Ends a scene in which the visitor goes by himself. */
  done(f: StageFrame, visitor: { x: number; z: number }): void { if (this.running && this.scene.until?.(f, visitor, this.s)) this.s = this.scene.seconds; }
  private light(dt: number): void {
    const l = this.scene.lines, O = overlay;
    if (l && this.s >= l.from) {
      if (!O.on) { O.begin({ one: l.one, gang: l.gang ?? [] }); O.uOne.value = 1; O.uBold.value = 1.6; O.uPart[0].value = 1; }
      O.shown = Math.min(1, O.shown + dt / 1.2); O.uPart[1].value = Math.min(1, Math.max(0, (this.s - l.from) / 1.5)); O.uPart[2].value = soft((this.s - l.all) / 2.5);
    } else if (O.kept) { O.on = false; O.shown = Math.min(1, Math.max(0, 1 - (this.s - this.fading.at) / this.fading.over)); if (O.shown === 0) O.kept = null; }
    O.uShown.value = soft(O.shown);
  }
  /** The eye, for the picture that is about to be made; null: the visitor walks. */
  pose(f: StageFrame): { at: Pose; fov: number } | null {
    const c = this.scene.camera; if (!c) return null; if (typeof c === "function") return c(this.s, f);
    const v = along(c, this.s); return { at: towards(v.slice(0, 3), v.slice(3, 6)), fov: v[6] };
  }
  /** What of the plant is shown. */
  view(f: StageFrame): StageFrame {
    const slack = this.slack, g = slack === undefined ? f : { ...f, slack }; if (!this.emptied && this.filled) return g;
    return { ...g, men: [], cars: [], trucks: [], piles: [], events: [] };
  }
}
export const yearsOf = (scenes: readonly Scene[]): Year[] => [...new Set(scenes.map((s) => s.year))];
