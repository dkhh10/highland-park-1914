// The way of a car on its own wheels (F37): the rear axle follows the path, the front wheels are steered, so nothing skids. Straights and turns of one
// circle; the steering is turned over RAMP metres, not at once. Where an aisle is too short for that circle the car is shifted back once.
// Wheelbase: S001 p.20. Circle: estimate (no period source found): 2.8 m at the rear axle, 42 degrees at the front wheels.

import { hyp } from "./hyp";
import found from "./ways1913.json";
import { A, B, CAR, COLUMN_X, COLUMN_Z, COLUMN_HALF, HALL, KIT_AT, KIT_BOX, local, NORTH, SHAFTS_FT, standAt, standHeading, wx, wz } from "./plan";

export const CIRCLE = 2.8, RAMP = 0.9;
const BASE = 2 * CAR.axle, STEP = 0.05;
export interface Rear { x: number; z: number; h: number }
/** Metres straight on (below 0: back), or radians his heading turns by (to the left above 0), going on or back. */
export type Leg = { go: number } | { turn: number; back?: boolean };

/** Curvature along a turn: up, held, down again. */
function bend(turn: number): { len: number; k: (s: number) => number } {
  const th = Math.abs(turn), sign = Math.sign(turn), full = th * CIRCLE >= RAMP, ramp = full ? RAMP : Math.sqrt(th * CIRCLE * RAMP), top = ramp / RAMP / CIRCLE, len = full ? th * CIRCLE + RAMP : 2 * ramp;
  return { len, k: (s) => sign * top * Math.max(0, Math.min(1, s / ramp, (len - s) / ramp)) };
}
/** Where a chain of legs ends: ahead and to the left of its start (m). */
function reach(legs: Leg[]): [number, number] { const w = new Way({ x: 0, z: 0, h: 0 }, legs), e = w.end; return [e.z, e.x]; }
let quarter: number | undefined;
/** Room a quarter turn needs, along both ways. */
export const QUARTER = (): number => (quarter ??= reach([{ turn: Math.PI / 2 }])[0]);
/** To another lane, d metres to the left, and straight again; and the length it takes. */
const shifts = new Map<number, { legs: Leg[]; along: number }>(); // the lanes are always the same, and each one asked for takes fifty ways laid out to the end
export function shift(d: number): { legs: Leg[]; along: number } {
  if (Math.abs(d) < 0.01) return { legs: [], along: 0 }; const old = shifts.get(d); if (old) return old;
  let lo = 0, hi = Math.PI / 2; for (let i = 0; i < 24; i++) { const c = (lo + hi) / 2; if (reach([{ turn: c }, { turn: -c }])[1] < Math.abs(d)) lo = c; else hi = c; }
  const legs: Leg[] = [{ turn: Math.sign(d) * lo }, { turn: -Math.sign(d) * lo }], s = { legs, along: reach(legs)[0] }; if (shifts.size < 200) shifts.set(d, s); return s;
}

export class Way {
  private readonly p: { s: number; x: number; z: number; h: number; k: number; back: boolean }[] = [];
  readonly total: number;
  /** Where he changes between going on and back: there the car stands for a moment. */
  readonly stops: number[] = [];
  constructor(from: Rear, legs: Leg[]) {
    let { x, z, h } = from, s = 0; this.p.push({ s, x, z, h, k: 0, back: false });
    for (const l of legs) {
      const b = "turn" in l ? bend(l.turn) : null, len = b ? b.len : Math.abs((l as { go: number }).go), back = "turn" in l ? !!l.back : l.go < 0, n = Math.max(1, Math.ceil(len / (b ? STEP : 0.5))), d = len / n;
      if (len < 1e-6) continue;
      for (let i = 0; i < n; i++) {
        const mid = b ? b.k((i + 0.5) * d) : 0, a = h + (mid * d) / 2, v = back ? -d : d;
        x += Math.sin(a) * v; z += Math.cos(a) * v; h += mid * d; s += d; this.p.push({ s, x, z, h, k: b ? b.k((i + 1) * d) * (back ? -1 : 1) : 0, back });
      }
    }
    this.total = s; this.p.forEach((q, i) => { if (i > 1 && q.back !== this.p[i - 1].back) this.stops.push(this.p[i - 1].s); });
  }
  get end(): Rear { return this.p[this.p.length - 1]; }
  /** The car at s: its middle, its heading, the angle of the front wheels (left above 0), and whether it is being shifted back. */
  at(s: number): { x: number; z: number; heading: number; steer: number; back: boolean } {
    const P = this.p; let lo = 0, hi = P.length - 1; const q = Math.max(0, Math.min(this.total, s));
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P[m].s <= q) lo = m; else hi = m; }
    const a = P[lo], b = P[hi], f = hi === lo || b.s === a.s ? 0 : (q - a.s) / (b.s - a.s), h = a.h + (b.h - a.h) * f;
    return { x: a.x + (b.x - a.x) * f + Math.sin(h) * CAR.axle, z: a.z + (b.z - a.z) * f + Math.cos(h) * CAR.axle, heading: h, steer: Math.atan(BASE * (a.k + (b.k - a.k) * f)), back: b.back };
  }
}

// ------------------------------------------------------------------ room

interface Rect { x: number; z: number; hx: number; hz: number; h: number; /** Stand of a car. */ stand?: number; /** Lies on the floor: a frame goes over it, a wheel does not. */ low?: true }
/** Is there less than `gap` between two rectangles? (separating axes) */
function touch(a: Rect, b: Rect, gap: number): boolean {
  const dx = b.x - a.x, dz = b.z - a.z, near = hyp(a.hx, a.hz) + hyp(b.hx, b.hz) + gap; if (Math.abs(dx) > near || Math.abs(dz) > near) return false;
  const ca = Math.cos(a.h), sa = Math.sin(a.h), cb = Math.cos(b.h), sb = Math.sin(b.h), c = Math.abs(ca * cb + sa * sb), s = Math.abs(sa * cb - ca * sb); // left of a heading is (cos, -sin), ahead (sin, cos)
  return Math.abs(dx * ca - dz * sa) < a.hx + b.hx * c + b.hz * s + gap && Math.abs(dx * sa + dz * ca) < a.hz + b.hx * s + b.hz * c + gap && Math.abs(dx * cb - dz * sb) < b.hx + a.hx * c + a.hz * s + gap && Math.abs(dx * sb + dz * cb) < b.hz + a.hx * s + a.hz * c + gap;
}
/** The whole outline of a car that stands at s of its way. */
const outline = (w: Way, s: number): Rect => { const q = w.at(s), m = (CAR.front - CAR.rear) / 2; return { x: q.x + m * Math.sin(q.heading), z: q.z + m * Math.cos(q.heading), hx: CAR.hub, hz: (CAR.front + CAR.rear) / 2, h: q.heading }; };
const GAP = 0.25;
/** The metres of its way that a car needs free: the next 7, and all of it until it has done shifting back. */
export const needs = (w: Way, s: number): number => Math.max(7, (w.stops.length ? w.stops[w.stops.length - 1] + 4 : 0) - s);
/** Does a car at s of its way stand in the next metres of another's way? Then it has to go on, or neither ever moves again. */
export function inWay(w: Way, s: number, o: Way, t: number): boolean { const me = outline(w, s); for (let d = 0.5, n = needs(o, t); d <= n; d += 0.5) if (touch(me, outline(o, t + d), GAP)) return true; return false; }
const STARTS = new WeakMap<Way, Rect[]>(); // its own first metres are always the same
/** May a car set off that has to shift back? Not while another stands or comes, in its next 6 m, where it is going to manoeuvre. */
export function freeFor(w: Way, o: Way, t: number): boolean {
  let own = STARTS.get(w); if (!own) { own = []; for (let q = 0.5, n = needs(w, 0); q <= n; q += 0.5) own.push(outline(w, q)); STARTS.set(w, own); }
  for (let d = 0; d <= 6; d += 1) { const it = outline(o, t + d); for (const q of own) if (touch(q, it, GAP)) return false; } return true;
}
/**
 * Must a car at `s` of its way `w` stop for another at `t` of `o`? Always when its next `near` metres touch the other where it stands; and when the other goes first, also when they touch the way
 * it has before it, unless this car stands in that way already: then it goes on and clears it.
 */
export function gives(w: Way, s: number, near: number, o: Way, t: number, otherFirst: boolean): boolean {
  const me = outline(w, s), it = outline(o, t); if (Math.abs(me.x - it.x) > 13 || Math.abs(me.z - it.z) > 13) return false;
  const mine: Rect[] = []; for (let d = 0.35; d < near + 0.35; d += 0.35) mine.push(outline(w, s + Math.min(d, near)));
  if (touch(me, it, GAP)) return false; // too late for either to wait
  if (mine.some((r) => touch(r, it, GAP))) return true;
  if (!otherFirst) return false;
  const its: Rect[] = []; for (let d = 0.5, n = needs(o, t); d <= n; d += 0.5) its.push(outline(o, t + d));
  return !its.some((q) => touch(me, q, GAP)) && mine.some((r) => its.some((q) => touch(r, q, GAP)));
}
/** Frame and four wheels of a car, in its own axes. */
const BODY = ([[0, (CAR.front - CAR.rear) / 2, CAR.frameHalf, (CAR.front + CAR.rear) / 2]] as [number, number, number, number][]).concat(([1, -1] as const).flatMap((l) => ([1, -1] as const).map((a) => [l * 0.71, a * CAR.axle, 0.11, CAR.wheelR] as [number, number, number, number])));
export const carRects = (x: number, z: number, h: number): Rect[] => BODY.map(([l, a, hx, hz]) => ({ x: x + a * Math.sin(h) + l * Math.cos(h), z: z + a * Math.cos(h) - l * Math.sin(h), hx, hz, h }));
const box = (x0: number, x1: number, z0: number, z1: number): Rect => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2, h: 0 });
const D = HALL.door, WALL = 2 * (D.x - HALL.maxX);
/** East wall with the door in it, north wall, shafts, columns. */
export const FIXED: Rect[] = [box(HALL.maxX, HALL.maxX + WALL, D.z + D.halfW, HALL.southZ), box(HALL.maxX, HALL.maxX + WALL, HALL.northZ, D.z - D.halfW), box(HALL.minX, HALL.maxX, HALL.northZ - 0.4, HALL.northZ), ...SHAFTS_FT.map((q) => box(wx(q.X[0]), wx(q.X[1]), wz(q.Y[1]), wz(q.Y[0]))), ...COLUMN_X.flatMap((x) => COLUMN_Z.map((z) => box(x - COLUMN_HALF, x + COLUMN_HALF, z - COLUMN_HALF, z + COLUMN_HALF)))];
/** Things by strips of the hall, so that a car asks only those beside it. */
export class Room {
  private readonly strip = new Map<number, Rect[]>();
  constructor(things: Rect[]) { for (const q of things) for (let k = Math.floor((q.z - q.hz - 2.6) / 2); k <= Math.floor((q.z + q.hz + 2.6) / 2); k++) (this.strip.get(k) ?? this.strip.set(k, []).get(k)!).push(q); }
  /** First place where the car would come nearer than `gap` to a thing, or null; its own stand is empty. */
  blocked(w: Way, gap: number, stand = -1): { s: number; x: number; z: number } | null {
    for (let s = 0; s <= w.total; s += 0.12) {
      const p = w.at(s); if (p.x > HALL.maxX + 4) break;
      const near = this.strip.get(Math.floor(p.z / 2))?.filter((q) => q.stand !== stand && Math.abs(q.x - p.x) < 2.6 + q.hx); if (!near?.length) continue;
      if (carRects(p.x, p.z, p.heading).some((r, i) => near.some((q) => !(q.low && !i) && touch(r, q, gap)))) return { s, x: p.x, z: p.z };
    }
    return null;
  }
}

// ------------------------------------------------------------------ 1913

/** Lane along the window wall (m); a car goes in it, with the man who steers at its left. */
const LANE_E = wx(A.rows[0].out), Q = Math.PI / 2;
/** Where the aisle is long enough he goes nearer to the wall and comes back to that lane before the door: beside the trucks that stand in the aisle there is room for the car and for the man who steers (F149). Middle of the car (m), estimate: 21 cm to the wall, for the nose swings out on the way over. */
const FAR = wx(814.6);
/** The stand of the car that the opening follows (ride.ts, STAND): its car keeps to the near lane, where the trucks on their way home are clear of it and the picture was composed. */
const OPENING_STAND = 12;
/** Straight on for `run` metres (more than 0), on the way over to the far lane and back if there is room for it; `left`: +1 when the wall is at his left. */
function along(run: number, off: number, left: 1 | -1): Leg[] {
  const d = FAR - off, n = 10, soft = (e: number): ReturnType<typeof shift> => { const one = shift(e / n); return { legs: Array.from({ length: n }, () => one.legs).flat(), along: one.along * n }; }, /* over by little and little: at once his nose would swing 0.4 m past the lane, into the wall */ out = soft(left * d), back = soft(-left * d); return d > 0.15 && run > out.along + back.along + 3 ? [...out.legs, { go: run - out.along - back.along }, ...back.legs] : [{ go: run }];
}
const ways = new Map<number, Way>();
/** Which of the ways that are tried below is the one, for each stand: the search takes some hundredths of a second a stand, seven seconds for the hall. Written by way.test.ts, which also checks it (WRITE_WAYS=1). */
const FOUND = found as number[];
let full: Room | undefined;
/** Every kit that can lie beside a stand (they are not all there at once): a car goes under none and over none. Those lower than its axles may pass between its wheels. */
const kitRects = (k: number): Rect[] => { const q = standAt(k), h = standHeading(q.row); return Object.entries(KIT_AT).map(([id, [a, l]]) => { const [a0, a1, l0, l1, up] = KIT_BOX[id], [x, z] = local(q.x, q.z, h, a + (a0 + a1) / 2, l + (l0 + l1) / 2); return { x, z, hx: (l1 - l0) / 2, hz: (a1 - a0) / 2, h, stand: k, ...(up < AXLE_LOW ? { low: true as const } : {}) }; }); };
/** Under this height (m) a thing passes below the axles of a car: middle of the wheel less the thick of the rear axle's drum (estimate). */
const AXLE_LOW = 0.25;
/** The hall of 1913 with a car on every stand and all kits beside it. */
export const FULL = (): Room => (full ??= new Room([...FIXED, ...Array.from({ length: 2 * A.perRow }, (_, k) => { const q = standAt(k); return [...carRects(q.x, q.z, standHeading(q.row)).map((r) => ({ ...r, stand: k })), ...kitRects(k)]; }).flat()]));
/**
 * West row: out of the stand into the lane between the row and the columns, heading north. The aisle is 2.4 m wide between the neighbours' noses and the
 * columns, so the nose must swing out where no column stands. Stands are 12 ft apart and columns 20 ft: every fifth stand has the same room. Metres on
 * (below 0 back) and degrees to the right (`back`: while the men shift it back), found by a search that touches nothing, no kit either (4 cm or more, way.test.ts); X of the lane it ends in (ft).
 */
const WEST: { legs: (number | [number, "back"?])[]; X: number }[] = [
  { legs: [1.2, [62], [8, "back"], [20]], X: 772.7 },
  { legs: [4.28, [9.45], -2.01, [23.02, "back"], [21.67], 0.46, [35.86]], X: 772.9 }, // on between the columns, back into the lane
  { legs: [2.1, [46], [24, "back"], [20]], X: 772.7 },
  { legs: [0.61, [26.1], 0.57, [8.83], 0.14, [10.51, "back"], -0.39, [44.56]], X: 772.8 },
  { legs: [3.3, [38], -0.9, [32, "back"], 0.3, [20]], X: 772.7 }, // straight out between two columns
];
/** Three stands lie opposite a lift shaft; 4 cm and more are left. */
const BY_SHAFT: Record<number, (typeof WEST)[number]> = {
  56: { legs: [2.98, [9.41], -1.14, [20.23, "back"], 0.23, [18.99], 0.37, [41.37]], X: 772.75 },
  72: { legs: [1.56, [42.91], -0.13, [16.13, "back"], [18.63], 1.02, [12.33]], X: 772.8 },
  89: { legs: [2.2, [27.77], -0.12, [23.16, "back"], -0.18, [17.74], 0.83, [21.33]], X: 772.9 },
};
/** Out of a stand of 1913, to the lane, through door D and down the street: the first of these ways that touches nothing, with every other stand taken and all kits beside it. */
export function wayOut(stand: number): Way { let w = ways.get(stand); if (!w) ways.set(stand, (w = find(stand, null, FOUND[stand]).way)); return w; }
/** The search itself; with `nth` only that one of the ways is made, and not asked whether it touches anything. */
export function find(stand: number, room: Room | null, nth = -1): { way: Way; nth: number } {
  const s = standAt(stand), h = standHeading(s.row), T = QUARTER(), rx = s.x - Math.sin(h) * CAR.axle, from: Rear = { x: rx, z: s.z, h };
  const street = (e: number, lane: number): Leg[] => [{ go: lane + 0.05 }, { turn: -Q }, { go: Math.abs(B.streetEndZ - (D.z + e + T)) }];
  let best: Way | null = null, bestGap = -1, n = -1, bestN = -1;
  const take = (legs: Leg[]): boolean => {
    n++; if (!room) { if (n === nth) { best = new Way(from, legs); bestN = n; } return n === nth; }
    const w = new Way(from, legs); for (const gap of [0.1, 0.04, 0.01]) if (gap > bestGap && !room.blocked(w, gap, stand)) { best = w; bestGap = gap; bestN = n; } return bestGap >= 0.1;
  };
  const done = (): { way: Way; nth: number } => { if (!best) throw new Error(`no way out of stand ${stand}`); return { way: best, nth: bestN }; };
  if (s.row === 1) {
    // north between the row and the columns, round the north end, south along the window
    const W = BY_SHAFT[stand] ?? WEST[stand % 5], xW = wx(W.X), zN = wz(A.northY), head: Leg[] = W.legs.map((l) => (typeof l === "number" ? { go: l } : { turn: (-l[0] * Math.PI) / 180, back: l[1] === "back" })), e0 = new Way(from, head).end, in0 = shift(e0.x - xW);
    // round the corner he keeps off the wall, for the nose swings 1.9 m past the way of the rear axle; along the row he is a little nearer to it
    for (const lane of [0.45, 0.3, 0.6]) for (const in1 of [0.6, 0.75, 0.45]) for (const e of [0, 0.3, 0.6, 0.9]) {
      const x1 = LANE_E - lane - in1, side = shift(in1), run = Math.abs(D.z + e - T - (zN + T)) - side.along; // heading south: the wall is at his left
      if (take([...head, ...in0.legs, { go: e0.z - in0.along - (zN + T) }, { turn: -Q }, { go: x1 - T - (xW + T) }, { turn: -Q }, { go: 0.5 }, ...side.legs, ...along(run - 0.5, LANE_E - lane, 1), { turn: Q }, ...street(e, lane)])) return done();
    }
    return done();
  }
  const north = s.z > D.z, y = north ? -1 : 1;
  for (const back of [false, true]) for (const e of [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9]) for (const lane of [0, 0.3, 0.6, 0.9, 1.2]) for (const a of [0.9, 0.6, 1.2, 0.3, 1.5]) {
    const d = LANE_E - lane - (rx + a + T), side = shift(north ? -d : d), z1 = s.z + y * (T + side.along), go = (D.z + e - y * T - z1) * y;
    if (d < -0.01 || (back ? go >= 0 : go < 0)) continue;
    if (take([{ go: a }, { turn: north ? Q : -Q }, ...side.legs, ...(go > 0 && stand !== OPENING_STAND ? along(go, LANE_E - lane, north ? -1 : 1) : [{ go }]), { turn: north ? -Q : Q }, ...street(e, lane)])) return done();
  }
  return done();
}

// ------------------------------------------------------------------ 1914

/** Lane in the street of 1914 past the cars at the kerb (m). */
const PASS = B.streetX + 2.5;
/** Middle of the car at that place of the row at the kerb. */
export const kerbZ = (place: number): number => D.z + 11.5 + (place ? 6 : 0) + 6.5 * place;
/** From the chain (middle of the car at m metres on line 1 to 3) through door D to its place at the kerb. */
export function wayToKerb(line: 1 | 2 | 3, m: number, place: number): Way {
  const X = B.lineX[line - 1], T = QUARTER(), from: Rear = { x: X, z: B.southZ - m + CAR.axle, h: NORTH }, x1 = line === 3 ? X - 0.4 : X, off = shift(line === 3 ? 0.4 : 0); // line 3 goes out between two columns
  const lead = Math.max(0, B.starterM + 1 - m); // to the end of the rollers
  const xs = LANE_E + T, z0 = D.z + T, x = xs + T, out = shift(place ? PASS - x : 0), inn = shift(B.streetX - (place ? PASS : x)); // heading south: the kerb is at his right
  return new Way(from, [{ go: lead }, ...off.legs, { go: from.z - z0 - off.along - lead }, { turn: -Q }, { go: xs - (x1 + T) }, { turn: -Q }, ...out.legs, { go: Math.max(0, kerbZ(place) - CAR.axle - z0 - out.along - inn.along - 0.3) }, ...inn.legs, { go: 0.3 }]);
}
