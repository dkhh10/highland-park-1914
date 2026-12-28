// Fixed beats of the plant's time. The men step out of each other's way, so where they are a minute later depends on the length of the steps in which they are moved,
// and that on the picture rate: two machines show two different walks. On beats everybody is moved in the same steps everywhere, and hears of the simulation at the same
// moments; the pictures in between are blended (director.ts), one beat behind. Used where a scene of the story depends on who walks where (story/scenes.ts, D365).
export interface Stretch { /** Seconds of the plant after its opening. */ from: number; to: number; /** Seconds between two steps, and between two states of the simulation. */ step: number; state: number }
export class Beats {
  readonly end: number; private readonly S: readonly Stretch[];
  constructor(stretches: readonly Stretch[], origin: number) { this.S = stretches.map((s) => ({ from: origin + s.from * 1000, to: origin + s.to * 1000, step: s.step * 1000, state: s.state * 1000 })); this.end = this.S[this.S.length - 1].to; }
  /** The next one after t (ms). */
  after(t: number, what: "step" | "state"): number {
    const s = this.S.find((q) => t < q.to - 0.01) ?? this.S[this.S.length - 1], d = s[what], n = s.from + (Math.floor((t - s.from) / d + 1e-4) + 1) * d;
    return t < s.to - 0.01 ? Math.min(n, s.to) : n;
  }
}
