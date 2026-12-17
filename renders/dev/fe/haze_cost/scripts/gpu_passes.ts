// fe-haze-cost: GPU time per render pass (WebGPU timestamp queries, ?diag=perf&passes=1,
// world/src/passProfile.ts) and back-to-back bench frames (__hpBench: wall ms per frame =
// max(CPU submit, GPU), and CPU submit ms) on the check_perf tour, high tier, 2560x1440, uncapped.
// Usage: tsx gpu_passes.ts <url> <out.json> [secs=12] [benchPoints=6]
// 1. warm-up 2 s on the tour at 60x, reset the pass table, `secs` s of rAF intervals + pass GPU times.
// 2. then at `benchPoints` tour moments 1.5 s apart: __hpBench(60) (camera and sim held).
import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { execFileSync } from "node:child_process";
declare const window: any;
declare const document: any;
function machine() {
  const therm = +execFileSync("notifyutil", ["-g", "com.apple.system.thermalpressurelevel"], { encoding: "utf8" }).trim().split(" ").pop()!;
  const vm = execFileSync("vm_stat", { encoding: "utf8" });
  const pg = (k: string) => +(vm.match(new RegExp(`${k}:\\s+(\\d+)`))?.[1] ?? 0);
  const freeMB = Math.round(((pg("Pages free") + pg("Pages speculative")) * 16384) / 1048576);
  const sw = execFileSync("sysctl", ["-n", "vm.swapusage"], { encoding: "utf8" });
  const swapMB = Math.round(+(sw.match(/used = ([\d.]+)M/)?.[1] ?? NaN));
  const load1 = +execFileSync("sysctl", ["-n", "vm.loadavg"], { encoding: "utf8" }).trim().split(/\s+/)[1];
  // Chrome GPU processes on the machine (this probe's own included) and Blender processes: other agents' load.
  const ps = execFileSync("ps", ["-Ao", "comm"], { encoding: "utf8" });
  const chromeGpu = ps.split("\n").filter((l) => /Chrome Helper \(.*GPU\)/.test(l)).length;
  const blender = ps.split("\n").filter((l) => /Blender\.app\/Contents\/MacOS\/Blender$/.test(l)).length;
  // `pmset -g therm`: macOS thermal/performance warning levels and the CPU speed limit, one line, "Note:" text dropped.
  const pmset = execFileSync("pmset", ["-g", "therm"], { encoding: "utf8" }).split("\n").map((l) => l.replace(/^Note:\s*/, "").trim()).filter(Boolean).join("; ");
  return { therm, freeMB, swapMB, load1, chromeGpu, blender, pmset };
}
const [url, out, secsArg = "12", ptsArg = "6", posesFile = ""] = process.argv.slice(2);
const secs = Number(secsArg), pts = Number(ptsArg);
const m0 = machine();
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--enable-features=Vulkan", "--ignore-gpu-blocklist", "--disable-gpu-vsync", "--disable-frame-rate-limit"] });
const ctx = await browser.newContext({ viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 1 });
await ctx.addInitScript({ content: "window.__name = window.__name || ((f) => f); (() => { const P = (window.__tp = { t: [] }); let last = -1; const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (cb) => raf((t) => { if (t !== last) { last = t; P.t.push(t); } return cb(t); }); })();" });
const page = await ctx.newPage();
await page.goto(`${url}?state=B&slice=magneto&seed=1&tier=high&diag=perf&passes=1`);
await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.timing().navToFirstFrameMs !== null, null, { timeout: 180000 });
await page.selectOption('[data-testid="camera-mode"]', "tour");
await page.selectOption('[data-testid="time-speed"]', "60");
if (!(await page.evaluate(() => window.__hp.getState().time.running))) await page.click('[data-testid="time-play"]');
await page.evaluate(() => (document as any).activeElement?.blur?.());
await page.waitForTimeout(2000);
await page.evaluate(() => window.__hpPassesReset());
const m1 = machine();
const n0 = await page.evaluate(() => window.__tp.t.length);
await page.waitForTimeout(secs * 1000);
const t = await page.evaluate((n: number) => window.__tp.t.slice(n - 1), n0);
await page.waitForTimeout(300);
const passes = await page.evaluate(() => window.__hpPasses());
// Bench: at `pts` tour moments 1.5 s apart (poses recorded), or, with a poses file, at those fixed
// poses (setPoseFov, time paused) so every build benches the same views.
const bench: unknown[] = [];
const poses: any[] = [];
if (posesFile) {
  await page.click('[data-testid="time-play"]').catch(() => undefined);
  const P = JSON.parse(readFileSync(posesFile, "utf8"));
  for (const p of P) {
    await page.evaluate((x: any) => window.__hp.setPoseFov(x.position, x.yaw, x.pitch, x.hfovDeg ?? 70), p);
    await page.waitForTimeout(700);
    const b: any[] = [];
    for (let k = 0; k < 3; k++) b.push(await page.evaluate(() => window.__hpBench(60)));
    bench.push({ pose: p, runs: b, msPerFrame: Math.min(...b.map((x) => x.msPerFrame)), cpuMsPerFrame: Math.min(...b.map((x) => x.cpuMsPerFrame)) });
  }
} else {
  for (let i = 0; i < pts; i++) {
    poses.push(await page.evaluate(() => window.__hp.cameraPose()));
    bench.push(await page.evaluate(() => window.__hpBench(60)));
    await page.waitForTimeout(1500);
  }
}
const m2 = machine();
await browser.close();
const ft: number[] = [];
for (let i = 1; i < t.length; i++) ft.push(t[i] - t[i - 1]);
const gpuTotal = passes.passes.reduce((a: number, p: any) => a + (p.gpuMsPerCall ?? 0) * p.callsPerFrame, 0);
const res = { url, before: m0, start: m1, end: m2, frames: ft.length, meanMs: +(ft.reduce((a, b) => a + b, 0) / ft.length).toFixed(2), gpuMsPerFrameSum: +gpuTotal.toFixed(3), passes, bench, poses };
writeFileSync(out, JSON.stringify({ ...res, frameTimesMs: ft.map((x) => +x.toFixed(2)) }));
console.log(JSON.stringify({ ...res, passes: passes.passes.slice(0, 12) }));
