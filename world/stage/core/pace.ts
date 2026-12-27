// How a truck goes a way that is not free all the time (F141): it slows down, or stands and waits behind another, instead of going through it. Searched in way and time together, on a
// grid, past the places where the others are at each moment. Pure: same input, same answer. Weights: estimates.

export interface Road {
  /** Cells of the way; he begins at cell `at` with so many cells a tick and ends at rest on cell n. */ n: number; at: number; v: number;
  /** Ticks: the first, the one by which he should be there, and the last one looked at (he stands at the end until then). */ from: number; due: number; last: number;
  /** What a tick costs that he comes later. */ late: number;
  /** Cells a tick: the most, and what he likes best. */ most: number; like: number;
  /** What it costs to stand still at the beginning, and at the end before he is needed there (a tick); on the way it costs `rest`. */ first: number; early: number; rest: (cell: number) => number;
  /** How far he would be in another at this cell and tick (m), 0: free. */ hit: (cell: number, tick: number) => number;
  /** Cells a tick at most there. */ slow?: (cell: number) => number; /** Of what it costs to be in another counts so much at this tick. */ care?: (tick: number) => number;
}
const INTO = 40, TOUCH = 0.2, CHANGE = 0.03, EVEN = 0.012;
/** What has been looked at so far, in places at a moment: the measure by which the planning is shared out over the pictures (rounds.ts, plan). A measure in time would give another plant on another machine. */
export const work = { done: 0 };
/** Cell at every tick from `from` until he is there; null: no way in that time. Halts after every tick looked at. */
export function* pacing(r: Road): Generator<void, { cells: number[]; into: number; cost: number } | null> {
  const V = r.most + 1, S = r.n + 1, T = r.last - r.from, from = new Uint8Array(T * S * V).fill(255); let cost = new Float32Array(S * V).fill(Infinity), next = new Float32Array(S * V), lo = r.at, hi = r.at;
  const known = new Float32Array(S), stamp = new Int32Array(S).fill(-1); cost[r.at * V + Math.min(r.most, r.v)] = 0;
  for (let t = 0; t < T; t++) {
    next.fill(Infinity); const k = r.from + t + 1, late = k > r.due ? r.late : 0, care = INTO * (r.care?.(k) ?? 1); let l2 = S, h2 = -1;
    for (let i = lo; i <= hi; i++) for (let v = 0; v < V; v++) {
      const c = cost[i * V + v]; if (c === Infinity) continue;
      for (let w = r.slow && v - 2 > r.slow(i) ? r.slow(i) : Math.max(0, v - 2), e = i === r.n ? 0 : Math.min(r.slow ? r.slow(i) : r.most, v + 1); w <= e; w++) {
        const j = i + w; if (j > r.n || (j === r.n && w > 1)) continue; // he comes to a stand there
        if (stamp[j] !== t) { stamp[j] = t; known[j] = r.hit(j, k); } const h = known[j], d = c + (h > 0 ? care * (h + TOUCH) : 0) + (j === r.n ? (k <= r.due ? r.early : 0) : late + (j === r.at && !w && !r.v ? r.first : EVEN * (w - r.like) * (w - r.like) + (w ? 0 : r.rest(j)))) + CHANGE * Math.abs(w - v), at = j * V + w;
        if (d < next[at]) { next[at] = d; from[(t * S + j) * V + w] = v; if (j < l2) l2 = j; if (j > h2) h2 = j; }
      }
    }
    [cost, next] = [next, cost]; lo = l2; hi = h2; if (h2 < 0) return null; work.done += h2 - l2 + 1; yield;
  }
  let v = -1; for (let w = 0; w < V; w++) if (cost[r.n * V + w] < Infinity && (v < 0 || cost[r.n * V + w] < cost[r.n * V + v])) v = w; if (v < 0) return null;
  const least = cost[r.n * V + v], cells = [r.n]; let i = r.n, into = 0; for (let t = T - 1; t >= 0; t--) { into += r.hit(i, r.from + t + 1); const u = from[(t * S + i) * V + v]; i -= v; v = u; cells.push(i); } cells.reverse();
  while (cells.length > 2 && cells[cells.length - 2] === r.n) cells.pop(); return { cells, into, cost: least };
}
export function paced(r: Road): { cells: number[]; into: number; cost: number } | null { const g = pacing(r); for (;;) { const d = g.next(); if (d.done) return d.value; } }
/** Times and places of a way (s, m), evenly spaced; between them it goes on without a jerk. */
export interface Gait { t0: number; dt: number; s: number[] }
export function gaitAt(g: Gait, t: number): number {
  const S = g.s, x = (t - g.t0) / g.dt; if (x <= 0) return S[0]; if (x >= S.length - 1) return S[S.length - 1];
  const i = Math.floor(x), u = x - i, a = S[i], b = S[i + 1], d = b - a, d0 = i ? a - S[i - 1] : 0, d1 = i + 2 < S.length ? S[i + 2] - b : 0, m = (p: number, q: number): number => (p <= 0 || q <= 0 ? 0 : (2 * p * q) / (p + q)), m0 = m(d0, d), m1 = m(d, d1);
  const u2 = u * u, u3 = u2 * u; return a * (2 * u3 - 3 * u2 + 1) + m0 * (u3 - 2 * u2 + u) + b * (3 * u2 - 2 * u3) + m1 * (u3 - u2);
}
/** Steps of whole cells made even; the first `keep` places stay as they are. */
export function even(s: number[], keep: number): number[] {
  let p = [...s]; for (let r = 0; r < 6; r++) { const q = [...p]; for (let i = Math.max(1, keep); i < p.length - 1; i++) q[i] = (p[i - 1] + 2 * p[i] + p[i + 1]) / 4; p = q; } return p;
}
