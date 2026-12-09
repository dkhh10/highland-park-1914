// KPI report (sim_api.md section 5) with the D001 definitions:
// 1 labour minutes per unit = paid worker-minutes of all workers assigned to the line in the
//   window (idle, blocked, waiting and allowance included) / units completed in the window
// 2 throughput = units completed in the window; perShift scales to one shift of the state's length
// 3 interval = window / units completed (all lines), also per line
// 4 lead time = boundary end - boundary start, for units whose end falls in the window
// 5 WIP = time-average of units between the boundary events
// The integrals are read from change logs, so this function does not modify the state.

import type { Model } from "../model/types";
import type { KpiReport, StationKpi, TransportKpi } from "../types";
import { CHAIN_LOG_STRIDE, DONE_LOG_STRIDE, LOG_STRIDE, NPH, PH_INDEX, type ChainRt, type SimState, type StationRt } from "../model/state";

/** [stoppedMs, stops, follows, incompletes] cumulative at time t. */
function chainAt(c: ChainRt, t: number): number[] {
  const n = c.log.length / CHAIN_LOG_STRIDE;
  let lo = 0, hi = n - 1, idx = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (c.log[mid * CHAIN_LOG_STRIDE] <= t) {
      idx = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  if (idx < 0) return [0, 0, 0, 0];
  const b = idx * CHAIN_LOG_STRIDE;
  const stopped = c.log[b + 1] + (c.log[b + 5] === 1 ? t - c.log[b] : 0);
  return [stopped, c.log[b + 2], c.log[b + 3], c.log[b + 4]];
}

function stationCumAt(st: StationRt, t: number): number[] {
  const n = st.log.length / LOG_STRIDE;
  let lo = 0, hi = n - 1, idx = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (st.log[mid * LOG_STRIDE] <= t) {
      idx = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  const out = new Array<number>(NPH).fill(0);
  if (idx < 0) return out;
  const b = idx * LOG_STRIDE;
  const dt = t - st.log[b];
  for (let k = 0; k < NPH; k++) out[k] = st.log[b + 1 + k] + st.log[b + 1 + NPH + k] * dt;
  return out;
}

/**
 * Jobs done at a station strictly before t (the window is half-open like unit completions), their
 * summed job ms, and the duration of the last of them. Entries hold "before" sums, so the first
 * entry at or after t gives the answer exactly even when the log has been trimmed.
 */
function doneBefore(st: StationRt, t: number): { n: number; ms: number; last: number | null } {
  if (t <= 0) return { n: 0, ms: 0, last: null };
  const log = st.done, S = DONE_LOG_STRIDE;
  const n = log.length / S;
  let lo = 0, hi = n - 1, j = n; // first entry with time >= t
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (log[mid * S] >= t) {
      j = mid;
      hi = mid - 1;
    } else lo = mid + 1;
  }
  const last = j > 0 ? log[(j - 1) * S + 5] : null;
  if (j < n) return { n: log[j * S + 1], ms: log[j * S + 2], last };
  if (n === 0) return { n: 0, ms: 0, last: null };
  const b = (n - 1) * S;
  return { n: log[b + 1] + log[b + 3], ms: log[b + 2] + log[b + 4], last };
}

function wipCumAt(log: number[], t: number): number {
  const n = log.length / 3;
  let lo = 0, hi = n - 1, idx = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (log[mid * 3] <= t) {
      idx = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  if (idx < 0) return 0;
  return log[idx * 3 + 1] + log[idx * 3 + 2] * (t - log[idx * 3]);
}

/** Nearest-rank percentile of an ascending array. */
export function percentile(sorted: number[], p: number): number | null {
  if (sorted.length === 0) return null;
  const rank = Math.ceil(p * sorted.length);
  return sorted[Math.min(sorted.length, Math.max(1, rank)) - 1];
}

export function computeKpis(m: Model, s: SimState, from: number, to: number): KpiReport {
  const winMs = to - from;
  const hours = winMs / 3600000;

  // ---- stations
  let labourMs = 0;
  // Removed stations (sim v0.4 segments) stay listed with active: false: their worker-minutes
  // before removal are paid labour of the line (D001 def. 1).
  const stations: StationKpi[] = m.stations.map((d) => {
    const a = stationCumAt(s.st[d.idx], from);
    const b = stationCumAt(s.st[d.idx], to);
    const v = b.map((x, k) => x - a[k]);
    let total = 0;
    for (const x of v) total += x;
    labourMs += total;
    const sh = (k: number) => (total > 0 ? v[k] / total : 0);
    const da = doneBefore(s.st[d.idx], from), db = doneBefore(s.st[d.idx], to);
    const done = db.n - da.n;
    return {
      id: d.id,
      active: !d.removed,
      utilisation: sh(PH_INDEX.work),
      blockedShare: sh(PH_INDEX.done),
      starvedShare: sh(PH_INDEX.idle),
      waitPartShare: sh(PH_INDEX.wait_part),
      allowanceShare: sh(PH_INDEX.rest),
      workerMinutes: total / 60000,
      unitsDone: done,
      cycleMeanS: done > 0 ? (db.ms - da.ms) / done / 1000 : null,
      cycleLastS: done > 0 && db.last !== null ? db.last / 1000 : null,
    };
  });

  // ---- units
  let units = 0;
  const perLine = new Array<number>(m.transports.length).fill(0);
  const leads: number[] = [];
  for (const u of s.units) {
    if (u.co >= from && u.co < to) {
      units++;
      perLine[u.ln]++;
    }
    if (u.en >= from && u.en < to && u.st >= 0) leads.push((u.en - u.st) / 60000);
  }
  leads.sort((x, y) => x - y);
  let leadSum = 0;
  for (const x of leads) leadSum += x;

  // ---- bottleneck (rule v0.1, sim_api.md section 5)
  let best = -1;
  stations.forEach((k, i) => {
    if (!k.active || k.workerMinutes <= 0 || k.starvedShare > k.utilisation) return;
    if (best < 0 || k.utilisation > stations[best].utilisation) best = i;
  });
  let bottleneck: KpiReport["bottleneck"];
  if (best >= 0) {
    bottleneck = { kind: "station", stationId: stations[best].id, transportId: null, rule: "highest utilisation among stations not starved more than they work; ties to the upstream station" };
  } else {
    const chain = m.transports.find((t) => t.kind === "paced_chain");
    bottleneck = chain
      ? { kind: "transport", stationId: null, transportId: chain.id, rule: "every station is starved more than it works: the paced chain sets the rate" }
      : { kind: "none", stationId: null, transportId: null, rule: "every station is starved more than it works: the line is starved from outside" };
  }

  // ---- conservation ledger: scan every place a unit can be
  const seen = new Array<boolean>(s.units.length).fill(false);
  const mark = (u: number) => {
    if (u >= 0 && u < seen.length) seen[u] = true;
  };
  m.stations.forEach((d) => {
    const st = s.st[d.idx];
    if (d.mode === "team") mark(st.job.unit);
    else for (const w of st.workers) mark(s.wk[w].job.unit);
    for (const u of st.queue) mark(u);
  });
  for (const b of s.buf) for (const u of b.items) mark(u);
  for (const c of s.ch) if (c) for (const u of c.units) mark(u);
  let inProcess = 0;
  for (const x of seen) if (x) inProcess++;
  let completed = 0;
  for (const u of s.units) if (u.co >= 0) completed++;
  let assigned = 0;
  for (const st of s.st) assigned += st.workers.length;

  const transports: TransportKpi[] = m.transports.map((t) => {
    const c = s.ch[t.idx];
    if (!c) return { id: t.id, kind: t.kind, stops: 0, stoppedShare: 0, follows: 0, incompletes: 0 };
    const a = chainAt(c, from), b = chainAt(c, to);
    return { id: t.id, kind: t.kind, stops: b[1] - a[1], stoppedShare: (b[0] - a[0]) / winMs, follows: b[2] - a[2], incompletes: b[3] - a[3] };
  });

  const interval = (n: number) => (n > 0 ? winMs / 1000 / n : null);
  return {
    windowMs: [from, to],
    line: m.line,
    throughput: { units, perHour: units / hours, perShift: (units * m.shiftMs) / winMs },
    labourMinPerUnit: units > 0 ? labourMs / 60000 / units : null,
    intervalS: interval(units),
    intervalPerLineS: perLine.map(interval),
    leadTimeMin: { mean: leads.length > 0 ? leadSum / leads.length : null, p90: percentile(leads, 0.9), n: leads.length },
    wip: { mean: (wipCumAt(s.wip.log, to) - wipCumAt(s.wip.log, from)) / winMs },
    workersAssigned: assigned,
    stations,
    bottleneck,
    conservation: {
      unitsCreated: s.units.length,
      unitsCompleted: completed,
      unitsInProcess: inProcess,
      parts: m.buffers
        .filter((b) => b.kind === "parts")
        .map((b) => ({ part: b.part, buffer: b.id, arrived: s.buf[b.idx].arrived, consumed: s.buf[b.idx].consumed, inBuffers: s.buf[b.idx].level })),
      workers: { created: s.workersCreated, assigned, reserve: s.reserve.length },
    },
    incomplete: { events: s.incEvents, unitsRepaired: s.unitsRepaired },
    transports,
  };
}
