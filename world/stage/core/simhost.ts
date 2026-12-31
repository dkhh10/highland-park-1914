// The two simulations, each in its own worker, warmed up and kept ready (D021: a run opens on the
// line as it stands after one shift). Same worker, same code and same JSON as the scorer.

import { warmupMs, type Layout, type ParamTable, type SimEvent, type ViewState } from "../../../sim/src/index";
import { SimClient, type WorkerLike } from "../../../sim/worker/client";
import type { StageFrame, Year } from "../contract";
import { freeze, thaw, type From, type SeekAway, type Sought, type Wanted } from "./away";
import type { Beats } from "./beat";
import { Director, STAGE_EVENTS } from "./director";
import { ofRecord } from "./record";
import { named } from "./plates";
import { Reel, type Film, type Plate, type Takes, type Word } from "./reel";

const scenarios = import.meta.glob(["../../../sim/scenarios/slice2/chassis_A_sep1913.json", "../../../sim/scenarios/slice2/chassis_B.json"], { eager: true, import: "default" }) as Record<string, { id: string; paramTables: string[] }>;
const tables = import.meta.glob("../../../sim/params/*.json", { eager: true, import: "default" }) as Record<string, ParamTable>;
export const SCENARIO: Record<Year, string> = { "1913": "chassis_A_sep1913", "1914": "chassis_B" };

/** What the simulation of a year is given: its scenario, and its tables with the worker values of record (D253). */
export function inputs(year: Year): { scenario: { id: string; paramTables: string[] }; params: ParamTable[] } {
  const scenario = Object.values(scenarios).find((s) => s.id === SCENARIO[year])!;
  return { scenario, params: ofRecord(scenario.paramTables.map((n) => ({ ...Object.entries(tables).find(([p]) => p.endsWith(`/${n}`))![1], file: n }))) };
}

export const SPEEDS = [1, 2, 5, 15, 60, 300, 1000] as const;
/** Warm-up pieces, only to report progress. */
const CHUNK = 30 * 60 * 1000;

const spawnPlant = (name: string): WorkerLike => new Worker(new URL("./plant.worker.ts", import.meta.url), { type: "module", name }) as unknown as WorkerLike;

/** On beats the states are fetched so far beforehand (ms of the plant), one with every fourth picture, so that a stretch passed over in a moment is there when it is wanted. */
const AHEAD = 60_000;
export class YearSim {
  director!: Director;
  layout!: Layout;
  /** Simulated ms shown now, and the simulated time of the newest state. */
  t = 0;
  viewT = 0;
  origin = 0;
  private client: SimClient;
  private events: SimEvent[] = [];
  private busy = false;
  private newest: ViewState | null = null;
  ready = false;

  private asked = 0;
  private readonly waiting = new Map<number, (r: Sought) => void>();

  constructor(readonly year: Year, private readonly seed = 1, private readonly worker: WorkerLike = spawnPlant(`sim-${year}`)) {
    worker.addEventListener("message", ({ data }) => { const r = data as Sought | Plate | From; if (r.stage === "plate") this.reel?.add(r); else if (r.stage === "from") this.read = r.file; else if (r.stage === "sought") { this.waiting.get(r.id)?.(r); this.waiting.delete(r.id); } });
    this.client = new SimClient(worker);
    this.client.onEvents((e) => { for (const x of e) this.events.push(x); });
  }

  async load(progress: (f: number) => void): Promise<void> {
    const { scenario, params } = inputs(this.year);
    const r = await this.client.load(scenario, params, this.seed, { logRetainMs: 60 * 60 * 1000 });
    this.layout = r.layout;
    const warm = warmupMs(r.shiftMs);
    for (let t = 0; t < warm;) {
      t = Math.min(warm, t + CHUNK);
      await this.client.step(t);
      progress(t / warm);
    }
    await this.client.setEvents({ enabled: true, types: STAGE_EVENTS });
    this.params = params; this.director = new Director(this.year, r.layout, params as never);
    const v = await this.client.view();
    this.t = this.viewT = this.origin = v.t;
    this.director.setView(v, []);
    this.ready = true;
  }

  /** While this is set, and until its end, men move on fixed beats (beat.ts), in live running and in captures alike. */
  get beats(): Beats | null { return this.beat; }
  set beats(b: Beats | null) { if (b === this.beat) return; this.beat = b; if (b) { this.flush(); this.stood = this.viewT; } }
  private beat: Beats | null = null; private states: { v: ViewState; e: SimEvent[] }[] = [];
  private flush(): void { this.feed(Infinity); }
  /** Hands on the states fetched beforehand, up to the first one that is not before t: none comes sooner than its time, also when the beats are left early. */
  private feed(t: number): void { while (this.states.length && this.stood < t) { const s = this.states.shift()!; this.stood = s.v.t; this.director.setView(s.v, s.e); } }
  /** The same off the beats, where time may run sixty times as fast as life: only the last of the states that are due, with what happened up to it. One by one a picture had to take up to twelve of them, and the longer that took, the more the next one had. */
  private skip(t: number): void { let v: ViewState | null = null; const e: SimEvent[] = []; while (this.states.length && this.stood < t) { const s = this.states.shift()!; this.stood = s.v.t; v = s.v; for (const x of s.e) e.push(x); } if (v) this.director.setView(v, e); }
  /** The state after the last one known. */
  private async ahead(b: Beats): Promise<void> {
    const r = await this.client.step(Math.round(b.after(this.viewT, "state")), { view: true }); this.states.push({ v: r.view!, e: this.events }); this.events = []; this.viewT = r.view!.t;
  }
  private onBeats(b: Beats, speed: number, paused: boolean, dtWall: number): StageFrame {
    return this.director.onBeats(this.t, b, (t) => this.feed(t - 0.6), speed, paused, dtWall);
  }
  private stood = -1; private turn = 0;
  /** What one step of the choreography costs here (ms, running mean), and what the steps of one picture may cost. Behind a held picture many seconds of the plant pass in a moment: all of them in the next picture, and it stood for 150 ms; the longer it stood, the more the one after it had to do. */
  private cost = 4; private static readonly SHARE = 14;
  /** In fast time a picture takes only a portion of the plant's time: sixty times as fast, a picture that had stood for 100 ms was followed by one with twelve steps of the choreography, which stood for 100 ms again, and so on for seconds (measured in the story: 100 to 130 ms of script in a picture). What is
   *  left over the next pictures make up for, but the plant is never farther behind the story than BEHIND (ms); beyond that everything goes into one picture as before. */
  private static readonly BEHIND = 24_000;
  /** In steps of half a second (director.ts, COARSE): what one costs here (ms, running mean), and at least three, at most six of them, by what a picture may spend on them (36 ms). Estimates. */
  private half = 6; private get portion(): number { return 500 * Math.max(3, Math.min(6, Math.floor(36 / this.half))); }
  private reach(b: Beats): number { let t = this.t; for (let n = Math.max(3, Math.floor(YearSim.SHARE / this.cost)); n > 0; n--) t = b.after(t, "step"); return t; }
  /** The plant goes on behind a picture that stands: off the beats too it does so in portions then, and the picture waits until it is there (main.ts, lags). */
  hidden = false;
  private tickOnBeats(b: Beats, dtWall: number, speed: number, paused: boolean): StageFrame {
    const was = this.t; if (!paused) this.t = Math.min(this.t + Math.min(dtWall, 0.1) * speed * 1000, this.viewT, this.reach(b));
    if (this.newest) this.take(); // asked for before the beats began
    if (!this.busy) { const far = () => this.viewT < this.t + 120 + 120 * speed && this.beat === b; if (far()) { this.busy = true; void (async () => { while (far()) await this.ahead(b); this.busy = false; })(); } else if (++this.turn % 4 === 0 && this.viewT < Math.min(this.t + AHEAD, b.end - 1)) { this.busy = true; void this.ahead(b).then(() => { this.busy = false; }); } }
    let n = 0; for (let t = was; (t = b.after(t, "step")) <= this.t + 0.01;) n++;
    const t0 = performance.now(), f = this.onBeats(b, speed, paused, dtWall); if (n > 1) this.cost += ((performance.now() - t0) / n - this.cost) * 0.3; return f;
  }

  /** The plates of the story are read from the file, not played; null: not known yet. */
  read: boolean | null = null;
  /** The worker fetches the story's plates (plates.ts), `at` this address, while the plant is still being warmed up. */
  files(at: (name: string) => string): void { this.worker.postMessage({ stage: "files", plates: at(named(this.year, "plates")), states: at(named(this.year, "states")) } satisfies Word); }
  /** The story's plant plays ahead in its worker (reel.ts); while it does the page moves nobody itself. */
  reel: Reel | null = null;
  /** From where the last seek of this plant has left it. */
  film(t: Takes): void { this.states = []; this.beats = null; this.reel = new Reel(t, (second) => this.worker.postMessage({ stage: "told", second } satisfies Word)); this.worker.postMessage({ stage: "reel", id: ++this.asked, year: this.year, ...t } satisfies Film); }
  /** The story's picture at this moment of the plant (ms). */
  told(t: number, speed: number, paused: boolean, dtWall: number): StageFrame { this.t = Math.max(this.t, Math.min(t, this.reel!.head)); return this.reel!.at(this.t, this.year, speed, paused, dtWall); }
  /** The plant is the page's own again, as far as the worker has played it. */
  async unreel(): Promise<void> { if (!this.reel) return; this.reel = null; const id = ++this.asked; this.taken(await new Promise<Sought>((ok) => { this.waiting.set(id, ok); this.worker.postMessage({ stage: "cut", id } satisfies Word); })); }

  private params: ParamTable[] = [];
  /** Everybody forgets where he went before; for a seek after which the men must walk as they always do. */
  renew(): void { this.beats = null; this.states = []; this.director = new Director(this.year, this.layout, this.params as never); }

  /** Live clock: moves time on and asks the worker for the state just ahead of it. */
  tick(dtWall: number, speed: number, paused: boolean): StageFrame {
    this.take(); // first, or a request made after a drop in speed would ask for the past
    if (this.beat && this.t >= this.beat.end - 1) this.beats = null;
    if (this.beat) return this.tickOnBeats(this.beat, dtWall, speed, paused);
    let steps = 1, halves = 0;
    if (!paused) {
      const was = this.t, step = this.director.finest * 1000; this.t = Math.min(this.t + Math.min(dtWall, 0.1) * speed * 1000, this.viewT + 250 * speed);
      if (this.hidden && step > 0) this.t = Math.min(this.t, was + step * Math.max(3, Math.floor(YearSim.SHARE / this.cost)));
      else if (step > 500) this.t = Math.min(this.t, was + Math.max(this.portion, this.t - was - YearSim.BEHIND));
      steps = step > 0 ? Math.ceil((this.t - was) / step - 1e-6) : 1; halves = step > 500 ? Math.ceil((this.t - was) / 500 - 1e-6) : 0;
      const lead = Math.max(60, 40 * speed); this.skip(this.t + lead);
      if (!this.busy && (this.viewT - this.t < lead * 0.5)) {
        this.busy = true;
        void this.client.step(Math.round(Math.max(this.t + lead, this.viewT + 1)), { view: true }).then((r) => {
          this.newest = r.view!;
          this.busy = false;
        });
      }
    }
    const t0 = performance.now(), f = this.director.frame(this.t, speed, paused, dtWall), ms = performance.now() - t0; if (steps > 1) this.cost += (ms / steps - this.cost) * 0.3; if (halves > 1 && halves <= 40) this.half += (ms / halves - this.half) * 0.3; return f;
  }
  private take(): void {
    if (!this.newest) return;
    const v = this.newest;
    this.newest = null;
    this.viewT = v.t;
    this.director.setView(v, this.events);
    this.events = [];
  }

  /** Captures: exact time steps, independent of the wall clock. */
  async stepTo(t: number, speed = 1, dtWall = 0): Promise<StageFrame> {
    if (this.beat && t >= this.beat.end - 1) this.beats = null;
    if (this.beat) { while (this.viewT < t) await this.ahead(this.beat); this.t = t; return this.onBeats(this.beat, speed, false, dtWall); }
    this.feed(t);
    if (t > this.viewT || this.viewT === this.origin) {
      const r = await this.client.step(Math.round(Math.max(t, this.viewT)), { view: true });
      this.newest = r.view!;
      this.take();
    }
    this.t = t;
    return this.director.frame(t, speed, false, dtWall);
  }
  /** Runs a year on that nobody sees, a little at a time, until its next motor drop is `least` seconds away; stops when `go` says so. */
  async runOn(least: number, next: (a: StageFrame, b: StageFrame, gap: number, least: number) => { seconds: number } | null, go: () => boolean, pause: () => Promise<unknown>): Promise<void> {
    const a = await this.stepTo(this.t), n = next({ ...a, cars: a.cars.map((c) => ({ ...c })) }, await this.stepTo(this.t + 1000), 1, least);
    if (!n) return;
    for (const end = this.t + (n.seconds - least) * 1000; this.t < end - 1 && go(); ) {
      await this.stepTo(Math.min(end, this.t + 100));
      await pause();
    }
  }
  /** Runs on until something happens, but not longer than so many seconds of its time; false when it did not. */
  async runUntil(test: (f: StageFrame) => boolean, limit: number, go: () => boolean, pause: () => Promise<unknown>): Promise<boolean> {
    for (let n = 1, end = this.t + limit * 1000; this.t < end && go(); n++) {
      if (test(await this.stepTo(this.t + 250))) return true;
      if (n % 6 === 0) await pause();
    }
    return false;
  }
  /** Seconds after the opening, with men and trucks settled into their motion: they are set up `lead` seconds before and go on in such steps; `pause` is asked before each. */
  async seek(seconds: number, lead = 20, step = 0.1, pause?: () => Promise<void>): Promise<StageFrame> {
    const end = this.origin + seconds * 1000, from = Math.max(this.origin, end - lead * 1000);
    if (from > this.t + 1) {
      this.states = [];
      const r = await this.client.step(Math.round(from), { view: true });
      this.events = [];
      this.newest = r.view!;
      this.director.reset();
      this.take();
    }
    const fine = this.director.finest; this.director.finest = 0; // the steps are given here
    let f = this.director.frame(from, 1, false, 0);
    for (let t = from; t < end - 1;) {
      t = Math.min(end, t + step * 1000);
      if (pause) await pause();
      f = await this.stepTo(t, 1, 0);
    }
    this.director.settle();
    this.director.finest = fine;
    this.t = end;
    return f;
  }
  /** The same, all of it in the worker (away.ts): the page goes on meanwhile. Nothing else may be asked of this plant until it is there. */
  async seekAway(seconds: number, lead = 20, step = 0.1): Promise<StageFrame> { await this.away({ seconds, lead, step }); return this.director.picture(); }
  /** On to the moment at which a car stands before the same step (away.ts); that car, or null when none came. */
  async findAway(find: Wanted): Promise<number | null> { return this.away({ seconds: 0, lead: 20, step: 0.1, find }); }
  /** On to `ahead` seconds before the next motor lift of 1913 (`near`: as good as that, s), at most `limit` seconds of the plant. The plant knows a lift a minute before it comes, so it goes there in jumps, in the worker;
   *  step by step this took as long as the wait: up to seven minutes of the plant between two of them, half a minute for whoever had clicked. `go`: asked between the jumps. */
  async toLift(ahead: number, near: number, limit: number, go: () => boolean): Promise<void> {
    while (this.busy) await new Promise((ok) => setTimeout(ok, 2)); this.flush(); this.take(); // what the live clock asked for last
    for (const end = this.t + limit * 1000; this.t < end && go(); ) {
      const l = this.director.lift(); if (l && Math.abs(l.wait - ahead) <= near) return;
      const there = !!l && l.wait > ahead, on = this.t + 1000 * (there ? l.wait - ahead : l ? l.wait + 0.5 : 10); // one that comes sooner is let go by
      await this.seekAway((Math.max(on, this.viewT) - this.origin) / 1000, there ? 8 : 0, 0.25);
    }
  }
  /** On until this finished car is taken out (away.ts), from the plant exactly as it stands now; false when it was lost on the way. */
  async onAway(unit: number, limit: number): Promise<boolean> { while (this.busy) await new Promise((ok) => setTimeout(ok, 2)); this.flush(); this.take(); /* what the last request brought must not be lost */ this.director.guest = null; /* the visitor himself cannot be handed over */ return (await this.away({ seconds: 0, lead: 0, step: 0.1, on: { state: freeze(this.director), t: this.t, unit, limit } })) !== null; }
  /** 1913: his pushed car, from the plant exactly as it stands now, to the door (away.ts, outside); false when it was lost on the way. */
  async leave(unit: number, limit: number): Promise<boolean> { while (this.busy) await new Promise((ok) => setTimeout(ok, 2)); this.flush(); this.take(); this.director.guest = null; return (await this.away({ seconds: 0, lead: 0, step: 0.1, on: { state: freeze(this.director), t: this.t, unit, limit, door: true } })) !== null; }
  private async away(how: Pick<SeekAway, "seconds" | "lead" | "step" | "find" | "on">): Promise<number | null> {
    while (this.busy) await new Promise((ok) => setTimeout(ok, 2)); // the live clock's last request is still on its way
    this.states = []; const id = ++this.asked, ask: SeekAway = { stage: "seek", id, year: this.year, origin: this.origin, ...how, trucks: "truckNo" in this.director.choreo ? this.director.choreo.truckNo : 0, guest: ((g: { x: number; z: number; guided?: boolean } | null) => g && { x: g.x, z: g.z, guided: g.guided })(this.director.choreo.guest) };
    const r = await new Promise<Sought>((ok) => { this.waiting.set(id, ok); this.worker.postMessage(ask); });
    return this.taken(r);
  }
  private taken(r: Sought): number | null {
    if ("error" in r) throw new Error(r.error);
    const was = this.director;
    this.director = thaw(r.state); this.director.finest = was.finest; this.director.guest = was.choreo.guest;
    this.events = []; this.newest = null; this.viewT = r.viewT; this.t = r.t;
    return r.unit ?? null;
  }
}
