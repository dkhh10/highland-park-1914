// Frame-time capture for check 6 and the __hp test API: the last 600 frame durations and a
// count of long frames (> 100 ms, ui_state.md §7).

export class FrameStats {
  private readonly buf = new Float64Array(600);
  private n = 0;
  private last = -1;
  longFrames = 0;
  /** Long frames over the whole page life, the quiet windows included. */
  longFramesAll = 0;
  maxFrameMsAll = 0;
  frames = 0;
  /** Long frames are not counted during loading or right after a scenario rebuild. */
  quietUntil = 0;
  /**
   * Every frame over 100 ms with its page time and the last event noted before it (diagnosis:
   * which action caused it; window.__hpLongLog). At most 200 kept.
   */
  readonly longLog: { t: number; dt: number; note: string; sinceNoteMs: number }[] = [];
  private lastNote = "page start";
  private lastNoteAt = 0;
  note(s: string): void {
    this.lastNote = s;
    this.lastNoteAt = performance.now();
  }

  mark(now: number): number {
    const dt = this.last < 0 ? 0 : now - this.last;
    this.last = now;
    if (dt > 0) {
      this.buf[this.n % 600] = dt;
      this.n++;
      this.frames++;
      if (dt > 100 && now > this.quietUntil) this.longFrames++;
      if (dt > 100) {
        this.longFramesAll++;
        if (this.longLog.length < 200) this.longLog.push({ t: +now.toFixed(1), dt: +dt.toFixed(1), note: this.lastNote, sinceNoteMs: Math.round(now - this.lastNoteAt) });
      }
      if (dt > this.maxFrameMsAll) this.maxFrameMsAll = dt;
    }
    return dt;
  }

  /**
   * Diagnosis (QA round 07, check 6 cap test): the same frames timed by the requestAnimationFrame
   * timestamp (the frame's begin time, vsync-aligned) beside the callback-start time of mark().
   */
  private readonly rafBuf = new Float64Array(600);
  private nr = 0;
  private lastRaf = -1;
  markRaf(ts: number): void {
    if (this.lastRaf >= 0 && ts > this.lastRaf) {
      this.rafBuf[this.nr % 600] = ts - this.lastRaf;
      this.nr++;
    }
    this.lastRaf = ts;
  }
  rafTimes(): number[] {
    const k = Math.min(this.nr, 600);
    const out: number[] = [];
    for (let i = this.nr - k; i < this.nr; i++) out.push(this.rafBuf[i % 600]);
    return out;
  }

  private readonly work = new Float64Array(600);
  private nw = 0;
  /** CPU time spent in the frame callback (sim tick, world update, render submission). */
  markWork(ms: number): void {
    this.work[this.nw % 600] = ms;
    this.nw++;
  }
  workTimes(): number[] {
    const k = Math.min(this.nw, 600);
    const out: number[] = [];
    for (let i = this.nw - k; i < this.nw; i++) out.push(this.work[i % 600]);
    return out;
  }

  /** Last up to 600 frame durations in ms, oldest first. */
  times(): number[] {
    const k = Math.min(this.n, 600);
    const out: number[] = [];
    for (let i = this.n - k; i < this.n; i++) out.push(this.buf[i % 600]);
    return out;
  }
}

/**
 * Per-frame breakdown (check 6 diagnosis, `__hp.frameProfile()`): CPU ms per named section of the
 * frame callback, work done between two frames outside it (worker messages, store updates, panel
 * renders), and counters of one-off work that can stall a frame (new GPU pipelines and shader
 * programs, new meshes or materials created on first use, asset uploads, JS heap drops = GC).
 * Fixed columns in preallocated typed arrays: no allocation per frame.
 */
export class FrameProfiler {
  static readonly CAP = 4096;
  static readonly MAX_COLS = 40;
  readonly cols: string[] = ["dt"];
  private readonly col = new Map<string, number>([["dt", 0]]);
  private readonly data = new Float32Array(FrameProfiler.CAP * FrameProfiler.MAX_COLS);
  private readonly cur = new Float64Array(FrameProfiler.MAX_COLS);
  private n = 0;
  /** performance.now() of the frame start of each record (for matching with traces). */
  private readonly at = new Float64Array(FrameProfiler.CAP);

  private c(name: string): number {
    let i = this.col.get(name);
    if (i === undefined) {
      if (this.cols.length >= FrameProfiler.MAX_COLS) return FrameProfiler.MAX_COLS - 1;
      i = this.cols.length;
      this.cols.push(name);
      this.col.set(name, i);
    }
    return i;
  }

  /** Adds ms (or a count) to a column of the frame being recorded. */
  add(name: string, v: number): void {
    this.cur[this.c(name)] += v;
  }

  /** Times fn under a column. */
  time<T>(name: string, fn: () => T): T {
    const t0 = performance.now();
    try {
      return fn();
    } finally {
      this.cur[this.c(name)] += performance.now() - t0;
    }
  }

  /** Closes the current frame record (called at the start of the next frame callback). */
  commit(frameStart: number, dt: number): void {
    this.cur[0] = dt;
    const k = this.n % FrameProfiler.CAP;
    const M = FrameProfiler.MAX_COLS;
    for (let i = 0; i < M; i++) this.data[k * M + i] = this.cur[i];
    this.at[k] = frameStart;
    this.cur.fill(0);
    this.n++;
  }

  reset(): void {
    this.n = 0;
    this.cur.fill(0);
  }

  /** The last `last` records (default all kept), oldest first: { cols, at, rows }. */
  dump(last = FrameProfiler.CAP): { cols: string[]; at: number[]; rows: number[][] } {
    const k = Math.min(this.n, FrameProfiler.CAP, last);
    const M = FrameProfiler.MAX_COLS;
    const rows: number[][] = [];
    const at: number[] = [];
    for (let j = this.n - k; j < this.n; j++) {
      const r = j % FrameProfiler.CAP;
      rows.push(Array.from(this.data.subarray(r * M, r * M + this.cols.length), (x) => +x.toFixed(3)));
      at.push(+this.at[r].toFixed(2));
    }
    return { cols: [...this.cols], at, rows };
  }
}

/** The page's frame profiler (one per page; world, crowd and UI code add to it). */
export const prof = new FrameProfiler();

/** Median fps and 1 % low fps (fps at the 99th percentile frame time) of a list of frame durations. */
export function fpsSummary(times: number[]): { frames: number; medianFps: number; low1Fps: number; p99Ms: number; medianMs: number } {
  const s = [...times].filter((x) => x > 0).sort((a, b) => a - b);
  if (s.length === 0) return { frames: 0, medianFps: 0, low1Fps: 0, p99Ms: 0, medianMs: 0 };
  const med = s[Math.floor(s.length / 2)];
  const p99 = s[Math.min(s.length - 1, Math.floor(s.length * 0.99))];
  return { frames: s.length, medianFps: 1000 / med, low1Fps: 1000 / p99, p99Ms: p99, medianMs: med };
}
