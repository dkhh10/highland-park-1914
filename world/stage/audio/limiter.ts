// Who gets a voice. A blow competes by its loudness at the listener's ear; the loudest near ones get
// a place of their own, the nearest few of these with HRTF, everything else goes to the far field,
// where it is mixed as one of many grains. Continuous sources keep their place with some hysteresis
// so that two trucks of equal loudness do not take turns. Pure logic, no Web Audio.

export type Place = "hrtf" | "pan" | "field" | "drop";

export interface LimiterOptions {
  hrtf: number; pan: number;
  /** Beyond this distance (m) a source never gets a place of its own. */
  hrtfRange: number; panRange: number;
  /** Level at the ear (dB) below which nothing is played at all. */
  floor: number;
}
export const LIMITS: LimiterOptions = { hrtf: 6, pan: 14, hrtfRange: 7, panRange: 16, floor: 22 };

interface Slot { until: number; level: number }

/** Places for short sounds. `place` answers where a sound goes and which slot it takes. */
export class VoicePool {
  private readonly slots: Record<"hrtf" | "pan", Slot[]>;
  stolen = 0;
  constructor(readonly o: LimiterOptions = LIMITS) {
    const make = (n: number) => Array.from({ length: n }, () => ({ until: 0, level: -999 }));
    this.slots = { hrtf: make(o.hrtf), pan: make(o.pan) };
  }
  /** level: dB at the ear; range: metres; from, length: seconds. */
  place(level: number, range: number, from: number, length: number, soft = false): { place: Place; slot: number } {
    if (level < this.o.floor) return { place: "drop", slot: -1 };
    if (!soft) for (const kind of ["hrtf", "pan"] as const) {
      if (range > (kind === "hrtf" ? this.o.hrtfRange : this.o.panRange)) continue;
      const s = this.slots[kind];
      let best = -1;
      for (let i = 0; i < s.length; i++) if (s[i].until <= from) { best = i; break; }
      if (best < 0) {
        // all taken: the quietest makes room, but only for something clearly louder
        let q = Infinity;
        for (let i = 0; i < s.length; i++) if (s[i].level < q) [q, best] = [s[i].level, i];
        if (q > level - 6) continue;
        this.stolen++;
      }
      s[best].until = from + length;
      s[best].level = level;
      return { place: kind, slot: best };
    }
    return { place: "field", slot: -1 };
  }
  busy(now: number): number {
    let n = 0;
    for (const k of ["hrtf", "pan"] as const) for (const s of this.slots[k]) if (s.until > now) n++;
    return n;
  }
  clear(): void {
    for (const k of ["hrtf", "pan"] as const) for (const s of this.slots[k]) { s.until = 0; s.level = -999; }
  }
}

/** Continuous sources to a fixed number of slots: the loudest, with `hold` dB of advantage for who is there. */
export class KeptPlaces<K> {
  readonly at: (K | null)[];
  constructor(n: number, private readonly hold = 4) {
    this.at = Array.from({ length: n }, () => null);
  }
  /** Returns the keys left without a place. */
  assign(sources: readonly { key: K; level: number }[]): Set<K> {
    const want = [...sources].sort((a, b) => b.level + (this.at.includes(b.key) ? this.hold : 0) - a.level - (this.at.includes(a.key) ? this.hold : 0)).slice(0, this.at.length);
    const keys = new Set(want.map((w) => w.key));
    for (let i = 0; i < this.at.length; i++) if (this.at[i] !== null && !keys.has(this.at[i]!)) this.at[i] = null;
    for (const w of want) if (!this.at.includes(w.key)) this.at[this.at.indexOf(null)] = w.key;
    return new Set(sources.map((s) => s.key).filter((k) => !keys.has(k)));
  }
}

/** Lets at most `rate` sounds per second through, in bursts of up to `burst`. */
export class RateCap {
  private tokens: number;
  private last = 0;
  constructor(private readonly rate: number, private readonly burst: number) { this.tokens = burst; }
  take(now: number): boolean {
    this.tokens = Math.min(this.burst, this.tokens + Math.max(0, now - this.last) * this.rate);
    this.last = Math.max(this.last, now);
    if (this.tokens < 1) return false;
    this.tokens--;
    return true;
  }
}
