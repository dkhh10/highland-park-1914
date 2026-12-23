// Where the main thread goes while the men are drawn: CPU profile of the running viewer, self time per function.
//   tools/gpu_lock.sh men-profile npx tsx tools/men_profile.ts [year] [frames] [extra query, e.g. off=men]
import { resolve } from "node:path";
import { parseView, viewToWorld } from "../world/stage/core/cameras";
const [year = "1913", frames = "60", extra = ""] = process.argv.slice(2), REPO = resolve(import.meta.dirname, "..");
const { createServer } = await import("vite"); const { chromium } = await import("playwright-core");
const s = await createServer({ configFile: resolve(REPO, "world/stage/vite.config.ts"), logLevel: "error", server: { port: 0, hmr: false, watch: null } }); await s.listen();
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist"] });
try {
  const p = await browser.newPage({ viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 1 }); await p.addInitScript("globalThis.__name = (f) => f");
  p.on("pageerror", (e) => console.log(e.message));
  await p.goto(`${s.resolvedUrls!.local[0]}?capture=1&year=${year}&set=scale=0.55${extra ? "&" + extra : ""}`);
  await p.waitForFunction(() => (window as any).__stage || (window as any).__stageError, undefined, { timeout: 420_000 });
  const P = [...viewToWorld(parseView("start"))];
  const go = (n: number) => p.evaluate(async ({ P, n }) => { const s = (window as any).__stage; let t = 0; const g = s.pipe.render; s.pipe.render = function (...a: any[]) { const q = performance.now(); try { return g.apply(this, a); } finally { t += performance.now() - q; } }; for (let k = 0; k < n; k++) { const a = k / 30; s.move(P[0], P[1], P[2] - a * .5, P[3] + Math.sin(a * 2) * .12, P[4]); await s.step(1000 / 60); await s.wait(); } s.pipe.render = g; return t / n; }, { P, n });
  await p.evaluate(async (y) => { const s = (window as any).__stage; await s.load(y); await s.seek(60); }, year); await go(20);
  const c = await p.context().newCDPSession(p); await c.send("Profiler.enable"); await c.send("Profiler.setSamplingInterval", { interval: 200 }); await c.send("Profiler.start");
  const ms = await go(Number(frames)); const { profile } = await c.send("Profiler.stop");
  const self = new Map<string, number>(), total = new Map<string, number>(), at = new Map(profile.nodes.map((n) => [n.id, n])), up = new Map<number, number>(); for (const n of profile.nodes) for (const k of n.children ?? []) up.set(k, n.id);
  const nm = (n: any) => `${n.callFrame.functionName || "?"} ${n.callFrame.url.split("/").pop()?.split("?")[0]}:${n.callFrame.lineNumber + 1}`;
  profile.samples!.forEach((id, i) => { const d = profile.timeDeltas![i] / 1000 / Number(frames); const k = nm(at.get(id)); self.set(k, (self.get(k) ?? 0) + d); const seen = new Set<string>(); for (let q: number | undefined = id; q !== undefined; q = up.get(q)) { const z = nm(at.get(q)); if (!seen.has(z)) { seen.add(z); total.set(z, (total.get(z) ?? 0) + d); } } });
  const top = (m: Map<string, number>, n: number) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `  ${v.toFixed(2).padStart(7)}  ${k}`).join("\n");
  console.log(`${year} ${extra} submission ${ms.toFixed(1)} ms per frame\nself ms per frame\n${top(self, 25)}\ntotal ms per frame\n${top(total, 45)}`);
} finally { await browser.close(); await s.close(); }
process.exit(0);
