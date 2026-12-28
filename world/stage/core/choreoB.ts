// 1914 (chassis_B): three chains, men at their zones. The simulation gives the car's distance along
// the line, each man's station, operation and time. Which side he stands on, how he follows the car
// inside his zone, how frames get to the line and how a finished car leaves through door D are estimates.

import { BOARD_STEPS, boardSpot } from "../board";
import type { CarPose, ChainState, Handling, PilePose } from "../contract";
import type { Layout, SimEvent, UnitView, ViewState, WorkerView } from "../../../sim/src/index";
import { hash01 } from "../../src/instances";
import { CHASSIS_LAYOUT, lineOf, polylineAt } from "../../src/chassisLayout";
import { Agent, pushOut, separate, faceTo, wrap, turnTo, type Box, type Goal } from "./agent";
import { atCar, atTable, FETCH, FETCH_STEPS, isFetched, type FetchPart } from "../fetch";
import { PUSH, type Spot } from "../handling";
import { CLEAR_OF_HOIST, DROP, dropAt, dropPhase, hoistSpot, PLANK, plankAt } from "../hoist";
import { PLACES_1914 } from "./places";
import { comesIn, FITS, type Need } from "./need";
import { atPile, atStand, isMuffler, MUFFLER_STEPS, PILE_X, PUTS, SLOT } from "../muffle";
import { FETCHED, fetchSide, HELD, FITTING_OPS, LINE_OPS, SIDE_SLOTS, opNumber, type Anchor, CARRY } from "./ops";
import { B, SIDE_ENDS, CAR, EAST_THINGS, COLUMN_HALF, COLUMN_THINGS, COLUMN_X, COLUMN_Z, columnBox, HALL, NORTH, ZONES, carYOnRail, local, wx, wz } from "./plan";
import { length, type P2 } from "./route";
import { wayToKerb, type Way } from "./way";
import { WheelCrew, type WheelMan } from "./wheels";
import { rounded } from "./wheelsA";

/** Metres of the car's way before the zone of operation 10 when its men take their places at the hoist: 15 s (estimate). */
const HOIST_READY = 0.45;
/** He faces his work when no more than this is missing (rad, 3 degrees). */
const FACING = 0.052;

/** Straight there; where columns stand in between, round each of them on the side away from the nearest line. */
function roundColumn(p: P2, q: P2, deep = 0): P2[] {
  const hz = COLUMN_HALF + COLUMN_THINGS + 0.05; let first = 1, at: P2 | null = null;
  for (let i = 0; i < COLUMN_X.length; i++) for (const cz of COLUMN_Z) {
    const c = columnBox(i, cz), x0 = c.x0 - 0.12, x1 = c.x1 + 0.12, z0 = cz - hz, z1 = cz + hz, within = ([x, z]: P2) => x > x0 && x < x1 && z > z0 && z < z1;
    let a = 0, b = 1; for (const [u, d, lo, hi] of [[p[0], q[0] - p[0], x0, x1], [p[1], q[1] - p[1], z0, z1]]) { if (Math.abs(d) < 1e-6) { if (u <= lo || u >= hi) b = -1; continue; } const s = (lo - u) / d, e = (hi - u) / d; a = Math.max(a, Math.min(s, e)); b = Math.min(b, Math.max(s, e)); }
    if (a < b - 1e-6 && a < first && !within(p) && !within(q)) { first = a; at = [i, cz]; }
  }
  if (!at || deep > 12) return [q];
  const [i, cz] = at, c = columnBox(i, cz), line = B.lineX.reduce((m, x) => (Math.abs(x - COLUMN_X[i]) < Math.abs(m - COLUMN_X[i]) ? x : m)), x = line > COLUMN_X[i] ? c.x0 - 0.32 : c.x1 + 0.32, y = Math.sign(q[1] - p[1]) || 1, on: P2 = [x, cz + y * hz];
  return [[x, cz - y * hz], on, ...roundColumn(on, q, deep + 1)];
}
/** The same for a way with corners. */
const roundColumns = (from: P2, way: P2[]): P2[] => way.flatMap((q, i) => roundColumn(i ? way[i - 1] : from, q));
/** To and from a place close at a car: straight out to the lane beside the line, along it, and straight in again. That is the way in which the search (places.ts) found free; slantwise he went through brackets and wheels. */
function besideCar(p: P2, q: P2): P2[] {
  if (Math.abs(p[1] - q[1]) < 0.25) return [q]; const X = B.lineX.reduce((a, b) => (Math.abs(b - q[0]) < Math.abs(a - q[0]) ? b : a)), lane = X + Math.sign(q[0] - X) * B.standOff, near = (x: number): boolean => (x - X) * Math.sign(q[0] - X) > 0 && Math.abs(x - X) < B.standOff - 0.1;
  return [...(near(p[0]) ? [[lane, p[1]] as P2] : []), ...(near(q[0]) ? [[lane, q[1]] as P2] : []), q];
}

/** Pace of three men with a frame (m/s, estimate). */
const CARRY_PACE = 1.1;
/** They go round a corner on a bend of this radius (m) and at this pace (m/s), slower from so far before it (m): at full pace round a right angle their bodies turned 90 degrees in 0.7 s while their feet went on sideways, and a rod of the frame went through an apron. Estimates. */
const CARRY_BEND = { r: 0.9, pace: 0.55, see: 0.45 } as const;
/** The way of a frame with round corners. */
const carryWay = (from: P2, way: readonly P2[]): P2[] => rounded([from, ...way], CARRY_BEND.r).slice(1);
/** Direction of a way at its beginning and so far on (rad). */
function wayHeading(from: P2, way: readonly P2[], on: number): number { let [x, z] = from; for (const [px, pz] of way) { const L = Math.hypot(px - x, pz - z); if (L > on && L > 1e-4) return faceTo(x, z, px, pz); on -= L; x = px; z = pz; } const n = way.length, a = n > 1 ? way[n - 2] : from; return faceTo(a[0], a[1], way[n - 1][0], way[n - 1][1]); }
/** The rails of the lines begin so far south (z; cars/plant.ts draws 44 lengths of 8 ft from the end of the chain); nobody walks through them, or through the frame that waits on them: who has to get to the other side of a line goes round here (F159).
 *  ROUND: his way in front of the rails; LANE: beside a line there, between the axles of the waiting frame (0.75 m) and the stock of axles (0.94 m at line 2) (m, estimates). FRONT: a frame between its three men is turned aside only here, so that the first of them does not walk into the rails. */
const RAILS = B.southZ - (B.chainEndM - 44 * 2.4384) + 0.12, ROUND = RAILS + 0.85, LANE = 0.85, FRONT = RAILS + 1.35 + 0.6, FAR_IN = 14, /** middle of a man between rail and column, sideways (m from the line, estimate) */ SLIP = 0.58;
/** Which line somebody stands beside, and on which side (0: at none, in front of the rails or in the west bay). */
function atLine([x, z]: P2): { i: number; side: number } | null {
  if (z > RAILS) return null; let i = 0; B.lineX.forEach((X, k) => { if (Math.abs(x - X) < Math.abs(x - B.lineX[i])) i = k; }); return Math.abs(x - B.lineX[i]) > 2.2 ? null : { i, side: Math.sign(x - B.lineX[i]) || 1 };
}
/** The way from p to q round the south ends of the lines where one lies between them; null: none does, or both are farther in than anybody goes round for. */
function roundLines(p: P2, q: P2): P2[] | null {
  const a = atLine(p), b = atLine(q), cut = [...B.lineX, B.lineX[2] - 1.95 /* the stock of axles west of line 3 */].some((X) => (X - p[0]) * (X - q[0]) < 0); if (!cut || Math.min(p[1], q[1]) < B.southZ - FAR_IN || p[1] > RAILS && q[1] > RAILS) return null;
  const out = (e: { i: number; side: number } | null, [x, z]: P2): P2[] => {
    if (z > RAILS) return []; if (!e) return [[x, z], [x, ROUND]]; const X = B.lineX[e.i], lane = X + e.side * LANE, c = COLUMN_X.find((k) => Math.abs(k - lane) < COLUMN_HALF + 0.45);
    // where a row of columns stands beside the rail he slips by the first of them close to the rail and then goes over to its other side
    const slip = X + e.side * SLIP; return c === undefined ? [[lane, z], [lane, ROUND]] : [[slip, z], [slip, Math.max(z, B.southZ + 1.75)], [c + e.side * (COLUMN_HALF + COLUMN_THINGS + 0.35), B.southZ + 3.2], [c + e.side * (COLUMN_HALF + COLUMN_THINGS + 0.35), ROUND]];
  };
  return [...out(a, p), ...out(b, q).reverse(), q];
}

function polyY(id: string, f: number): number { return polylineAt(CHASSIS_LAYOUT.transports.find((q) => q.id === id)!.path, f).Y; }
interface Car {
  id: number; x: number; y: number; z: number; heading: number; stage: string | null; rolled: number;
  /** Sim position key and where it wants to be. */
  tx: number; ty: number; tz: number; mode: "line" | "side" | "head"; line: number; v: number; path: P2[];
  /** On the side line: metres from its start at the presses; x of the line. */ ride?: { x: number; s: number };
  /** The frame on its way (F180, F181): on the side line; in the hands of its three men; on the rails before the chain, where it waits for its place; pushed up to it by the same men; the chain has it. */ way: "ride" | "carry" | "down" | "push" | "on";
  /** The line it is meant for: chosen once, when it is among the next three. */ to?: 1 | 2 | 3;
}
interface Out { id: number; line: 1 | 2 | 3; m: number; phase: "chain" | "ready" | "drive" | "parked"; /** His place at the kerb. */ place: number; track: Way; steer: number; s: number; v: number; rolled: number; x: number; y: number; z: number; heading: number; driver: string | null; done: boolean }
interface Seat { m: string; line: 1 | 2 | 3 | 0; side: 1 | -1; k: number; station: number; anchor: Anchor; zone: [number, number]; st: string }

/** Columns as metres along the lines, evenly spaced (20-ft grid). */
const COLUMN_S = COLUMN_Z.map((c) => B.southZ - c).sort((a, b) => a - b);
const COLUMN_BOXES: Box[] = COLUMN_X.flatMap((_, i) => COLUMN_Z.map((z) => columnBox(i, z)));
/** Frame lines of 1914 (operations 1 and 2, S001 p.142 "on moving line", leaf 164 "chain-driven ... carried to the south"): the frame starts just south of the presses, goes FIRST metres evenly while operation 1
 * lasts and SECOND while operation 2 lasts, and rides on to END by itself. FIRST is the least that leaves room for the next frame behind it. The times are those of the simulation; places and pace are estimates. */
const PRESS = wz(polyY("chassis.B.side1", 0.12)); // cars/plant.ts: one on either side of the line, 1.05 m from its axis
const SIDE_LINE = { start: PRESS + 1.4, first: 3.3, second: 2.1, pace: 0.3, most: 0.35, gap: 2.9 } as const;
/** So far north of the end of its rails lies the middle of the frame that is taken off next (m; a frame is 2.7 m long). */
const REST = 1.4;
/** The finished frames wait on the side line itself, one behind the other at its south end, and three men take the first one off there (F180): nothing is stacked and nothing goes through the air. The west line ends farther south, so that its frames pass the end of the other; both ways go between two columns
 *  and join in the free aisle west of line 3. Where and how frames waited no source says (chassis_B.json gaps): estimates. */
const offAt = (x: number): { s: number; end: number; way: P2[] } => { const l = SIDE_ENDS.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a)), end = l.z, over = end > -68 ? -65.5 : -71.1; return { s: end - REST - SIDE_LINE.start, end, way: [[l.x, over], [JOIN, over], [JOIN, FRONT]] }; };
const JOIN = 236.9;
/** Pace at which three men push a frame along the rails to the chain (m/s), and how near each has to be to his place before it is lifted or pushed (m). Estimates. */
const PUSH_PACE = 0.8, HOLD_ON = 0.2;
/** Has the chain gone so far with the place of a frame that is still not on it (m), it goes there without them: their men are kept elsewhere. */
const TOO_LATE = 2.6;
const FRAME_SEAT_SIDE = 0.61; // side-line track height: chassisLayout SIDE_SEAT_FT (2 ft, estimate)
/** The runways of the hoists lie so far apart (m; cars/plant.ts), and one of the gaps between them is here (m from the north end). */
const RUNWAY = 54 * 0.0254, GAP0 = ZONES[10].startM + DROP.middle + 26.7 * 0.0254 + RUNWAY / 2;
/** From the lane down to the floor beside the platform of the hoist (m). */
const OFF_PLANK = PLANK.far + 0.25 + 0.02 - B.standOff;
/** Height of the frame's underside above the tyre plane (wheel radius 15 in, springs over the axles; estimate). */
const FRAME_ABOVE_TYRE = 0.52;

/** Farthest place his hands get to with a small step and a small lean (m on the floor plane, from the men's clips). */
const ARM = 0.78, CLOSER = 0.22;
/** So near to his place at the car (m) that the other man makes room for the dash (estimate). */
const ROOM = 0.7;
/** He stands so much farther out than the row then (m, estimate): at 0 the wheel passed by his face at a hand's breadth and from the ride looked as if it went through. */
const BACK = 0.25;
/** Whoever is first seen this long after his operation began has put his part on (ms, estimate). */
const FETCH_LATE = 9000;
/** The driver's place in the car, chassis-local: forward, left, up (m): where he touches the seat, the origin of his clip. Agreed with cars and men. */
const SEAT: [number, number] = [-0.3, 0.2], SEAT_UP = 0.92;
/** How far from the car's axis he stands before he climbs in: close to the frame, between the wheels (m), and his speed on the way up (m/s; estimates). */
const BESIDE = 0.74, CLIMB = 0.6;
/** Seconds he takes to get on (board.ts); he stands at the car's left, where he had hold of it. */
const BOARDING = Object.values(BOARD_STEPS).reduce((a, b) => a + b, 0), SIDE = "l";
/** Seconds in which he takes hold of the car and lets go of it; and so far before the end of the chain (m) he sets out to it. Estimates. */
const TAKE = { reach: 0.6, grip: 0.4, release: 0.5 } as const, CALL = (line: number): number => (line === 2 ? 1 : 0.5); // on line 2 his way is the longer one
function boardStep(clock: number): { phase: keyof typeof BOARD_STEPS; u: number; secs: number } {
  let t = Math.max(0, clock); for (const phase of Object.keys(BOARD_STEPS) as (keyof typeof BOARD_STEPS)[]) { const secs = BOARD_STEPS[phase]; if (t <= secs || phase === "release") return { phase, u: Math.min(1, t / secs), secs }; t -= secs; }
  throw new Error("no phase");
}

/** What this man brings to the car in his hands, and from which table: tank, dash and radiator (fetch.ts), and the muffler from the pile at his back (muffle.ts; on line 1 he has none there). */
const brings = (s: { st: string; side: 1 | -1; line: number }): FetchPart | "muffler" | null => { const op = opNumber(s.st), p = FETCHED[op]; return op === 19 && PILE_X(s.line) !== null ? "muffler" : isFetched(p) && s.side === fetchSide(s.line) ? p : null; };
const tableAt = (part: string, line: number): string => (part === "muffler" ? `${line}.muffler` : `${line === 3}.${part}`);

/** 1914: the driver waits beside his car until the chain lets it go (F183): only so near the end of it (m, some 12 s) is it taken out at once. Estimate. */
export const OFF = 0.35;
export class ChoreoB {
  readonly agents = new Map<string, Agent>();
  readonly men: Agent[] = [];
  cars: CarPose[] = [];
  piles: PilePose[] = [];
  chains: ChainState[] = [];
  boxes: Box[] = [];
  /** Men of the lines who have stepped up to the frame. */
  private readonly close = new Set<string>();
  out: Out[] = [];
  private seats = new Map<string, Seat>();
  /** Seats by line and side (line * 2, + 1 on the right), in station order; cars on each line now. */
  private rows: Seat[][] = [];
  private readonly onLine: Car[][] = [[], [], [], []];
  private body = new Map<number, Car>();
  private view: ViewState | null = null;
  private seen = new Map<number, UnitView>();
  private jump = true;
  private drive = new Map<string, { out: Out; /** meet, hold, walk, let: he takes the car off the end of the chain and goes beside it, a hand on the steering wheel, down the rollers to the starting drive (F183). */ phase: "meet" | "hold" | "walk" | "let" | "go" | "board" | "sit" | "off" | "back"; /** Seconds since he began to take hold, to get on or off. */ clock: number }>(); // driver man -> car
  /** Frames that had to go to the chain without a man. */
  alone = 0;
  private shown = new Map<number, { op: string; progress: number }>();
  private wantDriver: (1 | 2 | 3)[] = [];
  /** Men who fetch a part from the stock (ops.ts FETCHED): what they do now, and the cars that have theirs. */
  private hands = new Map<string, { have: boolean; at: number; /** Since when he puts it on, where he stands for it, and the car. */ seat?: { t: number; spot: Spot; car: number }; /** Where he puts it on: his neighbours make room there. */ put?: Spot }>();
  /** Table and part -> the man who takes one down there. */
  private atTable = new Map<string, string>();
  /** Which layer of its pile the muffler man of each line takes from next (muffle.ts). */
  private readonly layer = [2, 2, 2, 2];
  /** Where the visitor stands, when he walks. */
  guest: { x: number; z: number } | null = null;
  private readonly given = new Map<number, Set<string>>();
  /** Operation 33: the wheels, each in a man's hands from its row to its hub. */
  readonly wheels = new WheelCrew();

  constructor(private readonly layout: Layout) {}

  reset(): void {
    this.jump = true;
    this.out = []; this.body.clear(); this.seen.clear(); this.drive.clear(); this.wantDriver = []; this.shown.clear(); this.hands.clear(); this.atTable.clear(); this.given.clear(); this.wheels.reset();
    for (const a of this.men) a.placed = false;
  }

  events(evs: readonly SimEvent[]): void {
    for (const e of evs) if (e.type === "op.end" && opNumber(String(e.op)) === 45) {
      const l = /\.L([123])\./.exec(String(e.station));
      if (l) this.wantDriver.push(Number(l[1]) as 1 | 2 | 3);
    }
  }

  setView(v: ViewState): void {
    this.view = v;
    for (const w of v.workers) if (!this.agents.has(w.id)) {
      const a = new Agent(w.id);
      this.agents.set(w.id, a);
      this.men.push(a);
    }
    this.seatMen(v);
    this.sortSeats();
    const now = new Map(v.units.map((u) => [u.id, u]));
    if (!this.jump) for (const [id, u] of this.seen) if (!now.has(id)) {
      const line = lineOf(u.transport);
      const c = this.body.get(id);
      if (line && c) this.out.push(this.leave(id, line, B.southZ - c.z));
      this.body.delete(id);
    }
    this.seen = now;
  }

  private seatMen(v: ViewState): void {
    this.seats.clear();
    for (const s of v.stations) {
      const L = this.layout.stations.find((q) => q.id === s.id);
      if (!L) continue;
      const line = lineOf(L.transport) ?? 0, op = opNumber(L.ops[0]);
      s.workers.forEach((m, k) => {
        const own = line ? PLACES_1914[`${op}.${k}.${line}`] : undefined;
        const list = line ? (LINE_OPS[op] ?? [{ a: 0, h: 0.6, side: 0, reach: "over_frame" } as Anchor]) : [{ a: 0, h: 1.1, side: 1, reach: "waist" } as Anchor];
        const base = list[k % list.length], extra = Math.floor(k / list.length);
        const open = (q: number) => !line || base.stand === undefined || !COLUMN_X.some((c) => Math.abs(c - (B.lineX[line - 1] - q * B.standOff)) < COLUMN_HALF + 0.26); // beside a column nobody fits ahead of a wheel
        const turn = op === 39 ? -fetchSide(line) /* the radiator man (38) is still at the same car */ : (L.ordinal + line) % 2 ? 1 : -1, side = (own?.side ?? (base.side || (FETCHED[op] ? fetchSide(line) : open(turn) || !open(-turn) ? turn : -turn))) as 1 | -1;
        this.seats.set(m, { m, line: line as 0 | 1 | 2 | 3, side, k, station: L.ordinal, st: L.id, anchor: { ...base, ...(extra ? { a: base.a - 0.7 * extra } : {}), ...(own ? { stand: own.ahead, near: B.standOff - own.out, posture: own.posture, place: `${op}.${k}.${line}` } : {}) }, zone: L.zone ? [L.zone.startM, L.zone.endM] : [0, 0] });
      });
    }
  }

  private sortSeats(): void {
    this.rows = Array.from({ length: 8 }, () => []);
    for (const s of this.seats.values()) if (s.line) this.rows[s.line * 2 + (s.side === 1 ? 0 : 1)].push(s);
    for (const r of this.rows) r.sort((a, b) => a.station - b.station || (a.anchor.stand ?? a.anchor.a) - (b.anchor.stand ?? b.anchor.a) || a.k - b.k);
  }

  // ------------------------------------------------------------------ cars

  private lineAt(id: string, t: number): { d: number; running: boolean; v: number } {
    const T = this.view!.transports.find((q) => q.id === id);
    const v = T?.speedMps ?? 0, running = T?.running ?? false;
    return { d: running ? (v * (t - this.view!.t)) / 1000 : 0, running, v };
  }

  private moveCars(t: number, dt: number): void {
    const v = this.view!;
    const ahead = [1, 2, 3].map((l) => this.lineAt(`chassis.B.line${l}`, t).d);
    const buf = v.buffers.find((b) => b.role === "transfer"), waiting = (buf?.units ?? []).map((q) => (typeof q === "number" ? q : (q as { id: number }).id));
    const before = (id: number, X: number, s: number): number => Math.min(Infinity, ...[...this.body.values()].filter((q) => q.id !== id && q.ride && Math.abs(q.ride.x - X) < 0.1 && (q.ride.s > s || q.ride.s === s && q.id < id)).map((q) => q.ride!.s - SIDE_LINE.gap));
    const works = new Map<number, { startT: number; endT: number }>(); for (const w of v.workers) if (w.op && w.unit != null && w.state === "working") works.set(w.unit, w.op);
    const fresh = (u: UnitView): Car => { const c: Car = { id: u.id, x: 0, y: 0, z: 0, heading: NORTH, stage: u.stage ?? null, rolled: 0, tx: 0, ty: 0, tz: 0, mode: "side", line: 0, v: 0, path: [], way: "ride" }; this.body.set(u.id, c); return c; };
    this.choose(v, waiting);
    const units = this.jump ? [...v.units].sort((a, b) => Number(waiting.includes(b.id)) - Number(waiting.includes(a.id))) /* who waits lies in front of who is still worked on */ : v.units;
    for (const u of units) {
      const p = u.place, seen = this.body.get(u.id), known = !!seen && !this.unplaced.delete(u.id), c = seen ?? fresh(u), x0 = c.x, z0 = c.z;
      if (u.stage !== undefined) c.stage = u.stage ?? null;
      if (p.kind === "station") {
        const st = this.layout.stations.find((s) => s.id === p.station)!, tf = CHASSIS_LAYOUT.transports.find((q) => q.id === st.transport)!;
        const X = wx(polylineAt(tf.path, 0.5).X), op = works.get(u.id), k = op ? Math.max(0, Math.min(1, (t - op.startT) / Math.max(1, op.endT - op.startT))) : 0, was = c.ride?.s ?? Math.min(0, before(u.id, X, 0)); // a new one comes in from under the presses when the one before has not gone far enough
        // the wanted place, and no nearer to the frame before him than the gap: the chain waits (S001 does not say how)
        const want = st.ordinal ? SIDE_LINE.first + SIDE_LINE.second * (op ? k : u.stage === "springs" ? 1 : 0) : SIDE_LINE.first * (op ? k : u.stage ? 1 : 0), s = Math.max(was, Math.min(want, before(u.id, X, was), this.jump ? Infinity : was + SIDE_LINE.most * dt));
        c.mode = "side"; c.line = 0; c.way = "ride"; c.ride = { x: X, s }; c.v = 0;
      } else if (p.kind === "transport") {
        c.mode = "line"; c.line = lineOf(p.transport) ?? 1; c.to = c.line as 1 | 2 | 3;
        c.tx = B.lineX[c.line - 1]; c.ty = carYOnRail(c.line - 1); c.tz = B.southZ - p.distanceM - ahead[c.line - 1];
        if (this.jump || dt > 20 || !known) c.way = "on";
      } else {
        const i = waiting.indexOf(u.id); c.line = c.to ?? 0;
        if (c.to) { c.tx = B.lineX[c.to - 1]; c.ty = carYOnRail(c.to - 1); c.tz = B.southZ - B.headM; }
        if (this.jump || dt > 20 || !known) { // opened in the middle of a run: the next three lie before their lines, the others on the side lines by turns
          if (c.to) { c.way = "down"; c.ride = undefined; c.x = c.tx; c.y = c.ty; c.z = c.tz; }
          else { const X = SIDE_ENDS[Math.max(0, i - 3) % 2].x; c.ride = { x: X, s: Math.min(offAt(X).s, before(u.id, X, -1e-6)) }; }
        } else if (c.ride) { const s = c.ride.s; c.ride.s = Math.max(s, Math.min(offAt(c.ride.x).s, before(u.id, c.ride.x, s), s + SIDE_LINE.pace * dt)); }
        c.mode = c.ride ? "side" : "head";
      }
      if (c.way !== "on" && c.way !== "ride" || c.way === "ride" && c.to && !this.jump) this.byHand(c, p.kind === "transport" ? B.southZ - c.tz : null, dt);
      if (c.ride) { c.x = c.ride.x; c.z = SIDE_LINE.start + c.ride.s; c.y = FRAME_SEAT_SIDE - FRAME_ABOVE_TYRE; }
      else if (c.way === "on") { c.x = c.tx; c.y = c.ty; c.z = c.tz; }
      c.rolled = this.jump || !known ? 0 : Math.hypot(c.x - x0, c.z - z0);
    }
    for (const id of [...this.body.keys()]) if (!this.seen.has(id)) this.body.delete(id);
    if (this.jump) for (const c of [...this.body.values()].filter((q) => q.ride).sort((p, q) => q.ride!.s - p.ride!.s)) { const s = Math.max(0, Math.min(c.ride!.s, before(c.id, c.ride!.x, c.ride!.s))); c.ride!.s = s; c.z = SIDE_LINE.start + s; }
    for (const id of [...this.given.keys()]) if (!this.seen.has(id)) this.given.delete(id);
  }
  /** The next three frames, each for one line, the line that waited longest first; the choice stays. When the simulation takes one onto another line than was thought, the two frames, which are alike, change their names and not their places. */
  private choose(v: ViewState, waiting: readonly number[]): void {
    for (const u of v.units) {
      const l = u.place.kind === "transport" ? lineOf(u.place.transport) : null, c = l ? this.body.get(u.id) : undefined; if (!l || !c || c.way === "on" || c.to === l) continue;
      const o = [...this.body.values()].find((q) => q !== c && q.to === l && q.way !== "on" && waiting.includes(q.id));
      if (o) for (const k of ["x", "y", "z", "v", "path", "ride", "way", "to"] as const) { const a = c as unknown as Record<string, unknown>, b = o as unknown as Record<string, unknown>; [a[k], b[k]] = [b[k], a[k]]; }
      else if (c.way !== "ride") { c.to = l; c.way = "carry"; c.path = carryWay([c.x, c.z], [[c.x, FRONT], [B.lineX[l - 1], FRONT], [B.lineX[l - 1], B.southZ - B.headM]]); }
    }
    const last = [Infinity, Infinity, Infinity]; for (const u of v.units) { const l = lineOf(u.transport); if (l && u.place.kind === "transport") last[l - 1] = Math.min(last[l - 1], u.place.distanceM); }
    const taken = new Set(waiting.map((id) => this.body.get(id)?.to)), order = ([1, 2, 3] as const).filter((l) => !taken.has(l)).sort((a, b) => last[b - 1] - last[a - 1] || a - b);
    for (const id of waiting.slice(0, 3)) { const u = v.units.find((q) => q.id === id); let c = this.body.get(id); if (c?.to || !u) continue; if (!c) this.body.set(id, (c = { id, x: 0, y: 0, z: 0, heading: NORTH, stage: u.stage ?? null, rolled: 0, tx: 0, ty: 0, tz: 0, mode: "head", line: 0, v: 0, path: [], way: "down" })), this.unplaced.add(id); c.to = order.shift(); }
  }
  /** Frames that have just been seen for the first time and lie nowhere yet. */
  private readonly unplaced = new Set<number>();
  /** The frame moves only while its three men are at it: off the side line, round the south ends of the lines and down onto the rails of its own, and up to the chain when its place comes. `on`: metres its place has gone on the chain, null: it has none yet. */
  private byHand(c: Car, on: number | null, dt: number): void {
    const late = on !== null && on > TOO_LATE, here = this.carriersAt(c) || late, head: P2 = [B.lineX[c.to! - 1], B.southZ - B.headM];
    if (late && c.way !== "push") { this.alone++; c.way = "push"; c.ride = undefined; }
    if (c.way === "ride") {
      // one after the other: the next sets off when the one before is round the corner of the aisle
      const off = offAt(c.ride!.x); if (c.ride!.s < off.s - 1e-3 || !here || [...this.body.values()].some((q) => q !== c && q.way === "carry" && length([q.x, q.z], q.path) > JOIN - B.lineX[q.to! - 1] + FRONT - (B.southZ - B.headM))) return;
      c.way = "carry"; c.mode = on === null ? "head" : "line"; c.x = c.ride!.x; c.z = SIDE_LINE.start + c.ride!.s; c.ride = undefined; c.v = 0; c.path = carryWay([c.x, c.z], [...off.way, [head[0], FRONT], head]);
    }
    const up = (y: number): boolean => { c.y += Math.max(-0.5 * dt, Math.min(0.5 * dt, y - c.y)); return Math.abs(c.y - y) < 0.02; };
    if (c.way === "carry") {
      const far = length([c.x, c.z], c.path), high = far > 0.02 ? up(0.95 - FRAME_ABOVE_TYRE) : false, bend = c.path.length > 1 && Math.abs(wrap(wayHeading([c.x, c.z], c.path, CARRY_BEND.see) - wayHeading([c.x, c.z], c.path, 0))) > 0.12, want = here && high ? Math.min(bend ? CARRY_BEND.pace : CARRY_PACE, far * 1.6 + 0.03) : 0;
      c.v += Math.max(-1.5 * dt, Math.min(0.8 * dt, want - c.v)); let s = Math.min(far, Math.max(0, c.v) * dt);
      while (s > 0 && c.path.length) { const [px, pz] = c.path[0], L = Math.hypot(px - c.x, pz - c.z); if (L <= s) { c.x = px; c.z = pz; s -= L; if (c.path.length > 1) c.path.shift(); else break; } else { c.x += ((px - c.x) / L) * s; c.z += ((pz - c.z) / L) * s; break; } }
      if (far <= 0.02 && up(carYOnRail(c.to! - 1))) { c.x = head[0]; c.z = head[1]; c.y = carYOnRail(c.to! - 1); c.v = 0; c.path = []; c.way = "down"; }
    } else if (c.way === "down" && on !== null && here) { c.way = "push"; c.v = 0; }
    if (c.way !== "push") return;
    c.v += Math.max(-1.5 * dt, Math.min(0.8 * dt, (here ? PUSH_PACE : 0) - c.v)); const dx = c.tx - c.x, dz = c.tz - c.z, D = Math.hypot(dx, dz), s = Math.min(D, Math.max(0, c.v) * dt);
    if (D <= s + 1e-3) { c.way = "on"; c.v = 0; } else { c.x += (dx / D) * s; c.z += (dz / D) * s; } up(c.ty);
  }
  /** Frames are carried by the three men of operation 3 of that line, between two chassis. */
  private carryTeam(line: number): Seat[] {
    return [...this.seats.values()].filter((s) => s.line === line && s.station === 0);
  }
  /** Where each of the three stands at a frame (m ahead, to its left): two on the side of the line where two have their places, so that they put it down on the rails and stand on their own side of them. */
  private slotsOf(team: readonly Seat[]): P2[] {
    const two = team.filter((q) => q.side === 1).length > 1 ? 1 : -1; return team.map((q, i): P2 => (q.side === two ? [team.slice(0, i).some((o) => o.side === two) ? -1.35 : 1.35, two * 0.62] : [0, -two * 0.62]));
  }
  /** The frame at which the men of this line have to be now: the one whose place on the chain is there, else the next one, once it lies ready to be taken off or is in their hands. */
  private frameOf(line: number): Car | null {
    const l = [...this.body.values()].filter((c) => c.to === line && c.way !== "on"); return l.find((c) => c.mode === "line") ?? l.find((c) => c.way !== "ride" || c.ride!.s > offAt(c.ride!.x).s - 1) ?? null;
  }
  private carriersAt(c: Car): boolean {
    const team = this.carryTeam(c.to!), slots = this.slotsOf(team), near = c.way === "carry" || c.way === "push" ? 0.6 : HOLD_ON;
    return team.length > 0 && team.every((s, i) => { const a = this.agents.get(s.m)!, [x, z] = local(c.x, c.z, NORTH, ...slots[i]); return Math.hypot(a.x - x, a.z - z) < near; });
  }

  // ------------------------------------------------------------------ out of the hall

  private leave(id: number, line: 1 | 2 | 3, m: number): Out {
    const X = B.lineX[line - 1];
    return { id, line, m, phase: "chain", place: -1, track: wayToKerb(line, m, 0), s: 0, v: 0, rolled: 0, x: X, y: carYOnRail(line - 1), z: B.southZ - m, heading: NORTH, steer: 0, driver: null, done: false };
  }
  /** Finished cars stand at the kerb in front of the hall, one behind the other (estimate); the driver passes those that stand there and draws up at the nearest free place. */
  private toKerb(o: Out): void {
    const taken = new Set(this.out.map((q) => q.place)); let k = 0; while (taken.has(k)) k++;
    o.place = k; o.track = wayToKerb(o.line, o.m, k);
  }
  /** What happens to them later is outside the simulation: they are gone when no visitor is near, or the farthest when all places are taken. */
  private clearKerb(): void {
    const l = this.out.filter((o) => o.phase === "parked" && ![...this.drive.values()].some((d) => d.out === o)).sort((a, b) => b.place - a.place), g = this.guest;
    if (l.length > 3) { const from = (o: Out): number => (g ? Math.hypot(o.x - g.x, o.z - g.z) : o.place); this.out.splice(this.out.indexOf(l.reduce((a, o) => (from(o) > from(a) ? o : a))), 1); } // the one farthest from the visitor, not the one beside which he stands
    if (g) this.out = this.out.filter((o) => !l.includes(o) || Math.hypot(o.x - g.x, o.z - g.z) < 45);
  }
  private moveOut(t: number, dt: number): void {
    this.out.sort((a, b) => b.s + b.m - (a.s + a.m));
    for (const o of this.out) {
      const chain = this.lineAt(`chassis.B.line${o.line}`, t);
      const along = o.m + o.s; // valid while on the line axis
      let want = 0;
      const next = this.out.filter((q) => q !== o && q.line === o.line && (q.phase === "chain" || q.phase === "ready") && q.m + q.s > along).map((q) => q.m + q.s - along);
      const room = next.length ? Math.min(...next) : Infinity;
      if (o.phase === "chain") {
        if (along < B.chainEndM) want = chain.running ? chain.v : 0;
        else want = o.driver && this.drive.get(o.driver)?.phase === "walk" ? 0.55 : 0; // off the chain, over the rollers: its driver walks it down (F183)
        if (room < CAR.front + CAR.rear + (along < B.chainEndM ? 0.2 : 0.35)) want = 0; // the chain carries a car on for the second in which the driver of the one before takes hold of it: it stood for that second on a running chain (spoken.test.ts)
        if (along >= B.starterM) o.phase = "ready";
      } else if (o.phase === "drive") {
        want = o.x > HALL.door.x + 2 ? 1.8 : o.x > HALL.door.x - 4 ? 1.5 : 1.7;
        for (const q of this.out) if (q !== o && q.phase === "drive") {
          const dx = q.x - o.x, dz = q.z - o.z, f = dx * Math.sin(o.heading) + dz * Math.cos(o.heading);
          if (f > 0 && f < 5 && Math.hypot(dx, dz) < 5.4 && q.s > o.s) want = 0;
        }
        const left = o.track.total - o.s; want = Math.min(want, 0.06 + Math.sqrt(1.6 * left)); // he brakes for his place
        if (left < 0.02) { o.phase = "parked"; o.v = want = 0; }
      }
      if (o.phase === "chain" && along < B.chainEndM && want > 0) o.v = want;
      else o.v += Math.max(-1.6 * dt, Math.min(0.7 * dt, want - o.v));
      const d = Math.min(Math.max(0, o.track.total - o.s), o.v * dt);
      o.s += d;
      o.rolled = d;
      const at = o.track.at(o.s); o.x = at.x; o.z = at.z; o.heading = at.heading; o.steer = at.steer;
      const a2 = o.m + o.s;
      // down from rail height over the roller frames and the short incline to the floor
      const f = Math.max(0, Math.min(1, (a2 - (B.chainEndM + 1)) / (B.starterM - 1 - B.chainEndM)));
      // outside the street lies a little lower than the floor (hall/exterior.ts); and the car rides over joints and grit, the driver with it (estimate)
      const X = o.x / 0.3048, ride = o.phase === "drive" ? Math.min(1, o.v) * (0.003 * Math.sin((2 * Math.PI * o.s) / 1.1 + o.id) + 0.0015 * Math.sin((2 * Math.PI * o.s) / 0.43)) : 0;
      o.y = carYOnRail(o.line - 1) * (1 - f) - (X > 818 ? 0.012 + 0.008 * Math.max(0, Math.min(1, (X - 819.3) / 10)) : 0) + ride;
    }
    this.clearKerb();
    // the man of operation 45 fetches the car that stands on the starting drive; the call waits until one stands there and he is free or on his way back (F75)
    this.wantDriver = this.wantDriver.filter((line) => {
      const o = this.out.find((q) => q.line === line && !q.driver && (q.phase === "ready" || (q.phase === "chain" && q.m + q.s > B.chainEndM - CALL(line))));
      const m = [...this.seats.values()].find((s) => s.line === line && opNumber(this.layout.stations.find((q) => q.id === s.st)?.ops[0]) === 45)?.m;
      if (!o || !m || (this.drive.get(m)?.phase ?? "back") !== "back") return true;
      if (o.m + o.s < B.chainEndM && this.view!.workers.find((w) => w.id === m)?.state === "working") return true; // still at the car before
      o.driver = m;
      this.drive.set(m, { out: o, phase: o.phase === "ready" ? "go" : "meet", clock: 0 });
      return false;
    });
    for (const [m, d] of this.drive) {
      const a = this.agents.get(m)!;
      if (!this.out.includes(d.out)) d.phase = "back";
      const foot = boardSpot(SIDE, d.out, "reach", 0), side = this.beside(d.out);
      if (d.phase === "meet" && d.out.m + d.out.s >= B.chainEndM && Math.hypot(a.x - side.x, a.z - side.z) < 0.08 && !a.moving) { d.phase = "hold"; d.clock = 0; }
      else if (d.phase === "hold" && (d.clock += dt) >= TAKE.reach + TAKE.grip) d.phase = "walk";
      else if (d.phase === "walk" && d.out.phase === "ready" && d.out.v < 0.01) { d.phase = "let"; d.clock = 0; }
      else if (d.phase === "let" && (d.clock += dt) >= TAKE.release) d.phase = "go";
      if (d.phase === "go" && Math.hypot(a.x - foot.x, a.z - foot.z) < 0.05 && !a.moving) { d.phase = "board"; d.clock = 0; }
      else if (d.phase === "board" && (d.clock += dt) >= BOARDING) { d.phase = "sit"; this.toKerb(d.out); d.out.phase = "drive"; } // the car goes when he sits and has let go
      else if (d.phase === "sit" && d.out.phase === "parked") { d.phase = "off"; d.clock = 0; } // the car stands
      else if (d.phase === "off" && (d.clock += dt) >= BOARDING) d.phase = "back";
      else if (d.phase === "back" && !a.moving && a.goal?.key.startsWith("home")) this.drive.delete(m);
    }
  }

  // ------------------------------------------------------------------ men

  private seatS(s: Seat, t: number, w: WorkerView | undefined): { s: number; on: Car | null; next: number; car: Car | null } {
    // his place follows the work point of the car he works on, inside his own stretch of the line
    const own = s.anchor.posture ? s.anchor.stand! : 0, lo = s.zone[0] - 0.25 + Math.min(0, own), hi = s.zone[1] + 0.35;
    const u = w?.unit ?? null, c = u !== null ? this.body.get(u) : undefined;
    if (c && (w!.state === "working" || w!.state === "waiting_part")) {
      const d = B.southZ - c.z, over = (w!.following ? 3.6 : 0) + Math.max(0, s.anchor.stand ?? 0); // his car is in the zone, he himself is ahead of it
      return { s: Math.max(lo, Math.min(hi + over, d + (s.anchor.stand ?? s.anchor.a * 0.85))), on: c, next: 0, car: c };
    }
    // between two cars he goes back to where the next one meets him
    let best: Car | null = null, bd = Infinity;
    for (const q of this.onLine[s.line]) {
      const d = s.zone[0] - (B.southZ - q.z);
      if (d >= -0.05 && d < bd) [best, bd] = [q, d];
    }
    void t;
    const meet = best ? B.southZ - best.z + (s.anchor.stand ?? s.anchor.a * 0.85) : (lo + hi) / 2;
    return { s: Math.max(lo + 0.2, Math.min(hi - 0.2, meet)), on: null, next: bd, car: best };
  }

  private wheelGoal(s: Seat, w: WorkerView | undefined, q: { on: Car | null; next: number; car: Car | null }, t: number) {
    const man: WheelMan = { m: s.m, line: s.line as 1 | 2 | 3, side: s.side, zone: s.zone[0] }, op = w?.state === "working" && w.op && q.on ? { startT: w.op.startT, endT: w.op.endT, car: q.on } : null;
    return this.wheels.goal(man, t, this.lineAt(`chassis.B.line${s.line}`, t).v, op, !op && !q.on && q.car && w?.state !== "resting" ? { car: q.car, way: q.next } : null);
  }
  private goals(t: number): Map<string, Goal> {
    const out = new Map<string, Goal>();
    const v = this.view!, W = new Map(v.workers.map((w) => [w.id, w]));
    for (const l of this.onLine) l.length = 0;
    for (const q of this.body.values()) if (q.mode === "line") this.onLine[q.line].push(q);
    // who has a wheel in his hands stands where the wheel wants him; everybody else makes room for him, the men of the next line too
    const H = new Map([...this.seats.values()].filter((s) => s.line && opNumber(s.st) === 33).map((s) => { const w = W.get(s.m); return [s.m, this.wheelGoal(s, w, this.seatS(s, t, w), t)] as const; }));
    // main lines: places along each side in station order, no two men closer than their shoulders
    for (const line of [1, 2, 3] as const) for (const side of [1, -1] as const) {
      const row = this.rows[line * 2 + (side === 1 ? 0 : 1)].map((s) => { const q = this.seatS(s, t, W.get(s.m)); const w = W.get(s.m);
        const h = H.get(s.m) ?? null;
        const lift = opNumber(s.st) === 10 ? this.hoistCar(s, W.get(s.m)) : null, long = brings(s), dash = (long === "dash" || isMuffler(long ?? undefined)) && !!this.hands.get(s.m) && (this.atTable.get(tableAt(long!, line)) === s.m || !!this.agents.get(s.m)?.goal?.handling),
          put = lift ? hoistSpot(s.side > 0 ? 0 : 1, lift) : this.hands.get(s.m)?.put ?? (dash ? (long === "dash" ? atTable("dash", line, s.side) : atPile(line)) : undefined); // from the table on his neighbours leave him room, not only at the car (F90)
        const firm = !h && !put && !!q.on && w?.state === "working" && s.anchor.stand !== undefined; // out of his place he would work through the wheel: his neighbour makes room
        return { s, w, lift, firm, at: h ? B.southZ - h.z : put ? B.southZ - put.z : q.s, on: q.on, next: q.next, car: q.car, h, dash, pin: !!(h || put) };
      });
      const x = B.lineX[line - 1] - side * B.standOff; // left of the flow is west
      const pos = row.map((r) => r.at);
      const blocked = COLUMN_X.some((c) => Math.abs(c - x) < COLUMN_HALF + 0.26) ? COLUMN_S : [], pitch = COLUMN_S[1] - COLUMN_S[0];
      const works = (i: number): boolean => { const r = row[i]; return r.firm && Math.abs(r.on!.z - r.s.anchor.stand! - (B.southZ - pos[i])) < 0.06; }; // he has a car, and stands where he can work on it
      const G = 0.62, beside = [...H].filter(([m, h]) => !row.some((r) => r.s.m === m) && Math.abs(h.x - x) < 0.5).map(([, h]) => B.southZ - h.z);
      for (let it = 0; it < 6; it++) {
        for (let i = 1; i < pos.length; i++) {
          const gap = pos[i] - pos[i - 1], room = row[i].lift || row[i - 1].lift || row[i].dash || row[i - 1].dash ? 0.8 : G; // the man at the hoist turns with his elbows out, the one with the dash with a board of 0.8 m
          if (gap < room) {
            const d = (room - gap) / 2 + 1e-4;
            const A = row[i - 1], C = row[i]; if (A.firm && C.firm && A.s.anchor.posture && C.s.anchor.posture) continue; /* both places were found together */ const a = A.pin || A.firm && !C.pin /* of two at one car the earlier operation keeps the place */, b = C.pin || C.firm && !A.pin && !A.firm; if (a && b) continue; // who handles a wheel, a tank or a radiator stays, his neighbour makes room
            pos[i - 1] -= a ? 0 : b ? 2 * d : d; pos[i] += b ? 0 : a ? 2 * d : d;
          }
        }
        for (const q of beside) for (let i = 0; i < pos.length; i++) { const d = pos[i] - q; if (!row[i].pin && Math.abs(d) < G) pos[i] = q + (d < 0 ? -G : G); }
        if (blocked.length) for (let i = 0; i < pos.length; i++) {
          if (row[i].pin || (works(i) && row[i].s.anchor.posture)) continue; // the search for his place has counted the columns already, all along the way he goes with the car
          const c = blocked[Math.max(0, Math.min(blocked.length - 1, Math.round((pos[i] - blocked[0]) / pitch)))], d = pos[i] - c, need = COLUMN_HALF + COLUMN_THINGS + 0.15;
          if (Math.abs(d) < need) pos[i] = c + (d < 0 ? -need : need);
        }
      }
      // the motors of the stock lie under the runways, right behind the platform of the hoist: who steps down from it to wait stands between two rows of them, each in a gap of his own
      if (side < 0) for (let i = 0, last = -Infinity; i < pos.length; i++) {
        if (row[i].pin || works(i) || plankAt(x, B.southZ - pos[i]) <= 0) continue;
        const g = Math.max(Math.round((pos[i] - GAP0) / RUNWAY), last + 1), q = GAP0 + g * RUNWAY;
        if (row.some((r, j) => j !== i && (r.pin || works(j)) && Math.abs(pos[j] - q) < 0.3)) continue;
        pos[i] = q; last = g;
      }
      // a waiting man between two who keep their places has no room along the line: he steps back from the car, so far that he is clear of the man at work
      const back = row.map((r, i) => {
        if (r.pin || works(i)) return 0; let d = side < 0 && plankAt(x, B.southZ - pos[i]) > 0 ? OFF_PLANK : 0; // off the platform of the hoist altogether, not with half a boot on its edge
        for (let j = 0; j < row.length; j++) { const q = row[j], gap = Math.abs(pos[i] - pos[j]); if (j === i || gap >= G || !(works(j) || q.pin)) continue; const X = q.h ? q.h.x : q.lift ? null : this.hands.get(q.s.m)?.put?.x, near = X != null ? side * (X - x) : q.firm ? q.s.anchor.near : 0; d = Math.max(d, Math.sqrt(G * G - gap * gap) - near); }
        if (line === 1 && side < 0) d = Math.min(d, Math.max(0, EAST_THINGS - 0.36 - x));
        const pier = d > 0 && COLUMN_S.some((c) => Math.abs(pos[i] - c) < COLUMN_HALF + COLUMN_THINGS + 0.24) ? COLUMN_X.find((c) => Math.abs(c - (x - side * d)) < COLUMN_HALF + 0.26) : undefined;
        if (pier === undefined) return d;
        const past = side * (x - pier) + COLUMN_HALF + 0.27; return past < 1 ? past : 0; // a pier with its pail and coat behind him: he stands beyond it, not in it and not in the man at work
      });
      row.forEach((r, i) => {
        const z = B.southZ - pos[i], w = r.w, st = w?.state ?? "starved";
        const op = w?.op ?? null, prog = op ? Math.max(0, Math.min(1, (t - op.startT) / Math.max(1, op.endT - op.startT))) : -1;
        let target: Goal["target"] = null, heading = side === 1 ? Math.PI / 2 : -Math.PI / 2, near = 0;
        const work = st === "working" && r.on;
        if (r.h) {
          const { fixed, handling, ...spot } = r.h, ph = handling?.phase, inHand = ph === "grip" || ph === "roll" || ph === "regrip" || ph === "lift" || ph === "seat";
          out.set(r.s.m, { key: `wheel:${r.s.m}`, ...spot, action: handling && !(ph === "roll" && handling.u >= 1) ? "work" : st === "resting" && !handling ? "rest" : "wait", going: "walk", reach: "low", op: op?.id ?? null, progress: prog, carrying: inHand ? "wheel" : null, max: 1.8, fixed, handling });
          return;
        }
        if (r.on) {
          const own = r.s.anchor.posture, a = Math.max(-1.45, Math.min(1.6, r.s.anchor.a)), reach = own ? r.on.z - a - z : Math.max(-0.58, Math.min(0.58, r.on.z - a - z));
          // where a neighbour or a column keeps him from standing at his part, he works at the near end of it: an arm is no longer than that
          // a column keeps him from his place ahead of the wheel (or behind it): he would work through the wheel, so he stands and waits until his car has gone on
          const clear = r.s.anchor.stand === undefined || Math.abs(r.on.z - r.s.anchor.stand - z) < 0.06;
          const deep = B.standOff - r.s.anchor.l, arm = own ? Infinity : Math.sqrt(ARM * ARM - reach * reach);
          if (work && clear) near = Math.max(r.s.anchor.near, !own && opNumber(r.s.st) < 33 ? Math.min(CLOSER, deep - arm) : 0); // no wheels yet: he steps up to the frame when a neighbour keeps him from his part
          target = clear ? [x + side * Math.min(deep, near + arm), r.on.y + r.s.anchor.h, z + reach] : null;
          if (target && opNumber(r.s.st) === 3 && r.s.anchor.a > 0) { const up = (f: number) => { const q = Math.max(0, Math.min(1, (prog - 0.36) / f)); return 1 - q * q * (3 - 2 * q); }; target[1] -= 0.22 * up(0.3); target[2] -= 0.3 * up(0.25); } // his hand goes with the front axle as it comes up under the spring (cars/car.ts, operation 3)
          if (target) heading = faceTo(x + side * near, z, target[0], target[2]);
        } else {
          // he waits and shows it: his eyes are on the car that comes from the south, more so the nearer it is; with none near he stands easy
          const idle = (hash01(r.s.station, line, r.s.k) - 0.5) * 0.9 - 0.2, off = r.car && r.next < 9 ? faceTo(x, z, B.lineX[line - 1], r.car.z - CAR.front) - heading : 0, turn = Math.min(1.15, Math.abs(Math.atan2(Math.sin(off), Math.cos(off))));
          heading -= side * (turn > 0.25 ? turn + idle * 0.3 : idle);
        }
        out.set(r.s.m, {
          key: `line:${line}:${side}:${r.s.station}:${r.s.k}`, x: x + side * (near > 0 ? near : -back[i]), z, heading, action: work && target ? "work" : st === "resting" ? "rest" : "wait",
          reach: r.s.anchor.reach, op: op?.id ?? null, progress: prog, target: work ? target : null, posture: work && target ? r.s.anchor.posture : undefined, place: r.s.anchor.place, carrying: !r.on && r.next < 1.8 ? (HELD[opNumber(r.s.st)] ?? null) : null, max: 1.3,
        });
        const o = this.agents.get(r.s.m)!; // his place is close at the car, between its axles, until he has stepped back
        if (near > 0.01 || (o.inside && Math.abs(o.z - z) < 0.6 && side * (o.x - x) > 0.01)) { o.inside = true; this.close.add(r.s.m); } else this.close.delete(r.s.m);
        if (r.lift) this.atHoist(r.s, out.get(r.s.m)!, r.lift, t, line);
        // the other man of operation 18 stands back, upright, from when it comes to the car until it is down on the frame: bent over it he had the steering wheel in his head (F90)
        else if (FETCHED[opNumber(r.s.st)] === "dash" && side !== fetchSide(line) && r.on && op && this.dashComes(r.on.id)) Object.assign(out.get(r.s.m)!, { x: x - side * BACK, action: "wait", target: null, posture: undefined });
        if (brings(r.s)) this.fetchInHand(r.s, out.get(r.s.m)!, r.on, w, t, line);
      });
    }
    // operation 3 fetches the next frame from the side line when its chassis is done, stays at it and pushes it on when its place on the chain comes
    for (const line of [1, 2, 3] as const) {
      const c = this.frameOf(line), team = this.carryTeam(line);
      if (!c || (c.mode !== "line" && c.way !== "carry" && team.some((s) => W.get(s.m)?.state === "working"))) continue;
      const slots = this.slotsOf(team), held = c.way === "carry" || c.way === "push", ahead = c.way === "carry" && c.path.length ? wayHeading([c.x, c.z], c.path, 0.1) : NORTH, off = c.ride ? offAt(c.ride.x) : null;
      team.forEach((s, i) => {
        const [a, l] = slots[i], [gx, gz] = local(c.x, c.z, NORTH, a, l), m = this.agents.get(s.m)!, at = Math.hypot(m.x - gx, m.z - gz) < 0.6;
        const via = held || at ? undefined : [...this.southRound(s.m, off ? JOIN : gx, off ? off.way[1][1] : gz), ...(off ? [[JOIN, off.way[1][1]] as P2, [gx, off.end + 0.65] as P2] : [])];
        out.set(s.m, { key: `carry:${c.id}:${held}:${!!c.ride}`, x: gx, z: gz, heading: held ? ahead : c.way === "down" ? NORTH : faceTo(gx, gz, c.x, gz), action: held ? "work" : "wait", going: held ? "carry" : "walk", reach: "waist", op: "chassis.B.op03.work", progress: -1,
          target: held ? ((q: P2): [number, number, number] => [q[0], c.y + FRAME_ABOVE_TYRE + 0.06, q[1]])(local(c.x, c.z, NORTH, a * 0.95, Math.sign(l) * 0.3)) /* under the side member as drawn, not the air in the middle of the frame */ : null, carrying: held ? "frame" : null, track: held, pace: held ? c.v : undefined /* else each of them trails his place by a third of a metre, the middle one into the side member */, max: 1.8, via });
      });
    }
    // side lines: round the frame on the track
    const bySt = new Map<string, Seat[]>();
    for (const s of this.seats.values()) if (s.line === 0) (bySt.get(s.st) ?? bySt.set(s.st, []).get(s.st)!).push(s);
    for (const [id, list] of bySt) {
      const st = this.layout.stations.find((s) => s.id === id)!, tf = CHASSIS_LAYOUT.transports.find((q) => q.id === st.transport)!;
      const x = wx(polylineAt(tf.path, 0.5).X), slots = SIDE_SLOTS[st.ordinal + 1] ?? SIDE_SLOTS[2], head = SIDE_LINE.start + (st.ordinal ? SIDE_LINE.first : 0);
      list.forEach((s, i) => {
        if (!st.ordinal && i === 2) { // "one press man and two chassis-frame handlers" (S001 p.142): he stays at the press on the outer side, his hand on its bolster
          const w = W.get(s.m), op = w?.op ?? null, work = w?.state === "working", out1 = x > wx(756) ? 1 : -1, X = x + out1 * 0.85;
          out.set(s.m, { key: `press:${id}`, x: X, z: PRESS - 0.67, heading: 0, action: work ? "work" : w?.state === "resting" ? "rest" : "wait", reach: "waist", op: op?.id ?? null, progress: op ? Math.max(0, Math.min(1, (t - op.startT) / Math.max(1, op.endT - op.startT))) : -1, target: work ? [X, 0.88, PRESS - 0.165] : null, carrying: null });
          return;
        }
        // they go along with the frame they work on, their hands on it, and back to where the next one meets them
        const w = W.get(s.m), on = w?.state === "working" && w.unit != null ? this.body.get(w.unit) : undefined, z = on?.ride ? Math.max(on.z, SIDE_LINE.start) : head, slot = slots[i % slots.length], [a, l] = !on?.ride && st.ordinal && i < 2 ? [x > wx(756) ? slot[0] : slot[0] - 0.65, Math.sign(slot[1]) * 1.37] /* the handlers of operation 1 come past here with their frame: until it is theirs the first two stand back, between the lines one beside the other */ : slot, [gx, gz] = local(x, z, NORTH, a, l), op = w?.op ?? null, work = !!on?.ride;
        out.set(s.m, { key: `side:${id}:${i}${work ? `:${on!.id}` : ""}`, x: gx, z: gz, heading: faceTo(gx, gz, x, gz), going: "walk", track: work && Math.hypot(this.agents.get(s.m)!.x - gx, this.agents.get(s.m)!.z - gz) < 0.4, along: work ? SIDE_LINE.most : undefined, action: work ? "work" : w?.state === "resting" ? "rest" : "wait", reach: "waist", op: op?.id ?? null, progress: op ? Math.max(0, Math.min(1, (t - op.startT) / Math.max(1, op.endT - op.startT))) : -1, target: work ? [x + Math.sign(gx - x) * 0.3, FRAME_SEAT_SIDE + 0.08, Math.max(z - 1.27, Math.min(z + 1.33, gz))] : null, carrying: null });
      });
    }
    // drivers
    for (const [m, d] of this.drive) {
      const a = this.agents.get(m)!, home = out.get(m)!, o = d.out, aisle = this.aisleX(o.line);
      const base = { reach: "waist" as const, op: "stage.drive", progress: -1, target: null, carrying: null };
      if (d.phase === "meet" || d.phase === "hold" || d.phase === "walk" || d.phase === "let") {
        const { x, z, heading } = this.beside(o), n = B.southZ - B.starterM - CAR.front - 0.2, near = Math.hypot(a.x - x, a.z - z) < 1.5;
        const [phase, u, secs] = d.phase === "hold" ? (d.clock < TAKE.reach ? ["reach", d.clock / TAKE.reach, TAKE.reach] as const : ["grip", Math.min(1, (d.clock - TAKE.reach) / TAKE.grip), TAKE.grip] as const) : d.phase === "let" ? ["release", Math.min(1, d.clock / TAKE.release), TAKE.release] as const : ["move", Math.min(1, Math.max(0, (o.m + o.s - B.chainEndM) / (B.starterM - B.chainEndM))), (B.starterM - B.chainEndM) / 0.55] as const;
        // on line 2 his place at work is on the other side: he goes round before the rollers, where nothing stands until this car comes
        out.set(m, { ...base, key: `take:${o.id}`, x, z, heading, action: d.phase === "walk" ? "push_truck" : "wait", going: d.phase === "walk" ? "push_truck" : "walk", max: 1.8, fixed: d.phase !== "meet", track: d.phase !== "meet", pace: d.phase === "walk" ? o.v : undefined, handling: d.phase === "meet" ? null : { part: "car", at: "", slot: 0, crew: 1, phase, u, ms: secs * 1000, carId: o.id },
          via: near ? undefined : o.line === 2 ? [[aisle, a.z - 0.8], [aisle, n], [x - 0.15, n]] : [[aisle, a.z - 0.8], [aisle, z + 0.6]] });
      } else if (d.phase === "go") {
        const { x, z, heading } = boardSpot(SIDE, o, "reach", 0);
        out.set(m, { ...base, key: `drive:${o.id}`, x, z, heading, action: "wait", max: 1.6, via: Math.hypot(a.x - x, a.z - z) < 1.5 ? undefined : [[aisle, a.z - 0.8], [aisle, z + 0.6]] });
      } else if (d.phase === "board" || d.phase === "off") { // reach, grip, foot on the iron, leg over, down on the tank; and the same backwards at the kerb
        const { phase, u, secs } = boardStep(d.phase === "board" ? d.clock : BOARDING - d.clock), at = SIDE;
        out.set(m, { ...base, key: `${d.phase}:${o.id}`, ...boardSpot(at, o, phase, u), action: "work", fixed: true, handling: { part: "driver", at, slot: 0, crew: 1, phase, u, ms: secs * 1000, carId: o.id } });
      } else if (d.phase === "sit") {
        const [x, z] = local(o.x, o.z, o.heading, ...SEAT);
        out.set(m, { ...base, key: `sit:${o.id}`, x, z, y: o.y + SEAT_UP, heading: o.heading, action: "rest", track: true, max: 6, target: null });
      } else {
        const inside: P2 = [wx(812), HALL.door.z + 1.4], out1: P2 = [wx(822), HALL.door.z + 1.4];
        out.set(m, { ...home, key: `home:${o.id}`, via: a.x > HALL.door.x ? [out1, inside, [wx(806.6), wz(600)], [aisle, wz(590)], [aisle, home.z - 0.8]] : [[aisle, wz(590)], [aisle, home.z - 0.8]], max: 1.7, by: undefined });
      }
    }
    return out;
  }
  /** The car whose motor these two men bring over next: they are at their places before it comes into their zone, unless they still work on the one before. */
  private hoistCar(s: Seat, w: WorkerView | undefined): Car | null {
    // the man on the platform stays at his place until the chains have gone up past him; then he works at the universal joint
    const c = this.onLine[s.line].find((q) => { const a = dropAt(q); return a >= -HOIST_READY && (a < DROP.free || (s.side < 0 && a < CLEAR_OF_HOIST && w?.state === "working" && w.unit === q.id)); });
    return c && (dropAt(c) >= 0 || w?.state !== "working" || w.unit === c.id) ? c : null;
  }
  /** Operation 10 (hoist.ts): one leads the hanging motor over by its front end, one takes the tail on the platform; both lower. The clock is the way of the car. */
  private atHoist(s: Seat, g: Goal, c: Car, t: number, line: 1 | 2 | 3): void {
    const slot = s.side > 0 ? 0 : 1, spot = hoistSpot(slot, c), p = dropPhase(dropAt(c), slot), a = this.agents.get(s.m)!, v = this.lineAt(`chassis.B.line${line}`, t).v;
    const there = this.jump || Math.hypot(a.x - spot.x, a.z - spot.z) < 0.08;
    Object.assign(g, { ...spot, key: `hoist:${c.id}`, action: p && there ? "work" : "wait", reach: "waist", target: [c.x, 1.5, spot.z], carrying: null, going: "walk", fixed: there });
    a.inside = true; // he stands between the wheels' places: there are none on the car yet
    if (p && there) g.handling = { part: "hoist_motor", at: p.at, slot, crew: 2, phase: p.phase, u: p.u, ms: (p.m / Math.max(v, 0.001)) * 1000, carId: c.id };
  }
  /**
   * Tank, dash and radiator (fetch.ts), never without his hands. When his operation begins he takes the part from the table, brings it over and puts it on; the rest of the operation he works on it.
   * The operation keeps its time. Until then he waits with empty hands: nobody holds a radiator while a car comes nearer at the pace of the chain.
   */
  private fetchInHand(s: Seat, g: Goal, on: Car | null, w: WorkerView | undefined, t: number, line: 1 | 2 | 3): void {
    const part = brings(s)!, pipe = part === "muffler", at = pipe ? "kit" : s.side > 0 ? "l" : "r", S = pipe ? MUFFLER_STEPS : FETCH_STEPS, op = w?.op;
    const has = (id: number) => this.given.get(id)?.has(part) ?? false, give = (id: number) => (this.given.get(id) ?? this.given.set(id, new Set()).get(id)!).add(part);
    const hold = (phase: Handling["phase"], u: number, sec: number, carId: number): void => { g.handling = { part, at, slot: pipe ? SLOT(this.layer[line]) : 0, crew: 1, phase, u, ms: sec * 1000, carId }; g.carrying = null; g.reach = "waist"; g.going = "carry"; if (part === "dash") g.round = s.side; };
    let q = this.hands.get(s.m);
    if (!q) { this.hands.set(s.m, (q = { have: false, at: -1 })); if (on && op && t - op.startT > FETCH_LATE) give(on.id); } // seen for the first time in the middle of it: the part is on
    const a = this.agents.get(s.m)!, stands = (p: Spot) => !a.moving && Math.hypot(a.x - p.x, a.z - p.z) < 0.05;
    if (q.seat) {
      const e = (t - q.seat.t) / 1000, id = q.seat.car, c = this.body.get(id);
      if (e < S.seat + S.release && c) {
        Object.assign(g, { ...q.seat.spot, key: `seat:${id}`, fixed: true, action: "work", target: [c.x, 0.85, q.seat.spot.z] });
        if (e < S.seat) hold("seat", e / S.seat, S.seat, id); else { give(id); q.have = false; hold("release", (e - S.seat) / S.release, S.release, id); }
        return;
      }
      give(id); q.have = false; q.at = -1; q.seat = q.put = undefined; if (pipe) this.layer[line] = (this.layer[line] + 2) % 3;
    }
    if (q.have) {
      hold("move", 0, 1, on && !has(on.id) ? on.id : -1);
      if (!on || has(on.id)) return;
      // where the car will be when the part goes home
      const v = this.lineAt(`chassis.B.line${line}`, t).v, to = { x: on.x, z: on.z - v * (S.seat / 2), heading: NORTH }, spot = part === "muffler" ? atStand({ ...to, y: 0 }, PUTS) : atCar(part, to, s.side);
      Object.assign(g, { ...spot, key: `put:${on.id}`, action: "wait", target: null, via: this.pastWheel(spot, on, a) }); q.put = spot;
      // he turns to the car with the part at his body first: whoever starts before that puts it on sideways, one arm short
      if (stands(spot) && Math.cos(a.heading - spot.heading) > Math.cos(FACING)) { q.seat = { t, spot: { x: a.x, z: a.z, heading: spot.heading }, car: on.id }; hold("seat", 0, S.seat, on.id); Object.assign(g, { fixed: true, action: "work", target: [on.x, 0.85, a.z], ...q.seat.spot }); }
      return;
    }
    if (on && a.z < on.z - CAR.axle - CAR.wheelR && Math.abs(a.x - on.x) < CAR.hub + 0.1) { g.via = [[g.x, a.z]]; g.back = true; } // a step back past the front wheel first, then along the car
    if (!on || !op || has(on.id)) return; // he waits for his car, or works on what he has put on
    // one at a time, or two men would lift the same piece; the other waits until he has gone
    Object.assign(g, { action: "wait", target: null });
    const table = tableAt(part, line), there = this.atTable.get(table), man = there && this.hands.get(there);
    if (there && there !== s.m && man && !man.have) return;
    this.atTable.set(table, s.m);
    const spot = part === "muffler" ? atPile(line) : atTable(part, line, s.side);
    Object.assign(g, { ...spot, key: `fetch:${s.m}`, action: "work", reach: "waist", target: part === "muffler" ? [spot.x + 0.5, 0.45, spot.z] : [spot.x - s.side * FETCH[part].table, FETCH[part].high, spot.z], carrying: null, going: "walk" });
    if (q.at < 0 && !stands(spot)) return;
    if (q.at < 0) q.at = t;
    const e = (t - q.at) / 1000;
    if (e >= S.reach + S.grip + S.lift) { q.have = true; q.at = -1; this.atTable.delete(table); hold("move", 0, 1, on.id); return; }
    g.fixed = true;
    if (e < S.reach) hold("reach", e / S.reach, S.reach, on.id); else if (e < S.reach + S.grip) hold("grip", (e - S.reach) / S.grip, S.grip, on.id); else hold("lift", (e - S.reach - S.grip) / S.lift, S.lift, on.id);
  }
  /** The dash is on its way down to this car, or the man who has it is about to turn to it. */
  private dashComes(car: number): boolean {
    for (const [m, q] of this.hands) { const a = this.agents.get(m); if (q.seat ? q.seat.car === car && !this.given.get(car)?.has("dash") : q.put && a?.goal?.key === `put:${car}` && a.goal.handling?.part === "dash" && Math.hypot(a.x - q.put.x, a.z - q.put.z) < ROOM) return true; }
    return false;
  }
  /** A place before the front axle, near the middle of the car: the wheel stands beside the straight way to it, so he goes in from ahead of the wheel. */
  private pastWheel(p: { x: number; z: number }, c: { x: number; z: number }, from: { x: number; z: number }): P2[] | undefined {
    const side = Math.sign(p.x - c.x), out = c.x + side * (CAR.hub + 0.35), wheel = c.z - CAR.axle - CAR.wheelR; // cars go north, -z
    return p.z < wheel && from.z > wheel - 0.05 ? [[out, p.z]] : undefined;
  }
  /** Where the driver stands and goes at the left of the car he takes off the chain (handling.ts, PUSH). */
  private beside(o: Out): Spot { const [x, z] = local(o.x, o.z, o.heading, PUSH[0].z, PUSH[0].x); return { x, z, heading: o.heading + PUSH[0].turn }; }
  private aisleX(line: 1 | 2 | 3): number {
    return line === 3 ? B.lineX[2] - 1.75 : (B.lineX[0] + B.lineX[1]) / 2;
  }
  private southRound(m: string, x: number, z: number): P2[] {
    const a = this.agents.get(m)!, p: P2 = [a.x, a.z], w = roundLines(p, [x, z]); return w ? w.slice(0, -1) : [];
  }

  frame(t: number, dt: number, _seen = true, _beat = false): void {
    if (!this.view) return;
    if (dt > 20) {
      const v = this.view;
      this.reset();
      this.setView(v);
    }
    this.moveCars(t, dt);
    if (this.jump) this.fillLeaving(t);
    this.moveOut(t, this.jump ? 0 : dt);
    const goals = this.goals(t);
    for (const a of this.men) {
      const g = goals.get(a.id);
      if (!g) continue;
      const x0 = a.x, z0 = a.z;
      if (this.jump) a.place(g);
      else if (g.fixed) { a.fix(g, dt); a.inside = true; /* close at the car, where the part wants him: afterwards he steps back from it */ a.moving = dt > 0 && Math.hypot(a.x - x0, a.z - z0) / dt > 0.22; }
      else if (g.key.startsWith("sit:")) { // up over the frame in about a second, then he goes with the car, however far it rolls in one frame
        const d = Math.hypot(g.x - a.x, g.z - a.z), on = a.goal?.key === g.key && !a.moving && Math.abs(a.y - g.y!) < 0.1, k = on || d < 0.04 || d < CLIMB * dt ? 1 : (CLIMB * dt) / d, up = Math.min(1, (d * (1 - k)) / (BESIDE - SEAT[1]));
        a.goal = g; a.path = []; a.left = 0; a.v = 0; a.moving = k < 1; // a step up, not a man who sits already
        a.x += (g.x - a.x) * k; a.z += (g.z - a.z) * k; a.y = g.y! * (1 - up * up * (3 - 2 * up)); a.heading = turnTo(a.heading, g.heading, 4 * dt);
      } else { a.step(g.via ? { ...g, via: roundColumns([a.x, a.z], [...g.via, [g.x, g.z]]).slice(0, -1) } : g, t, dt, (p, q) => (g.key.startsWith("line:") ? roundLines(p, q) ?? roundColumns(p, besideCar(p, q)) : roundColumn(p, q))); if (a.inside && !this.close.has(a.id) && !this.boxes.some((b) => a.x > b.x0 - 0.12 && a.x < b.x1 + 0.12 && a.z > b.z0 - 0.12 && a.z < b.z1 + 0.12)) a.inside = false; }
      if (g.y === undefined) a.y = plankAt(a.x, a.z);
      const sit = g.key.startsWith("sit:");
      a.write(dt > 0 && !this.jump ? Math.hypot(a.x - x0, a.z - z0) / dt : 0);
      if (sit && !a.moving) a.pose.speed = 0;
    }
    if (!this.jump && dt > 0 && dt < 1) { separate(this.men, [], dt, this.guest, this.boxes); for (const a of this.men) { if (a.goal?.via) pushOut(a, COLUMN_BOXES, 0.05); /* who steps aside on his way across the hall does not step into a column */ a.pose.x = a.x; a.pose.z = a.z; } }
    this.build(t);
    this.jump = false;
  }

  /** Opened in the middle of a run: the cars that left the model just before are still on the last stretch of the chain. */
  private fillLeaving(t: number): void {
    for (const line of [1, 2, 3] as const) {
      const ds = [...this.body.values()].filter((c) => c.mode === "line" && c.line === line).map((c) => B.southZ - c.z);
      if (!ds.length) continue;
      const pitch = this.layout.transports.find((q) => q.id === `chassis.B.line${line}`)?.pitchM ?? 3.81;
      let k = 1;
      for (let m = Math.max(...ds) + pitch; m < B.chainEndM + 0.5; m += pitch) { this.out.push(this.leave(-(line * 100 + k++), line, m)); this.wantDriver.push(line); /* the end of its last operation came before the visitor */ }
    }
    void t;
  }

  /** What stands in front of a car now, for whoever follows it (need.ts); null when it is not on a line or on its way out. Reads only. */
  /** Seconds until a finished car, so far along its line (m), has left the chain and stands on the starting drive. */
  private toEnd(at: number, line: number, t: number): number | null { const v = this.lineAt(`chassis.B.line${line}`, t).v; return v > 0 ? Math.max(0, B.chainEndM - at) / v + Math.max(0, B.starterM - Math.max(at, B.chainEndM)) / 0.55 : null; }
  about(unit: number, t: number, _fresh = false): Need | null {
    const v = this.view; if (!v) return null;
    const o = this.out.find((q) => q.id === unit), base = { unit, year: "1914" as const, missing: null, crew: "here" as const };
    if (o) { const m = o.driver ? [o.driver] : [], gone = o.phase === "drive" && o.x > HALL.door.x + 1 && o.z > HALL.door.z + 12 /* down the street: as far as the car of 1913 when it counts as outside */, d = o.driver ? this.drive.get(o.driver) : undefined; return { ...base, x: o.x, y: o.y, z: o.z, heading: o.heading, op: 0, size: 1, part: "out", at: [o.x, 0.8, o.z], place: "line", bring: m, fit: m, going: o.phase === "drive" && o.s > 0.05, out: gone ? "parked" : o.phase === "drive" ? (o.s > 0.05 ? "rolls" /* also while it stands a moment before the door: the words turned three times there (F151) */ : "hands") : o.phase === "parked" ? "parked" : d?.phase === "board" ? "hands" : d && /hold|walk|let/.test(d.phase) || d?.phase === "go" && o.phase === "ready" ? "pushed" : o.driver && (o.phase !== "chain" || o.z - (B.southZ - B.chainEndM) <= OFF) /* until then it is the chain that has it, though its driver stands beside it already */ ? "comes" : o.phase === "ready" ? "waits" : "line", ...(o.phase === "drive" && o.s > 0.05 && o.v <= 0.02 ? { halts: true as const } : {}), soon: o.phase === "chain" && !d ? this.toEnd(o.m + o.s, o.line, t) : d?.phase === "go" || d?.phase === "meet" ? comesIn(this.agents.get(o.driver!)!, o) : null }; }
    const c = this.body.get(unit), l = c?.line as 1 | 2 | 3; if (!c || c.mode !== "line" || !l) return null;
    const d = B.southZ - c.z, line = `chassis.B.line${l}`, on = v.stations.filter((s) => s.unit === unit && s.op).sort((a, b) => a.op!.startT - b.op!.startT), number = (s: { op: { id: string } | null }) => opNumber(s.op?.id);
    const has = this.given.get(unit), wheels = [...this.wheels.fitted(unit, t)].length, STAGES = FITS.map((f) => f.stage), past = STAGES.indexOf(c.stage === "front_guards" ? "axles" : c.stage === "pans" ? "muffler" : c.stage ?? "");
    const next = FITS.find((f, i) => i > past && !has?.has(f.part) && !(f.part === "muffler" && PILE_X(l) === null) /* on the line by the windows the picture does not show how it gets there: it is not announced (F136) */ && !(f.part === "wheels" && wheels >= 4) && !(f.part === "motor" && dropAt(c) >= DROP.down));
    if (!next || next.part === "out") return { ...base, x: c.x, y: c.y, z: c.z, heading: c.heading, op: 0, size: 1, part: "out", at: [c.x, 0.9, c.z], place: "line", bring: [], fit: [], going: false, out: "line", soon: this.toEnd(d, l, t) }; // operation 45 is counted, and over, while the car is still on the chain; its driver gets on at the end of the line. Until 26 December the car was then without words for minutes, or said to drive out (F125)
    const st = this.layout.stations.find((s) => s.transport === line && opNumber(s.ops[0]) === next.op), seats = [...this.seats.values()].filter((s) => s.line === l && opNumber(s.st) === next.op).sort((a, b) => a.k - b.k), men = seats.map((s) => s.m), begun = on.some((s) => number(s) === next.op), busy = (op: number): boolean => _fresh || v.stations.some((s) => s.unit === unit && s.op && number(s) === op) && [...this.seats.values()].some((s) => { if (s.line !== l || opNumber(s.st) !== op) return false; const p = this.agents.get(s.m)!.pose; return (p.action === "work" || !!p.handling && p.handling.phase !== "reach") && Math.hypot(p.x - c.x, p.z - c.z) < 3.2; });
    const mine = men.filter((m) => { const h = this.agents.get(m)?.pose.handling; return !!h && h.carId === unit && h.phase !== "reach" && h.phase !== "release"; }), works = mine.length > 0 || (begun && (busy(next.op) || (next.part === "wheels" && wheels > 0))) /* said only while hands are seen at it (F125) */, zone = st?.zone?.startM ?? ZONES[next.op]?.startM ?? d, { v: pace } = this.lineAt(line, t);
    const zoneX = B.lineX[l - 1], hand = mine.map((m) => this.agents.get(m)!), pile = this.piles.find((q) => (next.part === "motor" ? /motors/ : next.part === "tank" ? /tanks/ : next.part === "dash" ? /dashes/ : next.part === "radiator" ? /radiators/ : next.part === "muffler" ? /mufflers/ : /^$/).test(q.id) && (!/\.L\d\./.test(q.id) || q.id.includes(`.L${l}.`)));
    const side = fetchSide(l), table = next.part === "tank" || next.part === "dash" || next.part === "radiator" ? atTable(next.part, l, side) : null, first = this.agents.get(men[0] ?? "");
    const at: Need["at"] = hand.length ? [hand.reduce((a, m) => a + m.x, 0) / hand.length, 1, hand.reduce((a, m) => a + m.z, 0) / hand.length] : works ? [c.x, 0.9, c.z] : table ? [table.x - side * 0.6, 1, table.z] : pile ? [pile.x, 0.7, pile.z] : first ? [(first.x + zoneX) / 2, 0.9, first.z] : [zoneX, 0.9, B.southZ - zone];
    const fit = isFetched(FETCHED[next.op]) ? seats.filter((s) => s.side === side).slice(0, 1).map((s) => s.m) : men;
    return { ...base, x: c.x, y: c.y, z: c.z, heading: c.heading, op: works ? next.op : number(on.find((s) => number(s) !== next.op && busy(number(s))) ?? { op: null }), size: men.length, part: next.part, busy: !begun && men.some((m) => v.workers.find((w) => w.id === m)?.state === "working"), at, place: hand.length || works ? "hands" : table ? "table" : "line", bring: mine, fit, going: works || hand.length > 0, soon: begun || hand.length ? 0 : pace > 0 ? Math.max(0, (zone - d) / pace) : null };
  }

  /** The operation shown on each car: one that fits a part before the others, else the one that started first. Its share never runs back. */
  private works(t: number): Map<number, { op: string; progress: number }> {
    const pick = new Map<number, { op: string; start: number; progress: number; fits: boolean }>();
    for (const s of this.view!.stations) {
      if (s.unit === null || !s.op) continue;
      const fits = FITTING_OPS.has(opNumber(s.op.id)), q = pick.get(s.unit);
      if (q && (q.fits && !fits || (q.fits === fits && q.start <= s.op.startT))) continue;
      pick.set(s.unit, { op: s.op.id, start: s.op.startT, fits, progress: Math.max(0, Math.min(1, (t - s.op.startT) / Math.max(1, s.op.endT - s.op.startT))) });
    }
    const out = new Map<number, { op: string; progress: number }>();
    for (const [id, q] of pick) {
      const b = this.shown.get(id);
      out.set(id, { op: q.op, progress: b && b.op === q.op ? Math.max(b.progress, q.progress) : q.progress });
    }
    this.shown = out;
    return out;
  }

  private build(t: number): void {
    const cars: CarPose[] = [], boxes: Box[] = [], works = this.works(t);
    for (const c of this.body.values()) {
      cars.push({ id: c.id, x: c.x, y: c.y, z: c.z, heading: c.heading, stage: c.stage, rolled: c.mode === "line" ? c.rolled : 0, work: works.get(c.id) ?? null, fitted: [...(this.given.get(c.id) ?? []), ...this.wheels.fitted(c.id, t)] });
      if (c.mode === "line" && c.way === "on") boxes.push({ x0: c.x - CAR.hub, x1: c.x + CAR.hub, z0: c.z - CAR.front, z1: c.z + CAR.rear });
    }
    for (const o of this.out) {
      cars.push({ id: o.id, x: o.x, y: o.y, z: o.z, heading: o.heading, stage: o.phase === "drive" || o.phase === "parked" ? "driven_off" : "started", rolled: o.rolled, steer: o.steer });
      if (o.x < HALL.maxX) boxes.push({ x0: o.x - CAR.hub, x1: o.x + CAR.hub, z0: o.z - CAR.front, z1: o.z + CAR.rear });
    }
    boxes.push(...COLUMN_BOXES);
    this.cars = cars;
    this.boxes = boxes;
    this.chains = this.view!.transports.filter((q) => q.kind === "paced_chain").map((q) => {
      const l = this.lineAt(q.id, t);
      return { transport: q.id, running: l.running, speed: l.running ? l.v : 0, odometer: (q.odometerM ?? 0) + l.d };
    });
    this.piles = [];
    for (const b of this.view!.buffers) {
      if (b.role !== "station_stock") continue;
      const def = this.layout.buffers.find((q) => q.id === b.id)!;
      const st = this.layout.stations.find((s) => s.id === def.stations[0]);
      if (!st?.zone) continue;
      const line = lineOf(st.transport)!, one = def.stations.length === 1;
      if (/stock\.wheels$/.test(b.id)) { // one stock in the simulation, a row beside every line
        this.wheels.stock(b.level, [...this.seats.values()].filter((s) => opNumber(s.st) === 33).map((s) => ({ m: s.m, line: s.line, side: s.side, working: this.view!.workers.find((w) => w.id === s.m)?.state === "working" })));
        this.piles.push(...this.wheels.piles(b.id, b.part, b.capacity)); continue;
      }
      // beside the zone where it is used, in the aisle west of the line; a stock for all three lines stands between lines 1 and 2
      const s = (st.zone.startM + st.zone.endM) / 2 + (/front/.test(b.id) ? 1.3 : /rear/.test(b.id) ? -0.9 : 0);
      const x = one ? B.lineX[line - 1] - (line === 3 ? 1.95 : line === 2 ? 1.7 : 1.93) : (B.lineX[0] + B.lineX[1]) / 2;
      this.piles.push({ id: b.id, x, y: 0, z: B.southZ - s, heading: NORTH, part: b.part, count: b.level, capacity: b.capacity });
    }
  }
}
