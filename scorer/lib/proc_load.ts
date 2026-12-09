// Competing machine load for the check 6 trust rule (D012, docs/interfaces/scorer.md "Check 6").
//
// "Competing load" = CPU used by processes outside the run's own process tree, in cores busy.
// The own tree is a root pid and every process descended from it at the moment of the sample
// (the scorer, its children, the measurement script, Vite, the launched Chrome and its helpers,
// and the `ps` used to sample). Everything else on the machine (other agents, Blender, builds,
// the desktop) competes for the CPU and the GPU while the frames are measured.
//
// Measured from cumulative CPU time (`ps -A -o pid=,ppid=,time=,comm=`): competing cores over an
// interval = sum over competing processes of (CPU seconds now - CPU seconds at the previous
// sample) / wall seconds. A process absent from the previous sample started inside the interval
// and counts with all its CPU time. `%cpu` is not used: on macOS it is a decaying average over up
// to a minute, so it lags in the same way as the load average. A process that exits between two
// samples loses its last partial interval (a small undercount, reported as a limit in scorer.md).
//
// Not deterministic by nature (it measures the machine); it is used only by check 6.

import { execFile } from "node:child_process";
import { cpus, freemem, loadavg } from "node:os";

export interface PsRow { pid: number; ppid: number; cpuS: number; comm: string }

/** CPU time as printed by ps: "M:SS.ss" (macOS), "[D-]HH:MM:SS" (procps). Returns seconds, or NaN. */
export function parseCpuTime(s: string): number {
  const t = s.trim();
  if (!t) return NaN;
  let days = 0;
  let rest = t;
  const dash = t.indexOf("-");
  if (dash > 0) {
    days = Number(t.slice(0, dash));
    rest = t.slice(dash + 1);
  }
  const parts = rest.split(":").map(Number);
  if (parts.length < 1 || parts.length > 3 || parts.some((x) => !Number.isFinite(x)) || !Number.isFinite(days)) return NaN;
  return days * 86400 + parts.reduce((acc, x) => acc * 60 + x, 0);
}

/** Parses `ps -A -o pid=,ppid=,time=,comm=` output. Lines that do not parse are skipped. */
export function parsePs(text: string): PsRow[] {
  const rows: PsRow[] = [];
  for (const line of text.split("\n")) {
    const m = /^\s*(\d+)\s+(\d+)\s+(\S+)\s+(.*)$/.exec(line);
    if (!m) continue;
    const cpuS = parseCpuTime(m[3]);
    if (!Number.isFinite(cpuS)) continue;
    rows.push({ pid: Number(m[1]), ppid: Number(m[2]), cpuS, comm: m[4].trim() });
  }
  return rows;
}

/** The root pid and every process descended from it in this snapshot. */
export function ownTree(rows: PsRow[], rootPid: number): Set<number> {
  const kids = new Map<number, number[]>();
  for (const r of rows) {
    if (r.pid === r.ppid) continue;
    const k = kids.get(r.ppid);
    if (k) k.push(r.pid);
    else kids.set(r.ppid, [r.pid]);
  }
  const own = new Set<number>([rootPid]);
  const stack = [rootPid];
  while (stack.length) {
    for (const c of kids.get(stack.pop() as number) ?? []) {
      if (!own.has(c)) {
        own.add(c);
        stack.push(c);
      }
    }
  }
  return own;
}

export interface LoadInterval {
  intervalS: number;
  /** CPU of processes outside the own tree, in cores busy over the interval. */
  competingCores: number;
  /** CPU of the own tree (scorer, script, browser and helpers), in cores busy. */
  ownCores: number;
  ownProcesses: number;
  /** The largest competing processes of the interval (pid, short name, cores). */
  topCompeting: { pid: number; comm: string; cores: number }[];
}

const shortName = (comm: string) => comm.split("/").pop() ?? comm;

/** Pure: competing and own CPU between two snapshots taken dtS seconds apart. */
export function loadBetween(prev: PsRow[], cur: PsRow[], dtS: number, rootPid: number, top = 5): LoadInterval {
  const before = new Map(prev.map((r) => [r.pid, r]));
  const own = ownTree(cur, rootPid);
  let comp = 0, mine = 0, ownN = 0;
  const per: { pid: number; comm: string; cores: number }[] = [];
  for (const r of cur) {
    const p = before.get(r.pid);
    // Same pid, same command and not going backwards: the delta. Otherwise a new process.
    const used = p && p.comm === r.comm && r.cpuS >= p.cpuS ? r.cpuS - p.cpuS : r.cpuS;
    if (own.has(r.pid)) {
      mine += used;
      ownN++;
    } else {
      comp += used;
      if (used > 0) per.push({ pid: r.pid, comm: shortName(r.comm), cores: used / dtS });
    }
  }
  per.sort((a, b) => b.cores - a.cores || a.pid - b.pid);
  const r3 = (x: number) => Math.round(x * 1000) / 1000;
  return {
    intervalS: r3(dtS), competingCores: r3(comp / dtS), ownCores: r3(mine / dtS), ownProcesses: ownN,
    topCompeting: per.slice(0, top).map((x) => ({ ...x, cores: r3(x.cores) })),
  };
}

/** One `ps` snapshot of every process (cumulative CPU time). */
export function psSnapshot(): Promise<PsRow[]> {
  return new Promise((ok, fail) => {
    execFile("ps", ["-A", "-o", "pid=,ppid=,time=,comm="], { maxBuffer: 16 * 2 ** 20 }, (err, stdout) => (err ? fail(err) : ok(parsePs(stdout))));
  });
}

/** Processes descended from rootPid (the root itself excluded). */
export async function descendantsOf(rootPid: number): Promise<PsRow[]> {
  const rows = await psSnapshot();
  const own = ownTree(rows, rootPid);
  return rows.filter((r) => r.pid !== rootPid && own.has(r.pid));
}

export interface LoadSample extends LoadInterval {
  /** Seconds since the sampler started (end of the interval). */
  atS: number;
  /** Information only (not the trust rule): 1-minute load average, per core, free memory. */
  load1: number;
  load1PerCore: number;
  freeMemGB: number;
}

/** Samples competing load every everyMs until stopped. Each sample covers the interval since the previous one. */
export class CompetingLoadSampler {
  readonly samples: LoadSample[] = [];
  readonly errors: string[] = [];
  private prev: { rows: PsRow[]; at: number } | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private busy = false;
  private t0 = 0;

  constructor(readonly rootPid: number, readonly everyMs = 5000) {}

  async start(): Promise<void> {
    this.t0 = performance.now();
    this.prev = { rows: await psSnapshot(), at: performance.now() };
    this.timer = setInterval(() => void this.tick(), this.everyMs);
  }

  private async tick(): Promise<void> {
    if (this.busy || !this.prev) return;
    this.busy = true;
    try {
      const rows = await psSnapshot();
      const at = performance.now();
      const dt = (at - this.prev.at) / 1000;
      if (dt > 0.5) {
        const iv = loadBetween(this.prev.rows, rows, dt, this.rootPid);
        const l = loadavg()[0];
        this.samples.push({ atS: Math.round((at - this.t0) / 100) / 10, ...iv, load1: +l.toFixed(2), load1PerCore: +(l / cpus().length).toFixed(3), freeMemGB: +(freemem() / 2 ** 30).toFixed(1) });
        this.prev = { rows, at };
      }
    } catch (e) {
      this.errors.push((e as Error).message);
    } finally {
      this.busy = false;
    }
  }

  /** Stops the timer and takes a final sample for the last partial interval. */
  async stop(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    while (this.busy) await new Promise((ok) => setTimeout(ok, 50));
    await this.tick();
  }
}

/** Competing load over one window of windowMs (two snapshots), for the scorer's idle wait. */
export async function competingLoadNow(rootPid: number, windowMs = 10_000): Promise<LoadInterval> {
  const a = await psSnapshot();
  const t = performance.now();
  await new Promise((ok) => setTimeout(ok, windowMs));
  const b = await psSnapshot();
  return loadBetween(a, b, (performance.now() - t) / 1000, rootPid);
}
