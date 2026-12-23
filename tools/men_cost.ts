// What the foot lock (feet.ts) and the hands on parts (reach.ts) cost the main thread in the browser, by turns within one run: men.update timed in blocks
// without both, with the feet, with feet and hands. Medians; the differences are taken block against block, because the machine is shared.
//   tools/gpu_lock.sh men-cost npx tsx tools/men_cost.ts "1914:60:start;1914:80.5:806.5,420.5,5.3,8,-14" [rounds, default 24]
import { loadavg } from "node:os"; import { resolve } from "node:path";
import { parseView, viewToWorld } from "../world/stage/core/cameras";
const [views = "1914:60:start", rounds = "24"] = process.argv.slice(2), REPO = resolve(import.meta.dirname, "..");
const { createServer } = await import("vite"); const { chromium } = await import("playwright-core");
const s = await createServer({ configFile: resolve(REPO, "world/stage/vite.config.ts"), logLevel: "error", server: { port: 0, hmr: false, watch: null } }); await s.listen();
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist"] });
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 }); await p.addInitScript("globalThis.__name = (f) => f"); p.on("pageerror", (e) => console.log(e.message));
  await p.goto(`${s.resolvedUrls!.local[0]}?capture=1&year=1914&set=scale=0.55`); await p.waitForFunction(() => (window as any).__stage || (window as any).__stageError, undefined, { timeout: 420_000 });
  for (const v of views.split(";")) {
    const [year, t, cam] = v.split(":"), P = [...viewToWorld(parseView(cam))];
    const r = await p.evaluate(async ({ year, t, P, rounds }) => {
      const S = (window as any).__stage, men = S.modules.find((m: any) => m.id === "men"), real = men.update; await S.load(year); await S.seek(t); S.look(...P); let ms = 0; men.update = function (f: any) { const q = performance.now(); real.call(men, f); ms = performance.now() - q; };
      const out: number[][] = [[], [], []]; const med = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1];
      for (let i = 0; i < 30; i++) { await S.step(1000 / 60); await S.wait(); }
      for (let k = 0; k < rounds; k++) for (const w of k % 2 ? [2, 1, 0] : [0, 1, 2]) { men.dev.feet = w > 0; men.dev.hands = w > 1; const l: number[] = []; for (let i = 0; i < 10; i++) { await S.step(1000 / 60); await S.wait(); if (i > 1) l.push(ms); } out[w].push(med(l)); }
      men.update = real; const d = (a: number, b: number) => { const l = out[a].map((x, i) => x - out[b][i]).sort((x, y) => x - y); return [l[l.length >> 2], l[l.length >> 1], l[(l.length * 3) >> 2]]; };
      return { none: med(out[0]), feet: d(1, 0), hands: d(2, 1), both: d(2, 0), stats: men.stats() };
    }, { year, t: Number(t), P, rounds: Number(rounds) });
    const f = (a: number[]) => `${a[1].toFixed(2)} (quarters ${a[0].toFixed(2)}..${a[2].toFixed(2)})`; console.log(`${v}\n  men.update without both ${r.none.toFixed(2)} ms; feet +${f(r.feet)}; hands +${f(r.hands)}; both +${f(r.both)}; load ${loadavg()[0].toFixed(0)}; ${JSON.stringify(r.stats)}`);
  }
} finally { await browser.close(); await s.close(); }
process.exit(0);
