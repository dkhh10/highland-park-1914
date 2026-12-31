// The live ride as a visitor gets it, in a real Chrome window: how long does each picture stand? The films do not show it, for a capture waits for every picture.
//
//   npx vite build -c world/stage/vite.config.ts
//   tools/gpu_lock.sh live npx tsx tools/stage_live.ts --runs 2 --out build/live/now.json      each run is a new page: the ride, and at once again
//   ... --story                         the guided story (?story=1) instead of the ride
//   ... --why                           what the longest pictures went into: script, pipelines, bytes sent to the GPU, how long the GPU took
//   ... --story --wait 20 --until 3     the visitor reads the title for 20 s first; only the first 3 s of the story
//   ... --rides 1 --memory --max 100 --dist dist/stage --renderer webgl2 --profile build/live/a.cpuprofile --trace build/live/a.trace.json (Chrome's own trace, with garbage collection and the time each thread really ran) --heap build/live/a.heapprofile (who allocates)
//
// A picture stands from one drawn frame to the next (its number, main.ts), at the times the browser gives. The exit code is 1 when one stands
// longer than --max ms (100) or the GPU reports an error. With --story it is 1 too when the story's own clock stands for longer than --stand s (0.5) while pictures go on being drawn, or when the whole
// story takes more than --over s (1.5) longer than its scenes are long: until 31 December the story stood for up to 97 s and this tool did not see it, for it timed pictures only (D580). Look at the load that is printed: with other work on the machine the numbers mean little.

import { execFileSync } from "node:child_process";
import { createReadStream, mkdirSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { loadavg } from "node:os";
import { dirname, extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { SCENES } from "../world/stage/story/scenes";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const arg = (n: string, d: string): string => { const i = process.argv.indexOf(`--${n}`); return i >= 0 && i + 1 < process.argv.length ? process.argv[i + 1] : d; };
const has = (n: string) => process.argv.includes(`--${n}`);
const DIST = resolve(REPO, arg("dist", "dist/stage")), RUNS = Number(arg("runs", "1")), RIDES = Number(arg("rides", "2")), MAX = Number(arg("max", "100")), STORY = has("story");
const [W, H] = arg("size", "1600x900").split("x").map(Number);
type Row = [at: number, frame: number, ride: number, year: string, plant: number, level: number, note: string, scene: string, waits: { played: number; wanted: number } | null];
/** Stretches in which the story's own clock stands (s): from the first moment it was seen at a second of the story to the first at which it was seen farther. A page that hangs altogether is one too. */
const standing = (rows: readonly Row[], least: number) => { const out: { scene: string; at: number; plant: number; seconds: number; waits: Row[8] }[] = []; let from = rows[0], waits: Row[8] = null; for (const x of rows) { waits ??= x[8]; if (x[2] > from[2] + 1e-6 || x === rows[rows.length - 1]) { const d = (x[0] - from[0]) / 1000; if (d > least) out.push({ scene: from[7], at: +from[2].toFixed(2), plant: +from[4].toFixed(1), seconds: +d.toFixed(1), waits }); from = x; waits = null; } } return out; };
interface Live { frame: number; year: string; ride: { t: number; plant: number } | null; story: { t: number; plant: number; scene: string; total?: number; waits?: Row[8] } | null; governor: { level: number }; gaps: string[]; backend: string; ahead?: unknown }
declare const window: Window & { __stageLive(): Live; __stageError?: string; __rows: Row[]; __over: boolean; __begins: number; __keys: string[]; __first?: number; __ready?: number; __gpu: { tex: number; buf: number } };

const TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".wasm": "application/wasm", ".json": "application/json" };
let sent = 0;
const server = createServer((q, r) => {
  const p = normalize(decodeURIComponent(q.url!.split("?")[0])), f = join(DIST, p === "/" ? "index.html" : p);
  try { const n = statSync(f).size; sent += n; r.writeHead(200, { "Content-Type": TYPES[extname(f)] ?? "application/octet-stream", "Content-Length": n }); createReadStream(f).pipe(r); } catch { r.writeHead(404); r.end(); }
});
await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
const query = new URLSearchParams(arg("query", "")); if (has("why")) query.set("why", "1"); if (arg("renderer", "")) query.set("renderer", arg("renderer", ""));
const url = `http://127.0.0.1:${(server.address() as { port: number }).port}/?${query}${STORY ? "&story=1" : ""}`;
const load = () => loadavg()[0].toFixed(1), at = (v: number[], f: number) => +([...v].sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(v.length * f))] ?? 0).toFixed(1);
let bad = false;
const all: unknown[] = [];

for (let run = 1; run <= RUNS; run++) {
  sent = 0;
  const browser = await chromium.launch({ channel: "chrome", headless: !process.argv.includes("--headed"), args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist", "--mute-audio"] });
  try {
    const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2 }), errors: string[] = [];
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 300)); });
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript("globalThis.__name = (f) => f"); // the names that tsx puts into functions
    await page.addInitScript(() => {
      Element.prototype.requestPointerLock = () => Promise.resolve();
      const G = (window.__gpu = { tex: 0, buf: 0 }), D = (globalThis as any).GPUDevice?.prototype;
      if (D) {
        const bytes = (f: string) => (/rgba32/.test(f) ? 16 : /rgba16|rg32/.test(f) ? 8 : /^(bc[1-4]|etc2-rgb8|eac-r11)/.test(f) ? 0.5 : /^(bc|astc-4x4|etc2|eac)/.test(f) ? 1 : /rg16|rgba8|bgra8|rg11|rgb10|r32|depth24|depth32|rgb9/.test(f) ? 4 : /rg8|r16|depth16/.test(f) ? 2 : 1);
        const size = (d: any) => { const s = d.size, w = s.width ?? s[0], h = s.height ?? s[1] ?? 1, l = s.depthOrArrayLayers ?? s[2] ?? 1; let n = 0; for (let m = 0; m < (d.mipLevelCount ?? 1); m++) n += Math.max(1, w >> m) * Math.max(1, h >> m) * l; return n * bytes(d.format) * (d.sampleCount ?? 1); };
        const count = (make: string, k: "tex" | "buf", of: (d: any) => number) => { const f = D[make]; D[make] = function (d: any) { const o = f.call(this, d), n = of(d), end = o.destroy; let gone = false; G[k] += n; o.destroy = function () { if (!gone) { gone = true; G[k] -= n; } return end.call(this); }; return o; }; };
        count("createTexture", "tex", size); count("createBuffer", "buf", (d) => d.size);
      }
      const N = ((window as any).__why = { on: false, log: [] as number[][] }), n = [0, 0, 0, 0, 0, 0], P = (o: any, f: string, k: number, of: (a: any[]) => number) => { const g = o?.[f]; if (g) o[f] = function (...a: any[]) { const t = performance.now(), r = g.apply(this, a); n[k] += of(a); if (k < 2) n[5] += performance.now() - t; return r; }; };
      P(D, "createRenderPipeline", 0, () => 1); P(D, "createRenderPipelineAsync", 0, () => 1); P(D, "createComputePipeline", 0, () => 1); P(D, "createShaderModule", 1, () => 1);
      const Q = (globalThis as any).GPUQueue?.prototype; P(Q, "writeBuffer", 2, (a) => (a[4] !== undefined ? a[4] * (a[2].BYTES_PER_ELEMENT ?? 1) : a[2].byteLength)); P(Q, "writeTexture", 3, (a) => a[1].byteLength); P(D, "createBuffer", 4, (a) => a[0].size);
      let queue: any = null; if (Q) { const sub = Q.submit; Q.submit = function (l: any) { queue = this; return sub.call(this, l); }; }
      const raf = window.requestAnimationFrame.bind(window); let begun = 0, row: number[] | null = null;
      if (/[?&]why=1/.test(location.search)) window.requestAnimationFrame = (f) => raf((t) => { // several in one frame: added up
        if (t !== begun) { begun = t; n.fill(0); row = [t, 0, 0, 0, 0, 0, 0, 0, 0, performance.now() - t]; const r = row; if (N.on) { performance.mark(`picture ${N.log.length}`); N.log.push(r); } if (N.on) void Promise.resolve().then(() => queue?.onSubmittedWorkDone().then(() => { r[8] = performance.now() - t; })); }
        const a = performance.now(); f(t); row![1] += performance.now() - a; n.forEach((x, i) => { row![i + 2] = x; });
      });
      const look = () => { try { const s = window.__stageLive?.(); if (s?.frame) window.__first ??= performance.now(); } catch { /* not yet */ } if (document.body?.classList.contains("ready")) window.__ready = performance.now(); else requestAnimationFrame(look); };
      requestAnimationFrame(look);
    });
    const cdp = await page.context().newCDPSession(page), info = await browser.newBrowserCDPSession();
    const memory = async () => {
      const ids = ((await info.send("SystemInfo.getProcessInfo")) as { processInfo: { id: number }[] }).processInfo.map((p) => String(p.id)), top = execFileSync("top", ["-l", "1", "-stats", "pid,mem"]).toString().split("\n");
      const mb = top.map((l) => l.trim().split(/\s+/)).filter((l) => ids.includes(l[0])).reduce((a, l) => { const m = /([\d.]+)([KMG])/.exec(l[1]); return a + (m ? Number(m[1]) * { K: 1 / 1024, M: 1, G: 1024 }[m[2] as "K"]! : 0); }, 0);
      const g = await page.evaluate(() => window.__gpu); return { processes: Math.round(mb), textures: Math.round(g.tex / 1e6), buffers: Math.round(g.buf / 1e6) };
    };
    await page.goto(url);
    await page.waitForFunction(() => window.__ready || window.__stageError, undefined, { timeout: 300_000, polling: 100 });
    const err = await page.evaluate(() => window.__stageError); if (err) throw new Error(err);
    const start = { first: Math.round((await page.evaluate(() => window.__first)) ?? 0), ready: Math.round((await page.evaluate(() => window.__ready)) ?? 0), MB: +(sent / 1e6).toFixed(1) };
    console.log(`run ${run}: first picture ${(start.first / 1000).toFixed(1)} s, ready ${(start.ready / 1000).toFixed(1)} s, ${start.MB} MB, ${await page.evaluate(() => window.__stageLive().backend)}, load ${load()}`);
    if (!STORY) { await page.click("#enter"); await page.waitForTimeout(5000); }
    for (let n = 1; n <= (STORY ? 1 : RIDES); n++) {
      const before = load(), peak = { processes: 0, textures: 0, buffers: 0 }, prof = arg("profile", ""), trace = arg("trace", ""), parts: unknown[] = [];
      const mem = async () => { if (!has("memory")) return; const m = await memory(); for (const k of ["processes", "textures", "buffers"] as const) peak[k] = Math.max(peak[k], m[k]); };
      if (prof) { await cdp.send("Profiler.enable"); await cdp.send("Profiler.setSamplingInterval", { interval: 500 }); await cdp.send("Profiler.start"); }
      if (trace) { info.on("Tracing.dataCollected", (d) => { for (const e of d.value as { ph: string; name: string; dur?: number }[]) if ((e.ph === "X" && (e.dur! > 2000 || e.name === "FireAnimationFrame")) || e.name === "thread_name" || /^picture /.test(e.name)) parts.push(e); }); await info.send("Tracing.start", { transferMode: "ReportEvents", traceConfig: { recordMode: "recordAsMuchAsPossible", includedCategories: ["devtools.timeline", "v8", "disabled-by-default-v8.gc", "gpu", "blink.user_timing", "__metadata"], excludedCategories: ["*"] } } as never); }
      const heap = arg("heap", ""); if (heap) await cdp.send("HeapProfiler.startSampling", { samplingInterval: 65536, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true } as never);
      await page.evaluate((s) => { (window as any).__why.until = s; }, Number(arg("until", "1e9")));
      await page.evaluate((what) => {
        const why = (window as any).__why; why.on = true; why.log.length = 0; window.__rows = []; window.__over = false; window.__begins = 0; let on = false; const t0 = performance.now();
        const f = (t: number) => { const s = window.__stageLive(), R = what === "story" ? s.story : s.ride; if (!on && R) window.__begins = performance.now() - t0; on ||= !!R; if (R) window.__rows.push([t, s.frame, R.t, s.year, R.plant, s.governor.level, s.governor.note, s.story?.scene ?? "", s.story?.waits ?? null]); if (s.story?.total) Object.assign(window, { __total: s.story.total, __read: s.story.read }); if ((on && !R) || (R && R.t > why.until) || performance.now() - t0 > 600_000) window.__over = true; else requestAnimationFrame(f); };
        requestAnimationFrame(f);
      }, STORY ? "story" : "ride");
      if (STORY) { await page.waitForTimeout(1000 * Number(arg("wait", "0"))); await page.click("#enter"); } else await page.keyboard.press("r");
      await page.evaluate(() => { window.__keys = []; addEventListener("keydown", (e) => window.__keys.push(e.code), true); });
      while (!(await page.evaluate(() => window.__over))) { await mem(); await page.waitForTimeout(3000); }
      if (prof) writeFileSync(prof.replace(/(\.\w+)$/, `_${run}_${n}$1`), JSON.stringify((await cdp.send("Profiler.stop")).profile));
      if (heap) writeFileSync(heap.replace(/(\.\w+)$/, `_${run}$1`), JSON.stringify((await cdp.send("HeapProfiler.stopSampling")).profile));
      if (trace) { const all_ = new Promise((ok) => info.once("Tracing.tracingComplete", ok)); await info.send("Tracing.end"); await all_; writeFileSync(trace.replace(/(\.trace)?(\.\w+)$/, `_${run}$1$2`), `[${parts.map((e) => JSON.stringify(e)).join(",\n")}]`); }
      const rows = await page.evaluate(() => window.__rows), end = rows[rows.length - 1], keys = await page.evaluate(() => window.__keys);
      // the window is open to whoever sits at the machine: a key ends the ride, and what was measured is then not the ride
      if (end[3] !== "1914" || keys.length) errors.push(`the ride was broken off or disturbed: ended at ${end[2].toFixed(1)} s in ${end[3]}, keys: ${keys.join(" ") || "none"}`);
      const stood: { ms: number; at: number; year: string; plant: number }[] = [];
      let last = rows[0]; for (const x of rows) if (x[1] !== last[1]) { stood.push({ ms: x[0] - last[0], at: +x[2].toFixed(1), year: x[3], plant: +x[4].toFixed(0) }); last = x; }
      if (has("why")) {
        const log = (await page.evaluate(() => (window as any).__why.log)) as number[][], t0 = rows[0][0], of = new Map(rows.map((x) => [x[0], x]));
        const out = log.map((l, i) => ({ gap: i + 1 < log.length ? log[i + 1][0] - l[0] : 0, l })).filter((x) => of.has(x.l[0])).sort((a, b) => b.gap - a.gap).slice(0, 25).sort((a, b) => a.l[0] - b.l[0]);
        console.log("  story s | plant | stood ms | began late | script ms | pipelines, modules (ms) | buffers MB | textures MB | new buffers MB | GPU done after ms");
        for (const { gap, l } of out) { const x = of.get(l[0])!; console.log(`  ${x[2].toFixed(2)} | ${x[3]} ${x[4].toFixed(1)} | ${gap.toFixed(0)} | ${l[9].toFixed(1)} | ${l[1].toFixed(1)} | ${l[2]}, ${l[3]} (${l[7].toFixed(1)}) | ${(l[4] / 1e6).toFixed(2)} | ${(l[5] / 1e6).toFixed(2)} | ${(l[6] / 1e6).toFixed(2)} | ${l[8].toFixed(0)}`); }
        if (arg("whyout", "")) writeFileSync(resolve(REPO, `${arg("whyout", "")}_${run}.json`), JSON.stringify({ t0, log, rows }));
      }
      const ms = stood.map((s) => s.ms), over = (l: number) => ms.filter((x) => x > l).length, r = {
        run, ride: n, begins: +((await page.evaluate(() => window.__begins)) / 1000).toFixed(1), seconds: +((rows[rows.length - 1][0] - rows[0][0]) / 1000).toFixed(1), pictures: ms.length, median: at(ms, 0.5), p95: at(ms, 0.95), p99: at(ms, 0.99), longest: at(ms, 1), over50: over(51), over100: over(MAX),
        worst: [...stood].sort((a, b) => b.ms - a.ms).slice(0, 12).map((s) => `${Math.round(s.ms)} ms at ${s.at} s (${s.year} ${s.plant})`), loads: [before, load()], level: [Math.min(...rows.map((x) => x[5])), Math.max(...rows.map((x) => x[5]))], moves: rows.filter((x, i) => i && x[5] !== rows[i - 1][5]).map((x) => [+x[2].toFixed(1), x[5], x[6]]), notes: rows.filter((x, i) => i && x[6] !== rows[i - 1][6]).map((x) => `${x[2].toFixed(1)} ${x[6]}`), levels: Object.fromEntries([...new Set(rows.map((x) => x[5]))].sort((p, q) => p - q).map((l) => [l, +(rows.filter((x) => x[5] === l).length / rows.length).toFixed(2)])),
        ...(has("memory") ? { peak } : {}), ahead: await page.evaluate(() => window.__stageLive().ahead), errors: errors.splice(0), gaps: await page.evaluate(() => window.__stageLive().gaps.filter((g) => /stopped|failed/.test(g))),
      };
      if (STORY) {
        const total = ((await page.evaluate(() => (window as any).__total)) as number | undefined) ?? SCENES.reduce((n, q) => n + q.seconds, 0), whole = !has("until"), stands = standing(rows, Number(arg("stand", "0.5"))), late = +(r.seconds - total).toFixed(1), fault = stands.length > 0 || (whole && Math.abs(late) > Number(arg("over", "1.5")));
        Object.assign(r, { story: { plates: ((await page.evaluate(() => (window as any).__read)) as (boolean | null)[] | undefined)?.map((q) => (q ? "read" : "played")).join() ?? "played", nominal: +total.toFixed(1), took: r.seconds, ...(whole ? { late } : {}), stood: +stands.reduce((n, q) => n + q.seconds, 0).toFixed(1), stands } }); bad ||= fault;
        for (const q of stands) console.log(`  STANDS ${q.seconds} s in "${q.scene}" at ${q.at} s, plant ${q.plant}${q.waits ? `: waits for plates, ${q.waits.played} played of ${q.waits.wanted}` : ""}`);
        console.log(`  story: ${r.seconds} s, nominal ${total.toFixed(1)} s${whole ? `, ${late} s late` : ""}: ${fault ? "RED" : "ok"}`);
      }
      all.push({ ...start, ...r, stood: stood.filter((s) => s.ms > 25).map((s) => [s.at, Math.round(s.ms)]) });
      bad ||= r.over100 > 0 || r.errors.length > 0 || r.gaps.length > 0;
      console.log(JSON.stringify(r));
      await page.waitForTimeout(3000);
    }
  } catch (e) { bad = true; console.error("stage_live failed:", (e as Error).message); } finally { await browser.close(); }
}
server.close();
if (arg("out", "")) { const f = resolve(REPO, arg("out", "")); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, JSON.stringify(all, null, 1)); }
process.exit(bad ? 1 : 0);
