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
  /** periodic and removal supplies: intervalS, batch; reorder supplies (sim v0.5): batch (the lot), reorderPoint, deliveryDelayS. */
  | { type: "setSupply"; supplyId: string; intervalS?: number; batch?: number; reorderPoint?: number; deliveryDelayS?: number }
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
  /** stationary_gang step (sim v0.6): share of the station's worker-time spent walking between locations (counted in utilisation too). Absent elsewhere. */
  walkShare?: number;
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
   * Rule v0.2 (additive): `stations` = the binding set, the primary stationId plus every
   * qualifying station whose capacity in the window cannot be told from the smallest (empty
   * unless kind "station"); `nextCapacityPerShift` = units per shift of the tightest resource
   * outside the set (another station, or the paced chain's slot rate): relieving the whole set
   * cannot lift output beyond it; null when nothing outside the set has a capacity.
   */
  bottleneck: {
    kind: "station" | "transport" | "none"; stationId: string | null; transportId: string | null; rule: string;
    stations: string[]; nextCapacityPerShift: number | null;
  };
  conservation: {
    unitsCreated: number;
    unitsCompleted: number;
    unitsInProcess: number; // counted by scanning every place a unit can be
    /** Since t = 0: arrived = consumed + returned + inBuffers (returned: surplus sent back when a capacity was lowered, sim v0.5). */
    parts: { part: string; buffer: string; arrived: number; consumed: number; returned: number; inBuffers: number }[];
    workers: { created: number; assigned: number; reserve: number };
  };
  incomplete: { events: number; unitsRepaired: number };
  /**
   * Paced lines, counted in the window: line_stop holds, stopped share (every stop, a full
   * line-exit buffer included), follow and incomplete events.
   */
  transports: TransportKpi[];
  /** Worker-minutes spent waiting for a part in the window, all stations (sim v0.5; the sum of waitPartShare x workerMinutes). */
  waitPartMin: number;
  /** Every parts buffer, in the window (sim v0.5): stock levels, flows, waiting. */
  stocks: StockKpi[];
}

/** A parts buffer in the KPI window (sim v0.5). */
export interface StockKpi {
  buffer: string;
  part: string;
  role: "line_entry" | "station_stock" | "line_exit" | "parts";
  /** Stations that consume from it (station_stock), as loaded. */
  stations: string[];
  capacity: number; // at the window end
  level: number; // at the window end
  levelMean: number; // time average in the window
  levelMin: number;
  levelMax: number;
  emptyShare: number; // share of the window with level 0
  fullShare: number; // share of the window with level >= capacity
  arrived: number; // in the window (line exit: finished units placed)
  consumed: number; // in the window (line exit: taken away by the removal)
  /**
   * Holder-minutes spent waiting on it in the window: stations waiting for a part from it, or
   * (line exit) stations blocked and chain units held for a place.
   */
  waitMin: number;
  /** Its supply, totals since t = 0 (orders: lots ordered for reorder, visits otherwise). */
  supply: { id: string; kind: "periodic" | "reorder" | "removal"; orders: number; refused: number; onOrder: number } | null;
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
    /** sim v0.6: transfer buffer the line takes its units from (paced_chain) or puts them into (hand_slide); absent if none. */
    entryTransfer?: string;
    exitTransfer?: string;
    /** sim v0.6, stationary_gang only: the floor (line coordinate: row, metres along the row). */
    floor?: FloorLayout;
  }[];
  stations: {
    id: string;
    transport: string;
    ordinal: number; // position in line order, -1 for a repair station
    role: "work" | "repair" | "carrier";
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
  buffers: {
    id: string;
    kind: "parts" | "wip";
    part: string;
    capacityInitial: number;
    between: [string, string] | null;
    /** sim v0.5: line_entry (a transport's base part), station_stock (consumed at stations), line_exit (finished units), parts, wip. */
    role: "line_entry" | "station_stock" | "line_exit" | "parts" | "wip" | "transfer";
    /** sim v0.5: stations that consume from it (station_stock), in line order of the scenario. */
    stations: string[];
    /** sim v0.5: the transport whose entry or exit it is (line_entry, line_exit), else null. */
    transport: string | null;
  }[];
}

/**
 * A stationary_gang floor (sim v0.6). Line coordinate of a location: (transport, row, atM), row 0..rows-1,
 * atM = metres along the row from its entry end; location i is row floor(i / locationsPerRow) at
 * ((i mod locationsPerRow) + 0.5) x spacingM. World positions come from the environment's layout file.
 */
export interface FloorLayout {
  rows: number;
  locationsPerRow: number;
  spacingM: number;
  /** Where truck rounds load (sim v0.6.1): metres along every row, and the walk across from there to the row's aisle (m). */
  source: { atM: number; offsetM: number };
  steps: string[]; // the step (gang kind) stations, in the order a unit gets them
  carrierStation: string | null;
  /** Components delivered by truck rounds: the step that needs them, units per round, carriers per truck gang. */
  components: { id: string; step: string; truckLoad: number; truckGang: number }[];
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
  /** sim v0.6, scenarios that declare milestones: the last stage of completeness reached (null = none yet); absent otherwise. */
  stage?: string | null;
  /**
   * sim v0.6, stationary_gang floor only: the fixed location the unit is built at (line coordinate:
   * row, metres along the row). Its `place` is then {kind: "transport", transport: floor id,
   * distanceM: atM, s: atM / row length}, so a consumer of v0.5 places still gets a position.
   */
  location?: { index: number; row: number; atM: number };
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
  /** What holds the chain: a station's line_stop hold, or (sim v0.5, station null) a unit held at the exit for a place in the full line-exit buffer. */
  stoppedBy: { station: string | null; unit: number; reason: "line_stop" | "exit_full" }[];
  units: number[]; // on the chain, units held at its end included
}

export interface BufferView {
  id: string;
  kind: "parts" | "wip";
  part: string;
  level: number;
  capacity: number;
  units: number[]; // wip: unit ids, FIFO (index 0 leaves first)
  /** sim v0.5: as in layout().buffers. */
  role: "line_entry" | "station_stock" | "line_exit" | "parts" | "wip" | "transfer";
  /** sim v0.5: fill = level / capacity (0 when the capacity is 0); a trough's or a rack's fill for the world. */
  fill: number;
  /** sim v0.5: holders waiting on it now (stations for a part; line exit: blocked last position and chain units held). */
  waiting: number;
  /** sim v0.5: its supply (onOrder: parts ordered and not yet delivered, reorder only), null if none. */
  supply: { id: string; kind: "periodic" | "reorder" | "removal"; onOrder: number } | null;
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
  /** sim v0.6: the stationary_gang floor, when the scenario has one; absent otherwise. */
  floor?: FloorView;
}

/** Live state of a stationary_gang floor (sim v0.6). */
export interface FloorView {
  transport: string;
  /** Every location: the unit built there (null = cleared), the next step due (step station id, null when cleared and no gang is coming), the gang assigned, and per step the carrier trips delivered / needed. */
  locations: { index: number; row: number; atM: number; unit: number | null; nextStep: string | null; gang: string | null; kits: { step: string; delivered: number; needed: number }[] }[];
  /** Every gang: where it is (walking: from, to and times; position = linear in time), what it does. */
  gangs: {
    id: string; station: string; men: string[]; state: "starved" | "walking" | "waiting_part" | "working" | "resting";
    location: number | null; row: number; atM: number; from: { row: number; atM: number } | null; startT: number | null; endT: number | null; unit: number | null;
  }[];
  /** Every carrier: free at the source, or on a truck round (its id). */
  carriers: { worker: string; state: "starved" | "walking"; round: number | null }[];
  /**
   * Truck rounds under way (sim v0.6.1): loading at the source from startT, then down the row's aisle
   * dropping one unit at locations[j] (atM[j]) at dropT[j], back at the source at endT. Position between
   * stops is linear in time; the round's id is reused after it ends.
   */
  rounds: { id: number; component: string; step: string; row: number; men: string[]; sourceAtM: number; locations: number[]; atM: number[]; dropT: number[]; startT: number; endT: number }[];
  /** Component calls not yet loaded on a truck. */
  callsWaiting: number;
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
