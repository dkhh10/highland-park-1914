// A way out for a man who walks and gets no farther: between a car and a kit laid down beside it, or two men in one corner, going round one thing at a time leads into the
// next and back (up to 90 s on the spot in 1913, 3.5 % of all walking). Then the way is looked for once on a fine grid round him, past everything that stands there. Same input, same way.
import type { Box } from "./agent";

type P2 = [number, number];
const CELL = 0.1, REACH = 3.2, SKIN = 0.21, MAN = 0.42, /** So near he passes one who stands, sideways, when there is no other way (m, axis to axis; estimate). */ PAST = 0.26;
interface Who { x: number; z: number; moving: boolean }

/** Way from p to q (or to the edge of the window in its direction) round boxes and men; null if there is none. */
export function freeWay(p: P2, q: P2, boxes: Box[], men: Who[], tight = false): P2[] | null {
  const n = Math.ceil((2 * REACH) / CELL) + 1, x0 = p[0] - REACH, z0 = p[1] - REACH, cost = new Float32Array(n * n).fill(1), cell = (v: number, o: number): number => Math.round((v - o) / CELL), inside = (i: number, k: number): boolean => i >= 0 && k >= 0 && i < n && k < n;
  const mark = (a: number, b: number, c: number, d: number, hit: (x: number, z: number) => number): void => { for (let i = Math.max(0, cell(a, x0)); i <= Math.min(n - 1, cell(b, x0)); i++) for (let k = Math.max(0, cell(c, z0)); k <= Math.min(n - 1, cell(d, z0)); k++) { const v = hit(x0 + i * CELL, z0 + k * CELL); if (v > cost[i * n + k]) cost[i * n + k] = v; } };
  // near his own place and where he is now he may be close to a thing; nobody walks through the thing itself
  const loose = (x: number, z: number): boolean => Math.hypot(x - p[0], z - p[1]) < 0.35 || Math.hypot(x - q[0], z - q[1]) < 0.6;
  // half a cell more, or a thin thing would lie between two points of the grid; one he is in already, or in which his place lies, lets him
  const has = (b: Box, x: number, z: number, r: number): boolean => x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r, within = (b: Box, x: number, z: number): boolean => has(b, x, z, CELL / 2 + 0.001) && !has(b, p[0], p[1], 0) && !has(b, q[0], q[1], 0);
  for (const b of boxes) mark(b.x0 - SKIN, b.x1 + SKIN, b.z0 - SKIN, b.z1 + SKIN, (x, z) => (x <= b.x0 - SKIN || x >= b.x1 + SKIN || z <= b.z0 - SKIN || z >= b.z1 + SKIN ? 0 : loose(x, z) && !within(b, x, z) ? 6 : 1e6));
  for (const m of men) mark(m.x - MAN, m.x + MAN, m.z - MAN, m.z + MAN, (x, z) => (Math.hypot(x - m.x, z - m.z) >= MAN ? 0 : loose(x, z) ? 4 : m.moving ? 8 : tight && Math.hypot(x - m.x, z - m.z) >= PAST ? 30 : 1e6));
  const start = cell(p[0], x0) * n + cell(p[1], z0), gi = cell(q[0], x0), gk = cell(q[1], z0), far = !inside(gi, gk), h = (i: number, k: number): number => Math.hypot(i - gi, k - gk);
  const best = new Float32Array(n * n).fill(Infinity), from = new Int32Array(n * n).fill(-1), done = new Uint8Array(n * n), heap: [number, number][] = [[0, start]]; best[start] = 0; cost[start] = 1;
  const push = (e: [number, number]): void => { heap.push(e); let c = heap.length - 1; while (c > 0) { const u = (c - 1) >> 1; if (heap[u][0] <= heap[c][0]) break; [heap[u], heap[c]] = [heap[c], heap[u]]; c = u; } };
  const pop = (): [number, number] => { const t = heap[0], l = heap.pop()!; if (heap.length) { heap[0] = l; let c = 0; for (;;) { let d = 2 * c + 1; if (d >= heap.length) break; if (d + 1 < heap.length && heap[d + 1][0] < heap[d][0]) d++; if (heap[c][0] <= heap[d][0]) break; [heap[c], heap[d]] = [heap[d], heap[c]]; c = d; } } return t; };
  let end = -1;
  while (heap.length) {
    const [, o] = pop(); if (done[o]) continue; done[o] = 1; const i = (o / n) | 0, k = o % n;
    if (far ? i === 0 || k === 0 || i === n - 1 || k === n - 1 : i === gi && k === gk) { end = o; break; }
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if ((!a && !b) || !inside(i + a, k + b)) continue; const w = (i + a) * n + k + b; if (done[w] || cost[w] >= 1e6 || (a && b && (cost[(i + a) * n + k] >= 1e6 || cost[i * n + k + b] >= 1e6))) continue; const g = best[o] + Math.hypot(a, b) * cost[w]; if (g < best[w] - 1e-6) { best[w] = g; from[w] = o; push([g + h(i + a, k + b), w]); } }
  }
  // shut in between a car and men who stand at their work (29 s at stand 21): he squeezes past one of them, and only then
  if (end < 0) return tight ? null : freeWay(p, q, boxes, men, true);
  const line: P2[] = []; for (let o = end; o >= 0; o = from[o]) line.unshift([x0 + ((o / n) | 0) * CELL, z0 + (o % n) * CELL]);
  // straight where nothing is between
  const sees = (a: P2, b: P2): boolean => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.ceil(L / 0.05); for (let s = 1; s < m; s++) if (cost[cell(a[0] + ((b[0] - a[0]) * s) / m, x0) * n + cell(a[1] + ((b[1] - a[1]) * s) / m, z0)] > 1) return false; return true; };
  const out: P2[] = []; let a = p, i = 0; while (i < line.length - 1) { let j = line.length - 1; while (j > i + 1 && !sees(a, line[j])) j--; out.push(line[j]); a = line[j]; i = j; }
  if (!far) { if (out.length) out[out.length - 1] = q; else out.push(q); } return out;
}
