// 1913 (chassis_A_sep1913): gangs, carriers and hand trucks between two rows of standing cars.
// The simulation gives who works where, when a gang walks, what each truck carries and when it
// drops it; places round the car, routes, docks and the way out of the hall are estimates.

import { hyp } from "./hyp";
import type { CarPose, PilePose, TruckPose } from "../contract";
import type { FloorView, Layout, SimEvent, ViewState, WorkerView } from "../../../sim/src/index";
import { hash01 } from "../../src/instances";
import type { Handling, HandlingPhase } from "../contract";
import { CREWED, CREW_STEPS, crewSpot, isCrewed, pileAt, type CrewPart } from "../crew";
import { PUSH } from "../handling";
import { atKit, KIT_STEPS, PUTS, TAKES } from "../kit";
import { atStand, MUFFLER_STEPS, PUTS as MUFFLER_PUTS, TAKES as MUFFLER_TAKES } from "../muffle";
import { apart, WALK_MAX, wrap, Agent, faceTo, boxesFor, pushOut, separate, turnTo, type Box, type Goal, type Keep } from "./agent";
import { comesIn, type Need, type PartId } from "./need";
import { PLACES_1913 } from "./places";
import { DOWN, HEFT, heftPhase, isHefted } from "../heft";
import { bringers, CARRY, CREW, GANG_PLACES, HAUL, HAUL_PACE, HAUL_TOP, KIT_USED_AT, ON_CAR, PLACES, WAIT_PLACES } from "./ops";
import { A, CAR, FT, COLUMN_X, COLUMN_Z, columnBox, EAST, HALL, KIT_AT, KIT_BOX, NORTH, SHAFTS_FT, TRUCK_OPENINGS_Z, WAIT_SPOTS, local, standAt, standHeading, wx, wz, B } from "./plan";
import { routeA, type P2 } from "./route";
import { asDown, clipFor, LOADS, course, places as holds, slots, spot, ahead, lagOf } from "../deliver";
import { advance, barman, dockAt, fleet, stockAt, trailAt, rollers, finish, truckAt, traffic, visitor, wait, type Fleet, type Job, type Plan } from "./rounds";
import { WheelCrewA } from "./wheelsA";
import { freeWay } from "./free";
import { freeFor, gives, inWay, wayOut, type Way } from "./way";
export { dockAt } from "./rounds";

type Gang = FloorView["gangs"][number];
const COLUMN_BOXES: Box[] = [...COLUMN_X.flatMap((_, i) => COLUMN_Z.map((z) => columnBox(i, z))), ...SHAFTS_FT.map((s) => ({ x0: wx(s.X[0]), x1: wx(s.X[1]), z0: wz(s.Y[1]), z1: wz(s.Y[0]) }))];
/** Men after a truck, one behind the other (m). */
const FILE = 0.88, FILE0 = 0.75; // closer between the stocks, where he has no room behind him: the gap opens over the first metres
/** So long before the part comes down who helps with it takes his exact place (ms, estimate). */
const SET = 600;
/** To the next heavy part he walks as fast as he must to be there when its operation begins, up to where walking turns into running (m/s, estimate): he need not run then. */
const BRISK_WALK = 2.1;
/** Middle of a man who walks along a wall to it (m, estimate). */
const TO_WALL = 0.27;
/** So much faster a man takes up a part when he comes late to it (estimate). */
const LATE_LIFT = 1.4;
/** A piece of the trucks' timetable is planned so often (ms of the plant); a picture that takes longer does up to three, in quick motion one. */
const PLAN = 100 / 3;
/** A place behind a car, chassis-local, moved along the row until no column and nothing that stands at it is there: at every fifth stand a man was sent into the column and marked time before it, up to 167 s. */
function besideColumn(x: number, z: number, h: number, a: number, l: number): [number, number] {
  const free = ([p, q]: [number, number]): boolean => !COLUMN_BOXES.some((b) => p > b.x0 - 0.27 && p < b.x1 + 0.27 && q > b.z0 - 0.27 && q < b.z1 + 0.27), at = local(x, z, h, a, l);
  for (let d = 0.15; !free(at) && d < 1.6; d += 0.15) for (const k of [d, -d]) { const q = local(x, z, h, a, l + k); if (free(q)) return q; }
  return at;
}
/** A man who waits for a part stands so near the middle of the car (m; WAIT_PLACES). */
const AT_CAR = 3;
/** How far beside his place behind the bar a man still has both hands on it (m, estimate). */
const ARM = 0.1;
/** Ms before it rolls that he takes the bar of his truck (estimate). */
const GRASP = 800;
/** So long before his next work he leaves his truck, even if it is not home (ms, estimate). */
const TURNS = 4000;
/** So long before a part is taken from a truck its ground is kept free (ms), and so far beside the middle of a carrier (m). Estimates. */
/** Half the room that is kept free round the visitor's eyes, less a man's half width (m, estimate). */
const EYES = 0.66, SHOVED = 3.1 /* m/s, estimate: a man who hurries */, around = (x: number, z: number, r: number): Box => ({ x0: x - r, x1: x + r, z0: z - r, z1: z + r });
/** Line along the stock at the docks where a gang waits, and so long before its truck sets off the man at the bar and the others leave it (ms). Estimates. */
const AT_STOCK = wz(A.dockStockY) - 0.78, STEPS_UP = [3500, 1800];
/** So long the men with a finished car wait for the trucks before them (s, estimate). */
const /** A truck pulls over for a car from so far (m), and goes so far sideways for each metre ahead. Estimates. */ SIGHT = 14, STEER = 0.22;
const PATIENCE = 39, /** So near is the visitor beside it (m, estimate). */ BESIDE = 15, /** and once they are in the aisle: a car that stands there is in everybody's way. */ BRIEF = 12, /** West of this the aisle is too narrow for a car beside a truck: there one waits for the other. */ WEST = wx(792);
const holds_ = (b: Box, x: number, z: number): boolean => x > b.x0 - 0.2 && x < b.x1 + 0.2 && z > b.z0 - 0.2 && z < b.z1 + 0.2;
/** Does the line from (x, z) along (dx, dz) go through the box, with a shoulder's room? */
const meets = (b: Box, x: number, z: number, dx: number, dz: number): boolean => {
  let u0 = 0, u1 = 1; for (const [p, d, lo, hi] of [[x, dx, b.x0 - 0.2, b.x1 + 0.2], [z, dz, b.z0 - 0.2, b.z1 + 0.2]]) { if (Math.abs(d) < 1e-9) { if (p <= lo || p >= hi) return false; continue; } const m = (lo - p) / d, n = (hi - p) / d; u0 = Math.max(u0, Math.min(m, n)); u1 = Math.min(u1, Math.max(m, n)); } return u0 <= u1;
};
const DOCKED = wz(116.5), CLEAR = 5000, ROOMY = 0.55;
/** A hand truck with its bar: ahead and behind of its middle, half its width (m; world/blender/stage/cars/plant.py). */
const cart = (x: number, z: number, h: number): Box => { const s = Math.sin(h), c = Math.cos(h), ex = Math.abs(s) * 0.97 + Math.abs(c) * 0.29, ez = Math.abs(c) * 0.97 + Math.abs(s) * 0.29, mx = x - 0.02 * s, mz = z - 0.02 * c; return { x0: mx - ex, x1: mx + ex, z0: mz - ez, z1: mz + ez, cart: true }; };
/** Speed (m/s) at which the men module shows him pushing: also while he leans on the bar and it does not move yet. */
const LEANS = 0.23;
export const TRUCK = { half: 0.95, halfW: 0.375 } as const;

interface Leaving { unit: number; track: Way; steer: number; s: number; v: number; rolled: number; x: number; z: number; heading: number; men: string[]; stand: number; outside: number; waited: number }

export interface ParamLike { params: { id: string; value: unknown }[] }

/** So far from the door (m) the visitor lets his car go: at the end of the men's way the choreography takes it out of the picture, and that must not be in front of his eyes. Estimate. */
const OUTSIDE = 14;

const num = (id: string) => hash01(Number(id.slice(1)), 13, 7);

/** Men who have pushed a car away come back beside the wall and in through door D. */
function wayBack(p: P2, q: P2, lateral: number): P2[] {
  const D = HALL.door, inside: P2 = [D.x - 1.6, D.z + lateral * 0.5];
  if (p[0] < D.x + 0.2 || q[0] > D.x) return routeA(p, q, lateral);
  const wall = D.x + 1.1 + lateral * 0.3;
  return [...(Math.abs(p[1] - D.z) > 1.5 ? [[wall, p[1]] as P2, [wall, inside[1]] as P2] : []), inside, ...routeA(inside, q, lateral)];
}

/** The visitor reads of both axles as one: they are brought at the same time. */
const PART = (id: string): PartId => (/axle/.test(id) ? "axles" : (id as PartId));
/** When a man leaves for a heavy part: so many seconds before it is lifted as his way takes at this pace (m/s), the way round things being longer than the straight line, and a little to spare. Estimates. */
const LEAVE = { pace: 1.2, round: 1.35, spare: 1.2 } as const;
export class ChoreoA {
  /** Where the visitor stands; walking men go round him. */
  guest: { x: number; z: number; guided?: boolean } | null = null;
  readonly agents = new Map<string, Agent>();
  readonly men: Agent[] = [];
  cars: CarPose[] = [];
  trucks: TruckPose[] = [];
  piles: PilePose[] = [];
  boxes: Box[] = [];
  /** Who waits beside the spot drawn for him, for another man has it (agent.ts apart). */
  private readonly beside = new Map<string, { key: string; x: number; z: number; dx: number; dz: number }>();
  /** Finished cars on their way out. */
  leaving: Leaving[] = [];
  /** The trucks and the timetable of the rounds (rounds.ts), and where each truck is now. */
  fleet: Fleet = fleet();
  private rolling: { p: Plan | null; id: string; x: number; z: number; heading: number; v: number; s: number; leg: number }[] = [];
  private readonly was = new Map<string, [number, number]>();
  private idle = new Map<string, number[]>(); // gang -> indices into WAIT_SPOTS
  private spotTaken = new Uint8Array(WAIT_SPOTS.length);
  private now = 0;
  private pushers = new Map<string, { stand: number; unit: number; /** Since when he takes hold (ms). */ hold?: number }>(); // worker -> car he takes out
  private kits = new Map<number, Set<string>>();
  private units = new Map<number, { unit: number; stage: string | null }>(); // stand -> unit
  /** Trucks were counted here until they became a fixed set; simhost.ts still hands it on. */
  truckNo = 0;
  private readonly steps: string[];
  private readonly comps: { id: string; step: string; truckLoad: number }[];
  private view: ViewState | null = null;
  private workers = new Map<string, WorkerView>();
  private gangs = new Map<string, Gang>();
  private jump = true;
  /** The third step: the wheels, each in a man's hands from the kit to its hub. */
  readonly wheels = new WheelCrewA();

  constructor(layout: Layout, _params: ParamLike[]) {
    const f = layout.transports.find((t) => t.floor)?.floor;
    if (!f) throw new Error("scenario has no stationary_gang floor");
    this.steps = f.steps;
    this.comps = f.components;
  }

  /** Forget positions: the next frame places everybody (load, reset, scrub). */
  reset(): void {
    this.jump = true;
    this.fleet = fleet(); this.rolling = []; this.was.clear(); this.leaving = [];
    this.idle.clear(); this.spotTaken.fill(0); this.pushers.clear(); this.wheels.reset(); this.lifted.clear(); this.held = this.debts = null; this.last.clear(); this.kits.clear(); this.units.clear();
    for (const a of this.men) a.placed = false;
  }

  events(evs: readonly SimEvent[]): void {
    for (const e of evs) {
      if (e.type !== "kit.delivered") continue;
      const loc = Number(e.location), s = this.kits.get(loc) ?? new Set<string>();
      s.add(String(e.component));
      this.kits.set(loc, s);
    }
  }

  setView(v: ViewState): void {
    this.view = v;
    this.workers.clear();
    for (const w of v.workers) {
      this.workers.set(w.id, w);
      if (!this.agents.has(w.id)) {
        const a = new Agent(w.id);
        this.agents.set(w.id, a);
        this.men.push(a);
      }
    }
    const F = v.floor!;
    this.gangs = new Map(F.gangs.map((g) => [g.id, g]));
    // units on their stands; one that is gone has been finished and is taken out of the hall
    const now = new Map<number, { unit: number; stage: string | null }>();
    for (const u of v.units) if (u.location) now.set(u.location.index, { unit: u.id, stage: u.stage ?? null });
    if (!this.jump) for (const [stand, u] of this.units) if (now.get(stand)?.unit !== u.unit) this.leave(stand, u.unit);
    if (!this.jump) for (const [stand, u] of this.units) { const q = now.get(stand); if (q?.unit === u.unit && q.stage !== u.stage) this.owe(stand, u, v.t); }
    for (const g of F.gangs) { const op = g.state === "working" && g.location !== null ? this.workers.get(g.men[0])?.op : null; if (op) this.last.set(g.id, { stand: g.location!, step: this.steps.indexOf(g.station), id: op.id, startT: op.startT }); }
    this.units = now;
    // kits: the events name the components; where a run was opened in the middle, the first of the list stand for the count
    for (const L of F.locations) {
      const s = this.kits.get(L.index) ?? new Set<string>();
      for (const k of L.kits) {
        const cs = this.comps.filter((c) => c.step === k.step);
        const have = cs.filter((c) => s.has(c.id));
        for (let i = have.length; i > k.delivered; i--) s.delete(have[i - 1].id);
        for (const c of cs) if (cs.filter((q) => s.has(q.id)).length < k.delivered) s.add(c.id);
      }
      this.kits.set(L.index, s);
    }
    this.syncIdle(F);
    this.callPushers(F);
  }

  // ------------------------------------------------------------------ waiting gangs

  private syncIdle(F: FloorView): void {
    const starved = new Set<string>();
    for (const g of F.gangs) if (g.state === "starved") starved.add(g.id);
    for (const [id, spots] of this.idle) if (!starved.has(id)) {
      for (const i of spots) this.spotTaken[i] = 0;
      this.idle.delete(id);
    }
    for (const g of F.gangs) if (starved.has(g.id) && !this.idle.has(g.id)) {
      const spots = this.findSpots(g);
      for (const i of spots) this.spotTaken[i] = 1;
      this.idle.set(g.id, spots);
    }
  }
  private findSpots(g: Gang): number[] {
    const z = wz(A.Y0) - g.atM, n = g.men.length;
    let best: number[] = [], cost = Infinity;
    for (let i = 0; i < WAIT_SPOTS.length; i++) {
      if (this.spotTaken[i]) continue;
      // the next free ones on the same line, close together
      const a = WAIT_SPOTS[i], l = [i];
      for (let k = i + 1; k < WAIT_SPOTS.length && l.length < n && WAIT_SPOTS[k].line === a.line && a.z - WAIT_SPOTS[k].z < n * 0.87 + 2; k++) if (!this.spotTaken[k]) l.push(k);
      if (l.length < n) continue;
      // small groups with breaks between them, not one queue
      const b = WAIT_SPOTS[l[n - 1]], c = Math.abs((a.z + b.z) / 2 - z) + (a.line === 0 ? 0 : (g.row === 0 ? 14 : 5) + (a.line === 2 ? 6 : 0)) + hash01(i, 5, 1) * 5 + (i > 0 && this.spotTaken[i - 1] ? 1.5 : 0) + (l[n - 1] - i - n + 1) * 2;
      if (c < cost) [best, cost] = [l, c];
    }
    return best;
  }
  private idleGoal(g: Gang, i: number): Goal {
    const spots = this.idle.get(g.id) ?? [];
    const k = spots[i];
    const id = g.men[i];
    if (k === undefined) {
      // no place left on the column lines: beside the last stand, at its aisle end
      const row = A.rows[g.row], z = wz(A.Y0) - g.atM + (i - 1.5) * 0.6;
      return { key: `idle:${g.id}`, x: wx(row.X) + row.dir * 2.2, z, heading: standHeading(g.row), action: "wait", reach: "waist", op: null, progress: -1, target: null, carrying: null };
    }
    const s = WAIT_SPOTS[k], mid = WAIT_SPOTS[spots[Math.floor(spots.length / 2)]];
    const h = num(id);
    // a gang without a stand waits; it rests only when the simulation says so (D253). Two of a group talk to each other, the others look at the work on one side or the other
    const heading = h < 0.4 && spots.length > 1 && mid !== s ? faceTo(s.x, s.z, mid.x + (h - 0.2) * 3, mid.z) : (h < 0.72) === (s.line === 0) ? EAST + (h - 0.5) * 1.1 : -EAST + (h - 0.5) * 1.1;
    const dx = (hash01(k, 3, 9) - 0.5) * 0.06;
    return { key: `idle:${g.id}:${k}`, x: s.x + dx, z: s.z, heading, action: "wait", reach: "waist", op: null, progress: -1, target: null, carrying: null };
  }

  // ------------------------------------------------------------------ gangs at a stand

  private gangGoal(g: Gang, i: number, t: number): Goal {
    if (g.state === "starved" || g.location === null) return this.idleGoal(g, i);
    const stand = g.location, s = standAt(stand), h = standHeading(s.row);
    const step = this.steps.indexOf(g.station) + 1;
    const w = this.workers.get(g.men[i]);
    const op = w?.op ?? null;
    const prog = op ? Math.max(0, Math.min(1, (t - op.startT) / Math.max(1, op.endT - op.startT))) : 0;
    const table = GANG_PLACES[step] ?? GANG_PLACES[4];
    if (g.state === "walking" || (!op && (g.state === "resting" || g.state === "waiting_part"))) {
      // straight to the heavy part that he will help to lift first; if there is a rest before the work he has it there
      const crew = this.crewOf(g), j = crew.indexOf(g.men[i]);
      const c = this.comps.filter((q) => this.steps.indexOf(q.step) + 1 === step && !!HAUL[q.id] && this.places(q.id, crew.length, stand).includes(j)).sort((q, r) => KIT_USED_AT[q.id] - KIT_USED_AT[r.id])[0];
      if (c && this.kits.get(stand)?.has(c.id)) {
        const spot = crewSpot(c.id as CrewPart, this.places(c.id, crew.length, stand).indexOf(j), { x: s.x, y: 0, z: s.z, heading: h }, 0);
        return { key: `lift:${stand}:${c.id}`, ...spot, action: g.state === "resting" ? "rest" : "wait", reach: "waist", op: null, progress: -1, target: null, carrying: null, by: g.endT ? g.endT : undefined, max: BRISK_WALK };
      }
    }
    if (step === WHEELS && i < 2) { // each has two wheels of the car
      const base = { key: `wheels:${stand}`, reach: "low" as const, op: op?.id ?? null, progress: op ? prog : -1, carrying: null };
      if (op && g.state === "working") { const q = this.wheels.goal(stand, this.units.get(stand)?.unit ?? -1, this.carAt(stand), i as 0 | 1, op, t); return { ...base, ...q, fixed: true, action: q.handling ? "work" : "wait", going: "walk", max: 1.6 }; }
      return { ...base, ...this.wheels.waits(this.carAt(stand), stand, i as 0 | 1), action: g.state === "resting" ? "rest" : "wait", target: null, max: BRISK_WALK, by: g.state === "walking" && g.endT ? g.endT : undefined };
    }
    if (g.state === "waiting_part" || (g.state === "resting" && !op)) {
      const [a, l] = WAIT_PLACES[i % WAIT_PLACES.length], [x, z] = besideColumn(s.x, s.z, h, a, l);
      const look = i % 2 === 1 ? h : faceTo(x, z, s.x, s.z);
      return { key: `wait:${stand}:${step}`, x, z, heading: look + (num(g.men[i]) - 0.5) * 0.7, action: g.state === "resting" ? "rest" : "wait", reach: "waist", op: null, progress: -1, target: null, carrying: null };
    }
    const n = table.length, row = g.state === "walking" ? 0 : Math.min(n - 1, Math.floor(prog * n)), ph = op && g.state === "working" && this.early(i, step, row, op, t) ? 2 : row;
    const p = PLACES[table[ph][i % table[ph].length]], place = `${GANG_PLACES[step] ? step : 4}.${ph}.${i % table[ph].length}`, own = PLACES_1913[place];
    let carrying: string | null = null;
    if (op && g.state === "working") {
      const goal = this.bring(g, i, t, stand, step, op, prog);
      if (goal) return goal;
    }
    if (step === 4 && g.state === "working" && ph > 0 && op && i === 0) {
      const into = t - (op.startT + (ph / n) * (op.endT - op.startT));
      const part = "small_parts";
      if (into < 6500) {
        const k = KIT_AT[part], [x, z] = local(s.x, s.z, h, k[0], k[1] - Math.sign(k[1]) * 0.5);
        const [kx, kz] = local(s.x, s.z, h, k[0], k[1]);
        return { key: `pick:${stand}:${ph}`, x, z, heading: faceTo(x, z, kx, kz), action: "work", reach: "floor", op: op.id, progress: prog, target: [kx, 0.2, kz], carrying: null };
      }
      if (into < 13000) carrying = "small_parts";
    }
    const [x, z] = local(s.x, s.z, h, own?.ahead ?? p.a, own?.out ?? p.l), [tx, tz] = local(s.x, s.z, h, own?.at?.[0] ?? p.at[0], own?.at?.[1] ?? p.at[1]);
    // the first axles are still on their way: there is nothing on the stand yet that he could work at (D253, F45)
    // and in step 2 none before the frame lies on them
    const bare = this.bare(g, stand, step, t);
    return {
      key: `stand:${stand}:${step}:${ph}`, x, z, heading: faceTo(x, z, tx, tz),
      action: g.state === "resting" ? "rest" : g.state === "working" && !bare ? "work" : "wait", reach: p.reach, op: op?.id ?? null, progress: op ? prog : -1,
      target: bare ? null : [tx, p.at[2], tz], posture: bare ? undefined : own?.posture, place, carrying, by: g.state === "walking" && g.endT ? g.endT : undefined,
    };
  }

  /** The men of a gang who are not away with a finished car. While the goals of one step are drawn up nobody comes or goes: every man asks for it several times. */
  private crewOf(g: Gang): string[] { let l = this.crews?.get(g.id); if (!l) { l = g.men.filter((m) => !this.pushers.has(m)); this.crews?.set(g.id, l); } return l; }
  private crews: Map<string, string[]> | null = null;
  private bare(g: Gang, stand: number, step: number, t: number): boolean {
    const run = step <= 2 && g.state === "working" ? this.running(stand, t) : null; if (!run) return false;
    const on = this.fitted(stand, run, t); return step === 1 ? !on.length : !on.includes("frame");
  }
  /** When the parts of a step go on (ms before that: CARRY); short operations leave less time to fetch them. */
  private timing(id: string, op: { startT: number; endT: number }): { on: number; k: number } {
    const lead = (KIT_USED_AT[id] ?? 0.1) * (op.endT - op.startT);
    return { on: op.startT + lead, k: Math.min(1, (lead * 0.95) / CARRY.go) };
  }
  /** Who takes a radiator or a tank alone, and when he came to it (ms). */
  private readonly came = new Map<string, { key: string; t: number }>();
  /** How far he is with it (heft.ts, u): as the plan says; who comes late goes down first all the same, a little faster, and lifts then: it rose without his hands (F187). */
  private takes(id: string, key: string, due: number, t: number): number {
    const m = this.agents.get(id)!; let q = this.came.get(id); if (q && (q.key !== key || q.t > t)) { this.came.delete(id); q = undefined; }
    if (!q) { if (m.goal?.key !== key || m.moving || m.left > 0.1) return Math.min(due, (-DOWN * 1000 - 1) / CARRY.up); this.came.set(id, (q = { key, t })); }
    return Math.min(due, (-DOWN * 1000 + LATE_LIFT * (t - q.t)) / CARRY.up);
  }
  /** A man of the crew that brings a part: to the kit, back with it in his hands, and on the car. */
  private bring(g: Gang, i: number, t: number, stand: number, step: number, op: { id: string; startT: number; endT: number }, prog: number): Goal | null {
    for (const c of this.comps) {
      const crew = CREW[c.id];
      if (!crew || this.steps.indexOf(c.step) + 1 !== step) continue;
      if (this.byGroup(c.id, g.men.length)) { const q = this.haul(c.id, g, i, t, stand, op, prog); if (q) return q; continue; }
      const men = bringers(c.id, g.men.length), j = men.indexOf(i);
      if (j < 0) continue;
      const { on, k } = this.timing(c.id, op);
      if (t < on - CARRY.go * k || t > on + (inOne(c.id) ? Math.max(CARRY.hold, KIT_STEPS.release * 1000 * k + 900) : CARRY.hold)) continue;
      const s = standAt(stand), h = standHeading(s.row), kit = KIT_AT[c.id], end = crew.at[j];
      if (inOne(c.id)) return this.alone1(c.id, stand, op, prog, t, on, k);
      const alone = isHefted(c.id) && men.length === 1, due = (t - (on - CARRY.lift * k - CARRY.up)) / CARRY.up, since = alone ? this.takes(g.men[i], `lift:${stand}:${c.id}`, due, t) : due;
      const lifting = t < on - CARRY.lift * k || (alone && since < 1 && t < on - CARRY.lift * k * 0.5 && this.agents.get(g.men[i])!.goal?.key === `lift:${stand}:${c.id}`), held = !lifting && t < on;
      const home: [number, number] = [crew.at.reduce((a, q) => a + q[0], 0) / crew.at.length, crew.at.reduce((a, q) => a + q[1], 0) / crew.at.length];
      if (lifting) {
        const up = Math.max(0, 1 - (on - CARRY.lift * k - t) / CARRY.up); // the part rises with the hands before the feet move
        // a pair takes the part at its ends, a single man steps up to it from the car's side
        const at: [number, number] = men.length > 1 ? [kit[0] + (end[0] - home[0]) * 0.8, kit[1] + (end[1] - home[1]) * 0.62] : [kit[0], kit[1] + Math.sign(kit[1]) * (c.id === "dash" ? 0.55 : c.id === "tank" ? -HEFT.tank.before : -0.5)]; // the dash lies beside the front wheel: from the car's side he stood in the wheel (13 cm), so he takes it from the outside
        if (c.id === "radiator") { at[0] = kit[0] + HEFT.radiator.before; at[1] = kit[1]; } // before its front, his hands at its two sides; from the car's side he stood at its end and it turned a quarter round by itself (F187)
        const [x, z] = local(s.x, s.z, h, at[0], at[1]), [kx, kz] = local(s.x, s.z, h, kit[0], kit[1]);
        // he stands before it until he takes it, and bends down once: from the stoop of other low work he straightened up between the two
        if (alone && since * CARRY.up < -1000 * DOWN) return { key: `lift:${stand}:${c.id}`, x, z, heading: faceTo(x, z, kx, kz), action: "wait", reach: "waist", op: op.id, progress: prog, target: null, carrying: null };
        return { key: `lift:${stand}:${c.id}`, x, z, heading: faceTo(x, z, kx, kz), action: "work", reach: "floor", op: op.id, progress: prog, target: [kx, (c.id === "muffler" ? 0.13 /* it lies flat on the floor */ : 0.3) + 0.55 * up, kz], carrying: since >= 0 ? c.id : null, heft: alone && isHefted(c.id) ? { part: c.id, u: since, phase: heftPhase(since) } : undefined };
      }
      const [x, z] = local(s.x, s.z, h, end[0], end[1]), on1 = held ? undefined : ON_CAR[c.id], [tx, tz] = local(s.x, s.z, h, on1?.[0] ?? end[0] * 0.82, on1?.[1] ?? end[1] * 0.35);
      return { key: `bring:${stand}:${c.id}`, x, z, heading: faceTo(x, z, tx, tz), action: "work", going: held ? "carry" : "walk", reach: "waist", op: op.id, progress: prog, target: [tx, on1?.[2] ?? 0.8, tz], carrying: held ? c.id : null, by: on - 600, ...(on1 && c.id === "muffler" ? { posture: PLACES_1913["4.2.2"].posture, place: "4.2.2" } : {}) };
    }
    return null;
  }

  /** The dash and the muffler, phase by phase in both his hands (kit.ts, muffle.ts): set down exactly when the operation has it on, held until it stands. */
  private alone1(id: "dash" | "muffler", stand: number, op: { id: string }, prog: number, t: number, on: number, k: number): Goal {
    const car = this.carAt(stand), dash = id === "dash", S = dash ? KIT_STEPS : MUFFLER_STEPS, ms = (q: number): number => q * 1000 * k, start = on - ms(S.reach + S.grip + S.lift + S.move + S.seat), base = { op: op.id, progress: prog, carrying: null, reach: "waist" as const };
    const [tx, tz] = local(car.x, car.z, car.heading, dash ? 0.55 : -0.56, dash ? -0.35 : -0.2), at = dash ? atKit(car, TAKES) : atStand(car, MUFFLER_TAKES, true), to = dash ? atKit(car, PUTS) : atStand(car, MUFFLER_PUTS);
    if (t < start) return { ...base, key: `lift:${stand}:${id}`, ...at, action: "wait", target: null, by: start - 400 };
    let e = t - start, phase: HandlingPhase | null = null; for (const p of ["reach", "grip", "lift", "move", "seat", "release"] as const) { if (e < ms(S[p])) { phase = p; break; } e -= ms(S[p]); }
    // he turns on the spot before he goes: walking off while he still turned, his body was 35 degrees ahead of his feet. Estimate
    if (!phase) return { ...base, key: `off:${stand}:${id}`, ...to, heading: wrap(to.heading - 2.4), action: "wait", target: null };
    const taking = phase === "reach" || phase === "grip" || phase === "lift", handling: Handling = { part: id, at: "kit", slot: 0, crew: 1, phase, u: e / ms(S[phase]), ms: ms(S[phase]), carId: this.units.get(stand)?.unit ?? null };
    return { ...base, key: `${taking ? "lift" : "bring"}:${stand}:${id}`, ...(taking ? at : to), action: "work", going: "carry", via: [] /* one step on, beside the frame; round about he came too late and slid */, target: [tx, dash ? 0.9 : 0.55, tz], handling, fixed: phase !== "move", by: phase === "move" ? on - ms(S.seat) - 700 * k : undefined };
  }
  /** Who stands on the way of the dash goes on to his next place before it comes (F88: the steering wheel went through the hat of the man at the frame, and his next work there would be with his head in the dash): the man at the
   *  left of the frame when it is lifted, a fifth man at the front wheel where the kit lies before the carrier gets there. Until 26 December they stayed until the end of their stretch. Estimate. */
  private early(i: number, step: number, ph: number, op: { startT: number; endT: number }, t: number): boolean {
    if (step !== 4 || ph > 1 || (i !== 1 && i !== 4)) return false;
    const { on, k } = this.timing("dash", op), S = KIT_STEPS, lift = on - 1000 * k * (S.seat + S.move + S.lift); return t > (i === 4 ? lift - 4000 : lift);
  }

  /** When a group takes hold of a heavy part so that it is on the car in good time (simulated ms; crew.ts has the seconds of the phases). `least`: shortest it can be done. */
  private crewPlan(id: CrewPart, op: { startT: number; endT: number }): { on: number; k: number; way: number; start: number; need: number; least: number } {
    const { on, k: K } = this.timing(id, op), at = CREWED[id].kit, S = CREW_STEPS, way = hyp(at[0], at[2]), k = K, sum = (q: number) => HANDS.reduce((a, p) => a + S[p] * Math.max(BRISK[p], q), 0) * 1000;
    const need = sum(k) + Math.max((k * way) / HAUL_PACE, way / HAUL_TOP) * 1000;
    return { on, k, way, need, start: on - need, least: sum(0) + (way / (id === "front_axle" ? AXLE_BRISK : HAUL_BRISK)) * 1000 };
  }
  /** Who has left his work for a heavy part, and for which. */
  private readonly off = new Map<string, string>();
  /** Heavy parts in the hands of a group, by stand and part, from the moment when all were at their places and took hold. */
  private readonly lifted = new Map<string, Lifted>();
  /** Of these, what is in somebody's hands and what is still owed, in the same order: every man of every gang asks for it in every step. Made anew in each step, and whenever one is added. */
  private held: [string, Lifted][] | null = null; private debts: Lifted[] | null = null;
  private lift(key: string, q: Lifted): void { this.lifted.set(key, q); this.held = this.debts = null; }
  /** Heavy parts that went on without a crew, and how long after the end of the operation the others were on (s): for the test. */
  readonly alone: string[] = []; readonly over: number[] = [];
  /** Is it in the hands of a group (then until when), and has it left the floor? */
  private inHands(stand: number, id: string, t: number): Lifted | null { const q = this.lifted.get(`${stand}:${id}`); return q && t < q.on ? q : null; }
  private offFloor(q: Lifted, t: number): boolean { return t >= q.t + q.ms.reach + q.ms.grip; }
  /** Several men with one heavy part (crew.ts): each keeps his place at it, from the kit, over the car, and down. All have the same phase in the same picture. */
  private haul(id: CrewPart, g: Gang, i: number, t: number, stand: number, op: { id: string; startT: number; endT: number }, prog: number): Goal | null {
    // the men who are here take the places in order; two may be away with a finished car
    const crew = this.crewOf(g), j = crew.indexOf(g.men[i]), H = HAUL[id], key = `${stand}:${id}`, unit = this.units.get(stand)?.unit ?? -1, who = this.places(id, crew.length, stand), n = who.indexOf(j), ready = n < 0 && H.ready?.i === j;
    if (n < 0 && !ready) return null;
    const { on, k, start, need, least } = this.crewPlan(id, op), S = CREW_STEPS, slot = ready ? H.men.length : n, car = this.carAt(stand), was = this.lifted.get(key);
    if (was?.unit === unit && was.t < Infinity) return null;
    // each goes when his own way asks for it, not all at once: the nearest stood idle at the motor for up to 10 s. Once he has gone he stays with it
    const m = g.men[i], trip = `${key}:${unit}`;
    if (this.off.get(m) !== trip) {
      const idle = this.bare(g, stand, this.steps.indexOf(g.station) + 1, t); // nothing on the stand to work at: he goes for the part at once
      if (!idle && t < Math.min(on - CARRY.go * k, start - 6000 * k)) return null;
      const a = this.agents.get(m), p = crewSpot(id, slot, car, 0); if (!idle && !this.jump && a && t < start - 1000 * (LEAVE.spare + (hyp(a.x - p.x, a.z - p.z) * LEAVE.round) / LEAVE.pace)) return null;
      this.off.set(m, trip);
    }
    if (t >= start || !this.jump) {
      // as soon as all are at their places they lift it: nobody stands with empty hands beside the part until its planned moment
      const there = (m: number, q: number): boolean => { const w = this.agents.get(crew[m]); if (!w) return true; const p = crewSpot(id, q, car, 0); return hyp(w.x - p.x, w.z - p.z) < 0.05 && !w.moving && Math.abs(wrap(w.heading - p.heading)) < 0.2; };
      // set up anew when it is already on by the plan: it is on. Until 27 December its men took it up again there, and one of them, still at the motor when he should have had the muffler, leapt 2 m to it (choreo.test.ts)
      if (this.jump || who.every(there)) {
        // later than planned he does it faster, but no faster than a man can; then it is on a little after its time
        const at = this.jump ? start : t, T = Math.max(least, Math.min(need, on - at)), f = need > least ? (T - least) / (need - least) : 1, q = (p: keyof typeof BRISK) => S[p] * (BRISK[p] + (Math.max(BRISK[p], k) - BRISK[p]) * f) * 1000, ms = { reach: q("reach"), grip: q("grip"), lift: q("lift"), seat: q("seat"), release: q("release") };
        const move = T - ms.reach - ms.grip - ms.lift - ms.seat, men = [...who, ...(H.ready ? [H.ready.i] : [])].map((m) => crew[m] ?? "");
        this.lift(key, { t: at, on: at + T, ms: { ...ms, move }, id, stand, unit, men, op: op.id, stage: was ? was.stage : this.units.get(stand)?.stage ?? null, gang: g.id, startT: op.startT, endT: op.endT });
        if (at + T > op.endT) this.over.push((at + T - op.endT) / 1000);
        return this.carry(g.men[i], t);
      }
    }
    const [tx, tz] = local(car.x, car.z, car.heading, CREWED[id].mid[2] + CREWED[id].kit[2], CREWED[id].mid[0] + CREWED[id].kit[0]);
    return { key: `lift:${key}`, ...crewSpot(id, slot, car, 0), action: "wait", reach: "floor", op: op.id, progress: prog, target: [tx, 0.35, tz], carrying: null, max: 2.6, by: start - 300 };
  }
  /** An operation is over before its group had the part in hand: they do that first. */
  private owe(stand: number, was: { unit: number; stage: string | null }, t: number): void {
    // several gangs were last at this stand, one after the other: the one whose operation ends now is the latest of them
    const g = [...this.gangs.values()].filter((q) => this.last.get(q.id)?.stand === stand).sort((p, q) => this.last.get(q.id)!.startT - this.last.get(p.id)!.startT)[0], op = g && this.last.get(g.id)!; if (!op) return;
    for (const c of this.comps) if (this.steps.indexOf(c.step) === op.step && this.byGroup(c.id, g.men.length) && this.lifted.get(`${stand}:${c.id}`)?.unit !== was.unit)
      this.lift(`${stand}:${c.id}`, { t: Infinity, on: Infinity, ms: { reach: 0, grip: 0, lift: 0, move: 0, seat: 0, release: 0 }, id: c.id, stand, unit: was.unit, men: [], op: op.id, stage: was.stage, gang: g.id, startT: op.startT, endT: t });
  }
  private owed(g: Gang, i: number, t: number): Goal | null {
    for (const q of (this.debts ??= [...this.lifted.values()].filter((e) => e.t === Infinity))) if (q.t === Infinity && q.gang === g.id) { const goal = this.haul(q.id, g, i, t, q.stand, { id: q.op, startT: q.startT, endT: q.endT }, 1); if (goal) return goal; }
    return null;
  }
  /** The operation each gang is at, or was at last. */
  private readonly last = new Map<string, { stand: number; step: number; id: string; startT: number }>();
  /** Which men of a gang take the places at a part. A gang of five has two pairs for the rear axle; they take turns from car to car (estimate). */
  private places(id: string, men: number, stand: number): number[] {
    const l = HAUL[id].men.map((m) => m.i); if (id !== "rear_axle" || men < 5) return l;
    const unit = this.units.get(stand)?.unit ?? Math.max(0, ...[...this.units.values()].map((u) => u.unit)) + 1; return unit % 2 ? l.map((i) => i + 2) : l;
  }
  private carAt(stand: number): { x: number; y: number; z: number; heading: number } { const s = standAt(stand); return { x: s.x, y: 0, z: s.z, heading: standHeading(s.row) }; }
  /** What a man of a group does while the part is in their hands; he lets go before he turns to anything else. */
  private carry(m: string, t: number): Goal | null {
    for (const [key, q] of (this.held ??= [...this.lifted].filter(([, e]) => e.t !== Infinity && t <= e.on + e.ms.release))) {
      const slot = q.men.indexOf(m), H = HAUL[q.id];
      if (slot < 0 || q.t === Infinity || t > q.on + q.ms.release) continue;
      const car = this.carAt(q.stand), C = CREWED[q.id]; let phase: HandlingPhase = "reach", u = 0, a = q.t;
      if (t >= q.on) { phase = "release"; u = Math.min(1, (t - q.on) / q.ms.release); }
      else for (const p of ["reach", "grip", "lift", "move", "seat"] as const) { phase = p; u = Math.max(0, Math.min(1, (t - a) / q.ms[p])); if (t < a + q.ms[p]) break; a += q.ms[p]; }
      // the man who helps to set it down only takes his exact place in the last moments of the way (he waits a little beside it, as men do), his hands still down
      if (phase === "move" && slot >= H.men.length && (1 - u) * q.ms.move < SET) {
        const a = this.agents.get(m), p = crewSpot(q.id, slot, car, 1); // one who is still on his way walks on, he is not pulled there
        if (a && !a.moving && hyp(a.x - p.x, a.z - p.z) < 0.05) { phase = "seat"; u = (-(1 - u) * q.ms.move) / q.ms.seat; } // before nought: so long until it goes down
      }
      if (phase === "move") u = u < 0.15 ? (u * u) / 0.255 : u > 0.85 ? 1 - ((1 - u) * (1 - u)) / 0.255 : (u - 0.075) / 0.85; // off at once and to a stand at the end, an even pace between
      const share = phase === "move" ? u : phase === "seat" || phase === "release" ? 1 : 0, mine = slot < H.men.length || share === 1 && phase !== "move", [tx, tz] = local(car.x, car.z, car.heading, C.mid[2] + C.kit[2] * (1 - share), C.mid[0] + C.kit[0] * (1 - share));
      return {
        key: `haul:${key}`, ...crewSpot(q.id, slot, car, share), handling: mine ? { part: q.id, at: "", slot, crew: q.men.length, phase, u, ms: q.ms[phase as keyof Lifted["ms"]], carId: q.unit } : null, fixed: mine, action: mine ? "work" : "wait", going: phase === "move" ? "carry" : "walk", goes: mine && phase === "move" ? [0.2, 0.4, 0.6, 0.8, 1].map((e): P2 => { const p = crewSpot(q.id, slot, car, share + (1 - share) * e); return [p.x, p.z]; }) : undefined,
        reach: share || phase === "move" ? "waist" : "floor", op: q.op, progress: -1, target: [tx, share ? 0.8 : 0.35, tz], carrying: null, max: 2.6,
      };
    }
    return null;
  }

  // ------------------------------------------------------------------ trucks

  /** After a jump of the clock: nothing is left half looked for. */
  settle(): void { finish(this.fleet, this.now); }

  /** Where every truck is now. */
  /** Only the cars and their work are asked for: no truck is planned (away.ts, find). */
  scout = false;
  /** Moment of the last piece of planning, in units of PLAN. */
  private planned = 0;
  private moveTrucks(t: number, plans: number): void {
    if (this.scout) { this.rolling = []; return; }
    // the rounds are planned at fixed moments of the plant, one piece at each. Planned once in a picture they went other ways at another picture rate, and on the beats of the story too (D386)
    const k = Math.floor(t / PLAN), due = this.jump ? [] : Array.from({ length: Math.max(0, Math.min(plans, k - this.planned)) }, (_, i, l = Math.min(plans, k - this.planned)) => (k - l + 1 + i) * PLAN);
    if (this.jump) advance(this.fleet, this.view!.floor!.rounds, this.comps, t, true); else for (const q of due) advance(this.fleet, this.view!.floor!.rounds, this.comps, q, false);
    if (this.jump || plans) this.planned = k; this.waits(t); if (!this.jump) { visitor(this.fleet, this.guest, t); this.rolls(t); for (const q of due) traffic(this.fleet, q); } const now = new Map<string, Plan>();
    for (const p of this.fleet.plans) if (p.from <= t || p.legs[0].t0 <= t) { const o = now.get(p.truck); if (!o || o.from <= p.from) now.set(p.truck, p); }
    this.rolling = this.fleet.trucks.map((q) => {
      const p = now.get(q.id) ?? null; if (p && t < p.end) return { p, id: q.id, ...truckAt(p, t) };
      const [x, z] = dockAt(p ? p.to : q.dock); return { p: null, id: q.id, x, z, heading: NORTH, v: 0, s: 0, leg: -1 };
    });
    this.pullOver(t);
  }
  /** How far each truck on its way has pulled over (m, to the row), and the moment it was last seen to. */
  private readonly pulled = new Map<string, number>(); private pulledAt = 0;
  /** A finished car that is pushed out through the window aisle needs the whole of it but the lane in which trucks stop: whoever is under way pulls over into that lane until it is past, by steering, never sideways on the spot (F149). */
  private pullOver(t: number): void {
    const dt = t - this.pulledAt; this.pulledAt = t; if (dt < 0 || dt > 2000) this.pulled.clear(); const row = A.rows[0], lane = wx(row.pocket);
    for (const q of this.rolling) {
      const was = this.pulled.get(q.id) ?? 0, room = q.x - lane; if (!q.p || this.guest?.guided || q.z > DOCKED - 4 || room < -0.4 || room > 2.2 || this.jump) { if (was) this.pulled.delete(q.id); continue; }
      const s = Math.cos(q.heading), comes = this.leaving.some((c) => { if (c.outside || c.s <= 0.02 || c.x < WEST) return false; const dz = c.z - q.z; return Math.abs(dz) < 3.4 || (dz * s > 0 && Math.abs(dz) < SIGHT); });
      const full = Math.max(0, room), want = comes ? full : 0, by = Math.min(Math.abs(want - was), (Math.min(STEER, 0.03 + was / 0.95 /* half its length: so near the wall it turns no more than its corner has room */) * Math.abs(q.v) * Math.min(dt, 500)) / 1000), now = Math.min(full, was + Math.sign(want - was) * by);
      if (now > 1e-4) this.pulled.set(q.id, now); else this.pulled.delete(q.id); if (now <= 1e-4) continue;
      q.x -= now; if (dt > 0 && Math.abs(q.v) > 0.1) q.heading += Math.sign(was - now) * s * Math.atan(Math.min(STEER, (Math.abs(now - was) * 1000) / dt / Math.abs(q.v)));
    }
  }
  /** The timetable waits for its men: no part leaves its place and no truck its stop before they are there (rounds.ts, wait). */
  private waits(t: number): void {
    const F = this.fleet;
    for (const p of F.plans) {
      if (this.jump) { p.seen = t; continue; }
      const busy = F.plans.some((o) => o !== p && o.truck === p.truck && o.from < p.from && o.end > t);
      const there = (j: Job): boolean => !(busy && j.stop < 0) && j.men.every((m, slot) => { const a = this.agents.get(m), q = spot({ load: j.carried, phase: "reach", u: 0, slot }); return !a || hyp(a.x - q.x, a.z - q.z) < 0.08; });
      const bar = (leg: number): boolean => { if (busy) return false; const q = truckAt(p, p.seen), [x, z] = local(q.x, q.z, q.heading, -(TRUCK.half + 0.7), 0), a = this.agents.get(p.round.men[barman(p, leg)]); return !a || hyp(a.x - x, a.z - z) < 0.3; };
      if (wait(p, t, there, bar)) for (const o of F.plans) if (o !== p && o.from > p.from && o.from < p.end && o.round.men.some((m) => p.round.men.includes(m))) o.from = p.end;
      if (p.end < Infinity) for (const m of p.round.men) F.men.set(m, Math.max(F.men.get(m) ?? 0, p.end));
    }
  }
  /** The round a man is at: his last one that has begun, or the one he goes to. */
  private planOf(t: number): Map<string, { p: Plan; i: number }> {
    const out = new Map<string, { p: Plan; i: number }>(); for (const p of this.fleet.plans) if (p.from <= t) p.round.men.forEach((m, i) => { const o = out.get(m); if (!o) { out.set(m, { p, i }); return; } const [old, q] = o.p.from <= p.from ? [o, { p, i }] : [{ p, i }, o]; /* he brings his truck home first, if there is time before the next is loaded: it rolled on by itself */ out.set(m, t < old.p.end && t < Math.min(...q.p.jobs.filter((j) => j.men.includes(m)).map((j) => j.t)) - TURNS ? old : q); }); return out;
  }
  /** The trucks as things in the way of everybody who does not follow one: deck and bar, turned as they are. Not at the docks: there they stand 0.71 m from middle to middle, and nobody could reach a bar. */
  private carts(): Box[] { return this.rolling.filter((q) => q.z < DOCKED).map((q) => cart(q.x, q.z, q.heading)); }
  private stood: { id: string; b: Box }[] = []; private stoodOf: unknown = null;
  /** Does the straight way go through the ground of another gang, or through a truck that stands? */
  private crossed(p: Plan, a: { x: number; z: number }, b: { x: number; z: number }): boolean {
    const L = hyp(b.x - a.x, b.z - a.z); if (L < 1e-6) return false; const k = Math.min(1, 0.3 / L), x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k, dx = b.x - x, dz = b.z - z, l2 = dx * dx + dz * dz; // from a stride on: he may stand in it now
    for (const q of this.taken) { if (q.of === p) continue; const u = l2 > 0 ? Math.max(0, Math.min(1, ((q.x - x) * dx + (q.z - z) * dz) / l2)) : 0, X = q.x - x - u * dx, Z = q.z - z - u * dz; if (X * X + Z * Z < q.r * q.r) return true; }
    if (this.stoodOf !== this.rolling) { this.stoodOf = this.rolling; this.stood = this.rolling.filter((q) => q.v < 0.05).map((q) => ({ id: q.id, b: cart(q.x, q.z, q.heading) })); }
    for (const q of this.stood) if (q.id !== p.truck && meets(q.b, x, z, dx, dz)) return true;
    return false;
  }
  /** The ground of all parts that are on their way or soon will be, in this picture. */
  private taken: (Keep & { of: Plan })[] = [];
  /** Parts in the hands of truck men, with those who carry them: nobody walks into them (F140, F142). */
  private loads(goals: Map<string, Goal>): Box[] {
    const by = new Map<string, Goal[]>(); for (const g of goals.values()) { const h = g.handling; if (!h?.load || !g.key.startsWith("load:") || h.phase === "reach" || h.phase === "grip") continue; const L = LOADS[h.load.comp], k = `${g.key}/${holds(L)[h.slot ?? 0].piece}`; (by.get(k) ?? by.set(k, []).get(k)!).push(g); }
    return [...by.values()].map((l) => { const one = l.length === 1, xs = l.map((g) => g.x + (one ? 0.35 * Math.sin(g.heading) : 0)), zs = l.map((g) => g.z + (one ? 0.35 * Math.cos(g.heading) : 0)), r = one ? 0.15 : 0.05; return { x0: Math.min(...xs) - r, x1: Math.max(...xs) + r, z0: Math.min(...zs) - r, z1: Math.max(...zs) + r }; });
  }
  /** Where a part and those who carry it will be from now until it is down: whoever waits there steps aside in time (F140). */
  private ground(t: number): (Keep & { of: Plan })[] {
    const out: (Keep & { of: Plan })[] = []; for (const p of this.fleet.plans) for (const j of p.jobs) {
      if (t < j.t - CLEAR || t > j.down) continue; const c = course(j.carried), L = c.load, gone = Math.max(0, Math.min(1, ((t - j.t) / j.f - c.ms.reach - c.ms.grip - c.ms.lift) / c.ms.move));
      holds(L).forEach((_, slot) => { for (let k = 0; k <= 8; k++) { const u = k / 8; if (u < gone - 0.15) continue; const s = spot({ load: u === 1 ? asDown(j.carried) : j.carried, phase: u === 0 ? "reach" : u === 1 ? "reach" : "move", u: u === 1 ? 0 : u, slot }); out.push({ x: s.x, z: s.z, r: ROOMY, of: p }); } });
      for (const w of c.ways) for (let k = 0; k < w.p.length; k += Math.max(1, Math.floor(w.p.length / 8))) out.push({ x: w.p[k][0], z: w.p[k][1], r: ROOMY + 0.1, of: p });
    } return out;
  }
  /** What lies on the floor at the stand where the round has just set down its part. */
  private laid(p: Plan, t: number): Box[] {
    const j = p.jobs.filter((q) => q.stop >= 0 && q.down <= t).pop(); if (!j) return []; const k = j.carried.to as number, s = standAt(k), h = standHeading(s.row);
    return [...new Set([...(this.kits.get(k) ?? []), p.round.component])].filter((id) => KIT_BOX[id]).map((id) => { const [a, l] = KIT_AT[id], [a0, a1, l0, l1] = KIT_BOX[id], [xa, za] = local(s.x, s.z, h, a + a0, l + l0), [xb, zb] = local(s.x, s.z, h, a + a1, l + l1); return { x0: Math.min(xa, xb), x1: Math.max(xa, xb), z0: Math.min(za, zb), z1: Math.max(za, zb) }; });
  }
  /** He waits at the car for a part that its truck men have not set down yet. */
  private awaits(g: Goal): boolean { const m = /^lift:(\d+):(\w+)/.exec(g.key); if (!m || g.action !== "wait") return false; if (this.rolling.some((q) => Math.abs(q.z - g.z) < 1.5 && holds_(cart(q.x, q.z, q.heading), g.x, g.z))) return true; /* a truck stands where he would */ return this.fleet.plans.some((p) => p.round.component === m[2] && p.jobs.some((j) => j.carried.to === Number(m[1]) && this.now < j.down)); }
  /** A way of some steps round trucks, cars and men: worked out once, when he sets out. */
  private around(a: Agent | undefined, key: string, x: number, z: number, own: Box[]): P2[] {
    if (!a || a.goal?.key === key) return a?.goal?.via ?? []; const near = (q: { x: number; z: number }): boolean => Math.abs(q.x - a.x) < 4 && Math.abs(q.z - a.z) < 4;
    return freeWay([a.x, a.z], [x, z], [...this.boxes, ...this.carts(), ...own].filter((b) => b.x1 > a.x - 4 && b.x0 < a.x + 4 && b.z1 > a.z - 4 && b.z0 < a.z + 4), this.men.filter((o) => o !== a && near(o)))?.slice(0, -1) ?? [];
  }
  /** Truck men: each piece in their hands by the timetable (rounds.ts, deliver.ts), between two pieces on their way to the next one, else at the bar or behind the truck. */
  private carrierGoal(p: Plan, i: number, t: number): Goal {
    const m = p.round.men[i], L = LOADS[p.round.component], base = { op: "chassis.A.carriers", progress: -1, reach: "waist" as const }, name = p.round.component === "small_parts" ? "muffler" : p.round.component;
    let next: Job | null = null;
    for (const j of p.jobs) {
      const slot = j.men.indexOf(m); if (slot < 0) continue; const c = course(j.carried); if (t < j.t) { next = j; break; } const early = ahead(L, slot); if (t > j.down + (c.ms.release - early) * j.f) continue;
      let e = Math.max(0, (t - j.t) / j.f - lagOf(L, slot)), phase: HandlingPhase = "reach", u = 0, down = false, ms = c.ms.reach;
      for (const k of ["reach", "grip", "lift", "move", "lower", "release"] as const) { ms = c.ms[k]; u = Math.min(1, Math.max(0, e / ms)); if (e < ms || k === "release") { down = k === "lower" || k === "release"; phase = k === "lower" ? "lift" : k === "release" ? "reach" : k; if (down) u = 1 - u; break; } e -= ms; }
      const floor = down && typeof j.carried.to === "number", load = down ? asDown(j.carried) : j.carried, q = { load, phase, u, slot }, at = spot(q), held = phase === "lift" || phase === "move", key = `load:${p.key}:${p.jobs.indexOf(j)}`;
      const handling: Handling = { ...clipFor(L, q, at, floor), slot, crew: holds(L).filter((o) => o.piece === holds(L)[slot].piece).length, phase, u, ms: ms * j.f, carId: null, load, ...(L.both && phase === "move" ? { both: true as const } : {}) };
      return { ...base, key, ...at, fixed: true, action: "work", going: phase === "move" ? "carry" : "walk", reach: floor ? "floor" : "waist", target: [at.x + Math.sin(at.heading) * 0.5, floor ? 0.3 : 0.8, at.z + Math.cos(at.heading) * 0.5], carrying: L.arms && held ? name : null, handling };
    }
    const r0 = this.rolling.find((r) => r.id === p.truck)!, q = r0.p && r0.p !== p ? { ...r0, ...truckAt(p, t) } : r0 /* the truck may be on its next round, with other men: these stay with the round that was theirs */, coming = p.legs.find((l) => l.t1 > t), leg = Math.max(0, q.leg + (q.leg >= 0 && t > p.legs[q.leg].t1 + 500 ? 1 : 0)), turns = holds(L).length === 1, rank = turns ? (i === barman(p, leg) ? 0 : 1) : i, pushes = turns || i === 0;
    if (next) {
      const slot = next.men.indexOf(m), at = spot({ load: next.carried, phase: "reach", u: 0, slot }), a = this.agents.get(m), far = a ? hyp(a.x - at.x, a.z - at.z) : 0, by = next.t - 150, key = `next:${p.key}:${p.jobs.indexOf(next)}${(next.late ?? 0) > 3000 && far < 4 ? "!" : ""}`, stands = next.stop >= 0 ? [cart(wx(A.rows[p.round.row].pocket), p.stops[next.stop], NORTH)] : [];
      // from the floor straight on to where the truck will stand next; with a long way before them they go with it. Who pushes stays at the bar until it stands
      const walk = wx(A.rows[p.round.row].walk); // a long way ahead he goes down the free strip of the aisle, not where the trucks stand
      const free = !pushes || !coming || coming.t0 > next.t || t > coming.t1 - 50 || next.stop < 0;
      const early = !!coming && coming === p.legs[next.stop] && t < coming.t1 - 50 && a?.goal?.key !== key; // he goes ahead of his truck only over free ground, else he comes behind it in the file (F142)
      if (free && !(early && this.crossed(p, a!, at)) && (next.stop < 0 || (next.stop === 0 ? t > p.legs[0].t1 - 3500 : (next.t - t) / 1000 < 4 + far / 1.2 || far < 5))) return { ...base, key, ...at, /* kept from it by a kit that was laid in his way: he steps over the corner of it */ fixed: (next.late ?? 0) > 3000 && far < 4, action: "wait", target: null, carrying: null, by: t < by - 900 ? by - 600 : t, max: 2.1, ...(far < 4.5 ? { via: this.around(a, key, at.x, at.z, stands) } : a && Math.abs(a.x - at.x) < 6 ? { via: [[walk, a.z + Math.sign(at.z - a.z) * 0.6], [walk, at.z - Math.sign(at.z - a.z) * 1.2]] as [number, number][] } : {}) };
    }
    // from the stand he goes out as he came in, by the gap his part was carried through; slantwise after the truck he would walk into the next car
    const me = this.agents.get(m), P = wx(A.rows[p.round.row].pocket), in_ = me ? (me.x - P) * Math.sign(standAt(p.round.locations[0]).x - P) : 0; /* on the side of the cars only: on the way home the lane lies as far on the other side */ if (me && turns && in_ > 1 && in_ < 4 && me.goal?.key !== `push:${p.key}` /* once at the bar he stays at it: where it swings out in a turn he let go and took hold in turns, picture by picture */ && p.jobs.some((j) => j.stop >= 0 && j.t < t && j.men.includes(m))) return { ...base, key: `out:${p.key}`, x: P + Math.sign(me.x - P) * 0.95, z: me.z, heading: Math.sign(P - me.x) * Math.PI / 2, action: "walk", going: "walk", target: null, carrying: null, track: true, max: 2.1, pace: 1.35 };
    // one man at the bar behind the truck, which is 0.58 m wide (cars, plant.py): two do not fit side by side. The others come after him in single file: beside
    // the truck they would walk through piers, shafts and the men who wait along the columns. They go where the truck has gone, not where its tail swings
    const back = TRUCK.half + 0.7 + (FILE0 + (FILE - FILE0) * Math.min(1, q.s / 4)) * rank, trail = q.leg >= 0 && (q.v > 0.02 || rank > 0) ? trailAt(p, q, back) : null, [bx, bz] = local(q.x, q.z, q.heading, -back, 0), off = trail && rank === 0 ? hyp(trail[0] - bx, trail[1] - bz) : 0, k = off > ARM ? ARM / off : 1, /* in a tight turn the bar swings out: he goes with it as far as his arms need */ [x, z] = trail && !(q.v <= 0.02 && rank > 0 && this.besides(p, t, trail, [bx, bz], me)) ? [bx + (trail[0] - bx) * k, bz + (trail[1] - bz) * k] : [bx, bz], rolls = q.v > 0.02, takes = rank === 0 && !rolls && q.v < 0.02 && p.legs.some((l) => l.t0 > t && l.t0 - t < GRASP); /* he has his hands on the bar before it moves */
    // loaded, and its time has not come: in file behind it they stood across the only way by which the others come home (F142). They wait along the stock and step to the bar before it sets off; so do those whose round is over
    const over = t > p.end + 1500, dock = over ? dockAt(p.to) : [q.x, q.z]; if (over || q.leg < 0 && p.legs[0].t0 - t > STEPS_UP[Math.min(1, rank)] && !p.jobs.some((j) => j.stop < 0 && j.men.includes(m) && j.t > t)) return { ...base, key: `stay:${p.key}`, x: dock[0] + (i - (p.round.men.length - 1) / 2) * 0.62, z: AT_STOCK, heading: NORTH + (num(m) - 0.5) * 0.9, action: "wait", going: "walk", target: null, carrying: null, max: 1.6 };
    // still far from it he looks for a way through the hall, not straight through what stands there
    const off_ = me ? hyp(me.x - x, me.z - z) : 0, key = `come:${p.key}`; if (me && q.v < 0.02 && off_ > (me.goal?.key === key ? 0.25 : 0.7)) return { ...base, key, x, z, heading: q.heading, action: "walk", going: "walk", target: null, carrying: null, by: t, max: off_ > 4 ? 2.8 : WALK_MAX, ...(off_ < 4 || me.goal?.key === key ? { via: this.around(me, key, x, z, this.laid(p, t)) } : {}) };
    return { ...base, key: `push:${p.key}`, x, z, heading: trail && hyp(q.x - x, q.z - z) > 0.2 ? faceTo(x, z, q.x, q.z) : q.heading, action: takes ? "push_truck" : !rolls ? "wait" : rank === 0 ? "push_truck" : "walk", going: rank === 0 && rolls ? "push_truck" : "walk", target: null, carrying: null, track: true, /* like the men at a pushed car he goes with it: in a bend the man behind him overtook him, and stood in his way */ led: rank === 0 && rolls, max: 2.9, pace: rank === 0 && rolls ? Math.max(q.v, this.barPace(q, p, t, back)) : q.v };
  }
  /** F200: a truck stands drawn aside to be unloaded, and the second man waited where it had come from: in the lane, in which the next truck then rolled over him. If one is about to come by there he
   *  stands straight behind his own instead, and stays there until it sets off. LOOK s ahead, a deck and a man apart: estimates. */
  private besides(p: Plan, t: number, lane: readonly number[], own: readonly number[], me: { x: number; z: number } | undefined): boolean {
    if (hyp(lane[0] - own[0], lane[1] - own[1]) < 0.3) return false; if (me && hyp(me.x - own[0], me.z - own[1]) < 0.25) return true;
    const met = (at: readonly number[]): boolean => this.fleet.plans.some((o) => { if (o === p || !o.way.length) return false; for (let k = 0; k <= 16; k++) { const r = truckAt(o, t + k * 500); if (r.v < 0.02) continue; const dx = at[0] - r.x, dz = at[1] - r.z; if (Math.abs(dx) > 1.6 || Math.abs(dz) > 1.6) continue; const s = Math.sin(r.heading), c = Math.cos(r.heading); if (Math.abs(dx * s + dz * c) < 1.4 && Math.abs(dx * c - dz * s) < 0.55) return true; } return false; });
    return met(lane) && !met(own);
  }
  /** How fast the bar goes over the floor: in a bend faster than the truck (F172). */
  private barPace(q: { x: number; z: number; heading: number }, p: Plan, t: number, back: number): number { const o = truckAt(p, t - 50), [x, z] = local(q.x, q.z, q.heading, -back, 0), [u, w] = local(o.x, o.z, o.heading, -back, 0); return Math.min(2.9, hyp(x - u, z - w) / 0.05); }

  // ------------------------------------------------------------------ finished cars

  /** Two men of a gang that has nothing to do take a finished car out (S142 pp.761-762 names the truck under the wheels, not the men: estimate). */
  private callPushers(F: FloorView): void {
    for (const g of F.gangs) {
      if (g.station !== this.steps[this.steps.length - 1] || g.location === null || (g.state !== "working" && g.state !== "walking")) continue;
      const unit = g.unit ?? this.units.get(g.location)?.unit;
      if (unit === undefined || unit === null) continue;
      if ([...this.pushers.values()].some((p) => p.unit === unit)) continue;
      const s = standAt(g.location);
      let best: Gang | null = null, cost = Infinity;
      for (const q of F.gangs) {
        if (q.state !== "starved" || q.men.length < 2 || q.men.some((m) => this.pushers.has(m) || this.carry(m, this.now))) continue;
        const m = this.agents.get(q.men[0])!;
        const c = hyp(m.x - s.x, m.z - s.z);
        if (c < cost) [best, cost] = [q, c];
      }
      if (best) for (const m of best.men.slice(-2)) this.pushers.set(m, { stand: g.location, unit });
    }
    for (const [m, p] of this.pushers) {
      const here = this.units.get(p.stand)?.unit === p.unit, out = this.leaving.some((l) => l.unit === p.unit);
      // his own gang has a car again: he goes back to it as long as the finished car has not left its stand
      const called = here && F.gangs.some((g) => g.state !== "starved" && g.men.includes(m));
      if ((!here && !out) || called) this.pushers.delete(m);
    }
  }
  private leave(stand: number, unit: number): void {
    const s = standAt(stand);
    const men = [...this.pushers].filter(([, p]) => p.unit === unit).map(([m]) => m);
    this.leaving.push({ unit, track: wayOut(stand), s: 0, v: 0, rolled: 0, x: s.x, z: s.z, heading: standHeading(s.row), steer: 0, men, stand, outside: 0, waited: 0 });
  }
  /** When the trucks last looked for the cars that are pushed (ms). */
  private looked = 0;
  /** The car of the opening goes first: the trucks wait for it from the moment it is to leave its stand. For any car beside a visitor that was worse: they stood in its way. */
  private near(c: Leaving): boolean { return !!this.guest?.guided && hyp(c.x - this.guest.x, c.z - this.guest.z) < BESIDE; }
  private rolls(t: number): void {
    if (t - this.looked < 700 && t >= this.looked) return; this.looked = t;
    // in the window aisle they pull over for it (pullOver): there only the west aisle's cars count
    // a car that stands is taken to stand on for as long as they look ahead: they do not know why
    rollers(this.fleet, this.leaving.filter((c) => c.outside === 0 && (this.near(c) || (c.s > 0.02 && c.x < WEST))).map((c) => ({ near: this.near(c), at: (ms) => c.track.at(Math.min(c.track.total, c.s + (c.v < 0.1 && !this.near(c) ? 0 : 1.25 * ms) / 1000)) })), t);
  }
  private moveLeaving(dt: number): void {
    // one order for all: who has the shorter way to the street goes first (all tracks end alike), so that no two wait for each other
    const way = (c: Leaving) => c.track.total - c.s, busy = (c: Leaving) => c.s >= 0.3 && c.track.stops.some((q) => q > c.s), // still has to shift back: he has the right of way until that is done
      first = (o: Leaving, c: Leaving) => (busy(o) !== busy(c) ? busy(o) : way(o) < way(c) - 1e-6 || (Math.abs(way(o) - way(c)) <= 1e-6 && o.unit < c.unit)), door = HALL.door, aisle = wx(A.rows[0].out);
    this.leaving.sort((a, b) => way(a) - way(b));
    for (const c of this.leaving) {
      const taken = this.units.get(c.stand);
      const ready = c.men.length === 0 || c.men.every((m) => { const p = this.pushers.get(m); return p?.unit === c.unit && p.hold !== undefined && this.now - p.hold >= REACH + GRIP; }); // both are at their places and have taken hold
      if (c.s < 0.01 && !ready && !(taken && taken.stage !== null)) {
        c.waited += dt;
        continue;
      }
      let want = 1.3;
      if (dt < 1) {
        for (const o of this.leaving) {
          if (o === c) continue;
          const dx = o.x - c.x, dz = o.z - c.z, fx = Math.sin(c.heading), fz = Math.cos(c.heading), f = dx * fx + dz * fz, l = Math.abs(dx * fz - dz * fx);
          const clear = () => c.s < 0.3 || o.s < 0.3 || !inWay(c.track, c.s, o.track, o.s); // who stands in the way of the one that goes first goes on
          if (f > 0.2 && f < 4.6 && l < 2 && first(o, c) && clear()) want = 0;
          else if (c.s >= 0.3 && o.s >= 0.3 && gives(c.track, c.s, 0.9 + (c.v * c.v) / 4, o.track, o.s, first(o, c))) want = 0; // from the side, or while one is shifted back
          // the door takes one at a time: they come to it from both ends of the aisle
          if (c.x < door.x && Math.abs(c.x - aisle) < 1.5 && Math.abs(c.z - door.z) < 7.5 && o.x < door.x + 2.6 && Math.abs(o.z - door.z) < 5.5 && first(o, c) && clear()) want = 0;
        }
        if (c.s < 0.3) { // sets off when nobody comes past just then
          const exit = wx(A.rows[standAt(c.stand).row].out), z = standAt(c.stand).z;
          if (this.leaving.some((o) => o !== c && o.s >= 0.3 && o.outside === 0 && Math.abs(o.x - exit) < 1.5 && Math.abs(o.z - z) < 7)) want = 0;
          // nor into a truck that stands before the stand, or comes there while he turns into the aisle (F149)
          const turn = c.track.at(4.5), on = [3, 6, 9, 12, 15].map((s) => c.track.at(s)); if (!this.near(c) /* the opening has its time */ && c.waited < PATIENCE && this.rolling.some((r) => hyp(r.x - turn.x, r.z - turn.z) < 3.2 || on.some((q) => Math.abs(r.x - q.x) < 1.14 && Math.abs(r.z - q.z) < 2.4) || (r.v > 0.05 && Math.abs(r.x - turn.x) < 2 && (turn.z - r.z) * Math.cos(r.heading) > 0 && Math.abs(turn.z - r.z) < 9))) want = 0;
          if (c.track.stops.length && this.leaving.some((o) => o !== c && o.s >= 0.3 && o.outside === 0 && !freeFor(c.track, o.track, o.s))) want = 0;
        }
        for (const r of this.rolling) {
          const dx = r.x - c.x, dz = r.z - c.z, fx = Math.sin(c.heading), fz = Math.cos(c.heading), f = dx * fx + dz * fz, l = Math.abs(dx * fz - dz * fx);
          // beside his way, not beside his nose: in the turn it points into the lane of those who go home, and he stopped there with it in their way
          const on = c.track.at(Math.min(c.track.total, c.s + Math.max(0, Math.min(3.4, f)))), off = Math.abs((r.x - on.x) * Math.cos(on.heading) - (r.z - on.z) * Math.sin(on.heading));
          if (f > 0.2 && f < 3.4 && l < 1.14 && off < 1.05 && (r.v > 0.05 || c.waited < (c.x < WEST ? PATIENCE : BRIEF))) want = 0;
        }
      }
      const stop = c.track.stops.find((q) => q > c.s + 0.005); // he brakes where he changes to going back, and on again
      if (stop !== undefined) want = Math.min(want, 0.05 + Math.sqrt(1.2 * (stop - c.s))); if (c.track.at(c.s + 0.02).back) want = Math.min(want, 0.6);
      if (want === 0) c.waited += dt;
      else c.waited = Math.max(0, c.waited - dt * 0.2);
      c.v += Math.max(-2 * dt, Math.min(0.7 * dt, want - c.v));
      const d = Math.min(c.track.total - c.s, c.v * dt, stop === undefined ? Infinity : stop - c.s + 0.006), p = c.track.at(c.s + d);
      if (c.s < 0.3 && c.s + d >= 0.3) c.waited = 0; // what he waited at the stand does not count in the aisle: he had no patience left there and pushed the car through the trucks
      c.s += d; c.rolled += p.back ? -d : d;
      c.x = p.x; c.z = p.z; c.heading = p.heading; c.steer = p.steer;
      if (c.outside === 0 && c.x > HALL.door.x + 2.5) {
        c.outside = 1;
      }
    }
    this.leaving = this.leaving.filter((c) => c.s < c.track.total - 0.05).slice(0, 40);
  }

  // ------------------------------------------------------------------ frame

  /** t: simulated ms now; dt: simulated seconds since the last frame. `seen`: false for a step on the way to the picture, of which nothing is written down; `beat`: a step on fixed beats, the same on every machine. */
  frame(t: number, dt: number, seen = true, beat = false): void {
    const v = this.view;
    if (!v) return;
    const F = v.floor!;
    this.now = t; this.held = this.debts = null;
    if (dt > 20) {
      const keepV = v;
      this.reset();
      this.setView(keepV);
    }
    if (!this.jump) {
            for (const c of this.leaving) c.rolled = 0;
      for (let left = dt; left > 1e-9; left -= 0.5) this.moveLeaving(Math.min(0.5, left));
    }
    this.moveTrucks(t, beat || (seen && dt < 0.11) ? 3 : seen ? 1 : 0);
    this.taken = this.ground(t);
    const goals = new Map<string, Goal>();
    for (const [k, q] of this.lifted) if (q.t === Infinity && t > q.endT + OWED) { this.alone.push(`${q.unit}:${q.id}`); Object.assign(q, { t: q.endT, on: q.endT }); } else if (t > Math.max(q.on, q.endT) + 60000 /* not before its operation is over: else they would fetch the same part again */ || this.units.get(q.stand)?.unit !== q.unit) this.lifted.delete(k);
    this.crews = new Map(); for (const g of F.gangs) for (let i = 0; i < g.men.length; i++) goals.set(g.men[i], this.carry(g.men[i], t) ?? this.owed(g, i, t) ?? this.gangGoal(g, i, t)); this.crews = null;
    const at = new Map<number, Gang>(), one = new Map<number, string>(); if (this.pushers.size) { for (const g of F.gangs) if (g.state === "working" && g.location !== null && !at.has(g.location)) at.set(g.location, g); for (const [m, p] of this.pushers) if (!one.has(p.unit)) one.set(p.unit, m); }
    for (const [m, p] of this.pushers) {
      const c = this.leaving.find((l) => l.unit === p.unit), s = standAt(p.stand);
      const x = c?.x ?? s.x, z = c?.z ?? s.z, h = c?.heading ?? standHeading(s.row), i = one.get(p.unit) === m ? 0 : 1; // the first of the two, or the other
      const rolling = !!c && c.s > 0.02;
      const slot = i ? 1 : 0, P = PUSH[slot], a = this.agents.get(m)!, last = at.get(p.stand), off = !c && last && (last.endT ?? Infinity) - t > STEP_IN ? ASIDE : 0, spots = (i ? [[-off, 0], [-off, 0.5], [-off, -0.5], [-off / 2, 0], [0, 0]] : [[0, Math.sign(P.x) * off], [-off, Math.sign(P.x) * off], [0, 0]]).map(([da, dl]) => local(x, z, h, P.z + da, P.x + dl)), [gx, gz] = spots.find(([p, q]) => !COLUMN_BOXES.some((b) => p > b.x0 - 0.27 && p < b.x1 + 0.27 && q > b.z0 - 0.27 && q < b.z1 + 0.27)) ?? spots[spots.length - 1]; /* not into the pail or the coat at the pier */ // one steers at the car's left and pushes, one pushes behind (handling.ts)
      // he takes hold when the car is done and he stands at his place, and lets go only at the end of the way
      if (this.jump) p.hold = c ? t - REACH - GRIP : undefined;
      else if (c && p.hold === undefined && a.goal?.key === `out:${p.unit}` && !a.moving && a.left < 0.05) p.hold = t;
      const held = p.hold === undefined ? -1 : t - p.hold, W = c ? (c.track.total / 1.3) * 1000 : 1;
      const [phase, u, ms] = rolling ? (["move", c.s / c.track.total, W] as const) : held < REACH ? (["reach", held / REACH, REACH] as const) : (["grip", Math.min(1, (held - REACH) / GRIP), GRIP] as const);
      const handling: Handling | null = held < 0 ? null : { part: "car", at: "", slot, crew: 2, phase, u, ms, carId: p.unit };
      goals.set(m, { handling, key: `out:${p.unit}`, x: gx, z: gz, heading: h + P.turn, action: rolling ? "push_truck" : "wait", going: rolling && hyp(this.agents.get(m)!.x - gx, this.agents.get(m)!.z - gz) < 0.8 ? "push_truck" : "walk", reach: "waist", op: "chassis.A.op05.work", progress: -1, target: null, carrying: null, track: rolling, led: rolling, fixed: rolling && p.hold !== undefined && hyp(a.x - gx, a.z - gz) < 0.3, pace: rolling ? c.v : undefined, max: rolling ? 2 : 1.8 });
    }
    for (const [m, q] of this.planOf(t)) goals.set(m, this.carrierGoal(q.p, q.i, t));
    let free = 0;
    for (const c of F.carriers) {
      this.agents.get(c.worker)!.pose.brings = true;
      if (goals.has(c.worker)) continue;
      const k = free++;
      goals.set(c.worker, { key: `free:${k}`, x: wx(746.5 + (k % 40) * 1.8), z: AT_STOCK - Math.floor(k / 40) * 0.6, heading: num(c.worker) * 6 - 3, action: "wait", reach: "waist", op: null, progress: -1, target: null, carrying: null });
    }

    if (this.jump) this.beside.clear();
    const carts = [...this.carts(), ...this.loads(goals), ...(this.guest ? [around(this.guest.x, this.guest.z, EYES)] : [])]; const before = this.boxes, among = [...before, ...carts]; apart(this.men, goals, among, this.beside, this.taken, (g) => this.awaits(g), carts.filter((b) => b.cart));
    const x0 = new Float64Array(this.men.length), z0 = new Float64Array(this.men.length); for (let i = 0; i < x0.length; i++) { x0[i] = this.men[i].x; z0[i] = this.men[i].z; }
    for (const a of this.men) {
      const g = goals.get(a.id);
      if (!g) continue;
      if (this.jump) a.place(g);
      else if (g.fixed) { // his place is the part's; the last centimetres to it go into the reach
        const x = a.x, z = a.z; a.fix(g, dt); a.inside = true; /* he may stand between the wheels: afterwards he walks out, he is not thrown out */ a.moving = dt > 0 && hyp(a.x - x, a.z - z) / dt > 0.22;
      }
      else a.step(g, t, dt, (p, q) => { const out = a.inside ? this.outOf(p, q) : []; a.own = out.length > 0; return [...out, ...wayBack(out[out.length - 1] ?? p, q, num(a.id) * 2 - 1)]; });
    }
    this.buildCars(t);
    if (!this.jump && dt > 0 && dt < 1) separate(this.men, this.boxes === before ? among : [...this.boxes, ...carts], dt, this.guest, undefined, this.boxes);
    for (let i = 0; i < x0.length; i++) { const a = this.men[i];
      if (!this.jump && dt > 0 && dt < 1 && a.moving && !a.goal?.fixed && !a.goal?.led) { const d = hyp(a.x - x0[i], a.z - z0[i]), top = SHOVED * dt; if (d > top) { a.x = x0[i] + ((a.x - x0[i]) / d) * top; a.z = z0[i] + ((a.z - z0[i]) / d) * top; } } // his pace, a step aside and the push out of a thing together
      if (!a.goal?.fixed && !a.goal?.led && x0[i] < HALL.maxX) { if (a.x > HALL.maxX - TO_WALL && Math.abs(a.z - HALL.door.z) > HALL.door.halfW) a.x = HALL.maxX - TO_WALL; else if (a.x < HALL.minX + TO_WALL) a.x = HALL.minX + TO_WALL; } // stepping aside, nobody goes into a wall
      if (this.jump && a.placed && !a.goal?.fixed) for (const b of boxesFor(a, this.boxes)) pushOut(a, [b], 0.2);
      if (seen) a.write(Math.max(a.goal?.action === "push_truck" && a.goal.key.startsWith("push:") ? LEANS : 0, dt > 0 && !this.jump ? hyp(a.x - x0[i], a.z - z0[i]) / dt : 0));
    }
    if (seen) { this.buildPiles(t); this.buildTrucks(t); }
    this.jump = false;
  }

  /** A man who has set a part down stands close at the car, between its wheels: he leaves by the gap he stands in, or past its end, and only then goes his way (F50). */
  private outOf(p: P2, q: P2): P2[] {
    for (const [stand] of this.units) {
      const c = standAt(stand), h = standHeading(c.row), dx = p[0] - c.x, dz = p[1] - c.z; if (Math.abs(dx) > 2 || Math.abs(dz) > 1) continue;
      const a = dx * Math.sin(h) + dz * Math.cos(h), l = dx * Math.cos(h) - dz * Math.sin(h), side = l < 0 ? -1 : 1;
      if (Math.abs(a) > 1.6) return [local(c.x, c.z, h, Math.sign(a) * 2.1, l)];
      const near = GAPS.map(([u, v]) => Math.max(u, Math.min(v, a))).sort((u, v) => Math.abs(u - a) - Math.abs(v - a))[0];
      // with a way before him he goes on to the middle of the gap between the cars, past what is left of the kit
      const far = hyp(q[0] - c.x, q[1] - c.z) < 2.6 ? 1.15 : -Math.sin(h) * side < 0 ? A.gapFromCar : A.pitchFt * FT - A.gapFromCar;
      return Math.abs(l) > 1 ? [] : [local(c.x, c.z, h, near, l), local(c.x, c.z, h, near, side * far)];
    }
    return [];
  }

  /** Share of the running operation at a stand (the gang there), or null. */
  private running(stand: number, t: number): { step: number; op: string; progress: number; startT: number; endT: number; men: number } | null {
    const L = this.view!.floor!.locations[stand], g = L?.gang ? this.gangs.get(L.gang) : undefined;
    const op = g && g.state === "working" ? this.workers.get(g.men[0])?.op : null;
    if (!g || !op) return null;
    return { step: this.steps.indexOf(g.station), op: op.id, startT: op.startT, endT: op.endT, men: g.men.length, progress: Math.max(0, Math.min(1, (t - op.startT) / Math.max(1, op.endT - op.startT))) };
  }
  /** The next men who set out for a part, each with his gang and the ms until then. */
  *fetching(t: number, within: number): Generator<{ man: string; gang: string[]; part: string; stand: number; wait: number; x: number; z: number }> {
    for (const [stand] of this.units) {
      const r = this.running(stand, t), g = r && this.gangs.get(this.view!.floor!.locations[stand].gang!);
      if (!r || !g) continue;
      for (const c of this.comps) {
        if (!CREW[c.id] || this.steps.indexOf(c.step) !== r.step) continue;
        const { on, k } = this.timing(c.id, r), go = this.byGroup(c.id, r.men) ? Math.min(on - CARRY.go * k, this.crewPlan(c.id, r).start - 6000 * k) : on - CARRY.go * k, wait = go - t;
        if (wait < 0 || wait > within) continue;
        for (const i of bringers(c.id, g.men.length)) if (g.men[i]) { const a = this.agents.get(g.men[i])!; yield { man: a.id, gang: [...g.men], part: c.id, stand, wait, x: a.x, z: a.z }; }
      }
    }
  }
  /** Both axles are carried at the same time: the men of the one named first, then those at the other, or those whose places are there when it is still to be taken up. */
  private atAxles(stand: number, unit: number, t: number, first: string[], gang: readonly string[]): string[] {
    const other = ["front_axle", "rear_axle"].flatMap((id) => { const q = this.lifted.get(`${stand}:${id}`); return !q || q.unit !== unit || t >= q.on ? [] : q.t === Infinity ? this.places(id, gang.length, stand).map((j) => gang[j] ?? "") : q.men; });
    return [...new Set([...first, ...other.filter((m) => this.agents.has(m))])];
  }

  /** What stands in front of a car now, for whoever follows it (need.ts); null when it is not here. Reads only. `fresh`: the men have just been put in their places after a jump of the clock, and what they carried before it is not known: heavy parts then count as on from their planned moment. */
  about(unit: number, t: number, fresh = false): Need | null {
    const F = this.view?.floor; if (!F) return null;
    const gone = this.leaving.find((c) => c.unit === unit), who = (l: string[]): string[] => l.filter((m) => this.agents.has(m)), mid = (l: string[], y = 0.8): [number, number, number] => { const a = l.map((m) => this.agents.get(m)!); return [a.reduce((q, m) => q + m.x, 0) / a.length, y, a.reduce((q, m) => q + m.z, 0) / a.length]; };
    const base = { unit, year: "1913" as const, y: 0, op: 0, missing: null, bring: [] as string[] };
    if (gone) return { ...base, x: gone.x, z: gone.z, heading: gone.heading, crew: "none", size: 0, part: "out", at: [gone.x, 0.7, gone.z], place: "hands", fit: who(gone.men), going: gone.s > 0.02, out: gone.x > HALL.door.x + 2.5 && hyp(gone.x - HALL.door.x, gone.z - HALL.door.z) > OUTSIDE ? "parked" : gone.s > 0.02 ? "rolls" : gone.men.some((m) => this.pushers.get(m)?.hold !== undefined) ? "hands" : gone.men.length ? "comes" : "waits", ...(gone.s > 0.02 && Math.abs(gone.v) < 0.02 ? { halts: true as const } : {}), soon: gone.men.length ? (gone.s > 0.02 ? 0 : Math.max(...who(gone.men).map((m) => comesIn(this.agents.get(m)!, gone)), 0)) : null };
    let stand = -1; for (const [k, u] of this.units) if (u.unit === unit) stand = k; if (stand < 0) return null;
    const car = this.carAt(stand), L = F.locations[stand], r = this.running(stand, t), g = L.gang ? this.gangs.get(L.gang) : undefined, here = { ...base, x: car.x, z: car.z, heading: car.heading };
    // what is in a group's hands, or still owed after its operation, comes before everything else
    for (const c of this.comps) {
      const q = this.lifted.get(`${stand}:${c.id}`); if (!q || q.unit !== unit || t >= q.on || (fresh && t >= this.timing(q.id, q).on)) continue;
      const owed = q.t === Infinity, G = this.gangs.get(q.gang), l = who(owed ? this.places(q.id, G?.men.length ?? 0, stand).map((j) => G?.men[j] ?? "") : q.men);
      return { ...here, crew: "works", size: G?.men.length ?? l.length, part: PART(c.id), at: owed || !this.offFloor(q, t) || !l.length ? this.kitAt(stand, c.id) : mid(l), place: owed || t < q.t + q.ms.reach ? "floor" : "hands", bring: owed ? [] : l, fit: /axle/.test(c.id) ? this.atAxles(stand, unit, t, l, G?.men ?? []) : l, going: !owed && t >= q.t + q.ms.reach /* not before their hands are on it (F125) */, soon: 0 };
    }
    const at = r ? r.step : L.nextStep ? this.steps.indexOf(L.nextStep) : -1; if (at < 0) return null;
    const on = r ? this.fitted(stand, r, t) : [], done = (id: string): boolean => (id === "wheels" ? ["wheel_fl", "wheel_fr", "wheel_rl", "wheel_rr"].every((w) => on.includes(w)) : on.includes(id) || (fresh && !!r && this.byGroup(id, r.men) && t >= this.timing(id, r).on)), of = (s: number) => this.comps.filter((c) => this.steps.indexOf(c.step) === s).sort((a, b) => KIT_USED_AT[a.id] - KIT_USED_AT[b.id] || 0);
    const left = of(at).filter((c) => !r || !done(c.id)), step = left.length || !r ? at : at + 1, now = step === at, list = now ? left : of(step), next = list[0];
    // water and gasoline are counted as in soon after the last operation has begun, but its men go on to its end: only then is the car finished (F125)
    if (!next && r) return { ...here, crew: "works", size: r.men, part: "fluids", at: this.kitAt(stand, "fluids"), place: "floor", fit: [], going: true, finish: true, soon: (r.endT - t) / 1000 };
    if (!next) return { ...here, crew: "none", size: 0, part: "out", out: [...this.pushers.values()].some((p) => p.unit === unit) ? "comes" : "waits", at: [car.x, 0.7, car.z], place: "floor", fit: who([...this.pushers].filter(([, p]) => p.unit === unit).map(([m]) => m)), going: false, soon: (() => { const l = who([...this.pushers].filter(([, p]) => p.unit === unit).map(([m]) => m)); return l.length ? Math.max(...l.map((m) => comesIn(this.agents.get(m)!, car))) : null; })() };
    // the gang of the truck may set a part down a little before the simulation counts it: then it lies there to be seen, and is not missing
    const laid = (id: string): boolean => this.fleet.plans.some((q) => q.round.component === id && q.jobs.some((j) => j.stop >= 0 && j.carried.to === stand && t >= j.down - (id === "wheels" ? ahead(LOADS.wheels, 0) * j.f /* the first two of them */ : 0) && t < q.round.dropT[j.stop]));
    const have = this.kits.get(stand), gang = now ? g : undefined, waits = !!gang && gang.state === "waiting_part", lack = waits ? list.find((c) => !have?.has(c.id) && !laid(c.id)) : undefined, part = lack ?? next;
    const crew: Need["crew"] = r ? "works" : !gang ? "none" : gang.state === "walking" ? "coming" : "here", men = gang ? gang.men.filter((m) => !this.pushers.has(m)) : [];
    let fit: string[] = [], soon: number | null = null, going = false, hold: string[] = [];
    if (gang) {
      const id = next.id, op = r ?? null, n = gang.men.length;
      fit = who(id === "wheels" ? gang.men.slice(0, 2) : this.byGroup(id, n) ? this.places(id, men.length, stand).map((j) => men[j]).filter(Boolean) : CREW[id] ? bringers(id, n).map((i) => gang.men[i]).filter(Boolean) : id === "small_parts" ? gang.men.slice(0, 1) : []);
      if (op && id === "wheels") { soon = 0; hold = fit.filter((m) => /^wheel/.test(this.agents.get(m)?.pose.handling?.part ?? "")); going = hold.length > 0 || on.some((w) => w.startsWith("wheel_")); }
      else if (op) {
        const { on: due, k } = this.timing(id, op);
        if (this.byGroup(id, n)) soon = Math.max(0, (this.crewPlan(id, op).start - t) / 1000);
        else { const S = KIT_STEPS, take = inOne(id) ? due - 1000 * k * (S.reach + S.grip + S.lift + S.move + S.seat) : CREW[id] ? due - CARRY.lift * k - CARRY.up : due; soon = Math.max(0, (take - t) / 1000); hold = t >= take ? fit.filter((m) => { const a = this.agents.get(m), p = a?.goal, h = p?.handling; if (!a || hyp(a.x - car.x, a.z - car.z) > 3.5) return false; /* he may be late, and still on his way */ return fresh || p?.carrying === id || (h?.part === id && h.phase !== "reach"); }) : []; going = hold.length > 0; }
      } else if (!lack && (step < WHEELS || next.id === "fluids") && gang.endT && list.every((c) => have?.has(c.id))) soon = Math.max(0, (gang.endT - t) / 1000); // these begin with the operation
    }
    if (/axle/.test(next.id)) fit = who(list.flatMap((c) => this.places(c.id, gang?.men.length ?? 0, stand)).map((j) => gang?.men[j] ?? "")); // both axles come at the same time
    const base2 = { ...here, crew, size: r?.men ?? gang?.men.length ?? 0, part: PART(next.id), missing: (lack?.id as PartId | undefined) ?? null, ...(lack && { there: men.filter((m) => { const a = this.agents.get(m); return !!a && !a.moving && a.pose.speed < 0.2 /* he has come to a stand, else one reads of men who wait and sees them come */ && hyp(a.x - car.x, a.z - car.z) < AT_CAR; }).length }), fit, going, soon };
    if (hold.length) return { ...base2, at: mid(hold), place: "hands", bring: hold };
    // on a truck for this stand, or asked for by one that is not under way yet. It lies there when the gang has set it down, which may be a little before or after the simulation counts it
    const run = this.fleet.plans.find((q) => q.round.component === part.id && q.jobs.some((j) => j.carried.to === stand && t < j.down)), round = F.rounds.find((q) => q.component === part.id && q.locations.includes(stand) && q.dropT[q.locations.indexOf(stand)] > t);
    if (!run && (have?.has(part.id) || laid(part.id))) return { ...base2, at: this.kitAt(stand, part.id), place: "floor" };
    if (run) {
      const q = this.rolling.find((e) => e.id === run.truck)!, j = run.jobs.find((e) => e.carried.to === stand)!, by = t >= j.t ? who(j.men) : [], off = t >= run.legs[0].t0;
      return { ...base2, at: by.length ? mid(by) : [q.x, 0.8, q.z], place: off ? "truck" : "loading", bring: by.length ? by : who(run.round.men) };
    }
    const dock = this.piles.find((q) => q.id === `dock.${part.id}`);
    return { ...base2, at: dock ? [dock.x, 0.8, dock.z] : [car.x, 0.8, wz(A.dockStockY)], place: round ? "called" : "stock", bring: who(round?.men ?? []) };
  }
  private kitAt(stand: number, id: string): [number, number, number] { const [x, z] = local(...((c) => [c.x, c.z, c.heading] as const)(this.carAt(stand)), ...pileAt(id, this.carAt(stand))); return [x, 0.4, z]; }
  /** Do several men carry it here? A gang of one brings it alone. */
  private byGroup(id: string, men: number): id is CrewPart { return isCrewed(id) && men >= Math.min(2, HAUL[id].men.length); }
  /** Components of the running step that are on the car already: what a group carries, from the moment they let go of it. */
  private fitted(stand: number, r: { step: number; progress: number; men: number; startT: number; endT: number }, t: number): string[] {
    return this.comps.filter((c) => { if (this.steps.indexOf(c.step) !== r.step) return false; const q = this.lifted.get(`${stand}:${c.id}`); if (c.id === "wheels") return false; return this.byGroup(c.id, r.men) ? !!q && t >= q.on : r.progress > (KIT_USED_AT[c.id] ?? 0.1); }).map((c) => c.id).concat(r.step + 1 === WHEELS ? this.wheels.fitted(stand, this.units.get(stand)?.unit ?? -1, this.carAt(stand), r, t, r.men) : []);
  }

  private buildCars(t: number): void {
    const out: CarPose[] = [], stands: number[] = [];
    for (const [stand, u] of this.units) {
      const s = standAt(stand), h = standHeading(s.row);
      const hidden = this.leaving.some((c) => c.stand === stand && c.s < 3.2);
      if (hidden) continue; // the finished car is still rolling off this stand
      const r = this.running(stand, t);
      // the operation is over and its last part still in their hands: on the car is what was there before and what they have let go of
      const late = r ? [] : this.comps.map((c) => this.inHands(stand, c.id, t)).filter((q) => q !== null), step = late.length ? this.comps.find((c) => c.id === late[0].id)!.step : null;
      const have = r ? this.fitted(stand, r, t) : step ? this.comps.filter((c) => c.step === step && !late.some((q) => q.id === c.id)).map((c) => c.id) : [];
      out.push({ id: u.unit, x: s.x, y: 0, z: s.z, heading: h, stage: late.length ? late[0].stage : u.stage, rolled: 0, fitted: have, work: r ? { op: r.op, progress: r.progress } : null });
      stands.push(stand);
    }
    for (const c of this.leaving) out.push({ id: c.unit, x: c.x, y: 0, z: c.z, heading: c.heading, stage: "driven_off", rolled: c.rolled, steer: c.steer });
    this.cars = out;
    // the same list as long as the same stands are taken: what is worked out from it once (agent.ts, stripsOf) holds on
    const old = BOXED.get(this.boxes); if (!old || old.length !== stands.length || old.some((k, i) => k !== stands[i])) { this.boxes = [...stands.flatMap(boxesAt), ...COLUMN_BOXES]; BOXED.set(this.boxes, stands); }
  }

  /** Is the man who takes this part alone still before it with empty hands? If he comes late it lies there until he lifts it: it was gone from the floor by the plan, half a second before he had it. */
  private reachesFor(stand: number, id: string): boolean { const key = `lift:${stand}:${id}`; for (const m of this.agents.values()) if (m.goal?.key === key) return !m.goal.carrying; return false; }
  private buildPiles(t: number): void {
    const out: PilePose[] = [];
    const F = this.view!.floor!;
    // what the truck men have set down lies there from that moment, also when it was a little before the simulation counts it
    const early = new Map<number, Set<string>>(); for (const p of this.fleet.plans) for (const j of p.jobs) if (j.stop >= 0 && t >= j.down - (p.round.component === "wheels" ? ahead(LOADS.wheels, 0) * j.f : 0) && t < p.round.dropT[j.stop] + 200) { const k = j.carried.to as number; early.set(k, (early.get(k) ?? new Set<string>()).add(p.round.component)); }
    const still = new Set<number>(), half = new Set<number>(), N = this.comps.length, nth = (stand: number, id: string): number => stand * N + this.comps.findIndex((c) => c.id === id); for (const p of this.fleet.plans) for (const j of p.jobs) if (j.stop >= 0 && t < j.down) { const w = p.round.component === "wheels" && t >= j.down - ahead(LOADS.wheels, 0) * j.f; (w ? half : still).add(nth(j.carried.to as number, p.round.component)); } // counted already, but still on its way in their hands
    for (const L of F.locations) {
      const now = this.kits.get(L.index), soon = early.get(L.index), have = soon ? new Set([...(now ?? []), ...soon]) : now;
      if (!have || have.size === 0) continue;
      const s = standAt(L.index), h = standHeading(s.row);
      const due = L.nextStep ? this.steps.indexOf(L.nextStep) : 0;
      const r = this.running(L.index, t);
      for (const c of this.comps) {
        if (!have.has(c.id) || (still.has(nth(L.index, c.id)) && !soon?.has(c.id)) || (this.lifted.has(`${L.index}:${c.id}`) && !soon?.has(c.id))) continue;
        const step = this.steps.indexOf(c.step);
        if (step < due && !soon?.has(c.id)) continue;
        if (r && !soon?.has(c.id) && step === r.step && c.id !== "wheels" /* those that are taken are left out where the kit is drawn (cars/plant.ts) */) {
          // off the floor when its crew lifts it; without a crew when it is on the car
          const crew = bringers(c.id, r.men).length > 0, q = this.timing(c.id, r);
          if (t >= q.on && !this.byGroup(c.id, r.men)) continue;
          if (crew && !(HAUL[c.id] && r.men >= Math.min(2, HAUL[c.id].men.length)) && t >= q.on - (inOne(c.id) ? 1000 * q.k * (KIT_STEPS.lift + KIT_STEPS.move + KIT_STEPS.seat) : CARRY.lift * q.k + CARRY.up) && !(isHefted(c.id) && this.reachesFor(L.index, c.id))) continue;
        }
        const k = KIT_AT[c.id] ?? [2.2, 1.15, 0], [x, z] = local(s.x, s.z, h, ...pileAt(c.id, this.carAt(L.index)));
        out.push({ id: `kit.${L.index}.${c.id}`, x, y: 0, z, heading: h + k[2], part: c.id, count: 1, capacity: 1, ...(half.has(nth(L.index, c.id)) ? { gone: [...LOADS.wheels.pieces[1].items] } : {}) });
      }
    }
    for (const q of this.lifted.values()) if (!this.offFloor(q, t)) { // in their hands, but still on the floor
      const s = standAt(q.stand), h = standHeading(s.row), k = KIT_AT[q.id], [x, z] = local(s.x, s.z, h, ...pileAt(q.id, this.carAt(q.stand)));
      out.push({ id: `kit.${q.stand}.${q.id}`, x, y: 0, z, heading: h + k[2], part: q.id, count: 1, capacity: 1 });
    }
    // stock behind the docks: the source of the truck rounds has no level in the simulation (always full, estimate)
    this.comps.forEach((c, i) => {
      const s = stockAt(i, this.comps.length), gone: number[] = []; for (const p of this.fleet.plans) if (p.round.component === c.id) for (const j of p.jobs) if (j.stop < 0 && t >= j.t) gone.push(j.carried.unit);
      out.push({ id: `dock.${c.id}`, x: s.x, y: 0, z: s.z, heading: NORTH, part: c.id, count: c.truckLoad * 3, capacity: c.truckLoad * 3, gone });
    });
    this.piles = out;
  }
  private buildTrucks(t: number): void {
    this.trucks = this.rolling.map((q) => {
      const o = this.was.get(q.id), rolled = o && !this.jump ? hyp(q.x - o[0], q.z - o[1]) : 0; this.was.set(q.id, [q.x, q.z]);
      const p = q.p, rack = this.fleet.trucks.find((e) => e.id === q.id)!.rack, base = { id: q.id, x: q.x, y: 0, z: q.z, heading: q.heading, rolled: rolled > 1e-5 ? rolled : 0, rack }; if (!p) return { ...base, component: rack ? "wheels" : "", load: 0, units: [], rest: 0 };
      const comp = p.round.component, S = slots(comp, p.round.locations.length), bare = S.filter((u, i) => i < p.rest || p.lost.includes(u)), units = [...bare, ...S.filter((u) => !bare.includes(u))].filter((u) => (bare.includes(u) || p.jobs.some((j) => j.stop < 0 && j.carried.to2 === u && t >= j.down)) && !p.jobs.some((j) => j.stop >= 0 && j.carried.unit === u && t >= j.t));
      return { ...base, component: comp, load: units.length, units, nose: p.round.row ? -1 : 1, rest: units.filter((u) => bare.includes(u)).length };
    });
  }
}

/** A heavy part in the hands of its group: since when, when it is on the car, and the ms of each phase; `men` by their places at it (crew.ts). */
interface Lifted { t: number; on: number; ms: Record<"reach" | "grip" | "lift" | "move" | "seat" | "release", number>; id: CrewPart; stand: number; unit: number; men: string[]; op: string; stage: string | null; gang: string; endT: number; startT: number }
/** The quickest that men do it by hand: share of the seconds in crew.ts for each phase, and the pace with it (m/s). Estimates. */
/** Two men with the front axle (32 kg, facts_cars) go at a walk when they are late. At 0.9 m/s its crew fell farther behind with every car once they took 1 s to go down (F73). Estimate. */
const AXLE_BRISK = 1.3;
const BRISK = { reach: 1, grip: 0.4, lift: 0.88, seat: 0.63, release: 0.6 } as const, HANDS = ["reach", "grip", "lift", "seat"] as const, HAUL_BRISK = 0.9;
/** Step of the gang that puts the wheels on. */
const WHEELS = 3;
/** After this a part whose group never came is on the car without them (ms). */
const OWED = 25000;
/** A finished car: a man takes hold of it, and leans his weight against it before it rolls (ms, estimates). */
const REACH = 600, GRIP = 500;
/** Until the last man of step 5 is nearly done, those who push the car out wait this far (m) outside their places at it, and step in so long (ms) before he is. Estimates. */
const ASIDE = 0.6, STEP_IN = 900;
/** What one man has in both hands by a table of its own; the seconds of the phases are the same for both (kit.ts, muffle.ts). */
const inOne = (id: string): id is "dash" | "muffler" => id === "dash" || id === "muffler";
/** Where a man's legs pass at the side of a car, ahead of its middle (m): between bracket and wheel, between the brackets of the running board, behind them. From the model's parts. */
const GAPS = [[0.35, 0.66], [-0.36, -0.12], [-0.72, -0.72]] as const;
/** Which stands a list of things was made from. */
const BOXED = new WeakMap<Box[], number[]>(), AT_STAND: Box[][] = [], boxesAt = (k: number): Box[] => { const s = standAt(k); return (AT_STAND[k] ??= carBoxes(s.x, s.z, s.dir)); };
/** What a man cannot stand in: frame with motor, and the four wheels (cars stand crosswise, so x is their length). */
export function carBoxes(x: number, z: number, dir: 1 | -1): Box[] {
  const box = (a0: number, a1: number, l0: number, l1: number): Box => ({ x0: Math.min(x + dir * a0, x + dir * a1), x1: Math.max(x + dir * a0, x + dir * a1), z0: z + l0, z1: z + l1 });
  const { axle: q, wheelR: r, wheelIn: i, hub: o } = CAR;
  return [box(-CAR.rear + 0.1, CAR.front, -CAR.frameHalf, CAR.frameHalf), box(q - r, q + r, i, o), box(q - r, q + r, -o, -i), box(-q - r, -q + r, i, o), box(-q - r, -q + r, -o, -i)];
}
