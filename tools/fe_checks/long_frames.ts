// Frontend diagnosis (defect pass 2026-12-10, item 4; not a check, never scored): what the long
// frames are once the load is complete. Opens the viewer (`?diag=pipes`: window.__pipeLog and
// window.__nodeLog), waits for world.loadStage "complete", then flies the same tour as check 6
// (scorer/ui/check_perf.ts) and reports: the frame-time summary as check 6 reads it, every frame
// at or over --long ms with the FrameProfiler row of the frame before it and of itself, the
// pipelines and node builds created during the tour (object and material), and with --trace the
// main-thread and GPU-process events and garbage collections overlapping each long frame.
//
//   npx tsx tools/fe_checks/long_frames.ts [--skip-build] [--renderer webgl2] [--tier medium]
//        [--seconds 30] [--speed 60] [--long 50] [--trace] [--viewport 2560x1440] [--json f] [--streaming] [--prior]
//
// The machine's load average is recorded at start and end: numbers taken under load are
// diagnosis only (check 6's trust rule, D012, is not applied here).

declare const window: any;
declare const document: any;

import { loadavg, cpus } from "node:os";
import { writeFileSync } from "node:fs";
import { buildAndServe, launchChrome } from "../../scorer/ui/harness";

const args = process.argv.slice(2);
const opt = (k: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : null);
const renderer = opt("--renderer");
const tier = opt("--tier") ?? "medium";
const seconds = Number(opt("--seconds") ?? 30);
const speed = Number(opt("--speed") ?? 60);
const longMs = Number(opt("--long") ?? 50);
const wantTrace = args.includes("--trace");
const [vw, vh] = (opt("--viewport") ?? "2560x1440").split("x").map(Number);
const extra = opt("--url-extra") ?? "";

interface TraceEvent { name: string; cat: string; ph: string; ts: number; dur?: number; pid: number; tid: number; args?: Record<string, unknown> }

const loadStart = { load1: +loadavg()[0].toFixed(2), cores: cpus().length };
const served = await buildAndServe({ skipBuild: args.includes("--skip-build") });
const { browser, how } = await launchChrome();
let out: Record<string, unknown> = {};
try {
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const q = `state=B&slice=magneto&seed=1&tier=${tier}&diag=pipes${renderer ? `&renderer=${renderer}` : ""}${extra}`;
  // --prior: first open the WebGPU high tier for 22 s in the same tab, as check 6 does before its WebGL2 run.
  if (args.includes("--prior")) {
    await page.goto(`${served.url}?state=B&slice=magneto&seed=1&tier=high`);
    await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.timing().navToFirstFrameMs !== null, null, { timeout: 180000 });
    await page.waitForTimeout(22000);
  }
  const t0 = Date.now();
  await page.goto(`${served.url}?${q}`);
  await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.timing().navToFirstFrameMs !== null, null, { timeout: 180000 });
  // --streaming: start as check 6 does (2 s after the first frame, load stage still "streaming").
  if (!args.includes("--streaming")) await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
  const stageAtTour = (await page.evaluate(() => window.__hp.lighting().loadStage)) as string;
  const completeAfterMs = Date.now() - t0;
  await page.selectOption('[data-testid="camera-mode"]', "tour");
  await page.selectOption('[data-testid="time-speed"]', String(speed));
  if (!(await page.evaluate(() => window.__hp.getState().time.running))) await page.click('[data-testid="time-play"]');
  await page.evaluate(() => (document as any).activeElement?.blur?.());
  await page.waitForTimeout(2000); // as check 6: the tour's first snapshots
  const nPipe0 = await page.evaluate(() => (window.__pipeLog ?? []).length);
  const nNode0 = await page.evaluate(() => (window.__nodeLog ?? []).length);
  if (wantTrace) await browser.startTracing(page, { categories: ["devtools.timeline", "disabled-by-default-devtools.timeline", "v8", "v8.execute", "blink.user_timing", "gpu", "gpu.service", "viz", "toplevel", "disabled-by-default-v8.gc"] });
  const syncNow: number = await page.evaluate(() => {
    performance.mark("hp.sync");
    return performance.now();
  });
  const f0 = await page.evaluate(() => window.__hp.health().frames);
  await page.waitForTimeout(seconds * 1000);
  const f1 = await page.evaluate(() => window.__hp.health().frames);
  const prof = await page.evaluate(() => window.__hp.frameProfile());
  const pipes = await page.evaluate((n: number) => (window.__pipeLog ?? []).slice(n), nPipe0);
  const nodes = await page.evaluate((n: number) => (window.__nodeLog ?? []).slice(n), nNode0);
  const allPipes = await page.evaluate(() => (window.__pipeLog ?? []).filter((p: { parent: string }) => !p.parent.startsWith("warm")));
  const timing = await page.evaluate(() => window.__hp.timing());
  let trace: TraceEvent[] | null = null;
  if (wantTrace) {
    const j = JSON.parse((await browser.stopTracing()).toString());
    trace = (Array.isArray(j) ? j : j.traceEvents) as TraceEvent[];
  }
  const n = f1 - f0;
  const cols: string[] = prof.cols;
  const rows: number[][] = prof.rows.slice(-n);
  const at: number[] = prof.at.slice(-n);
  const iDt = cols.indexOf("dt");
  const fmt = (r: number[] | undefined) => (r ? Object.fromEntries(cols.map((c, i) => [c, +r[i].toFixed(2)]).filter(([c, v]) => (v as number) >= 1 || (String(c).startsWith("new.") && (v as number) > 0))) : null);
  const dts = rows.map((r) => r[iDt]).filter((x) => x > 0).sort((a, b) => a - b);
  const k1 = Math.max(1, Math.round(dts.length * 0.01));
  const slow = dts.slice(-k1);
  const summary = { frames: dts.length, medianMs: dts[Math.floor(dts.length / 2)], p99Ms: dts[Math.min(dts.length - 1, Math.floor(dts.length * 0.99))], low1Fps: +(1000 / (slow.reduce((a, b) => a + b, 0) / slow.length)).toFixed(2), maxMs: dts[dts.length - 1], over50: dts.filter((x) => x >= 50).length, over100: dts.filter((x) => x >= 100).length };
  const long = rows.map((r, i) => ({ i, dt: r[iDt], at: at[i] })).filter((x) => x.dt >= longMs).map((x) => ({ frame: x.i, dt: +x.dt.toFixed(1), at: x.at, prev: fmt(rows[x.i - 1]), self: fmt(rows[x.i]) }));
  let traceLong: unknown = null;
  if (trace) {
    const mark = trace.find((e) => e.name === "hp.sync");
    const names = new Map<string, string>();
    for (const e of trace) if (e.ph === "M" && e.name === "thread_name") names.set(`${e.pid}:${e.tid}`, String((e.args as { name?: string })?.name));
    const complete = trace.filter((e) => e.ph === "X" && (e.dur ?? 0) >= 2000);
    const gcAll = trace.filter((e) => e.ph === "X" && /GC|Scavenge|MarkCompact|MinorMS/i.test(e.name) && (e.dur ?? 0) >= 1000);
    if (mark) {
      const off = mark.ts / 1000 - syncNow;
      traceLong = long.map((l) => {
        const end = l.at + off;
        const start = end - l.dt;
        const over = complete.filter((e) => e.ts / 1000 < end && (e.ts + (e.dur ?? 0)) / 1000 > start);
        const byThread: Record<string, string[]> = {};
        for (const e of over.sort((a, b) => (b.dur ?? 0) - (a.dur ?? 0))) {
          const th = `${e.pid === mark.pid ? "renderer" : `pid${e.pid}`}:${names.get(`${e.pid}:${e.tid}`) ?? e.tid}`;
          const list = (byThread[th] ??= []);
          if (list.length < 8) list.push(`${e.name} ${((e.dur ?? 0) / 1000).toFixed(1)} ms`);
        }
        const gc = gcAll.filter((e) => e.ts / 1000 < end && (e.ts + (e.dur ?? 0)) / 1000 > start).map((e) => `${e.name} ${((e.dur ?? 0) / 1000).toFixed(1)} ms`);
        return { frame: l.frame, dt: l.dt, gc, byThread };
      });
    } else traceLong = "sync mark not found";
  }
  const backend = (await page.evaluate(() => window.__hp.render().backend)) as string;
  const iWarm = cols.indexOf("warm.frame");
  const iPipe = cols.indexOf("new.pipelines");
  const iNodes = cols.indexOf("nodes.ms");
  const iTex = cols.indexOf("new.textures");
  const iHeap = cols.indexOf("heap.dropMB");
  // Each long frame classified by what the frame before it did (row i holds the work of frame i; dt ended at its start).
  const cls = long.map((l) => {
    const r = rows[l.frame - 1] ?? [];
    const tags: string[] = [];
    if (iWarm >= 0 && r[iWarm] > 0) tags.push("warm-up frame");
    if (iPipe >= 0 && r[iPipe] > 0) tags.push("new pipeline");
    if (iNodes >= 0 && r[iNodes] > 5) tags.push("node build");
    if (iTex >= 0 && r[iTex] > 0) tags.push("texture upload");
    if (iHeap >= 0 && r[iHeap] > 1) tags.push("heap drop (GC)");
    return tags.length ? tags.join(" + ") : "none of these (outside the frame's JS)";
  });
  const byClass: Record<string, number> = {};
  for (const c of cls) byClass[c] = (byClass[c] ?? 0) + 1;
  const stageAtEnd = (await page.evaluate(() => window.__hp.lighting().loadStage)) as string;
  out = {
    diag: "long_frames", browser: how, backend, tier, viewport: `${vw}x${vh}`, speed, seconds, measureStartT: Math.round(syncNow), timing, nonWarmPipelinesSinceLoad: allPipes, stageAtTour, stageAtEnd, longByCause: byClass, completeAfterMs, loadStart, loadEnd: { load1: +loadavg()[0].toFixed(2) },
    summary, pipelinesDuringTour: pipes, nodeBuildsDuringTour: nodes.length, nodeBuildsMs: +nodes.reduce((a: number, x: { ms: number }) => a + x.ms, 0).toFixed(1), nodeBuilds: nodes, long, traceLong,
  };
} finally {
  await browser.close();
  await served.close();
}
const text = JSON.stringify(out, null, 1);
const jf = opt("--json");
if (jf) writeFileSync(jf, text);
console.log(JSON.stringify({ ...out, nodeBuilds: undefined, long: (out.long as unknown[])?.length, traceLong: undefined }, null, 1));
