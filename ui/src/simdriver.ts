// Drives the simulation worker for the store: time advance, what-if command log with
// deterministic replay, rolling snapshots for scrubbing, KPI polling and the event counters
// the inspector shows. Every request to the worker goes through one serial queue, so the
// order of steps, commands, snapshots and restores is exactly the order of user actions.
//
// Determinism contract (ui_state.md §4): a command is recorded with the simulated time it was
// applied at; the snapshot taken at a 5-minute boundary is always taken BEFORE any command at
// that same time. Restoring a snapshot at t and re-applying the recorded commands with
// atMs >= t at their times reproduces the first pass exactly (tested by check:ui through
// __hp.stateHash()).

import type { Command, KpiReport, Layout, SimEvent, Snapshot, ViewState } from "../../sim/src/index";
import type { SimClient } from "../../sim/worker/client";
import type { TimedCommand } from "./store";
import { scenarioInputs } from "./data/scenarios";

export const SNAPSHOT_EVERY_MS = 5 * 60 * 1000;
export const SNAPSHOT_RANGE_MS = 2 * 60 * 60 * 1000;
/** Snapshots older than this (behind the furthest time) are thinned to one per SNAPSHOT_SPARSE_MS. */
export const SNAPSHOT_DENSE_MS = 60 * 60 * 1000;
export const SNAPSHOT_SPARSE_MS = 15 * 60 * 1000;
/**
 * KPI change-log retention passed to the sim (sim_api §3 logRetainMs). Without it every
 * snapshot carries the logs since t = 0 and the snapshot ring grows linearly with simulated
 * time (measured: 10 MB of JSON per magneto_A snapshot at 25 h). With it, a KPI window may
 * start at most this far back, so "since start" becomes "last 3 h" on long runs.
 */
export const LOG_RETAIN_MS = 3 * 60 * 60 * 1000;

interface Stats {
  /** Completed operation ids per unit in process, in order (drives the unit's visual stage). */
  unitOps: Record<number, string[]>;
}

/** A segment.state event (sim_api v0.4 §4) as the driver forwards it. */
export interface SegmentNotice {
  t: number;
  segment: string;
  transport: string;
  status: "open" | "closing" | "removed";
  geometryVersion: number;
  /** True when the event happened in simulated time not seen before (not a replay after a scrub). */
  fresh: boolean;
}

interface Snap {
  t: number;
  snap: Snapshot;
  stats: Stats;
}

export interface DriverListener {
  onLoaded(layout: Layout, scenarioId: string): void;
  onView(view: ViewState, now: number): void;
  onTime(now: number, furthest: number, minMs: number): void;
  onKpis(report: KpiReport | null, window: KpiReport | null): void;
  /** The live geometry changed (sim_api v0.4: layout() re-read because view().geometryVersion differs). */
  onGeometry?(layout: Layout): void;
  onSegment?(e: SegmentNotice): void;
  onCommands(commands: TimedCommand[]): void;
  onError(where: string, message: string): void;
}

const cloneStats = (s: Stats): Stats => JSON.parse(JSON.stringify(s)) as Stats;
const emptyStats = (): Stats => ({ unitOps: {} });

export class SimDriver {
  layout: Layout | null = null;
  scenarioId = "";
  seed = 1;
  now = 0;
  target = 0;
  furthest = 0;
  running = false;
  speed = 1;
  windowMin = 10;
  commands: TimedCommand[] = [];
  private nextCmd = 0;
  private initial: Snap | null = null;
  private snaps: Snap[] = [];
  private stats: Stats = emptyStats();
  private q: Promise<unknown> = Promise.resolve();
  private pending = 0;
  private kpiQueued = false;
  private lastKpiWall = 0;
  private kpiDirty = true;
  private viewT = -1;
  /** The last command.applied event (sim_api v0.3: {command, args} as applied by the sim). */
  private applied: { command: string; args: Record<string, unknown> } | null = null;
  /** Arguments of every command.applied event seen for a what-if request (display only). */
  readonly appliedArgs: Record<string, unknown>[] = [];

  constructor(private readonly client: SimClient, private readonly L: DriverListener) {
    client.onEvents((evs) => this.countEvents(evs));
  }

  /** True when no request is queued or in flight and simulated time has caught up. */
  get idle(): boolean {
    return this.pending === 0 && this.now >= this.target && !this.kpiDirty;
  }
  get queueLength(): number {
    return this.pending;
  }
  get scrubMin(): number {
    return this.snaps.length ? this.snaps[0].t : 0;
  }

  private enqueue<T>(fn: () => Promise<T>): Promise<T> {
    this.pending++;
    const p = this.q.then(fn).finally(() => {
      this.pending--;
    });
    this.q = p.catch(() => undefined);
    return p;
  }

  // ------------------------------------------------------------------ loading

  load(scenarioId: string, seed: number): Promise<void> {
    return this.enqueue(async () => {
      const { scenario, params } = scenarioInputs(scenarioId);
      const r = await this.client.load(scenario, params, seed, { logRetainMs: LOG_RETAIN_MS, events: { enabled: true, types: ["op.end", "unit.completed", "command.applied", "segment.state"] } });
      this.layout = r.layout;
      this.scenarioId = scenarioId;
      this.seed = seed;
      this.now = r.now;
      this.target = r.now;
      this.furthest = r.now;
      this.commands = [];
      this.nextCmd = 0;
      this.stats = emptyStats();
      const snap = await this.client.snapshot();
      this.initial = { t: r.now, snap, stats: emptyStats() };
      this.snaps = [this.initial];
      this.L.onLoaded(r.layout, scenarioId);
      this.L.onCommands(this.commands);
      await this.refreshView();
      this.kpiDirty = true;
      this.publishTime();
    });
  }

  // ------------------------------------------------------------------ time

  /** Called once per animation frame with the wall-clock delta in seconds. */
  tick(dtWall: number): void {
    if (!this.layout) return;
    if (this.running) {
      const dt = Math.min(Math.max(dtWall, 0), 0.25);
      this.target = Math.round(this.target + dt * this.speed * 1000);
    }
    if (this.pending === 0 && this.now < this.target) void this.enqueue(() => this.advance(6)).catch((e) => this.L.onError("step", String(e)));
    const wall = performance.now();
    if (this.kpiDirty && !this.kpiQueued && wall - this.lastKpiWall > 150) {
      this.kpiQueued = true;
      this.lastKpiWall = wall;
      void this.enqueue(() => this.refreshKpis()).catch((e) => this.L.onError("kpis", String(e))).finally(() => (this.kpiQueued = false));
    }
  }

  setRunning(r: boolean): void {
    this.running = r;
    if (!r) this.target = this.now;
  }

  /** Steps towards target, stopping at snapshot boundaries and recorded command times. */
  private async advance(maxSteps = Infinity): Promise<void> {
    let steps = 0;
    while (this.now < this.target && steps < maxSteps) {
      const boundary = (Math.floor(this.now / SNAPSHOT_EVERY_MS) + 1) * SNAPSHOT_EVERY_MS;
      const cmdAt = this.nextCmd < this.commands.length ? this.commands[this.nextCmd].atMs : Infinity;
      const stop = Math.max(this.now, Math.min(this.target, boundary, cmdAt));
      if (stop > this.now) {
        await this.client.step(stop);
        this.now = stop;
        steps++;
      }
      await this.atTime();
    }
    if (this.now >= this.target) {
      this.target = this.now;
      await this.atTime();
    }
    await this.refreshView();
    this.furthest = Math.max(this.furthest, this.now);
    this.pruneSnaps();
    this.kpiDirty = true;
    this.publishTime();
  }

  /** At the current time: snapshot first (on a boundary), then due commands. */
  private async atTime(): Promise<void> {
    if (this.now > 0 && this.now % SNAPSHOT_EVERY_MS === 0 && !this.snaps.some((s) => s.t === this.now)) {
      const snap = await this.client.snapshot();
      this.snaps.push({ t: this.now, snap, stats: cloneStats(this.stats) });
      this.snaps.sort((a, b) => a.t - b.t);
    }
    while (this.nextCmd < this.commands.length && this.commands[this.nextCmd].atMs <= this.now) {
      const c = this.commands[this.nextCmd++];
      const { atMs: _at, ...cmd } = c;
      await this.client.apply(cmd as Command);
    }
  }

  private pruneSnaps(): void {
    const min = this.furthest - SNAPSHOT_RANGE_MS;
    const dense = this.furthest - SNAPSHOT_DENSE_MS;
    // Ring: every 5 min for the last hour, every 15 min for the hour before (at most 12 + 4 + initial).
    this.snaps = this.snaps.filter((s) => s === this.initial || (s.t >= min && (s.t >= dense || s.t % SNAPSHOT_SPARSE_MS === 0)));
    // The initial snapshot stays for reset(); it is in the scrub range only while it is in range.
    if (this.snaps.length > 1 && this.snaps[0] === this.initial && this.initial.t < min) this.snaps = this.snaps.slice(1);
  }

  private async refreshView(): Promise<void> {
    const v = await this.client.view();
    this.viewT = v.t;
    // sim_api v0.4: layout() is a function of the state; re-read it when the geometry version
    // differs from the one held (segment added, closing or removed, or a restore across one).
    if (this.layout && v.geometryVersion !== this.layout.geometryVersion) {
      this.layout = await this.client.layout();
      this.L.onGeometry?.(this.layout);
    }
    this.L.onView(v, this.now);
  }

  private async refreshKpis(): Promise<void> {
    this.kpiDirty = false;
    if (this.now === 0) {
      this.L.onKpis(null, null);
      return;
    }
    // "Since start" while the retained KPI history reaches t = 0, the last LOG_RETAIN_MS after that.
    const from = Math.max(0, this.now - LOG_RETAIN_MS);
    const report = await this.client.kpis(from > 0 ? { fromMs: from, toMs: this.now } : undefined);
    const window: KpiReport = await this.client.kpis({ fromMs: Math.max(0, this.now - this.windowMin * 60000), toMs: this.now });
    this.L.onKpis(report, window);
  }

  private publishTime(): void {
    this.L.onTime(this.now, this.furthest, this.scrubMin);
  }

  /** Advances simulated time by ms (the time bar's step button). */
  stepBy(ms: number): Promise<void> {
    return this.enqueue(async () => {
      this.target = Math.max(this.target, this.now + Math.round(ms));
      await this.advance();
    });
  }

  /** Moves simulated time to ms (restoring the nearest earlier snapshot when going back). */
  scrubTo(ms: number): Promise<void> {
    return this.enqueue(async () => {
      const t = Math.round(Math.max(this.scrubMin, Math.min(ms, this.furthest)));
      if (t < this.now) {
        const s = [...this.snaps].reverse().find((x) => x.t <= t) ?? this.initial;
        if (!s) throw new Error("no snapshot to restore");
        await this.restoreSnap(s);
      }
      this.target = t;
      await this.advance();
    });
  }

  private async restoreSnap(s: Snap): Promise<void> {
    await this.client.restore(s.snap);
    this.now = s.t;
    this.stats = cloneStats(s.stats);
    this.nextCmd = this.commands.findIndex((c) => c.atMs >= s.t);
    if (this.nextCmd < 0) this.nextCmd = this.commands.length;
  }

  /** Restores the initial snapshot and replays nothing; recorded commands are re-applied at their times as the run passes them again. */
  reset(): Promise<void> {
    return this.enqueue(async () => {
      if (!this.initial) return;
      await this.restoreSnap(this.initial);
      this.target = this.now;
      this.furthest = this.now;
      this.snaps = [this.initial];
      await this.refreshView();
      this.kpiDirty = true;
      this.publishTime();
    });
  }

  // ------------------------------------------------------------------ what-if

  /** Applies a command now. On success it is recorded; on error nothing is recorded and the sim's message is returned. */
  apply(command: Command): Promise<{ ok: true } | { ok: false; error: string }> {
    return this.enqueue(async () => {
      this.applied = null;
      try {
        await this.client.apply(command);
      } catch (e) {
        return { ok: false as const, error: (e as Error).message };
      }
      // Record the request exactly as sent: the sim keeps applied commands in its state as written
      // and stateHash() hashes them, so replaying anything else (key order, or the arguments of
      // command.applied, which add a generated addSegment id the request did not have) gives a
      // different state hash after a scrub (measured: sim v0.4, addSegment without id). The
      // applied arguments are kept for display only.
      const a = this.applied as { command: string; args: Record<string, unknown> } | null;
      if (a && a.command === command.type) this.appliedArgs.push(a.args);
      const recorded = command;
      // A new branch: later recorded commands and snapshots belong to the old future.
      const dropped = this.commands.length - this.nextCmd;
      this.commands = [...this.commands.slice(0, this.nextCmd), { ...recorded, atMs: this.now } as TimedCommand];
      this.nextCmd = this.commands.length;
      this.snaps = this.snaps.filter((s) => s.t <= this.now);
      this.furthest = this.now;
      this.L.onCommands(this.commands);
      if (dropped > 0) this.L.onError("whatif", `${dropped} later what-if change(s) dropped: a new change was made at an earlier time`);
      await this.refreshView();
      this.kpiDirty = true;
      this.publishTime();
      return { ok: true as const };
    });
  }

  /** Removes the last command (or all) and recomputes the run up to the current time without it. */
  rewindWithout(keep: number): Promise<void> {
    return this.enqueue(async () => {
      if (keep >= this.commands.length || !this.initial) return;
      const firstRemoved = this.commands[keep].atMs;
      const backTo = this.now;
      const s = [...this.snaps].reverse().find((x) => x.t <= firstRemoved) ?? this.initial;
      this.commands = this.commands.slice(0, keep);
      await this.restoreSnap(s);
      this.snaps = this.snaps.filter((x) => x.t <= s.t);
      if (!this.snaps.includes(this.initial)) this.snaps.unshift(this.initial);
      this.snaps.sort((a, b) => a.t - b.t);
      this.furthest = this.now;
      this.target = backTo;
      this.L.onCommands(this.commands);
      await this.advance();
    });
  }

  stateHash(): Promise<{ now: number; hash: string }> {
    return this.enqueue(() => this.client.stateHash());
  }

  kpisNow(window?: { fromMs: number; toMs: number }): Promise<KpiReport> {
    return this.enqueue(() => this.client.kpis(window));
  }

  // ------------------------------------------------------------------ events

  private countEvents(evs: SimEvent[]): void {
    const st = this.stats;
    for (const e of evs) {
      if (e.type === "command.applied") {
        this.applied = { command: String(e.command), args: (e.args ?? {}) as Record<string, unknown> };
        continue;
      }
      if (e.type === "unit.completed") {
        delete st.unitOps[e.unit as number];
        continue;
      }
      if (e.type === "segment.state") {
        this.L.onSegment?.({ t: e.t, segment: String(e.segment), transport: String(e.transport), status: e.status as SegmentNotice["status"], geometryVersion: Number(e.geometryVersion), fresh: e.t >= this.furthest });
        continue;
      }
      if (e.type === "op.end") (st.unitOps[e.unit as number] ??= []).push(String(e.op));
    }
  }

  /** Completed operations per unit in process (restored with every snapshot, so scrubbing shows the right stages). */
  get unitOps(): Record<number, readonly string[]> {
    return this.stats.unitOps;
  }

  get viewTime(): number {
    return this.viewT;
  }
}
