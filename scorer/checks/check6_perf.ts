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
// - A run is untrustworthy when the machine was busy: peak 1-minute load average per core above
//   BUSY_LOAD_PER_CORE in the samples the script recorded (recomputed here). Untrustworthy: the
//   scorer waits for an idle machine (up to IDLE_WAIT_S) and re-measures once; if the second run is
//   also untrustworthy (or the machine never became idle), the check scores 0 and the numbers are
//   reported with the reason.
// - Load: first interactive view = max(ready, first frame, world built) of the 50 Mbit/s load; a
//   figure faster than its bytes can cross the link (physicallyConsistent false) is not accepted.
// - Phone: there is no device. An emulated device is not a phone measurement: "not measured".

import { existsSync } from "node:fs";
import { cpus, loadavg } from "node:os";
import { join } from "node:path";
import type { CheckResult, ScorerContext } from "../lib/types";
import { browserLaunchFailed, runMeasurementScript, type ScriptRun } from "../lib/ui_runs";

export const PERF_SCHEMA = "hp-check6-perf/1";
export const BUDGET = { desktopMedianFps: 60, desktopLow1Fps: 45, firstInteractiveMs: 8000, throttleMbit: 50, phoneFps: 30 } as const;
export const DESKTOP_VIEWPORT = "2560x1440 @1x";
export const VSYNC_HZ = 60;
export const VSYNC_TOLERANCE_FPS = 59.5;
export const BUSY_LOAD_PER_CORE = 0.5;
export const IDLE_WAIT_S = Number(process.env.HP_PERF_IDLE_WAIT_S ?? 600);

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

export interface Budget { id: string; what: string; met: boolean; measured: boolean; value: string; detail: string }

type Run = { speed?: number; tier?: string; backend?: string; frameTimesMs?: number[]; medianFps?: number; low1Fps?: number };
type Load = { throttleMbit: number | null; readyMs: number; firstFrameMs: number; worldBuiltMs: number; transferredBytesAtBuilt: number; transferredBytesAtCrowd: number | null; physicallyConsistent: boolean | null; minTransferMsAtBuilt: number | null };

/** Busy flag recomputed from the script's raw load samples. */
export function machineBusy(r: Record<string, unknown>): { busy: boolean; peak: number | null; detail: string } {
  const ml = r.machineLoad as { samples?: { load1PerCore?: number }[] } | undefined;
  const xs = (ml?.samples ?? []).map((x) => x.load1PerCore).filter((x): x is number => typeof x === "number");
  if (xs.length === 0) return { busy: true, peak: null, detail: "no machine-load samples in the result: trust cannot be shown" };
  const peak = Math.max(...xs);
  return { busy: peak > BUSY_LOAD_PER_CORE, peak, detail: `peak 1-min load per core ${peak.toFixed(2)} (threshold ${BUSY_LOAD_PER_CORE}, ${xs.length} samples)` };
}

/** Pure: applies the checklist budgets to one hp-check6-perf/1 result. */
export function scorePerfResult(r: Record<string, unknown>): { budgets: Budget[]; desktopMet: boolean; pass: boolean; excellent: boolean; score: number; desktop: FrameStats | null; desktopRun: Run | null } {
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
  budgets.push({ id: "phone.loads", what: "phone (recent iPhone, Safari) loads on a reduced tier", met: false, measured: false, value: "not measured", detail: "no phone device available; an emulated device is not a phone measurement" });
  budgets.push({ id: "phone.fps", what: "phone runs at >= 30 fps", met: false, measured: false, value: "not measured", detail: "no phone device available; an emulated device is not a phone measurement" });
  const met = (id: string) => budgets.find((b) => b.id === id)?.met === true;
  const desktopMet = met("desktop.median") && met("desktop.low1");
  const pass = desktopMet && met("phone.loads");
  const excellent = budgets.every((b) => b.met);
  const score = (100 * budgets.filter((b) => b.met).length) / budgets.length;
  return { budgets, desktopMet, pass, excellent, score, desktop: st, desktopRun };
}

export function check6FromRuns(runs: ScriptRun[], reasonIfNone: string, waited: string | null = null): CheckResult {
  const base = { check: 6, name: "Performance" } as const;
  if (runs.length === 0) return { ...base, score: 0, pass: false, status: "not_run", reason: reasonIfNone, failures: [], details: null };
  const last = runs[runs.length - 1];
  const attempts = runs.map((x) => ({ runId: x.runId, commit: x.commit, exitCode: x.exitCode, seconds: x.seconds, problem: x.problem, busy: x.result ? machineBusy(x.result) : null, file: x.file }));
  if (!last.result) {
    const why = browserLaunchFailed(`${last.problem} ${last.stderrTail}`) ? `no browser could be launched: ${last.problem}` : `no valid result: ${last.problem}`;
    return { ...base, score: 0, pass: false, status: "not_run", reason: why, failures: [], details: { attempts, stderrTail: last.stderrTail } };
  }
  const s = scorePerfResult(last.result);
  const busy = machineBusy(last.result);
  const r = last.result;
  const details = {
    attempts, waitedForIdle: waited, measuredAt: r.measuredAt, browser: r.browser, machine: r.machine, viewport: r.viewport, bundleBytes: r.bundleBytes,
    budgets: s.budgets, desktop: s.desktop, desktopMet: s.desktopMet, excellent: s.excellent, scoreIfTrusted: s.score, busy,
    runs: ((r.runs ?? []) as (Run & Record<string, unknown>)[]).map(({ frameTimesMs, samples, ...rest }) => ({ ...rest, rawFrames: Array.isArray(frameTimesMs) ? frameTimesMs.length : 0, scorer: Array.isArray(frameTimesMs) ? frameStats(frameTimesMs) : null })),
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
    reason: `${s.budgets.filter((b) => b.met).length} of ${s.budgets.length} budgets met; desktop ${s.desktopMet ? "met" : "NOT met"}; phone not measured${s.pass ? "" : " (pass needs desktop met and phone loads)"}`,
    failures, details,
  };
}

/** Waits until the 1-minute load average per core is at or below the threshold; returns a note. */
async function waitForIdle(maxS: number): Promise<{ idle: boolean; note: string }> {
  const cores = cpus().length;
  const t0 = Date.now();
  for (;;) {
    const per = loadavg()[0] / cores;
    if (per <= BUSY_LOAD_PER_CORE) return { idle: true, note: `waited ${Math.round((Date.now() - t0) / 1000)} s for an idle machine (load per core ${per.toFixed(2)}) and re-measured once` };
    if (Date.now() - t0 >= maxS * 1000) return { idle: false, note: `the machine did not become idle within ${maxS} s (load per core ${per.toFixed(2)}); not re-measured` };
    await new Promise((ok) => setTimeout(ok, 15_000));
  }
}

/** Runs the measurement in this invocation (re-measuring once on an idle machine if needed) and scores it. */
export async function check6(ctx: ScorerContext, commit: string, opts: { skip?: string; skipBuild?: boolean } = {}): Promise<{ result: CheckResult; runs: ScriptRun[] }> {
  if (!existsSync(join(ctx.root, "ui"))) return { result: check6FromRuns([], "not built: no ui/ directory"), runs: [] };
  if (opts.skip) return { result: check6FromRuns([], `not run: ${opts.skip}`), runs: [] };
  const extra = opts.skipBuild ? ["--skip-build"] : [];
  const runs = [await runMeasurementScript(ctx.root, "scorer/ui/check_perf.ts", PERF_SCHEMA, commit, extra)];
  let waited: string | null = null;
  const first = runs[0];
  if (first.result && machineBusy(first.result).busy) {
    const w = await waitForIdle(IDLE_WAIT_S);
    waited = w.note;
    if (w.idle) runs.push(await runMeasurementScript(ctx.root, "scorer/ui/check_perf.ts", PERF_SCHEMA, commit, ["--skip-build"]));
  }
  return { result: check6FromRuns(runs, "", waited), runs };
}
