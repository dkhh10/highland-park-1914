// The next scene of the ride is made ready while the present one runs (F82): a second plant of the same year, same seed, is brought there
// in its own worker (away.ts), and at the dissolve the two change places. A scene that takes long to set up has a plant of its own, begun
// as soon as the ride begins. Without it the picture stood still for as long as the choreography took to set up its men.
import type { Year } from "../contract";
import type { YearSim } from "./simhost";

export interface Wanted { /** Where the visitor will stand. */ at?: { x: number; z: number; guided?: boolean } | null; from: number; lead?: [secs: number, step: number] }
/** Choreography of more than so many seconds before a scene is long: it does not fit into the scene before. */
const LONG = 60;
interface Job { year: Year; from: number; ready: boolean; done: Promise<void> }

export class Ahead {
  private readonly spare = new Map<string, YearSim>();
  private readonly jobs = new Map<string, Job>();
  private loading: Promise<void> | null = null;
  /** What was asked for and when (s of the page), for tools/stage_live.ts. */
  readonly log: string[] = [];
  private note(s: string): void { this.log.push(`${(performance.now() / 1000).toFixed(2)} ${s}`); if (this.log.length > 80) this.log.shift(); }
  /** `far`: the scene with a long way to it. */
  constructor(private readonly make: (y: Year) => YearSim, private readonly far: { year: Year; scene: Wanted } | null = null) {}
  /** Loads the plants, one after the other, behind the pictures. */
  load(): void {
    this.loading ??= (async () => { for (const k of ["1913", "1914", ...(this.far ? ["far"] : [])]) { const s = this.make(k === "far" ? this.far!.year : (k as Year)); await s.load(() => undefined); this.spare.set(k, s); } })().catch(() => undefined);
  }
  /** Call in every frame with the scene that comes next, null for none. */
  prepare(year: Year, next: Wanted | null, finest: number): void {
    if (next && (next.lead?.[0] ?? 0) <= LONG) this.begin(year, year, next, finest);
    if (this.far) this.begin("far", this.far.year, this.far.scene, finest);
  }
  private begin(key: string, year: Year, next: Wanted, finest: number): void {
    const s = this.spare.get(key), at = this.jobs.get(key);
    if (!s || (at && (!at.ready || at.from === next.from))) return;
    const [secs, step] = next.lead ?? [8, 0.1], job: Job = { year, from: next.from, ready: false, done: Promise.resolve() };
    this.jobs.set(key, job); this.note(`${key} ${next.from} begun`);
    job.done = (async () => {
      if (s.t > s.origin + (next.from - secs) * 1000) await s.load(() => undefined); // a second ride: it has been farther than that already
      s.director.guest = next.at ?? null; s.director.finest = finest;
      await s.seekAway(next.from, secs, step);
      job.ready = true; this.note(`${key} ${next.from} ready`);
    })().catch((e) => { this.note(`${key} ${next.from} failed: ${(e as Error).message}`); this.jobs.delete(key); this.spare.delete(key); });
  }
  /** The plant that stands at the beginning of that scene, in exchange for the present one; null when there is none. When it is still under way there, it is waited for: sooner than beginning again. */
  take(year: Year, from: number, now: YearSim): YearSim | Promise<YearSim | null> | null {
    for (const [key, j] of this.jobs) {
      if (j.year !== year || j.from !== from) continue;
      const swap = (): YearSim | null => { if (!j.ready) return null; const s = this.spare.get(key)!; this.spare.set(key, now); this.jobs.delete(key); this.note(`${from} taken`); return s; };
      if (j.ready) return swap();
      this.note(`${from} NOT READY, the page waits`);
      return j.done.then(swap);
    }
    this.note(`${from} NOT BEGUN, the page waits`);
    return null;
  }
}
