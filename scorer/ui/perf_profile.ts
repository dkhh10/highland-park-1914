// Check 6 diagnosis (not a check, never scored): flies the same camera tour as check_perf.ts and
// reports, per tier, the per-frame breakdown of world/src/perf.ts FrameProfiler for the long
// frames against the typical frame, and optionally a Chrome trace of the same run that attributes
// each long frame to main-thread tasks (scripts, GC, message deserialisation), GPU-process work
// (pipeline and shader compilation, uploads) and compositor waits.
//
// Usage: npx tsx scorer/ui/perf_profile.ts [--skip-build] [--tiers high,medium,low] [--webgl2]
//        [--seconds 20] [--trace] [--long 25] [--json <file>] [--viewport 2560x1440] [--dpr 1]
//        [--cpu-throttle 4] [--speed 60]
// Output: JSON on stdout (and --json): per run the column means over typical frames, every long
// frame with its row, and with --trace the trace events overlapping each long frame.

import { writeFileSync } from "node:fs";
import type { Page } from "playwright-core";
import { buildAndServe, launchChrome } from "./harness";

declare const window: any;
declare const document: any;

const args = process.argv.slice(2);
const opt = (k: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : null);
const seconds = Number(opt("--seconds") ?? 20);
const longMs = Number(opt("--long") ?? 25);
const tiers = (opt("--tiers") ?? "high,medium,low").split(",");
const [vw, vh] = (opt("--viewport") ?? "2560x1440").split("x").map(Number);
const dpr = Number(opt("--dpr") ?? 1);
const cpuThrottle = Number(opt("--cpu-throttle") ?? 1);
const speed = Number(opt("--speed") ?? 60);
const wantTrace = args.includes("--trace");
const extra = opt("--url-extra") ?? "";

interface TraceEvent { name: string; cat: string; ph: string; ts: number; dur?: number; pid: number; tid: number; args?: Record<string, unknown> }

async function runTour(page: Page, label: string) {
  await page.selectOption('[data-testid="camera-mode"]', "tour");
  await page.selectOption('[data-testid="time-speed"]', String(speed));
  if (!(await page.evaluate(() => window.__hp.getState().time.running))) await page.click('[data-testid="time-play"]');
  await page.evaluate(() => (document as any).activeElement?.blur?.());
  await page.waitForTimeout(2000);
  const browser = page.context().browser()!;
  if (wantTrace) await browser.startTracing(page, { categories: ["devtools.timeline", "disabled-by-default-devtools.timeline", "disabled-by-default-devtools.timeline.frame", "v8", "v8.execute", "blink.user_timing", "gpu", "gpu.service", "gpu.dawn", "viz", "toplevel", "disabled-by-default-v8.gc", "cc", "benchmark", "disabled-by-default-v8.cpu_profiler"] });
  // Sync mark: performance.now() at a mark whose trace timestamp is known.
  const syncNow: number = await page.evaluate(() => {
    performance.mark("hp.sync");
    return performance.now();
  });
  const atStart = await page.evaluate(() => ({ loadStage: window.__hp.lighting().loadStage, warm: window.__hp.scene().warm }));
  const f0 = await page.evaluate(() => window.__hp.health().frames);
  await page.waitForTimeout(seconds * 1000);
  const prof = await page.evaluate(() => window.__hp.frameProfile());
  const f1 = await page.evaluate(() => window.__hp.health().frames);
  let trace: TraceEvent[] | null = null;
  if (wantTrace) {
    const buf = await browser.stopTracing();
    const j = JSON.parse(buf.toString());
    trace = (Array.isArray(j) ? j : j.traceEvents) as TraceEvent[];
  }
  await page.click('[data-testid="time-play"]');
  const n = f1 - f0;
  const rows: number[][] = prof.rows.slice(-n);
  const at: number[] = prof.at.slice(-n);
  const cols: string[] = prof.cols;
  // row i holds the work of frame i and dt = the gap that ENDED at frame i's start (the frame
  // before it took dt ms); a long dt is caused by the previous frame's work, the work between
  // the two callbacks, or the GPU.
  const iDt = cols.indexOf("dt");
  const typical = rows.filter((r) => r[iDt] > 0 && r[iDt] < 20);
  const mean = (rs: number[][], i: number) => (rs.length ? rs.reduce((a, r) => a + r[i], 0) / rs.length : 0);
  const typicalMeans = Object.fromEntries(cols.map((c, i) => [c, +mean(typical, i).toFixed(3)]));
  const longIdx = rows.map((r, i) => [r[iDt], i] as const).filter(([d]) => d >= longMs).map(([, i]) => i);
  const fmt = (r: number[] | undefined) => (r ? Object.fromEntries(cols.map((c, i) => [c, r[i]]).filter(([, v]) => v !== 0)) : null);
  const long = longIdx.map((i) => ({ frame: i, dt: rows[i][iDt], at: at[i], prev: fmt(rows[i - 1]), self: fmt(rows[i]) }));
  // Sums over all frames of the one-off counters.
  const sums = Object.fromEntries(cols.filter((c) => c.startsWith("new.") || c === "readback" || c === "msg.n" || c === "heap.dropMB").map((c) => [c, +rows.reduce((a, r) => a + r[cols.indexOf(c)], 0).toFixed(2)]));
  let traceLong: unknown = null;
  if (trace) {
    const mark = trace.find((e) => e.name === "hp.sync");
    if (mark) {
      const off = mark.ts / 1000 - syncNow; // trace ms = performance.now() + off
      const main = mark.pid;
      const names = new Map<string, string>();
      for (const e of trace) if (e.ph === "M" && e.name === "thread_name") names.set(`${e.pid}:${e.tid}`, String((e.args as { name?: string })?.name));
      const complete = trace.filter((e) => e.ph === "X" && e.dur !== undefined && e.dur >= 300);
      // CPU profile of the main thread (category disabled-by-default-v8.cpu_profiler): ProfileChunk events.
      const nodes = new Map<number, { fn: string; parent?: number }>();
      const samples: { t: number; node: number }[] = [];
      const profIds = new Set(trace.filter((e) => e.name === "Profile" && e.pid === main).map((e) => (e as unknown as { id: string }).id));
      const tByProf = new Map<string, number>();
      for (const e of trace) if (e.name === "Profile" && e.pid === main) tByProf.set((e as unknown as { id: string }).id, Number((e.args as { data: { startTime: number } }).data.startTime));
      for (const e of trace) {
        if (e.name !== "ProfileChunk" || !profIds.has((e as unknown as { id: string }).id)) continue;
        const pid = (e as unknown as { id: string }).id;
        const d = (e.args as { data: { cpuProfile?: { nodes?: { id: number; parent?: number; callFrame: { functionName: string; url: string; lineNumber: number } }[]; samples?: number[] }; timeDeltas?: number[] } }).data;
        for (const nd of d.cpuProfile?.nodes ?? []) nodes.set(nd.id, { fn: `${nd.callFrame.functionName || "(anon)"} ${(nd.callFrame.url ?? "").replace(/^.*\//, "")}:${nd.callFrame.lineNumber}`, parent: nd.parent });
        let t = tByProf.get(pid) ?? 0;
        const ss = d.cpuProfile?.samples ?? [];
        const dts = d.timeDeltas ?? [];
        for (let i = 0; i < ss.length; i++) {
          t += dts[i] ?? 0;
          samples.push({ t: t / 1000, node: ss[i] });
        }
        tByProf.set(pid, t);
      }
      traceLong = long.map((l) => {
        // The gap that ended at frame l: from the previous frame's start to this one's.
        const end = l.at + off;
        const start = end - l.dt;
        const over = complete.filter((e) => e.ts / 1000 < end && (e.ts + (e.dur ?? 0)) / 1000 > start);
        const byThread: Record<string, { name: string; ms: number; startMs: number }[]> = {};
        for (const e of over) {
          const th = `${e.pid === main ? "renderer" : "pid" + e.pid}:${names.get(`${e.pid}:${e.tid}`) ?? e.tid}`;
          (byThread[th] ??= []).push({ name: e.name, ms: +((e.dur ?? 0) / 1000).toFixed(2), startMs: +(e.ts / 1000 - start).toFixed(2) });
        }
        for (const k of Object.keys(byThread)) byThread[k] = byThread[k].sort((a, b) => b.ms - a.ms).slice(0, 12);
        // JavaScript of the main thread in this gap, from the sampling profiler: inclusive and self samples per function.
        const incl = new Map<string, number>();
        const self = new Map<string, number>();
        for (const s of samples) {
          if (s.t < start || s.t > end) continue;
          let id: number | undefined = s.node;
          const seen = new Set<string>();
          const leaf = nodes.get(id);
          if (leaf) self.set(leaf.fn, (self.get(leaf.fn) ?? 0) + 1);
          while (id !== undefined) {
            const nd = nodes.get(id);
            if (!nd) break;
            if (!seen.has(nd.fn)) {
              seen.add(nd.fn);
              incl.set(nd.fn, (incl.get(nd.fn) ?? 0) + 1);
            }
            id = nd.parent;
          }
        }
        const top = (m: Map<string, number>) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([f, c]) => `${c} ${f}`);
        return { frame: l.frame, dt: l.dt, byThread, jsInclusive: top(incl), jsSelf: top(self) };
      });
    } else traceLong = "sync mark not found in the trace";
  }
  // Frame-time summary as check 6 reads it (1 % low = 1000 / mean of the slowest 1 %).
  const dts = rows.map((r) => r[iDt]).filter((x) => x > 0).sort((a, b) => a - b);
  const k1 = Math.max(1, Math.round(dts.length * 0.01));
  const slow = dts.slice(-k1);
  const fpsSummary = dts.length ? { medianMs: +dts[Math.floor(dts.length / 2)].toFixed(2), low1Fps: +(1000 / (slow.reduce((a, b) => a + b, 0) / slow.length)).toFixed(2), maxMs: +dts[dts.length - 1].toFixed(2), shortShare: +(dts.filter((x) => x < 0.9 * (1000 / 60)).length / dts.length).toFixed(4) } : null;
  // Load-time warm-up frames (whole profile, the load included): frame time and render ms of each.
  const iWarm = prof.cols.indexOf("warm.frame");
  const iRender = prof.cols.indexOf("render");
  const warmFrames = iWarm < 0 ? [] : (prof.rows as number[][]).filter((r) => r[iWarm] > 0).map((r) => ({ dtMs: r[0], renderMs: r[iRender] }));
  const iPipe = cols.indexOf("new.pipelines");
  const pipelineFrames = iPipe < 0 ? [] : rows.map((r, i) => [i, r[iPipe], r[iDt]] as const).filter(([, p]) => p > 0).map(([i, p, d]) => ({ frame: i, pipelines: p, dtMs: d }));
  return { label, atStart, fpsSummary, pipelineFrames, warmFrames, frames: n, longCount: long.length, typicalFrames: typical.length, typicalMeans, sums, long, traceLong };
}

const served = await buildAndServe({ skipBuild: args.includes("--skip-build") });
const { browser } = await launchChrome();
const out: unknown[] = [];
try {
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: dpr });
  const page = await ctx.newPage();
  if (cpuThrottle > 1) {
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpuThrottle });
  }
  for (const tier of tiers) {
    const url = `${served.url}?state=B&slice=magneto&seed=1&tier=${tier}${args.includes("--webgl2") ? "&renderer=webgl2" : ""}${extra}`;
    await page.goto(url);
    await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.timing().navToFirstFrameMs !== null, null, { timeout: 180000 });
    const r = await runTour(page, `${tier}${args.includes("--webgl2") ? " webgl2" : ""}`);
    out.push(r);
    console.error(`${r.label}: ${r.frames} frames, ${r.longCount} >= ${longMs} ms; ${JSON.stringify(r.fpsSummary)}; sums ${JSON.stringify(r.sums)}`);
  }
  await ctx.close();
} finally {
  await browser.close();
  await served.close();
}
const text = JSON.stringify(out, null, 1);
const jf = opt("--json");
if (jf) writeFileSync(jf, text);
else console.log(text);
