// Check 6, performance (docs/quality_checklist.md section 6). The scorer runs the measurement
// script (scorer/ui/check_perf.ts, raw measurements only, schema hp-check6-perf/1) itself, in this
// invocation, accepts only the result carrying its run id and commit, and applies the checklist
// budgets here (it never reads a declared score or pass; the old round-NN.perf.json path is gone).
//
// Budgets (checklist 6, as written):
//   desktop.median   tour median >= 60 fps                    (MacBook, Chrome, 1440p)
//   desktop.low1     tour 1 % low >= 45 fps
//   load.first       first interactive view <= 8 s at 50 Mbit/s
//   load.progressive total download streamed progressively
//   phone.loads      phone (recent iPhone, Safari) loads, reduced tier
//   phone.fps        phone runs at >= 30 fps
// Pass: desktop budget (median and 1 % low) met AND phone loads. Excellent: every budget met.
// Score: 100 x budgets met / 6. A budget that was not measured is not met.
//
// Readings (documented in docs/interfaces/scorer.md section "Check 6"):
// - "Desktop" = this Mac, system Chrome via playwright-core, headless, 2560x1440 at device scale 1,
//   default renderer and default ("high") tier, the tour at 60x. Any other viewport: not met.
// - 1 % low = 1000 / mean of the slowest 1 % of frame times (the stricter common definition);
//   the 99th-percentile figure is reported next to it.
// - vsync: headless Chrome paces requestAnimationFrame at 60 Hz, so a median of 60.0 fps cannot be
//   exceeded. A measured median >= 59.5 fps counts as meeting 60 only when the frame-time
//   distribution shows the cap (median frame time within 0.5 ms of 1000/60 and at most 1 % of
//   frames shorter than 0.9 x 1000/60); otherwise the budget is applied as written (>= 60.0).
// - A run is untrustworthy when the machine was busy with COMPETING load (D012): in any 5 s interval
//   the script sampled, the CPU used by processes outside the run's own process tree (the scorer,
//   its children, the launched browser and its helpers) exceeded BUSY_COMPETING_CORES cores
//   (recomputed here from the raw samples; scorer/lib/proc_load.ts). The 1-minute load average is
//   recorded for information only: it counts the run's own browser and lags behind the scorer's
//   preceding simulation runs. Before the run the scorer waits for its own children to exit.
//   Untrustworthy: the scorer waits for an idle machine (up to IDLE_WAIT_S) and re-measures once; if
//   the second run is also untrustworthy (or the machine never became idle), the check scores 0 and
//   the numbers are reported with the reason.
// - Load: first interactive view = max(ready, first frame, world built) of the 50 Mbit/s load; a
//   figure faster than its bytes can cross the link (physicallyConsistent false) is not accepted.
// - Phone (v0.5): the owner's run on a real iPhone, entered with `npm run phone:record` as
//   docs/qa/phone/round-NN.phone.json (scorer/lib/phone.ts). phone.loads = a valid record for this
//   build (same commit, or an ancestor with only non-build paths changed since) from iPhone Safari on
//   a reduced tier whose load completed and whose tour ran its full requested time (>= 60 s);
//   phone.fps = the lowest median of those records >= 30 fps (1 % low reported, flagged below 30).
//   A record for another build is "stale, not counted". OWNER-REPORTED, not machine-verified.
//   An emulated device is never a phone measurement.

import { existsSync } from "node:fs";
import { join } from "node:path";
import type { CheckResult, ScorerContext } from "../lib/types";
import { competingLoadNow, descendantsOf, type PsRow } from "../lib/proc_load";
import { browserLaunchFailed, runMeasurementScript, type ScriptRun } from "../lib/ui_runs";
import { evaluatePhoneRecords, OWNER_REPORTED_NOTE, type PhoneEvaluation } from "../lib/phone";

export const PERF_SCHEMA = "hp-check6-perf/2";
export const BUDGET = { desktopMedianFps: 60, desktopLow1Fps: 45, firstInteractiveMs: 8000, throttleMbit: 50, phoneFps: 30 } as const;
export const DESKTOP_VIEWPORT = "2560x1440 @1x";
export const VSYNC_HZ = 60;
export const VSYNC_TOLERANCE_FPS = 59.5;
/**
 * Competing load (cores busy outside the run's process tree, in any 5 s interval) above which a run
 * is untrustworthy. Chosen from the experiment in scorer.md "Check 6" (8-core M2): CPU-only busy
 * loops did not move the frame-time tail below CPU saturation, but GPU-using competitors (Blender,
 * another browser) caused hitches at 4.8 to 5.8 cores; ps cannot see GPU use, so the threshold sits
 * below the lowest competing load at which a hitch was seen (half the cores). Not a budget.
 */
export const BUSY_COMPETING_CORES = 4.0;
export const IDLE_WAIT_S = Number(process.env.HP_PERF_IDLE_WAIT_S ?? 600);
/** Longest wait for the scorer's own children (browser-parity and check 5 browsers) to exit before check 6 measures. */
export const OWN_CHILDREN_WAIT_S = 120;

export interface FrameStats {
  frames: number;
  medianMs: number;
  medianFps: number;
  low1Fps: number; // 1000 / mean of the slowest 1 %
  p99Fps: number; // 1000 / 99th-percentile frame time
  shareFasterThanCap: number; // frames shorter than 0.9 x the vsync period
  capShown: boolean;
}

export function frameStats(times: number[]): FrameStats | null {
  const s = times.filter((x) => Number.isFinite(x) && x > 0).sort((a, b) => a - b);
  if (s.length === 0) return null;
  const n = s.length;
  const med = n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
  const k = Math.max(1, Math.ceil(n * 0.01));
  const slow = s.slice(n - k);
  const meanSlow = slow.reduce((a, b) => a + b, 0) / k;
  const p99 = s[Math.min(n - 1, Math.ceil(n * 0.99) - 1)];
  const period = 1000 / VSYNC_HZ;
  const fast = s.filter((x) => x < 0.9 * period).length / n;
  return {
    frames: n, medianMs: med, medianFps: 1000 / med, low1Fps: 1000 / meanSlow, p99Fps: 1000 / p99,
    shareFasterThanCap: fast, capShown: Math.abs(med - period) <= 0.5 && fast <= 0.01,
  };
}

/** A frame longer than this is a hitch in the raw report (information for the frontend; no budget uses it). */
export const HITCH_MS = 25;

export interface HitchAnalysis {
  thresholdMs: number;
  frames: number;
  count: number;
  /** Frame indices (0-based, in the run's order) of the hitches. */
  indices: number[];
  durationsMs: { min: number; median: number; max: number } | null;
  /** Gap between consecutive hitches, in frames and in ms of summed frame time. */
  periodFrames: { min: number; median: number; max: number } | null;
  periodMs: { min: number; median: number; max: number } | null;
  /** Frames shorter than 0.9 x the vsync period right after a hitch (catch-up frames), and all such frames. */
  catchUpAfterHitch: number;
  fasterThanCapTotal: number;
}

const mm = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const n = s.length;
  return { min: s[0], median: n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2, max: s[n - 1] };
};

/**
 * The hitch analysis the QA critic did by hand in round 05 (N6): count, period and duration of the
 * frames over HITCH_MS in one run, and how many of the short frames that break the 60 Hz cap
 * reading are catch-up frames directly after a hitch. Raw report only; no budget changes.
 */
export function hitchAnalysis(times: number[], thresholdMs = HITCH_MS): HitchAnalysis {
  const t = times.filter((x) => Number.isFinite(x) && x > 0);
  const idx: number[] = [];
  t.forEach((x, i) => { if (x > thresholdMs) idx.push(i); });
  const gapsF: number[] = [], gapsMs: number[] = [];
  for (let k = 1; k < idx.length; k++) {
    gapsF.push(idx[k] - idx[k - 1]);
    let ms = 0;
    for (let i = idx[k - 1]; i < idx[k]; i++) ms += t[i];
    gapsMs.push(ms);
  }
  const fast = 0.9 * (1000 / VSYNC_HZ);
  const catchUp = idx.filter((i) => i + 1 < t.length && t[i + 1] < fast).length;
  return {
    thresholdMs, frames: t.length, count: idx.length, indices: idx, durationsMs: mm(idx.map((i) => t[i])),
    periodFrames: mm(gapsF), periodMs: mm(gapsMs), catchUpAfterHitch: catchUp, fasterThanCapTotal: t.filter((x) => x < fast).length,
  };
}

export interface Budget { id: string; what: string; met: boolean; measured: boolean; value: string; detail: string }

type Run = { speed?: number; tier?: string; backend?: string; frameTimesMs?: number[]; medianFps?: number; low1Fps?: number };
type Load = { throttleMbit: number | null; readyMs: number; firstFrameMs: number; worldBuiltMs: number; transferredBytesAtBuilt: number; transferredBytesAtCrowd: number | null; physicallyConsistent: boolean | null; minTransferMsAtBuilt: number | null };

/** Pure: the trust verdict from raw competing-load samples (cores busy outside the run's own process tree). */
export function competingLoadVerdict(ml: { samples?: { competingCores?: number }[] } | undefined): { busy: boolean; peak: number | null; mean: number | null; detail: string } {
  const xs = (ml?.samples ?? []).map((x) => x.competingCores).filter((x): x is number => typeof x === "number" && Number.isFinite(x));
  if (xs.length === 0) return { busy: true, peak: null, mean: null, detail: "no competing-load samples in the result: trust cannot be shown" };
  const peak = Math.max(...xs);
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  return { busy: peak > BUSY_COMPETING_CORES, peak, mean, detail: `peak competing load ${peak.toFixed(2)} cores, mean ${mean.toFixed(2)} (threshold ${BUSY_COMPETING_CORES} cores in any 5 s interval, ${xs.length} samples)` };
}

export interface GpuSummary {
  samples: number;
  peakDeviceUtilPct: number | null;
  meanDeviceUtilPct: number | null;
  /** GPU-holding processes outside the run's own tree that used CPU, with the most cores seen in any interval. */
  competingGpuClients: { comm: string; pids: number[]; maxCores: number; intervals: number }[];
  note: string;
}

/**
 * Pure (v0.5, information only; the trust rule is unchanged): whole-GPU utilisation and competing
 * GPU clients from the samples' gpu field (scorer/lib/proc_load.ts). Null when no sample has it.
 */
export function gpuSummary(ml: { samples?: { gpu?: { deviceUtilPct?: number | null; busyCompetingGpuClients?: { pid: number; comm: string; cores: number }[] } | null }[] } | undefined): GpuSummary | null {
  const gs = (ml?.samples ?? []).map((s) => s.gpu).filter((g): g is NonNullable<typeof g> => !!g);
  if (gs.length === 0) return null;
  const u = gs.map((g) => g.deviceUtilPct).filter((x): x is number => typeof x === "number" && Number.isFinite(x));
  const by = new Map<string, { comm: string; pids: number[]; maxCores: number; intervals: number }>();
  for (const g of gs) {
    for (const c of g.busyCompetingGpuClients ?? []) {
      const e = by.get(c.comm) ?? { comm: c.comm, pids: [], maxCores: 0, intervals: 0 };
      if (!e.pids.includes(c.pid)) e.pids.push(c.pid);
      e.maxCores = Math.max(e.maxCores, c.cores);
      e.intervals++;
      by.set(c.comm, e);
    }
  }
  const competingGpuClients = [...by.values()].sort((a, b) => b.maxCores - a.maxCores || a.comm.localeCompare(b.comm));
  return {
    samples: gs.length,
    peakDeviceUtilPct: u.length ? Math.max(...u) : null,
    meanDeviceUtilPct: u.length ? Math.round((u.reduce((a, x) => a + x, 0) / u.length) * 10) / 10 : null,
    competingGpuClients,
    note: "whole-GPU utilisation from the driver (ioreg PerformanceStatistics), the run's own rendering included; macOS gives no per-process GPU time without privileges, so competing GPU clients are processes outside the run's own tree that hold a GPU connection and used CPU. Information only: the trust rule is CPU competing load.",
  };
}

/** Busy flag recomputed from the script's raw machine-load samples (competing load, D012). */
export function machineBusy(r: Record<string, unknown>): { busy: boolean; peak: number | null; mean: number | null; detail: string } {
  return competingLoadVerdict(r.machineLoad as { samples?: { competingCores?: number }[] } | undefined);
}

const NO_PHONE: PhoneEvaluation = {
  records: [], note: OWNER_REPORTED_NOTE,
  loads: { met: false, measured: false, value: "not measured", detail: "no phone record evaluated" },
  fps: { met: false, measured: false, value: "not measured", detail: "no phone record evaluated" },
};

/** Pure: applies the checklist budgets to one hp-check6-perf result and the evaluated phone records. */
export function scorePerfResult(r: Record<string, unknown>, phone: PhoneEvaluation = NO_PHONE): { budgets: Budget[]; desktopMet: boolean; pass: boolean; excellent: boolean; score: number; desktop: FrameStats | null; desktopRun: Run | null } {
  const runs = (Array.isArray(r.runs) ? r.runs : []) as Run[];
  const desktopRun = runs.find((x) => x.tier === "high" && x.speed === 60 && x.backend !== "webgl2") ?? null;
  const vp = r.viewport === DESKTOP_VIEWPORT;
  const st = desktopRun && Array.isArray(desktopRun.frameTimesMs) ? frameStats(desktopRun.frameTimesMs) : null;
  const budgets: Budget[] = [];
  const where = `${desktopRun ? `tier ${desktopRun.tier}, ${desktopRun.backend}, ${desktopRun.speed}x` : "no high-tier 60x tour run"}; viewport ${String(r.viewport)}`;
  if (!st) {
    budgets.push({ id: "desktop.median", what: "desktop median >= 60 fps (1440p)", met: false, measured: false, value: "n/a", detail: `no raw frame times for the desktop tour (${where})` });
    budgets.push({ id: "desktop.low1", what: "desktop 1 % low >= 45 fps", met: false, measured: false, value: "n/a", detail: `no raw frame times for the desktop tour (${where})` });
  } else {
    const medMet = vp && (st.medianFps >= BUDGET.desktopMedianFps || (st.medianFps >= VSYNC_TOLERANCE_FPS && st.capShown));
    const capNote = st.medianFps >= BUDGET.desktopMedianFps ? "" : st.medianFps >= VSYNC_TOLERANCE_FPS
      ? (st.capShown ? `; counted as 60: the distribution shows the ${VSYNC_HZ} Hz cap (median ${st.medianMs.toFixed(2)} ms, ${(100 * st.shareFasterThanCap).toFixed(2)} % of frames faster than 0.9 x period)` : `; NOT counted as 60: the cap is not shown (median ${st.medianMs.toFixed(2)} ms, ${(100 * st.shareFasterThanCap).toFixed(2)} % of frames faster than 0.9 x period)`)
      : "";
    budgets.push({ id: "desktop.median", what: "desktop median >= 60 fps (1440p)", met: medMet, measured: true, value: `${st.medianFps.toFixed(2)} fps`, detail: `${st.frames} frames, ${where}${vp ? "" : " (not 1440p: not met)"}${capNote}` });
    budgets.push({ id: "desktop.low1", what: "desktop 1 % low >= 45 fps", met: vp && st.low1Fps >= BUDGET.desktopLow1Fps, measured: true, value: `${st.low1Fps.toFixed(2)} fps`, detail: `mean of the slowest 1 % of ${st.frames} frames; 99th-percentile figure ${st.p99Fps.toFixed(2)} fps; ${where}` });
  }
  const loads = (Array.isArray(r.load) ? r.load : []) as Load[];
  const L = loads.find((x) => x.throttleMbit === BUDGET.throttleMbit);
  if (!L) {
    budgets.push({ id: "load.first", what: "first interactive view <= 8 s at 50 Mbit/s", met: false, measured: false, value: "n/a", detail: "no 50 Mbit/s load in the result" });
    budgets.push({ id: "load.progressive", what: "total download streamed progressively", met: false, measured: false, value: "n/a", detail: "no 50 Mbit/s load in the result" });
  } else {
    const first = Math.max(L.readyMs, L.firstFrameMs, L.worldBuiltMs);
    const consistent = L.physicallyConsistent === true;
    budgets.push({
      id: "load.first", what: "first interactive view <= 8 s at 50 Mbit/s", met: consistent && first <= BUDGET.firstInteractiveMs, measured: consistent,
      value: `${(first / 1000).toFixed(2)} s`,
      detail: `max(ready ${L.readyMs}, first frame ${L.firstFrameMs}, world built ${L.worldBuiltMs}) ms; ${L.transferredBytesAtBuilt} bytes before the view, minimum wire time ${L.minTransferMsAtBuilt} ms${consistent ? "" : "; NOT physically consistent (faster than the bytes can cross the link): not accepted"}`,
    });
    const after = L.transferredBytesAtCrowd === null ? null : L.transferredBytesAtCrowd - L.transferredBytesAtBuilt;
    budgets.push({
      id: "load.progressive", what: "total download streamed progressively", met: consistent && after !== null && after > 0, measured: after !== null,
      value: after === null ? "n/a" : `${after} bytes after the first view`,
      detail: after === null ? "the progressive part (worker bodies) did not finish within the script's timeout" : `${L.transferredBytesAtBuilt} bytes before the first view, ${L.transferredBytesAtCrowd} by the end of the progressive load`,
    });
  }
  budgets.push({ id: "phone.loads", what: "phone (recent iPhone, Safari) loads on a reduced tier", met: phone.loads.met, measured: phone.loads.measured, value: phone.loads.value, detail: phone.loads.detail });
  budgets.push({ id: "phone.fps", what: "phone runs at >= 30 fps", met: phone.loads.met && phone.fps.met, measured: phone.fps.measured, value: phone.fps.value, detail: phone.loads.met || !phone.fps.measured ? phone.fps.detail : `${phone.fps.detail}; not met without phone.loads` });
  const met = (id: string) => budgets.find((b) => b.id === id)?.met === true;
  const desktopMet = met("desktop.median") && met("desktop.low1");
  const pass = desktopMet && met("phone.loads");
  const excellent = budgets.every((b) => b.met);
  const score = (100 * budgets.filter((b) => b.met).length) / budgets.length;
  return { budgets, desktopMet, pass, excellent, score, desktop: st, desktopRun };
}

export function check6FromRuns(runs: ScriptRun[], reasonIfNone: string, waited: string | null = null, ownChildren: string | null = null, phone: PhoneEvaluation = NO_PHONE): CheckResult {
  const base = { check: 6, name: "Performance" } as const;
  if (runs.length === 0) return { ...base, score: 0, pass: false, status: "not_run", reason: reasonIfNone, failures: [], details: { phone } };
  const last = runs[runs.length - 1];
  const attempts = runs.map((x) => ({ runId: x.runId, commit: x.commit, exitCode: x.exitCode, seconds: x.seconds, problem: x.problem, busy: x.result ? machineBusy(x.result) : null, file: x.file }));
  if (!last.result) {
    const why = browserLaunchFailed(`${last.problem} ${last.stderrTail}`) ? `no browser could be launched: ${last.problem}` : `no valid result: ${last.problem}`;
    return { ...base, score: 0, pass: false, status: "not_run", reason: why, failures: [], details: { attempts, stderrTail: last.stderrTail, phone } };
  }
  const s = scorePerfResult(last.result, phone);
  const busy = machineBusy(last.result);
  const r = last.result;
  const details = {
    attempts, ownChildrenBeforeRun: ownChildren, waitedForIdle: waited, measuredAt: r.measuredAt, browser: r.browser, machine: r.machine, viewport: r.viewport, bundleBytes: r.bundleBytes,
    budgets: s.budgets, desktop: s.desktop, desktopMet: s.desktopMet, excellent: s.excellent, scoreIfTrusted: s.score, busy, phone,
    desktopRun: s.desktopRun ? { tier: s.desktopRun.tier ?? null, backend: s.desktopRun.backend ?? null, speed: s.desktopRun.speed ?? null } : null,
    gpu: gpuSummary(r.machineLoad as Parameters<typeof gpuSummary>[0]),
    runs: ((r.runs ?? []) as (Run & Record<string, unknown>)[]).map(({ frameTimesMs, samples, ...rest }) => ({ ...rest, rawFrames: Array.isArray(frameTimesMs) ? frameTimesMs.length : 0, scorer: Array.isArray(frameTimesMs) ? frameStats(frameTimesMs) : null, hitches: Array.isArray(frameTimesMs) ? hitchAnalysis(frameTimesMs) : null })),
    load: r.load,
  };
  const failures = s.budgets.filter((b) => !b.met).map((b) => `${b.id} (${b.what}) not met: ${b.value}; ${b.detail}`);
  if (busy.busy) {
    return {
      ...base, score: 0, pass: false, status: "scored",
      reason: `untrustworthy: the machine was busy during ${runs.length === 1 ? "the run" : "both runs"} (${busy.detail})${waited ? `; ${waited}` : ""}; scored 0 this round, the numbers are reported (budgets met if trusted: ${s.budgets.filter((b) => b.met).length} of ${s.budgets.length})`,
      failures: [`untrustworthy measurement (${busy.detail})`, ...failures], details,
    };
  }
  return {
    ...base, score: s.score, pass: s.pass, status: "scored",
    reason: `${s.budgets.filter((b) => b.met).length} of ${s.budgets.length} budgets met; desktop ${s.desktopMet ? "met" : "NOT met"}; ${phoneSummary(phone)}${s.pass ? "" : " (pass needs desktop met and phone loads)"}`,
    failures, details,
  };
}

/** One phrase for the summary line: what the phone records gave, always saying they are owner-reported. */
export function phoneSummary(p: PhoneEvaluation): string {
  if (!p.loads.measured) return p.records.length ? `phone not measured (${p.records.length} record(s), none counts for this build)` : "phone not measured";
  return `phone ${p.loads.met ? "loads" : "does NOT load"}, ${p.fps.value} (${p.fps.met && p.loads.met ? "met" : "NOT met"}); phone figures owner-reported, not machine-verified`;
}

/** Waits until the competing load (10 s windows, outside the scorer's process tree) is at or below the threshold; returns a note. */
async function waitForIdle(maxS: number): Promise<{ idle: boolean; note: string }> {
  const t0 = Date.now();
  for (;;) {
    const l = await competingLoadNow(process.pid, 10_000);
    const top = l.topCompeting.slice(0, 3).map((x) => `${x.comm} ${x.cores.toFixed(2)}`).join(", ");
    if (l.competingCores <= BUSY_COMPETING_CORES) return { idle: true, note: `waited ${Math.round((Date.now() - t0) / 1000)} s for an idle machine (competing load ${l.competingCores.toFixed(2)} cores) and re-measured once` };
    if (Date.now() - t0 >= maxS * 1000) return { idle: false, note: `the machine did not become idle within ${maxS} s (competing load ${l.competingCores.toFixed(2)} cores; largest: ${top}); not re-measured` };
    await new Promise((ok) => setTimeout(ok, 5_000));
  }
}

/**
 * Pure: the scorer's children that the pre-run wait waits for. Not counted: the `ps` used to look,
 * and the esbuild transform service that tsx (and Vite) keep as a direct child for the life of the
 * process (it never exits; it is idle between transforms and stays own load during the run).
 */
export function pendingChildren(descendants: PsRow[], rootPid: number): PsRow[] {
  const resident = (c: string) => c === "ps" || c.endsWith("/ps") || c === "esbuild" || c.endsWith("/esbuild");
  return descendants.filter((r) => !(r.ppid === rootPid && resident(r.comm)));
}

/** Waits until the scorer has no child processes left (see pendingChildren); returns a note. */
export async function waitForOwnChildren(maxS: number, rootPid = process.pid): Promise<string> {
  const t0 = Date.now();
  for (;;) {
    const kids = pendingChildren(await descendantsOf(rootPid), rootPid);
    const s = Math.round((Date.now() - t0) / 1000);
    if (kids.length === 0) return `no child processes of the scorer left before the run, apart from the resident esbuild service (waited ${s} s)`;
    if (Date.now() - t0 >= maxS * 1000) return `${kids.length} child process(es) of the scorer still running after ${maxS} s (${kids.slice(0, 3).map((k) => `${k.pid} ${k.comm.split("/").pop()}`).join(", ")}); measured anyway, they count as own load`;
    await new Promise((ok) => setTimeout(ok, 1_000));
  }
}

/** Runs the measurement in this invocation (re-measuring once on an idle machine if needed) and scores it. */
export async function check6(ctx: ScorerContext, commit: string, opts: { skip?: string; skipBuild?: boolean } = {}): Promise<{ result: CheckResult; runs: ScriptRun[] }> {
  const phone = evaluatePhoneRecords(ctx.root, commit);
  if (!existsSync(join(ctx.root, "ui"))) return { result: check6FromRuns([], "not built: no ui/ directory", null, null, phone), runs: [] };
  if (opts.skip) return { result: check6FromRuns([], `not run: ${opts.skip}`, null, null, phone), runs: [] };
  // The scorer's simulation work (checks 1 to 4, 7) is synchronous and done by now; its browsers
  // (parity, check 5) must have exited too, so the measurement starts with nothing of ours running.
  const ownChildren = await waitForOwnChildren(OWN_CHILDREN_WAIT_S);
  const root = ["--own-root-pid", String(process.pid)];
  const extra = [...(opts.skipBuild ? ["--skip-build"] : []), ...root];
  const runs = [await runMeasurementScript(ctx.root, "scorer/ui/check_perf.ts", PERF_SCHEMA, commit, extra)];
  let waited: string | null = null;
  const first = runs[0];
  if (first.result && machineBusy(first.result).busy) {
    const w = await waitForIdle(IDLE_WAIT_S);
    waited = w.note;
    if (w.idle) runs.push(await runMeasurementScript(ctx.root, "scorer/ui/check_perf.ts", PERF_SCHEMA, commit, ["--skip-build", ...root]));
  }
  return { result: check6FromRuns(runs, "", waited, ownChildren, phone), runs };
}
