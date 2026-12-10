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

// ------------------------------------------------------------------ GPU (v0.5, information only)
// What is obtainable without privileges on macOS (no sudo, no powermetrics): `ioreg -r -l -w0 -c
// IOAccelerator` prints the GPU driver's PerformanceStatistics (whole-GPU "Device", "Renderer" and
// "Tiler Utilization %", the driver's recent value at the moment of the call, own work included)
// and one AGXDeviceUserClient per process holding a GPU connection ("IOUserClientCreator" = "pid N,
// name"). There is NO per-process GPU time. So the scorer records the whole-GPU utilisation and the
// GPU-holding processes outside the own tree that also used CPU in the interval (a GPU client that
// burns no CPU, such as an idle Finder, is not competing in any useful sense). The trust rule is
// unchanged (CPU only); these figures are reported beside it.

export interface GpuSnapshot { deviceUtilPct: number | null; rendererUtilPct: number | null; tilerUtilPct: number | null; clients: { pid: number; comm: string }[] }

/** Pure: parses `ioreg -r -l -w0 -c IOAccelerator`. Several accelerators: the highest value per field. */
export function parseIoregGpu(text: string): GpuSnapshot {
  const pct = (name: string): number | null => {
    const re = new RegExp(`"${name} Utilization %"=(\\d+(?:\\.\\d+)?)`, "g");
    const xs = [...text.matchAll(re)].map((m) => Number(m[1]));
    return xs.length ? Math.max(...xs) : null;
  };
  const seen = new Map<number, string>();
  for (const m of text.matchAll(/"IOUserClientCreator"\s*=\s*"pid (\d+), ([^"]*)"/g)) if (!seen.has(Number(m[1]))) seen.set(Number(m[1]), m[2]);
  const clients = [...seen.entries()].sort((a, b) => a[0] - b[0]).map(([pid, comm]) => ({ pid, comm }));
  return { deviceUtilPct: pct("Device"), rendererUtilPct: pct("Renderer"), tilerUtilPct: pct("Tiler"), clients };
}

/** One GPU snapshot, or null where ioreg is not available (not macOS) or fails. */
export function gpuSnapshot(): Promise<GpuSnapshot | null> {
  if (process.platform !== "darwin") return Promise.resolve(null);
  return new Promise((ok) => {
    execFile("ioreg", ["-r", "-l", "-w0", "-c", "IOAccelerator"], { maxBuffer: 32 * 2 ** 20, timeout: 5000 }, (err, stdout) => ok(err ? null : parseIoregGpu(stdout)));
  });
}

export interface GpuSample {
  deviceUtilPct: number | null;
  rendererUtilPct: number | null;
  tilerUtilPct: number | null;
  /** Processes holding a GPU connection, outside the own tree. */
  clientsOutsideOwnTree: number;
  /** Of those, the ones that used CPU in the interval, largest first (pid, name, cores). */
  busyCompetingGpuClients: { pid: number; comm: string; cores: number }[];
}

/** Pure: GPU figures of one interval, with the GPU clients outside the own tree that used CPU. */
export function gpuBetween(gpu: GpuSnapshot, prev: PsRow[], cur: PsRow[], dtS: number, rootPid: number, top = 5): GpuSample {
  const own = ownTree(cur, rootPid);
  const before = new Map(prev.map((r) => [r.pid, r]));
  const rows = new Map(cur.map((r) => [r.pid, r]));
  const outside = gpu.clients.filter((c) => !own.has(c.pid));
  const busy: { pid: number; comm: string; cores: number }[] = [];
  for (const c of outside) {
    const r = rows.get(c.pid);
    if (!r) continue;
    const p = before.get(c.pid);
    const used = p && p.comm === r.comm && r.cpuS >= p.cpuS ? r.cpuS - p.cpuS : r.cpuS;
    if (used > 0) busy.push({ pid: c.pid, comm: c.comm, cores: Math.round((used / dtS) * 1000) / 1000 });
  }
  busy.sort((a, b) => b.cores - a.cores || a.pid - b.pid);
  return { deviceUtilPct: gpu.deviceUtilPct, rendererUtilPct: gpu.rendererUtilPct, tilerUtilPct: gpu.tilerUtilPct, clientsOutsideOwnTree: outside.length, busyCompetingGpuClients: busy.slice(0, top) };
}

export interface LoadSample extends LoadInterval {
  /** Seconds since the sampler started (end of the interval). */
  atS: number;
  /** Information only (not the trust rule): 1-minute load average, per core, free memory. */
  load1: number;
  load1PerCore: number;
  freeMemGB: number;
  /** v0.5, information only: GPU figures at the end of the interval; null where not obtainable. */
  gpu?: GpuSample | null;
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
      const [rows, gpu] = await Promise.all([psSnapshot(), gpuSnapshot()]);
      const at = performance.now();
      const dt = (at - this.prev.at) / 1000;
      if (dt > 0.5) {
        const iv = loadBetween(this.prev.rows, rows, dt, this.rootPid);
        const l = loadavg()[0];
        const g = gpu ? gpuBetween(gpu, this.prev.rows, rows, dt, this.rootPid) : null;
        this.samples.push({ atS: Math.round((at - this.t0) / 100) / 10, ...iv, load1: +l.toFixed(2), load1PerCore: +(l / cpus().length).toFixed(3), freeMemGB: +(freemem() / 2 ** 30).toFixed(1), gpu: g });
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
