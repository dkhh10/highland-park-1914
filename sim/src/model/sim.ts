// The discrete-event simulation runtime. Generic and data-driven: nothing here knows about
// magnetos or chassis. Line behaviour comes from the transport kind of each line:
//   bench       one man builds a whole unit; workers work in parallel
//   hand_slide  serial stations; a unit moves on when its work is done and the next place is
//               free, so blocking and starving arise by themselves
//   paced_chain units move at line speed with a pitch; each station has a work zone; work not
//               finished when the unit leaves the zone triggers the line's stated policy
// Time axis = working time. Shifts follow each other without a gap (overnight and breaks
// are not simulated; WIP carries over), which is what a warm-up shift relies on.
//
// Segments (v0.4): the geometry the segment commands change lives in the state (geometry.ts);
// `this.m` is the live model over it and is rebuilt on restore(). Each unit keeps the routing
// it was created with, so operations moved between stations are done exactly once per unit.

import { qPop, qPush, newQueue, qPeek } from "../engine/queue";
import { streamState, type RngState } from "../engine/prng";
import { triangularInv } from "../engine/dist";
import { nextUnit } from "../engine/prng";
import { cloneJson, hashValue } from "../engine/hash";
import { toSI } from "../load/units";
import type { BufferDef, FloorDef, Model, StationDef, TransportDef } from "./types";
import type { AddSegmentCommand, Command, KpiReport, Layout, Sim, SimEvent, Snapshot, ViewState } from "../types";
import { buildLayout, buildView, workerState } from "./view";
import {
  BUF_LOG_STRIDE, CHAIN_LOG_STRIDE, DONE_LOG_STRIDE, LOG_STRIDE, NPH, PH_INDEX, SIMSTATE_SCHEMA, currentStep, isWaiting, newJob, routeStep,
  type BufferRt, type ChainRt, type FloorRt, type GangPhase, type Job, type Phase, type RouteStep, type SegmentRt, type SimState, type Trig,
} from "./state";
import { EPS_M, initGeo, liveModel, mergeConsumes, newSegment, opRanks, routeOf, sortOps, workOps } from "./geometry";
import { computeKpis } from "../kpi/kpi";

// Priorities at equal time: shift, supply, chain movement, operation end, rest end.
const P_INIT = 0, P_SHIFT = 1, P_SUPPLY = 2, P_CHAIN = 3, P_OP = 4, P_REST = 5;


export interface SimOptions {
  seed: number;
  /**
   * Log retention (ring-buffer option for long live runs): the change logs behind kpis() keep
   * at least this many ms of history; older entries are dropped in amortised batches, and
   * kpis() refuses a window that starts before the retained history, except one from t = 0
   * (exact: the logs are cumulative). Omitted = keep all (the scorer's setting). Unit records,
   * the command list and the routing versions are not trimmed: with retention a snapshot grows
   * only by about one unit record per unit made.
   */
  logRetainMs?: number;
}

export function createSimFromModel(model: Model, opts: SimOptions): Sim {
  if (opts.logRetainMs !== undefined && !(Number.isInteger(opts.logRetainMs) && opts.logRetainMs > 0)) {
    throw new Error(`logRetainMs must be a positive integer number of ms`);
  }
  return new SimImpl(model, opts.seed, opts.logRetainMs ?? 0);
}

class SimImpl implements Sim {
  private s: SimState;
  /** Live model: the immutable base plus the geometry in this.s.geo (same arrays). */
  private m: Model;
  private listeners: ((e: SimEvent) => void)[] = [];
  private readonly rank: Record<string, number>;
  /** Reorder supply of each scenario buffer (-1 none); supplies and parts buffers never change at run time. */
  private readonly reorderOf: number[];
  /** Milestone index of each operation that ends one (sim v0.6); empty when the model declares none. */
  private readonly mileOf: Record<string, number> = {};

  constructor(private readonly base: Model, seed: number, private readonly retainMs: number) {
    this.m = base;
    this.rank = opRanks(base);
    (base.milestones ?? []).forEach((x, k) => (this.mileOf[x.op] = k));
    this.reorderOf = base.buffers.map((b) => base.supplies.findIndex((x) => x.buf === b.idx && x.kind === "reorder"));
    this.s = this.initialState(seed);
  }

  get now(): number {
    return this.s.now;
  }
  get shiftMs(): number {
    return this.m.shiftMs;
  }

  // ------------------------------------------------------------------ public API
  step(untilMs: number): void {
    if (!Number.isInteger(untilMs)) throw new Error(`step(): untilMs must be an integer, got ${untilMs}`);
    if (untilMs < this.s.now) throw new Error(`step(): cannot go back in time (${untilMs} < ${this.s.now}); use restore()`);
    const s = this.s;
    for (;;) {
      const head = qPeek(s.q);
      if (!head || head.t > untilMs) break;
      qPop(s.q);
      s.now = head.t;
      this.dispatch(head as unknown as { type: string; [k: string]: unknown });
      this.checkClosing();
    }
    s.now = untilMs;
  }

  apply(cmd: Command): void {
    const s = this.s, m = this.m;
    let applied: Command = cmd;
    switch (cmd.type) {
      case "setWorkers": {
        const si = this.stationIndex(cmd.stationId);
        if (!Number.isInteger(cmd.n) || cmd.n < 0) throw new Error(`setWorkers: n must be a non-negative integer`);
        this.setWorkers(si, cmd.n);
        break;
      }
      case "setOpTimeFactor": {
        if (!m.ops[cmd.opId]) throw new Error(`setOpTimeFactor: unknown operation "${cmd.opId}"`);
        if (!(cmd.factor > 0) || !Number.isFinite(cmd.factor)) throw new Error(`setOpTimeFactor: factor must be > 0`);
        s.opFactor[cmd.opId] = cmd.factor;
        break;
      }
      case "setSpeed": {
        const ti = m.transports.findIndex((t) => t.id === cmd.transportId);
        const c = ti >= 0 ? s.ch[ti] : null;
        if (!c) throw new Error(`setSpeed: "${cmd.transportId}" is not a paced_chain`);
        const v = toSI(cmd.value, cmd.unit, "speed");
        if (!(v >= 0)) throw new Error(`setSpeed: speed must be >= 0`);
        if (!c.running) {
          c.stoppedMs += s.now - c.t0; // close the stopped interval before t0 moves
          this.chainLog(ti);
        }
        c.odo0 = this.odometer(c);
        c.t0 = s.now;
        c.speed = v;
        this.emit("transport.state", { transport: cmd.transportId, state: c.running && v > 0 ? "running" : "stopped", speed: v });
        this.chainSchedule(ti);
        break;
      }
      case "setBufferCapacity": {
        const bi = m.buffers.findIndex((b) => b.id === cmd.bufferId);
        if (bi < 0) throw new Error(`setBufferCapacity: unknown buffer "${cmd.bufferId}"`);
        if (m.buffers[bi].removed) throw new Error(`setBufferCapacity: buffer "${cmd.bufferId}" was removed with its segment`);
        if (!Number.isInteger(cmd.n) || cmd.n < 0) throw new Error(`setBufferCapacity: n must be a non-negative integer`);
        const def = m.buffers[bi], b = s.buf[bi];
        b.cap = cmd.n;
        if (def.kind === "parts" && def.role !== "line_exit" && b.level > b.cap) {
          // a smaller stock holds fewer parts: the surplus goes back (ledger: returned), sim v0.5
          const back = b.level - b.cap;
          b.level = b.cap;
          b.returned += back;
          this.emit("part.return", { part: def.part, qty: back, at: def.id });
          this.emit("buffer.level", { buffer: def.id, level: b.level });
        }
        if (def.kind === "parts") {
          this.bufLog(bi);
          this.reorder(bi);
          if (def.role === "line_exit") this.exitRelease(bi);
        }
        const between = def.between;
        if (between) this.tryPush(between[0]);
        break;
      }
      case "setSupply": {
        const i = m.supplies.findIndex((x) => x.id === cmd.supplyId);
        if (i < 0) throw new Error(`setSupply: unknown supply "${cmd.supplyId}"`);
        const sp = s.sup[i], kind = m.supplies[i].kind;
        if (cmd.batch !== undefined && (!Number.isInteger(cmd.batch) || cmd.batch < 0)) throw new Error(`setSupply: batch must be a non-negative integer`);
        if (kind === "reorder") {
          // lot (batch), reorder point and lead time; orders already placed arrive as ordered
          if (cmd.intervalS !== undefined) throw new Error(`setSupply: "${cmd.supplyId}" is a reorder supply: set batch (lot), reorderPoint or deliveryDelayS, not intervalS`);
          if (cmd.reorderPoint !== undefined && (!Number.isInteger(cmd.reorderPoint) || cmd.reorderPoint < 0)) throw new Error(`setSupply: reorderPoint must be a non-negative integer`);
          if (cmd.deliveryDelayS !== undefined && !(cmd.deliveryDelayS >= 0 && Number.isFinite(cmd.deliveryDelayS))) throw new Error(`setSupply: deliveryDelayS must be >= 0`);
          if (cmd.batch !== undefined) sp.batch = cmd.batch;
          if (cmd.reorderPoint !== undefined) sp.reorderPoint = cmd.reorderPoint;
          if (cmd.deliveryDelayS !== undefined) sp.delayMs = Math.round(cmd.deliveryDelayS * 1000);
          this.reorder(m.supplies[i].buf);
          break;
        }
        if (cmd.reorderPoint !== undefined || cmd.deliveryDelayS !== undefined) throw new Error(`setSupply: reorderPoint and deliveryDelayS apply to reorder supplies; "${cmd.supplyId}" is ${kind}`);
        if (cmd.intervalS !== undefined) {
          if (!(cmd.intervalS > 0)) throw new Error(`setSupply: intervalS must be > 0`);
          sp.intervalMs = Math.round(cmd.intervalS * 1000);
        }
        if (cmd.batch !== undefined) sp.batch = cmd.batch;
        sp.gen++;
        this.scheduleSupply(i);
        break;
      }
      case "addSegment":
        applied = this.addSegment(cmd);
        break;
      case "removeSegment":
        this.removeSegment(cmd.id, cmd.takeOver);
        break;
      default:
        throw new Error(`unknown command ${JSON.stringify(cmd)}`);
    }
    s.cmds.push({ ...applied, t: s.now });
    const { type, ...args } = applied;
    this.emit("command.applied", { command: type, args });
    this.checkClosing();
  }

  snapshot(): Snapshot {
    return { schema: "snapshot/0.1", scenario: this.m.id, state: cloneJson(this.s) };
  }

  restore(snap: Snapshot): void {
    if (snap.schema !== "snapshot/0.1" || snap.scenario !== this.m.id) throw new Error(`restore(): snapshot is for "${snap.scenario}", not "${this.m.id}"`);
    const st = snap.state as { schema?: unknown } | null;
    if (!st || st.schema !== SIMSTATE_SCHEMA) throw new Error(`restore(): snapshot state is ${JSON.stringify(st?.schema)}, this engine reads "${SIMSTATE_SCHEMA}"`);
    this.s = cloneJson(snap.state) as SimState;
    this.m = liveModel(this.base, this.s.geo);
  }

  /** Read-only: integrals come from the change logs, so calling kpis() never alters the state hash. */
  kpis(win?: { fromMs: number; toMs: number }): KpiReport {
    const from = win ? win.fromMs : 0;
    const to = win ? win.toMs : this.s.now;
    if (!(from >= 0 && to > from && to <= this.s.now)) throw new Error(`kpis(): measuring span [${from}, ${to}] must lie within [0, now=${this.s.now}] and be non-empty`);
    // A window from t = 0 is always exact: the logs hold cumulative integrals and counts (zero at
    // t = 0) and unit records are never trimmed. Any other window must lie in the retained history.
    if (from !== 0 && from < this.s.logFloor) throw new Error(`kpis(): measuring span starts at ${from} ms, before the retained log history (${this.s.logFloor} ms; logRetainMs option); a span from 0 is always allowed`);
    return computeKpis(this.m, this.s, from, to);
  }

  on(listener: (e: SimEvent) => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  stateHash(): string {
    return hashValue(this.s);
  }

  layout(): Layout {
    return buildLayout(this.m, this.s);
  }

  view(): ViewState {
    return buildView(this.m, this.s);
  }

  // ------------------------------------------------------------------ set-up
  private initialState(seed: number): SimState {
    const base = this.base;
    const s: SimState = {
      schema: SIMSTATE_SCHEMA, now: 0, seed, q: newQueue(), rng: {}, evSeq: 0, units: [], st: [], wk: [], reserve: [],
      workersCreated: 0, ch: [], buf: [], sup: [], opFactor: {}, wip: { n: 0, cum: 0, lastT: 0, log: [0, 0, 0] },
      slotsEmpty: 0, incEvents: 0, unitsRepaired: 0, cmds: [], logFloor: 0, geo: initGeo(base),
    };
    this.s = s;
    this.m = liveModel(base, s.geo);
    const m = this.m;
    for (const b of m.buffers) s.buf.push(newBufferRt(b.capacity));
    for (const d of m.stations) {
      s.st.push({ workers: [], target: d.workers, job: newJob(), queue: [], stopFor: [], lastT: 0, counts: zeros(), cum: zeros(), log: [], done: [] });
    }
    for (const p of m.pools) for (let k = 0; k < p.size; k++) s.reserve.push(this.newWorker(-1));
    for (const d of m.stations) {
      const st = s.st[d.idx];
      for (let k = 0; k < d.workers; k++) {
        const w = this.newWorker(d.idx);
        st.workers.push(w);
      }
      this.recount(d.idx, true);
    }
    const fi = m.transports.findIndex((t) => t.kind === "stationary_gang");
    if (fi >= 0) this.initFloor(fi);
    for (const t of m.transports) {
      s.ch.push(t.kind === "paced_chain"
        ? { speed: t.speedMps, running: true, reasons: [], odo0: 0, t0: 0, gen: 0, trig: [], trigSeq: 0, units: [], held: [], stoppedMs: 0, stops: 0, follows: 0, incompletes: 0, log: [0, 0, 0, 0, 0, 0] }
        : null);
    }
    for (const sp of m.supplies) s.sup.push({ intervalMs: sp.intervalMs, batch: sp.batch, gen: 0, refused: 0, reorderPoint: sp.reorderPoint, delayMs: sp.delayMs, onOrder: 0, orders: 0 });
    qPush(s.q, { t: 0, p: P_INIT, type: "init" });
    return s;
  }

  private newWorker(st: number): number {
    const s = this.s;
    s.workersCreated++;
    s.wk.push({ id: `w${s.wk.length + 1}`, st, job: newJob(), leaving: false });
    return s.wk.length - 1;
  }

  // ------------------------------------------------------------------ events
  /** Every call advances evSeq whether or not anyone listens, so listeners never change the state. */
  private emit(type: string, fields: Record<string, unknown>): void {
    const seq = this.s.evSeq++;
    if (this.listeners.length === 0) return;
    const e: SimEvent = { t: this.s.now, seq, type, ...fields };
    for (const l of this.listeners) l(e);
  }

  private dispatch(ev: { type: string; [k: string]: unknown }): void {
    switch (ev.type) {
      case "init": return this.onInit();
      case "shift": return this.onShift();
      case "supply": return this.onSupply(ev.i as number, ev.gen as number);
      case "delivery": return this.onDelivery(ev.i as number, ev.qty as number);
      case "chain": return this.onChain(ev.tr as number, ev.gen as number);
      case "op": return this.onOp(ev.h as string, ev.token as number);
      case "rest": return this.onRest(ev.h as string, ev.token as number);
      case "gang": return this.onGang(ev.g as number, ev.token as number);
      case "truck": return this.onTruck(ev.r as number, ev.j as number);
      default: throw new Error(`unknown internal event ${ev.type}`);
    }
  }

  private onInit(): void {
    const s = this.s, m = this.m;
    this.emit("shift.start", { shift: 0 });
    // Every worker's state at t = 0 (initial crews and the reserve), so a consumer of the event
    // stream needs no special case for men who have not changed state yet (v0.4).
    for (let w = 0; w < s.wk.length; w++) this.emitWorker(w, s.wk[w].st >= 0 ? m.stations[s.wk[w].st].id : null);
    qPush(s.q, { t: m.shiftMs, p: P_SHIFT, type: "shift", n: 1 });
    m.buffers.forEach((b, i) => {
      if (b.kind !== "parts") return;
      if (b.initial > 0) {
        const add = Math.min(b.initial, s.buf[i].cap);
        s.buf[i].level += add;
        s.buf[i].arrived += add;
        this.emit("part.arrive", { part: b.part, qty: add, at: b.id });
        this.emit("buffer.level", { buffer: b.id, level: s.buf[i].level });
      }
      this.bufLog(i);
    });
    m.supplies.forEach((sp, i) => (sp.kind === "reorder" ? this.reorder(sp.buf) : this.scheduleSupply(i)));
    m.transports.forEach((t, ti) => {
      if (t.kind !== "paced_chain") return;
      this.insertTrig(ti, { o: 0, k: "slot", u: -1, s: -1 });
      this.emit("transport.state", { transport: t.id, state: "running", speed: t.speedMps });
      this.chainSchedule(ti);
    });
    for (const d of m.stations) {
      if (m.transports[d.line].kind === "stationary_gang") continue; // the floor starts below
      if (d.mode === "parallel") for (const w of s.st[d.idx].workers) this.wake(`w${w}`);
      else this.wake(`s${d.idx}`);
    }
    if (s.floor) this.startFloor();
  }

  private onShift(): void {
    const n = Math.round(this.s.now / this.m.shiftMs);
    this.emit("shift.end", { shift: n - 1 });
    this.emit("shift.start", { shift: n });
    qPush(this.s.q, { t: this.s.now + this.m.shiftMs, p: P_SHIFT, type: "shift" });
  }

  // ------------------------------------------------------------------ holders and accounting
  // A holder is "s<i>" (team station i) or "w<i>" (bench worker i).
  private job(h: string): Job {
    const i = Number(h.slice(1));
    return h[0] === "s" ? this.s.st[i].job : this.s.wk[i].job;
  }
  private stationOfHolder(h: string): number {
    const i = Number(h.slice(1));
    return h[0] === "s" ? i : this.s.wk[i].st;
  }
  private holderWorkers(h: string): number[] {
    const i = Number(h.slice(1));
    return h[0] === "s" ? this.s.st[i].workers : [i];
  }
  /** Men whose work counts on the holder's unit: bench worker 1; team min(crew, maxMen). */
  private divisor(h: string): number {
    if (h[0] !== "s") return 1;
    const i = Number(h.slice(1));
    return Math.min(this.s.st[i].workers.length, this.m.stations[i].maxMen);
  }

  private acct(si: number): void {
    const st = this.s.st[si];
    const dt = this.s.now - st.lastT;
    if (dt > 0) for (let k = 0; k < NPH; k++) st.cum[k] += st.counts[k] * dt;
    st.lastT = this.s.now;
  }

  /** Recomputes workers per phase at station si and logs a change. */
  private recount(si: number, force = false): void {
    this.acct(si);
    const st = this.s.st[si];
    const c = zeros();
    const d = this.m.stations[si];
    if (this.m.transports[d.line].kind === "stationary_gang") this.floorCounts(si, c);
    else if (d.mode === "team") {
      const n = st.workers.length;
      // Men beyond the divisor cap add no speed: they are counted idle while the crew works.
      const eff = st.job.phase === "work" ? Math.min(n, d.maxMen) : n;
      c[PH_INDEX[st.job.phase]] = eff;
      c[PH_INDEX.idle] += n - eff;
    }
    else for (const w of st.workers) c[PH_INDEX[this.s.wk[w].job.phase]]++;
    let changed = force;
    for (let k = 0; k < NPH; k++) if (c[k] !== st.counts[k]) changed = true;
    if (!changed) return;
    st.counts = c;
    const n = st.log.length;
    if (n >= LOG_STRIDE && st.log[n - LOG_STRIDE] === this.s.now) st.log.length = n - LOG_STRIDE; // same-time entry replaced
    st.log.push(this.s.now, ...st.cum, ...st.counts);
    this.trimLog(st.log, LOG_STRIDE);
  }

  /**
   * Log retention: when the oldest entry is more than 2 x retainMs old, drop every entry that is
   * superseded by a later entry at or before (now - retainMs). Entries hold cumulative
   * integrals, so any window inside the retained span is still exact.
   */
  private trimLog(log: number[], stride: number): void {
    if (this.retainMs <= 0 || log.length < 2 * stride) return;
    const now = this.s.now;
    if (now - log[0] <= 2 * this.retainMs) return;
    const keepFrom = now - this.retainMs;
    let k = 0; // last entry with t <= keepFrom
    while ((k + 1) * stride < log.length && log[(k + 1) * stride] <= keepFrom) k++;
    if (k > 0) log.splice(0, k * stride);
    if (log[0] > this.s.logFloor) this.s.logFloor = Math.min(log[0], keepFrom);
  }

  private chainLog(ti: number): void {
    const c = this.s.ch[ti] as ChainRt;
    const n = c.log.length;
    if (c.log[n - CHAIN_LOG_STRIDE] === this.s.now) c.log.length = n - CHAIN_LOG_STRIDE;
    c.log.push(this.s.now, c.stoppedMs, c.stops, c.follows, c.incompletes, c.running ? 0 : 1);
    this.trimLog(c.log, CHAIN_LOG_STRIDE);
  }

  private setPhase(h: string, ph: Phase): void {
    const job = this.job(h);
    if (job.phase === ph) return;
    const now = this.s.now;
    if (isWaiting(job.phase) && !isWaiting(ph)) job.restOwed = Math.max(0, job.restOwed - (now - job.waitSince));
    if (!isWaiting(job.phase) && isWaiting(ph)) job.waitSince = now;
    job.phase = ph;
    const si = this.stationOfHolder(h);
    if (si >= 0) this.recount(si);
    // Always emit (even without listeners): event seq numbers are part of the state.
    const station = si >= 0 ? this.m.stations[si].id : null;
    // Men beyond the divisor cap are reported idle while the crew works, as recount() counts them.
    for (const w of this.holderWorkers(h)) this.emitWorker(w, station);
  }

  private wipChange(delta: number): void {
    const w = this.s.wip;
    w.cum += w.n * (this.s.now - w.lastT);
    w.lastT = this.s.now;
    w.n += delta;
    const n = w.log.length;
    if (w.log[n - 3] === this.s.now) w.log.length = n - 3;
    w.log.push(this.s.now, w.cum, w.n);
    this.trimLog(w.log, 3);
  }

  // ------------------------------------------------------------------ units and parts
  private entryAvailable(ti: number): boolean {
    const t = this.m.transports[ti];
    if (t.xferIn !== undefined) return this.s.buf[t.xferIn].items.length > 0;
    const b = t.entryBuf;
    return b < 0 || this.s.buf[b].level >= 1;
  }

  /** A paced chain takes the next unit from its transfer buffer (sim v0.6): same unit, now on this line. */
  private takeTransfer(ti: number): number {
    const s = this.s, t = this.m.transports[ti], bi = t.xferIn as number, b = s.buf[bi];
    const u = b.items.shift() as number;
    s.units[u].ln = ti;
    this.emit("buffer.level", { buffer: this.m.buffers[bi].id, level: b.items.length });
    // positions blocked at a full transfer buffer try again (each waits again if it is still full)
    const ws = b.waiters;
    b.waiters = [];
    for (const h of ws) this.tryPush(Number(h.slice(1)));
    return u;
  }

  private createUnit(ti: number): number {
    const s = this.s, t = this.m.transports[ti];
    if (t.entryBuf >= 0) this.consume(t.entryBuf, 1);
    const u = s.units.length;
    s.units.push({ id: u, ln: ti, cr: s.now, st: s.now, en: -1, co: -1, rep: 0, inc: 0, rv: s.geo.routes.length - 1 });
    this.wipChange(+1);
    this.emit("unit.created", { unit: u, kind: this.m.unitKind, at: t.id });
    this.emit("unit.boundary.start", { unit: u });
    return u;
  }

  private complete(u: number, ti: number): void {
    const s = this.s;
    s.units[u].en = s.now;
    s.units[u].co = s.now;
    this.wipChange(-1);
    this.emit("unit.boundary.end", { unit: u });
    this.emit("unit.completed", { unit: u, line: this.m.transports[ti].id });
  }

  private consume(bi: number, qty: number): void {
    if (qty === 0) return;
    const b = this.s.buf[bi];
    b.level -= qty;
    b.consumed += qty;
    this.emit("part.consume", { part: this.m.buffers[bi].part, qty, at: this.m.buffers[bi].id });
    this.emit("buffer.level", { buffer: this.m.buffers[bi].id, level: b.level });
    this.bufLog(bi);
    this.reorder(bi);
  }

  private waitFor(bi: number, h: string): void {
    const ws = this.s.buf[bi].waiters;
    if (ws.includes(h)) return;
    ws.push(h);
    this.bufLog(bi);
  }

  private wakeWaiters(bi: number): void {
    const b = this.s.buf[bi];
    const ws = b.waiters;
    b.waiters = [];
    for (const h of ws) this.wake(h);
    this.bufLog(bi);
  }

  /** Holders listed as waiting for buffer bi, plus chain units held at an exit into it. */
  private waitingOn(bi: number): number {
    let n = this.s.buf[bi].waiters.length;
    if (this.m.buffers[bi].role === "line_exit") {
      this.m.transports.forEach((t, ti) => {
        const c = this.s.ch[ti];
        if (t.exitBuf === bi && c) n += c.held.length;
      });
    }
    return n;
  }

  /** Change log of a parts buffer (sim v0.5): call after any change of its level, waiters or capacity. */
  private bufLog(bi: number): void {
    if (this.m.buffers[bi].kind !== "parts") return;
    const b = this.s.buf[bi], now = this.s.now, L = b.log, S = BUF_LOG_STRIDE, n = L.length;
    let cumL = 0, cumW = 0, cumE = 0, cumF = 0, lo = b.level, hi = b.level;
    if (n >= S) {
      const k = n - S, dt = now - L[k];
      const lev = L[k + 2], cap = L[k + 9];
      cumL = L[k + 1] + lev * dt;
      cumW = L[k + 3] + L[k + 4] * dt;
      cumE = L[k + 7] + (lev <= 0 ? dt : 0);
      cumF = L[k + 8] + (lev >= cap ? dt : 0);
      // extremes: a same-time entry is replaced (its level was in force for no time), so they come
      // from the entry before it; the first entry is never replaced after a trim (t <= now - retainMs)
      const p = L[k] === now ? k - S : k;
      if (p >= 0) {
        lo = Math.min(L[p + 10], b.level);
        hi = Math.max(L[p + 11], b.level);
      }
      if (L[k] === now) L.length = k;
    }
    L.push(now, cumL, b.level, cumW, this.waitingOn(bi), b.arrived, b.consumed, cumE, cumF, b.cap, lo, hi);
    this.trimLog(L, S);
  }

  private scheduleSupply(i: number): void {
    const sp = this.s.sup[i];
    if (sp.batch > 0 && sp.intervalMs > 0) qPush(this.s.q, { t: this.s.now + sp.intervalMs, p: P_SUPPLY, type: "supply", i, gen: sp.gen });
  }

  /** Periodic delivery, or a removal visit to a line-exit buffer. */
  private onSupply(i: number, gen: number): void {
    const s = this.s, sp = s.sup[i];
    if (gen !== sp.gen) return;
    const def = this.m.supplies[i];
    const bd = this.m.buffers[def.buf];
    const b = s.buf[def.buf];
    sp.orders++;
    if (def.kind === "removal") {
      const take = Math.min(sp.batch, b.level);
      if (take > 0) {
        b.level -= take;
        b.consumed += take;
        this.emit("part.consume", { part: bd.part, qty: take, at: bd.id, by: def.id });
        this.emit("buffer.level", { buffer: bd.id, level: b.level });
      }
      this.bufLog(def.buf);
      this.scheduleSupply(i);
      if (take > 0) this.exitRelease(def.buf);
      return;
    }
    const add = Math.min(sp.batch, Math.max(0, b.cap - b.level));
    b.level += add;
    b.arrived += add;
    sp.refused += sp.batch - add;
    this.emit("part.arrive", { part: bd.part, qty: add, at: bd.id, refused: sp.batch - add });
    this.emit("buffer.level", { buffer: bd.id, level: b.level });
    this.bufLog(def.buf);
    this.scheduleSupply(i);
    if (add > 0) this.wakeWaiters(def.buf);
  }

  /**
   * Reorder supply of buffer bi (sim v0.5), continuous review: while stock + on order <= the
   * reorder point, a lot is ordered; it arrives delayMs later.
   */
  private reorder(bi: number): void {
    const i = bi < this.reorderOf.length ? this.reorderOf[bi] : -1;
    if (i < 0) return;
    const s = this.s, sp = s.sup[i], b = s.buf[bi], bd = this.m.buffers[bi];
    while (sp.batch > 0 && b.level + sp.onOrder <= sp.reorderPoint) {
      sp.onOrder += sp.batch;
      sp.orders++;
      qPush(s.q, { t: s.now + sp.delayMs, p: P_SUPPLY, type: "delivery", i, qty: sp.batch });
      this.emit("part.order", { part: bd.part, qty: sp.batch, at: bd.id, supply: this.m.supplies[i].id, dueAt: s.now + sp.delayMs });
    }
  }

  private onDelivery(i: number, qty: number): void {
    const s = this.s, sp = s.sup[i];
    const bi = this.m.supplies[i].buf, b = s.buf[bi], bd = this.m.buffers[bi];
    sp.onOrder -= qty;
    const add = Math.min(qty, Math.max(0, b.cap - b.level));
    b.level += add;
    b.arrived += add;
    sp.refused += qty - add;
    this.emit("part.arrive", { part: bd.part, qty: add, at: bd.id, refused: qty - add });
    this.emit("buffer.level", { buffer: bd.id, level: b.level });
    this.bufLog(bi);
    this.reorder(bi);
    if (add > 0) this.wakeWaiters(bi);
  }

  /** A finished unit u takes a place in line-exit buffer bi; false if it is full. */
  private exitPlace(bi: number, u: number): boolean {
    const b = this.s.buf[bi], bd = this.m.buffers[bi];
    if (b.level >= b.cap) return false;
    b.level++;
    b.arrived++;
    this.emit("part.arrive", { part: bd.part, qty: 1, at: bd.id, unit: u });
    this.emit("buffer.level", { buffer: bd.id, level: b.level });
    this.bufLog(bi);
    return true;
  }

  /** Places freed in line-exit buffer bi: blocked last positions push, held chain units leave (FIFO). */
  private exitRelease(bi: number): void {
    const s = this.s;
    const ws = s.buf[bi].waiters;
    s.buf[bi].waiters = [];
    for (const h of ws) this.tryPush(Number(h.slice(1))); // waits again if still full
    this.m.transports.forEach((t, ti) => {
      const c = s.ch[ti];
      if (t.exitBuf !== bi || !c || c.held.length === 0) return;
      while (c.held.length > 0 && this.exitPlace(bi, c.held[0])) {
        const u = c.held.shift() as number;
        c.reasons.splice(c.reasons.indexOf(`exit:${u}`), 1);
        c.units.splice(c.units.indexOf(u), 1);
        this.complete(u, ti);
      }
      this.chainResume(ti);
    });
    this.bufLog(bi);
  }

  // ------------------------------------------------------------------ generic job cycle
  private wake(h: string): void {
    const si = this.stationOfHolder(h);
    if (si < 0) return; // worker went back to the pool
    if (h[0] === "w" && !this.s.st[si].workers.includes(Number(h.slice(1)))) return;
    const d = this.m.stations[si];
    if (d.removed || this.m.transports[d.line].kind === "stationary_gang") return;
    if (this.m.transports[d.line].kind === "hand_slide" && d.role === "work" && this.s.st[si].job.unit < 0) this.pull(si);
    else this.tryStart(h);
  }

  private tryStart(h: string): void {
    const s = this.s, m = this.m;
    const job = this.job(h);
    if (job.phase === "work" || job.phase === "rest" || job.phase === "done") return;
    const si = this.stationOfHolder(h);
    if (si < 0) return;
    const d = m.stations[si], st = s.st[si], tr = m.transports[d.line];
    if (h[0] === "w") {
      const wi = Number(h.slice(1));
      if (s.wk[wi].leaving) return this.leave(wi);
    } else if (st.workers.length === 0) return;

    const bench = tr.kind === "bench";
    let has: boolean;
    if (d.role === "repair" || tr.kind === "paced_chain") has = st.queue.length > 0;
    else if (tr.kind === "hand_slide") has = job.unit >= 0;
    else has = this.entryAvailable(d.line);
    if (!has) {
      if (bench) {
        this.setPhase(h, "wait_part");
        this.waitFor(tr.entryBuf, h);
      } else this.setPhase(h, "idle");
      return;
    }
    // What this unit gets here, by the routing it was created with (a bench unit is created
    // below, with the latest routing).
    let step: RouteStep;
    if (d.role === "repair") step = { o: [], c: d.consumes };
    else if (tr.kind === "paced_chain") step = routeStep(s, st.queue[0], si);
    else if (tr.kind === "hand_slide") step = routeStep(s, job.unit, si);
    else step = currentStep(s, si);
    if (d.role === "work" && !bench && step.o.length === 0) {
      // Nothing to do on this unit here (a position added after the unit entered the line):
      // it passes through without work, rest or parts.
      if (tr.kind === "hand_slide") {
        this.setPhase(h, "done");
        this.tryPush(si);
      } else {
        st.queue.shift(); // paced_chain: no trigger is set for an empty step; defensive
        this.tryStart(h);
      }
      return;
    }
    // Personal allowance owed and not yet covered by waiting time is taken now, before work.
    const owed = isWaiting(job.phase) ? Math.max(0, job.restOwed - (s.now - job.waitSince)) : job.restOwed;
    const owedMs = Math.round(owed);
    if (owedMs > 0) {
      this.setPhase(h, "rest");
      job.restOwed = 0;
      job.token++;
      qPush(s.q, { t: s.now + owedMs, p: P_REST, type: "rest", h, token: job.token });
      return;
    }
    // Parts for this station's operations.
    let missing = false;
    for (const c of step.c) {
      if (s.buf[c.buf].level < c.qty) {
        missing = true;
        this.waitFor(c.buf, h);
      }
    }
    if (missing) return this.setPhase(h, "wait_part");
    for (const c of step.c) this.consume(c.buf, c.qty);
    if (d.role === "repair" || tr.kind === "paced_chain") job.unit = st.queue.shift() as number;
    else if (bench) job.unit = this.createUnit(d.line);
    job.opIdx = 0;
    job.jobStart = s.now;
    this.startOp(h);
  }

  private nominalMs(op: string): number {
    return this.m.ops[op].baseS * (this.s.opFactor[op] ?? 1) * this.m.perf.pace * 1000;
  }

  /** Operations the holder's current unit gets at its station (empty for repair). */
  private jobOps(h: string, si: number): string[] {
    const job = this.job(h);
    return this.m.stations[si].role === "repair" ? [] : routeStep(this.s, job.unit, si).o;
  }

  private startOp(h: string): void {
    const s = this.s, m = this.m;
    const job = this.job(h);
    const si = this.stationOfHolder(h);
    const d = m.stations[si];
    const n = this.divisor(h);
    let durMs: number;
    let op: string | null = null;
    if (d.role === "repair") durMs = Math.ceil(s.units[job.unit].rep / n);
    else {
      op = this.jobOps(h, si)[job.opIdx];
      const stream = h[0] === "s" ? `op:${d.id}` : `op:${s.wk[Number(h.slice(1))].id}`;
      const sp = m.perf.spread;
      const r = triangularInv(1 - sp, 1, 1 + sp, nextUnit(this.rng(stream)));
      durMs = Math.round((this.nominalMs(op) * r) / n);
    }
    job.opStart = s.now;
    job.opEnd = s.now + durMs;
    job.token++;
    qPush(s.q, { t: job.opEnd, p: P_OP, type: "op", h, token: job.token });
    this.setPhase(h, "work");
    this.emit("op.start", { op: op ?? "repair", station: d.id, unit: job.unit, workers: this.holderWorkers(h).map((w) => s.wk[w].id), endsAt: job.opEnd });
  }

  private onOp(h: string, token: number): void {
    const job = this.job(h);
    if (token !== job.token || job.phase !== "work") return;
    const si = this.stationOfHolder(h);
    const d = this.m.stations[si];
    const ops = this.jobOps(h, si);
    this.emit("op.end", { op: d.role === "repair" ? "repair" : ops[job.opIdx], station: d.id, unit: job.unit });
    if (d.role !== "repair") this.milestone(job.unit, ops[job.opIdx]);
    job.opIdx++;
    if (d.role !== "repair" && job.opIdx < ops.length) return this.startOp(h);
    this.jobDone(h, si);
  }

  private onRest(h: string, token: number): void {
    const job = this.job(h);
    if (token !== job.token || job.phase !== "rest") return;
    this.setPhase(h, "idle");
    this.wake(h);
  }

  private addAllowance(job: Job): void {
    const a = this.m.perf.allowance;
    job.restOwed += ((this.s.now - job.jobStart) * a) / (1 - a);
  }

  /** Station log of jobs done (kpis: units done and cycle time per station). */
  private logDone(si: number, ms: number): void {
    const L = this.s.st[si].done;
    const b = L.length - DONE_LOG_STRIDE;
    if (b >= 0 && L[b] === this.s.now) {
      L[b + 3] += 1;
      L[b + 4] += ms;
      L[b + 5] = ms;
      return;
    }
    const nb = b >= 0 ? L[b + 1] + L[b + 3] : 0, mb = b >= 0 ? L[b + 2] + L[b + 4] : 0;
    L.push(this.s.now, nb, mb, 1, ms, ms);
    this.trimLog(L, DONE_LOG_STRIDE);
  }

  private jobDone(h: string, si: number): void {
    const s = this.s, d = this.m.stations[si], tr = this.m.transports[d.line];
    const job = this.job(h);
    const u = job.unit;
    this.logDone(si, s.now - job.jobStart);
    this.addAllowance(job);
    if (d.role === "repair") {
      job.unit = -1;
      s.unitsRepaired++;
      this.complete(u, d.line);
      this.setPhase(h, "idle");
      this.tryStart(h);
    } else if (tr.kind === "bench") {
      job.unit = -1;
      this.complete(u, d.line);
      this.setPhase(h, "idle");
      this.tryStart(h);
    } else if (tr.kind === "hand_slide") {
      this.setPhase(h, "done");
      this.tryPush(si);
    } else {
      job.unit = -1;
      this.setPhase(h, "idle");
      this.releaseStop(si, u);
      this.tryStart(h);
    }
  }

  // ------------------------------------------------------------------ hand_slide
  private wipAfter(si: number): number {
    return this.m.buffers.findIndex((b) => b.between !== null && b.between[0] === si);
  }

  /** Places of buffer bi a unit may enter now: capacity less the places of closing segments without positions. */
  private entryCap(bi: number): number {
    const s = this.s;
    let cap = s.buf[bi].cap;
    if (s.geo.closing === 0) return cap;
    for (const x of s.geo.segments) {
      if (x.status !== "closing" || x.buf !== bi || x.stations.length > 0) continue;
      cap -= x.origin === "original" ? s.buf[bi].cap : x.places;
    }
    return Math.max(0, cap);
  }

  /**
   * Closing hand-slide segment with positions: it still admits every unit created before it
   * began closing (they carry its work in their routing, or pass through it in line order), and
   * no later unit (u = -1: a unit about to be created). Later units wait upstream until it is
   * removed, so the positions empty in line order and nobody overtakes on the slide.
   */
  private admits(x: SegmentRt, u: number): boolean {
    return u >= 0 && this.s.units[u].rv < x.rvClose;
  }

  /** A unit may not enter WIP buffer bi: it is the entry place of a closing segment that does not admit it. */
  private gateBuffer(ti: number, bi: number, u: number): boolean {
    if (this.s.geo.closing === 0) return false;
    for (const x of this.s.geo.segments) {
      if (x.tr === ti && x.status === "closing" && x.stations.length > 0 && x.ownBuf && x.buf === bi && !this.admits(x, u)) return true;
    }
    return false;
  }

  /** A unit may not enter station si: it is the first position of a closing segment (without own places) that does not admit it. */
  private gateStation(ti: number, si: number, u: number): boolean {
    if (this.s.geo.closing === 0) return false;
    for (const x of this.s.geo.segments) {
      if (x.tr === ti && x.status === "closing" && x.stations.length > 0 && !x.ownBuf && x.stations[0] === si && !this.admits(x, u)) return true;
    }
    return false;
  }

  /** Station si is done: move its unit on if the next place is free. */
  private tryPush(si: number): void {
    const s = this.s, m = this.m;
    const st = s.st[si];
    if (st.job.phase !== "done") return;
    const d = m.stations[si], tr = m.transports[d.line];
    const pos = tr.stations.indexOf(si);
    const u = st.job.unit;
    const h = `s${si}`;
    if (pos === tr.stations.length - 1 && tr.xferOut !== undefined) {
      // sim v0.6: into the transfer buffer (the unit goes on to another line); full = blocked
      const bi = tr.xferOut, b = s.buf[bi];
      if (b.items.length >= b.cap) return this.waitFor(bi, h);
      b.items.push(u);
      st.job.unit = -1;
      this.emit("unit.move", { unit: u, from: d.id, to: m.buffers[bi].id, arriveAt: s.now });
      this.emit("buffer.level", { buffer: m.buffers[bi].id, level: b.items.length });
      this.setPhase(h, "idle");
      this.pull(si);
      return;
    }
    if (pos === tr.stations.length - 1) {
      // sim v0.5: into the line-exit buffer if there is one; full = the last man stays blocked
      if (tr.exitBuf >= 0 && !this.exitPlace(tr.exitBuf, u)) return this.waitFor(tr.exitBuf, h);
      st.job.unit = -1;
      this.complete(u, d.line);
      this.setPhase(h, "idle");
      this.pull(si);
      return;
    }
    const ni = tr.stations[pos + 1];
    const bi = this.wipAfter(si);
    if (bi >= 0) {
      const b = s.buf[bi];
      if (this.gateBuffer(d.line, bi, u) || b.items.length >= this.entryCap(bi)) return;
      b.items.push(u);
      st.job.unit = -1;
      this.emit("unit.move", { unit: u, from: d.id, to: m.buffers[bi].id, arriveAt: s.now });
      this.emit("buffer.level", { buffer: m.buffers[bi].id, level: b.items.length });
      this.setPhase(h, "idle");
      if (s.st[ni].job.unit < 0) this.pull(ni);
      this.pull(si);
      return;
    }
    const nst = s.st[ni];
    if (nst.job.unit >= 0 || this.gateStation(d.line, ni, u)) return;
    st.job.unit = -1;
    this.setPhase(h, "idle");
    nst.job.unit = u;
    this.emit("unit.move", { unit: u, from: d.id, to: m.stations[ni].id, arriveAt: s.now });
    this.tryStart(`s${ni}`);
    this.pull(si);
  }

  /** Station si has no unit: take one from the line entry, the WIP buffer or the blocked predecessor. */
  private pull(si: number): void {
    const s = this.s, m = this.m;
    const st = s.st[si];
    if (st.job.unit >= 0) return;
    const d = m.stations[si], tr = m.transports[d.line];
    const h = `s${si}`;
    const pos = tr.stations.indexOf(si);
    if (pos < 0) return; // removed
    if (pos === 0) {
      if (!this.entryAvailable(d.line)) {
        if (st.job.phase !== "rest") this.setPhase(h, "wait_part");
        this.waitFor(tr.entryBuf, h);
        return;
      }
      if (st.workers.length === 0 || this.gateStation(d.line, si, -1)) return this.setPhase(h, "idle");
      const u = this.createUnit(d.line);
      st.job.unit = u;
      this.emit("unit.move", { unit: u, from: "entry", to: d.id, arriveAt: s.now });
      this.tryStart(h);
      return;
    }
    const pi = tr.stations[pos - 1];
    const bi = this.wipAfter(pi);
    if (bi >= 0) {
      const b = s.buf[bi];
      if (b.items.length === 0 || this.gateStation(d.line, si, b.items[0])) {
        if (st.job.phase !== "rest") this.setPhase(h, "idle");
        return;
      }
      const u = b.items.shift() as number;
      st.job.unit = u;
      this.emit("unit.move", { unit: u, from: m.buffers[bi].id, to: d.id, arriveAt: s.now });
      this.emit("buffer.level", { buffer: m.buffers[bi].id, level: b.items.length });
      this.tryStart(h);
      this.tryPush(pi);
      return;
    }
    if (st.job.phase !== "rest") this.setPhase(h, "idle");
    this.tryPush(pi);
  }

  /** After a change of the hand-slide structure: every position tries to move on or to fetch work. */
  private kick(ti: number): void {
    for (const si of this.m.transports[ti].stations.slice()) {
      const st = this.s.st[si];
      if (st.job.phase === "done") this.tryPush(si);
      else if (st.job.unit < 0) this.pull(si);
    }
  }

  // ------------------------------------------------------------------ paced_chain
  private odometer(c: ChainRt): number {
    return c.running ? c.odo0 + (c.speed * (this.s.now - c.t0)) / 1000 : c.odo0;
  }

  private trigTime(c: ChainRt, o: number): number {
    if (!c.running || c.speed <= 0) return Infinity;
    const dist = o - c.odo0;
    if (dist <= 0) return c.t0;
    return c.t0 + Math.ceil((dist / c.speed) * 1000);
  }

  private insertTrig(ti: number, t: Omit<Trig, "q">): void {
    const c = this.s.ch[ti] as ChainRt;
    const item: Trig = { ...t, q: c.trigSeq++ };
    let lo = 0, hi = c.trig.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (c.trig[mid].o <= item.o) lo = mid + 1;
      else hi = mid;
    }
    c.trig.splice(lo, 0, item);
  }

  private chainSchedule(ti: number): void {
    const c = this.s.ch[ti] as ChainRt;
    c.gen++;
    const head = c.trig[0];
    if (!head) return;
    const tt = this.trigTime(c, head.o);
    if (tt === Infinity) return;
    qPush(this.s.q, { t: Math.max(tt, this.s.now), p: P_CHAIN, type: "chain", tr: ti, gen: c.gen });
  }

  private onChain(ti: number, gen: number): void {
    const c = this.s.ch[ti] as ChainRt;
    if (gen !== c.gen) return;
    while (c.trig.length > 0 && this.trigTime(c, c.trig[0].o) <= this.s.now) {
      const t = c.trig.shift() as Trig;
      this.handleTrig(ti, t);
    }
    this.chainSchedule(ti);
  }

  private pendingAt(si: number, u: number): boolean {
    const st = this.s.st[si];
    return st.queue.includes(u) || (st.job.unit === u && st.job.phase === "work");
  }

  /** Entry odometer of every unit on chain ti, from its exit trigger (indexed by unit id as a string key). */
  private chainEntries(ti: number): Record<string, number> {
    const c = this.s.ch[ti] as ChainRt;
    const len = this.m.transports[ti].lengthM;
    const e: Record<string, number> = {};
    for (const tg of c.trig) if (tg.k === "exit") e[String(tg.u)] = tg.o - len;
    return e;
  }

  private chainClosing(ti: number): SegmentRt | null {
    if (this.s.geo.closing === 0) return null;
    for (const x of this.s.geo.segments) if (x.tr === ti && x.status === "closing") return x;
    return null;
  }

  private handleTrig(ti: number, t: Trig): void {
    const s = this.s, m = this.m, tr = m.transports[ti];
    const c = s.ch[ti] as ChainRt;
    switch (t.k) {
      case "slot": {
        this.insertTrig(ti, { o: t.o + tr.pitchM, k: "slot", u: -1, s: -1 });
        const closing = this.chainClosing(ti);
        if (closing) {
          // A segment is closing: no new unit enters the line until it has emptied and is removed.
          this.emit("line.slot_empty", { transport: tr.id, reason: "segment_closing", segment: closing.id });
          return;
        }
        if (!this.entryAvailable(ti)) {
          s.slotsEmpty++;
          this.emit("line.slot_empty", { transport: tr.id, reason: tr.xferIn !== undefined ? "transfer_empty" : "no_stock" });
          return;
        }
        const from = tr.xferIn !== undefined ? m.buffers[tr.xferIn].id : "entry";
        const u = tr.xferIn !== undefined ? this.takeTransfer(ti) : this.createUnit(ti);
        c.units.push(u);
        const exitAt = this.trigTime(c, t.o + tr.lengthM);
        this.emit("unit.move", { unit: u, from, to: tr.id, arriveAt: exitAt === Infinity ? null : exitAt, odometer: t.o });
        for (const si of tr.stations) {
          if (routeStep(s, u, si).o.length === 0) continue; // nothing to do there for this unit
          const d = m.stations[si];
          this.insertTrig(ti, { o: t.o + d.atM, k: "zin", u, s: si });
          if (tr.policy === "follow") this.insertTrig(ti, { o: t.o + d.atM + d.zoneM, k: "zend", u, s: si });
          this.insertTrig(ti, { o: t.o + d.atM + d.zoneM + tr.toleranceM, k: "zout", u, s: si });
        }
        this.insertTrig(ti, { o: t.o + tr.lengthM, k: "exit", u, s: -1 });
        return;
      }
      case "zin":
        s.st[t.s].queue.push(t.u);
        this.wake(`s${t.s}`);
        return;
      case "zend":
        if (this.pendingAt(t.s, t.u)) {
          c.follows++;
          this.chainLog(ti);
          this.emit("op.follow", { station: m.stations[t.s].id, unit: t.u });
        }
        return;
      case "zout": {
        if (!this.pendingAt(t.s, t.u)) return;
        const policy = tr.policy === "follow" ? tr.fallback : tr.policy;
        if (policy === "line_stop") {
          s.st[t.s].stopFor.push(t.u);
          c.reasons.push(`${t.s}:${t.u}`);
          this.emit("op.incomplete", { station: m.stations[t.s].id, unit: t.u, policy: "line_stop" });
          s.incEvents++;
          c.incompletes++;
          if (c.running) this.chainStop(ti);
          else this.chainLog(ti);
        } else this.passOn(t.s, t.u);
        return;
      }
      case "exit": {
        // sim v0.5: a unit leaves only into a free place of the line-exit buffer; otherwise it is
        // held at the end of the chain (FIFO behind units already held) and the chain stops
        if (tr.exitBuf >= 0 && (c.held.length > 0 || !this.exitPlace(tr.exitBuf, t.u))) {
          c.held.push(t.u);
          c.reasons.push(`exit:${t.u}`);
          if (c.running) this.chainStop(ti, false);
          else this.chainLog(ti);
          this.bufLog(tr.exitBuf);
          return;
        }
        c.units.splice(c.units.indexOf(t.u), 1);
        if (s.units[t.u].rep > 0 && tr.repair >= 0) {
          s.st[tr.repair].queue.push(t.u);
          this.emit("unit.move", { unit: t.u, from: tr.id, to: m.stations[tr.repair].id, arriveAt: s.now });
          this.wake(`s${tr.repair}`);
        } else this.complete(t.u, ti);
        return;
      }
    }
  }

  private passOn(si: number, u: number): void {
    const s = this.s, d = this.m.stations[si], st = s.st[si];
    const ops = routeStep(s, u, si).o;
    let rem = 0;
    let op: string;
    if (st.job.unit === u) {
      const job = st.job;
      op = ops[job.opIdx];
      rem = (job.opEnd - s.now) * this.divisor(`s${si}`);
      for (let k = job.opIdx + 1; k < ops.length; k++) rem += this.nominalMs(ops[k]);
      job.token++;
      this.addAllowance(job);
      job.unit = -1;
      this.setPhase(`s${si}`, "idle");
    } else {
      st.queue.splice(st.queue.indexOf(u), 1);
      op = ops[0];
      for (const o of ops) rem += this.nominalMs(o);
    }
    s.units[u].rep += rem;
    s.units[u].inc++;
    s.incEvents++;
    const pc = s.ch[d.line];
    if (pc) {
      pc.incompletes++;
      this.chainLog(d.line);
    }
    this.emit("op.incomplete", { station: d.id, unit: u, op, policy: "pass_on", remainingWorkerMs: Math.round(rem) });
    this.tryStart(`s${si}`);
  }

  /** Stops a running chain; `lineStop` = a line_stop hold (counted in `stops`), false = held at a full exit. */
  private chainStop(ti: number, lineStop = true): void {
    const c = this.s.ch[ti] as ChainRt;
    c.odo0 = this.odometer(c);
    c.t0 = this.s.now;
    c.running = false;
    if (lineStop) c.stops++;
    this.chainLog(ti);
    this.emit("transport.state", { transport: this.m.transports[ti].id, state: "stopped", speed: 0, reasons: c.reasons.slice() });
    this.chainSchedule(ti);
  }

  private releaseStop(si: number, u: number): void {
    const st = this.s.st[si];
    const k = st.stopFor.indexOf(u);
    if (k < 0) return;
    st.stopFor.splice(k, 1);
    const ti = this.m.stations[si].line;
    const c = this.s.ch[ti] as ChainRt;
    c.reasons.splice(c.reasons.indexOf(`${si}:${u}`), 1);
    this.chainResume(ti);
  }

  /** Restarts a stopped chain once nothing holds it (no line_stop hold, no unit held at the exit). */
  private chainResume(ti: number): void {
    const c = this.s.ch[ti] as ChainRt;
    if (c.reasons.length === 0 && !c.running) {
      c.stoppedMs += this.s.now - c.t0;
      c.t0 = this.s.now;
      c.running = true;
      this.chainLog(ti);
      this.emit("transport.state", { transport: this.m.transports[ti].id, state: "running", speed: c.speed });
      this.chainSchedule(ti);
    }
  }

  // ------------------------------------------------------------------ segments (v0.4)
  private idTaken(id: string): boolean {
    const m = this.m;
    return (
      m.stations.some((x) => x.id === id) || m.buffers.some((x) => x.id === id) || m.transports.some((x) => x.id === id) ||
      m.supplies.some((x) => x.id === id) || m.pools.some((x) => x.id === id) || this.s.geo.segments.some((x) => x.id === id)
    );
  }

  /** An active work station of transport ti, by id; throws a readable error otherwise. */
  private workStationOn(id: unknown, ti: number, what: string): number {
    const si = this.m.stations.findIndex((d) => d.id === id);
    const d = si >= 0 ? this.m.stations[si] : null;
    if (!d) throw new Error(`${what}: unknown station ${JSON.stringify(id)}`);
    if (d.removed) throw new Error(`${what}: station "${d.id}" was removed`);
    if (d.line !== ti) throw new Error(`${what}: station "${d.id}" is not on transport "${this.m.transports[ti].id}"`);
    if (d.role !== "work") throw new Error(`${what}: station "${d.id}" is a repair station`);
    return si;
  }

  /** Recomputes the hand-slide push on every live position: after each but the last (closing positions excluded). */
  private refreshPush(ti: number): void {
    const tr = this.m.transports[ti];
    if (tr.pushOp === null) return;
    const closing: number[] = [];
    for (const x of this.s.geo.segments) if (x.tr === ti && x.status === "closing") closing.push(...x.stations);
    const live = tr.stations.filter((si) => !closing.includes(si));
    for (const si of tr.stations) {
      const d = this.m.stations[si];
      const ops = workOps(d, tr.pushOp);
      const k = live.indexOf(si);
      d.ops = k >= 0 && k < live.length - 1 ? [...ops, tr.pushOp] : closing.includes(si) ? [] : ops;
    }
  }

  /** A new routing version from the live station definitions (units created from now on use it). */
  private newRoute(): void {
    this.s.geo.routes.push(routeOf(this.s.geo));
  }

  private segmentEvent(x: SegmentRt, status: "open" | "closing" | "removed"): void {
    this.emit("segment.state", { segment: x.id, transport: this.m.transports[x.tr].id, status, geometryVersion: this.s.geo.version });
  }

  private addSegment(cmd: AddSegmentCommand): Command {
    const s = this.s, m = this.m, g = s.geo;
    const W = "addSegment";
    const ti = m.transports.findIndex((t) => t.id === cmd.transport);
    if (ti < 0) throw new Error(`${W}: unknown transport ${JSON.stringify(cmd.transport)}`);
    const tr = m.transports[ti];
    if (tr.kind !== "paced_chain" && tr.kind !== "hand_slide") throw new Error(`${W}: transport "${tr.id}" is a ${tr.kind}; segments exist on paced_chain and hand_slide lines only`);
    const busy = g.segments.find((x) => x.tr === ti && x.status === "closing");
    if (busy) throw new Error(`${W}: segment "${busy.id}" of "${tr.id}" is closing; wait until it is removed`);
    if (cmd.id !== undefined && (typeof cmd.id !== "string" || cmd.id.length === 0)) throw new Error(`${W}: id must be a non-empty string`);
    let id = cmd.id;
    let seq = g.segSeq;
    if (id === undefined) {
      do id = `${tr.id}.seg${++seq}`; while (this.idTaken(id));
    } else {
      if (this.idTaken(id)) throw new Error(`${W}: id "${id}" is already used`);
      // An explicit id of the generated form advances the counter as generating it would have, so
      // replaying command.applied args (which always carry the id) reproduces the state hash.
      const gen = /\.seg(\d+)$/.exec(id);
      if (gen) seq = Math.max(seq, Number(gen[1]));
    }

    // ---- new positions: validate everything before changing anything
    const specs = cmd.stations ?? [];
    if (!Array.isArray(specs)) throw new Error(`${W}: stations must be an array`);
    const fromIdx: number[] = [];
    const takenOps: string[] = [];
    const newIds: string[] = [];
    specs.forEach((p, i) => {
      const w = `${W}: stations[${i}]`;
      if (!p || typeof p !== "object") throw new Error(`${w}: expected {id, ops, from, workers}`);
      if (typeof p.id !== "string" || p.id.length === 0) throw new Error(`${w}.id: a non-empty string is required`);
      if (this.idTaken(p.id) || newIds.includes(p.id) || p.id === id) throw new Error(`${w}.id: "${p.id}" is already used (ids of removed stations stay reserved)`);
      if (!Number.isInteger(p.workers) || p.workers < 0) throw new Error(`${w}.workers: a non-negative integer is required (no default)`);
      const fi = this.workStationOn(p.from, ti, `${w}.from`);
      const have = workOps(m.stations[fi], tr.pushOp);
      if (!Array.isArray(p.ops) || p.ops.length === 0) throw new Error(`${w}.ops: name at least one operation of "${m.stations[fi].id}" (${have.join(", ")})`);
      for (const o of p.ops) {
        if (o === tr.pushOp) throw new Error(`${w}.ops: the push "${o}" belongs to the transport, not to a station`);
        if (!have.includes(o)) throw new Error(`${w}.ops: "${String(o)}" is not an operation of "${m.stations[fi].id}" (${have.join(", ")})`);
        if (takenOps.includes(o)) throw new Error(`${w}.ops: "${o}" is taken by two new positions`);
        takenOps.push(o);
      }
      newIds.push(p.id);
      fromIdx.push(fi);
    });
    const n = specs.length;

    // ---- where: x (paced_chain, metres) or after-station and places (hand_slide)
    let x = 0, L = 0, k = -1, places = 0;
    if (tr.kind === "paced_chain") {
      if (cmd.places !== undefined) throw new Error(`${W}: places are for hand_slide lines; a paced_chain segment has a length`);
      if (typeof cmd.length !== "number" || typeof cmd.unit !== "string") throw new Error(`${W}: length and unit are required on a paced_chain (e.g. {length: 6, unit: "ft"})`);
      try {
        L = toSI(cmd.length, cmd.unit, "length");
      } catch (e) {
        throw new Error(`${W}: ${(e as Error).message}`);
      }
      if (!(L > 0) || !Number.isFinite(L)) throw new Error(`${W}: length must be > 0`);
      if (cmd.after === null) x = 0;
      else {
        const seg = g.segments.find((y) => y.id === cmd.after && y.tr === ti);
        if (seg) x = seg.startM + seg.lengthM;
        else {
          const si = this.workStationOn(cmd.after, ti, `${W}: after`);
          x = m.stations[si].atM + m.stations[si].zoneM;
        }
      }
      for (const si of tr.stations) {
        const d = m.stations[si];
        if (d.atM + EPS_M < x && x < d.atM + d.zoneM - EPS_M) throw new Error(`${W}: ${x.toFixed(3)} m lies inside the work zone of "${d.id}"`);
      }
      for (const y of g.segments) {
        if (y.tr === ti && y.startM + EPS_M < x && x < y.startM + y.lengthM - EPS_M) throw new Error(`${W}: ${x.toFixed(3)} m lies inside segment "${y.id}"`);
      }
    } else {
      if (cmd.length !== undefined || cmd.unit !== undefined) throw new Error(`${W}: a hand_slide has no along-line length in the sim; give places (WIP places) and/or stations`);
      places = cmd.places ?? 0;
      if (!Number.isInteger(places) || places < 0) throw new Error(`${W}: places must be a non-negative integer`);
      if (places + n === 0) throw new Error(`${W}: a hand-slide segment needs at least one WIP place or one new position`);
      if (cmd.after === null) {
        if (n === 0 || places > 0) throw new Error(`${W}: at the entry (after: null) a hand-slide segment starts with a new position and has no places`);
      } else k = this.workStationOn(cmd.after, ti, `${W}: after`);
      const inside = g.segments.find((y) => y.tr === ti && y.stations.includes(k) && y.stations[y.stations.length - 1] !== k);
      if (inside) throw new Error(`${W}: "${m.stations[k].id}" lies inside segment "${inside.id}"; add after its last position "${m.stations[inside.stations[inside.stations.length - 1]].id}"`);
      const pos = tr.stations.indexOf(k);
      if (n === 0 && pos === tr.stations.length - 1) throw new Error(`${W}: WIP places after the last position feed nothing; add a position too`);
      if (places > 0 && this.idTaken(`${id}.wip`)) throw new Error(`${W}: buffer id "${id}.wip" is already used`);
    }

    // ---- apply
    g.segSeq = seq;
    const seg = newSegment(id, ti, "added", { addedT: s.now, startM: x, lengthM: L, places });
    const newSt: number[] = [];
    const mkStation = (p: (typeof specs)[number], fi: number, atM: number, zoneM: number): number => {
      const from = m.stations[fi];
      const idx = g.stations.length;
      const def: StationDef = {
        id: p.id, idx, line: ti, ops: sortOps(p.ops.slice(), this.rank), workers: p.workers, mode: "team", maxMen: from.maxMen,
        role: "work", atM, zoneM, consumes: [], side: from.side, sideParam: null, segment: id,
      };
      // Work content moves with the operations; parts go with them only if the whole station's work moves.
      const left = workOps(from, tr.pushOp).filter((o) => !p.ops.includes(o));
      if (left.length === 0) {
        def.consumes = from.consumes;
        from.consumes = [];
      }
      from.ops = from.ops.filter((o) => !p.ops.includes(o));
      g.stations.push(def);
      s.st.push({ workers: [], target: 0, job: newJob(), queue: [], stopFor: [], lastT: s.now, counts: zeros(), cum: zeros(), log: [], done: [] });
      this.recount(idx, true);
      seg.stations.push(idx);
      seg.from.push(fi);
      newSt.push(idx);
      return idx;
    };

    if (tr.kind === "paced_chain") {
      const c = s.ch[ti] as ChainRt;
      const odo = this.odometer(c);
      const entry = this.chainEntries(ti);
      const moved = (si: number) => si >= 0 && m.stations[si].atM >= x - EPS_M;
      // Units before the insertion point now have L more to travel to every moved station and the exit.
      const keep: Trig[] = [], shift: Trig[] = [];
      for (const tg of c.trig) {
        const e = tg.u >= 0 ? entry[String(tg.u)] : undefined;
        if (e !== undefined && odo - e < x - EPS_M && (tg.k === "exit" || moved(tg.s))) shift.push(tg);
        else keep.push(tg);
      }
      c.trig = keep;
      for (const si of tr.stations) if (moved(si)) m.stations[si].atM += L;
      for (const y of g.segments) if (y.tr === ti && y.startM >= x - EPS_M) y.startM += L;
      tr.lengthM += L;
      for (const tg of shift) this.insertTrig(ti, { o: tg.o + L, k: tg.k, u: tg.u, s: tg.s });
      const at = tr.stations.filter((si) => m.stations[si].atM < x - EPS_M).length;
      const added = specs.map((p, i) => mkStation(p, fromIdx[i], x + (i * L) / n, L / n));
      tr.stations.splice(at, 0, ...added);
    } else {
      const pos = k >= 0 ? tr.stations.indexOf(k) : -1;
      const succ = pos + 1 < tr.stations.length ? tr.stations[pos + 1] : -1;
      const B = k >= 0 ? this.wipAfter(k) : -1;
      const added = specs.map((p, i) => mkStation(p, fromIdx[i], 0, 0));
      tr.stations.splice(pos + 1, 0, ...added);
      if (places > 0) {
        if (n === 0 && B >= 0) {
          s.buf[B].cap += places; // more places on an existing WIP stretch
          seg.buf = B;
        } else {
          const bi = g.buffers.length;
          const def: BufferDef = { id: `${id}.wip`, idx: bi, kind: "wip", part: "unit", capacity: places, initial: 0, between: [k, n > 0 ? added[0] : succ], role: "wip" };
          g.buffers.push(def);
          s.buf.push(newBufferRt(places));
          seg.buf = bi;
          seg.ownBuf = true;
        }
      }
      if (n > 0 && B >= 0) (m.buffers[B].between as [number, number])[0] = added[n - 1]; // the old stretch now follows the new positions
      this.refreshPush(ti);
    }
    g.segments.push(seg);
    this.newRoute();
    g.version++;
    if (seg.ownBuf) this.emit("buffer.level", { buffer: m.buffers[seg.buf].id, level: 0 });
    this.segmentEvent(seg, "open");
    if (tr.kind === "paced_chain") this.chainSchedule(ti);
    specs.forEach((p, i) => this.setWorkers(newSt[i], p.workers));
    if (tr.kind === "hand_slide") this.kick(ti);
    const applied: AddSegmentCommand = { ...cmd, id };
    return applied;
  }

  private removeSegment(id: unknown, takeOver: unknown): void {
    const s = this.s, m = this.m, g = s.geo;
    const W = "removeSegment";
    const x = g.segments.find((y) => y.id === id);
    if (!x) throw new Error(`${W}: unknown segment ${JSON.stringify(id)} (open segments: ${g.segments.map((y) => y.id).join(", ") || "none"})`);
    if (x.status === "closing") throw new Error(`${W}: segment "${x.id}" is already closing`);
    const tr = m.transports[x.tr];
    const busy = g.segments.find((y) => y.tr === x.tr && y.status === "closing");
    if (busy) throw new Error(`${W}: segment "${busy.id}" of "${tr.id}" is closing; wait until it is removed`);
    let to = -1;
    if (takeOver !== undefined) {
      to = this.workStationOn(takeOver, x.tr, `${W}: takeOver`);
      if (x.stations.includes(to)) throw new Error(`${W}: takeOver "${m.stations[to].id}" is carried by the segment itself`);
    }
    const dest: number[] = [];
    if (x.stations.length > 0) {
      for (let i = 0; i < x.stations.length; i++) {
        let dd = to;
        if (dd < 0) {
          if (x.origin === "original") throw new Error(`${W}: "${x.id}" is an original segment: name the station that takes over its operations (takeOver), e.g. a neighbour on "${tr.id}"`);
          dd = x.from[i];
          const fd = m.stations[dd];
          if (fd.removed || x.stations.includes(dd)) throw new Error(`${W}: the operations of "${m.stations[x.stations[i]].id}" came from "${fd.id}", which no longer exists: name a takeOver station`);
        }
        dest.push(dd);
      }
      if (tr.stations.every((si) => x.stations.includes(si))) throw new Error(`${W}: "${tr.id}" would be left without a work position`);
    }
    if (tr.kind === "hand_slide") {
      if (x.buf >= 0 && (x.origin === "original" || x.ownBuf)) {
        const sharing = g.segments.find((y) => y !== x && y.buf === x.buf);
        if (sharing) throw new Error(`${W}: segment "${sharing.id}" holds places in the same WIP buffer; remove it first`);
      }
      if (x.stations.length > 0) {
        // after removal the positions before and after the segment meet: at most one WIP stretch
        // may lie between them, none before the first position and none after the last
        const a = tr.stations.indexOf(x.stations[0]);
        const z = tr.stations.indexOf(x.stations[x.stations.length - 1]);
        const pred = a > 0 ? tr.stations[a - 1] : -1;
        const before = pred >= 0 ? this.wipAfter(pred) : -1;
        const after = this.wipAfter(x.stations[x.stations.length - 1]);
        const beforeKept = before >= 0 && !(x.ownBuf && x.buf === before);
        const owner = (bi: number) => g.segments.find((y) => y !== x && y.buf === bi);
        const hint = (bi: number) => {
          const o = owner(bi);
          return o ? `; remove segment "${o.id}" first` : "";
        };
        if (after >= 0 && beforeKept) throw new Error(`${W}: removing "${x.id}" would put two WIP stretches between the same positions${hint(before)}`);
        if (after >= 0 && pred < 0) throw new Error(`${W}: removing "${x.id}" would leave a WIP stretch before the first position${hint(after)}`);
        if (beforeKept && z === tr.stations.length - 1) throw new Error(`${W}: removing "${x.id}" would leave a WIP stretch after the last position${hint(before)}`);
      }
    }

    // ---- closing: operations go back now for units that enter the line from now on
    x.status = "closing";
    g.closing++;
    x.closingT = s.now;
    x.dest = dest;
    x.rvClose = g.routes.length; // the version newRoute() adds below
    x.stations.forEach((si, i) => {
      const d = m.stations[si], dd = m.stations[dest[i]];
      dd.ops = sortOps([...workOps(dd, tr.pushOp), ...workOps(d, tr.pushOp)], this.rank);
      mergeConsumes(dd.consumes, d.consumes);
      d.consumes = [];
      d.ops = [];
    });
    this.refreshPush(x.tr); // also re-appends the push to the destinations that need it
    this.newRoute();
    g.version++;
    this.segmentEvent(x, "closing");
  }

  /** Removes every closing segment that has emptied (called after each event and command). */
  private checkClosing(): void {
    const g = this.s.geo;
    if (g.closing === 0) return;
    for (let i = 0; i < g.segments.length; i++) {
      const x = g.segments[i];
      if (x.status !== "closing" || !this.segmentEmpty(x)) continue;
      this.finishRemoval(x);
      i--;
    }
  }

  private segmentEmpty(x: SegmentRt): boolean {
    const s = this.s, m = this.m, tr = m.transports[x.tr];
    for (const si of x.stations) {
      const st = s.st[si];
      if (st.job.unit >= 0 || st.queue.length > 0 || st.stopFor.length > 0) return false;
    }
    if (tr.kind === "paced_chain") {
      // every unit on the chain has passed the end of the stretch (the entry is closed meanwhile)
      const c = s.ch[x.tr] as ChainRt;
      const odo = this.odometer(c);
      const entry = this.chainEntries(x.tr);
      const end = x.startM + x.lengthM;
      for (const u of c.units) {
        const e = entry[String(u)];
        if (e === undefined || odo - e < end - EPS_M) return false;
      }
      return true;
    }
    if (x.buf >= 0) {
      const b = s.buf[x.buf];
      if (x.ownBuf || x.origin === "original") {
        if (b.items.length > 0) return false;
      } else if (b.items.length > Math.max(0, b.cap - x.places)) return false;
    }
    if (x.stations.length > 0) {
      // no unit it still admits (created before the closing) is upstream of it
      const first = tr.stations.indexOf(x.stations[0]);
      for (let p = 0; p < first; p++) {
        const si = tr.stations[p];
        const u = s.st[si].job.unit;
        if (u >= 0 && this.admits(x, u)) return false;
        const bi = this.wipAfter(si);
        if (bi >= 0) for (const v of s.buf[bi].items) if (this.admits(x, v)) return false;
      }
    }
    return true;
  }

  private finishRemoval(x: SegmentRt): void {
    const s = this.s, m = this.m, g = s.geo, tr = m.transports[x.tr];
    // positions: their men go back to the reserve pool, the station is retired (index kept)
    for (const si of x.stations) {
      const st = s.st[si];
      this.acct(si);
      st.target = 0;
      while (st.workers.length > 0) this.release(st.workers.pop() as number);
      st.job.token++;
      st.job.unit = -1;
      st.job.phase = "idle";
      this.recount(si);
      m.stations[si].removed = true;
    }
    const first = tr.stations.indexOf(x.stations.length > 0 ? x.stations[0] : -2);
    const pred = first > 0 ? tr.stations[first - 1] : -1;
    tr.stations = tr.stations.filter((si) => !x.stations.includes(si));
    if (tr.kind === "paced_chain") {
      const c = s.ch[x.tr] as ChainRt;
      c.trig = c.trig.filter((tg) => !x.stations.includes(tg.s));
      const end = x.startM + x.lengthM;
      for (const si of tr.stations) if (m.stations[si].atM >= end - EPS_M) m.stations[si].atM -= x.lengthM;
      for (const y of g.segments) if (y !== x && y.tr === x.tr && y.startM >= end - EPS_M) y.startM -= x.lengthM;
      tr.lengthM -= x.lengthM;
    } else {
      if (x.buf >= 0) {
        if (x.ownBuf || x.origin === "original") {
          m.buffers[x.buf].removed = true;
          m.buffers[x.buf].between = null;
        } else s.buf[x.buf].cap = Math.max(0, s.buf[x.buf].cap - x.places);
      }
      // a WIP stretch that followed the removed positions now follows the position before them;
      // one that led into them now leads to the position after them (removeSegment refused the
      // cases where either does not exist)
      const succ = first >= 0 && first < tr.stations.length ? tr.stations[first] : -1;
      for (const b of m.buffers) {
        if (b.removed || b.between === null) continue;
        if (x.stations.includes(b.between[0])) b.between[0] = pred;
        if (x.stations.includes(b.between[1])) b.between[1] = succ;
      }
    }
    g.segments.splice(g.segments.indexOf(x), 1);
    g.closing--;
    g.version++;
    this.segmentEvent(x, "removed");
    if (tr.kind === "paced_chain") this.chainSchedule(x.tr);
    else this.kick(x.tr);
  }

  // ------------------------------------------------------------------ milestones (v0.6)
  /** Operation `op` ended on unit u: if it ends a stage of completeness, the unit has reached it. */
  private milestone(u: number, op: string): void {
    if (u < 0 || !Object.prototype.hasOwnProperty.call(this.mileOf, op)) return;
    const k = this.mileOf[op];
    this.s.units[u].sg = k;
    const ms = this.m.milestones as { id: string; op: string }[];
    this.emit("unit.stage", { unit: u, stage: ms[k].id, index: k, of: ms.length, op });
  }

  // ------------------------------------------------------------------ stationary_gang floor (v0.6, truck rounds v0.6.1)
  // Units are built at fixed locations; each step (a station of the floor, in order) is done by a
  // gang of its kind that walks to the location where the step is due. Components come by truck
  // rounds: a truck gang loads up to a truck load of one component at the source, goes down the
  // row's aisle and drops one unit beside each location that called it (one sweep away from the source),
  // then returns. A location calls the components of step k + 1 when step k starts there, those of
  // step 0 when it is cleared. Gang and truck events have the priority of an operation end.
  private floorDef(): { fl: FloorRt; t: TransportDef; f: FloorDef } {
    const fl = this.s.floor as FloorRt;
    const t = this.m.transports[fl.tr];
    return { fl, t, f: t.floor as FloorDef };
  }
  private locRow(i: number): number {
    return Math.floor(i / this.floorDef().f.perRow);
  }
  private locX(i: number): number {
    const f = this.floorDef().f;
    return ((i % f.perRow) + 0.5) * f.spacingM;
  }
  /** Walking distance on the floor; another row is reached through the aisle (twice the source offset). */
  private floorDist(fromRow: number, fromX: number, row: number, x: number): number {
    const f = this.floorDef().f;
    return Math.abs(x - fromX) + (fromRow !== row ? 2 * f.sourceOffsetM : 0);
  }
  private stepOf(si: number): number {
    return this.floorDef().t.stations.indexOf(si);
  }
  /** Components a location needs for step k (truck drops). */
  private needOf(k: number): number {
    let n = 0;
    for (const c of this.floorDef().f.comps) if (c.step === k) n++;
    return n;
  }
  private gangId(g: number): string {
    const fl = this.s.floor as FloorRt;
    const st = fl.gangs[g].st;
    let n = 0;
    for (let k = 0; k <= g; k++) if (fl.gangs[k].st === st) n++;
    return `${this.m.stations[st].id}.g${n}`;
  }

  private initFloor(ti: number): void {
    const s = this.s, m = this.m, t = m.transports[ti], f = t.floor as FloorDef;
    const fl: FloorRt = {
      tr: ti, locs: [], gangs: [], dem: f.comps.flatMap(() => Array.from({ length: f.rows }, () => [] as number[])),
      carriers: [], rounds: [], reform: [], walk: t.stations.map(() => [0, 0, 0]),
    };
    for (let i = 0; i < f.rows * f.perRow; i++) fl.locs.push({ u: -1, stage: 0, gang: -1, kits: t.stations.map(() => 0) });
    s.floor = fl;
    for (const si of t.stations) this.formGangs(si, s.st[si].workers.slice());
    if (f.carrier >= 0) for (const w of s.st[f.carrier].workers) fl.carriers.push({ w, round: -1 });
    for (const si of t.stations) this.recount(si, true);
    if (f.carrier >= 0) this.recount(f.carrier, true);
  }

  /**
   * Forms gangs of step si from `men`: gangs = men / crew (at least one), men left over join the
   * first gangs one each. Dissolved slots of the step are reused first. Afterwards every live gang
   * of the step serves one row (j mod rows) when the step has at least as many gangs as rows,
   * otherwise every row. New gangs start spread along their row (their share of it).
   */
  private formGangs(si: number, men: number[]): void {
    const { fl, f } = this.floorDef();
    const crew = this.m.stations[si].crew as number;
    const ng = men.length === 0 ? 0 : Math.max(1, Math.floor(men.length / crew));
    const base = ng > 0 ? Math.floor(men.length / ng) : 0;
    const extra = ng > 0 ? men.length % ng : 0;
    let at = 0;
    for (let k = 0; k < ng; k++) {
      const n = base + (k < extra ? 1 : 0);
      const row = k % f.rows;
      const inRow = Math.floor((ng - 1 - row) / f.rows) + 1;
      const j = Math.floor(k / f.rows);
      const x = (Math.floor(((j + 0.5) * f.perRow) / inRow) + 0.5) * f.spacingM;
      const slot = fl.gangs.findIndex((G) => G.st === si && G.men.length === 0);
      const G = { st: si, men: men.slice(at, at + n), home: -1, row, x, fromRow: row, fromX: x, loc: -1, phase: "idle" as GangPhase, token: 0, t0: 0, t1: 0, jobStart: 0, restOwed: 0, waitSince: this.s.now };
      if (slot >= 0) {
        G.token = fl.gangs[slot].token + 1;
        fl.gangs[slot] = G;
      } else fl.gangs.push(G);
      at += n;
    }
    const live = fl.gangs.filter((G) => G.st === si && G.men.length > 0);
    live.forEach((G, j) => (G.home = live.length >= f.rows ? j % f.rows : -1));
  }

  /** setWorkers on a floor station (v0.6.1): carriers change at once (busy ones at the end of their round); gangs re-form at their next free moment. */
  private floorSetWorkers(si: number, n: number): void {
    const s = this.s, d = this.m.stations[si], st = s.st[si], { fl, f } = this.floorDef();
    st.target = n;
    this.acct(si);
    const joined: number[] = [];
    while (st.workers.length < n) {
      const w = this.takeWorker(si);
      st.workers.push(w);
      joined.push(w);
      if (si === f.carrier) {
        const slot = fl.carriers.findIndex((C) => C.w < 0);
        if (slot >= 0) fl.carriers[slot] = { w, round: -1 };
        else fl.carriers.push({ w, round: -1 });
      }
    }
    if (si === f.carrier) {
      for (let c = fl.carriers.length - 1; c >= 0 && st.workers.length > n; c--) {
        const C = fl.carriers[c];
        if (C.w < 0 || C.round >= 0) continue;
        this.dropMan(si, C.w);
        C.w = -1;
      }
      this.recount(si);
      for (const w of joined) this.emitWorker(w, d.id);
      this.serveTrucks();
      return;
    }
    if (!fl.reform.includes(si)) fl.reform.push(si);
    this.recount(si);
    for (const w of joined) this.emitWorker(w, d.id);
    this.reformGangs(si);
  }

  /** Takes man w off station si (to the reserve pool). */
  private dropMan(si: number, w: number): void {
    const st = this.s.st[si];
    this.acct(si);
    st.workers.splice(st.workers.indexOf(w), 1);
    this.release(w);
  }

  /** Re-forms the free gangs of step si with the spare men; men above the station's target leave first. */
  private reformGangs(si: number): void {
    const s = this.s, st = s.st[si], { fl } = this.floorDef();
    const inGang: number[] = [];
    const free: number[] = [];
    fl.gangs.forEach((G, g) => {
      if (G.st !== si || G.men.length === 0) return;
      if (G.phase === "idle" && G.loc < 0) free.push(g);
      else inGang.push(...G.men);
    });
    for (const g of free) {
      fl.gangs[g].men = [];
      fl.gangs[g].token++;
    }
    const pool = st.workers.filter((w) => !inGang.includes(w));
    while (st.workers.length > st.target && pool.length > 0) this.dropMan(si, pool.pop() as number);
    this.formGangs(si, pool);
    if (st.workers.length <= st.target) fl.reform.splice(fl.reform.indexOf(si), 1);
    this.recount(si);
    for (const w of pool) this.emitWorker(w, this.m.stations[si].id);
    this.floorMatch(this.stepOf(si));
  }

  /** t = 0: every location calls the components of the first step; gangs go to work. */
  private startFloor(): void {
    const { fl, t } = this.floorDef();
    for (let i = 0; i < fl.locs.length; i++) this.requestKit(i, 0);
    for (let k = 0; k < t.stations.length; k++) this.floorMatch(k);
  }

  /** Workers per phase of a floor station (the station log): walking counts as work, and is logged apart. */
  private floorCounts(si: number, c: number[]): void {
    const s = this.s, d = this.m.stations[si], fl = s.floor;
    if (!fl) {
      c[PH_INDEX.idle] += s.st[si].workers.length;
      return;
    }
    if (d.role === "carrier") {
      for (const C of fl.carriers) if (C.w >= 0) c[C.round >= 0 ? PH_INDEX.work : PH_INDEX.idle]++;
      return;
    }
    let inGangs = 0;
    for (const G of fl.gangs) {
      if (G.st !== si || G.men.length === 0) continue;
      const n = G.men.length;
      inGangs += n;
      if (G.phase === "work") {
        const eff = Math.min(n, d.maxMen);
        c[PH_INDEX.work] += eff;
        c[PH_INDEX.idle] += n - eff;
      } else if (G.phase === "walk") c[PH_INDEX.work] += n;
      else c[PH_INDEX[G.phase]] += n;
    }
    c[PH_INDEX.idle] += s.st[si].workers.length - inGangs; // spare men waiting to be formed into a gang
  }

  private walkLog(k: number, delta: number): void {
    const L = (this.s.floor as FloorRt).walk[k], n = L.length, now = this.s.now;
    const cum = L[n - 2] + L[n - 1] * (now - L[n - 3]);
    const men = L[n - 1] + delta;
    if (L[n - 3] === now) L.length = n - 3;
    L.push(now, cum, men);
    this.trimLog(L, 3);
  }

  private setGang(g: number, ph: GangPhase): void {
    const s = this.s, G = (s.floor as FloorRt).gangs[g];
    if (G.phase === ph) return;
    const waiting = (p: GangPhase) => p === "idle" || p === "wait_part";
    if (waiting(G.phase) && !waiting(ph)) G.restOwed = Math.max(0, G.restOwed - (s.now - G.waitSince));
    if (!waiting(G.phase) && waiting(ph)) G.waitSince = s.now;
    const k = this.stepOf(G.st);
    if (G.phase === "walk") this.walkLog(k, -G.men.length);
    if (ph === "walk") this.walkLog(k, G.men.length);
    G.phase = ph;
    this.recount(G.st);
    const station = this.m.stations[G.st].id;
    for (const w of G.men) this.emitWorker(w, station);
  }

  /** Idle gangs of step k go to the nearest location where step k is due (those with their components first). */
  private floorMatch(k: number): void {
    const { fl, t, f } = this.floorDef();
    const si = t.stations[k], need = this.needOf(k);
    for (let g = 0; g < fl.gangs.length; g++) {
      const G = fl.gangs[g];
      if (G.st !== si || G.men.length === 0 || G.phase !== "idle" || G.loc >= 0) continue;
      let best = -1, bestReady = false, bestD = Infinity;
      for (let i = 0; i < fl.locs.length; i++) {
        const L = fl.locs[i];
        if (L.stage !== k || L.gang >= 0 || (k === 0) !== (L.u < 0)) continue;
        const row = Math.floor(i / f.perRow);
        if (G.home >= 0 && row !== G.home) continue;
        const ready = L.kits[k] >= need;
        const dd = this.floorDist(G.row, G.x, row, this.locX(i));
        if (best < 0 || (ready && !bestReady) || (ready === bestReady && dd < bestD - 1e-9)) {
          best = i;
          bestReady = ready;
          bestD = dd;
        }
      }
      if (best >= 0) this.gangGo(g, best);
    }
  }

  private gangGo(g: number, i: number): void {
    const s = this.s, { fl, f } = this.floorDef(), G = fl.gangs[g];
    fl.locs[i].gang = g;
    G.loc = i;
    const row = this.locRow(i), x = this.locX(i);
    const dist = this.floorDist(G.row, G.x, row, x);
    G.fromRow = G.row;
    G.fromX = G.x;
    G.row = row;
    G.x = x;
    const ms = Math.round((dist / f.walkMps) * this.m.perf.pace * 1000);
    if (ms <= 0) return this.gangTry(g);
    G.t0 = s.now;
    G.t1 = s.now + ms;
    G.token++;
    this.setGang(g, "walk");
    qPush(s.q, { t: G.t1, p: P_OP, type: "gang", g, token: G.token });
    this.emit("gang.move", { gang: this.gangId(g), station: this.m.stations[G.st].id, location: i, fromRow: G.fromRow, fromAtM: G.fromX, row, atM: x, startAt: s.now, arriveAt: G.t1 });
  }

  private onGang(g: number, token: number): void {
    const G = (this.s.floor as FloorRt).gangs[g];
    if (token !== G.token) return;
    if (G.phase === "work") return this.gangDone(g);
    if (G.phase === "walk") this.emit("gang.arrive", { gang: this.gangId(g), station: this.m.stations[G.st].id, location: G.loc });
    this.gangTry(g); // arrived, or the allowance is over
  }

  /** The gang is at its location: wait for the components, take allowance owed, then work. */
  private gangTry(g: number): void {
    const s = this.s, { fl } = this.floorDef(), G = fl.gangs[g];
    const L = fl.locs[G.loc], k = this.stepOf(G.st), d = this.m.stations[G.st];
    if (L.kits[k] < this.needOf(k)) return this.setGang(g, "wait_part");
    const waiting = G.phase === "idle" || G.phase === "wait_part";
    const owedMs = Math.round(waiting ? Math.max(0, G.restOwed - (s.now - G.waitSince)) : G.restOwed);
    if (owedMs > 0) {
      G.t0 = s.now;
      G.t1 = s.now + owedMs;
      G.token++;
      this.setGang(g, "rest");
      G.restOwed = 0;
      qPush(s.q, { t: G.t1, p: P_REST, type: "gang", g, token: G.token });
      return;
    }
    if (k === 0) {
      const u = this.createUnit(fl.tr);
      L.u = u;
      s.units[u].loc = G.loc;
      this.emit("unit.place", { unit: u, transport: this.m.transports[fl.tr].id, location: G.loc, row: this.locRow(G.loc), atM: this.locX(G.loc) });
    }
    if (k + 1 < L.kits.length) this.requestKit(G.loc, k + 1);
    const op = d.ops[0];
    const sp = this.m.perf.spread;
    const r = triangularInv(1 - sp, 1, 1 + sp, nextUnit(this.rng(`op:${this.gangId(g)}`)));
    const durMs = Math.round((this.nominalMs(op) * r) / Math.min(G.men.length, d.maxMen));
    G.jobStart = s.now;
    G.t0 = s.now;
    G.t1 = s.now + durMs;
    G.token++;
    this.setGang(g, "work");
    qPush(s.q, { t: G.t1, p: P_OP, type: "gang", g, token: G.token });
    this.emit("op.start", { op, station: d.id, unit: L.u, workers: G.men.map((w) => s.wk[w].id), endsAt: G.t1, gang: this.gangId(g), location: G.loc });
  }

  private gangDone(g: number): void {
    const s = this.s, { fl } = this.floorDef(), G = fl.gangs[g];
    const i = G.loc, L = fl.locs[i], k = this.stepOf(G.st), d = this.m.stations[G.st];
    const u = L.u, op = d.ops[0];
    this.logDone(G.st, s.now - G.jobStart);
    const a = this.m.perf.allowance;
    G.restOwed += ((s.now - G.jobStart) * a) / (1 - a);
    this.emit("op.end", { op, station: d.id, unit: u, gang: this.gangId(g), location: i });
    this.milestone(u, op);
    L.gang = -1;
    L.stage = k + 1;
    G.loc = -1;
    this.setGang(g, "idle");
    if (fl.reform.includes(G.st)) this.reformGangs(G.st);
    if (L.stage >= L.kits.length) {
      this.complete(u, fl.tr);
      L.u = -1;
      L.stage = 0;
      for (let j = 0; j < L.kits.length; j++) L.kits[j] = 0;
      this.requestKit(i, 0);
      this.floorMatch(0);
    } else this.floorMatch(k + 1);
    this.floorMatch(k);
  }

  /** Location i calls the components of step k: one call per component, queued per component and row. */
  private requestKit(i: number, k: number): void {
    const { fl, t, f } = this.floorDef();
    const row = this.locRow(i);
    let n = 0;
    f.comps.forEach((c, ci) => {
      if (c.step !== k) return;
      fl.dem[ci * f.rows + row].push(i, this.s.now);
      n++;
    });
    if (n === 0) return;
    this.emit("kit.call", { transport: t.id, location: i, station: this.m.stations[t.stations[k]].id, components: n });
    this.serveTrucks();
  }

  /**
   * Starts truck rounds while free carriers allow: the queue whose oldest call is oldest goes first
   * (ties: lower component, then lower row); a round takes up to a truck load of that queue's
   * oldest calls. If that queue's truck gang cannot be manned, nothing overtakes it.
   */
  private serveTrucks(): void {
    const { fl, f } = this.floorDef();
    if (f.carrier < 0) return;
    const started: number[] = [];
    for (;;) {
      let q = -1;
      for (let j = 0; j < fl.dem.length; j++) if (fl.dem[j].length > 0 && (q < 0 || fl.dem[j][1] < fl.dem[q][1])) q = j;
      if (q < 0) break;
      const ci = Math.floor(q / f.rows), row = q % f.rows, c = f.comps[ci];
      const free: number[] = [];
      for (let k = 0; k < fl.carriers.length && free.length < c.men; k++) if (fl.carriers[k].w >= 0 && fl.carriers[k].round < 0) free.push(k);
      if (free.length < c.men) break;
      const D = fl.dem[q], n = Math.min(c.load, D.length / 2);
      const locs: number[] = [];
      for (let k = 0; k < n; k++) locs.push(D[2 * k]);
      D.splice(0, 2 * n);
      this.startRound(ci, row, locs, free);
      for (const k of free) started.push(fl.carriers[k].w);
    }
    if (started.length === 0) return;
    this.recount(f.carrier);
    for (const w of started) this.emitWorker(w, this.m.stations[f.carrier].id);
  }

  private startRound(ci: number, row: number, called: number[], men: number[]): void {
    const s = this.s, { fl, f, t } = this.floorDef(), c = f.comps[ci], cs = this.m.stations[f.carrier];
    const src = f.sourceAtM;
    // one sweep down the aisle: the stands at or beyond the source going away from it, then (source
    // inside the row) back past it to those on the other side, farthest last
    const fwd = called.filter((i) => this.locX(i) >= src).sort((a, b) => a - b);
    const back = called.filter((i) => this.locX(i) < src).sort((a, b) => b - a);
    const locs = fwd.concat(back);
    const sp = this.m.perf.spread, pace = this.m.perf.pace;
    const r = triangularInv(1 - sp, 1, 1 + sp, nextUnit(this.rng(`truck:${c.id}`)));
    const k = pace * r;
    let tt = s.now + c.loadMs * locs.length * k;
    let pos = src;
    const dropT: number[] = [];
    locs.forEach((i, j) => {
      const dist = Math.abs(this.locX(i) - pos) + (j === 0 ? f.sourceOffsetM : 0);
      tt += (dist / (cs.loadedMps as number)) * 1000 * k + c.dropMs * k;
      dropT.push(Math.round(tt));
      pos = this.locX(i);
    });
    const t1 = Math.round(tt + ((Math.abs(pos - src) + f.sourceOffsetM) / f.walkMps) * 1000 * k);
    let slot = fl.rounds.indexOf(null);
    const R = { c: ci, row, men, locs, dropT, t0: s.now, t1 };
    if (slot >= 0) fl.rounds[slot] = R;
    else slot = fl.rounds.push(R) - 1;
    for (const m of men) fl.carriers[m].round = slot;
    qPush(s.q, { t: dropT[0], p: P_OP, type: "truck", r: slot, j: 0 });
    this.emit("truck.round", {
      round: slot, transport: t.id, component: c.id, station: this.m.stations[t.stations[c.step]].id, row, workers: men.map((m) => s.wk[fl.carriers[m].w].id),
      locations: locs, dropAt: dropT, sourceAtM: src, startAt: s.now, backAt: t1,
    });
  }

  private onTruck(r: number, j: number): void {
    const s = this.s, { fl, t, f } = this.floorDef(), R = fl.rounds[r] as NonNullable<FloorRt["rounds"][number]>;
    if (j < R.locs.length) {
      const i = R.locs[j], c = f.comps[R.c], k = c.step, L = fl.locs[i];
      L.kits[k]++;
      const need = this.needOf(k);
      this.emit("kit.delivered", { transport: t.id, location: i, station: this.m.stations[t.stations[k]].id, component: c.id, delivered: L.kits[k], needed: need, round: r });
      qPush(s.q, j + 1 < R.locs.length ? { t: R.dropT[j + 1], p: P_OP, type: "truck", r, j: j + 1 } : { t: R.t1, p: P_OP, type: "truck", r, j: j + 1 });
      if (L.kits[k] === need) {
        if (L.gang >= 0 && L.stage === k && fl.gangs[L.gang].phase === "wait_part") this.gangTry(L.gang);
        else this.floorMatch(k);
      }
      return;
    }
    // back at the source: the truck gang is free (men above the station's target leave now)
    const st = s.st[f.carrier], station = this.m.stations[f.carrier].id;
    fl.rounds[r] = null;
    for (const m of R.men) fl.carriers[m].round = -1;
    this.recount(f.carrier);
    for (const m of R.men) this.emitWorker(fl.carriers[m].w, station);
    for (const m of R.men) {
      const C = fl.carriers[m];
      if (st.workers.length <= st.target) break;
      this.dropMan(f.carrier, C.w);
      C.w = -1;
    }
    this.recount(f.carrier);
    this.serveTrucks();
  }

  // ------------------------------------------------------------------ workers
  /** "worker.state" with the state view() reports for w now (one vocabulary, sim_api.md section 4). */
  private emitWorker(w: number, station: string | null): void {
    this.emit("worker.state", { worker: this.s.wk[w].id, state: workerState(this.m, this.s, w), station });
  }

  /** Takes a man from the reserve (or creates one); the caller adds him to the station, then emits. */
  private takeWorker(si: number): number {
    const s = this.s;
    const w = s.reserve.length > 0 ? (s.reserve.shift() as number) : this.newWorker(si);
    s.wk[w].st = si;
    s.wk[w].job = newJob();
    s.wk[w].leaving = false;
    return w;
  }

  private release(w: number): void {
    const s = this.s;
    s.wk[w].st = -1;
    s.wk[w].leaving = false;
    s.reserve.push(w);
    this.emitWorker(w, null);
  }

  private leave(w: number): void {
    const s = this.s;
    const si = s.wk[w].st;
    const st = s.st[si];
    this.acct(si);
    st.workers.splice(st.workers.indexOf(w), 1);
    this.release(w);
    this.recount(si);
  }

  private setWorkers(si: number, n: number): void {
    const s = this.s, d = this.m.stations[si], st = s.st[si];
    if (this.m.transports[d.line].kind === "stationary_gang") return this.floorSetWorkers(si, n);
    st.target = n;
    this.acct(si);
    if (d.mode === "team") {
      const joined: number[] = [];
      while (st.workers.length < n) {
        const w = this.takeWorker(si);
        st.workers.push(w);
        joined.push(w);
      }
      while (st.workers.length > n) this.release(st.workers.pop() as number);
      this.recount(si);
      // A man joining a working crew within maxEffectiveMen is "working" at once (as the accounting counts him).
      for (const w of joined) this.emitWorker(w, d.id);
      if (n > 0) this.wake(`s${si}`);
      return;
    }
    let active = st.workers.filter((w) => !s.wk[w].leaving).length;
    while (active < n) {
      const back = st.workers.find((w) => s.wk[w].leaving);
      if (back !== undefined) s.wk[back].leaving = false;
      else {
        const w = this.takeWorker(si);
        st.workers.push(w);
        this.recount(si);
        this.emitWorker(w, d.id);
        this.wake(`w${w}`);
      }
      active++;
    }
    for (let k = st.workers.length - 1; k >= 0 && active > n; k--) {
      const w = st.workers[k];
      if (s.wk[w].leaving) continue;
      const ph = s.wk[w].job.phase;
      if (ph === "idle" || ph === "wait_part") this.leave(w);
      else s.wk[w].leaving = true;
      active--;
    }
    this.recount(si);
  }

  private stationIndex(id: string): number {
    const i = this.m.stations.findIndex((d) => d.id === id);
    if (i < 0) throw new Error(`unknown station "${id}"`);
    if (this.m.stations[i].removed) throw new Error(`station "${id}" was removed with its segment`);
    return i;
  }

  private rng(name: string): RngState {
    const s = this.s;
    if (!Object.prototype.hasOwnProperty.call(s.rng, name)) s.rng[name] = streamState(s.seed, name);
    return s.rng[name];
  }
}

function zeros(): number[] {
  return new Array<number>(NPH).fill(0);
}

function newBufferRt(cap: number): BufferRt {
  return { level: 0, items: [], cap, waiters: [], arrived: 0, consumed: 0, returned: 0, log: [] };
}
