// What the cars cost on the GPU, taken apart: variants of one page by turns in one run, every frame waiting for the
// GPU, camera and simulation moving. Only differences between variants of the same round count.
//
//   tools/gpu_lock.sh cars npx tsx world/stage/cars/dev/cost.ts --year both --cam start,along --rounds 10 --variants none,far,flat
//
// The first variant is always "all" (the module as it is). Cost of a thing = all minus the variant without it.
import { loadavg } from "node:os";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseView, viewToWorld } from "../../core/cameras";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "../../../..");
const arg = (n: string, d: string): string => { const i = process.argv.indexOf(`--${n}`); return i >= 0 && i + 1 < process.argv.length ? process.argv[i + 1] : d; };
/** Code run in the page with D = module.dev, U = undo list. */
const VARIANTS: Record<string, string> = {
  all: "",
  none: "D.root.visible=false; U.push(()=>D.root.visible=true)",
  noshadow: "mesh('cars.shadow').visible=false; U.push(()=>mesh('cars.shadow').visible=true)",
  nonear: "mesh('cars.near').visible=false; U.push(()=>mesh('cars.near').visible=true)",
  nofar: "mesh('cars.far').visible=false; U.push(()=>mesh('cars.far').visible=true)",
  flat: "for (const k of ['near','far']) { const m=mesh('cars.'+k), o=m.material; m.material=flat(); U.push(()=>m.material=o); }",
  black: "for (const k of ['near','far']) { const m=mesh('cars.'+k), o=m.material; w.__black ??= (()=>{ const b=new T.MeshBasicNodeMaterial({color:0}); b.positionNode=D.mats.far.positionNode; return b; })(); m.material=w.__black; U.push(()=>m.material=o); }",
  marks: "swap('marks',{far:{marks:1}})",
  plain: "swap('plain',{far:{}})",
  coarse: "const b=D.view.bias; D.view.bias=b/2; U.push(()=>D.view.bias=b)",
  coarser: "const b=D.view.bias; D.view.bias=b/4; U.push(()=>D.view.bias=b)",
};
const [W, H] = arg("size", "2560x1440").split("x").map(Number), n = Number(arg("n", "20")), rounds = Number(arg("rounds", "8")), sec = Number(arg("t", "60"));
const names = ["all", ...arg("variants", "none,noshadow,nonear,nofar,flat,coarse,coarser").split(",")];
const years = arg("year", "both") === "both" ? ["1913", "1914"] : [arg("year", "1914")], cams = arg("cam", "start,along").split(arg("cam", "").includes(";") ? ";" : ",");
if (arg("from", "")) process.env.STAGE_FROM = arg("from", "");
const { createServer } = await import("vite");
const { chromium } = await import("playwright-core");
const server = await createServer({ configFile: resolve(REPO, "world/stage/vite.config.ts"), logLevel: "error", server: { port: 0, hmr: false, watch: null } });
await server.listen();
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist", "--enable-webgpu-developer-features", "--disable-dawn-features=timestamp_quantization"] });
const med = (v: number[], f = 0.5) => { const s = [...v].sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) * f)] : NaN; };
try {
  const p = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await p.addInitScript("globalThis.__name = (f) => f");
  p.on("console", (m) => { if (m.type() === "error") console.log("[page]", m.text().slice(0, 700)); });
  p.on("pageerror", (e) => console.log("[page]", e.message));
  const u = new URLSearchParams({ capture: "1", year: years[0], off: arg("off", "men,audio") });
  if (arg("tier", "")) u.set("tier", arg("tier", ""));
  await p.goto(`${server.resolvedUrls!.local[0]}?${u}`);
  await p.waitForFunction(() => (window as any).__stage || (window as any).__stageError, undefined, { timeout: 420_000 });
  for (const y of years) {
    await p.evaluate(async ({ y, sec }) => { const s = (window as any).__stage; if (!s) throw new Error((window as any).__stageError); await s.load(y); await s.seek(sec); }, { y, sec });
    for (const c of cams) {
      const P = viewToWorld(parseView(c)), G: Record<string, { gpu: number[]; scene: number[]; sun: number[]; tris: number }> = {};
      for (const k of names) G[k] = { gpu: [], scene: [], sun: [], tris: 0 };
      for (let r = -1; r < rounds; r++) for (const k of r % 2 ? names : [...names].reverse()) {
        const q = await p.evaluate(async ({ P, n, code }) => {
          const w = window as any, s = w.__stage, D = s.modules.find((m: any) => m.id === "cars").dev, U: (() => void)[] = [], T = s.THREE;
          const mesh = (name: string) => D.pool[name.split(".")[1]].mesh;
          const flat = () => { w.__flat ??= (() => { const m = new T.MeshStandardNodeMaterial({ color: 0x555555, roughness: 0.5 }); m.positionNode = D.mats.far.positionNode; return m; })(); return w.__flat; };
          const swap = (name: string, to: Record<string, any>) => { for (const k in to) { const m = mesh(`cars.${k}`), o = m.material; m.material = ((w.__sw ??= {})[name + k] ??= D.mats.make(to[k])); U.push(() => (m.material = o)); } };
          new Function("D", "U", "mesh", "flat", "swap", "w", "T", code)(D, U, mesh, flat, swap, w, T);
          const go = async (n: number, k0: number) => { for (let k = 0; k < n; k++) { const a = (k0 + k) / 30; s.move(P[0], P[1], P[2] - a * 0.5, P[3] + Math.sin(a * 2) * 0.12, P[4]); await s.step(1000 / 60); await s.wait(); } };
          s.look(...P); await go(5, 0); await s.passes(); await go(n, 5);
          const f = (await s.passes()).slice(1), t = s.info().triangles;
          for (const u of U) u();
          return { f, t };
        }, { P: [...P], n, code: VARIANTS[k] });
        if (r < 0) continue; // the first round only makes the pipelines
        const m = (f: (r: any) => number) => med(q.f.map(f));
        G[k].gpu.push(m((r) => Object.entries(r).reduce((s, [k, v]) => (k === "frame" ? s : s + (v as number)), 0))); G[k].scene.push(m((r) => r.scene ?? 0)); G[k].sun.push(m((r) => r["sun shadow"] ?? 0)); G[k].tris = q.t;
      }
      console.log(`${y} ${c} ${W}x${H}, load ${loadavg()[0].toFixed(0)}, ${rounds} rounds; columns: median, then median of (all - variant) with quarters`);
      for (const k of names) {
        const d = (a: number[], b: number[]) => { const x = b.map((v, i) => v - a[i]); return `${med(x).toFixed(2).padStart(6)} (${med(x, 0.25).toFixed(2)}..${med(x, 0.75).toFixed(2)})`; };
        console.log(`  ${k.padEnd(9)} scene ${med(G[k].scene).toFixed(2).padStart(6)} best ${med(G[k].scene, 0).toFixed(2)} saves ${d(G[k].scene, G.all.scene)} | shadow ${med(G[k].sun).toFixed(2)} saves ${d(G[k].sun, G.all.sun)} | GPU ${med(G[k].gpu).toFixed(2)} saves ${d(G[k].gpu, G.all.gpu)} | ${(G[k].tris / 1e6).toFixed(2)} M tris`);
      }
    }
  }
} finally { await browser.close(); await server.close(); }
process.exit(0);
