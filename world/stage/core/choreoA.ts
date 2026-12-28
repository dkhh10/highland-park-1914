// 1913 (chassis_A_sep1913): gangs, carriers and hand trucks between two rows of standing cars.
// The simulation gives who works where, when a gang walks, what each truck carries and when it
// drops it; places round the car, routes, docks and the way out of the hall are estimates.

import type { CarPose, PilePose, TruckPose } from "../contract";
import type { FloorView, Layout, SimEvent, ViewState, WorkerView } from "../../../sim/src/index";
import { hash01 } from "../../src/instances";
import type { Handling, HandlingPhase } from "../contract";
import { CREWED, CREW_STEPS, crewSpot, isCrewed, pileAt, type CrewPart } from "../crew";
import { PUSH } from "../handling";
import { atKit, KIT_STEPS, PUTS, TAKES } from "../kit";
import { atStand, MUFFLER_STEPS, PUTS as MUFFLER_PUTS, TAKES as MUFFLER_TAKES } from "../muffle";
import { apart, wrap, Agent, faceTo, boxesFor, pushOut, separate, turnTo, type Box, type Goal } from "./agent";
import { comesIn, type Need, type PartId } from "./need";
import { PLACES_1913 } from "./places";
import { DOWN, HEFT, heftPhase, isHefted } from "../heft";
import { bringers, CARRY, CREW, GANG_PLACES, HAUL, HAUL_PACE, HAUL_TOP, KIT_USED_AT, ON_CAR, PLACES, WAIT_PLACES } from "./ops";
import { A, CAR, FT, COLUMN_X, COLUMN_Z, columnBox, EAST, HALL, KIT_AT, NORTH, SHAFTS_FT, TRUCK_OPENINGS_Z, WAIT_SPOTS, local, standAt, standHeading, wx, wz, B } from "./plan";
import { routeA, type P2 } from "./route";
import { Track } from "./track";
import { WheelCrewA } from "./wheelsA";
import { freeFor, gives, inWay, wayOut, type Way } from "./way";

type Gang = FloorView["gangs"][number];
type Round = FloorView["rounds"][number];
const COLUMN_BOXES: Box[] = [...COLUMN_X.flatMap((_, i) => COLUMN_Z.map((z) => columnBox(i, z))), ...SHAFTS_FT.map((s) => ({ x0: wx(s.X[0]), x1: wx(s.X[1]), z0: wz(s.Y[1]), z1: wz(s.Y[0]) }))];
/** Men after a truck, one behind the other (m). */
const FILE = 0.88, FILE0 = 0.75; // closer between the stocks, where he has no room behind him: the gap opens over the first metres
/** So long before the part comes down who helps with it takes his exact place (ms, estimate). */
const SET = 600;
/** To the next heavy part he walks as fast as he must to be there when its operation begins, up to where walking turns into running (m/s, estimate): he need not run then. */
const BRISK_WALK = 2.1;
/** A truck stands until its man is back at the bar; after so many seconds it goes all the same, so that no aisle is blocked for good (the test counts that). */
/** A man who waits for a part stands so near the middle of the car (m; WAIT_PLACES). */
const AT_CAR = 3;
const ALONE = 12, CALL = 5, EASE = 2; // the men are called to the bar CALL s before the way must begin, and it leaves EASE s early, because it waits for them at every stand (s, estimates)
export const TRUCK = { half: 0.95, halfW: 0.375 } as const;

interface Run {
  key: string; id: string; component: string; round: Round; men: string[];
  track: Track; stops: number[];
  /** Next stop index; stops.length = on the way back, stops.length + 1 = parked. */
  leg: number; s: number; v: number; rolled: number; dock: number;
  /** Sim ms when it stood at the current stop. */
  /** Seconds stood in front of another that stands too, and the place on the track up to which it now goes on regardless. */ held: number; free: number; /** Seconds it has stood because nobody is at its bar. */ alone: number; /** The loading is done: the men go to the bar. */ called: boolean; stoodAt: number; load: number; x: number; z: number; heading: number;
}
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
  guest: { x: number; z: number } | null = null;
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
  runs: Run[] = [];
  private parked: { id: string; component: string; dock: number }[] = [];
  private idle = new Map<string, number[]>(); // gang -> indices into WAIT_SPOTS
  private spotTaken = new Uint8Array(WAIT_SPOTS.length);
  private now = 0;
  private pushers = new Map<string, { stand: number; unit: number; /** Since when he takes hold (ms). */ hold?: number }>(); // worker -> car he takes out
  private kits = new Map<number, Set<string>>();
  private units = new Map<number, { unit: number; stage: string | null }>(); // stand -> unit
  /** Running number of the trucks; their shades and how they are loaded go by it (cars/plant.ts). */
  truckNo = 0;
  private readonly dropMs: Record<string, number> = {};
  private readonly steps: string[];
  private readonly comps: { id: string; step: string; truckLoad: number }[];
  private view: ViewState | null = null;
  private workers = new Map<string, WorkerView>();
  private gangs = new Map<string, Gang>();
  private jump = true;
  /** The third step: the wheels, each in a man's hands from the kit to its hub. */
  readonly wheels = new WheelCrewA();

  constructor(layout: Layout, params: ParamLike[]) {
    const f = layout.transports.find((t) => t.floor)?.floor;
    if (!f) throw new Error("scenario has no stationary_gang floor");
    this.steps = f.steps;
    this.comps = f.components;
    for (const t of params) for (const p of t.params) {
      const m = /^chassis\.A\.truck\.(\w+)\.drop_time$/.exec(p.id);
      if (m && typeof p.value === "number") this.dropMs[m[1]] = p.value * 1000;
    }
  }

  /** Forget positions: the next frame places everybody (load, reset, scrub). */
  reset(): void {
    this.jump = true;
    this.runs = []; this.leaving = []; this.parked = [];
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
    this.syncRuns(F, v.t);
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
      const crew = g.men.filter((m) => !this.pushers.has(m)), j = crew.indexOf(g.men[i]);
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
      const [a, l] = WAIT_PLACES[i % WAIT_PLACES.length], [x, z] = local(s.x, s.z, h, a, l);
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

  private bare(g: Gang, stand: number, step: number, t: number): boolean {
    const run = step <= 2 && g.state === "working" ? this.running(stand, t) : null; if (!run) return false;
    const on = this.fitted(stand, run, t); return step === 1 ? !on.length : !on.includes("frame");
  }
  /** When the parts of a step go on (ms before that: CARRY); short operations leave less time to fetch them. */
  private timing(id: string, op: { startT: number; endT: number }): { on: number; k: number } {
    const lead = (KIT_USED_AT[id] ?? 0.1) * (op.endT - op.startT);
    return { on: op.startT + lead, k: Math.min(1, (lead * 0.95) / CARRY.go) };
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
      const lifting = t < on - CARRY.lift * k, held = !lifting && t < on;
      const home: [number, number] = [crew.at.reduce((a, q) => a + q[0], 0) / crew.at.length, crew.at.reduce((a, q) => a + q[1], 0) / crew.at.length];
      if (lifting) {
        const up = Math.max(0, 1 - (on - CARRY.lift * k - t) / CARRY.up); // the part rises with the hands before the feet move
        // a pair takes the part at its ends, a single man steps up to it from the car's side
        const at: [number, number] = men.length > 1 ? [kit[0] + (end[0] - home[0]) * 0.8, kit[1] + (end[1] - home[1]) * 0.62] : [kit[0], kit[1] + Math.sign(kit[1]) * (c.id === "dash" ? 0.55 : c.id === "tank" ? -HEFT.tank.before : -0.5)]; // the dash lies beside the front wheel: from the car's side he stood in the wheel (13 cm), so he takes it from the outside
        if (c.id === "radiator") { at[0] = kit[0] + HEFT.radiator.before; at[1] = kit[1]; } // before its front, his hands at its two sides; from the car's side he stood at its end and it turned a quarter round by itself (F187)
        const since = (t - (on - CARRY.lift * k - CARRY.up)) / CARRY.up;
        const [x, z] = local(s.x, s.z, h, at[0], at[1]), [kx, kz] = local(s.x, s.z, h, kit[0], kit[1]);
        // he stands before it until he takes it, and bends down once: from the stoop of other low work he straightened up between the two
        const alone = isHefted(c.id) && men.length === 1; if (alone && since * CARRY.up < -1000 * DOWN) return { key: `lift:${stand}:${c.id}`, x, z, heading: faceTo(x, z, kx, kz), action: "wait", reach: "waist", op: op.id, progress: prog, target: null, carrying: null };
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
    const { on, k: K } = this.timing(id, op), at = CREWED[id].kit, S = CREW_STEPS, way = Math.hypot(at[0], at[2]), k = K, sum = (q: number) => HANDS.reduce((a, p) => a + S[p] * Math.max(BRISK[p], q), 0) * 1000;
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
    const crew = g.men.filter((m) => !this.pushers.has(m)), j = crew.indexOf(g.men[i]), H = HAUL[id], key = `${stand}:${id}`, unit = this.units.get(stand)?.unit ?? -1, who = this.places(id, crew.length, stand), n = who.indexOf(j), ready = n < 0 && H.ready?.i === j;
    if (n < 0 && !ready) return null;
    const { on, k, start, need, least } = this.crewPlan(id, op), S = CREW_STEPS, slot = ready ? H.men.length : n, car = this.carAt(stand), was = this.lifted.get(key);
    if (was?.unit === unit && was.t < Infinity) return null;
    // each goes when his own way asks for it, not all at once: the nearest stood idle at the motor for up to 10 s. Once he has gone he stays with it
    const m = g.men[i], trip = `${key}:${unit}`;
    if (this.off.get(m) !== trip) {
      const idle = this.bare(g, stand, this.steps.indexOf(g.station) + 1, t); // nothing on the stand to work at: he goes for the part at once
      if (!idle && t < Math.min(on - CARRY.go * k, start - 6000 * k)) return null;
      const a = this.agents.get(m), p = crewSpot(id, slot, car, 0); if (!idle && !this.jump && a && t < start - 1000 * (LEAVE.spare + (Math.hypot(a.x - p.x, a.z - p.z) * LEAVE.round) / LEAVE.pace)) return null;
      this.off.set(m, trip);
    }
    if (t >= start || !this.jump) {
      // as soon as all are at their places they lift it: nobody stands with empty hands beside the part until its planned moment
      const there = (m: number, q: number): boolean => { const w = this.agents.get(crew[m]); if (!w) return true; const p = crewSpot(id, q, car, 0); return Math.hypot(w.x - p.x, w.z - p.z) < 0.05 && !w.moving && Math.abs(wrap(w.heading - p.heading)) < 0.2; };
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
        if (a && !a.moving && Math.hypot(a.x - p.x, a.z - p.z) < 0.05) { phase = "seat"; u = (-(1 - u) * q.ms.move) / q.ms.seat; } // before nought: so long until it goes down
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

  private syncRuns(F: FloorView, t: number): void {
    for (const r of F.rounds) {
      const key = `${r.id}@${r.startT}`;
      if (this.runs.some((q) => q.key === key)) continue;
      if (this.runs.some((q) => q.men.some((m) => r.men.includes(m)))) continue; // still bringing the last truck home
      this.runs.push(this.newRun(key, r, t));
    }
  }
  /** Loading place nearest to the component's stock; an empty truck makes room when all are taken. */
  private freeDock(component: string): number {
    const c = this.comps.findIndex((q) => q.id === component), cols = A.dockCols, home = Math.round(((c + 0.5) / this.comps.length) * cols - 0.5);
    const taken = new Set([...this.runs.filter((q) => (q.leg === 0 && q.s < 4) || q.leg >= q.stops.length).map((q) => q.dock), ...this.parked.map((p) => p.dock)]);
    let dock = -1, cost = Infinity;
    for (let k = 0; k < cols * 2; k++) {
      const q = Math.abs((k % cols) - home) + (k >= cols ? 1.5 : 0) + (taken.has((k + cols) % (2 * cols)) ? 3 : 0); // behind another truck there is no room for the men who load
      if (!taken.has(k) && !AT_POST(k) && q < cost) [dock, cost] = [k, q];
    }
    if (dock < 0 && this.parked.length) dock = this.parked.shift()!.dock;
    return dock < 0 ? home : dock;
  }
  /** The way back to a loading place, from where the truck stands after its last stop. */
  private homeTrack(run: Run): void {
    run.free = run.held = 0;
    const row = A.rows[run.round.row], lane = wx(row.lane), back = wx(row.back), cross = wz(A.crossBackY);
    run.dock = this.freeDock(run.component);
    const [xd, zd] = dockAt(run.dock), last = run.z - 3.4;
    const turn = run.round.row === 0 ? last - 1.6 : (TRUCK_OPENINGS_Z.filter((z) => z < last - 0.8).sort((a, b) => b - a)[0] ?? last - 1.6);
    run.track = new Track([[run.x, run.z], [run.x, run.z - 1.4], [lane, last], [lane, turn], [back, turn], [back, cross], [xd, cross], [xd, zd]], 1.1);
    run.s = 0;
  }
  private newRun(key: string, r: Round, t: number): Run {
    const own = this.parked.findIndex((p) => p.component === r.component);
    let dock = -1, id = "";
    if (own >= 0) ({ dock, id } = this.parked.splice(own, 1)[0]);
    else {
      dock = this.freeDock(r.component);
      id = `truck.${r.component}.${this.truckNo++}`;
    }
    const [xd, zd] = dockAt(dock);
    const row = A.rows[r.row], cross = wz(A.crossY), pocket = wx(row.pocket), lane = wx(row.lane);
    const stops = r.atM.map((m) => wz(A.Y0) - m);
    const pts: P2[] = [[xd, zd], [xd, cross], ...(r.row ? [[pocket, cross], [pocket, cross - 2.4]] as P2[] : [[lane, cross]] as P2[])]; // into the west lane clear of the first column
    const stopIdx: number[] = [];
    stops.forEach((z, j) => {
      const prev = j ? stops[j - 1] : cross;
      if (j === 0 || prev - z > 9) {
        // no point that lies behind him already: with a first stop near the south end he would drive a loop
        const add = (x: number, to: number) => { if (to < pts[pts.length - 1][1] - 0.5) pts.push([x, to]); };
        if (prev - z > 5.5) add(lane, z + 4.2);
        add(pocket, z + (prev - z > 5.5 ? 2.2 : Math.min(1.2, (prev - z) / 3)));
      }
      stopIdx.push(pts.length);
      pts.push([pocket, z]);
      const next = stops[j + 1];
      if (next !== undefined && z - next > 9) pts.push([pocket, z - 1.4], [lane, z - 3.4]);
    });
    const track = new Track(pts, 1.1);
    const S = stopIdx.map((i) => track.at[i]);
    const run: Run = { key, id, component: r.component, round: r, men: r.men, track, stops: S, leg: 0, s: 0, v: 0, rolled: 0, dock, stoodAt: 0, held: 0, free: 0, alone: 0, called: false, load: r.locations.length, x: xd, z: zd, heading: NORTH };
    // opened in the middle of a round: put it where the schedule has it
    if (this.jump || t - r.startT > 6000) {
      if (this.jump) {
        let leg = 0;
        while (leg < S.length && r.dropT[leg] <= t) leg++;
        run.leg = leg;
        run.load = S.length - leg;
        if (leg === S.length) {
          [run.x, run.z] = track.point(track.total);
          this.homeTrack(run);
        }
        const from = leg && leg < S.length ? S[leg - 1] : 0, to = leg < S.length ? S[leg] : run.track.total;
        const t0 = leg ? r.dropT[leg - 1] : r.startT, t1 = leg < S.length ? r.dropT[leg] - this.drop(run) : r.endT;
        const f = Math.max(0, Math.min(1, (t - t0) / Math.max(1, t1 - t0)));
        run.s = leg === 0 ? Math.max(0, to - (Math.max(0, t1 - t) / 1000) * 1.4) : from + (to - from) * f;
        for (let k = 0; k < 40 && run.s > 0.5 && this.runs.some((q) => { const [x, z] = run.track.point(run.s); return Math.hypot(q.x - x, q.z - z) < 3.1; }); k++) run.s = Math.max(0, run.s - 0.5);
        const [x, z] = run.track.point(run.s);
        run.x = x; run.z = z; run.heading = run.s < 0.01 ? NORTH : run.track.heading(run.s, 0.6);
      }
    }
    return run;
  }
  private drop(r: Run): number {
    return this.dropMs[r.component] ?? 6000;
  }

  private moveRuns(t: number, dt: number): void {
    for (const r of this.runs) {
      r.rolled = 0;
      const back = r.leg >= r.stops.length;
      const to = back ? r.track.total : r.stops[r.leg];
      const due = back ? r.round.endT : r.round.dropT[r.leg] - this.drop(r);
      const left = to - r.s;
      if (left > 0.02) {
        r.stoodAt = 0;
        const need = left / Math.max(0.5, (due - t) / 1000);
        let want = Math.min(1.9, Math.max(1.0, need));
        if (r.leg === 0 && (due - t) / 1000 < left / 1.42 + CALL) r.called = true;
        if (r.leg === 0 && r.s < 0.01 && (due - t) / 1000 > left / 1.42 + EASE && dt < 2) want = 0; // still loading
        want = Math.min(want, Math.max(0.12, left * 1.1));
        if (want > 0 && r.s >= r.free) {
          const way = this.blocked(r);
          if (way) want = 0;
          // men who stand in each other's way sort it out: after some seconds the first squeezes past
          if (way !== "wait") r.held = 0;
          else if ((r.held += dt) > 6 + 6 * num(r.men[0])) { r.held = 0; r.free = r.s + 3.2; }
        }
        // it stands until the man who pushes it is back at the bar; the next way takes what is left of the time (cars, D259)
        if (r.v < 0.05 && want > 0 && dt < 2 && !this.atBar(r)) { if ((r.alone += dt) < ALONE) want = 0; } else r.alone = 0;
        r.v += Math.max(-4 * dt, Math.min(1.6 * dt, want - r.v));
        const d = Math.min(left, r.v * dt);
        r.s += d;
        r.rolled = d;
        const [x, z] = r.track.point(r.s);
        r.x = x; r.z = z;
        r.heading = turnTo(r.heading, r.leg >= r.stops.length && left < 1.5 ? NORTH : r.track.heading(r.s, 0.55), 2.2 * Math.max(dt, d / 0.8));
      } else {
        r.v = 0;
        if (back) {
          r.leg = r.stops.length + 1;
        } else {
          if (!r.stoodAt) r.stoodAt = t;
          if (t >= r.round.dropT[r.leg] && t - r.stoodAt > 2500) {
            r.leg++;
            r.load--;
            if (r.leg === r.stops.length) this.homeTrack(r);
          }
        }
      }
    }
    for (const r of this.runs) if (r.leg > r.stops.length) this.parked.push({ id: r.id, component: r.component, dock: r.dock });
    this.runs = this.runs.filter((r) => r.leg <= r.stops.length);
    if (this.view) this.syncRuns(this.view.floor!, t);
  }
  /** Is the man who pushes it at his place behind it? */
  private atBar(r: Run): boolean {
    const m = this.agents.get(r.men[0]), [x, z] = this.behind(r, 0).at;
    return !m || Math.hypot(m.x - x, m.z - z) < 0.06;
  }
  /** Place of man i behind the truck: where it has gone, not where its tail swings. */
  private behind(r: Run, i: number): { at: P2; trail: boolean } {
    const far = TRUCK.half + 0.7 + (FILE0 + (FILE - FILE0) * Math.min(1, r.s / 4)) * i, trail = r.s > far + 0.05 && r.track ? r.track.point(r.s - far) : null;
    return { at: trail ?? local(r.x, r.z, r.heading, -far, 0), trail: trail !== null };
  }
  /** Something stands or rolls in the way just ahead. */
  private blocked(r: Run): false | "turn" | "wait" {
    const fx = Math.sin(r.heading), fz = Math.cos(r.heading);
    const hit = (x: number, z: number, along: number, side: number, vx: number, vz: number): boolean => {
      const dx = x - r.x, dz = z - r.z, f = dx * fx + dz * fz, l = Math.abs(dx * fz - dz * fx);
      if (f <= 0.15 || f > along || l > side) return false;
      return vx * fx + vz * fz > -0.4 || f < along * 0.8;
    };
    for (const q of this.runs) {
      if (q === r || (q.leg === 0 && q.s < 0.01)) continue;
      if (hit(q.x, q.z, 2.75, 0.7, Math.sin(q.heading) * q.v, Math.cos(q.heading) * q.v)) {
        const opposite = Math.cos(q.heading - r.heading) < -0.5;
        if (opposite && r.key < q.key) continue; // one of two that meet goes first
        const mutual = !opposite && this.sees(q, r) && r.key < q.key;
        if (!mutual) return q.stoodAt > 0 || q.v > 0.05 ? "turn" : "wait"; // unloading or under way: it will go on by itself
      }
    }
    for (const c of this.leaving) if (c.outside === 0 && hit(c.x, c.z, 3.6, 1.25, Math.sin(c.heading) * c.v, Math.cos(c.heading) * c.v)) return c.v > 0.05 ? "turn" : "wait";
    return false;
  }
  private sees(q: Run, r: Run): boolean {
    const dx = r.x - q.x, dz = r.z - q.z, fx = Math.sin(q.heading), fz = Math.cos(q.heading);
    const f = dx * fx + dz * fz;
    return f > 0.15 && f < 2.75 + (Math.cos(q.heading - r.heading) > 0.5 ? FILE * (r.men.length - 1) : 0) && Math.abs(dx * fz - dz * fx) < 0.7;
  }

  private carrierGoal(r: Run, i: number, t: number): Goal {
    const n = r.men.length;
    const at = (a: number, l: number): P2 => local(r.x, r.z, r.heading, a, l);
    const base = { op: "chassis.A.carriers", progress: -1, reach: "waist" as const };
    if (r.leg === 0 && r.s < 0.01 && !r.called) {
      // loading: at an end of the truck, both hands on the load. Between two trucks a load up to 1.6 m wide leaves no room for a man, and the simulation has no
      // moment at which one part goes from the stock to the truck: nothing is shown in their hands that comes from nowhere (D259). Row 1 has the stock behind it
      const [back, front] = LOAD_ENDS[r.component] ?? [-0.99, 0.85], end = r.dock >= A.dockCols || i >= 2 ? 1 : -1, l = (i % 2 ? 1 : -1) * 0.42, edge = end > 0 ? front : back;
      const [x, z] = at(edge + end * 0.42, l), [tx, tz] = at(edge - end * 0.04, l * 0.7);
      return { ...base, key: `load:${r.key}`, x, z, heading: faceTo(x, z, tx, tz), action: "work", target: [tx, 0.9, tz], carrying: null };
    }
    const standing = r.leg < r.stops.length && r.stops[r.leg] - r.s < 0.03 && r.stoodAt > 0;
    if (standing) {
      const stand = r.round.locations[r.leg], s = standAt(stand), h = standHeading(s.row);
      const k = KIT_AT[r.component] ?? [2.2, 1.15, 0];
      const D = Math.min(this.drop(r), r.round.dropT[r.leg] - r.stoodAt), ph = (t - r.stoodAt) / Math.max(2500, D);
      const helper = n > 2 ? true : i === 0 || r.component === "frame" || r.component === "rear_axle";
      if (helper && ph < 0.62) {
        if (ph < 0.22) {
          const [x, z] = at(i % 2 ? 0.35 : -0.35, 0.68 * sideOf(r, s.x));
          return { ...base, key: `grab:${r.key}:${r.leg}`, x, z, heading: faceTo(x, z, r.x, r.z), action: "work", target: [r.x, 0.6, r.z], carrying: null, track: true };
        }
        const spread = n > 2 || r.component === "frame" ? (i % 2 ? 0.34 : -0.34) : 0;
        const [x, z] = local(s.x, s.z, h, k[0] + 0.42 + (i >= 2 ? 0.3 : 0), k[1] + spread), [tx, tz] = local(s.x, s.z, h, k[0], k[1]);
        return { ...base, key: `put:${r.key}:${r.leg}`, x, z, heading: faceTo(x, z, tx, tz), action: "work", reach: "floor", target: [tx, 0.2, tz], carrying: r.component, max: 2, via: [] };
      }
    }
    // one man at the bar behind the truck, which is 0.58 m wide (cars, plant.py): two do not fit side by side. The others come after him in single file: beside
    // the truck they would walk through piers, shafts and the men who wait along the columns. They go where the truck has gone, not where its tail swings
    const push = i === 0, { at: [x, z], trail } = this.behind(r, i);
    return { ...base, key: `push:${r.key}:${standing ? r.leg : "go"}`, x, z, heading: trail ? faceTo(x, z, r.x, r.z) : r.heading, action: standing ? "wait" : push ? "push_truck" : "walk", going: push ? "push_truck" : "walk", target: null, carrying: null, track: true, max: 2, pace: r.v };
  }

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
        const c = Math.hypot(m.x - s.x, m.z - s.z);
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
          if (c.track.stops.length && this.leaving.some((o) => o !== c && o.s >= 0.3 && o.outside === 0 && !freeFor(c.track, o.track, o.s))) want = 0;
        }
        for (const r of this.runs) {
          const dx = r.x - c.x, dz = r.z - c.z, fx = Math.sin(c.heading), fz = Math.cos(c.heading), f = dx * fx + dz * fz, l = Math.abs(dx * fz - dz * fx);
          if (f > 0.2 && f < 3.4 && l < 1.2 && (r.v > 0.05 || c.waited < 12)) want = 0;
        }
      }
      const stop = c.track.stops.find((q) => q > c.s + 0.005); // he brakes where he changes to going back, and on again
      if (stop !== undefined) want = Math.min(want, 0.05 + Math.sqrt(1.2 * (stop - c.s))); if (c.track.at(c.s + 0.02).back) want = Math.min(want, 0.6);
      if (want === 0) c.waited += dt;
      else c.waited = Math.max(0, c.waited - dt * 0.2);
      c.v += Math.max(-2 * dt, Math.min(0.7 * dt, want - c.v));
      const d = Math.min(c.track.total - c.s, c.v * dt, stop === undefined ? Infinity : stop - c.s + 0.006), p = c.track.at(c.s + d);
      c.s += d; c.rolled += p.back ? -d : d;
      c.x = p.x; c.z = p.z; c.heading = p.heading; c.steer = p.steer;
      if (c.outside === 0 && c.x > HALL.door.x + 2.5) {
        c.outside = 1;
      }
    }
    this.leaving = this.leaving.filter((c) => c.s < c.track.total - 0.05).slice(0, 40);
  }

  // ------------------------------------------------------------------ frame

  /** t: simulated ms now; dt: simulated seconds since the last frame. `seen`: false for a step on the way to the picture, of which nothing is written down. */
  frame(t: number, dt: number, seen = true): void {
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
      this.moveRuns(t, dt);
      for (const c of this.leaving) c.rolled = 0;
      for (let left = dt; left > 1e-9; left -= 0.5) this.moveLeaving(Math.min(0.5, left));
    }
    const goals = new Map<string, Goal>();
    for (const [k, q] of this.lifted) if (q.t === Infinity && t > q.endT + OWED) { this.alone.push(`${q.unit}:${q.id}`); Object.assign(q, { t: q.endT, on: q.endT }); } else if (t > Math.max(q.on, q.endT) + 60000 /* not before its operation is over: else they would fetch the same part again */ || this.units.get(q.stand)?.unit !== q.unit) this.lifted.delete(k);
    for (const g of F.gangs) g.men.forEach((m, i) => goals.set(m, this.carry(m, t) ?? this.owed(g, i, t) ?? this.gangGoal(g, i, t)));
    for (const [m, p] of this.pushers) {
      const c = this.leaving.find((l) => l.unit === p.unit), s = standAt(p.stand);
      const x = c?.x ?? s.x, z = c?.z ?? s.z, h = c?.heading ?? standHeading(s.row), i = [...this.pushers.keys()].filter((k) => this.pushers.get(k)!.unit === p.unit).indexOf(m);
      const rolling = !!c && c.s > 0.02;
      const slot = i ? 1 : 0, P = PUSH[slot], a = this.agents.get(m)!, last = F.gangs.find((g) => g.location === p.stand && g.state === "working"), off = !c && last && (last.endT ?? Infinity) - t > STEP_IN ? ASIDE : 0, spots = (i ? [[-off, 0], [-off, 0.5], [-off, -0.5], [-off / 2, 0], [0, 0]] : [[0, Math.sign(P.x) * off], [-off, Math.sign(P.x) * off], [0, 0]]).map(([da, dl]) => local(x, z, h, P.z + da, P.x + dl)), [gx, gz] = spots.find(([p, q]) => !COLUMN_BOXES.some((b) => p > b.x0 - 0.27 && p < b.x1 + 0.27 && q > b.z0 - 0.27 && q < b.z1 + 0.27)) ?? spots[spots.length - 1]; /* not into the pail or the coat at the pier */ // one steers at the car's left and pushes, one pushes behind (handling.ts)
      // he takes hold when the car is done and he stands at his place, and lets go only at the end of the way
      if (this.jump) p.hold = c ? t - REACH - GRIP : undefined;
      else if (c && p.hold === undefined && a.goal?.key === `out:${p.unit}` && !a.moving && a.left < 0.05) p.hold = t;
      const held = p.hold === undefined ? -1 : t - p.hold, W = c ? (c.track.total / 1.3) * 1000 : 1;
      const [phase, u, ms] = rolling ? (["move", c.s / c.track.total, W] as const) : held < REACH ? (["reach", held / REACH, REACH] as const) : (["grip", Math.min(1, (held - REACH) / GRIP), GRIP] as const);
      const handling: Handling | null = held < 0 ? null : { part: "car", at: "", slot, crew: 2, phase, u, ms, carId: p.unit };
      goals.set(m, { handling, key: `out:${p.unit}`, x: gx, z: gz, heading: h + P.turn, action: rolling ? "push_truck" : "wait", going: rolling && Math.hypot(this.agents.get(m)!.x - gx, this.agents.get(m)!.z - gz) < 0.8 ? "push_truck" : "walk", reach: "waist", op: "chassis.A.op05.work", progress: -1, target: null, carrying: null, track: rolling, led: rolling, fixed: rolling && p.hold !== undefined && Math.hypot(a.x - gx, a.z - gz) < 0.3, pace: rolling ? c.v : undefined, max: rolling ? 2 : 1.8 });
    }
    for (const r of this.runs) r.men.forEach((m, i) => goals.set(m, this.carrierGoal(r, i, t)));
    let free = 0;
    for (const c of F.carriers) {
      this.agents.get(c.worker)!.pose.brings = true;
      if (goals.has(c.worker)) continue;
      const k = free++;
      goals.set(c.worker, { key: `free:${k}`, x: wx(746.5 + (k % 40) * 1.8), z: wz(116.4) - Math.floor(k / 40) * 0.6, heading: num(c.worker) * 6 - 3, action: "wait", reach: "waist", op: null, progress: -1, target: null, carrying: null });
    }

    if (this.jump) this.beside.clear();
    apart(this.men, goals, this.boxes, this.beside);
    const x0 = this.men.map((a) => a.x), z0 = this.men.map((a) => a.z);
    for (const a of this.men) {
      const g = goals.get(a.id);
      if (!g) continue;
      if (this.jump) a.place(g);
      else if (g.fixed) { // his place is the part's; the last centimetres to it go into the reach
        const x = a.x, z = a.z; a.fix(g, dt); a.inside = true; /* he may stand between the wheels: afterwards he walks out, he is not thrown out */ a.moving = dt > 0 && Math.hypot(a.x - x, a.z - z) / dt > 0.22;
      }
      else a.step(g, t, dt, (p, q) => { const out = a.inside ? this.outOf(p, q) : []; a.own = out.length > 0; return [...out, ...wayBack(out[out.length - 1] ?? p, q, num(a.id) * 2 - 1)]; });
    }
    this.buildCars(t);
    if (!this.jump && dt > 0 && dt < 1) separate(this.men, this.boxes, dt, this.guest);
    this.men.forEach((a, i) => {
      if (this.jump && a.placed && !a.goal?.fixed) for (const b of boxesFor(a, this.boxes)) pushOut(a, [b], 0.2);
      if (seen) a.write(dt > 0 && !this.jump ? Math.hypot(a.x - x0[i], a.z - z0[i]) / dt : 0);
    });
    if (seen) { this.buildPiles(t); this.buildTrucks(); }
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
      const far = Math.hypot(q[0] - c.x, q[1] - c.z) < 2.6 ? 1.15 : -Math.sin(h) * side < 0 ? A.gapFromCar : A.pitchFt * FT - A.gapFromCar;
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
  /** What stands in front of a car now, for whoever follows it (need.ts); null when it is not here. Reads only. `fresh`: the men have just been put in their places after a jump of the clock, and what they carried before it is not known: heavy parts then count as on from their planned moment. */
  about(unit: number, t: number, fresh = false): Need | null {
    const F = this.view?.floor; if (!F) return null;
    const gone = this.leaving.find((c) => c.unit === unit), who = (l: string[]): string[] => l.filter((m) => this.agents.has(m)), mid = (l: string[], y = 0.8): [number, number, number] => { const a = l.map((m) => this.agents.get(m)!); return [a.reduce((q, m) => q + m.x, 0) / a.length, y, a.reduce((q, m) => q + m.z, 0) / a.length]; };
    const base = { unit, year: "1913" as const, y: 0, op: 0, missing: null, bring: [] as string[] };
    if (gone) return { ...base, x: gone.x, z: gone.z, heading: gone.heading, crew: "none", size: 0, part: "out", at: [gone.x, 0.7, gone.z], place: "hands", fit: who(gone.men), going: gone.s > 0.02, out: gone.x > HALL.door.x + 2.5 && Math.hypot(gone.x - HALL.door.x, gone.z - HALL.door.z) > OUTSIDE ? "parked" : gone.s > 0.02 ? "rolls" : gone.men.some((m) => this.pushers.get(m)?.hold !== undefined) ? "hands" : gone.men.length ? "comes" : "waits", ...(gone.s > 0.02 && Math.abs(gone.v) < 0.02 ? { halts: true as const } : {}), soon: gone.men.length ? (gone.s > 0.02 ? 0 : Math.max(...who(gone.men).map((m) => comesIn(this.agents.get(m)!, gone)), 0)) : null };
    let stand = -1; for (const [k, u] of this.units) if (u.unit === unit) stand = k; if (stand < 0) return null;
    const car = this.carAt(stand), L = F.locations[stand], r = this.running(stand, t), g = L.gang ? this.gangs.get(L.gang) : undefined, here = { ...base, x: car.x, z: car.z, heading: car.heading };
    // what is in a group's hands, or still owed after its operation, comes before everything else
    for (const c of this.comps) {
      const q = this.lifted.get(`${stand}:${c.id}`); if (!q || q.unit !== unit || t >= q.on || (fresh && t >= this.timing(q.id, q).on)) continue;
      const owed = q.t === Infinity, G = this.gangs.get(q.gang), l = who(owed ? this.places(q.id, G?.men.length ?? 0, stand).map((j) => G?.men[j] ?? "") : q.men);
      return { ...here, crew: "works", size: G?.men.length ?? l.length, part: PART(c.id), at: owed || !this.offFloor(q, t) || !l.length ? this.kitAt(stand, c.id) : mid(l), place: owed || t < q.t + q.ms.reach ? "floor" : "hands", bring: owed ? [] : l, fit: l, going: !owed && t >= q.t + q.ms.reach /* not before their hands are on it (F125) */, soon: 0 };
    }
    const at = r ? r.step : L.nextStep ? this.steps.indexOf(L.nextStep) : -1; if (at < 0) return null;
    const on = r ? this.fitted(stand, r, t) : [], done = (id: string): boolean => (id === "wheels" ? ["wheel_fl", "wheel_fr", "wheel_rl", "wheel_rr"].every((w) => on.includes(w)) : on.includes(id) || (fresh && !!r && this.byGroup(id, r.men) && t >= this.timing(id, r).on)), of = (s: number) => this.comps.filter((c) => this.steps.indexOf(c.step) === s).sort((a, b) => KIT_USED_AT[a.id] - KIT_USED_AT[b.id] || 0);
    const left = of(at).filter((c) => !r || !done(c.id)), step = left.length || !r ? at : at + 1, now = step === at, list = now ? left : of(step), next = list[0];
    // water and gasoline are counted as in soon after the last operation has begun, but its men go on to its end: only then is the car finished (F125)
    if (!next && r) return { ...here, crew: "works", size: r.men, part: "fluids", at: this.kitAt(stand, "fluids"), place: "floor", fit: [], going: true, finish: true, soon: (r.endT - t) / 1000 };
    if (!next) return { ...here, crew: "none", size: 0, part: "out", out: [...this.pushers.values()].some((p) => p.unit === unit) ? "comes" : "waits", at: [car.x, 0.7, car.z], place: "floor", fit: who([...this.pushers].filter(([, p]) => p.unit === unit).map(([m]) => m)), going: false, soon: (() => { const l = who([...this.pushers].filter(([, p]) => p.unit === unit).map(([m]) => m)); return l.length ? Math.max(...l.map((m) => comesIn(this.agents.get(m)!, car))) : null; })() };
    const have = this.kits.get(stand), gang = now ? g : undefined, waits = !!gang && gang.state === "waiting_part", lack = waits ? list.find((c) => !have?.has(c.id)) : undefined, part = lack ?? next;
    const crew: Need["crew"] = r ? "works" : !gang ? "none" : gang.state === "walking" ? "coming" : "here", men = gang ? gang.men.filter((m) => !this.pushers.has(m)) : [];
    let fit: string[] = [], soon: number | null = null, going = false, hold: string[] = [];
    if (gang) {
      const id = next.id, op = r ?? null, n = gang.men.length;
      fit = who(id === "wheels" ? gang.men.slice(0, 2) : this.byGroup(id, n) ? this.places(id, men.length, stand).map((j) => men[j]).filter(Boolean) : CREW[id] ? bringers(id, n).map((i) => gang.men[i]).filter(Boolean) : id === "small_parts" ? gang.men.slice(0, 1) : []);
      if (op && id === "wheels") { soon = 0; hold = fit.filter((m) => /^wheel/.test(this.agents.get(m)?.pose.handling?.part ?? "")); going = hold.length > 0 || on.some((w) => w.startsWith("wheel_")); }
      else if (op) {
        const { on: due, k } = this.timing(id, op);
        if (this.byGroup(id, n)) soon = Math.max(0, (this.crewPlan(id, op).start - t) / 1000);
        else { const S = KIT_STEPS, take = inOne(id) ? due - 1000 * k * (S.reach + S.grip + S.lift + S.move + S.seat) : CREW[id] ? due - CARRY.lift * k - CARRY.up : due; soon = Math.max(0, (take - t) / 1000); hold = t >= take ? fit.filter((m) => { const a = this.agents.get(m), p = a?.goal, h = p?.handling; if (!a || Math.hypot(a.x - car.x, a.z - car.z) > 3.5) return false; /* he may be late, and still on his way */ return fresh || p?.carrying === id || (h?.part === id && h.phase !== "reach"); }) : []; going = hold.length > 0; }
      } else if (!lack && (step < WHEELS || next.id === "fluids") && gang.endT && list.every((c) => have?.has(c.id))) soon = Math.max(0, (gang.endT - t) / 1000); // these begin with the operation
    }
    if (/axle/.test(next.id)) fit = who(list.flatMap((c) => this.places(c.id, gang?.men.length ?? 0, stand)).map((j) => gang?.men[j] ?? "")); // both axles come at the same time
    const base2 = { ...here, crew, size: r?.men ?? gang?.men.length ?? 0, part: PART(next.id), missing: (lack?.id as PartId | undefined) ?? null, ...(lack && { there: men.filter((m) => { const a = this.agents.get(m); return !!a && !a.moving && Math.hypot(a.x - car.x, a.z - car.z) < AT_CAR; }).length }), fit, going, soon };
    if (hold.length) return { ...base2, at: mid(hold), place: "hands", bring: hold };
    if (have?.has(part.id)) return { ...base2, at: this.kitAt(stand, part.id), place: "floor" };
    // on a truck for this stand, or asked for by one that is not under way yet
    const run = this.runs.find((q) => q.component === part.id && q.round.locations.indexOf(stand) >= q.leg && q.leg < q.stops.length), round = F.rounds.find((q) => q.component === part.id && q.locations.includes(stand) && q.dropT[q.locations.indexOf(stand)] > t);
    if (run) return { ...base2, at: [run.x, 0.8, run.z], place: run.leg > 0 || run.s > 0.01 ? "truck" : "loading", bring: who(run.men) };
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
    const out: CarPose[] = [], boxes: Box[] = [];
    for (const [stand, u] of this.units) {
      const s = standAt(stand), h = standHeading(s.row);
      const hidden = this.leaving.some((c) => c.stand === stand && c.s < 3.2);
      if (hidden) continue; // the finished car is still rolling off this stand
      const r = this.running(stand, t);
      // the operation is over and its last part still in their hands: on the car is what was there before and what they have let go of
      const late = r ? [] : this.comps.map((c) => this.inHands(stand, c.id, t)).filter((q) => q !== null), step = late.length ? this.comps.find((c) => c.id === late[0].id)!.step : null;
      const have = r ? this.fitted(stand, r, t) : step ? this.comps.filter((c) => c.step === step && !late.some((q) => q.id === c.id)).map((c) => c.id) : [];
      out.push({ id: u.unit, x: s.x, y: 0, z: s.z, heading: h, stage: late.length ? late[0].stage : u.stage, rolled: 0, fitted: have, work: r ? { op: r.op, progress: r.progress } : null });
      boxes.push(...carBoxes(s.x, s.z, s.dir));
    }
    for (const c of this.leaving) out.push({ id: c.unit, x: c.x, y: 0, z: c.z, heading: c.heading, stage: "driven_off", rolled: c.rolled, steer: c.steer });
    boxes.push(...COLUMN_BOXES);
    this.cars = out;
    this.boxes = boxes;
  }

  private buildPiles(t: number): void {
    const out: PilePose[] = [];
    const F = this.view!.floor!;
    for (const L of F.locations) {
      const have = this.kits.get(L.index);
      if (!have || have.size === 0) continue;
      const s = standAt(L.index), h = standHeading(s.row);
      const due = L.nextStep ? this.steps.indexOf(L.nextStep) : 0;
      const r = this.running(L.index, t);
      for (const c of this.comps) {
        if (!have.has(c.id) || this.lifted.has(`${L.index}:${c.id}`)) continue;
        const step = this.steps.indexOf(c.step);
        if (step < due) continue;
        if (r && step === r.step && c.id !== "wheels" /* those that are taken are left out where the kit is drawn (cars/plant.ts) */) {
          // off the floor when its crew lifts it; without a crew when it is on the car
          const crew = bringers(c.id, r.men).length > 0, q = this.timing(c.id, r);
          if (t >= q.on && !this.byGroup(c.id, r.men)) continue;
          if (crew && !(HAUL[c.id] && r.men >= Math.min(2, HAUL[c.id].men.length)) && t >= q.on - (inOne(c.id) ? 1000 * q.k * (KIT_STEPS.lift + KIT_STEPS.move + KIT_STEPS.seat) : CARRY.lift * q.k + CARRY.up)) continue;
        }
        const k = KIT_AT[c.id] ?? [2.2, 1.15, 0], [x, z] = local(s.x, s.z, h, ...pileAt(c.id, this.carAt(L.index)));
        out.push({ id: `kit.${L.index}.${c.id}`, x, y: 0, z, heading: h + k[2], part: c.id, count: 1, capacity: 1 });
      }
    }
    for (const q of this.lifted.values()) if (!this.offFloor(q, t)) { // in their hands, but still on the floor
      const s = standAt(q.stand), h = standHeading(s.row), k = KIT_AT[q.id], [x, z] = local(s.x, s.z, h, ...pileAt(q.id, this.carAt(q.stand)));
      out.push({ id: `kit.${q.stand}.${q.id}`, x, y: 0, z, heading: h + k[2], part: q.id, count: 1, capacity: 1 });
    }
    // stock behind the docks: the source of the truck rounds has no level in the simulation (always full, estimate)
    this.comps.forEach((c, i) => {
      const X = A.dockX[0] + ((i + 0.5) / this.comps.length) * (A.dockX[1] - A.dockX[0]);
      out.push({ id: `dock.${c.id}`, x: wx(X), y: 0, z: wz(A.dockStockY), heading: NORTH, part: c.id, count: c.truckLoad * 3, capacity: c.truckLoad * 3 });
    });
    this.piles = out;
  }
  private buildTrucks(): void {
    const out: TruckPose[] = [];
    for (const r of this.runs) out.push({ id: r.id, x: r.x, y: 0, z: r.z, heading: r.heading, component: r.component, load: r.load, rolled: r.rolled });
    for (const p of this.parked) {
      const [x, z] = dockAt(p.dock);
      out.push({ id: p.id, x, y: 0, z, heading: NORTH, component: p.component, load: 0, rolled: 0 });
    }
    this.trucks = out;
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
/** +1 when the stand lies to the left of the truck, -1 to the right. */
const sideOf = (r: Run, standX: number): 1 | -1 => (Math.cos(r.heading) * (standX - r.x) >= 0 ? 1 : -1); // left of forward is (cos h, -sin h)
/** Rear and front end of truck and load (m from the truck's middle), where they reach beyond the truck's own -0.99 and 0.85. From the models of the loads (cars/plant.ts). */
/** What one man has in both hands by a table of its own; the seconds of the phases are the same for both (kit.ts, muffle.ts). */
const inOne = (id: string): id is "dash" | "muffler" => id === "dash" || id === "muffler";
const LOAD_ENDS: Record<string, readonly [number, number]> = { frame: [-0.99, 1.86], rear_axle: [-0.99, 0.96], wheels: [-0.99, 0.93], dash: [-1.42, 1.54], muffler: [-1.02, 1.02] };
/** The rear row of trucks is level with the last columns: there is no room for the men between truck and column. */
const AT_POST = (k: number): boolean => { const [x, z] = dockAt(k); return COLUMN_X.some((c) => Math.abs(c - x) < 1.13 && COLUMN_Z.some((d) => Math.abs(d - z) < 1.6)); };
export function dockAt(k: number): P2 {
  const cols = A.dockCols, X = A.dockX[0] + ((k % cols) + 0.5) * ((A.dockX[1] - A.dockX[0]) / cols);
  return [wx(X), wz(A.dockY[k >= cols ? 1 : 0])];
}
/** Where a man's legs pass at the side of a car, ahead of its middle (m): between bracket and wheel, between the brackets of the running board, behind them. From the model's parts. */
const GAPS = [[0.35, 0.66], [-0.36, -0.12], [-0.72, -0.72]] as const;
/** What a man cannot stand in: frame with motor, and the four wheels (cars stand crosswise, so x is their length). */
export function carBoxes(x: number, z: number, dir: 1 | -1): Box[] {
  const box = (a0: number, a1: number, l0: number, l1: number): Box => ({ x0: Math.min(x + dir * a0, x + dir * a1), x1: Math.max(x + dir * a0, x + dir * a1), z0: z + l0, z1: z + l1 });
  const { axle: q, wheelR: r, wheelIn: i, hub: o } = CAR;
  return [box(-CAR.rear + 0.1, CAR.front, -CAR.frameHalf, CAR.frameHalf), box(q - r, q + r, i, o), box(q - r, q + r, -o, -i), box(-q - r, -q + r, i, o), box(-q - r, -q + r, -o, -i)];
}
