// D171 a: GPU frame cost without vsync. Method and tour of renders/dev/fe/perf_r17/scripts/uncapped_probe.ts
// (fresh Chrome, --disable-gpu-vsync --disable-frame-rate-limit, 2560x1440, check_perf tour at 60x, 2 s
// warm-up, `secs` of rAF intervals), plus machine state (thermal pressure, free memory, swap) at the
// start and end of the reading (plus `pmset -g therm`), and an optional extra query string.
// Usage: tsx uncapped.ts <url> <out.json> <tier> <webgpu|webgl2> <secs> [extraQuery] [js evaluated after ready, e.g. a ?diag=perf hook]
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
declare const window: any;
declare const document: any;
const [url, out, tier, rend, secsArg = "12", extra = "", evalJs = ""] = process.argv.slice(2);
const secs = Number(secsArg);
export function machine() {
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
const m0 = machine();
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--enable-features=Vulkan", "--ignore-gpu-blocklist", "--disable-gpu-vsync", "--disable-frame-rate-limit"] });
const ctx = await browser.newContext({ viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 1 });
await ctx.addInitScript({ content: "window.__name = window.__name || ((f) => f); (() => { const P = (window.__tp = { t: [] }); let last = -1; const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (cb) => raf((t) => { if (t !== last) { last = t; P.t.push(t); } return cb(t); }); })();" });
const page = await ctx.newPage();
await page.goto(`${url}?state=B&slice=magneto&seed=1&tier=${tier}${rend === "webgl2" ? "&renderer=webgl2" : ""}${extra}`);
await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.timing().navToFirstFrameMs !== null, null, { timeout: 180000 });
if (evalJs) await page.evaluate(evalJs);
await page.selectOption('[data-testid="camera-mode"]', "tour");
await page.selectOption('[data-testid="time-speed"]', "60");
if (!(await page.evaluate(() => window.__hp.getState().time.running))) await page.click('[data-testid="time-play"]');
await page.evaluate(() => (document as any).activeElement?.blur?.());
await page.waitForTimeout(2000);
const m1 = machine();
const n0 = await page.evaluate(() => window.__tp.t.length);
await page.waitForTimeout(secs * 1000);
const t = await page.evaluate((n: number) => window.__tp.t.slice(n - 1), n0);
const m2 = machine();
const render = await page.evaluate(() => window.__hp.render());
await browser.close();
const ft: number[] = [];
for (let i = 1; i < t.length; i++) ft.push(t[i] - t[i - 1]);
const s = [...ft].sort((a, b) => a - b);
const q = (p: number) => +s[Math.min(s.length - 1, Math.floor(s.length * p))].toFixed(2);
const u40 = ft.filter((x) => x < 40);
const res = { url, tier, rend, extra, evalJs, backend: render.backend, pixelRatio: render.pixelRatio ?? null, before: m0, start: m1, end: m2, frames: ft.length, medianMs: q(0.5), meanMs: +(ft.reduce((a, b) => a + b, 0) / ft.length).toFixed(2), meanUnder40Ms: +(u40.reduce((a, b) => a + b, 0) / u40.length).toFixed(2), p10Ms: q(0.1), p90Ms: q(0.9), p99Ms: q(0.99), maxMs: +s[s.length - 1].toFixed(1) };
writeFileSync(out, JSON.stringify({ ...res, frameTimesMs: ft.map((x) => +x.toFixed(2)) }));
console.log(JSON.stringify(res));
