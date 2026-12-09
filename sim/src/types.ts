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
  | AddSegmentCommand
  | { type: "removeSegment"; id: string; takeOver?: string };

/**
 * A new work position carried by an added segment. It takes over the named operations of
 * station `from` (same transport), so the line's work content is unchanged; `workers` men come
 * from the reserve pool (new men are created if it is empty).
 */
export interface NewPosition {
  id: string;
  ops: string[];
  from: string;
  workers: number;
}

/**
 * Inserts transport after a position (sim_api.md section 3). paced_chain: `length` in `unit`
 * (a length unit of params_schema), inserted at the end of station or segment `after`'s
 * stretch, or at the entry (`after: null`); new positions share the stretch in equal zones.
 * hand_slide: `places` WIP places between station `after` and its successor, then the new
 * positions (`after: null` only with positions and no places).
 */
export interface AddSegmentCommand {
  type: "addSegment";
  transport: string;
  after: string | null;
  length?: number;
  unit?: string;
  places?: number;
  stations?: NewPosition[];
  /** Optional segment id; default "<transport>.seg<n>". Reported in command.applied args either way. */
  id?: string;
}

/** Commands listed in sim_api.md that are not implemented yet (apply() throws). Empty since v0.4. */
export const NOT_IMPLEMENTED_COMMANDS: readonly string[] = [];

export interface StationKpi {
  id: string;
  active: boolean; // false: removed by removeSegment (its worker-minutes before removal still count)
  utilisation: number; // share of assigned worker-time spent working
  blockedShare: number;
  starvedShare: number;
  waitPartShare: number;
  allowanceShare: number; // personal allowance (rest) taken while work was waiting
  workerMinutes: number; // assigned worker-minutes in the window
  /** Units whose work at this station ended in the window (passed-on incomplete work not counted). */
  unitsDone: number;
  /** Cycle = work time per unit here: start of its first operation to end of its last (hand-slide push included), in s; mean over unitsDone. */
  cycleMeanS: number | null;
  /** Cycle of the last unit done in the window, in s. */
  cycleLastS: number | null;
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

/**
 * Description of the live geometry; positions in metres along each transport. A function of
 * the state since v0.4 (segments): it changes only when `geometryVersion` changes, which
 * view() and the segment.state event report.
 */
export interface Layout {
  schema: "layout/0.2";
  scenario: string;
  line: string;
  state: string;
  unitKind: string;
  shiftMs: number;
  /** Clock time at which each shift starts, ms since midnight (scenario shift.startClock, a parameter); null = not stated. */
  shiftStartClockMs: number | null;
  geometryVersion: number; // 0 = as loaded; +1 on every segment add, closing and removal
  segments: SegmentView[];
  transports: {
    id: string;
    kind: string;
    lengthM: number | null; // paced_chain only (live): the sim has no along-line geometry for bench and hand_slide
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
    ops: string[]; // what a unit entering the line now gets here (units already on the line keep their routing)
    workersInitial: number; // as loaded, or as the segment that added the station asked
    maxEffectiveMen: number | null;
    zone: { startM: number; endM: number } | null; // paced_chain work zone (live)
    /** Side of the line the man works from, as the transport's `sides` list parameter gives it (1 or 2); null = not stated. */
    side: number | null;
    sideParam: string | null; // the list parameter's id (index = the station's ordinal as loaded)
    segment: string | null; // the segment carrying the station (paced_chain: "<station>.seg" for an original zone)
  }[];
  buffers: { id: string; kind: "parts" | "wip"; part: string; capacityInitial: number; between: [string, string] | null }[];
}

/** A segment of a transport (sim_api.md section 3), in layout() and view(). */
export interface SegmentView {
  id: string;
  transport: string;
  kind: string; // transport kind: "paced_chain" or "hand_slide"
  origin: "original" | "added";
  status: "open" | "closing";
  startM: number | null; // paced_chain: live start along the transport
  endM: number | null;
  places: number | null; // hand_slide: WIP places of the segment
  buffer: string | null; // hand_slide: the WIP buffer holding them
  stations: string[]; // work positions carried
  between: [string | null, string | null] | null; // hand_slide: the positions before and after (null = entry / exit)
  addedT: number | null;
  closingT: number | null;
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

/** Payload of the "segment.state" event (new in v0.4): a segment was added, began closing, or was removed. */
export interface SegmentStateEvent {
  segment: string;
  transport: string;
  status: "open" | "closing" | "removed";
  geometryVersion: number;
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
  schema: "view/0.2";
  t: number;
  geometryVersion: number; // re-read layout() when it differs from the one you hold
  segments: SegmentView[];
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
  /** Live geometry (read-only); changes only with view().geometryVersion. */
  layout(): Layout;
  /** Current positions and states of every entity (read-only: never changes stateHash()). */
  view(): ViewState;
}
