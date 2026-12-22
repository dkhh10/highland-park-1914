// Where late frames come from, ours or the machine's. The live walkthrough and an empty page (one
// clear of the same canvas size per frame) run by turns in one browser; what is late on the empty
// page as well is not ours. Late frames of ours are put down to what happened in them.
//
//   tools/gpu_lock.sh smooth npx tsx tools/stage_smooth.ts --size 2560x1440 --rounds 3 --sec 8 [--trace]
import { loadavg } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const arg = (n: string, d: string): string => { const i = process.argv.indexOf(`--${n}`); return i >= 0 && i + 1 < process.argv.length ? process.argv[i + 1] : d; };
const [W, H] = arg("size", "2560x1440").split("x").map(Number), rounds = Number(arg("rounds", "3")), sec = Number(arg("sec", "8"));
if (arg("from", "")) process.env.STAGE_FROM = arg("from", "");
const { createServer } = await import("vite");
const server = await createServer({ configFile: resolve(REPO, arg("dir", "."), "world/stage/vite.config.ts"), logLevel: "error", server: { port: 0, hmr: false, watch: null } });
await server.listen();
const { chromium } = await import("playwright-core");
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist"] });

/** Runs before the page: notes every frame's start and end, GPU completion, pipelines made, bytes uploaded. */
const spy = () => {
  const w = window as any, F: any[] = (w.__f = []), raf = w.requestAnimationFrame.bind(w);
  let cur: any = null;
  w.requestAnimationFrame = (cb: (t: number) => void) => raf((t: number) => {
    const own = !cur || cur.t !== t;
    if (own) F.push((cur = { t, a: performance.now(), b: 0, g: 0, pipes: 0, bytes: 0, writes: 0, submits: 0, heap: (performance as any).memory?.usedJSHeapSize ?? 0 }));
    const c = cur;
    cb(t);
    c.b = performance.now();
    if (w.__q && own) void w.__q.onSubmittedWorkDone().then(() => { c.g = performance.now(); });
  });
  if (!w.GPUDevice) return;
  const wrap = (P: any, k: string, f: (c: any, a: any[]) => void) => { const g = P[k]; P[k] = function (...a: any[]) { if (cur) f(cur, a); return g.apply(this, a); }; };
  wrap(w.GPUDevice.prototype, "createRenderPipeline", (c) => c.pipes++);
  wrap(w.GPUDevice.prototype, "createRenderPipelineAsync", (c) => c.pipes++);
  wrap(w.GPUQueue.prototype, "writeBuffer", (c, a) => { c.writes++; c.bytes += a[4] !== undefined ? a[4] * (a[2].BYTES_PER_ELEMENT ?? 1) : a[2].byteLength; });
  const s = w.GPUQueue.prototype.submit; w.GPUQueue.prototype.submit = function (...a: any[]) { w.__q = this; if (cur) cur.submits++; return s.apply(this, a); };
};
const EMPTY = `<canvas width=${W} height=${H} style="width:100vw;height:100vh"></canvas><script type="module">
const d = await (await navigator.gpu.requestAdapter()).requestDevice(), c = document.querySelector("canvas").getContext("webgpu");
c.configure({ device: d, format: "bgra8unorm" });
const f = (t) => { const e = d.createCommandEncoder(); e.beginRenderPass({ colorAttachments: [{ view: c.getCurrentTexture().createView(), loadOp: "clear", storeOp: "store", clearValue: [Math.sin(t / 500) * .5 + .5, 0, 0, 1] }] }).end(); d.queue.submit([e.finish()]); requestAnimationFrame(f); };
requestAnimationFrame(f);</script>`;
const q = (v: number[], f: number) => { const s = [...v].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * f))] : NaN; };
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } }), empty = await browser.newPage({ viewport: { width: W, height: H } });
  for (const p of [page, empty]) await p.addInitScript("globalThis.__name = (f) => f"); // tsx names inner functions through this helper
  await page.addInitScript(spy); await empty.addInitScript(spy);
  await page.goto(server.resolvedUrls!.local[0]);
  await page.waitForFunction(() => !(document.getElementById("enter") as HTMLButtonElement).disabled, undefined, { timeout: 300_000 });
  await empty.route("**/empty", (r) => r.fulfill({ contentType: "text/html", body: EMPTY }));
  await empty.goto(`${server.resolvedUrls!.local[0].replace(/\/$/, "")}/empty`);
  await page.bringToFront();
  await page.click("#enter"); await page.evaluate(() => document.exitPointerLock());
  const cdp = await page.context().newCDPSession(page);
  const gc: [number, number, string][] = [];
  const total: Record<string, { n: number; late: number; vlate: number }> = {};
  const take = async (p: typeof page, name: string) => {
    await p.bringToFront(); await p.waitForTimeout(700);
    await p.evaluate(() => { (window as any).__f.length = 0; });
    if (p === page) { await page.keyboard.down("KeyW"); }
    const ev: any[] = [];
    if (p === page) {
      cdp.removeAllListeners("Tracing.dataCollected");
      cdp.on("Tracing.dataCollected", (e: any) => ev.push(...e.value));
      await cdp.send("Tracing.start", { transferMode: "ReportEvents", categories: "v8,devtools.timeline,disabled-by-default-v8.gc" } as never).catch(() => undefined);
      await page.evaluate(() => console.timeStamp(`sync ${performance.now()}`));
    }
    await p.waitForTimeout(sec * 1000);
    if (p === page) await page.keyboard.up("KeyW");
    const F = (await p.evaluate(() => (window as any).__f.slice())) as { t: number; a: number; b: number; g: number; pipes: number; bytes: number; writes: number; heap: number }[];
    gc.length = 0;
    if (p === page) {
      const done = new Promise((ok) => cdp.once("Tracing.tracingComplete", ok));
      await cdp.send("Tracing.end").catch(() => undefined); await done;
      const sync = ev.find((e) => /sync /.test(JSON.stringify(e.args ?? {}))), off = sync ? Number(/sync ([\d.]+)/.exec(JSON.stringify(sync.args))![1]) - sync.ts / 1000 : NaN;
      for (const e of ev) if (/^(MinorGC|MajorGC|V8\.GCScavenger|V8\.GCFinalizeMC|V8\.GCIncrementalMarking)/.test(e.name) && e.dur && e.pid === sync?.pid && e.tid === sync?.tid) gc.push([e.ts / 1000 + off, e.dur / 1000, e.name]);
    }
    const D = F.slice(1).map((f, i) => ({ d: f.t - F[i].t, ...F[i], work: F[i].b - F[i].a, gpu: F[i].g ? F[i].g - F[i].b : NaN, gc: gc.filter(([t, d]) => t + d > F[i].a && t < f.a).reduce((s, x) => s + x[1], 0) }));
    const late = D.filter((x) => x.d > 25), why: Record<string, number> = {};
    for (const x of late) { const k = x.pipes ? "shader build" : x.gc > 4 ? "garbage collection" : x.work > 14 ? "our main thread" : "main thread free: GPU or browser"; why[k] = (why[k] ?? 0) + 1; }
    const T = (total[name] ??= { n: 0, late: 0, vlate: 0 }); T.n += D.length; T.late += late.length; T.vlate += D.filter((x) => x.d > 60).length;
    console.log(`${name.padEnd(6)} frames ${D.length}, median ${q(D.map((x) => x.d), 0.5).toFixed(1)}, p95 ${q(D.map((x) => x.d), 0.95).toFixed(1)}, max ${q(D.map((x) => x.d), 1).toFixed(0)} ms; late ${late.length} (over 60 ms: ${D.filter((x) => x.d > 60).length}); main thread median ${q(D.map((x) => x.work), 0.5).toFixed(1)} p95 ${q(D.map((x) => x.work), 0.95).toFixed(1)}; submit to done median ${q(D.map((x) => x.gpu).filter(Number.isFinite), 0.5).toFixed(1)}; uploads ${(D.reduce((s, x) => s + x.bytes, 0) / D.length / 1e6).toFixed(2)} MB in ${(D.reduce((s, x) => s + x.writes, 0) / D.length).toFixed(0)} writes; collections ${gc.length} (${gc.reduce((s, x) => s + x[1], 0).toFixed(0)} ms, longest ${Math.max(0, ...gc.map((x) => x[1])).toFixed(1)}); load ${loadavg()[0].toFixed(0)}`);
    if (late.length && name !== "empty") console.log(`       ${Object.entries(why).map(([k, v]) => `${k} ${v}`).join(", ")}; worst: ${late.sort((a, b) => b.d - a.d).slice(0, 5).map((x) => `${x.d.toFixed(0)} ms (own ${x.work.toFixed(0)}, gc ${x.gc.toFixed(0)}, pipelines ${x.pipes}, GPU ${x.gpu.toFixed(0)})`).join(", ")}`);
  };
  await take(page, "1913");
  for (let r = 0; r < rounds; r++) {
    await take(empty, "empty");
    for (const y of ["1914", "1913"]) {
      await page.bringToFront();
      await page.click(`#years button[data-year="${y}"]`);
      if (arg("trace", "") || process.argv.includes("--trace")) await page.evaluate(() => (document.getElementById("trace")!.getAttribute("aria-pressed") === "true" ? 0 : document.getElementById("trace")!.click()));
      await take(page, y);
      await take(empty, "empty");
    }
  }
  console.log(Object.entries(total).map(([k, v]) => `${k}: ${((100 * v.late) / v.n).toFixed(1)} % late, ${((100 * v.vlate) / v.n).toFixed(1)} % over 60 ms of ${v.n}`).join("; "));
} finally { await browser.close(); await server.close(); }
process.exit(0);
