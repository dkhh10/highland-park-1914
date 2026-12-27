// Two versions of the showpiece viewer against each other, in one run and by turns: the machine is
// shared, so single numbers mean little and only the paired difference counts.
//
//   tools/gpu_lock.sh ab npx tsx tools/stage_ab.ts --a build/stage/base --b . --year both --cam start,along --blocks 8
//   ... --aset ao=0 --bset ao=1            same code, other switches (also --aoff men, --bstandin men)
//
// Each block draws --n frames (24) of A, then of B, with the simulation running and the camera
// moving. Reported per version: main thread per frame (choreography, each module, submission) and
// GPU per frame (sum of its passes). Every frame waits for the GPU before the next one starts: with frames in the
// queue the work of other programs lands inside our passes, and the version that submits faster looks slower; then the median of the block-by-block differences B - A.
// "yardstick": passes that do the same work in every picture (bloom, curve and lens). An Apple GPU slows its clock until a picture just fits, so they take
// between one and two times their shortest. "one clock" is each frame's time with the yardstick at its shortest of this view: compare versions by that.

import { loadavg } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseView, viewToWorld } from "../world/stage/core/cameras";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const arg = (n: string, d: string): string => { const i = process.argv.indexOf(`--${n}`); return i >= 0 && i + 1 < process.argv.length ? process.argv[i + 1] : d; };
const [W, H] = arg("size", "2560x1440").split("x").map(Number), n = Number(arg("n", "24")), blocks = Number(arg("blocks", "8"));
const years = arg("year", "both") === "both" ? ["1913", "1914"] : [arg("year", "1913")], cams = arg("cam", "start,along").split(arg("cam", "").includes(";") ? ";" : ",");
if (arg("from", "")) process.env.STAGE_FROM = arg("from", "");
const { createServer } = await import("vite");
const { chromium } = await import("playwright-core");
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist", "--enable-webgpu-developer-features", "--disable-dawn-features=timestamp_quantization"] });
const servers: { close(): Promise<void> }[] = [];
const med = (v: number[], f = 0.5) => { const s = [...v].sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) * f)] : NaN; };
try {
  const pages = [];
  for (const k of ["a", "b"]) {
    const s = await createServer({ configFile: resolve(REPO, arg(k, "."), "world/stage/vite.config.ts"), logLevel: "error", server: { port: 0, hmr: false, watch: null } });
    await s.listen(); servers.push(s);
    const p = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    await p.addInitScript("globalThis.__name = (f) => f"); // tsx names inner functions through this helper
    p.on("console", (m) => { if (m.type() === "error") console.log(`[${k}]`, m.text().slice(0, 900)); });
    p.on("pageerror", (e) => console.log(`[${k}]`, e.message));
    const u = new URLSearchParams({ capture: "1", year: years[0] });
    for (const q of ["off", "standin", "tier"]) { const v = [arg(q, ""), arg(`${k}${q}`, "")].filter(Boolean).join(","); if (v) u.set(q, v); }
    for (const e of new URLSearchParams(arg(`${k}q`, ""))) u.set(...e); // --aq fast=old
    const set = [arg("set", ""), arg(`${k}set`, "")].filter(Boolean).join(",");
    if (set) u.set("set", set);
    await p.goto(`${s.resolvedUrls!.local[0]}?${u}`);
    await p.waitForFunction(() => (window as any).__stage || (window as any).__stageError, undefined, { timeout: 420_000 });
    await p.evaluate(() => {
      const w = window as any, s = w.__stage;
      if (!s) throw new Error(w.__stageError);
      w.__ms = {} as Record<string, number>;
      const wrap = (o: any, f: string, name: string) => { const g = o[f]; o[f] = function (...a: unknown[]) { const t = performance.now(); try { return g.apply(this, a); } finally { w.__ms[name] = (w.__ms[name] ?? 0) + performance.now() - t; } }; };
      wrap(s.pipe, "render", "submission");
      s.modules.forEach((m: any) => wrap(m, "update", m.id));
    });
    pages.push(p);
  }
  for (const y of years) {
    for (const p of pages) await p.evaluate(async (y) => { const s = (window as any).__stage; await s.load(y); await s.seek(60); const d = s.sims[y].director; if (!d.__w) { d.__w = 1; const g = d.frame; d.frame = function (...a: unknown[]) { const t = performance.now(); const r = g.apply(this, a); const m = (window as any).__ms; m.choreography = (m.choreography ?? 0) + performance.now() - t; return r; }; } }, y);
    for (const c of cams) {
      const riding = /^ride@(.+)/.exec(c), P = riding ? [Number(riding[1])] : viewToWorld(parseView(c)); // --cam ride@1050: on the ride with one car from that second of the plant on
      const run = async (p: (typeof pages)[0], n: number) => p.evaluate(async ({ P, n }) => {
        const w = window as any, s = w.__stage;
        const go = async (n: number, k0: number) => { for (let k = 0; k < n; k++) { const a = (k0 + k) / 30; if (P.length > 1) s.move(P[0], P[1], P[2] - a * 0.5, P[3] + Math.sin(a * 2) * 0.12, P[4]); await s.step(1000 / 60); await s.wait(); } };
        await go(6, 0); await s.wait(); await s.passes();
        w.__ms = {};
        const g: number[] = [], yard: number[] = [];
        for (let i = 0; i < n; i += 12) { await go(Math.min(12, n - i), 6 + i); for (const r of (await s.passes()).slice(1) as any[]) { g.push(Object.entries(r).reduce((s, [k, v]) => (k === "frame" ? s : s + (v as number)), 0)); yard.push((r.bloom ?? 0) + (r["curve and lens"] ?? 0)); } }
        const ms = Object.fromEntries(Object.entries(w.__ms).map(([k, v]) => [k, (v as number) / n]));
        return { ms: { ...ms, "main thread": Object.values(ms).reduce((a: number, b: any) => a + b, 0) } as Record<string, number>, gpu: g, yard, info: s.info() };
      }, { P: [...P], n });
      for (const p of pages) await p.evaluate(async ({ P, y }) => { const s = (window as any).__stage; if (P.length > 1) s.look(...P); else await s.rideTo(y, P[0]); for (let i = 0; i < 8; i++) await s.step(1000 / 60); }, { P: [...P], y });
      const R: Awaited<ReturnType<typeof run>>[][] = [[], []];
      for (let b = 0; b < blocks; b++) for (const k of b % 2 ? [1, 0] : [0, 1]) R[k].push(await run(pages[k], n));
      const short = med(R.flat().flatMap((r) => r.yard), 0.05);
      const get = (r: (typeof R)[0][0], k: string) => (k === "GPU" ? med(r.gpu) : k === "yardstick" ? med(r.yard) : k === "one clock" ? med(r.gpu.map((v: number, i: number) => (v * short) / r.yard[i])) : (r.ms[k] ?? 0));
      const keys = ["main thread", ...new Set(R.flat().flatMap((r) => Object.keys(r.ms)).filter((k) => k !== "main thread")), "GPU", "yardstick", "one clock"];
      console.log(`${y} ${c} ${W}x${H}, load ${loadavg()[0].toFixed(0)}, A ${JSON.stringify(R[0][0].info)}, B ${JSON.stringify(R[1][0].info)}`);
      for (const k of keys) {
        const a = R[0].map((r) => get(r, k)), b = R[1].map((r) => get(r, k)), d = b.map((v, i) => v - a[i]);
        console.log(`  ${k.padEnd(14)} A ${med(a).toFixed(2).padStart(6)}  B ${med(b).toFixed(2).padStart(6)}   B-A ${med(d).toFixed(2).padStart(6)}  (quarters ${med(d, 0.25).toFixed(2)} to ${med(d, 0.75).toFixed(2)})   best A ${med(a, 0).toFixed(2)} B ${med(b, 0).toFixed(2)}`);
      }
    }
  }
} finally {
  await browser.close();
  for (const s of servers) await s.close();
}
process.exit(0);
