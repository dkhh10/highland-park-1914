// Read-only views of the model and of the running state for the 3D world and the UI
// (sim_api.md section 6). Pure functions of (model, state): nothing here writes to the state,
// draws a random number or schedules an event, so calling them never changes stateHash().
//
// layout() describes the live geometry: it changes only when the geometry version changes
// (segments, sim v0.4); view() is a frame of the current state and reports that version.
// Together they let a renderer place every entity without guessing:
//   - a unit on a paced chain is at distanceM metres along that transport from its entry
//     (the transport's own 1-D axis, in metres) and s = distanceM / lengthM in 0..1;
//   - a unit on a hand slide or bench sits at a station (ordinal k of n on its line); while
//     the push to the next position is being worked it is reported as moving with progress;
//   - a unit in a WIP buffer has its index in the buffer (0 = next out);
//   - every worker has a station (or none = reserve pool), a state, the unit and the
//     operation he is working on with its start and expected end time.

import type { Model, StationDef } from "./types";
import { routeStep, type ChainRt, type FloorRt, type GangPhase, type Job, type Phase, type SimState } from "./state";
import { segmentOfStation, segmentView } from "./geometry";
import type {
  BufferView, FloorLayout, FloorView, Layout, StationView, TransportView, UnitPlace, UnitView, ViewState, WorkerView, WorkerViewState, OpView,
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
  if (s.floor && m.transports[d.line].kind === "stationary_gang") return floorWorkerState(m, s.floor, d, w);
  if (d.mode !== "team") return STATE_OF[s.wk[w].job.phase];
  const st = s.st[si];
  const eff = st.job.phase === "work" ? Math.min(st.workers.length, d.maxMen) : st.workers.length;
  const k = st.workers.indexOf(w);
  return k >= 0 && k < eff ? STATE_OF[st.job.phase] : "idle";
}

export const GANG_STATE: Record<GangPhase, WorkerViewState> = { idle: "starved", walk: "walking", wait_part: "waiting_part", work: "working", rest: "resting" };

/** A man of a stationary_gang floor (sim v0.6): his gang's state (beyond maxEffectiveMen while it works: idle); a carrier walks on a truck round. */
function floorWorkerState(m: Model, fl: FloorRt, d: StationDef, w: number): WorkerViewState {
  if (d.role === "carrier") {
    const C = fl.carriers.find((x) => x.w === w);
    return C && C.round >= 0 ? "walking" : "starved";
  }
  const G = fl.gangs.find((x) => x.st === d.idx && x.men.includes(w));
  if (!G) return "idle";
  if (G.phase === "work" && G.men.indexOf(w) >= d.maxMen) return "idle";
  return GANG_STATE[G.phase];
}

/** Gang ids: "<station>.g<n>", n = 1.. in gang order within the station. */
export function gangIds(m: Model, fl: FloorRt): string[] {
  const n: Record<string, number> = {};
  return fl.gangs.map((G) => {
    const id = m.stations[G.st].id;
    n[id] = (n[id] ?? 0) + 1;
    return `${id}.g${n[id]}`;
  });
}

function floorLayout(m: Model, ti: number): FloorLayout | undefined {
  const t = m.transports[ti], f = t.floor;
  if (!f) return undefined;
  return {
    rows: f.rows, locationsPerRow: f.perRow, spacingM: f.spacingM, source: { atM: f.sourceAtM, offsetM: f.sourceOffsetM },
    steps: t.stations.map((si) => m.stations[si].id), carrierStation: f.carrier >= 0 ? m.stations[f.carrier].id : null,
    components: f.comps.map((c) => ({ id: c.id, step: m.stations[t.stations[c.step]].id, truckLoad: c.load, truckGang: c.men })),
  };
}

function floorView(m: Model, s: SimState, fl: FloorRt): FloorView {
  const t = m.transports[fl.tr], f = t.floor as NonNullable<typeof t.floor>;
  const ids = gangIds(m, fl);
  const atOf = (i: number) => ((i % f.perRow) + 0.5) * f.spacingM;
  const steps = t.stations.map((si) => m.stations[si]);
  return {
    transport: t.id,
    locations: fl.locs.map((L, i) => ({
      index: i, row: Math.floor(i / f.perRow), atM: atOf(i), unit: L.u >= 0 ? L.u : null,
      nextStep: L.stage < steps.length ? steps[L.stage].id : null,
      gang: L.gang >= 0 && fl.gangs[L.gang].men.length > 0 ? ids[L.gang] : null,
      kits: steps.map((d, k) => ({ step: d.id, delivered: L.kits[k], needed: f.comps.filter((c) => c.step === k).length })),
    })),
    gangs: fl.gangs.flatMap((G, g) => G.men.length === 0 ? [] : [{
      id: ids[g], station: m.stations[G.st].id, men: G.men.map((w) => s.wk[w].id), state: GANG_STATE[G.phase] as FloorView["gangs"][number]["state"],
      location: G.loc >= 0 ? G.loc : null, row: G.row, atM: G.x,
      from: G.phase === "walk" ? { row: G.fromRow, atM: G.fromX } : null,
      startT: G.phase === "walk" || G.phase === "work" || G.phase === "rest" ? G.t0 : null,
      endT: G.phase === "walk" || G.phase === "work" || G.phase === "rest" ? G.t1 : null,
      unit: G.loc >= 0 && fl.locs[G.loc].u >= 0 ? fl.locs[G.loc].u : null,
    }]),
    carriers: fl.carriers.flatMap((C) => C.w < 0 ? [] : [{ worker: s.wk[C.w].id, state: C.round >= 0 ? "walking" as const : "starved" as const, round: C.round >= 0 ? C.round : null }]),
    rounds: fl.rounds.flatMap((R, r) => R === null ? [] : [{
      id: r, component: f.comps[R.c].id, step: steps[f.comps[R.c].step].id, row: R.row, men: R.men.map((k) => s.wk[fl.carriers[k].w].id),
      sourceAtM: f.sourceAtM, locations: R.locs.slice(), atM: R.locs.map(atOf), dropT: R.dropT.slice(), startT: R.t0, endT: R.t1,
    }]),
    callsWaiting: fl.dem.reduce((n, D) => n + D.length / 2, 0),
  };
}

function odometer(c: ChainRt, now: number): number {
  return c.running ? c.odo0 + (c.speed * (now - c.t0)) / 1000 : c.odo0;
}

export function buildLayout(m: Model, s: SimState): Layout {
  const g = s.geo;
  return {
    schema: "layout/0.2",
    scenario: m.id,
    line: m.line,
    state: m.state,
    unitKind: m.unitKind,
    shiftMs: m.shiftMs,
    shiftStartClockMs: m.shiftStartClockMs,
    geometryVersion: g.version,
    segments: g.segments.map((x) => segmentView(m, s, x)),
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
      ...(t.xferIn !== undefined ? { entryTransfer: m.buffers[t.xferIn].id } : {}),
      ...(t.xferOut !== undefined ? { exitTransfer: m.buffers[t.xferOut].id } : {}),
      ...(t.floor ? { floor: floorLayout(m, t.idx) } : {}),
    })),
    stations: m.stations.filter((d) => !d.removed).map((d) => {
      const tr = m.transports[d.line];
      const zoned = tr.kind === "paced_chain" && d.role === "work";
      const seg = segmentOfStation(g, d.idx);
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
        side: d.side,
        sideParam: d.sideParam,
        segment: seg ? seg.id : null,
      };
    }),
    buffers: m.buffers.filter((b) => !b.removed).map((b) => ({
      id: b.id,
      kind: b.kind,
      part: b.part,
      capacityInitial: b.capacity,
      between: b.between ? [m.stations[b.between[0]].id, m.stations[b.between[1]].id] : null,
      role: b.role,
      stations: consumersOf(m, b.idx),
      transport: transportOf(m, b.idx),
    })),
  };
}

/** Stations that consume from buffer bi (live geometry: consumption moves with a station's whole work, segments). */
export function consumersOf(m: Model, bi: number): string[] {
  return m.stations.filter((d) => !d.removed && d.consumes.some((c) => c.buf === bi)).map((d) => d.id);
}

/** The transport whose entry or exit buffer bi is, else null. */
function transportOf(m: Model, bi: number): string | null {
  const t = m.transports.find((x) => x.entryBuf === bi || x.exitBuf === bi);
  return t ? t.id : null;
}

/** The operation a job is working on, by the routing of its unit (sim v0.4: per-unit routing). */
function opOf(s: SimState, d: StationDef, job: Job): OpView | null {
  if (job.phase !== "work" || job.unit < 0) return null;
  return { id: d.role === "repair" ? "repair" : (jobOp(s, d, job) as string), startT: job.opStart, endT: job.opEnd };
}

function jobOp(s: SimState, d: StationDef, job: Job): string | null {
  if (job.unit < 0 || d.role === "repair") return null;
  const ops = routeStep(s, job.unit, d.idx).o;
  return job.opIdx < ops.length ? ops[job.opIdx] : null;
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
      return si === "exit"
        ? { station: null, unit: Number(u), reason: "exit_full" as const }
        : { station: m.stations[Number(si)].id, unit: Number(u), reason: "line_stop" as const };
    });
    return { id: t.id, kind: t.kind, running: c.running && c.speed > 0, speedMps: c.speed, odometerM: odo, stoppedBy, units: c.units.slice() };
  });

  // ---- stations and workers
  const workers: WorkerView[] = s.wk.map((w) => ({ id: w.id, station: null, transport: null, state: "off", unit: null, op: null, following: false }));
  const fl = s.floor;
  const gIds = fl ? gangIds(m, fl) : [];
  const stations: StationView[] = m.stations.filter((d) => !d.removed).map((d) => {
    const st = s.st[d.idx];
    const tr = m.transports[d.line];
    if (fl && tr.kind === "stationary_gang") {
      // sim v0.6: men in gangs or carriers; units sit at locations (placed below)
      for (const w of st.workers) {
        const v = workers[w];
        v.station = d.id;
        v.transport = tr.id;
        v.state = workerState(m, s, w);
      }
      fl.gangs.forEach((G, g) => {
        if (G.st !== d.idx || G.phase !== "work") return;
        const u = fl.locs[G.loc].u;
        const op = { id: d.ops[0], startT: G.t0, endT: G.t1 };
        G.men.forEach((w, k) => {
          if (k >= d.maxMen) return;
          workers[w].unit = u;
          workers[w].op = op;
        });
        void gIds[g];
      });
      return { id: d.id, transport: tr.id, workers: st.workers.map((w) => s.wk[w].id), target: st.target, phase: null, unit: null, op: null, queue: [], holdingChain: false };
    }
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
      const op = opOf(s, d, job);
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
        const pushing = tr.pushOp !== null && job.phase === "work" && jobOp(s, d, job) === tr.pushOp;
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
      v.op = opOf(s, d, job);
      if (job.unit >= 0 && place[job.unit] === null) {
        place[job.unit] = { kind: "station", station: d.id, worker: s.wk[w].id, state: job.phase === "work" ? "in_work" : "waiting", motion: null };
      }
    }
    return { id: d.id, transport: tr.id, workers: ids, target: st.target, phase: null, unit: null, op: null, queue: [], holdingChain: false };
  });

  // ---- buffers
  const buffers: BufferView[] = m.buffers.filter((b) => !b.removed).map((b) => {
    const r = s.buf[b.idx];
    if (b.kind === "wip") r.items.forEach((u, k) => { if (place[u] === null) place[u] = { kind: "buffer", buffer: b.id, index: k }; });
    const level = b.kind === "wip" ? r.items.length : r.level;
    let waiting = r.waiters.length;
    if (b.role === "line_exit") m.transports.forEach((t, ti) => { const c = s.ch[ti]; if (t.exitBuf === b.idx && c) waiting += c.held.length; });
    const si = m.supplies.findIndex((x) => x.buf === b.idx);
    return {
      id: b.id, kind: b.kind, part: b.part, level, capacity: r.cap, units: b.kind === "wip" ? r.items.slice() : [],
      role: b.role, fill: r.cap > 0 ? level / r.cap : 0, waiting,
      supply: si >= 0 ? { id: m.supplies[si].id, kind: m.supplies[si].kind, onOrder: s.sup[si].onOrder } : null,
    };
  });

  const locOf: Record<string, { index: number; row: number; atM: number }> = {};
  if (fl) {
    const t = m.transports[fl.tr], f = t.floor as NonNullable<typeof t.floor>;
    const rowLen = f.perRow * f.spacingM;
    fl.locs.forEach((L, i) => {
      if (L.u < 0 || place[L.u] !== null) return;
      const atM = ((i % f.perRow) + 0.5) * f.spacingM;
      place[L.u] = { kind: "transport", transport: t.id, distanceM: atM, s: atM / rowLen };
      locOf[String(L.u)] = { index: i, row: Math.floor(i / f.perRow), atM };
    });
  }

  // ---- units in process (the same places the conservation ledger scans)
  const units: UnitView[] = [];
  const ms = m.milestones;
  for (const u of s.units) {
    const p = place[u.id];
    if (p === null) continue; // completed: no longer in the model
    const v: UnitView = { id: u.id, transport: m.transports[u.ln].id, createdT: u.cr, place: p, incompleteOps: u.inc };
    if (ms) v.stage = u.sg !== undefined ? ms[u.sg].id : null;
    if (fl && Object.prototype.hasOwnProperty.call(locOf, String(u.id))) v.location = locOf[String(u.id)];
    units.push(v);
  }
  const segments = s.geo.segments.map((x) => segmentView(m, s, x));
  const view: ViewState = { schema: "view/0.2", t: now, geometryVersion: s.geo.version, segments, units, workers, stations, transports, buffers };
  if (fl) view.floor = floorView(m, s, fl);
  return view;
}
