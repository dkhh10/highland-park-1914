// Runtime of the slice-3 network model (scenario schema "netscenario/0.1", sim/src/net/model.ts).
// Deterministic like the line engine (sim_api.md section 1): integer ms clock, one named sfc32
// stream per random purpose, plain-JSON state (snapshot = deep copy, stateHash = hash of its
// JSON), events ordered by (time, priority, insertion). Rules of the model:
// - A unit moves on when its work at a place is done and the next element has room; otherwise it
//   waits there (blocked) and is listed as a waiter of that element, first come first served.
// - Team station: one crew; elapsed time of an operation = printed time x printed crew (man-seconds)
//   x factor x pace x draw / min(men, maxMen), or the printed elapsed time for that crew size when
//   the source prints one (crewTimes). Parallel station: one man per place, man-seconds x factor x
//   pace x draw / (1 - walkShare). Machine operations: printed time, no pace, no draw, not divided.
// - Synthetic "#push" (moving the unit to the next position by hand) and "#handling" (on and off a
//   test block) are elapsed times x pace x draw.
// - Allowance: after each job the holder owes job time x a / (1 - a) of rest; waiting time pays it
//   off; what is still owed is rested before the next job starts.
// - Elastic run (block test): drawn uniform in [min, max]; cut at min (or at once once past min)
//   when a unit waits in the queue and no block is free.
// - Truck: waits for a full batch in the buffer before it, loads, travels, unloads (the units are
//   completed there), returns.
// - Sync group: all its units advance one position at once, when every occupied position is done,
//   the tail can leave, and one cycle (spacing / speed) has passed since the last advance.

import { newQueue, qPop, qPush, qPeek, type QueueState } from "../engine/queue";
import { nextUnit, streamState, type RngState } from "../engine/prng";
import { triangularInv } from "../engine/dist";
import { cloneJson, hashValue } from "../engine/hash";
import { percentile } from "../kpi/kpi";
import type { Command, KpiReport, Layout, Sim, SimEvent, Snapshot, StationKpi, StockKpi, ViewState, WorkerViewState, UnitView } from "../types";
import { bufElem, elemBuf, type Elem, type NetModel, type NetStation } from "./model";

export const NETSTATE_SCHEMA = "netstate/0.1";

const PH = ["work", "done", "idle", "wait_part", "rest"] as const;
type Phase = (typeof PH)[number];
const PI: Record<Phase, number> = { work: 0, done: 1, idle: 2, wait_part: 3, rest: 4 };
const NPH = PH.length;
const LOGS = 1 + 2 * NPH;
const AT_TRUCK = -1000000;
const AT_DONE = -2000000;
const END: Elem = 1000000000;

interface Place {
  u: number; // unit, -1 empty
  s: number; // 0 empty, 1 waiting for work, 2 in work, 3 done (blocked)
  tag: number; // flow the place is reserved for, -1 any
  arr: number; // arrival time
}

interface Holder {
  id: number; // index in the station's holder list (stable)
  men: number[]; // worker indices
  ph: Phase;
  job: boolean; // a job is in progress (work, or waiting for a pool place mid-job)
  u: number; // unit worked
  pk: number; // place worked
  op: number; // op index in the job
  opStart: number;
  opEnd: number;
  jobStart: number;
  tok: number;
  rest: number; // ms of allowance owed
  waitSince: number;
  minAt: number; // elastic run: earliest cut time
  gone: boolean; // parallel: removed (setWorkers); its place is unusable
  leaving: boolean; // parallel: leaves when its place is free
  load: number[]; // truck: units on board
}

interface StationRt {
  hs: Holder[];
  pl: Place[]; // team: the places; parallel: place k belongs to holder k; truck, overhead: none
  wt: number[]; // units waiting to enter (FIFO)
  target: number;
  cnt: number[];
  cum: number[];
  lastT: number;
  log: number[]; // [t, cum x NPH, cnt x NPH]
  done: number[]; // [t, job ms]
}

interface BufferRt {
  items: number[]; // wip: unit ids FIFO
  level: number; // parts
  cap: number;
  wt: number[]; // units waiting for room
  pw: string[]; // holders waiting for parts ("si:hid")
  arrived: number;
  consumed: number;
  log: number[]; // [t, level, holders waiting]
}

interface UnitRt {
  id: number;
  fl: number;
  pi: number; // path index of the last path element entered
  nx: Elem | null; // explicit next element (repair loop), null = follow the path
  at: Elem; // where it is: station, buffer, AT_TRUCK, AT_DONE
  ap: number; // place index (station) or truck holder id
  cr: number;
  st: number; // boundary start (main flows), -1
  en: number;
  co: number;
  rp: number; // trials failed (repairs)
}

interface SyncRt {
  last: number;
  sched: number;
  busy: boolean;
  again: boolean;
}

interface WorkerRt {
  id: string;
  st: number; // station, -1 = reserve
  vs: string; // last emitted view state
}

export interface NetState {
  schema: typeof NETSTATE_SCHEMA;
  now: number;
  seed: number;
  q: QueueState;
  rng: Record<string, RngState>;
  evSeq: number;
  units: UnitRt[];
  st: StationRt[];
  buf: BufferRt[];
  pools: { used: number; wt: string[] }[];
  sync: SyncRt[];
  wk: WorkerRt[];
  reserve: number[];
  opFactor: Record<string, number>;
  wip: { n: number; cum: number; lastT: number; log: number[] };
  fails: number[]; // times of failed trials
  cmds: (Command & { t: number })[];
}

/** KPI report of the network model: the common report plus a breakdown by labour group and flow. */
export interface NetKpiReport extends KpiReport {
  net: {
    groups: { group: string; workers: number; workerMinutes: number; labourMinPerUnit: number | null }[];
    flows: { flow: string; main: boolean; units: number }[];
    failedTrials: number;
    headcount: number;
  };
}

export function createNetSim(m: NetModel, opts: { seed: number; logRetainMs?: number }): Sim {
  if (!Number.isInteger(opts.seed)) throw new Error(`seed must be an integer, got ${opts.seed}`);
  let s = initState(m, opts.seed);
  const listeners: ((e: SimEvent) => void)[] = [];

  // ------------------------------------------------------------------ helpers
  const emit = (type: string, f: Record<string, unknown>) => {
    const e: SimEvent = { t: s.now, seq: s.evSeq++, type, ...f };
    for (const l of listeners) l(e);
  };
  const rng = (name: string): RngState => {
    if (!Object.prototype.hasOwnProperty.call(s.rng, name)) s.rng[name] = streamState(s.seed, name);
    return s.rng[name];
  };
  const draw = (name: string): number => {
    const sp = m.perf.spread;
    if (sp <= 0) return 1;
    return triangularInv(1 - sp, 1, 1 + sp, nextUnit(rng(name)));
  };
  const sched = (t: number, p: number, type: string, f: Record<string, unknown>) => qPush(s.q, { t, p, type, ...f });
  const code = (si: number, hid: number) => `${si}:${hid}`;
  const decode = (c: string): [number, number] => {
    const k = c.indexOf(":");
    return [Number(c.slice(0, k)), Number(c.slice(k + 1))];
  };
  const elemId = (e: Elem): string => (e === END ? "end" : e === AT_TRUCK ? "truck" : e >= 0 ? m.stations[e].id : m.buffers[elemBuf(e)].id);
  const addWaiter = (list: number[], u: number) => {
    if (!list.includes(u)) list.push(u);
  };
  const isWaitPh = (p: Phase) => p === "idle" || p === "done" || p === "wait_part";

  // ------------------------------------------------------------------ accounting
  const viewStateOf = (si: number, h: Holder, k: number): WorkerViewState => {
    const d = m.stations[si];
    if (d.kind === "overhead") return "idle";
    if (d.kind === "truck") return h.ph === "work" ? "walking" : "starved";
    if (d.kind === "team" && h.ph === "work" && k >= d.maxMen) return "idle";
    return h.ph === "work" ? "working" : h.ph === "done" ? "blocked" : h.ph === "idle" ? "starved" : h.ph === "wait_part" ? "waiting_part" : "resting";
  };
  const acc = (si: number) => {
    const r = s.st[si], d = m.stations[si];
    const dt = s.now - r.lastT;
    if (dt > 0) for (let k = 0; k < NPH; k++) r.cum[k] += r.cnt[k] * dt;
    r.lastT = s.now;
    const c = [0, 0, 0, 0, 0];
    for (const h of r.hs) {
      if (h.gone) continue;
      const n = h.men.length;
      if (d.kind === "team" && h.ph === "work") {
        const eff = Math.min(n, d.maxMen);
        c[PI.work] += eff;
        c[PI.idle] += n - eff;
      } else c[PI[h.ph]] += n;
    }
    r.cnt = c;
    const L = r.log;
    if (L.length >= LOGS && L[L.length - LOGS] === s.now) L.length -= LOGS;
    L.push(s.now, ...r.cum, ...c);
    for (const h of r.hs) {
      if (h.gone) continue;
      h.men.forEach((w, k) => {
        const v = viewStateOf(si, h, k);
        if (s.wk[w].vs !== v) {
          s.wk[w].vs = v;
          emit("worker.state", { worker: s.wk[w].id, state: v, station: d.id });
        }
      });
    }
  };
  const setPh = (si: number, h: Holder, ph: Phase) => {
    if (h.ph === ph) return;
    const was = isWaitPh(h.ph), will = isWaitPh(ph);
    if (was && !will) h.rest = Math.max(0, h.rest - (s.now - h.waitSince));
    if (!was && will) h.waitSince = s.now;
    h.ph = ph;
    acc(si);
  };
  const bufLog = (j: number) => {
    const b = s.buf[j];
    const L = b.log;
    if (L.length >= 3 && L[L.length - 3] === s.now) L.length -= 3;
    L.push(s.now, b.level, b.pw.length);
  };
  const wipChange = (dn: number) => {
    const w = s.wip;
    w.cum += w.n * (s.now - w.lastT);
    w.lastT = s.now;
    w.n += dn;
    const L = w.log;
    if (L.length >= 3 && L[L.length - 3] === s.now) L.length -= 3;
    L.push(s.now, w.cum, w.n);
  };

  // ------------------------------------------------------------------ places and routing
  const holderOf = (si: number, k: number): number => (m.stations[si].kind === "team" ? 0 : k);
  const usable = (si: number, k: number): boolean => {
    if (m.stations[si].kind === "team") return true;
    const h = s.st[si].hs[k];
    return !h.gone && !h.leaving;
  };
  const freePlaceFor = (si: number, u: number): number => {
    const d = m.stations[si];
    if (d.kind !== "team" && d.kind !== "parallel") return -1;
    const pl = s.st[si].pl;
    const fl = s.units[u].fl;
    for (let k = 0; k < pl.length; k++) if (pl[k].s === 0 && (pl[k].tag === -1 || pl[k].tag === fl) && usable(si, k)) return k;
    return -1;
  };
  /** Sync group of the place unit u would use (or uses) at station si, -1 = none. */
  const syncFor = (si: number, u: number): number => {
    const d = m.stations[si];
    if (d.sync < 0) return -1;
    const U = s.units[u];
    if (U.at === si && U.ap >= 0) return d.placeSync[U.ap];
    for (let k = 0; k < d.places.length; k++) if (d.places[k] === U.fl) return d.placeSync[k];
    for (let k = 0; k < d.places.length; k++) if (d.places[k] === -1) return d.placeSync[k];
    return -1;
  };
  const targetOf = (u: number): Elem => {
    const U = s.units[u];
    if (U.nx !== null) return U.nx;
    if (U.at >= 0) {
      const d = m.stations[U.at];
      if (d.loopTo !== null && !d.onPath.some((p) => p.flow === U.fl)) return d.loopTo;
    }
    const path = m.flows[U.fl].path;
    return U.pi + 1 < path.length ? path[U.pi + 1] : END;
  };
  /** Room for u at t: place index (station), 0 (buffer or end), -1 none. */
  const roomFor = (u: number, t: Elem): number => {
    if (t === END) {
      const ep = m.flows[s.units[u].fl].endPart;
      return ep < 0 || s.buf[ep].level < s.buf[ep].cap ? 0 : -1;
    }
    if (t < 0) {
      const b = s.buf[elemBuf(t)];
      return b.items.length < b.cap ? 0 : -1;
    }
    const d = m.stations[t];
    if (d.kind === "truck" || syncFor(t, u) >= 0) return -1;
    return freePlaceFor(t, u);
  };

  type Freed = { k: "s"; si: number; p: number } | { k: "b"; j: number } | null;
  const leave = (u: number): Freed => {
    const U = s.units[u];
    if (U.at >= 0) {
      const p = s.st[U.at].pl[U.ap];
      p.u = -1;
      p.s = 0;
      return { k: "s", si: U.at, p: U.ap };
    }
    if (U.at > AT_TRUCK && U.at < 0) {
      const j = elemBuf(U.at);
      const b = s.buf[j];
      const k = b.items.indexOf(u);
      if (k >= 0) b.items.splice(k, 1);
      return { k: "b", j };
    }
    return null;
  };
  const noteEntered = (u: number, t: Elem) => {
    const U = s.units[u];
    const path = m.flows[U.fl].path;
    let k = path.indexOf(t, Math.max(0, U.pi));
    if (k < 0) k = path.indexOf(t);
    if (k >= 0) {
      U.pi = k;
      U.nx = null;
    } else if (t < 0 && m.buffers[elemBuf(t)].loopStation >= 0) U.nx = m.buffers[elemBuf(t)].loopStation;
    else U.nx = null;
  };
  const enter = (u: number, t: Elem, k: number, from: Elem) => {
    const U = s.units[u];
    if (t < 0) {
      s.buf[elemBuf(t)].items.push(u);
      U.at = t;
      U.ap = -1;
    } else {
      const p = s.st[t].pl[k];
      p.u = u;
      p.s = 1;
      p.arr = s.now;
      U.at = t;
      U.ap = k;
    }
    noteEntered(u, t);
    emit("unit.move", { unit: u, from: elemId(from), to: elemId(t), arriveAt: s.now });
  };

  const finishUnit = (u: number) => {
    const U = s.units[u];
    const f = m.flows[U.fl];
    U.co = s.now;
    U.at = AT_DONE;
    if (f.endPart >= 0) {
      const j = f.endPart;
      const b = s.buf[j];
      b.level++;
      b.arrived++;
      bufLog(j);
      emit("part.arrive", { part: m.buffers[j].part, qty: 1, at: m.buffers[j].id, unit: u });
      wakeParts(j);
    } else {
      U.en = s.now;
      wipChange(-1);
      emit("unit.boundary.end", { unit: u });
      emit("unit.completed", { unit: u, line: f.id });
    }
  };

  const afterEnter = (u: number, t: Elem, k: number) => {
    if (t >= 0) {
      startHolder(t, holderOf(t, k));
      return;
    }
    const j = elemBuf(t);
    for (const es of m.buffers[j].elasticOf) elasticKick(es);
    // the head may be waiting for a condition this arrival completes (a truck's full batch)
    if (s.buf[j].items.length) tryAdvance(s.buf[j].items[0]);
    void u;
  };

  const wakeFreed = (f: Freed) => {
    if (!f) return;
    if (f.k === "s") {
      const h = s.st[f.si].hs[holderOf(f.si, f.p)];
      if (m.stations[f.si].kind === "parallel" && h.leaving && !h.job) retire(f.si, h);
      else startHolder(f.si, h.id);
      wakeStation(f.si);
    } else {
      wakeBufferRoom(f.j);
      const b = s.buf[f.j];
      if (b.items.length) tryAdvance(b.items[0]);
    }
  };

  /** Move u (done at a place, or at the head of a buffer) to t if there is room; else list it as t's waiter. */
  const moveTo = (u: number, t: Elem) => {
    if (t === END) {
      if (roomFor(u, END) < 0) {
        addWaiter(s.buf[m.flows[s.units[u].fl].endPart].wt, u);
        return;
      }
      const freed = leave(u);
      finishUnit(u);
      wakeFreed(freed);
      return;
    }
    if (t >= 0) {
      const d = m.stations[t];
      if (d.kind === "truck") {
        truckCheck(t);
        return;
      }
      const g = syncFor(t, u);
      if (g >= 0) {
        addWaiter(s.st[t].wt, u);
        syncCheck(g);
        return;
      }
    }
    const k = roomFor(u, t);
    if (k < 0) {
      addWaiter(t < 0 ? s.buf[elemBuf(t)].wt : s.st[t].wt, u);
      return;
    }
    const from = s.units[u].at;
    const freed = leave(u);
    enter(u, t, k, from);
    afterEnter(u, t, k);
    wakeFreed(freed);
  };

  const tryAdvance = (u: number) => {
    const U = s.units[u];
    if (U.at >= 0) {
      if (s.st[U.at].pl[U.ap].s !== 3) return;
      const g = m.stations[U.at].sync >= 0 ? m.stations[U.at].placeSync[U.ap] : -1;
      if (g >= 0) {
        syncCheck(g);
        return;
      }
    } else if (U.at > AT_TRUCK && U.at < 0) {
      if (s.buf[elemBuf(U.at)].items[0] !== u) return;
    } else return;
    moveTo(u, targetOf(u));
  };

  const wakeStation = (si: number) => {
    const d = m.stations[si];
    if (d.sync >= 0) {
      const seen: number[] = [];
      for (const g of d.placeSync) if (g >= 0 && !seen.includes(g)) {
        seen.push(g);
        syncCheck(g);
      }
      return;
    }
    if (d.kind !== "team" && d.kind !== "parallel") return;
    const r = s.st[si];
    let i = 0;
    while (i < r.wt.length) {
      const u = r.wt[i];
      if (freePlaceFor(si, u) < 0) {
        i++;
        continue;
      }
      r.wt.splice(i, 1);
      tryAdvance(u);
      i = 0; // the list may have changed through the cascade
    }
    for (const f of d.entryFlows) {
      for (;;) {
        let k = -1;
        const pl = r.pl;
        for (let x = 0; x < pl.length; x++)
          if (pl[x].s === 0 && (pl[x].tag === -1 || pl[x].tag === f) && usable(si, x)) {
            k = x;
            break;
          }
        if (k < 0) break;
        createUnit(f, si, k);
      }
    }
  };

  const wakeBufferRoom = (j: number) => {
    const b = s.buf[j];
    let guard = b.wt.length;
    while (b.wt.length && guard-- > 0) {
      const full = m.buffers[j].kind === "parts" ? b.level >= b.cap : b.items.length >= b.cap;
      if (full) break;
      const u = b.wt.shift() as number;
      tryAdvance(u);
    }
  };

  const wakeParts = (j: number) => {
    const b = s.buf[j];
    if (!b.pw.length) return;
    const list = b.pw;
    b.pw = [];
    bufLog(j);
    for (const c of list) {
      const [si, hid] = decode(c);
      startHolder(si, hid);
    }
  };

  const createUnit = (f: number, si: number, k: number) => {
    const main = m.flows[f].main;
    const u = s.units.length;
    s.units.push({ id: u, fl: f, pi: 0, nx: null, at: si, ap: k, cr: s.now, st: main ? s.now : -1, en: -1, co: -1, rp: 0 });
    const p = s.st[si].pl[k];
    p.u = u;
    p.s = 1;
    p.arr = s.now;
    emit("unit.created", { unit: u, kind: m.flows[f].id, at: m.stations[si].id });
    if (main) {
      wipChange(1);
      emit("unit.boundary.start", { unit: u });
    }
    startHolder(si, holderOf(si, k));
  };

  // ------------------------------------------------------------------ holders and jobs
  const retire = (si: number, h: Holder) => {
    h.gone = true;
    h.leaving = false;
    for (const w of h.men) {
      s.wk[w].st = -1;
      s.reserve.push(w);
      s.wk[w].vs = "off";
      emit("worker.state", { worker: s.wk[w].id, state: "off", station: null });
    }
    h.men = [];
    acc(si);
  };

  const startHolder = (si: number, hid: number) => {
    const d = m.stations[si];
    if (d.kind !== "team" && d.kind !== "parallel") return;
    const r = s.st[si];
    const h = r.hs[hid];
    if (!h || h.gone || h.job || h.ph === "rest") return;
    let k = -1;
    if (d.kind === "team") {
      if (h.men.length === 0) {
        setPh(si, h, r.pl.some((p) => p.s === 3) ? "done" : "idle");
        return;
      }
      for (let x = 0; x < r.pl.length; x++) {
        const p = r.pl[x];
        if (p.s === 1 && (k < 0 || p.arr < r.pl[k].arr)) k = x;
      }
    } else if (r.pl[hid].s === 1) k = hid;
    if (k < 0) {
      if (d.kind === "parallel" && h.leaving && r.pl[hid].s === 0) {
        retire(si, h);
        return;
      }
      setPh(si, h, (d.kind === "team" ? r.pl.some((p) => p.s === 3) : r.pl[hid].s === 3) ? "done" : "idle");
      return;
    }
    for (const c of d.consumes) {
      const b = s.buf[c.buf];
      if (b.level < c.qty) {
        const cc = code(si, hid);
        if (!b.pw.includes(cc)) b.pw.push(cc);
        bufLog(c.buf);
        setPh(si, h, "wait_part");
        return;
      }
    }
    // allowance still owed after the waiting just ended is rested before the job
    const owed = h.rest - (isWaitPh(h.ph) ? s.now - h.waitSince : 0);
    if (owed >= 1) {
      setPh(si, h, "rest");
      h.tok++;
      sched(s.now + Math.round(h.rest), 1, "rest", { s: si, h: hid, tok: h.tok });
      h.rest = 0;
      return;
    }
    for (const c of d.consumes) {
      const b = s.buf[c.buf];
      b.level -= c.qty;
      b.consumed += c.qty;
      bufLog(c.buf);
      emit("part.consume", { part: m.buffers[c.buf].part, qty: c.qty, at: d.id });
      wakeBufferRoom(c.buf);
    }
    const p = r.pl[k];
    p.s = 2;
    h.job = true;
    h.u = p.u;
    h.pk = k;
    h.op = 0;
    h.jobStart = s.now;
    beginOp(si, h);
  };

  const opMs = (d: NetStation, h: Holder, k: number): number => {
    const op = d.ops[k];
    const f = Object.prototype.hasOwnProperty.call(s.opFactor, op.id) ? s.opFactor[op.id] : 1;
    if (op.machine) return Math.round(op.baseS * f * 1000);
    const r = draw(d.kind === "team" ? `op:${d.id}` : `op:${s.wk[h.men[0]].id}`);
    const pace = m.perf.pace;
    if (op.synthetic) return Math.round(op.baseS * f * pace * r * 1000);
    if (d.kind === "team") {
      const eff = Math.min(h.men.length, d.maxMen);
      let ct: { men: number; s: number } | null = null;
      for (const c of d.crewTimes) if (c.men <= eff && (!ct || c.men > ct.men)) ct = c;
      if (ct) return Math.round(ct.s * f * pace * r * 1000);
      return Math.round((op.baseS * op.crew * f * pace * r * 1000) / eff);
    }
    return Math.round((op.baseS * op.crew * f * pace * r * 1000) / (1 - d.walkShare));
  };

  const beginOp = (si: number, h: Holder) => {
    const d = m.stations[si];
    const op = d.ops[h.op];
    if (op.pool >= 0) {
      const P = s.pools[op.pool];
      if (P.used >= m.pools[op.pool].capacity) {
        const cc = code(si, h.id);
        if (!P.wt.includes(cc)) P.wt.push(cc);
        setPh(si, h, "wait_part");
        return;
      }
      P.used++;
    }
    let dur: number;
    if (d.elastic && !op.synthetic) {
      const e = d.elastic;
      dur = e.minMs + Math.round((e.maxMs - e.minMs) * nextUnit(rng(`run:${d.id}`)));
      h.minAt = s.now + e.minMs;
    } else dur = opMs(d, h, h.op);
    h.opStart = s.now;
    h.opEnd = s.now + dur;
    h.tok++;
    sched(h.opEnd, 1, "op", { s: si, h: h.id, tok: h.tok });
    if (d.elastic && !op.synthetic && dur > d.elastic.minMs) sched(h.minAt, 2, "elmin", { s: si, h: h.id, tok: h.tok });
    setPh(si, h, "work");
    emit("op.start", { op: op.id, station: d.id, unit: h.u, workers: h.men.map((w) => s.wk[w].id), endsAt: h.opEnd });
  };

  const endOp = (si: number, h: Holder) => {
    const d = m.stations[si];
    const op = d.ops[h.op];
    emit("op.end", { op: op.id, station: d.id, unit: h.u });
    h.op++;
    if (op.pool >= 0) {
      const P = s.pools[op.pool];
      P.used--;
      if (P.wt.length) {
        const [ws, wh] = decode(P.wt.shift() as string);
        const w2 = s.st[ws].hs[wh];
        if (w2.job) beginOp(ws, w2);
      }
    }
    if (h.op < d.ops.length) {
      beginOp(si, h);
      return;
    }
    jobDone(si, h);
  };

  const jobDone = (si: number, h: Holder) => {
    const d = m.stations[si];
    const r = s.st[si];
    const u = h.u, k = h.pk;
    const jobMs = s.now - h.jobStart;
    r.done.push(s.now, jobMs);
    const a = m.perf.allowance;
    h.rest += (jobMs * a) / (1 - a);
    h.job = false;
    h.u = -1;
    h.pk = -1;
    r.pl[k].s = 3;
    if (d.fail && nextUnit(rng(`fail:${d.id}`)) < d.fail.share) {
      s.units[u].nx = bufElem(d.fail.buf);
      s.units[u].rp++;
      s.fails.push(s.now);
      emit("unit.fail", { unit: u, station: d.id, trial: s.units[u].rp });
    }
    setPh(si, h, "done");
    tryAdvance(u);
    startHolder(si, h.id);
  };

  const elasticKick = (si: number) => {
    const d = m.stations[si];
    if (!d.elastic) return;
    const r = s.st[si];
    for (let k = 0; k < r.pl.length; k++) if (r.pl[k].s === 0 && usable(si, k)) return; // a block is free
    let best: Holder | null = null;
    for (const h of r.hs) {
      if (h.gone || !h.job || h.ph !== "work" || d.ops[h.op].synthetic || s.now < h.minAt) continue;
      if (!best || h.jobStart < best.jobStart) best = h;
    }
    if (best) cutRun(si, best);
  };
  const cutRun = (si: number, h: Holder) => {
    h.tok++;
    h.opEnd = s.now;
    endOp(si, h);
  };

  // ------------------------------------------------------------------ trucks
  const truckCheck = (si: number) => {
    const d = m.stations[si];
    const T = d.truck;
    if (!T) return;
    const at = d.onPath[0].at;
    const j = elemBuf(m.flows[d.onPath[0].flow].path[at - 1]);
    const b = s.buf[j];
    const r = s.st[si];
    for (const h of r.hs) {
      if (h.gone || h.ph !== "idle" || b.items.length < T.batch) continue;
      const load = b.items.splice(0, T.batch);
      for (const u of load) {
        s.units[u].at = AT_TRUCK;
        s.units[u].ap = h.id;
        s.units[u].pi = at;
        emit("unit.move", { unit: u, from: m.buffers[j].id, to: d.id, arriveAt: s.now });
      }
      h.load = load;
      const rr = draw(`op:${d.id}`) * m.perf.pace;
      const tLoad = Math.round(T.batch * T.loadMs * rr);
      const tGo = Math.round((T.distM / T.loadedMps) * 1000 * rr);
      const tUn = Math.round(T.batch * T.unloadMs * rr);
      const tBack = Math.round((T.distM / T.emptyMps) * 1000 * rr);
      const delAt = s.now + tLoad + tGo + tUn;
      h.tok++;
      h.jobStart = s.now;
      sched(delAt, 1, "tdel", { s: si, h: h.id, tok: h.tok });
      sched(delAt + tBack, 1, "tback", { s: si, h: h.id, tok: h.tok });
      setPh(si, h, "work");
      emit("truck.round", { station: d.id, truck: h.id, units: load.slice(), deliverAt: delAt, backAt: delAt + tBack });
      wakeBufferRoom(j);
    }
  };

  // ------------------------------------------------------------------ sync groups (chain on rails)
  const syncCheck = (g: number) => {
    const R = s.sync[g];
    if (R.busy) {
      R.again = true;
      return;
    }
    R.busy = true;
    try {
      for (;;) {
        R.again = false;
        syncOnce(g);
        if (!R.again) break;
      }
    } finally {
      R.busy = false;
    }
  };
  const syncOnce = (g: number) => {
    const G = m.syncs[g];
    const R = s.sync[g];
    const n = G.stations.length;
    const P = (k: number) => s.st[G.stations[k]].pl[G.places[k]];
    let empty = true;
    for (let k = 0; k < n; k++) {
      const p = P(k);
      if (p.u >= 0) {
        empty = false;
        if (p.s !== 3) return;
      }
    }
    const head = G.stations[0];
    const hw = s.st[head].wt;
    let cand = -1;
    for (const u of hw)
      if (s.units[u].fl === G.flow) {
        cand = u;
        break;
      }
    const entry = cand < 0 && m.stations[head].entryFlows.includes(G.flow);
    if (empty && cand < 0 && !entry) return;
    const due = R.last + G.cycleMs;
    if (s.now < due) {
      if (R.sched !== due) {
        R.sched = due;
        sched(due, 3, "sync", { g });
      }
      return;
    }
    const tu = P(n - 1).u;
    let tgt: Elem = END, tk = 0;
    if (tu >= 0) {
      tgt = targetOf(tu);
      tk = roomFor(tu, tgt);
      if (tk < 0) {
        if (tgt === END) addWaiter(s.buf[m.flows[s.units[tu].fl].endPart].wt, tu);
        else addWaiter(tgt < 0 ? s.buf[elemBuf(tgt)].wt : s.st[tgt].wt, tu);
        return;
      }
    }
    R.last = s.now;
    R.sched = -1;
    if (tu >= 0) {
      const from = s.units[tu].at;
      leave(tu);
      if (tgt === END) finishUnit(tu);
      else enter(tu, tgt, tk, from);
    }
    for (let k = n - 2; k >= 0; k--) {
      const p = P(k);
      if (p.u < 0) continue;
      const u = p.u;
      const q = P(k + 1);
      q.u = u;
      q.s = 1;
      q.arr = s.now;
      p.u = -1;
      p.s = 0;
      s.units[u].at = G.stations[k + 1];
      s.units[u].ap = G.places[k + 1];
      s.units[u].pi++;
      emit("unit.move", { unit: u, from: m.stations[G.stations[k]].id, to: m.stations[G.stations[k + 1]].id, arriveAt: s.now });
    }
    let freedHead: Freed = null;
    if (cand >= 0) {
      hw.splice(hw.indexOf(cand), 1);
      const from = s.units[cand].at;
      freedHead = leave(cand);
      enter(cand, head, G.places[0], from);
    } else if (entry && P(0).u < 0) createUnit(G.flow, head, G.places[0]);
    for (let k = 0; k < n; k++) startHolder(G.stations[k], holderOf(G.stations[k], G.places[k]));
    if (tu >= 0 && tgt !== END) afterEnter(tu, tgt, tk);
    wakeFreed(freedHead);
  };

  // ------------------------------------------------------------------ events
  const handle = (ev: { type: string; [k: string]: unknown }) => {
    switch (ev.type) {
      case "op": {
        const si = ev.s as number;
        const h = s.st[si].hs[ev.h as number];
        if (h.tok !== ev.tok || !h.job) return;
        endOp(si, h);
        return;
      }
      case "elmin": {
        const si = ev.s as number;
        const h = s.st[si].hs[ev.h as number];
        const d = m.stations[si];
        if (h.tok !== ev.tok || !h.job || !d.elastic) return;
        if (s.buf[d.elastic.queue].items.length > 0) cutRun(si, h);
        return;
      }
      case "rest": {
        const si = ev.s as number;
        const h = s.st[si].hs[ev.h as number];
        if (h.tok !== ev.tok || h.ph !== "rest") return;
        setPh(si, h, "idle");
        startHolder(si, h.id);
        return;
      }
      case "tdel": {
        const si = ev.s as number;
        const h = s.st[si].hs[ev.h as number];
        if (h.tok !== ev.tok) return;
        for (const u of h.load) finishUnit(u);
        s.st[si].done.push(s.now, s.now - h.jobStart);
        h.load = [];
        return;
      }
      case "tback": {
        const si = ev.s as number;
        const h = s.st[si].hs[ev.h as number];
        if (h.tok !== ev.tok) return;
        setPh(si, h, "idle");
        truckCheck(si);
        return;
      }
      case "sync": {
        const g = ev.g as number;
        if (s.sync[g].sched === s.now) s.sync[g].sched = -1;
        syncCheck(g);
        return;
      }
    }
  };

  // worker.state for every man at t = 0, then the flow entries create their first units
  m.stations.forEach((d) => acc(d.idx));
  m.stations.forEach((d) => {
    if (d.entryFlows.length) wakeStation(d.idx);
  });

  // ------------------------------------------------------------------ commands
  const newWorker = (si: number): number => {
    let w: number;
    if (s.reserve.length) w = s.reserve.shift() as number;
    else {
      w = s.wk.length;
      s.wk.push({ id: `w${w}`, st: -1, vs: "off" });
    }
    s.wk[w].st = si;
    return w;
  };
  const apply = (cmd: Command) => {
    switch (cmd.type) {
      case "setWorkers": {
        const si = m.stations.findIndex((x) => x.id === cmd.stationId);
        if (si < 0) throw new Error(`setWorkers: unknown station ${JSON.stringify(cmd.stationId)}`);
        if (!Number.isInteger(cmd.n) || cmd.n < 0) throw new Error("setWorkers: n must be a whole number >= 0");
        const d = m.stations[si];
        const r = s.st[si];
        if (d.kind === "truck") throw new Error("setWorkers: not implemented for a truck station in the net model");
        r.target = cmd.n;
        if (d.kind === "team" || d.kind === "overhead") {
          const h = r.hs[0];
          while (h.men.length < cmd.n) h.men.push(newWorker(si));
          while (h.men.length > cmd.n) {
            const w = h.men.pop() as number;
            s.wk[w].st = -1;
            s.reserve.push(w);
            s.wk[w].vs = "off";
            emit("worker.state", { worker: s.wk[w].id, state: "off", station: null });
          }
          acc(si);
          if (d.kind === "team") startHolder(si, 0);
        } else {
          let live = r.hs.filter((h) => !h.gone && !h.leaving).length;
          while (live < cmd.n) {
            const hid = r.hs.length;
            r.hs.push(newHolder(hid, [newWorker(si)]));
            r.pl.push({ u: -1, s: 0, tag: -1, arr: 0 });
            live++;
          }
          for (let k = r.hs.length - 1; k >= 0 && live > cmd.n; k--) {
            const h = r.hs[k];
            if (h.gone || h.leaving) continue;
            if (r.pl[k].s === 0 && !h.job) retire(si, h);
            else h.leaving = true;
            live--;
          }
          acc(si);
          wakeStation(si);
        }
        break;
      }
      case "setOpTimeFactor": {
        if (!Object.prototype.hasOwnProperty.call(m.ops, cmd.opId)) throw new Error(`setOpTimeFactor: unknown operation ${JSON.stringify(cmd.opId)}`);
        if (!(cmd.factor > 0)) throw new Error("setOpTimeFactor: factor must be > 0");
        s.opFactor[cmd.opId] = cmd.factor;
        break;
      }
      case "setBufferCapacity": {
        const j = m.buffers.findIndex((b) => b.id === cmd.bufferId);
        if (j < 0) throw new Error(`setBufferCapacity: unknown buffer ${JSON.stringify(cmd.bufferId)}`);
        if (!Number.isInteger(cmd.n) || cmd.n < 0) throw new Error("setBufferCapacity: n must be a whole number >= 0");
        if (m.buffers[j].kind === "parts" && cmd.n < s.buf[j].level) throw new Error("setBufferCapacity: below the parts stock (the net model sends nothing back)");
        s.buf[j].cap = cmd.n;
        bufLog(j);
        wakeBufferRoom(j);
        break;
      }
      default:
        throw new Error(`command ${JSON.stringify(cmd.type)} is not implemented by the net model (netscenario/0.1)`);
    }
    const { type, ...args } = cmd as Command & Record<string, unknown>;
    s.cmds.push({ ...cmd, t: s.now });
    emit("command.applied", { command: type, args });
  };

  // ------------------------------------------------------------------ public API
  const sim: Sim = {
    get now() {
      return s.now;
    },
    get shiftMs() {
      return m.shiftMs;
    },
    step(untilMs: number) {
      if (!Number.isInteger(untilMs) || untilMs < s.now) throw new Error(`step: untilMs must be an integer >= now (${s.now}), got ${untilMs}`);
      for (;;) {
        const top = qPeek(s.q);
        if (!top || top.t > untilMs) break;
        const ev = qPop(s.q)!;
        s.now = ev.t;
        handle(ev);
      }
      s.now = untilMs;
    },
    apply,
    snapshot(): Snapshot {
      return { schema: "snapshot/0.1", scenario: m.id, state: cloneJson(s) };
    },
    restore(snap: Snapshot) {
      if (!snap || snap.schema !== "snapshot/0.1" || snap.scenario !== m.id) throw new Error(`restore: snapshot of another scenario (${snap ? snap.scenario : "none"})`);
      const st = snap.state as NetState;
      if (!st || st.schema !== NETSTATE_SCHEMA) throw new Error(`restore: state schema must be ${NETSTATE_SCHEMA}`);
      s = cloneJson(st);
    },
    kpis(w?: { fromMs: number; toMs: number }): KpiReport {
      const from = w ? w.fromMs : 0, to = w ? w.toMs : s.now;
      if (!(Number.isInteger(from) && Number.isInteger(to) && from >= 0 && to > from && to <= s.now)) throw new Error(`kpis: the span must satisfy 0 <= from < to <= now (${s.now})`);
      return netKpis(m, s, from, to);
    },
    on(l: (e: SimEvent) => void) {
      listeners.push(l);
      return () => {
        const k = listeners.indexOf(l);
        if (k >= 0) listeners.splice(k, 1);
      };
    },
    stateHash() {
      return hashValue(s);
    },
    layout(): Layout {
      return netLayout(m);
    },
    view(): ViewState {
      return netView(m, s);
    },
  };
  void opts.logRetainMs; // accepted; the net model keeps every log entry (a window from t = 0 is always exact)
  return sim;
}

function newHolder(id: number, men: number[]): Holder {
  return { id, men, ph: "idle", job: false, u: -1, pk: -1, op: 0, opStart: 0, opEnd: 0, jobStart: 0, tok: 0, rest: 0, waitSince: 0, minAt: 0, gone: false, leaving: false, load: [] };
}

function initState(m: NetModel, seed: number): NetState {
  const wk: WorkerRt[] = [];
  const mk = (si: number) => {
    const w = wk.length;
    wk.push({ id: `w${w}`, st: si, vs: "" });
    return w;
  };
  const st: StationRt[] = m.stations.map((d) => {
    const hs: Holder[] = [];
    const pl: Place[] = [];
    if (d.kind === "team") {
      const men: number[] = [];
      for (let k = 0; k < d.workers; k++) men.push(mk(d.idx));
      hs.push(newHolder(0, men));
      for (const t of d.places) pl.push({ u: -1, s: 0, tag: t, arr: 0 });
    } else if (d.kind === "parallel") {
      for (let k = 0; k < d.workers; k++) {
        hs.push(newHolder(k, [mk(d.idx)]));
        pl.push({ u: -1, s: 0, tag: -1, arr: 0 });
      }
    } else if (d.kind === "truck" && d.truck) {
      const trucks = d.workers / d.truck.crew;
      for (let k = 0; k < trucks; k++) {
        const men: number[] = [];
        for (let x = 0; x < d.truck.crew; x++) men.push(mk(d.idx));
        hs.push(newHolder(k, men));
      }
    } else {
      const men: number[] = [];
      for (let k = 0; k < d.workers; k++) men.push(mk(d.idx));
      hs.push(newHolder(0, men));
    }
    return { hs, pl, wt: [], target: d.workers, cnt: [0, 0, 0, 0, 0], cum: [0, 0, 0, 0, 0], lastT: 0, log: [], done: [] };
  });
  return {
    schema: NETSTATE_SCHEMA, now: 0, seed, q: newQueue(), rng: {}, evSeq: 0, units: [], st,
    buf: m.buffers.map((b) => ({ items: [], level: 0, cap: b.capacity, wt: [], pw: [], arrived: 0, consumed: 0, log: [0, 0, 0] })),
    pools: m.pools.map(() => ({ used: 0, wt: [] })),
    sync: m.syncs.map((g) => ({ last: -g.cycleMs, sched: -1, busy: false, again: false })),
    wk, reserve: [], opFactor: {}, wip: { n: 0, cum: 0, lastT: 0, log: [0, 0, 0] }, fails: [], cmds: [],
  };
}

// ---------------------------------------------------------------------- KPIs (D001 definitions)

function cumAt(log: number[], t: number): number[] {
  const n = log.length / LOGS;
  let lo = 0, hi = n - 1, idx = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (log[mid * LOGS] <= t) {
      idx = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  const out = [0, 0, 0, 0, 0];
  if (idx < 0) return out;
  const b = idx * LOGS, dt = t - log[b];
  for (let k = 0; k < NPH; k++) out[k] = log[b + 1 + k] + log[b + 1 + NPH + k] * dt;
  return out;
}

function wipAt(log: number[], t: number): number {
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

export function netKpis(m: NetModel, s: NetState, from: number, to: number): NetKpiReport {
  const winMs = to - from;
  const hours = winMs / 3600000;
  let labourMs = 0;
  const groupMs: Record<string, number> = {};
  const groupMen: Record<string, number> = {};
  const groups: string[] = [];
  const stations: StationKpi[] = m.stations.map((d) => {
    const r = s.st[d.idx];
    const a = cumAt(r.log, from), b = cumAt(r.log, to);
    const v = b.map((x, k) => x - a[k]);
    let total = 0;
    for (const x of v) total += x;
    labourMs += total;
    if (!groups.includes(d.group)) {
      groups.push(d.group);
      groupMs[d.group] = 0;
      groupMen[d.group] = 0;
    }
    groupMs[d.group] += total;
    for (const h of r.hs) if (!h.gone) groupMen[d.group] += h.men.length;
    const sh = (k: number) => (total > 0 ? v[k] / total : 0);
    let n = 0, ms = 0, last: number | null = null;
    for (let k = 0; k < r.done.length; k += 2) {
      if (r.done[k] >= from && r.done[k] < to) {
        n++;
        ms += r.done[k + 1];
        last = r.done[k + 1];
      }
    }
    return {
      id: d.id, active: true,
      utilisation: sh(PI.work), blockedShare: sh(PI.done), starvedShare: sh(PI.idle), waitPartShare: sh(PI.wait_part), allowanceShare: sh(PI.rest),
      workerMinutes: total / 60000, unitsDone: n, cycleMeanS: n > 0 ? ms / n / 1000 : null, cycleLastS: last !== null ? last / 1000 : null,
    };
  });

  const mainFlows = m.flows.filter((f) => f.main);
  const perFlow = new Array<number>(m.flows.length).fill(0);
  let units = 0;
  const leads: number[] = [];
  for (const u of s.units) {
    const f = m.flows[u.fl];
    if (u.co >= from && u.co < to) {
      perFlow[u.fl]++;
      if (f.main) units++;
    }
    if (f.main && u.en >= from && u.en < to && u.st >= 0) leads.push((u.en - u.st) / 60000);
  }
  leads.sort((x, y) => x - y);
  let leadSum = 0;
  for (const x of leads) leadSum += x;

  // bottleneck: rule v0.2 of sim_api.md section 5, among work stations (team and parallel)
  const isWork = (i: number) => m.stations[i].kind === "team" || m.stations[i].kind === "parallel";
  const qualifies = (k: StationKpi, i: number) => isWork(i) && k.workerMinutes > 0 && k.starvedShare <= k.utilisation;
  let best = -1;
  stations.forEach((k, i) => {
    if (!qualifies(k, i)) return;
    if (best < 0 || k.utilisation > stations[best].utilisation) best = i;
  });
  const winMin = winMs / 60000;
  const cap = stations.map((k, i) => {
    const d = m.stations[i];
    if (!isWork(i) || k.unitsDone <= 0 || !(k.cycleMeanS !== null && k.cycleMeanS > 0)) return null;
    const crew = d.kind === "parallel" ? k.workerMinutes / winMin : 1;
    return { kappa: ((winMs / 1000) * crew) / k.cycleMeanS, rse: m.perf.spread / Math.sqrt(6 * k.unitsDone) };
  });
  const perShift = (x: number) => (x * m.shiftMs) / winMs;
  let bottleneck: KpiReport["bottleneck"];
  if (best >= 0) {
    const q = stations.map((k, i) => (qualifies(k, i) ? cap[i] : null));
    let lo = -1;
    q.forEach((c, i) => {
      if (c && (lo < 0 || c.kappa < (q[lo] as { kappa: number }).kappa)) lo = i;
    });
    const inSet = stations.map((_, i) => i === best);
    if (lo >= 0) {
      const cl = q[lo]!;
      q.forEach((c, i) => {
        if (!c) return;
        const x = c.rse * c.kappa, y = cl.rse * cl.kappa;
        if (c.kappa - cl.kappa <= 2 * Math.sqrt(x * x + y * y)) inSet[i] = true;
      });
    }
    let next: number | null = null;
    cap.forEach((c, i) => {
      if (c && !inSet[i]) next = next === null ? perShift(c.kappa) : Math.min(next, perShift(c.kappa));
    });
    bottleneck = {
      kind: "station", stationId: stations[best].id, transportId: null, stations: stations.filter((_, i) => inSet[i]).map((k) => k.id), nextCapacityPerShift: next,
      rule: "v0.2 (net model): primary = highest utilisation among team and parallel stations not starved more than they work; binding set = the primary and every such station whose capacity (span x parallel crew / mean cycle) is within two standard errors of the smallest",
    };
  } else bottleneck = { kind: "none", stationId: null, transportId: null, stations: [], nextCapacityPerShift: null, rule: "every station is starved more than it works" };

  // conservation: scan every place a unit can be
  const seen = new Array<boolean>(s.units.length).fill(false);
  for (const r of s.st) {
    for (const p of r.pl) if (p.u >= 0) seen[p.u] = true;
    for (const h of r.hs) for (const u of h.load) seen[u] = true;
  }
  for (const b of s.buf) for (const u of b.items) seen[u] = true;
  let inProcess = 0;
  for (const x of seen) if (x) inProcess++;
  let completed = 0;
  for (const u of s.units) if (u.co >= 0) completed++;
  let assigned = 0;
  for (const r of s.st) for (const h of r.hs) if (!h.gone) assigned += h.men.length;

  let waitPartMs = 0;
  m.stations.forEach((d) => {
    waitPartMs += cumAt(s.st[d.idx].log, to)[PI.wait_part] - cumAt(s.st[d.idx].log, from)[PI.wait_part];
  });
  const stocks: StockKpi[] = m.buffers.filter((b) => b.kind === "parts").map((bd) => {
    const r = s.buf[bd.idx];
    const L = r.log;
    let cumL = 0, cumW = 0, empty = 0, full = 0, lo = Infinity, hi = -Infinity, levelAt = 0;
    for (let k = 0; k < L.length; k += 3) {
      if (L[k] <= to) levelAt = L[k + 1];
      const t0 = Math.max(L[k], from), t1 = Math.min(k + 3 < L.length ? L[k + 3] : to, to);
      if (t1 <= t0) continue;
      const dt = t1 - t0;
      cumL += L[k + 1] * dt;
      cumW += L[k + 2] * dt;
      if (L[k + 1] <= 0) empty += dt;
      if (L[k + 1] >= r.cap) full += dt;
      lo = Math.min(lo, L[k + 1]);
      hi = Math.max(hi, L[k + 1]);
    }
    return {
      buffer: bd.id, part: bd.part, role: "station_stock", stations: m.stations.filter((d) => d.consumes.some((c) => c.buf === bd.idx)).map((d) => d.id),
      capacity: r.cap, level: levelAt, levelMean: cumL / winMs, levelMin: lo === Infinity ? levelAt : lo, levelMax: hi === -Infinity ? levelAt : hi,
      emptyShare: empty / winMs, fullShare: full / winMs, arrived: 0, consumed: 0, waitMin: cumW / 60000, supply: null,
    };
  });
  let failed = 0;
  for (const t of s.fails) if (t >= from && t < to) failed++;
  const interval = (n: number) => (n > 0 ? winMs / 1000 / n : null);
  return {
    windowMs: [from, to],
    line: m.line,
    throughput: { units, perHour: units / hours, perShift: (units * m.shiftMs) / winMs },
    labourMinPerUnit: units > 0 ? labourMs / 60000 / units : null,
    intervalS: interval(units),
    intervalPerLineS: mainFlows.map((f) => interval(perFlow[f.idx])),
    leadTimeMin: { mean: leads.length ? leadSum / leads.length : null, p90: percentile(leads, 0.9), n: leads.length },
    wip: { mean: (wipAt(s.wip.log, to) - wipAt(s.wip.log, from)) / winMs },
    workersAssigned: assigned,
    stations,
    bottleneck,
    conservation: {
      unitsCreated: s.units.length, unitsCompleted: completed, unitsInProcess: inProcess,
      parts: m.buffers.filter((b) => b.kind === "parts").map((b) => ({ part: b.part, buffer: b.id, arrived: s.buf[b.idx].arrived, consumed: s.buf[b.idx].consumed, returned: 0, inBuffers: s.buf[b.idx].level })),
      workers: { created: s.wk.length, assigned, reserve: s.reserve.length },
    },
    incomplete: { events: 0, unitsRepaired: 0 },
    transports: m.flows.map((f) => ({ id: f.id, kind: f.main ? "net_main" : "net_feeder", stops: 0, stoppedShare: 0, follows: 0, incompletes: 0 })),
    waitPartMin: waitPartMs / 60000,
    stocks,
    net: {
      groups: groups.map((g) => ({ group: g, workers: groupMen[g], workerMinutes: groupMs[g] / 60000, labourMinPerUnit: units > 0 ? groupMs[g] / 60000 / units : null })),
      flows: m.flows.map((f) => ({ flow: f.id, main: f.main, units: perFlow[f.idx] })),
      failedTrials: failed,
      headcount: assigned,
    },
  };
}

// ---------------------------------------------------------------------- views

function netLayout(m: NetModel): Layout {
  const flowOf = (d: NetStation) => (d.onPath.length ? m.flows[d.onPath[0].flow].id : d.group);
  return {
    schema: "layout/0.2", scenario: m.id, line: m.line, state: m.state, unitKind: m.unitKind, shiftMs: m.shiftMs, shiftStartClockMs: null, geometryVersion: 0, segments: [],
    transports: m.flows.map((f) => ({
      id: f.id, kind: f.main ? "net_main" : "net_feeder", lengthM: null, pitchM: null, speedMps: null,
      stations: f.path.filter((e) => e >= 0).map((e) => m.stations[e].id), repairStation: null, entryBuffer: null,
      incompletePolicy: null, followToleranceM: null, followFallback: null, pushOp: null,
    })),
    stations: m.stations.map((d) => ({
      id: d.id, transport: flowOf(d), ordinal: d.onPath.length ? d.onPath[0].at : -1, role: d.loopFrom >= 0 ? "repair" : d.kind === "truck" ? "carrier" : "work",
      mode: d.kind === "parallel" ? "parallel" : "team", ops: d.ops.filter((o) => !o.synthetic).map((o) => o.id), workersInitial: d.workers,
      maxEffectiveMen: d.kind === "team" ? d.maxMen : null, zone: null, side: null, sideParam: null, segment: null,
    })),
    buffers: m.buffers.map((b) => ({
      id: b.id, kind: b.kind, part: b.part, capacityInitial: b.capacity, between: null, role: b.kind === "parts" ? "station_stock" : "wip",
      stations: m.stations.filter((d) => d.consumes.some((c) => c.buf === b.idx)).map((d) => d.id), transport: null,
    })),
  };
}

function netView(m: NetModel, s: NetState): ViewState {
  const units: UnitView[] = [];
  const flowOf = (u: UnitRt) => m.flows[u.fl].id;
  const holderOfWorker: { st: number; h: Holder }[] = new Array(s.wk.length);
  m.stations.forEach((d) => {
    const r = s.st[d.idx];
    for (const h of r.hs) if (!h.gone) for (const w of h.men) holderOfWorker[w] = { st: d.idx, h };
    r.pl.forEach((p, k) => {
      if (p.u < 0) return;
      const h = d.kind === "team" ? r.hs[0] : r.hs[k];
      units.push({
        id: p.u, transport: flowOf(s.units[p.u]), createdT: s.units[p.u].cr, incompleteOps: 0,
        place: { kind: "station", station: d.id, worker: d.kind === "parallel" && h.men.length ? s.wk[h.men[0]].id : null, state: p.s === 1 ? "waiting" : p.s === 2 ? "in_work" : "done", motion: null },
      });
    });
    for (const h of r.hs) for (const u of h.load) units.push({ id: u, transport: flowOf(s.units[u]), createdT: s.units[u].cr, incompleteOps: 0, place: { kind: "station", station: d.id, worker: null, state: "in_work", motion: null } });
  });
  m.buffers.forEach((b) => {
    s.buf[b.idx].items.forEach((u, k) => units.push({ id: u, transport: flowOf(s.units[u]), createdT: s.units[u].cr, incompleteOps: 0, place: { kind: "buffer", buffer: b.id, index: k } }));
  });
  units.sort((a, b) => a.id - b.id);
  const workers = s.wk.map((w, wi) => {
    let unit: number | null = null, op: { id: string; startT: number; endT: number } | null = null;
    const ho = w.st >= 0 ? holderOfWorker[wi] : undefined;
    if (ho && ho.h.job && ho.h.op < m.stations[ho.st].ops.length) {
      unit = ho.h.u;
      op = { id: m.stations[ho.st].ops[ho.h.op].id, startT: ho.h.opStart, endT: ho.h.opEnd };
    }
    const d = w.st >= 0 ? m.stations[w.st] : null;
    return { id: w.id, station: d ? d.id : null, transport: d && d.onPath.length ? m.flows[d.onPath[0].flow].id : null, state: (d ? w.vs : "off") as WorkerViewState, unit, op, following: false };
  });
  return {
    schema: "view/0.2", t: s.now, geometryVersion: 0, segments: [], units, workers,
    stations: m.stations.map((d) => {
      const r = s.st[d.idx];
      const h = r.hs[0];
      const busy = d.kind === "team" && h && h.job;
      return {
        id: d.id, transport: d.onPath.length ? m.flows[d.onPath[0].flow].id : d.group,
        workers: r.hs.flatMap((x) => (x.gone ? [] : x.men.map((w) => s.wk[w].id))), target: r.target,
        phase: d.kind === "team" && h ? h.ph : null, unit: busy ? h.u : null,
        op: busy ? { id: d.ops[h.op].id, startT: h.opStart, endT: h.opEnd } : null,
        queue: r.wt.slice(), holdingChain: false,
      };
    }),
    transports: m.flows.map((f) => ({ id: f.id, kind: f.main ? "net_main" : "net_feeder", running: null, speedMps: null, odometerM: null, stoppedBy: [], units: [] })),
    buffers: m.buffers.map((b) => {
      const r = s.buf[b.idx];
      const level = b.kind === "parts" ? r.level : r.items.length;
      return { id: b.id, kind: b.kind, part: b.part, level, capacity: r.cap, units: r.items.slice(), role: b.kind === "parts" ? "station_stock" : "wip", fill: r.cap > 0 ? level / r.cap : 0, waiting: r.pw.length + r.wt.length, supply: null };
    }),
  };
}
