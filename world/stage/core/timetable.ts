// 1913: the traffic of the trucks as a railway runs it (D310). The simulation is deterministic, so its rounds and its finished cars are known ahead. Every finished car, then every round in the
// order in which its men are free, gets its whole way from the dock to its stands and home in place and time before it sets off, through what is still free on a grid of lanes: places 0.55 m
// apart, a quarter of a second at a time. What it takes is reserved. Nothing is searched while somebody looks; whoever draws reads the ways.
// Pure: the same events give the same timetable, however they are handed in. Paces, places and margins: estimates.
import { course, deckOf, lasts, LOADS, places, slots, spot } from "../deliver";
import { A, CAR, EAST, HALL, NORTH, SHAFTS_FT, standAt, TRUCK_OPENINGS_Z, wx, wz } from "./plan";
import { dockAt, stopZ } from "./rounds";
import { wayOut, type Way } from "./way";

export const TICK = 250, CELL = 0.55;
export interface RoundIn { key: string; component: string; row: number; men: string[]; stands: number[]; dropT: number[]; startT: number; endT: number }
/** A finished car: done at `t`; the next part for its stand is down at `next`. */
export interface OutIn { unit: number; stand: number; t: number; next: number }
/** A round as it is drawn: node of the grid at every tick from `t0`. */
export interface Trip { key: string; r: RoundIn; truck: number; crew: number; /** ms at which its men are at the dock. */ ready: number; t0: number; path: number[]; /** For every stand: node, tick of its coming, of its going, of the part being down. */ stops: { n: number; come: number; go: number; down: number }[]; dock: number; home: number; /** Tick at which it is home. */ end: number }
export interface CarOut { unit: number; stand: number; go: number; s: number[]; way: Way }

// ------------------------------------------------------------------ lanes
interface Grid { N: number; x: Float32Array; z: Float32Array; h: Float32Array; sin: Float32Array; cos: Float32Array; halt: Uint8Array; /** 1: a lane by which one only comes home. */ south: Uint8Array; tail: Int32Array[]; /** Ways out of a node. */ first: Int32Array; to: Int32Array; dear: Float32Array; /** And into it. */ back: Int32Array; by: Int32Array; pocket: number[][]; dock: Map<number, number>; near(x: number, z: number, r: number): number[]; cell(z: number): number }
let made: Grid | undefined;
export const grid = (): Grid => (made ??= lanes());
function lanes(): Grid {
  const X: number[] = [], Z: number[] = [], H: number[] = [], next: number[][] = [], extra: number[][] = [], halt: number[] = [], behind: number[] = [];
  const node = (x: number, z: number, h: number, can = true): number => { X.push(x); Z.push(z); H.push(h); next.push([]); extra.push([]); halt.push(can ? 1 : 0); behind.push(-1); return X.length - 1; };
  const edge = (a: number, b: number, c = 0): void => { next[a].push(b); extra[a].push(c); };
  const top = wz(A.crossY) - 1.1, n = Math.floor((top - wz(733)) / CELL), zAt = (i: number): number => top - i * CELL;
  const lane = (x: number, south: boolean): number[] => { const l = Array.from({ length: n }, (_, i) => node(x, zAt(i), south ? 0 : NORTH)); for (let i = 0; i + 1 < n; i++) { const [a, b] = south ? [l[i + 1], l[i]] : [l[i], l[i + 1]]; edge(a, b); behind[b] = a; } return l; };
  /** From one lane to another: three cells along, one step aside. */
  const change = (a: number[], b: number[], south: boolean, cost: number, ok = (_z: number): boolean => true): void => { for (let i = 0; i + 3 < n; i++) { const p = south ? a[i + 3] : a[i], q = south ? b[i] : b[i + 3]; if (!ok(zAt(i + 1.5))) continue; const h = Math.atan2(X[q] - X[p], Z[q] - Z[p]); let k = p; for (const u of [1 / 3, 2 / 3]) { const m = node(X[p] + (X[q] - X[p]) * u, Z[p] + (Z[q] - Z[p]) * u, h, false); edge(k, m, k === p ? cost : 0); k = m; } edge(k, q); } };
  /** Straight across. */
  const across = (a: number[], b: number[], cost: number, ok = (_z: number): boolean => true): void => { for (let i = 1; i < n; i++) if (ok(zAt(i))) link(a[i], b[i], cost); };
  const link = (a: number, b: number, c = 0): void => { const k = Math.max(1, Math.round(Math.hypot(X[b] - X[a], Z[b] - Z[a]) / CELL)), h = Math.atan2(X[b] - X[a], Z[b] - Z[a]); let p = a; for (let i = 1; i < k; i++) { const m = node(X[a] + ((X[b] - X[a]) * i) / k, Z[a] + ((Z[b] - Z[a]) * i) / k, h, false); edge(p, m, i === 1 ? c : 0); p = m; } edge(p, b, k === 1 ? c : 0); };
  const [E, W] = A.rows, P0 = lane(wx(E.pocket), false), L0 = lane(wx(E.lane), false), B0 = lane(wx(E.back), true), S0 = lane(wx(E.lane), true), Q0 = lane(wx(E.pocket), true);
  // the window aisle: where a car comes, all who are in its lanes stand or go in the pocket
  change(P0, L0, false, 1.5); change(L0, P0, false, 0.5); change(B0, S0, true, 1.5); change(S0, B0, true, 0); change(S0, Q0, true, 0.5); change(Q0, S0, true, 0.5); across(L0, B0, 1); across(P0, B0, 3); across(P0, S0, 4);
  // the west aisle: a car needs all of it. North on the far side of the columns, across between two of them, home by the west bay; beside the shafts there is one lane for both ways
  const P1 = lane(wx(W.pocket), false), L1 = lane(wx(W.lane), false), B1 = lane(wx(W.back), true), S1 = lane(wx(W.lane), true), N1 = lane(wx(BAY), false), M1 = lane(wx(W.back), false);
  const open = (d: number) => (z: number): boolean => TRUCK_OPENINGS_Z.some((m) => Math.abs(m - z) < d), shaft = (m: number) => (z: number): boolean => SHAFTS_FT.some((q) => z < wz(q.Y[0]) + m && z > wz(q.Y[1]) - m);
  for (let i = 0; i < n; i++) { if (shaft(1.6)(zAt(i))) cut(N1[i]); if (!shaft(6)(zAt(i))) cut(M1[i]); }
  function cut(k: number): void { next[k] = []; extra[k] = []; for (const l of [N1, M1]) { const j = l.indexOf(k); if (j > 0) { const a = l[j - 1], e = next[a].indexOf(k); if (e >= 0) { next[a].splice(e, 1); extra[a].splice(e, 1); } } } }
  change(P1, L1, false, 1.5); change(L1, P1, false, 0.5); change(N1, M1, false, 0, shaft(5)); change(M1, N1, false, 0, shaft(5));
  across(L1, B1, 1, open(0.8)); across(P1, B1, 3, open(0.8)); across(S1, B1, 1, open(0.8)); across(P1, S1, 4); across(N1, L1, 1, open(0.8)); across(N1, P1, 1, open(0.8));
  // between two columns one may stand until a car is past
  const xs = wx(767.9); for (const m of TRUCK_OPENINGS_Z) { const i = Math.round((top - m) / CELL); if (i < 6 || i + 6 >= n) continue; const s = [i - 1, i, i + 1].map((k) => node(xs, zAt(k), NORTH)); edge(s[0], s[1]); edge(s[1], s[2]); link(L1[i - 4], s[0], 2); link(s[2], L1[i + 4]); }
  // the streets before the docks and behind them, a line each way
  const xW = wx(745), nx = Math.floor((wx(816.1) - xW) / CELL), before = wz(A.crossY), back = (dockAt(0)[1] + 0.95 + wz(A.dockStockY) - 0.4) / 2;
  const street = (z: number, east: boolean): number[] => { const l = Array.from({ length: nx + 1 }, (_, i) => node(xW + i * CELL, z, east ? EAST : -EAST)); for (let i = 0; i < nx; i++) { const [a, b] = east ? [l[i], l[i + 1]] : [l[i + 1], l[i]]; edge(a, b); behind[b] = a; } return l; };
  const at = (k: number): number => Math.max(0, Math.min(nx, k)), off = (l: number[], x: number, east: boolean): number => { const i = (x - xW) / CELL, m = node(x, Z[l[0]], east ? EAST : -EAST); edge(l[at(east ? Math.ceil(i) - 1 : Math.floor(i) + 1)], m); return m; }, on = (l: number[], x: number, east: boolean): number => { const i = (x - xW) / CELL, m = node(x, Z[l[0]], east ? EAST : -EAST, false); edge(m, l[at(east ? Math.floor(i) + 1 : Math.ceil(i) - 1)]); return m; };
  const FE = street(before - 0.41, true), FW = street(before + 0.41, false), HE = street(back + 0.4, true), HW = street(back - 0.4, false);
  for (const l of [P0, L0, P1, L1, N1]) { link(off(FE, X[l[0]], true), l[0]); link(off(FW, X[l[0]], false), l[0]); }
  for (const l of [B0, B1]) { const m = node(X[l[0]], wz(A.dockY - 1), 0); link(l[0], m); link(m, on(HE, X[m], true)); link(m, on(HW, X[m], false)); }
  const dock = new Map<number, number>(); for (const k of DOCKS) { const [x, z] = dockAt(k), d = node(x, z, NORTH); dock.set(k, d); link(d, on(FE, x, true)); link(d, on(FW, x, false)); link(off(HE, x, true), d); link(off(HW, x, false), d); }
  const N = X.length, south = new Uint8Array(N); for (const l of [B0, S0, Q0, B1, S1]) for (const k of l) south[k] = 1;
  const first = new Int32Array(N + 1), to: number[] = [], dear: number[] = []; for (let k = 0; k < N; k++) { first[k] = to.length; next[k].forEach((q, i) => { to.push(q); dear.push(extra[k][i]); }); } first[N] = to.length;
  const from = Array.from({ length: N }, () => [] as number[]); next.forEach((l, k) => l.forEach((q) => from[q].push(k))); const inOf = new Int32Array(N + 1); from.forEach((l, k) => (inOf[k + 1] = inOf[k] + l.length));
  const step = (k: number, m: number): number => { while (m-- > 0 && k >= 0) k = behind[k]; return k; }, tail = [5, 6, 8, 9].map((m) => Int32Array.from({ length: N }, (_, k) => step(k, m)));
  const box = new Map<number, number[]>(), key = (x: number, z: number): number => Math.floor(x / 2) * 1000 + Math.floor(-z / 2); for (let k = 0; k < N; k++) { const q = key(X[k], Z[k]); (box.get(q) ?? box.set(q, []).get(q)!).push(k); }
  const near = (x: number, z: number, r: number): number[] => { const o: number[] = []; for (let i = Math.floor((x - r) / 2); i <= Math.floor((x + r) / 2); i++) for (let j = Math.floor((-z - r) / 2); j <= Math.floor((-z + r) / 2); j++) for (const k of box.get(i * 1000 + j) ?? []) if (Math.abs(X[k] - x) <= r && Math.abs(Z[k] - z) <= r) o.push(k); return o; };
  return { N, x: Float32Array.from(X), z: Float32Array.from(Z), h: Float32Array.from(H), sin: Float32Array.from(H, Math.sin), cos: Float32Array.from(H, Math.cos), halt: Uint8Array.from(halt), south, tail, first, to: Int32Array.from(to), dear: Float32Array.from(dear), back: inOf, by: Int32Array.from(from.flat()), pocket: [P0, P1], dock, near, cell: (z) => Math.max(1, Math.min(n - 1, Math.round((top - z) / CELL))) };
}
/** Lane north in the west bay (ft, estimate). */
const BAY = 761.7;
/** Docks that a truck can use: none on the ways home. */
export const DOCKS: number[] = Array.from({ length: A.dockCols }, (_, k) => k).filter((k) => A.rows.every((r) => Math.abs(dockAt(k)[0] - wx(r.back)) >= 0.62));

// ------------------------------------------------------------------ shapes on the ground
/** A truck: three circles and the man at its bar (m behind its middle). */
const BODY = [0.58, 0, -0.58, -1.65], RAD = [0.31, 0.31, 0.31, 0.2], MAN = 0.18, EASY = 0.03;
/** Things as circles [x, z, r], and one box. */
export interface Shape { c: number[]; box?: [x: number, z: number, sin: number, cos: number, hx: number, hz: number] }
export function truckShape(x: number, z: number, h: number, men: readonly number[] = []): Shape { const s = Math.sin(h), c = Math.cos(h), o: number[] = []; for (let i = 0; i < 4; i++) o.push(x + BODY[i] * s, z + BODY[i] * c, RAD[i]); for (let i = 0; i < men.length; i += 2) o.push(men[i], men[i + 1], MAN); return { c: o }; }
/** A finished car with the two men who push it. */
export function carShape(p: { x: number; z: number; heading: number }): Shape { const s = Math.sin(p.heading), c = Math.cos(p.heading), m = (CAR.front - CAR.rear) / 2, o: number[] = []; for (const l of [0.45, -0.45]) o.push(p.x - 2.25 * s + l * c, p.z - 2.25 * c - l * s, MAN); return { c: o, box: [p.x + m * s, p.z + m * c, s, c, CAR.hub, (CAR.front + CAR.rear) / 2] }; }
/** How deep a circle is in it (m, below 0: clear). */
export function into(x: number, z: number, r: number, q: Shape): number {
  let w = -1; const c = q.c; for (let i = 0; i < c.length; i += 3) { const d = r + c[i + 2] - Math.hypot(c[i] - x, c[i + 1] - z); if (d > w) w = d; }
  if (q.box) { const [bx, bz, s, k, hx, hz] = q.box, dx = x - bx, dz = z - bz, l = Math.max(0, Math.abs(dx * k - dz * s) - hx), a = Math.max(0, Math.abs(dx * s + dz * k) - hz), d = r - Math.hypot(l, a); if (d > w) w = d; } return w;
}
export function truckInto(x: number, z: number, s: number, c: number, q: Shape): number { let w = -1; for (let i = 0; i < 4; i++) { const d = into(x + BODY[i] * s, z + BODY[i] * c, RAD[i], q); if (d > w) w = d; } return w; }

// ------------------------------------------------------------------ what is reserved
/** Ticks that are kept at once (17 min): the newest over the oldest. */
const RING = 4096, REACH = 4.4, LONGEST = 2400;
class Book {
  readonly w: number; private readonly body: Uint32Array; private readonly man: Uint32Array; private low = -Infinity;
  constructor(private readonly g: Grid) { this.w = Math.ceil(g.N / 32); this.body = new Uint32Array(this.w * RING); this.man = new Uint32Array(this.w * RING); }
  /** Nothing before this tick is asked for any more. */
  clear(t: number): void { if (this.low === -Infinity) { this.low = t; return; } for (; this.low < t; this.low++) { const k = (((this.low % RING) + RING) % RING) * this.w; this.body.fill(0, k, k + this.w); this.man.fill(0, k, k + this.w); } }
  private taken(q: Shape, x: number, z: number): { body: number[]; man: number[] } { const g = this.g, body: number[] = [], man: number[] = []; for (const n of g.near(x, z, REACH)) { if (truckInto(g.x[n], g.z[n], g.sin[n], g.cos[n], q) > EASY) body.push(n); if (into(g.x[n], g.z[n], MAN, q) > EASY) man.push(n); } return { body, man }; }
  put(q: Shape, x: number, z: number, t0: number, t1: number): void { const { body, man } = this.taken(q, x, z); for (let t = Math.max(t0, this.low); t <= t1; t++) { const k = (((t % RING) + RING) % RING) * this.w; for (const n of body) this.body[k + (n >> 5)] |= 1 << (n & 31); for (const n of man) this.man[k + (n >> 5)] |= 1 << (n & 31); } }
  /** The taken places at a tick for a truck with so many men behind the one at its bar. */
  at(t: number): { body: Uint32Array; man: Uint32Array } { const k = (((t % RING) + RING) % RING) * this.w; return { body: this.body.subarray(k, k + this.w), man: this.man.subarray(k, k + this.w) }; }
  free(n: number, t0: number, t1: number): boolean { const b = 1 << (n & 31), i = n >> 5; for (let t = t0; t <= t1; t++) if (this.body[(((t % RING) + RING) % RING) * this.w + i] & b) return false; return true; }
}
/** A place where he may stand for a stage of his way: a stand, or at the end a dock. Ticks. */
interface Goal { n: number; /** Dear by so much (the men have farther to walk). */ q: number; /** From his coming until the part is down, and until he can go on. */ down: number; stay: number; /** The place is not free before this tick. */ from?: number }
interface Stage { goals: Goal[]; /** Tick at which the part should be down, and before which it must not be. */ due: number; floor: number; /** South and north end of where he looks for a way. */ z0: number; z1: number }
/** What things cost, in seconds that all parts together come late: a cell of way, a change of lane, a second on the way home, a second that a part lies there sooner than EASILY before its moment. Estimates. */
const LATE = 3, GOING = 0.02, CHANGE = 0.4, HOMEWARD = 0.6, SOONER = 0.1, EASILY = 20, PER = TICK / 1000;
const FAR = 65535;
/** Search in place and time over the whole round at once, stop after stop and home: a tick is a step of one cell or a wait. Only what is free may be used, at no moment anything else; what comes out is the cheapest there is on this grid. */
class Finder {
  steps = 0; private readonly cost: Float32Array[] = []; private readonly idx: Int32Array[] = []; private readonly far: Uint16Array[] = []; private st = new Int32Array(1 << 21); private up = new Int32Array(1 << 21); private at = new Int32Array(1 << 21);
  constructor(private readonly g: Grid, private readonly book: Book) {}
  /** `t0`: tick from which he can set out. Returns the node at every tick and for every stop its goal, the tick of coming, of the part being down, of going on. */
  go(start: number, t0: number, stages: readonly Stage[], tail: number, wide: number): { path: number[]; stops: { goal: number; come: number; down: number; go: number }[] } | null {
    const g = this.g, N = g.N, { first, to, dear, halt, z, tail: T } = g, B = this.book, S = stages.length; while (this.cost.length < S + 1) { this.cost.push(new Float32Array(N).fill(Infinity)); this.idx.push(new Int32Array(N)); }
    const way = stages.map((q, j) => this.steps_(j, q, j < S - 1)); const goalAt = stages.map((q) => new Map(q.goals.map((e, i) => [e.n, i]))), D = stages.map((q) => Math.min(...q.goals.map((e) => e.down))), Y = stages.map((q) => Math.min(...q.goals.map((e) => e.stay)));
    // the least that is still to come from a stage on, when he is at its stop at tick a: how late everything will be
    const ahead: Map<number, number>[] = stages.map(() => new Map()), least = (j: number, a: number): number => { let v = ahead[j].get(a); if (v !== undefined) return v; v = 0; for (let i = j, t = a; i < S; i++) { if (i === S - 1) break; v += LATE * PER * Math.max(0, t + D[i] - stages[i].due); if (i < S - 2) t += Y[i] + Math.min(...stages[i].goals.map((e) => way[i + 1][e.n])); } ahead[j].set(a, v); return v; };
    const f = (n: number, j: number, t: number, c: number): number => { const d = way[j][n]; return c + d * GOING + (j === S - 1 ? d * HOMEWARD * PER : least(j, t + d)); };
    const later = new Map<number, [state: number, cost: number, up: number][]>(); let act: number[] = [start], nxt: number[] = [], cnt = 1, low = Infinity, best = Infinity, bi = -1, t = t0; this.st[0] = start; this.up[0] = -1; this.at[0] = t0; const now = new Float32Array(1 << 0); void now;
    let cur: number[] = [0]; // cost of the active states, beside them
    const stopAt = (n: number, j: number, t: number, c: number, i: number): void => {
      const k = goalAt[j].get(n); if (k === undefined) return; const q = stages[j], e = q.goals[k]; if (t < (e.from ?? -Infinity)) return; if (j === S - 1) { if (c + e.q < best) { best = c + e.q; bi = i; } return; }
      const down = Math.max(t + e.down, q.floor), go = Math.ceil(t + e.stay + down - t - e.down), l = (down - q.due) * PER, d = c + e.q + LATE * Math.max(0, l) + SOONER * Math.max(0, -l - EASILY); if (!B.free(n, t + 1, go)) return; (later.get(go) ?? later.set(go, []).get(go)!).push([(j + 1) * N + n, d, i]);
    };
    let alive = 0;
    for (; t - t0 < LONGEST && (act.length || later.size); t++) {
      const { body, man } = B.at(t + 1), clear = (n: number): boolean => { if (body[n >> 5] & (1 << (n & 31))) return false; for (let k = 0; k < tail; k++) { const q = T[k + 1][n]; if (q >= 0 && man[q >> 5] & (1 << (q & 31))) return false; } return true; };
      nxt = []; let f2 = Infinity; const base = cnt; void base;
      const reach = (n: number, j: number, c: number, from: number): void => { const C = this.cost[j]; if (c >= C[n]) return; if (C[n] === Infinity) { nxt.push(j * N + n); this.idx[j][n] = from; } else this.idx[j][n] = from; C[n] = c; };
      for (let a = 0; a < act.length; a++) {
        const s = act[a], j = (s / N) | 0, n = s - j * N, c = cur[a], e0 = f(n, j, t, c); if (e0 >= best || e0 > low + wide) continue; this.steps++; const i = alive + a, q = stages[j], more = j === S - 1 ? HOMEWARD * PER : 0;
        if (halt[n] && (clear(n) || n === start)) reach(n, j, c + more + (n === start ? 0 : 0.005), i);
        for (let e = first[n]; e < first[n + 1]; e++) { const m = to[e]; if (z[m] > q.z0 || z[m] < q.z1 || way[j][m] === FAR || !clear(m)) continue; reach(m, j, c + more + GOING + dear[e] * CHANGE, i); }
      }
      for (const [s, c, i] of later.get(t + 1) ?? []) { const j = (s / N) | 0; reach(s - j * N, j, c, i); } later.delete(t + 1);
      // write the new places down
      if (cnt + nxt.length >= this.st.length) this.grow(); alive = cnt; cur = new Array<number>(nxt.length);
      for (let a = 0; a < nxt.length; a++) { const s = nxt[a], j = (s / N) | 0, n = s - j * N, c = this.cost[j][n]; this.cost[j][n] = Infinity; cur[a] = c; this.st[cnt] = s; this.up[cnt] = this.idx[j][n]; this.at[cnt] = t + 1; const e = f(n, j, t + 1, c); if (e < f2) f2 = e; stopAt(n, j, t + 1, c, cnt); cnt++; }
      act = nxt; low = f2; if (f2 >= best && !later.size) break; if (best < Infinity && ![...later.values()].some((l) => l.some((q) => q[1] < best)) && f2 >= best) break;
    }
    if (bi < 0) { this.why = `t ${t - t0} act ${act.length} later ${later.size} stages reached ${[...new Set(Array.from(this.st.subarray(0, cnt), (q) => (q / N) | 0))].join(' ')} of ${S}`; return null; } const path: number[] = [], stops: { goal: number; come: number; down: number; go: number }[] = [];
    for (let i = bi; i >= 0; i = this.up[i]) { const s = this.st[i], j = (s / N) | 0, n = s - j * N, u = this.up[i]; path.push(n); if (u >= 0) { const j2 = (this.st[u] / N) | 0; if (j2 !== j) { const k = goalAt[j2].get(n)!, e = stages[j2].goals[k], come = this.at[u], go = this.at[i]; stops.push({ goal: k, come, down: Math.max(come + e.down, stages[j2].floor), go }); for (let x = come + 1; x < go; x++) path.push(n); } } }
    return { path: path.reverse(), stops: stops.reverse() };
  }
  /** For every place the fewest steps to a stop of this stage, FAR if none can be reached: a lane that has passed it, a gap between columns that lets out beyond it. */
  private steps_(j: number, q: Stage, out: boolean): Uint16Array { const g = this.g, { z, south, back, by } = g, d = (this.far[j] ??= new Uint16Array(g.N)).fill(FAR); let l = q.goals.map((e) => e.n); for (const n of l) d[n] = 0; for (let k = 1; l.length; k++) { const o: number[] = []; for (const n of l) for (let e = back[n]; e < back[n + 1]; e++) { const m = by[e]; if (d[m] !== FAR || z[m] < q.z1 || z[m] > q.z0 || (out && south[m])) continue; d[m] = k; o.push(m); } l = o; } return d; }
  private grow(): void { for (const k of ["st", "up", "at"] as const) { const o = this[k], n = new Int32Array(o.length * 2); n.set(o); this[k] = n; } }
}

// ------------------------------------------------------------------ the timetable
export interface Marks { /** Share of the usual seconds in which parts are lifted and laid down. */ work: number; /** s before its moment by which a part is down if there is time. */ spare: number; /** s before its moment at the soonest. */ early: number; trucks: number; racks: number; wide: number; /** Cells (0.55 m) to either side of its place at which a truck may stop. */ reach: number; /** s between two waves of finished cars at the door, 0: each goes at once. */ wave: number }
export const MARKS: Marks = { work: 0.8, spare: 10, early: 60, trucks: 47, racks: 8, wide: 80, reach: 12, wave: 0 };
/** Men who come home are at the stock and back at the bar with something on the deck after so many ms; a car's men are there this long after it is done; how long ahead of all others the cars are planned. */
const SETOFF = 2500, HANDS = 4000, CARS_AHEAD = 480_000, /** Rounds are planned in the order in which their first part is due, this long before it. */ AHEAD = 200_000;
const single = (comp: string): boolean => LOADS[comp].pieces.length === 1 && LOADS[comp].pieces[0].men.length === 1;
interface Truck { id: number; rack: boolean; dock: number; /** ms at which it is home. */ free: number; /** The round its men have next, if they take it again. */ next?: string }
export class Timetable {
  readonly trips: Trip[] = []; readonly cars: CarOut[] = [];
  readonly g = grid(); private readonly book = new Book(this.g); readonly find = new Finder(this.g, this.book);
  private readonly rounds: RoundIn[] = []; private readonly outs: OutIn[] = []; private readonly queue = new Map<string, RoundIn[]>();
  private readonly men = new Map<string, number>(); private readonly trucks: Truck[] = []; /** Who has a dock last, and until which tick. */ private readonly slot = new Map<number, { truck: number; until: number; /** Tick at which the next one comes. */ next?: number }[]>(DOCKS.map((k) => [k, []]));
  readonly count = { noTruck: 0, crowded: 0, again: 0, none: 0, carWaits: [] as number[], tight: 0 };
  constructor(private readonly comps: readonly string[], readonly t0: number, private readonly m: Marks = MARKS) { this.book.clear(this.tk(t0)); }
  private tk(ms: number): number { return ms / TICK; }
  /** What the simulation will do, in the order of time. */
  feed(rounds: readonly RoundIn[], outs: readonly OutIn[]): void { for (const r of rounds) { this.rounds.push(r); for (const q of r.men) (this.queue.get(q) ?? this.queue.set(q, []).get(q)!).push(r); } this.outs.push(...outs); this.rounds.sort((a, b) => a.startT - b.startT || (a.key < b.key ? -1 : 1)); this.outs.sort((a, b) => a.t - b.t || a.unit - b.unit); }
  private home(c: string): number { return ((this.comps.indexOf(c) + 0.5) / this.comps.length) * A.dockCols - 0.5; }
  /** Plans everything that begins before `until` (ms); what the simulation does until some minutes after that must have been handed in. */
  plan(until: number): void {
    for (;;) {
      let r: RoundIn | null = null, tr = Infinity, rdy = 0; for (const q of this.rounds) { if (q.startT > until + 100_000) break; if (q.men.some((m) => this.queue.get(m)![0] !== q)) continue; const t = Math.max(...q.men.map((m) => this.men.get(m) ?? q.startT), q.startT - 90_000); const key = q.dropT[0] - AHEAD; if (key < tr) { [tr, r] = [key, q]; rdy = t; } }
      const o = this.outs[0], tc = o ? o.t - CARS_AHEAD : Infinity; const t = Math.min(tr, tc);
      if (t >= until || t === Infinity) return; this.book.clear(Math.floor(this.tk(t) - 40));
      if (tc === t) { this.outs.shift(); this.roll(o); } else { this.rounds.splice(this.rounds.indexOf(r!), 1); for (const m of r!.men) this.queue.get(m)!.shift(); this.round(r!, rdy); }
    }
  }
  /** A finished car goes as soon as its two men have hold of it, unless another comes past. */
  private roll(o: OutIn): void {
    const way = wayOut(o.stand), s = profile(way), first = Math.ceil(this.tk(o.t + HANDS)), last = Math.floor(this.tk(o.next)) - 24, x1 = HALL.maxX + 2.5; let go = first;
    const hits = (): boolean => { for (const c of this.cars) { if (c.go > go + s.length || c.go + c.s.length < go) continue; for (let i = 0; i < s.length; i += 2) { const j = go + i - c.go; if (j >= c.s.length) break; const p = way.at(s[i]); if (p.x > x1) break; const q = c.way.at(c.s[Math.max(0, j)]); if (q.x < x1 && Math.hypot(p.x - q.x, p.z - q.z) < 4.6) return true; } } return false; };
    const door = Math.max(0, s.findIndex((q) => way.at(q).x > wx(A.rows[0].back) + 1.5)), P = this.tk(this.m.wave * 1000), off = (): boolean => P > 0 && (((go + door) % P) + P) % P > P / 4; if (P > 0) { while (off() && go < last) go++; if (off()) { go = first; this.count.tight++; } }
    while (hits()) { if (go >= last) { this.count.tight++; break; } go += 2; } this.count.carWaits.push(((go - first) * TICK) / 1000);
    this.cars.push({ unit: o.unit, stand: o.stand, go, s, way }); for (let i = 0; i < s.length; i++) { const p = way.at(s[i]); if (p.x > x1) break; this.book.put(carShape(p), p.x, p.z, go + i - 1, go + i + 1); }
  }
  private round(r: RoundIn, ready: number): void {
    const g = this.g, M = this.m, n = r.stands.length, sl = slots(r.component, n), one = single(r.component), crew = one ? Math.min(2, r.men.length) : places(LOADS[r.component]).length, P = wx(A.rows[r.row].pocket), rack = r.component === "wheels", want = this.home(r.component);
    // the truck they came home with; else one that stands there, the nearest to the stock; else another one, or the next that comes home
    const near = (a: number): number => Math.abs(a - want), mine = this.trucks.filter((q) => q.rack === rack && q.next === undefined).sort((a, b) => Math.max(0, a.free - ready - 2000) - Math.max(0, b.free - ready - 2000) || near(a.dock) - near(b.dock) || a.id - b.id); let tr = this.trucks.find((q) => q.next === r.key) ?? (mine[0]?.free <= ready + 2000 ? mine[0] : undefined);
    if (!tr && this.trucks.filter((q) => q.rack === rack).length < (rack ? M.racks : M.trucks - M.racks)) { const a = this.tk(ready) - 8, k = DOCKS.filter((q) => (this.last(q)?.until ?? -Infinity) <= a).sort((p, q) => near(p) - near(q) || p - q)[0]; if (k !== undefined) { tr = { id: this.trucks.length + 1, rack, dock: k, free: 0 }; this.trucks.push(tr); this.book_(k, tr.id, Infinity); } }
    if (!tr) { tr = mine[0]; this.count.noTruck++; } if (!tr) { for (const m of r.men) this.men.set(m, r.endT); return; } delete tr.next;
    const from = Math.ceil(this.tk(Math.max(ready, tr.free) + SETOFF)), pre = (one ? 1900 : 2300) * M.work, W = M.work;
    const zs = r.stands.map((k, j) => stopZ(r.component, k, sl[n - 1 - j])), stages: Stage[] = r.stands.map((k, j) => {
      const c = g.cell(zs[j]), goals = Array.from({ length: 2 * M.reach + 1 }, (_, i) => (i % 2 ? (i + 1) / 2 : -i / 2)).filter((o) => c + o > 0 && c + o < g.pocket[r.row].length).map((o) => {
        const node = g.pocket[r.row][c + o], z = g.z[node], K = course({ comp: r.component, unit: sl[n - 1 - j], from: deckOf({ x: P, z, heading: NORTH }, r.row), to: k }), foot = spot({ load: { ...K.c, down: true }, phase: "release", u: 1, slot: 0 }), down = pre + lasts(K) * W, clear = pre + (K.ms.reach + K.ms.grip + K.ms.lift) * W + 350, all = down + K.ms.release * W + 1000 * (0.9 + Math.hypot(foot.x - P, foot.z - (z + 1.65)) / 1.6);
        return { n: node, q: Math.abs(o) * 0.4, down: 3 + down / TICK, stay: Math.ceil(3 + (one && crew > 1 && j < n - 1 ? clear : all) / TICK) + 2, all: all / TICK }; });
      let floor = this.tk(r.dropT[j] - M.early * 1000); for (const q of this.cars) if (q.stand === k && q.go * TICK < r.dropT[j] + 3000 && q.go * TICK > r.dropT[j] - 200_000) floor = Math.max(floor, q.go + 14);
      return { goals, due: this.tk(r.dropT[j] - M.spare * 1000), floor, z0: j ? g.z[g.pocket[r.row][g.cell(zs[j - 1])]] + 5 : Infinity, z1: zs[j] - (M.reach + 0.6) * CELL /* past it there is no way back */ };
    });
    // one-man parts: the truck goes on when the one who set down the last part is back at its bar
    if (one && crew > 1) for (let j = 1; j < n; j++) { const a = stages[j - 1].goals[0] as Goal & { all: number }, d = Math.abs(zs[j] - zs[j - 1]), need = Math.ceil(a.all - (a.stay - 5) + (1000 * (d / 1.6 - d / 2.2)) / TICK) + 6; for (const e of stages[j].goals) e.stay = Math.max(e.stay, need); }
    const stand = this.slot.get(tr.dock)!.find((q) => q.truck === tr.id && q.until >= from - 14) ?? this.last(tr.dock)!, nx = this.queue.get(r.men[0])?.[0], again = !!nx && (nx.component === "wheels") === rack && !this.trucks.some((q) => q.next === nx.key), to = this.home(again ? nx!.component : r.component);
    // up the aisle, round, and by the street behind the docks to one that is free then, near the place where its next load lies
    const docks = DOCKS.map((k) => ({ k, n: g.dock.get(k)!, down: 0, stay: 0, q: Math.abs(k - to) * 0.2, from: k === tr!.dock ? -Infinity : (this.last(k)?.until ?? -Infinity) + 4 })).filter((q) => q.from < Infinity && !(q.k === tr!.dock && this.last(q.k) !== stand)); stages.push({ goals: docks, due: Infinity, floor: 0, z0: Infinity, z1: zs[n - 1] - 25 });
    let best: ReturnType<Finder["go"]> = null; for (const k of [1, 5, Infinity]) { best = this.find.go(g.dock.get(tr.dock)!, from, stages, crew - 1, M.wide * k); if (best) break; this.count.again++; } if (!best) { this.count.none++; tr.next = undefined; for (const m of r.men) this.men.set(m, r.endT); return; }
    let i0 = 0; while (best.path[i0 + 1] === best.path[0]) i0++; best.path.splice(0, i0); const t0 = from + i0, end = t0 + best.path.length - 1, dock = docks.find((q) => q.n === best.path[best.path.length - 1])!.k, trip: Trip = { key: r.key, r, truck: tr.id, crew, ready, t0, path: best.path, stops: best.stops.map((q, j) => ({ n: stages[j].goals[q.goal].n, come: q.come, go: q.go, down: q.down })), dock: tr.dock, home: dock, end };
    if ((stand.next ?? Infinity) < t0 + 12) this.count.crowded++; stand.until = t0 + 12;
    const was = this.last(dock); if (was) was.next = end; tr.dock = dock; tr.free = end * TICK; for (const m of r.men) this.men.set(m, tr.free); this.book_(dock, tr.id, again ? Math.max(this.leaves(nx!, dock, 30) + 12, this.tk(Math.max(nx!.startT, tr.free) + SETOFF) + 24) : Infinity); if (again) tr.next = nx!.key;
    this.write(trip, 0); this.trips.push(trip);
  }
  private last(k: number): { truck: number; until: number; next?: number } | undefined { const l = this.slot.get(k)!; return l[l.length - 1]; }
  private book_(k: number, truck: number, until: number): void { this.slot.get(k)!.push({ truck, until }); }
  /** Tick at which a round sets off so that its first part is down `spare` before its moment, if nobody is in the way. */
  private leaves(r: RoundIn, dock: number, work: number): number { const [x, z] = dockAt(dock); return Math.floor(this.tk(r.dropT[0] - this.m.spare * 1000) - work - (Math.abs(z - standAt(r.stands[0]).z) + Math.abs(x - wx(A.rows[r.row].pocket))) / CELL - 6); }
  /** Takes its places from the i-th tick of its way on. */
  private write(trip: Trip, from: number): void {
    const g = this.g, p = trip.path; for (let i = from; i < p.length;) { let e = i; while (e + 1 < p.length && p[e + 1] === p[i]) e++; const n = p[i], stop = trip.stops.some((q) => q.n === n && trip.t0 + e > q.come && trip.t0 + i < q.go), men: number[] = []; if (!stop && i > 6) for (let j = 1; j < trip.crew; j++) { const b = p[Math.max(0, i - Math.round((1.65 + 0.88 * j) / CELL) - 1)]; men.push(g.x[b], g.z[b]); }
      this.book.put(truckShape(g.x[n], g.z[n], g.h[n], men), g.x[n], g.z[n], trip.t0 + i - 1, trip.t0 + e + 1); i = e + 1; }
  }
}
/** Metres of its way a pushed car has done, a quarter of a second at a time, when nothing stops it. */
function profile(way: Way): number[] {
  const s = [0]; let v = 0, q = 0; while (q < way.total - 0.02 && s.length < 4000) { const stop = way.stops.find((e) => e > q + 0.005); let want = 1.3; if (stop !== undefined) want = Math.min(want, 0.05 + Math.sqrt(1.2 * (stop - q))); if (way.at(q + 0.02).back) want = Math.min(want, 0.6);
    for (let k = 0; k < 5; k++) { v += Math.max(-0.1, Math.min(0.035, want - v)); q += Math.min(way.total - q, v * 0.05, stop === undefined ? Infinity : stop - q + 0.006); } s.push(q); } return s;
}
