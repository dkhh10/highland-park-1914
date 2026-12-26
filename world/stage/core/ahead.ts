// The next scene of the ride is made ready while the present one runs (F82): a second plant of the same year, same seed, goes on
// ahead in small slices between the pictures, and at the dissolve the two change places. A scene that takes long to set up has a plant of
// its own, begun as soon as the ride begins. Without it the picture stood still for as
// long as the choreography took to set up its men.
import type { Year } from "../contract";
import type { YearSim } from "./simhost";

export interface Wanted { from: number; lead?: [secs: number, step: number] }
/** Main thread given to it between two pictures (ms); one step of the choreography is taken at least. */
const SLICE = 2.5;
const nextPicture = () => new Promise<void>((r) => { requestAnimationFrame(() => r()); });

/** Choreography of more than so many seconds before a scene is long: it does not fit into the scene before. */
const LONG = 60;

export class Ahead {
  private readonly spare = new Map<string, YearSim>();
  private readonly jobs = new Map<string, { year: Year; from: number; ready: boolean }>();
  private loading: Promise<void> | null = null;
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
    const [secs, step] = next.lead ?? [8, 0.1], job = { year, from: next.from, ready: false };
    this.jobs.set(key, job);
    let t0 = performance.now();
    void (async () => {
      if (s.t > s.origin + (next.from - secs) * 1000) await s.load(() => undefined); // a second ride: it has been farther than that already
      s.director.guest = null; s.director.finest = finest;
      await s.seek(next.from, secs, step, async () => { if (performance.now() - t0 > SLICE) { await nextPicture(); t0 = performance.now(); } });
    })().then(() => { job.ready = true; }, () => { this.jobs.delete(key); this.spare.delete(key); });
  }
  /** The plant that stands at the beginning of that scene, in exchange for the present one; null when it is not ready. */
  take(year: Year, from: number, now: YearSim): YearSim | null {
    for (const [key, j] of this.jobs) {
      if (!j.ready || j.year !== year || j.from !== from) continue;
      const s = this.spare.get(key)!;
      this.spare.set(key, now); this.jobs.delete(key);
      return s;
    }
    return null;
  }
}
