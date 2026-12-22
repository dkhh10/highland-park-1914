// Holds the frame rate: fewer pixels first, then a coarser haze, in steps too small to see, and back
// again slowly. Judged by the time the GPU needs for our own passes, never by late frames alone: when another program
// keeps the GPU busy, a coarser picture would help nobody.
//
// What makes it calm: it goes down only when frames come late AND our passes are long; a step that did not make the passes
// shorter is given back; a step up that had to be taken back doubles the wait before the next one.

export interface Level { scale: number; settled: number; haze: number; ssr: number; /** GPU time of a frame against level 0 (measured by turns, 1914 start at 1440p, facts_core.md). */ cost: number }
/** Level 0 is where the high tier starts; negative levels are for GPUs with time to spare. */
export const LADDER: readonly Level[] = [
  { scale: 0.67, settled: 1, haze: 1, ssr: 1, cost: 1.15 },
  { scale: 0.61, settled: 1, haze: 1, ssr: 1, cost: 1.08 },
  { scale: 0.55, settled: 1, haze: 1, ssr: 1, cost: 1 },
  { scale: 0.52, settled: 0.95, haze: 1, ssr: 1, cost: 0.944 },
  { scale: 0.5, settled: 0.9, haze: 1, ssr: 1, cost: 0.913 },
  { scale: 0.48, settled: 0.85, haze: 0.8, ssr: 1, cost: 0.879 },
  { scale: 0.46, settled: 0.8, haze: 0.65, ssr: 1, cost: 0.846 },
  { scale: 0.44, settled: 0.75, haze: 0.55, ssr: 1, cost: 0.822 },
  { scale: 0.42, settled: 0.7, haze: 0.5, ssr: 1, cost: 0.787 },
];
export const START_LEVEL = 2;
// Occlusion (0.45 ms) and floor reflections (0.3 ms) stay on at every level: without them the floor changes its tone, and that shows.

/** 60 pictures a second; faster screens get what is left over. */
const FRAME = 1 / 60;
/** GPU milliseconds of our passes: above HIGH they can be the cause of late frames; a step up must stay below ROOM. */
const HIGH = 12.5, ROOM = 14, AIM = 13, EASY = 9.5;
const WINDOW = 90, MIN_SECONDS = 1.2;
const WAIT = 10, LONGEST = 160, SOON = 4;

export interface Sample { dt: number; /** Main thread's work in this frame (s). */ busy: number }
const quantile = (v: number[], f: number) => [...v].sort((a, b) => a - b)[Math.floor((v.length - 1) * f)];

export class Governor {
  level: number;
  /** For the developer's panel: what it saw and did last. */
  note = "";
  private frames: Sample[] = [];
  private gpu: number[] = [];
  private t = 0;
  private quiet = 0; // seconds without need since the last move
  private wait = WAIT;
  private lastUp = -1e9;
  private trial: { from: number; gpu: number } | null = null;
  private deaf = 0; // until then a lower level is known not to help
  constructor(readonly ladder: readonly Level[] = LADDER, start = START_LEVEL, private readonly best = 0) { this.level = start; }

  /** GPU time of our passes in one frame (ms); without a timer in the browser it is never called. */
  measured(ms: number): void { if (ms > 0.5 && ms < 500) this.gpu.push(ms); }
  /** The picture does something out of the ordinary (change of year, first frames): what was seen does not count. */
  forget(): void { this.frames.length = this.gpu.length = 0; }

  /** Call once a frame; true when the level has changed. */
  frame(s: Sample): boolean {
    this.t += s.dt;
    this.frames.push(s);
    if (this.frames.length < WINDOW || this.sum() < MIN_SECONDS) return false;
    const was = this.level;
    this.judge();
    this.forget();
    return this.level !== was;
  }
  private sum(): number { let a = 0; for (const f of this.frames) a += f.dt; return a; }

  private judge(): void {
    const F = this.frames, span = this.sum(), L = this.ladder;
    const late = F.filter((f) => f.dt > FRAME * 1.25).length / F.length, busy = quantile(F.map((f) => f.busy), 0.5);
    // the short frames of the window: what other programs add comes and goes, our own work is in all of them
    const gpu = this.gpu.length >= 4 ? quantile(this.gpu, 0.25) : 0;
    const say = (what: string) => { this.note = `${what}: ${(late * 100).toFixed(0)} % late, GPU ${gpu ? gpu.toFixed(1) : "?"} ms, main ${(busy * 1000).toFixed(1)} ms, level ${this.level - START_LEVEL}`; };

    if (this.trial) {
      const { from, gpu: g0 } = this.trial, hoped = 1 - L[this.level].cost / L[from].cost;
      this.trial = null;
      if (late > 0.15 && g0 && gpu > g0 * (1 - hoped * 0.35)) { // a coarser picture has not made the passes shorter: not ours
        this.level = from; this.deaf = this.t + 45; this.quiet = 0;
        return say("given back");
      }
    }
    const ours = gpu ? gpu > HIGH : busy < FRAME * 0.7;
    if (late > 0.15 && ours && this.t > this.deaf) {
      this.quiet = 0;
      if (this.level === L.length - 1) return say("lowest");
      if (this.t - this.lastUp < 40) this.wait = Math.min(LONGEST, this.wait * 2);
      const from = this.level;
      this.level++;
      // far too much to do: more steps at once, three at most: the reading may hold another program's work
      while (gpu && this.level < Math.min(L.length - 1, from + 3) && gpu * (L[this.level].cost / L[from].cost) > AIM * 1.12) this.level++;
      this.trial = { from, gpu };
      return say("down");
    }
    // late frames while our passes are short come from elsewhere: they must not keep the picture coarse for ever
    const next = gpu && this.level > this.best ? gpu * (L[this.level - 1].cost / L[this.level].cost) : 0;
    this.quiet = late < 0.08 || (next && next < EASY) ? this.quiet + span : 0;
    // with a lot of room it is another program that has pushed us down, and the way back need not take a minute
    if (this.level > this.best && this.quiet > (next && next < EASY && this.wait <= WAIT ? SOON : this.wait) && next < ROOM) {
      this.level--; this.lastUp = this.t; this.quiet = 0;
      return say("up");
    }
    if (this.quiet > 180) this.wait = WAIT;
    say("steady");
  }
}
