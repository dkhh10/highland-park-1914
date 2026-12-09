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

  mark(now: number): number {
    const dt = this.last < 0 ? 0 : now - this.last;
    this.last = now;
    if (dt > 0) {
      this.buf[this.n % 600] = dt;
      this.n++;
      this.frames++;
      if (dt > 100 && now > this.quietUntil) this.longFrames++;
      if (dt > 100) this.longFramesAll++;
      if (dt > this.maxFrameMsAll) this.maxFrameMsAll = dt;
    }
    return dt;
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

/** Median fps and 1 % low fps (fps at the 99th percentile frame time) of a list of frame durations. */
export function fpsSummary(times: number[]): { frames: number; medianFps: number; low1Fps: number; p99Ms: number; medianMs: number } {
  const s = [...times].filter((x) => x > 0).sort((a, b) => a - b);
  if (s.length === 0) return { frames: 0, medianFps: 0, low1Fps: 0, p99Ms: 0, medianMs: 0 };
  const med = s[Math.floor(s.length / 2)];
  const p99 = s[Math.min(s.length - 1, Math.floor(s.length * 0.99))];
  return { frames: s.length, medianFps: 1000 / med, low1Fps: 1000 / p99, p99Ms: p99, medianMs: med };
}
