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

/** Commands listed in sim_api.md that are not implemented yet (apply() throws; docs/interfaces/notes_segments.md). */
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
  /**
   * kind "station": stationId names the station (transportId null); kind "transport": every
   * station is starved more than it works on a line with a paced chain, which sets the rate
   * (transportId names it, stationId null); kind "none": no station qualifies and no chain.
   */
  bottleneck: { kind: "station" | "transport" | "none"; stationId: string | null; transportId: string | null; rule: string };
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
  /** Internal state, opaque to consumers: only restore() may read it (its shape is not an interface). */
  state: unknown;
}

// ---------------------------------------------------------------- views for the 3D world (sim_api.md section 6)

/** Static description of the compiled scenario; positions in metres along each transport. */
export interface Layout {
  schema: "layout/0.1";
  scenario: string;
  line: string;
  state: string;
  unitKind: string;
  shiftMs: number;
  transports: {
    id: string;
    kind: string;
    lengthM: number | null; // paced_chain only: the sim has no along-line geometry for bench and hand_slide
    pitchM: number | null;
    speedMps: number | null; // initial speed; the live speed is in ViewState.transports
    stations: string[]; // work stations in line order
    repairStation: string | null;
    entryBuffer: string | null; // null = unlimited source
    incompletePolicy: string | null;
    followToleranceM: number | null;
    followFallback: string | null;
    pushOp: string | null; // hand_slide: id of the push operation appended to every station but the last
  }[];
  stations: {
    id: string;
    transport: string;
    ordinal: number; // position in line order, -1 for a repair station
    role: "work" | "repair";
    mode: "team" | "parallel";
    ops: string[];
    workersInitial: number;
    maxEffectiveMen: number | null;
    zone: { startM: number; endM: number } | null; // paced_chain work zone
  }[];
  buffers: { id: string; kind: "parts" | "wip"; part: string; capacityInitial: number; between: [string, string] | null }[];
}

/**
 * working: on an operation; blocked: finished but the unit cannot move on; starved: nothing to
 * work on; waiting_part: a part is missing; resting: personal allowance; idle: present but not
 * needed (men beyond maxEffectiveMen while the crew works); walking: reserved for walking
 * between locations (stationary_gang, carrier; no v0.1 kind produces it); off: reserve pool.
 */
export type WorkerViewState = "working" | "blocked" | "starved" | "waiting_part" | "resting" | "idle" | "walking" | "off";

/**
 * Payload of the "worker.state" event: the same vocabulary as WorkerView.state, and always the
 * state view() reports for that worker right after the event.
 */
export interface WorkerStateEvent {
  worker: string;
  state: WorkerViewState;
  station: string | null;
}

/** Payload of the "command.applied" event: the command type and its arguments as applied. */
export interface CommandAppliedEvent {
  command: Command["type"];
  args: Record<string, unknown>;
}

export interface OpView {
  id: string; // operation id, or "repair"
  startT: number; // ms
  endT: number; // expected end (ms), as scheduled
}

export type UnitPlace =
  | { kind: "transport"; transport: string; distanceM: number; s: number }
  | {
      kind: "station";
      station: string;
      worker: string | null; // bench: the man building it
      state: "queued" | "waiting" | "in_work" | "done";
      motion: { to: string; startT: number; endT: number; progress: number } | null; // hand_slide push being worked
    }
  | { kind: "buffer"; buffer: string; index: number };

export interface UnitView {
  id: number; // stable: creation order, the same id as in every event
  transport: string;
  createdT: number;
  place: UnitPlace;
  incompleteOps: number;
}

export interface WorkerView {
  id: string; // stable: "w<n>" in creation order
  station: string | null;
  transport: string | null;
  state: WorkerViewState;
  unit: number | null;
  op: OpView | null;
  following: boolean; // paced_chain: working on a unit that has left his zone (follow policy)
}

export interface StationView {
  id: string;
  transport: string;
  workers: string[];
  target: number;
  phase: string | null; // team stations: the crew's phase; null for a bench station (see workers)
  unit: number | null;
  op: OpView | null;
  queue: number[]; // paced_chain: units in the zone not started; repair: units waiting
  holdingChain: boolean;
}

export interface TransportView {
  id: string;
  kind: string;
  running: boolean | null; // null: not a paced_chain
  speedMps: number | null;
  odometerM: number | null; // chain travel since t = 0
  stoppedBy: { station: string; unit: number }[];
  units: number[];
}

export interface BufferView {
  id: string;
  kind: "parts" | "wip";
  part: string;
  level: number;
  capacity: number;
  units: number[]; // wip: unit ids, FIFO (index 0 leaves first)
}

export interface ViewState {
  schema: "view/0.1";
  t: number;
  units: UnitView[]; // every unit in process (completed units have left the model)
  workers: WorkerView[]; // every worker ever created, including the reserve pool
  stations: StationView[];
  transports: TransportView[];
  buffers: BufferView[];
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
  /** Static layout of the scenario (read-only). */
  layout(): Layout;
  /** Current positions and states of every entity (read-only: never changes stateHash()). */
  view(): ViewState;
}
