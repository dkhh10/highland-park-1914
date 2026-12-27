// How a truck goes a way that is not free all the time (F141): it slows down, or stands and waits behind another, instead of going through it. Searched in way and time together, on a
// grid, past the places where the others are at each moment. Pure: same input, same answer. Weights: estimates.

export interface Road {
  /** Cells of the way; he begins at cell `at` with so many cells a tick and ends at rest on cell n. */ n: number; at: number; v: number;
  /** Ticks: the first, the one by which he should be there, and the last one looked at (he stands at the end until then). */ from: number; due: number; last: number;
  /** What a tick costs that he comes later. */ late: number;
  /** Cells a tick: the most, and what he likes best. */ most: number; like: number;
  /** What it costs to stand still at the beginning, and at the end before he is needed there (a tick); on the way it costs `rest`. */ first: number; early: number; rest: (cell: number) => number;
  /** How far he would be in another at this cell and tick (m), 0: free. */ hit: (cell: number, tick: number) => number;
  /** Cells a tick at most there. */ slow?: (cell: number) => number;
}
const INTO = 40, TOUCH = 0.2, CHANGE = 0.03, EVEN = 0.012;
/** Cell at every tick from `from` until he is there; null: no way in that time. What depends on the cell or the pace alone is worked out before: this loop was the longest single piece of a picture of 1913. */
export function paced(r: Road): { cells: number[]; into: number; cost: number } | null {
  const V = r.most + 1, n = r.n, S = n + 1, T = r.last - r.from, from = new Uint8Array(T * S * V).fill(255); let cost = new Float32Array(S * V).fill(Infinity), next = new Float32Array(S * V).fill(Infinity), lo = r.at, hi = r.at;
  const known = new Float64Array(S), fast = Array.from({ length: S }, (_, i) => (r.slow ? r.slow(i) : r.most)), even_ = Array.from({ length: V }, (_, w) => EVEN * (w - r.like) * (w - r.like)), rest = Array.from({ length: S }, (_, i) => even_[0] + r.rest(i)), turn = Array.from({ length: V * V }, (_, i) => CHANGE * Math.abs((i % V) - Math.floor(i / V)));
  if (!r.v) rest[r.at] = r.first; cost[r.at * V + Math.min(r.most, r.v)] = 0;
  for (let t = 0; t < T; t++) {
    const k = r.from + t + 1, late = k > r.due ? r.late : 0, there = k <= r.due ? r.early : 0, row = t * S; let l2 = S, h2 = -1; known.fill(-1, lo, Math.min(S, hi + V));
    for (let i = lo; i <= hi; i++) { const top = i === n ? 0 : fast[i]; for (let v = 0; v < V; v++) {
      const c = cost[i * V + v]; if (c === Infinity) continue;
      for (let w = v - 2 > fast[i] ? fast[i] : Math.max(0, v - 2), e = Math.min(top, v + 1); w <= e; w++) {
        const j = i + w; if (j > n || (j === n && w > 1)) continue; // he comes to a stand there
        let h = known[j]; if (h < 0) { h = Math.fround(r.hit(j, k)); known[j] = h; } const d = c + (h > 0 ? INTO * (h + TOUCH) : 0) + (j === n ? there : late + (w ? even_[w] : rest[j])) + turn[v * V + w], at = j * V + w;
        if (d < next[at]) { next[at] = d; from[(row + j) * V + w] = v; if (j < l2) l2 = j; if (j > h2) h2 = j; }
      }
    } }
    cost.fill(Infinity, lo * V, (hi + 1) * V); [cost, next] = [next, cost]; lo = l2; hi = h2; if (h2 < 0) return null;
  }
  let v = -1; for (let w = 0; w < V; w++) if (cost[r.n * V + w] < Infinity && (v < 0 || cost[r.n * V + w] < cost[r.n * V + v])) v = w; if (v < 0) return null;
  const least = cost[r.n * V + v], cells = [r.n]; let i = r.n, into = 0; for (let t = T - 1; t >= 0; t--) { into += r.hit(i, r.from + t + 1); const u = from[(t * S + i) * V + v]; i -= v; v = u; cells.push(i); } cells.reverse();
  while (cells.length > 2 && cells[cells.length - 2] === r.n) cells.pop(); return { cells, into, cost: least };
}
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
