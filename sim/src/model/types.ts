// Compiled, immutable model produced by the loader from a scenario + parameter tables.
// All quantities are SI (m, s, m/s) or ms where noted; counts are integers.

export type TransportKind = "bench" | "hand_slide" | "paced_chain";
export type IncompletePolicy = "line_stop" | "pass_on";

export interface StationDef {
  id: string;
  idx: number;
  line: number; // transport index
  ops: string[]; // operation ids, done in this order on each unit
  workers: number; // initial assignment
  mode: "team" | "parallel"; // team: all men on one unit, op time / min(n, maxMen); parallel: one unit per man (bench)
  maxMen: number; // team: most men who can usefully share one unit (divisor cap, from data); bench: 0 (unused)
  role: "work" | "repair";
  atM: number; // paced_chain: start of the work zone along the line (m)
  zoneM: number; // paced_chain: length of the work zone (m)
  consumes: { buf: number; qty: number }[];
  /** Side of the line the man works from (1 or 2, from the transport's `sides` list parameter); null = not stated. */
  side: number | null;
  /** Parameter id the side was read from (with the station's ordinal as index), null if none. */
  sideParam: string | null;
  /** Live geometry only (SimState.geo): the station was removed by removeSegment (index kept stable). */
  removed?: boolean;
  /** Live geometry only: id of the added segment that carries this station. */
  segment?: string;
}

export interface TransportDef {
  id: string;
  idx: number;
  kind: TransportKind;
  stations: number[]; // work stations in line order (repair station excluded)
  entryBuf: number; // parts buffer for the base part, -1 = declared unlimited
  speedMps: number;
  pitchM: number;
  lengthM: number;
  policy: IncompletePolicy | "follow" | null;
  toleranceM: number;
  fallback: IncompletePolicy | null;
  repair: number; // station index or -1
  pushOp: string | null; // hand_slide: op id of the push to the next position (after every station but the last)
  sideParam: string | null; // list parameter giving each work station's side, in line order
  /** Line-exit buffer (sim v0.5): a finished unit leaves the line only into a free place of it; -1 = none (leaves at once). */
  exitBuf: number;
}

export interface BufferDef {
  id: string;
  idx: number;
  kind: "parts" | "wip";
  part: string;
  capacity: number;
  initial: number;
  between: [number, number] | null; // wip: [upstream station, downstream station]
  /**
   * Parts buffers (sim v0.5): "line_entry" holds the line's base part (a transport's entry),
   * "station_stock" is consumed by stations (trough compartments, tray stocks), "line_exit" is
   * filled by the line exit and emptied by a removal supply (finished rack), "parts" otherwise.
   * "wip" for WIP buffers.
   */
  role: "line_entry" | "station_stock" | "line_exit" | "parts" | "wip";
  /** Live geometry only (SimState.geo): the buffer was removed by removeSegment (index kept stable). */
  removed?: boolean;
}

/**
 * Supplies (sim v0.5):
 *   periodic  `batch` every `intervalMs` (what did not fit is refused);
 *   reorder   continuous review: when stock + on order <= `reorderPoint`, a lot of `batch` is
 *             ordered and arrives `delayMs` later (what does not fit then is refused);
 *   removal   every `intervalMs` up to `batch` are taken out of a line-exit buffer.
 */
export interface SupplyDef {
  id: string;
  idx: number;
  buf: number;
  kind: "periodic" | "reorder" | "removal";
  intervalMs: number; // periodic, removal; 0 for reorder
  batch: number; // periodic, removal: per visit; reorder: lot
  reorderPoint: number; // reorder only (0 otherwise)
  delayMs: number; // reorder only (0 otherwise)
}

export interface PoolDef {
  id: string;
  size: number;
}

export interface Model {
  id: string;
  line: string;
  state: string;
  unitKind: string;
  shiftMs: number;
  /** Clock time of the shift start, ms since midnight (scenario shift.startClock); null = not stated. */
  shiftStartClockMs: number | null;
  perf: { pace: number; spread: number; allowance: number };
  ops: Record<string, { id: string; baseS: number }>;
  stations: StationDef[];
  transports: TransportDef[];
  buffers: BufferDef[];
  supplies: SupplyDef[];
  pools: PoolDef[];
  boundary: { start: "line.enter"; end: "line.exit" };
  /** Every parameter id the scenario references (for the sourcing check). */
  paramRefs: string[];
}
