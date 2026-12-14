// Mutable simulation state. Plain JSON data only (no Map, Set, class instances or closures)
// so that snapshot() is a deep copy, restore() is exact and stateHash() is well defined.

import type { QueueState } from "../engine/queue";
import type { RngState } from "../engine/prng";
import type { Command } from "../types";
import type { BufferDef, StationDef, TransportDef } from "./types";

/** Phases of a job holder (team station or bench worker). Index = accounting slot. */
export const PHASES = ["work", "done", "idle", "wait_part", "rest"] as const;
export type Phase = (typeof PHASES)[number];
// work: operating on a unit; done: finished but the unit cannot move on (blocked);
// idle: no unit to work on (starved); wait_part: unit or slot present but a part is missing;
// rest: personal allowance taken while work was waiting.
export const NPH = PHASES.length;
export const PH_INDEX: Record<Phase, number> = { work: 0, done: 1, idle: 2, wait_part: 3, rest: 4 };
/** Stride of one station log entry: [t, cum x NPH, counts x NPH]. */
export const LOG_STRIDE = 1 + 2 * NPH;

export interface Job {
  unit: number; // -1 = none
  opIdx: number;
  jobStart: number;
  opStart: number;
  opEnd: number;
  token: number; // invalidates scheduled op/rest events when bumped
  phase: Phase;
  restOwed: number; // ms of personal allowance not yet taken
  waitSince: number;
}

export interface StationRt {
  workers: number[]; // worker indices assigned
  target: number; // requested headcount
  job: Job; // team stations; unused for bench stations (each worker has its own job)
  queue: number[]; // paced_chain: units in the work zone not yet started; repair: units waiting
  stopFor: number[]; // paced_chain line_stop: units for which this station holds the chain
  lastT: number;
  counts: number[]; // workers per phase
  cum: number[]; // worker-ms per phase since t = 0
  log: number[]; // flat entries of LOG_STRIDE
  /**
   * Jobs done, one entry per distinct time (flat, DONE_LOG_STRIDE):
   * [t, jobs before t, job ms before t, jobs at t, job ms at t, ms of the last job at t].
   */
  done: number[];
}

export const DONE_LOG_STRIDE = 6;

export interface WorkerRt {
  id: string;
  st: number; // station index, -1 = reserve pool
  job: Job; // bench workers only
  leaving: boolean;
}

export interface UnitRt {
  id: number;
  ln: number; // transport (line) index
  cr: number; // created
  st: number; // boundary start
  en: number; // boundary end
  co: number; // completed (left the line)
  rep: number; // worker-ms of incomplete work passed on for repair
  inc: number; // incomplete operations
  rv: number; // routing version at creation (geo.routes index): which operations it gets at which station
  /** Last stage of completeness reached (index into model.milestones); absent until the first (sim v0.6). */
  sg?: number;
  /** stationary_gang floor (sim v0.6): location index the unit is built at; absent elsewhere. */
  loc?: number;
}

/** A fixed assembly location of a stationary_gang floor (sim v0.6). */
export interface FloorLoc {
  u: number; // unit being built here, -1 = none (cleared, waiting for the first step)
  stage: number; // next step to do here (index into the floor's stations); 0 when cleared
  gang: number; // gang assigned to the next step (walking there, waiting or working), -1 = none
  kits: number[]; // per step: carrier trips delivered for the unit now here (or the next one when cleared)
}

/** Gang phases: walk = going to a location (counted as work in the station log, and logged apart). */
export type GangPhase = "idle" | "walk" | "wait_part" | "work" | "rest";

export interface GangRt {
  st: number; // station (step) index
  men: number[]; // worker indices
  home: number; // row the gang serves, -1 = every row
  row: number; // row it is at (or walking to)
  x: number; // metres along the row it is at (or walking to)
  fromRow: number; // walking: where it started
  fromX: number;
  loc: number; // location it is assigned to, -1 = none
  phase: GangPhase;
  token: number; // invalidates scheduled gang events when bumped
  t0: number; // phase start (walk, work, rest)
  t1: number; // scheduled end of walk, work or rest
  jobStart: number;
  restOwed: number;
  waitSince: number;
}

export interface CarrierRt {
  w: number; // worker index, -1 = slot unused (the man left the floor)
  round: number; // truck round he is on (index into FloorRt.rounds), -1 = free at the source
}

/** A truck round (v0.6.1): loads at the source, drops one unit at each location of `locs` in order, returns. */
export interface RoundRt {
  c: number; // component index (FloorDef.comps)
  row: number;
  men: number[]; // carrier indices (FloorRt.carriers)
  locs: number[]; // locations served, in drop order
  dropT: number[]; // drop time at each
  t0: number; // start (loading begins)
  t1: number; // back at the source
}

export interface FloorRt {
  tr: number; // transport index
  locs: FloorLoc[];
  gangs: GangRt[]; // a gang with no men was dissolved (setWorkers); its slot is kept so indices and ids stay stable
  /** Per component and row (index c x rows + row): calls not yet loaded on a truck, FIFO, flat [location, call time]. */
  dem: number[][];
  carriers: CarrierRt[];
  rounds: (RoundRt | null)[]; // slots reused when a round ends
  /** Steps (station indices) whose gangs are re-formed at their next free moment (setWorkers). */
  reform: number[];
  /** Per step (floor order): flat [t, cumulative walking man-ms, men walking]. */
  walk: number[][];
}

export interface Trig {
  o: number; // odometer position (m) at which it fires
  k: "slot" | "zin" | "zend" | "zout" | "exit";
  u: number;
  s: number;
  q: number;
}

export interface ChainRt {
  speed: number; // m/s
  running: boolean;
  reasons: string[]; // line_stop holds, "<station>:<unit>"
  odo0: number; // odometer (m) at t0
  t0: number;
  gen: number;
  trig: Trig[]; // sorted by (o, q)
  trigSeq: number;
  units: number[];
  /** Units at the end of the chain held for a place in the line-exit buffer (FIFO; still in `units`); reasons "exit:<unit>". */
  held: number[];
  // Cumulative counters for the KPI window (read through `log`, never reset):
  stoppedMs: number; // time stopped by line_stop holds (closed intervals only; open one added from t0)
  stops: number; // line_stop holds that stopped a running chain
  follows: number; // op.follow events (man follows the unit past his zone)
  incompletes: number; // op.incomplete events on this line
  log: number[]; // flat entries of CHAIN_LOG_STRIDE: [t, stoppedMs, stops, follows, incompletes, stopped 0/1]
}

export const CHAIN_LOG_STRIDE = 6;

export interface BufferRt {
  level: number; // parts buffers
  items: number[]; // wip buffers (unit ids, FIFO)
  cap: number;
  waiters: string[]; // holders waiting for this buffer (parts: a missing part; line exit: a place, "s<i>" stations)
  arrived: number;
  consumed: number; // parts taken by stations or the line entry; line exit: taken away by its removal
  returned: number; // parts stock above a capacity lowered by setBufferCapacity, sent back (sim v0.5)
  /**
   * Parts buffers (sim v0.5), for the KPI window: flat entries of BUF_LOG_STRIDE,
   * [t, level x ms, level, waiting x ms, waiting, arrived, consumed, ms empty, ms full, cap,
   *  lowest level, highest level], integrals and extremes since t = 0 (extremes over levels in
   * force for a positive time, and the entry's own). waiting = holders listed as waiting for it
   * (line exit: plus chain units held at the exit). WIP buffers keep no log.
   */
  log: number[];
}

export const BUF_LOG_STRIDE = 12;

export interface SupplyRt {
  intervalMs: number;
  batch: number;
  gen: number;
  refused: number; // delivered quantity that did not fit (never entered the buffer)
  reorderPoint: number; // reorder supplies
  delayMs: number; // reorder supplies
  onOrder: number; // reorder: ordered, not yet delivered
  orders: number; // reorder: lots ordered since t = 0; periodic and removal: visits
}

/** What a unit of one routing version gets at one station: operations in order, parts consumed. */
export interface RouteStep {
  o: string[];
  c: { buf: number; qty: number }[];
}

/**
 * A segment (sim_api.md section 3): a contiguous stretch of one transport between two
 * positions, with the work positions it carries.
 *   paced_chain: [startM, startM + lengthM] in line metres; originals are the stations' zones.
 *   hand_slide:  `places` WIP places in buffer `buf` and/or the stations in `stations`;
 *                originals are the scenario's WIP buffers.
 */
export interface SegmentRt {
  id: string;
  tr: number;
  origin: "original" | "added";
  status: "open" | "closing";
  startM: number; // paced_chain, live
  lengthM: number; // paced_chain
  places: number; // hand_slide, added: WIP places this segment owns (original: the whole buffer)
  buf: number; // hand_slide: buffer holding the places, -1 none
  ownBuf: boolean; // the buffer exists for this segment (removed with it)
  stations: number[]; // work positions carried, in line order
  from: number[]; // per carried station: the station its operations came from (-1: original)
  dest: number[]; // closing: per carried station, the station that takes its operations
  addedT: number; // -1 = original
  closingT: number; // -1 = not closing
  rvClose: number; // closing: first routing version without the segment's work; units of older versions may still enter it
}

/**
 * Live geometry (new in sim v0.4): the parts of the model that segment commands change. The
 * runtime's model view is {base model, geo.stations, geo.transports, geo.buffers}; indices are
 * stable (removed entries are flagged, never spliced out), so holders, queues and logs keep
 * their meaning.
 */
export interface GeoState {
  version: number; // +1 on every geometry or routing change; layout() reports it
  stations: StationDef[];
  transports: TransportDef[];
  buffers: BufferDef[];
  routes: RouteStep[][]; // routes[v][stationIdx]; a unit uses routes[unit.rv]
  segments: SegmentRt[]; // open and closing segments (removed ones are dropped)
  segSeq: number;
  closing: number; // segments now closing (fast path: 0 almost always)
}

export const SIMSTATE_SCHEMA = "simstate/0.3";

export interface SimState {
  schema: typeof SIMSTATE_SCHEMA;
  now: number;
  seed: number;
  q: QueueState;
  rng: Record<string, RngState>;
  evSeq: number;
  units: UnitRt[];
  st: StationRt[];
  wk: WorkerRt[];
  reserve: number[];
  workersCreated: number;
  ch: (ChainRt | null)[];
  buf: BufferRt[];
  sup: SupplyRt[];
  opFactor: Record<string, number>;
  wip: { n: number; cum: number; lastT: number; log: number[] }; // log: [t, cum, n]
  slotsEmpty: number;
  incEvents: number;
  unitsRepaired: number;
  cmds: (Command & { t: number })[];
  /** Change logs keep entries from this time on (log retention option); 0 = everything. */
  logFloor: number;
  geo: GeoState;
  /** stationary_gang floor (sim v0.6); absent for every other model, so their state is unchanged. */
  floor?: FloorRt;
}

const NO_STEP: RouteStep = { o: [], c: [] };

/** The route step of unit u at station si (empty if the station did not exist in its routing version). */
export function routeStep(s: SimState, u: number, si: number): RouteStep {
  const r = s.geo.routes[s.units[u].rv];
  return si < r.length ? r[si] : NO_STEP;
}

/** The latest route step of station si (what a unit created now gets there). */
export function currentStep(s: SimState, si: number): RouteStep {
  const r = s.geo.routes[s.geo.routes.length - 1];
  return si < r.length ? r[si] : NO_STEP;
}

export function newJob(): Job {
  return { unit: -1, opIdx: 0, jobStart: 0, opStart: 0, opEnd: 0, token: 0, phase: "idle", restOwed: 0, waitSince: 0 };
}

export function isWaiting(p: Phase): boolean {
  return p === "idle" || p === "done" || p === "wait_part";
}
