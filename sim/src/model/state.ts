// Mutable simulation state. Plain JSON data only (no Map, Set, class instances or closures)
// so that snapshot() is a deep copy, restore() is exact and stateHash() is well defined.

import type { QueueState } from "../engine/queue";
import type { RngState } from "../engine/prng";
import type { Command } from "../types";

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
}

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
  waiters: string[]; // holders waiting for this buffer
  arrived: number;
  consumed: number;
}

export interface SupplyRt {
  intervalMs: number;
  batch: number;
  gen: number;
  refused: number; // delivered quantity that did not fit (never entered the buffer)
}

export interface SimState {
  schema: "simstate/0.1";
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
}

export function newJob(): Job {
  return { unit: -1, opIdx: 0, jobStart: 0, opStart: 0, opEnd: 0, token: 0, phase: "idle", restOwed: 0, waitSince: 0 };
}

export function isWaiting(p: Phase): boolean {
  return p === "idle" || p === "done" || p === "wait_part";
}
