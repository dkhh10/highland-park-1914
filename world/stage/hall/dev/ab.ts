// GPU cost of two states of the hall by turns in one run: the one in this worktree (new) and one from another folder (old).
// Two pages of one browser, every frame waiting for the GPU, the camera moving. The pass "temporal upscaling" does the same
// work in both and serves as the measure of what else the machine is doing.
//
//   tools/gpu_lock.sh hall-ab npx tsx world/stage/hall/dev/ab.ts --old ../other --cam "806.5,287,5.45,14,-6;door" [--year both] [--rounds 8] [--n 16] [--off men,cars,audio]
import { loadavg } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseView, viewToWorld } from "../../core/cameras";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");
const arg = (n: string, d: string): string => { const i = process.argv.indexOf(`--${n}`); return i >= 0 && i + 1 < process.argv.length ? process.argv[i + 1] : d; };
const [W, H] = arg("size", "2560x1440").split("x").map(Number), n = Number(arg("n", "16")), rounds = Number(arg("rounds", "8")), sec = Number(arg("t", "60"));
const years = arg("year", "both") === "both" ? ["1913", "1914"] : [arg("year", "1914")], cams = arg("cam", "start").split(";");
const med = (v: number[], f = 0.5) => { const s = [...v].sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) * f)] : NaN; };
const { createServer } = await import("vite");
const { chromium } = await import("playwright-core");
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist", "--enable-webgpu-developer-features", "--disable-dawn-features=timestamp_quantization"] });
const open = async (from: string) => {
  process.env.STAGE_FROM = from;
  const server = await createServer({ configFile: resolve(REPO, "world/stage/vite.config.ts"), logLevel: "error", server: { port: 0, hmr: false, watch: null } });
  await server.listen();
  const p = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await p.addInitScript("globalThis.__name = (f) => f");
  p.on("console", (m) => { if (m.type() === "error") console.log("[page]", m.text().slice(0, 500)); });
  await p.goto(`${server.resolvedUrls!.local[0]}?${new URLSearchParams({ capture: "1", year: years[0], off: arg("off", "men,cars,audio") })}`);
  await p.waitForFunction(() => (window as any).__stage || (window as any).__stageError, undefined, { timeout: 420_000 });
  return { server, p };
};
const pages = { old: await open(`hall=${arg("old", "")}`), new: await open("") };
type K = keyof typeof pages;
try {
  for (const y of years) {
    for (const k of ["old", "new"] as K[]) await pages[k].p.evaluate(async ({ y, sec }) => { const s = (window as any).__stage; if (!s) throw new Error((window as any).__stageError); await s.load(y); await s.seek(sec); }, { y, sec });
    for (const c of cams) {
      const P = viewToWorld(parseView(c)), G: Record<K, { scene: number[]; rel: number[]; sun: number[]; all: number[]; tris: number }> = { old: { scene: [], rel: [], sun: [], all: [], tris: 0 }, new: { scene: [], rel: [], sun: [], all: [], tris: 0 } };
      for (let r = -1; r < rounds; r++) for (const k of (r % 2 ? ["old", "new"] : ["new", "old"]) as K[]) {
        const q = await pages[k].p.evaluate(async ({ P, n }) => {
          const s = (window as any).__stage, go = async (n: number, k0: number) => { for (let k = 0; k < n; k++) { const a = (k0 + k) / 30; s.move(P[0], P[1], P[2] - a * 0.5, P[3] + Math.sin(a * 2) * 0.12, P[4]); await s.step(1000 / 60); await s.wait(); } };
          s.look(...P); await go(4, 0); await s.passes(); await go(n, 4);
          return { f: (await s.passes()).slice(1), t: s.info().triangles };
        }, { P: [...P], n });
        if (r < 0) continue; // the first round makes the pipelines
        const m = (f: (r: any) => number) => med(q.f.map(f)), g = G[k];
        g.scene.push(m((r) => r.scene ?? 0)); g.rel.push(m((r) => (r.scene ?? 0) / r["temporal upscaling"])); g.sun.push(m((r) => r["sun shadow"] ?? 0)); g.all.push(m((r) => Object.entries(r).reduce((s, [k, v]) => (k === "frame" ? s : s + (v as number)), 0))); g.tris = q.t;
      }
      if (arg("shots", "")) for (const k of ["old", "new"] as K[]) { await pages[k].p.evaluate(async (P) => { const s = (window as any).__stage; s.look(...P); for (let i = 0; i < 24; i++) { await s.step(1000 / 60); await s.wait(); } }, P); await pages[k].p.screenshot({ path: `${arg("shots", "")}/${y}_${cams.indexOf(c)}_${k}.jpg`, type: "jpeg", quality: 88 }); }
      const d = (f: "scene" | "rel" | "all") => { const x = G.new[f].map((v, i) => v - G.old[f][i]); return `${med(x).toFixed(2)} (${med(x, 0.25).toFixed(2)}..${med(x, 0.75).toFixed(2)})`; };
      console.log(`${y} ${c}, load ${loadavg()[0].toFixed(0)}: ${(["old", "new"] as K[]).map((k) => `${k} scene ${med(G[k].scene).toFixed(2)} ms best ${med(G[k].scene, 0).toFixed(2)}, x control ${med(G[k].rel).toFixed(2)}, shadow ${med(G[k].sun).toFixed(2)}, all ${med(G[k].all).toFixed(2)}, ${(G[k].tris / 1e6).toFixed(2)} M`).join(" | ")} | new - old: scene ${d("scene")}, x control ${d("rel")}, all ${d("all")}`);
    }
  }
} finally { await browser.close(); for (const k of ["old", "new"] as K[]) await pages[k].server.close(); }
process.exit(0);
