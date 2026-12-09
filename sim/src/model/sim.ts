// The discrete-event simulation runtime. Generic and data-driven: nothing here knows about
// magnetos or chassis. Line behaviour comes from the transport kind of each line:
//   bench       one man builds a whole unit; workers work in parallel
//   hand_slide  serial stations; a unit moves on when its work is done and the next place is
//               free, so blocking and starving arise by themselves
//   paced_chain units move at line speed with a pitch; each station has a work zone; work not
//               finished when the unit leaves the zone triggers the line's stated policy
// Time axis = working time. Shifts follow each other without a gap (overnight and breaks
// are not simulated; WIP carries over), which is what a warm-up shift relies on.

import { qPop, qPush, newQueue, qPeek } from "../engine/queue";
import { streamState, type RngState } from "../engine/prng";
import { triangularInv } from "../engine/dist";
import { nextUnit } from "../engine/prng";
import { cloneJson, hashValue } from "../engine/hash";
import { toSI } from "../load/units";
import type { Model } from "./types";
import type { Command, KpiReport, Layout, Sim, SimEvent, Snapshot, ViewState } from "../types";
import { buildLayout, buildView, workerState } from "./view";
import {
  CHAIN_LOG_STRIDE, LOG_STRIDE, NPH, PH_INDEX, isWaiting, newJob,
  type ChainRt, type Job, type Phase, type SimState, type Trig,
} from "./state";
import { computeKpis } from "../kpi/kpi";

// Priorities at equal time: shift, supply, chain movement, operation end, rest end.
const P_INIT = 0, P_SHIFT = 1, P_SUPPLY = 2, P_CHAIN = 3, P_OP = 4, P_REST = 5;


export interface SimOptions {
  seed: number;
  /**
   * Log retention (ring-buffer option for long live runs): the change logs behind kpis() keep
   * at least this many ms of history; older entries are dropped in amortised batches, and
   * kpis() refuses a window that starts before the retained history. Omitted = keep all
   * (the scorer's setting). Unit records and the command list are not trimmed.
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
  private listeners: ((e: SimEvent) => void)[] = [];

  constructor(private readonly m: Model, seed: number, private readonly retainMs: number) {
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
    }
    s.now = untilMs;
  }

  apply(cmd: Command): void {
    const s = this.s, m = this.m;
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
        if (!Number.isInteger(cmd.n) || cmd.n < 0) throw new Error(`setBufferCapacity: n must be a non-negative integer`);
        s.buf[bi].cap = cmd.n;
        const between = m.buffers[bi].between;
        if (between) this.tryPush(between[0]);
        break;
      }
      case "setSupply": {
        const i = m.supplies.findIndex((x) => x.id === cmd.supplyId);
        if (i < 0) throw new Error(`setSupply: unknown supply "${cmd.supplyId}"`);
        const sp = s.sup[i];
        if (cmd.intervalS !== undefined) {
          if (!(cmd.intervalS > 0)) throw new Error(`setSupply: intervalS must be > 0`);
          sp.intervalMs = Math.round(cmd.intervalS * 1000);
        }
        if (cmd.batch !== undefined) {
          if (!Number.isInteger(cmd.batch) || cmd.batch < 0) throw new Error(`setSupply: batch must be a non-negative integer`);
          sp.batch = cmd.batch;
        }
        sp.gen++;
        this.scheduleSupply(i);
        break;
      }
      case "addSegment":
      case "removeSegment":
        throw new Error(`${cmd.type}: not implemented (design and open decisions: docs/interfaces/notes_segments.md)`);
      default:
        throw new Error(`unknown command ${JSON.stringify(cmd)}`);
    }
    s.cmds.push({ ...cmd, t: s.now });
    const { type, ...args } = cmd;
    this.emit("command.applied", { command: type, args });
  }

  snapshot(): Snapshot {
    return { schema: "snapshot/0.1", scenario: this.m.id, state: cloneJson(this.s) };
  }

  restore(snap: Snapshot): void {
    if (snap.schema !== "snapshot/0.1" || snap.scenario !== this.m.id) throw new Error(`restore(): snapshot is for "${snap.scenario}", not "${this.m.id}"`);
    this.s = cloneJson(snap.state) as SimState;
  }

  /** Read-only: integrals come from the change logs, so calling kpis() never alters the state hash. */
  kpis(win?: { fromMs: number; toMs: number }): KpiReport {
    const from = win ? win.fromMs : 0;
    const to = win ? win.toMs : this.s.now;
    if (!(from >= 0 && to > from && to <= this.s.now)) throw new Error(`kpis(): measuring span [${from}, ${to}] must lie within [0, now=${this.s.now}] and be non-empty`);
    if (from < this.s.logFloor) throw new Error(`kpis(): measuring span starts at ${from} ms, before the retained log history (${this.s.logFloor} ms; logRetainMs option)`);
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
    return buildLayout(this.m);
  }

  view(): ViewState {
    return buildView(this.m, this.s);
  }

  // ------------------------------------------------------------------ set-up
  private initialState(seed: number): SimState {
    const m = this.m;
    const s: SimState = {
      schema: "simstate/0.1", now: 0, seed, q: newQueue(), rng: {}, evSeq: 0, units: [], st: [], wk: [], reserve: [],
      workersCreated: 0, ch: [], buf: [], sup: [], opFactor: {}, wip: { n: 0, cum: 0, lastT: 0, log: [0, 0, 0] },
      slotsEmpty: 0, incEvents: 0, unitsRepaired: 0, cmds: [], logFloor: 0,
    };
    this.s = s;
    for (const b of m.buffers) s.buf.push({ level: 0, items: [], cap: b.capacity, waiters: [], arrived: 0, consumed: 0 });
    for (const d of m.stations) {
      s.st.push({ workers: [], target: d.workers, job: newJob(), queue: [], stopFor: [], lastT: 0, counts: zeros(), cum: zeros(), log: [] });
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
    for (const t of m.transports) {
      s.ch.push(t.kind === "paced_chain"
        ? { speed: t.speedMps, running: true, reasons: [], odo0: 0, t0: 0, gen: 0, trig: [], trigSeq: 0, units: [], stoppedMs: 0, stops: 0, follows: 0, incompletes: 0, log: [0, 0, 0, 0, 0, 0] }
        : null);
    }
    for (const sp of m.supplies) s.sup.push({ intervalMs: sp.intervalMs, batch: sp.batch, gen: 0, refused: 0 });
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
      case "chain": return this.onChain(ev.tr as number, ev.gen as number);
      case "op": return this.onOp(ev.h as string, ev.token as number);
      case "rest": return this.onRest(ev.h as string, ev.token as number);
      default: throw new Error(`unknown internal event ${ev.type}`);
    }
  }

  private onInit(): void {
    const s = this.s, m = this.m;
    this.emit("shift.start", { shift: 0 });
    qPush(s.q, { t: m.shiftMs, p: P_SHIFT, type: "shift", n: 1 });
    m.buffers.forEach((b, i) => {
      if (b.kind !== "parts" || b.initial === 0) return;
      const add = Math.min(b.initial, s.buf[i].cap);
      s.buf[i].level += add;
      s.buf[i].arrived += add;
      this.emit("part.arrive", { part: b.part, qty: add, at: b.id });
      this.emit("buffer.level", { buffer: b.id, level: s.buf[i].level });
    });
    m.supplies.forEach((_, i) => this.scheduleSupply(i));
    m.transports.forEach((t, ti) => {
      if (t.kind !== "paced_chain") return;
      this.insertTrig(ti, { o: 0, k: "slot", u: -1, s: -1 });
      this.emit("transport.state", { transport: t.id, state: "running", speed: t.speedMps });
      this.chainSchedule(ti);
    });
    for (const d of m.stations) {
      if (d.mode === "parallel") for (const w of s.st[d.idx].workers) this.wake(`w${w}`);
      else this.wake(`s${d.idx}`);
    }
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
    if (d.mode === "team") {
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
    const b = this.m.transports[ti].entryBuf;
    return b < 0 || this.s.buf[b].level >= 1;
  }

  private createUnit(ti: number): number {
    const s = this.s, t = this.m.transports[ti];
    if (t.entryBuf >= 0) this.consume(t.entryBuf, 1);
    const u = s.units.length;
    s.units.push({ id: u, ln: ti, cr: s.now, st: s.now, en: -1, co: -1, rep: 0, inc: 0 });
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
  }

  private waitFor(bi: number, h: string): void {
    const ws = this.s.buf[bi].waiters;
    if (!ws.includes(h)) ws.push(h);
  }

  private wakeWaiters(bi: number): void {
    const b = this.s.buf[bi];
    const ws = b.waiters;
    b.waiters = [];
    for (const h of ws) this.wake(h);
  }

  private scheduleSupply(i: number): void {
    const sp = this.s.sup[i];
    if (sp.batch > 0 && sp.intervalMs > 0) qPush(this.s.q, { t: this.s.now + sp.intervalMs, p: P_SUPPLY, type: "supply", i, gen: sp.gen });
  }

  private onSupply(i: number, gen: number): void {
    const s = this.s, sp = s.sup[i];
    if (gen !== sp.gen) return;
    const def = this.m.supplies[i];
    const b = s.buf[def.buf];
    const add = Math.min(sp.batch, Math.max(0, b.cap - b.level));
    b.level += add;
    b.arrived += add;
    sp.refused += sp.batch - add;
    this.emit("part.arrive", { part: this.m.buffers[def.buf].part, qty: add, at: this.m.buffers[def.buf].id, refused: sp.batch - add });
    this.emit("buffer.level", { buffer: this.m.buffers[def.buf].id, level: b.level });
    this.scheduleSupply(i);
    if (add > 0) this.wakeWaiters(def.buf);
  }

  // ------------------------------------------------------------------ generic job cycle
  private wake(h: string): void {
    const si = this.stationOfHolder(h);
    if (si < 0) return; // worker went back to the pool
    if (h[0] === "w" && !this.s.st[si].workers.includes(Number(h.slice(1)))) return;
    const d = this.m.stations[si];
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
    for (const c of d.consumes) {
      if (s.buf[c.buf].level < c.qty) {
        missing = true;
        this.waitFor(c.buf, h);
      }
    }
    if (missing) return this.setPhase(h, "wait_part");
    for (const c of d.consumes) this.consume(c.buf, c.qty);
    if (d.role === "repair" || tr.kind === "paced_chain") job.unit = st.queue.shift() as number;
    else if (bench) job.unit = this.createUnit(d.line);
    job.opIdx = 0;
    job.jobStart = s.now;
    this.startOp(h);
  }

  private nominalMs(op: string): number {
    return this.m.ops[op].baseS * (this.s.opFactor[op] ?? 1) * this.m.perf.pace * 1000;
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
      op = d.ops[job.opIdx];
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
    this.emit("op.end", { op: d.role === "repair" ? "repair" : d.ops[job.opIdx], station: d.id, unit: job.unit });
    job.opIdx++;
    if (d.role !== "repair" && job.opIdx < d.ops.length) return this.startOp(h);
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

  private jobDone(h: string, si: number): void {
    const s = this.s, d = this.m.stations[si], tr = this.m.transports[d.line];
    const job = this.job(h);
    const u = job.unit;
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

  /** Station si is done: move its unit on if the next place is free. */
  private tryPush(si: number): void {
    const s = this.s, m = this.m;
    const st = s.st[si];
    if (st.job.phase !== "done") return;
    const d = m.stations[si], tr = m.transports[d.line];
    const pos = tr.stations.indexOf(si);
    const u = st.job.unit;
    const h = `s${si}`;
    if (pos === tr.stations.length - 1) {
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
      if (b.items.length >= b.cap) return;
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
    if (nst.job.unit >= 0) return;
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
    if (pos === 0) {
      if (!this.entryAvailable(d.line)) {
        if (st.job.phase !== "rest") this.setPhase(h, "wait_part");
        this.waitFor(tr.entryBuf, h);
        return;
      }
      if (st.workers.length === 0) return this.setPhase(h, "idle");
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
      if (b.items.length === 0) {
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

  private handleTrig(ti: number, t: Trig): void {
    const s = this.s, m = this.m, tr = m.transports[ti];
    const c = s.ch[ti] as ChainRt;
    switch (t.k) {
      case "slot": {
        this.insertTrig(ti, { o: t.o + tr.pitchM, k: "slot", u: -1, s: -1 });
        if (!this.entryAvailable(ti)) {
          s.slotsEmpty++;
          this.emit("line.slot_empty", { transport: tr.id });
          return;
        }
        const u = this.createUnit(ti);
        c.units.push(u);
        const exitAt = this.trigTime(c, t.o + tr.lengthM);
        this.emit("unit.move", { unit: u, from: "entry", to: tr.id, arriveAt: exitAt === Infinity ? null : exitAt, odometer: t.o });
        for (const si of tr.stations) {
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
    let rem = 0;
    let op: string;
    if (st.job.unit === u) {
      const job = st.job;
      op = d.ops[job.opIdx];
      rem = (job.opEnd - s.now) * this.divisor(`s${si}`);
      for (let k = job.opIdx + 1; k < d.ops.length; k++) rem += this.nominalMs(d.ops[k]);
      job.token++;
      this.addAllowance(job);
      job.unit = -1;
      this.setPhase(`s${si}`, "idle");
    } else {
      st.queue.splice(st.queue.indexOf(u), 1);
      op = d.ops[0];
      for (const o of d.ops) rem += this.nominalMs(o);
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

  private chainStop(ti: number): void {
    const c = this.s.ch[ti] as ChainRt;
    c.odo0 = this.odometer(c);
    c.t0 = this.s.now;
    c.running = false;
    c.stops++;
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
    if (c.reasons.length === 0 && !c.running) {
      c.stoppedMs += this.s.now - c.t0;
      c.t0 = this.s.now;
      c.running = true;
      this.chainLog(ti);
      this.emit("transport.state", { transport: this.m.transports[ti].id, state: "running", speed: c.speed });
      this.chainSchedule(ti);
    }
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
