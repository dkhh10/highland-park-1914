// Frontend diagnosis (performance regression hunt, D043 item 6; not a check, never scored):
// repeats check 6's tour protocol (scorer/ui/check_perf.ts: same viewport, same URL, same tier
// order in one tab, tour camera, 60x, 2 s warm-up, 20 s of rAF frame times) several times, each
// run in a fresh Chrome (cold shader cache, as each check 6 run), and keeps per frame the
// FrameProfiler row (world/src/perf.ts) so that every hitch can be classified by what happened in
// the frame before it: new pipelines or programs (compiles), texture or geometry uploads, heap
// drops (GC), worker messages (sim snapshots), the update sections. The load step of check 6 is
// left out (it only warms the HTTP layer, which is disabled for its loads anyway).
//
//   npx tsx tools/fe_checks/hitch_runs.ts [--runs 3] [--seconds 20] [--skip-build]
//        [--configs webgpu:high,webgpu:medium,webgpu:low,webgl2:medium] [--url-extra "&diag=pipes"]
//        [--json out.json]
//
// Competing load (CPU outside this run's own process tree, D012) is sampled as check 6 does and
// written with the result; runs taken under load are diagnosis only.

declare const window: any;
declare const document: any;

import { writeFileSync } from "node:fs";
import type { Page } from "playwright-core";
import { buildAndServe, launchChrome } from "../../scorer/ui/harness";
import { CompetingLoadSampler } from "../../scorer/lib/proc_load";

const args = process.argv.slice(2);
const opt = (k: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : null);
const runs = Number(opt("--runs") ?? 3);
const seconds = Number(opt("--seconds") ?? 20);
const extra = opt("--url-extra") ?? "";
const configs = (opt("--configs") ?? "webgpu:high,webgpu:medium,webgpu:low,webgl2:medium").split(",").map((s) => {
  const [r, t] = s.split(":");
  return { renderer: r, tier: t };
});

const sampler = new CompetingLoadSampler(process.ppid, 5000);
await sampler.start();

async function ready(page: Page): Promise<void> {
  await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.timing().navToFirstFrameMs !== null, null, { timeout: 180000 });
}

function stats(times: number[]) {
  const s = times.filter((x) => x > 0).sort((a, b) => a - b);
  const k1 = Math.max(1, Math.round(s.length * 0.01));
  const slow = s.slice(-k1);
  return {
    frames: s.length,
    medianMs: +s[Math.floor(s.length / 2)].toFixed(2),
    low1Fps: +(1000 / (slow.reduce((a, b) => a + b, 0) / slow.length)).toFixed(2),
    p99Fps: +(1000 / s[Math.min(s.length - 1, Math.floor(s.length * 0.99))]).toFixed(2),
    maxMs: +s[s.length - 1].toFixed(1),
    hitches25: s.filter((x) => x > 25).length,
    hitches50: s.filter((x) => x > 50).length,
    hitches100: s.filter((x) => x >= 100).length,
  };
}

async function tour(page: Page) {
  await page.selectOption('[data-testid="camera-mode"]', "tour");
  await page.selectOption('[data-testid="time-speed"]', "60");
  if (!(await page.evaluate(() => window.__hp.getState().time.running))) await page.click('[data-testid="time-play"]');
  await page.evaluate(() => (document as any).activeElement?.blur?.());
  // Page time at which the load stage turns "complete" (dressing, full lightmaps, bodies).
  await page.evaluate(() => {
    window.__stageCompleteT = window.__hp.lighting().loadStage === "complete" ? -1 : null;
    const iv = setInterval(() => {
      if (window.__hp.lighting().loadStage === "complete") {
        if (window.__stageCompleteT === null) window.__stageCompleteT = performance.now();
        clearInterval(iv);
      }
    }, 50);
  });
  await page.waitForTimeout(2000);
  const stage0 = await page.evaluate(() => window.__hp.lighting().loadStage);
  const warm0 = await page.evaluate(() => window.__hp.scene().warm ?? null);
  const crowd0 = await page.evaluate(() => { const c = window.__hp.scene().crowd; return c ? { near: c.near, far: c.far, proxies: c.proxies, bodiesReady: c.bodiesReady?.length } : null; });
  const f0 = await page.evaluate(() => window.__hp.health().frames);
  const times: number[] = [];
  let seen = f0;
  const end = Date.now() + seconds * 1000;
  while (Date.now() < end) {
    await page.waitForTimeout(Math.min(4000, end - Date.now()));
    const { frames, ft } = await page.evaluate(() => ({ frames: window.__hp.health().frames, ft: window.__hp.frameTimes() as number[] }));
    const n = Math.min(frames - seen, ft.length);
    times.push(...ft.slice(ft.length - n));
    seen = frames;
  }
  const nTour = seen - f0;
  const prof = await page.evaluate((n: number) => window.__hp.frameProfile(n + 2), nTour);
  const stage1 = await page.evaluate(() => window.__hp.lighting().loadStage);
  const stageCompleteT = (await page.evaluate(() => window.__stageCompleteT)) as number | null;
  const render = await page.evaluate(() => window.__hp.render());
  const warm1 = await page.evaluate(() => window.__hp.scene().warm ?? null);
  await page.click('[data-testid="time-play"]');
  const cols: string[] = prof.cols;
  const rows: number[][] = prof.rows;
  const iDt = cols.indexOf("dt");
  // Row i: the work done in frame i; its dt is the interval that ended at frame i's start, so a
  // long dt in row i is caused by row i-1's work (or by work outside the frame callback).
  const pick = (r: number[] | undefined) => (r ? Object.fromEntries(cols.map((c, i) => [c, +r[i].toFixed(2)]).filter(([c, v]) => c !== "heapMB" && (v as number) !== 0 && ((v as number) >= 0.5 || String(c).startsWith("new.") || String(c).startsWith("msg.")))) : null);
  const hitches = rows
    .map((r, i) => ({ i, dt: r[iDt] }))
    .filter((x) => x.i > 0 && x.dt > 25)
    .map((x) => ({ frame: x.i, at: prof.at[x.i], dt: +x.dt.toFixed(1), prev: pick(rows[x.i - 1]), self: pick(rows[x.i]) }));
  const tag = (h: (typeof hitches)[number]) => {
    const p = h.prev ?? {};
    const t: string[] = [];
    if ((p["new.pipelines"] ?? 0) > 0 || (p["new.programs"] ?? 0) > 0) t.push("compile");
    if ((p["new.textures"] ?? 0) > 0) t.push("texture");
    if ((p["new.geometries"] ?? 0) > 0) t.push("geometry");
    if ((p["heap.dropMB"] ?? 0) > 1) t.push("gc");
    if ((p["work"] ?? 0) > 12) t.push("cpu>12ms");
    return t.length ? t.join("+") : "none";
  };
  const byTag: Record<string, number> = {};
  for (const h of hitches) byTag[tag(h)] = (byTag[tag(h)] ?? 0) + 1;
  const iWork = cols.indexOf("work");
  const work = iWork >= 0 ? rows.map((r) => r[iWork]).sort((a, b) => a - b) : [];
  // Compact per-frame series of the tour (selected columns), for timing hitches against events.
  const keep = ["dt", "work", "render", "warm.frame", "warm", "nodes.ms", "upd.stock", "upd.crowd", "lit", "msg.view", "msg.n", "new.pipelines", "new.programs", "new.textures", "new.geometries", "heap.dropMB"].filter((c) => cols.includes(c));
  const series = { t0: prof.at[0], cols: keep, rows: rows.map((r, i) => [+(prof.at[i] - prof.at[0]).toFixed(1), ...keep.map((c) => +r[cols.indexOf(c)].toFixed(2))]) };
  return {
    ...stats(times), backend: render.backend, tier: render.tier, stageAtStart: stage0, stageAtEnd: stage1, warmAtStart: warm0, warmAtEnd: warm1, crowdAtStart: crowd0, navToCompleteMs: typeof stageCompleteT === "number" && stageCompleteT > 0 ? Math.round(stageCompleteT) : null,
    stageCompleteAfterTourStartMs: stageCompleteT === null ? null : stageCompleteT < 0 ? "before" : Math.round(stageCompleteT - prof.at[0]), series,
    workMedianMs: work.length ? +work[Math.floor(work.length / 2)].toFixed(2) : null, workP99Ms: work.length ? +work[Math.floor(work.length * 0.99)].toFixed(2) : null,
    hitchesByTag: byTag, hitches, frameTimesMs: times.map((x) => +x.toFixed(2)), profCols: cols,
  };
}

const startedAt = Date.now();
const served = await buildAndServe({ skipBuild: args.includes("--skip-build") });
const out: { runs: unknown[]; load?: unknown } = { runs: [] };
try {
  for (let r = 0; r < runs; r++) {
    const { browser } = await launchChrome();
    try {
      const ctx = await browser.newContext({ viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      const base = `${served.url}?state=B&slice=magneto&seed=1`;
      const res: unknown[] = [];
      for (const c of configs) {
        const t0 = Date.now();
        await page.goto(`${base}&tier=${c.tier}${c.renderer === "webgl2" ? "&renderer=webgl2" : ""}${extra}`);
        await ready(page);
        const t = await tour(page);
        res.push({ config: `${c.renderer} ${c.tier}`, s0: Math.round((t0 - startedAt) / 1000), ...t });
        const { hitches: _h, frameTimesMs: _f, profCols: _c, series: _s, ...brief } = t as Record<string, unknown>;
        console.error(JSON.stringify({ run: r, config: `${c.renderer} ${c.tier}`, ...brief }));
      }
      out.runs.push({ run: r, results: res });
      await ctx.close();
    } finally {
      await browser.close();
    }
  }
} finally {
  await served.close();
  await sampler.stop();
}
const s = sampler.samples;
out.load = { peakCompetingCores: Math.max(0, ...s.map((x) => x.competingCores)), meanCompetingCores: +(s.reduce((a, x) => a + x.competingCores, 0) / Math.max(1, s.length)).toFixed(2), samples: s.map((x) => ({ competing: x.competingCores, top: x.topCompeting?.slice(0, 3) })) };
const jf = opt("--json");
if (jf) writeFileSync(jf, JSON.stringify(out));
console.error(JSON.stringify(out.load).slice(0, 400));
