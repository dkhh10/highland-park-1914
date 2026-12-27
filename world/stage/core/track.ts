// A path on the floor with rounded corners, sampled by arc length: trucks and cars run on it.

import type { P2 } from "./route";

export class Track {
  private readonly pts: P2[] = [];
  private readonly s: number[] = [];
  readonly total: number;
  /** Arc length at each input point (nearest sample to the corner). */
  readonly at: number[] = [];

  constructor(points: P2[], radius: number) {
    const push = (p: P2) => {
      const q = this.pts[this.pts.length - 1];
      if (q && Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-4) return;
      this.s.push(q ? this.s[this.s.length - 1] + Math.hypot(p[0] - q[0], p[1] - q[1]) : 0);
      this.pts.push(p);
    };
    points.forEach((p, i) => {
      const a = points[i - 1], b = points[i + 1];
      if (!a || !b) {
        push(p);
        this.at.push(this.s[this.s.length - 1]);
        return;
      }
      const la = Math.hypot(p[0] - a[0], p[1] - a[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
      const r = Math.min(radius, la / 2, lb / 2);
      if (r < 0.02) {
        push(p);
        this.at.push(this.s[this.s.length - 1]);
        return;
      }
      const p0: P2 = [p[0] + ((a[0] - p[0]) / la) * r, p[1] + ((a[1] - p[1]) / la) * r];
      const p1: P2 = [p[0] + ((b[0] - p[0]) / lb) * r, p[1] + ((b[1] - p[1]) / lb) * r];
      const n = 10;
      for (let k = 0; k <= n; k++) {
        const t = k / n, u = 1 - t;
        push([u * u * p0[0] + 2 * u * t * p[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * p[1] + t * t * p1[1]]);
        if (k === n / 2) this.at.push(this.s[this.s.length - 1]);
      }
    });
    this.total = this.s[this.s.length - 1] ?? 0;
  }

  /** The same way, but between `from` and `to` (m along it) by these points; up to `from` nothing changes, so that whoever is under way on it can go over to it. */
  detour(from: number, to: number, by: P2[], radius: number): Track {
    const t = new Track([], 0), add = (p: P2): void => { const q = t.pts[t.pts.length - 1], d = q ? Math.hypot(p[0] - q[0], p[1] - q[1]) : 0; if (q && d < 1e-4) return; t.s.push(q ? t.s[t.s.length - 1] + d : 0); t.pts.push(p); };
    this.pts.forEach((p, i) => { if (this.s[i] < from) add(p); }); new Track([this.point(from), ...by, ...(to < this.total ? [this.point(to)] : [])], radius).pts.forEach(add); this.pts.forEach((p, i) => { if (this.s[i] > to) add(p); });
    (t as { total: number }).total = t.s[t.s.length - 1] ?? 0; return t;
  }

  point(s: number): P2 {
    const S = this.s, P = this.pts;
    if (s <= 0 || P.length < 2) return P[0];
    if (s >= this.total) return P[P.length - 1];
    let lo = 0, hi = S.length - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (S[m] <= s) lo = m;
      else hi = m;
    }
    const f = (s - S[lo]) / (S[hi] - S[lo]);
    return [P[lo][0] + (P[hi][0] - P[lo][0]) * f, P[lo][1] + (P[hi][1] - P[lo][1]) * f];
  }

  /** Heading of a body with its two axles `half` ahead of and behind s. */
  heading(s: number, half: number): number {
    const a = this.point(Math.max(0, s - half)), b = this.point(Math.min(this.total, s + half));
    return Math.atan2(b[0] - a[0], b[1] - a[1]);
  }
}
