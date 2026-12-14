// KPI definitions shown as tooltips (D001 in docs/decisions.md, applied per D006). Text only:
// no historical figure appears here; every value in the panel comes from the sim's KpiReport.

import type { KpiReport } from "../../sim/src/index";

export interface KpiDef {
  key: string;
  label: string;
  unit: string;
  definition: string;
  value: (r: KpiReport) => number | string | null;
  digits: number;
}

/**
 * Wording that names the unit or the stocks of one slice (slice 2: the chassis lines). The magneto
 * line's wording is the default and is unchanged (check 5 reads it).
 */
const SLICE_WORDING: Record<string, { unitsSentence: string; waitPartTip: string; bufferTitle: string }> = {
  magneto: {
    unitsSentence: "Units = flywheel magnetos on this slice.",
    waitPartTip: "Troughs, trays and the flywheel stock that run empty show here.",
    bufferTitle: "Buffer capacity (flywheel stock, troughs, trays, finished rack)",
  },
  chassis: {
    unitsSentence: "Units = chassis on this slice.",
    waitPartTip: "Line-side part stocks that run empty (axles, motors, mufflers, wheels, tanks, dashes, radiators) show here.",
    bufferTitle: "Buffer capacity (line-side part stocks, frame transfer stack)",
  },
};
export function sliceWording(slice: string): (typeof SLICE_WORDING)[string] {
  return SLICE_WORDING[slice] ?? SLICE_WORDING.magneto;
}
/** A KPI's definition in the wording of the slice shown (KPI_DEFS text for the magneto line). */
export function kpiDefinition(d: KpiDef, slice: string): string {
  const w = sliceWording(slice);
  return d.definition.replace(SLICE_WORDING.magneto.unitsSentence, w.unitsSentence);
}

export const KPI_DEFS: KpiDef[] = [
  {
    key: "throughput-hour", label: "Units per hour", unit: "/h", digits: 1,
    definition: "Throughput (D001 def. 2): units that passed the line exit in the window, divided by the window length in hours. Units = flywheel magnetos on this slice.",
    value: (r) => r.throughput.perHour,
  },
  {
    key: "throughput-shift", label: "Units per shift", unit: "/shift", digits: 0,
    definition: "Throughput per shift (D001 def. 2, D006 b): units in the window scaled to one shift of the state's sourced length (the shift length is a sim parameter of each state).",
    value: (r) => r.throughput.perShift,
  },
  {
    key: "labour", label: "Labour minutes per unit", unit: "min", digits: 2,
    definition: "Labour minutes per unit (D001 def. 1): paid worker-minutes of all workers assigned to the line in the window, idle, blocked and rest time included, divided by units completed in the window. This is the primary source's 'one man's time', not touch time.",
    value: (r) => r.labourMinPerUnit,
  },
  {
    key: "interval", label: "Interval between units", unit: "s", digits: 1,
    definition: "Interval (D001 def. 3): window length divided by units completed, all parallel lines combined. It is the reciprocal of throughput.",
    value: (r) => r.intervalS,
  },
  {
    key: "wip", label: "Units in progress (WIP)", unit: "", digits: 2,
    definition: "WIP (D001 def. 5): units between the lead-time start event (line entry) and end event (line exit), time-averaged over the window.",
    value: (r) => r.wip.mean,
  },
  {
    key: "lead-mean", label: "Lead time, mean", unit: "min", digits: 2,
    definition: "Lead time (D001 def. 4): time from line entry to line exit of one unit, mean over units whose exit lies in the window. No sourced target exists; tested through Little's law in check 3.",
    value: (r) => r.leadTimeMin.mean,
  },
  {
    key: "lead-p90", label: "Lead time, 90th percentile", unit: "min", digits: 2,
    definition: "Lead time (D001 def. 4), 90th percentile by nearest rank over units whose exit lies in the window.",
    value: (r) => r.leadTimeMin.p90,
  },
  {
    key: "units", label: "Units completed", unit: "", digits: 0,
    definition: "Units whose line exit lies in the window (the numerator of throughput).",
    value: (r) => r.throughput.units,
  },
  {
    key: "workers", label: "Workers assigned", unit: "", digits: 0,
    definition: "Workers assigned to the line now. An input echo (D001 def. 6), never a target.",
    value: (r) => r.workersAssigned,
  },
  {
    key: "bottleneck", label: "Bottleneck", unit: "", digits: 0,
    definition: "Bottleneck rule of the sim (sim_api §5, rule v0.2). Capacity of a station = units it would finish in the window if it never waited = window x men working in parallel / mean work time per unit. Primary: the station with the highest utilisation among stations that are not starved more than they work (ties go upstream). Binding set: the primary and every such station whose capacity is within two standard errors of the smallest (standard error of a mean work time over n units at most spread / sqrt(6 n)); when it holds several stations they are co-bottlenecks, shown together, and relieving one of them alone cannot lift output beyond the others. 'up to N/shift' = capacity of the tightest resource outside the set (another station or the chain's slot rate): relieving the whole set cannot lift output beyond it. If no station qualifies and the line has a paced chain, the chain sets the rate (shown as 'chain: <id>').",
    value: (r) => bottleneckLabel(r.bottleneck),
  },
];

/** Display text of the sim's bottleneck (sim_api shape {kind, stationId, transportId, rule, stations, nextCapacityPerShift}, rule v0.2). */
export function bottleneckLabel(b: KpiReport["bottleneck"] | null | undefined): string {
  if (!b) return "n/a";
  if (b.kind === "station" && b.stationId && (b.stations?.length ?? 0) > 1) {
    const next = b.nextCapacityPerShift;
    return `${b.stations.join(" + ")} (co-bottlenecks${next !== null && Number.isFinite(next) ? `; all relieved: up to ${Math.round(next)}/shift` : ""})`;
  }
  if (b.kind === "station" && b.stationId) return b.stationId;
  if (b.kind === "transport" && b.transportId) return `chain: ${b.transportId}`;
  return "none";
}

/** The id the bottleneck points at (station or transport), for highlighting; null when none. */
export function bottleneckId(b: KpiReport["bottleneck"] | null | undefined): string | null {
  if (!b) return null;
  return b.kind === "transport" ? b.transportId : b.stationId;
}

/**
 * Label of the long KPI window: "since start" until the retained history stops reaching the
 * run's origin (t = 0, or the end of the warm-up shift when the run opened warm, D021: then
 * "since warm-up").
 */
export function longWindowLabel(r: KpiReport | null | undefined, originMs = 0): string {
  if (!r || r.windowMs[0] <= originMs) return originMs > 0 ? "since warm-up" : "since start";
  return `last ${((r.windowMs[1] - r.windowMs[0]) / 3600000).toFixed(0)} h`;
}

/**
 * Shortest KPI window the panel shows figures for (simulated ms). Below it a column reads
 * "measuring…" with the simulated time left, never n/a or a 0 /h made of a few seconds (ui_state §5,
 * v0.3). A display rule only: the sim's report and the panel's data attributes are unchanged.
 */
export const MIN_SHOWN_WINDOW_MS = 60000;

/**
 * Simulated ms left before a column with this report shows figures: 0 when it shows them now.
 * `startMs` is where the column's window begins (the run's origin for the long column).
 */
export function measuringLeftMs(r: KpiReport | null | undefined, startMs: number, simMs: number): number {
  const begin = r ? r.windowMs[0] : startMs;
  const end = r ? Math.max(r.windowMs[1], simMs) : simMs;
  return Math.max(0, begin + MIN_SHOWN_WINDOW_MS - end);
}

/** "m:ss" of a simulated duration (the measuring note). */
export function mmss(ms: number): string {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export const UTILISATION_DEF =
  "Utilisation per station: share of the assigned worker-time spent working in the window (sim KpiReport.stations). Blocked: finished but the unit cannot move on. Starved: nothing to work on. The bar colour is the heatmap scale.";

export function fmt(v: number | string | null | undefined, digits: number): string {
  if (v === null || v === undefined) return "n/a";
  if (typeof v === "string") return v;
  if (!Number.isFinite(v)) return "n/a";
  return v.toFixed(digits);
}
