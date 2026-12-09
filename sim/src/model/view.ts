// Read-only views of the model and of the running state for the 3D world and the UI
// (sim_api.md section 6). Pure functions of (model, state): nothing here writes to the state,
// draws a random number or schedules an event, so calling them never changes stateHash().
//
// layout() is static (one call per scenario load); view() is a frame of the current state.
// Together they let a renderer place every entity without guessing:
//   - a unit on a paced chain is at distanceM metres along that transport from its entry
//     (the transport's own 1-D axis, in metres) and s = distanceM / lengthM in 0..1;
//   - a unit on a hand slide or bench sits at a station (ordinal k of n on its line); while
//     the push to the next position is being worked it is reported as moving with progress;
//   - a unit in a WIP buffer has its index in the buffer (0 = next out);
//   - every worker has a station (or none = reserve pool), a state, the unit and the
//     operation he is working on with its start and expected end time.

import type { Model, StationDef } from "./types";
import type { ChainRt, Job, Phase, SimState } from "./state";
import type {
  BufferView, Layout, StationView, TransportView, UnitPlace, UnitView, ViewState, WorkerView, WorkerViewState, OpView,
} from "../types";

export const STATE_OF: Record<Phase, WorkerViewState> = { work: "working", done: "blocked", idle: "starved", wait_part: "waiting_part", rest: "resting" };

/**
 * The one worker-state vocabulary (sim_api.md section 4 and 6): the state of worker w as view()
 * reports it. The runtime calls this for every "worker.state" event, so the last event per
 * worker always equals view(). Team station: the first min(crew, maxEffectiveMen) men share the
 * crew's phase while it works, the rest are "idle"; bench: the man's own phase; reserve: "off".
 */
export function workerState(m: Model, s: SimState, w: number): WorkerViewState {
  const si = s.wk[w].st;
  if (si < 0) return "off";
  const d = m.stations[si];
  if (d.mode !== "team") return STATE_OF[s.wk[w].job.phase];
  const st = s.st[si];
  const eff = st.job.phase === "work" ? Math.min(st.workers.length, d.maxMen) : st.workers.length;
  const k = st.workers.indexOf(w);
  return k >= 0 && k < eff ? STATE_OF[st.job.phase] : "idle";
}

function odometer(c: ChainRt, now: number): number {
  return c.running ? c.odo0 + (c.speed * (now - c.t0)) / 1000 : c.odo0;
}

export function buildLayout(m: Model): Layout {
  return {
    schema: "layout/0.1",
    scenario: m.id,
    line: m.line,
    state: m.state,
    unitKind: m.unitKind,
    shiftMs: m.shiftMs,
    transports: m.transports.map((t) => ({
      id: t.id,
      kind: t.kind,
      lengthM: t.kind === "paced_chain" ? t.lengthM : null,
      pitchM: t.kind === "paced_chain" ? t.pitchM : null,
      speedMps: t.kind === "paced_chain" ? t.speedMps : null,
      stations: t.stations.map((si) => m.stations[si].id),
      repairStation: t.repair >= 0 ? m.stations[t.repair].id : null,
      entryBuffer: t.entryBuf >= 0 ? m.buffers[t.entryBuf].id : null,
      incompletePolicy: t.policy,
      followToleranceM: t.policy === "follow" ? t.toleranceM : null,
      followFallback: t.fallback,
      pushOp: t.pushOp,
    })),
    stations: m.stations.map((d) => {
      const tr = m.transports[d.line];
      const zoned = tr.kind === "paced_chain" && d.role === "work";
      return {
        id: d.id,
        transport: tr.id,
        ordinal: tr.stations.indexOf(d.idx),
        role: d.role,
        mode: d.mode,
        ops: d.ops.slice(),
        workersInitial: d.workers,
        maxEffectiveMen: d.mode === "team" ? d.maxMen : null,
        zone: zoned ? { startM: d.atM, endM: d.atM + d.zoneM } : null,
      };
    }),
    buffers: m.buffers.map((b) => ({
      id: b.id,
      kind: b.kind,
      part: b.part,
      capacityInitial: b.capacity,
      between: b.between ? [m.stations[b.between[0]].id, m.stations[b.between[1]].id] : null,
    })),
  };
}

function opOf(d: StationDef, job: Job): OpView | null {
  if (job.phase !== "work" || job.unit < 0) return null;
  return { id: d.role === "repair" ? "repair" : d.ops[job.opIdx], startT: job.opStart, endT: job.opEnd };
}

/** Where a unit held by station d goes when its push operation ends (hand_slide only). */
function pushTarget(m: Model, d: StationDef): string {
  const tr = m.transports[d.line];
  const pos = tr.stations.indexOf(d.idx);
  if (pos === tr.stations.length - 1) return "exit";
  const wip = m.buffers.find((b) => b.between !== null && b.between[0] === d.idx);
  return wip ? wip.id : m.stations[tr.stations[pos + 1]].id;
}

export function buildView(m: Model, s: SimState): ViewState {
  const now = s.now;
  const place: (UnitPlace | null)[] = new Array<UnitPlace | null>(s.units.length).fill(null);

  // ---- transports and units on paced chains
  const transports: TransportView[] = m.transports.map((t) => {
    const c = s.ch[t.idx];
    if (!c) return { id: t.id, kind: t.kind, running: null, speedMps: null, odometerM: null, stoppedBy: [], units: [] };
    const odo = odometer(c, now);
    // Entry odometer of each unit on the chain = its exit trigger - line length (no extra state kept).
    const entryO: Record<string, number> = {};
    for (const tg of c.trig) if (tg.k === "exit") entryO[String(tg.u)] = tg.o - t.lengthM;
    for (const u of c.units) {
      const o0 = entryO[String(u)];
      const dist = o0 === undefined ? t.lengthM : Math.min(t.lengthM, Math.max(0, odo - o0));
      place[u] = { kind: "transport", transport: t.id, distanceM: dist, s: t.lengthM > 0 ? dist / t.lengthM : 0 };
    }
    const stoppedBy = c.reasons.map((r) => {
      const [si, u] = r.split(":");
      return { station: m.stations[Number(si)].id, unit: Number(u) };
    });
    return { id: t.id, kind: t.kind, running: c.running && c.speed > 0, speedMps: c.speed, odometerM: odo, stoppedBy, units: c.units.slice() };
  });

  // ---- stations and workers
  const workers: WorkerView[] = s.wk.map((w) => ({ id: w.id, station: null, transport: null, state: "off", unit: null, op: null, following: false }));
  const stations: StationView[] = m.stations.map((d) => {
    const st = s.st[d.idx];
    const tr = m.transports[d.line];
    const zoneEnd = d.atM + d.zoneM;
    const following = (u: number): boolean => {
      const p = u >= 0 ? place[u] : null;
      return p !== null && p.kind === "transport" && d.role === "work" && p.distanceM > zoneEnd + 1e-9;
    };
    const ids = st.workers.map((w) => s.wk[w].id);
    for (const w of st.workers) {
      workers[w].station = d.id;
      workers[w].transport = tr.id;
    }
    if (d.mode === "team") {
      const job = st.job;
      const eff = job.phase === "work" ? Math.min(st.workers.length, d.maxMen) : st.workers.length;
      const op = opOf(d, job);
      st.workers.forEach((w, k) => {
        const v = workers[w];
        if (k < eff) {
          v.state = STATE_OF[job.phase];
          v.unit = job.unit >= 0 && job.phase !== "idle" ? job.unit : null;
          v.op = op;
          v.following = job.phase === "work" && following(job.unit);
        } else v.state = "idle"; // beyond maxEffectiveMen: present, adds no speed (as in the accounting)
      });
      // Units held at the station (hand_slide position, repair queue); chain units are placed above.
      if (job.unit >= 0 && place[job.unit] === null) {
        const pushing = tr.pushOp !== null && job.phase === "work" && d.ops[job.opIdx] === tr.pushOp;
        place[job.unit] = {
          kind: "station", station: d.id, worker: null,
          state: job.phase === "done" ? "done" : job.phase === "work" ? "in_work" : "waiting",
          motion: pushing ? { to: pushTarget(m, d), startT: job.opStart, endT: job.opEnd, progress: job.opEnd > job.opStart ? Math.min(1, (now - job.opStart) / (job.opEnd - job.opStart)) : 1 } : null,
        };
      }
      for (const u of st.queue) if (place[u] === null) place[u] = { kind: "station", station: d.id, worker: null, state: "queued", motion: null };
      return {
        id: d.id, transport: tr.id, workers: ids, target: st.target, phase: job.phase,
        unit: job.unit >= 0 ? job.unit : null, op, queue: st.queue.slice(), holdingChain: st.stopFor.length > 0,
      };
    }
    // bench: one job per worker
    for (const w of st.workers) {
      const job = s.wk[w].job;
      const v = workers[w];
      v.state = STATE_OF[job.phase];
      v.unit = job.unit >= 0 ? job.unit : null;
      v.op = opOf(d, job);
      if (job.unit >= 0 && place[job.unit] === null) {
        place[job.unit] = { kind: "station", station: d.id, worker: s.wk[w].id, state: job.phase === "work" ? "in_work" : "waiting", motion: null };
      }
    }
    return { id: d.id, transport: tr.id, workers: ids, target: st.target, phase: null, unit: null, op: null, queue: [], holdingChain: false };
  });

  // ---- buffers
  const buffers: BufferView[] = m.buffers.map((b) => {
    const r = s.buf[b.idx];
    if (b.kind === "wip") r.items.forEach((u, k) => { if (place[u] === null) place[u] = { kind: "buffer", buffer: b.id, index: k }; });
    return { id: b.id, kind: b.kind, part: b.part, level: b.kind === "wip" ? r.items.length : r.level, capacity: r.cap, units: b.kind === "wip" ? r.items.slice() : [] };
  });

  // ---- units in process (the same places the conservation ledger scans)
  const units: UnitView[] = [];
  for (const u of s.units) {
    const p = place[u.id];
    if (p === null) continue; // completed: no longer in the model
    units.push({ id: u.id, transport: m.transports[u.ln].id, createdT: u.cr, place: p, incompleteOps: u.inc });
  }
  return { schema: "view/0.1", t: now, units, workers, stations, transports, buffers };
}
