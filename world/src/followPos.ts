// Where a man on a paced chain stands along the line (D021, men audit finding "State B position
// pops"). Before: he stood at his zone centre while waiting and was drawn at his unit the moment
// he took it, a jump of about 0.45 m at every pickup. Now his position is continuous: he waits
// at the head of his zone, where the next unit enters it; when he takes a unit he steps to it,
// and when he finishes one he steps back, each step blended over a walking time. Everything is
// a pure function of the sim's view, the displayed time and the station's last op.end event
// (driver stats, restored with snapshots), so a render at a given time is the same every time.

/** Walking pace of a step along the line (m/s): a slow sidestep, a visual choice (no source). */
export const STEP_MPS = 0.8;
/** Shortest and longest step time (ms), visual choice: a step never snaps, a long walk-back is not dragged out. */
export const STEP_MIN_MS = 450;
export const STEP_MAX_MS = 1600;

export interface FollowInput {
  /** His work zone along the transport (m). */
  zone: { startM: number; endM: number };
  /** Displayed simulated time (ms). */
  T: number;
  /** Unit he holds (view), his current operation's start (view), null when none. */
  unit: number | null;
  opStartT: number | null;
  /** Along (m) of a unit at time T, null when it is not on this transport any more. */
  unitAlong: (id: number) => number | null;
  /** Chain speed now (m/s; 0 when stopped). */
  speedMps: number;
  /** The station's last op.end (driver stats), null before the first. */
  lastEnd: { t: number; unit: number } | null;
}

export interface FollowResult {
  along: number;
  /** True while he is with a unit or stepping (he may give way to a neighbour). */
  follow: boolean;
  /** Stepping between places this frame. */
  stepping: boolean;
}

const ease = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const stepMs = (d: number) => Math.min(STEP_MAX_MS, Math.max(STEP_MIN_MS, (Math.abs(d) / STEP_MPS) * 1000));

/** Where the unit was at an earlier time (it moved at the chain speed since; a stop in between is not known here). */
function alongAt(x: FollowInput, id: number, time: number): number | null {
  const a = x.unitAlong(id);
  if (a === null) return null;
  return Math.max(0, a - x.speedMps * Math.max(0, (x.T - time) / 1000));
}

/** Where he stands at `time` while he holds no unit: the zone head, after the step back from his last unit. */
function restAt(x: FollowInput, time: number): { along: number; stepping: boolean } {
  const head = x.zone.startM;
  const e = x.lastEnd;
  if (!e || e.t > time) return { along: head, stepping: false };
  const from = alongAt(x, e.unit, e.t);
  if (from === null) return { along: head, stepping: false };
  const dur = stepMs(from - head);
  const f = (time - e.t) / dur;
  if (f >= 1) return { along: head, stepping: false };
  return { along: from + (head - from) * ease(f), stepping: true };
}

export function followAlong(x: FollowInput): FollowResult {
  if (x.unit === null) {
    const r = restAt(x, x.T);
    return { along: r.along, follow: r.stepping, stepping: r.stepping };
  }
  const at = x.unitAlong(x.unit);
  if (at === null) {
    const r = restAt(x, x.T);
    return { along: r.along, follow: r.stepping, stepping: r.stepping };
  }
  // With the same unit since before this operation (multi-operation station, waiting for a part): no step.
  if (x.opStartT === null || (x.lastEnd && x.lastEnd.unit === x.unit && x.lastEnd.t <= x.opStartT)) return { along: at, follow: true, stepping: false };
  const S = x.opStartT;
  const from = restAt(x, S).along;
  const atS = alongAt(x, x.unit, S) ?? at;
  const dur = stepMs(atS - from);
  const f = (x.T - S) / dur;
  if (f >= 1) return { along: at, follow: true, stepping: false };
  return { along: from + (at - from) * ease(f), follow: true, stepping: true };
}
