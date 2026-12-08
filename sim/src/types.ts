// Public runtime types (sim_api.md sections 3 to 5).

export interface SimEvent {
  t: number; // ms
  seq: number;
  type: string;
  [k: string]: unknown;
}

export type Command =
  | { type: "setWorkers"; stationId: string; n: number }
  | { type: "setOpTimeFactor"; opId: string; factor: number }
  | { type: "setSpeed"; transportId: string; value: number; unit: string }
  | { type: "setBufferCapacity"; bufferId: string; n: number }
  | { type: "setSupply"; supplyId: string; intervalS?: number; batch?: number }
  | { type: "addSegment"; spec: unknown }
  | { type: "removeSegment"; id: string };

/** Commands listed in sim_api.md that v0.1 does not implement (apply() throws). */
export const NOT_IMPLEMENTED_COMMANDS = ["addSegment", "removeSegment"] as const;

export interface StationKpi {
  id: string;
  utilisation: number; // share of assigned worker-time spent working
  blockedShare: number;
  starvedShare: number;
  waitPartShare: number;
  allowanceShare: number; // personal allowance (rest) taken while work was waiting
  workerMinutes: number; // assigned worker-minutes in the window
}

export interface KpiReport {
  windowMs: [number, number];
  line: string;
  throughput: { units: number; perHour: number; perShift: number };
  labourMinPerUnit: number | null; // D001 def. 1; null when no unit completed
  intervalS: number | null;
  intervalPerLineS: (number | null)[];
  leadTimeMin: { mean: number | null; p90: number | null; n: number };
  wip: { mean: number };
  workersAssigned: number; // input echo, never a target
  stations: StationKpi[];
  bottleneck: { stationId: string | null; rule: string };
  conservation: {
    unitsCreated: number;
    unitsCompleted: number;
    unitsInProcess: number; // counted by scanning every place a unit can be
    parts: { part: string; buffer: string; arrived: number; consumed: number; inBuffers: number }[];
    workers: { created: number; assigned: number; reserve: number };
  };
  incomplete: { events: number; unitsRepaired: number };
  /** Paced lines, counted in the window: line_stop holds, stopped share, follow and incomplete events. */
  transports: TransportKpi[];
}

export interface TransportKpi {
  id: string;
  kind: string;
  stops: number;
  stoppedShare: number;
  follows: number;
  incompletes: number;
}

export interface Snapshot {
  schema: "snapshot/0.1";
  scenario: string;
  state: unknown;
}

export interface Sim {
  readonly now: number;
  readonly shiftMs: number;
  step(untilMs: number): void;
  apply(cmd: Command): void;
  snapshot(): Snapshot;
  restore(s: Snapshot): void;
  kpis(win?: { fromMs: number; toMs: number }): KpiReport;
  on(listener: (e: SimEvent) => void): () => void;
  stateHash(): string;
}
