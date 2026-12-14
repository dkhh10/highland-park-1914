// KPI report (sim_api.md section 5) with the D001 definitions:
// 1 labour minutes per unit = paid worker-minutes of all workers assigned to the line in the
//   window (idle, blocked, waiting and allowance included) / units completed in the window
// 2 throughput = units completed in the window; perShift scales to one shift of the state's length
// 3 interval = window / units completed (all lines), also per line
// 4 lead time = boundary end - boundary start, for units whose end falls in the window
// 5 WIP = time-average of units between the boundary events
// The integrals are read from change logs, so this function does not modify the state.

import type { Model } from "../model/types";
import type { KpiReport, StationKpi, StockKpi, TransportKpi } from "../types";
import { BUF_LOG_STRIDE, CHAIN_LOG_STRIDE, DONE_LOG_STRIDE, LOG_STRIDE, NPH, PH_INDEX, type BufferRt, type ChainRt, type SimState, type StationRt } from "../model/state";
import { consumersOf } from "../model/view";

/**
 * Parts-buffer log at time t (sim v0.5): integrals [level x ms, waiting x ms, ms empty, ms full]
 * up to t, and the state in force at t. Counts (arrived, consumed) are those of events strictly
 * before t when `before` is set, so a window [from, to) counts what happened in it, like unit
 * completions.
 */
function bufAt(b: BufferRt, t: number, before = false): { cumL: number; cumW: number; cumE: number; cumF: number; level: number; cap: number; arrived: number; consumed: number; k: number } {
  const L = b.log, S = BUF_LOG_STRIDE, n = L.length / S;
  let lo = 0, hi = n - 1, idx = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (before ? L[mid * S] < t : L[mid * S] <= t) {
      idx = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  if (idx < 0) return { cumL: 0, cumW: 0, cumE: 0, cumF: 0, level: 0, cap: b.cap, arrived: 0, consumed: 0, k: -1 };
  const k = idx * S, dt = t - L[k], lev = L[k + 2], cap = L[k + 9];
  return {
    cumL: L[k + 1] + lev * dt, cumW: L[k + 3] + L[k + 4] * dt, cumE: L[k + 7] + (lev <= 0 ? dt : 0), cumF: L[k + 8] + (lev >= cap ? dt : 0),
    level: lev, cap, arrived: L[k + 5], consumed: L[k + 6], k: idx,
  };
}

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
    // sim v0.6: walking share of a stationary_gang step (walking is counted as work above)
    const k = s.floor && m.transports[d.line].kind === "stationary_gang" ? m.transports[d.line].stations.indexOf(d.idx) : -1;
    const walk = k >= 0 && s.floor ? { walkShare: total > 0 ? (wipCumAt(s.floor.walk[k], to) - wipCumAt(s.floor.walk[k], from)) / total : 0 } : {};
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
      ...walk,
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

  // ---- bottleneck (rule v0.2, sim_api.md section 5)
  const qualifies = (k: StationKpi) => k.active && k.workerMinutes > 0 && k.starvedShare <= k.utilisation;
  let best = -1;
  stations.forEach((k, i) => {
    if (!qualifies(k)) return;
    if (best < 0 || k.utilisation > stations[best].utilisation) best = i;
  });
  // Capacity of a station in the window: units it would complete if it never waited (starved,
  // blocked, parts, allowance) = window x average crew working in parallel / mean cycle. Team
  // stations: the cycle already divides by the men who share one unit, so the factor is 1.
  // Relative standard error of a mean cycle over n units: at most spread / sqrt(6 n) (a symmetric
  // triangular draw of half-width `spread` has CV spread / sqrt(6); a cycle of several drawn
  // operations varies less).
  const winMin = winMs / 60000;
  const cap = stations.map((k, i) => {
    const d = m.stations[i];
    if (!k.active || d.role !== "work" || k.unitsDone <= 0 || !(k.cycleMeanS !== null && k.cycleMeanS > 0)) return null;
    const crew = d.mode === "parallel" ? k.workerMinutes / winMin : 1;
    return { kappa: (winMs / 1000) * crew / k.cycleMeanS, rse: m.perf.spread / Math.sqrt(6 * k.unitsDone) };
  });
  const perShift = (x: number) => (x * m.shiftMs) / winMs;
  const chainCeil = (): number | null => {
    let c: number | null = null;
    m.transports.forEach((t) => {
      const rt = s.ch[t.idx];
      if (t.kind !== "paced_chain" || !rt || !(t.pitchM > 0) || !(rt.speed > 0)) return;
      const v = (m.shiftMs / 1000) * rt.speed / t.pitchM;
      c = c === null ? v : Math.min(c, v);
    });
    return c;
  };
  let bottleneck: KpiReport["bottleneck"];
  if (best >= 0) {
    // Binding set: the primary and every qualifying station whose capacity is within two
    // standard errors of the smallest qualifying capacity (indistinguishable at the window's own
    // precision). Relieving one member of a set of several cannot lift output past the others.
    const q = stations.map((k, i) => (qualifies(k) ? cap[i] : null));
    let lo = -1;
    q.forEach((c, i) => {
      if (c && (lo < 0 || c.kappa < (q[lo] as { kappa: number }).kappa)) lo = i;
    });
    const inSet = stations.map((_, i) => i === best);
    if (lo >= 0) {
      const cl = q[lo]!;
      q.forEach((c, i) => {
        if (!c) return;
        const a = c.rse * c.kappa, b = cl.rse * cl.kappa;
        const tol = 2 * Math.sqrt(a * a + b * b);
        if (c.kappa - cl.kappa <= tol) inSet[i] = true;
      });
    }
    let next: number | null = chainCeil();
    cap.forEach((c, i) => {
      if (c && !inSet[i]) next = next === null ? perShift(c.kappa) : Math.min(next, perShift(c.kappa));
    });
    const ids = stations.filter((_, i) => inSet[i]).map((k) => k.id);
    bottleneck = {
      kind: "station", stationId: stations[best].id, transportId: null, stations: ids, nextCapacityPerShift: next,
      rule: "v0.2: primary = highest utilisation among stations not starved more than they work (ties to the upstream station); binding set = the primary and every such station whose capacity (measuring span x parallel crew / mean cycle) is within two standard errors of the smallest; relieving one member of a set of several cannot lift output beyond the others",
    };
  } else {
    const chain = m.transports.find((t) => t.kind === "paced_chain");
    let next: number | null = null;
    cap.forEach((c) => {
      if (c) next = next === null ? perShift(c.kappa) : Math.min(next, perShift(c.kappa));
    });
    bottleneck = chain
      ? { kind: "transport", stationId: null, transportId: chain.id, stations: [], nextCapacityPerShift: next, rule: "every station is starved more than it works: the paced chain sets the rate" }
      : { kind: "none", stationId: null, transportId: null, stations: [], nextCapacityPerShift: null, rule: "every station is starved more than it works: the line is starved from outside" };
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
  if (s.floor) for (const L of s.floor.locs) mark(L.u);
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

  // ---- stocks (sim v0.5): every parts buffer, from its change log
  let waitPartMs = 0;
  m.stations.forEach((d) => {
    const a = stationCumAt(s.st[d.idx], from)[PH_INDEX.wait_part], b = stationCumAt(s.st[d.idx], to)[PH_INDEX.wait_part];
    waitPartMs += b - a;
  });
  const stocks: StockKpi[] = m.buffers.filter((b) => b.kind === "parts" && !b.removed).map((bd) => {
    const r = s.buf[bd.idx];
    const a = bufAt(r, from), z = bufAt(r, to);
    const ca = bufAt(r, from, true), cz = bufAt(r, to, true);
    // extremes over the levels in force in [from, to): from t = 0 the running extremes of the
    // entry in force just before `to` (exact with a trimmed log); otherwise a scan of the window
    // (inside the retained history, so exact as well)
    const L = r.log, S = BUF_LOG_STRIDE;
    let lo = a.level, hi = a.level;
    if (from === 0 && cz.k >= 0) {
      lo = L[cz.k * S + 10];
      hi = L[cz.k * S + 11];
    } else {
      for (let k = Math.max(0, a.k + 1); k * S < L.length && L[k * S] < to; k++) {
        lo = Math.min(lo, L[k * S + 2]);
        hi = Math.max(hi, L[k * S + 2]);
      }
    }
    const si = m.supplies.findIndex((x) => x.buf === bd.idx);
    const role = bd.role === "wip" || bd.role === "transfer" ? "parts" : bd.role;
    return {
      buffer: bd.id, part: bd.part, role, stations: consumersOf(m, bd.idx),
      capacity: z.cap, level: z.level,
      levelMean: (z.cumL - a.cumL) / winMs, levelMin: lo, levelMax: hi,
      emptyShare: (z.cumE - a.cumE) / winMs, fullShare: (z.cumF - a.cumF) / winMs,
      arrived: cz.arrived - ca.arrived, consumed: cz.consumed - ca.consumed,
      waitMin: (z.cumW - a.cumW) / 60000,
      supply: si >= 0 ? { id: m.supplies[si].id, kind: m.supplies[si].kind, orders: s.sup[si].orders, refused: s.sup[si].refused, onOrder: s.sup[si].onOrder } : null,
    };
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
        .map((b) => ({ part: b.part, buffer: b.id, arrived: s.buf[b.idx].arrived, consumed: s.buf[b.idx].consumed, returned: s.buf[b.idx].returned, inBuffers: s.buf[b.idx].level })),
      workers: { created: s.workersCreated, assigned, reserve: s.reserve.length },
    },
    incomplete: { events: s.incEvents, unitsRepaired: s.unitsRepaired },
    transports,
    waitPartMin: waitPartMs / 60000,
    stocks,
  };
}
