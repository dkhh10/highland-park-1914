// Close pictures of single men in the hall itself, in its own light, at a fixed second of the plant: the same camera before and after a change.
//   tools/gpu_lock.sh face npx tsx tools/men_face.ts --shots tools/men_face.json [--only hero13,hero14] --out build/face/a [--size 1280x900] [--dense]
// A shot: { name, year, t (s of the plant), man, as?: [number, year] (whose looks he has), at: [degrees round him from his face, m from it, m above it], fov, look?: [m to his left, m up], wait? (s of life before the picture), secs?, fps?, follow? (the camera goes with him) }.
// With --dense only shots with `secs` are taken, as rows of pictures. --vary 'a=code;b=code' (S = __stage) takes every shot once per piece of code, run in the page first (uniforms, for proof); or a .json file { a: code }.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
const REPO = resolve(import.meta.dirname, ".."), arg = (n: string, d = "") => { const i = process.argv.indexOf("--" + n); return i > 0 ? process.argv[i + 1] : d; };
interface Shot { name: string; year: string; t: number; man: string; as?: [number, string]; at: [number, number, number]; fov: number; look?: [number, number]; wait?: number; secs?: number; fps?: number }
const dense = process.argv.includes("--dense"), only = arg("only").split(",").filter(Boolean), shots = (JSON.parse(readFileSync(resolve(REPO, arg("shots", "tools/men_face.json")), "utf8")) as Shot[]).filter((s) => (only.length ? only.includes(s.name) : true) && (!dense || s.secs)), out = resolve(REPO, arg("out", "build/face/now")), [W, H] = arg("size", "1280x900").split("x").map(Number);
const vary: string[][] = arg("vary").endsWith(".json") ? Object.entries(JSON.parse(readFileSync(resolve(REPO, arg("vary")), "utf8"))) as string[][] : arg("vary") ? arg("vary").split(";").map((v) => [v.slice(0, v.indexOf("=")), v.slice(v.indexOf("=") + 1)]) : [["", ""]];
mkdirSync(out, { recursive: true });
const { createServer } = await import("vite"), { chromium } = await import("playwright-core");
const server = await createServer({ configFile: resolve(REPO, "world/stage/vite.config.ts"), logLevel: "error", server: { port: 0, hmr: false, watch: null } }); await server.listen();
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist"] });
let failed = false;
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: Number(arg("dpr", "1")) }); await page.addInitScript("globalThis.__name = (f) => f");
  page.on("console", (m) => { if (m.type() === "error") { console.log("[page]", m.text().slice(0, 1500)); if (/pipeline|Shader|WGSL/i.test(m.text())) failed = true; } }); page.on("pageerror", (e) => console.log("[error]", e.message));
  await page.goto(`${server.resolvedUrls!.local[0]}?capture=1&off=audio&words=0&year=${shots[0].year}${arg("set") ? "&set=" + arg("set") : ""}`); await page.waitForFunction(() => (window as any).__stage || (window as any).__stageError, undefined, { timeout: 420_000 });
  let last = "";
  for (const s of shots) {
    const key = `${s.year}@${s.t}`;
    await page.evaluate(async ({ s, again }) => {
      const S = (window as any).__stage, url = "/men/cast.ts", cast = await import(/* @vite-ignore */ url), men = S.modules.find((m: any) => m.id === "men"); for (const y of ["1913", "1914"]) delete cast.LOOKS_OF[y]; if (s.as) cast.LOOKS_OF[s.year] = { [Number(s.man.replace(/\D/g, ""))]: s.as };
      await S.load(s.year); if (again) await S.seek(s.t); men.setYear(s.year); men.dev.all = true;
      const G = ((window as any).__face ??= {}); G.place = async (frames: number, dt: number, cut: boolean) => {
        const { NECK, NECK_BONES } = await import(/* @vite-ignore */ ("/men/palm.ts" as string));
        for (let i = 0; i < frames; i++) await S.step(dt);
        if (cut || !G.cam) {
          const q = men.dev.slotOf(s.man); if (!q) throw new Error(`${s.man} is not drawn`); const C = men.dev.crowd, D = C.data, o = q.slot * C.stride * 4, r = o + NECK_BONES[2] * 12, J = NECK[q.body][2], w = o + C.h.bones * 12 + 40, p = [0, 4, 8].map((k, i) => D[r + k] * J[0] + D[r + k + 1] * (J[1] + .09) + D[r + k + 2] * (J[2] + .03) + D[r + k + 3] + D[w + i]);
          const f = [D[r + 2], D[r + 10]], h = Math.atan2(f[0], f[1]), a = h + (s.at[0] * Math.PI) / 180, e = [p[0] + Math.sin(a) * s.at[1], p[1] + s.at[2], p[2] + Math.cos(a) * s.at[1]], l = s.look ?? [0, 0], to = [p[0] + Math.cos(h) * l[0], p[1] + l[1], p[2] - Math.sin(h) * l[0]], d = [to[0] - e[0], to[1] - e[1], to[2] - e[2]];
          G.cam = [...e, Math.atan2(-d[0], -d[2]), Math.atan2(d[1], Math.hypot(d[0], d[2])), s.fov]; G.info = { clip: q.clip, heading: h, head: p };
        }
        if ((s as any).eye) G.cam = [...(s as any).eye, s.fov];   // a place in the hall (x, y, z, turn, tilt) instead of one before the man
        return G.info;
      };
      G.head = () => { const q = men.dev.slotOf(s.man), C = men.dev.crowd, w = q.slot * C.stride * 4 + C.h.bones * 12 + 40, D = C.data, r = q.slot * C.stride * 4 + 7 * 12; return [D[w] + D[r + 3] + D[r + 1] * 1.6, D[w + 1] + D[r + 7] + D[r + 5] * 1.6, D[w + 2] + D[r + 11] + D[r + 9] * 1.6]; }; G.with = !!(s as any).follow; G.was = null; G.cam = null; G.walk = (s as any).walk ?? null;   // m/s in the hall (x, z)
    }, { s, again: key !== last }); last = key;
    const info = await page.evaluate(async (s) => { const S = (window as any).__stage, G = (window as any).__face; S.look(245, 1.7, -100, 0, 0, s.fov); const i = await G.place(Math.max(2, Math.round((s.wait ?? 0) * 60)), s.wait ? 1000 / 60 : 0, true); S.look(...G.cam); return i; }, s); console.log(s.name, JSON.stringify(info));
    if (arg("list")) console.log(await page.evaluate(async (r) => { const S = (window as any).__stage, G = (window as any).__face, I = await import(/* @vite-ignore */ ("/men/index.ts" as string)), c = await import(/* @vite-ignore */ ("/men/cast.ts" as string)), T = await import(/* @vite-ignore */ ("/men/timing.ts" as string)), men = S.modules.find((m: any) => m.id === "men"), C = men.dev.crowd, w = I.wardrobeOf(C), y = S.sims["1914"] && (window as any).__stageLive().year, f = S.sims[y].director.picture(), hs = C.parts.filter((p: any) => p.kind === "head"), os = C.parts.filter((p: any) => p.kind === "outfit"); return f.men.map((m: any) => ({ m, d: Math.hypot(m.x - G.info.head[0], m.z - G.info.head[2]) })).filter((q: any) => q.d < r).sort((a: any, b: any) => a.d - b.d).map(({ m, d }: any) => { const k = c.castOf(T.numberOf(m.id), w, y), s = men.dev.slotOf(m.id); return `${m.id} ${d.toFixed(1)} m at ${m.x.toFixed(1)},${m.z.toFixed(1)} h ${m.heading.toFixed(1)} ${hs[k.head].name} ${os[k.outfit].name} ${s?.clip} v ${m.speed.toFixed(1)}`; }).join("\n"); }, Number(arg("list"))));
    if (dense) { const n = Math.round(s.secs! * (s.fps ?? 6)), sub = Math.round(60 / (s.fps ?? 6)); await page.evaluate(async () => { for (let i = 0; i < 20; i++) await (window as any).__stage.step(0); }); for (let i = 0; i < n; i++) { await page.evaluate(async (sub) => { const S = (window as any).__stage; for (let k = 0; k < sub; k++) { const g = (window as any).__face, w = g.walk; if (g.with) { const h = g.head(), l = (g.was ??= h); for (let i = 0; i < 3; i++) { const d = (h[i] - l[i]) * (i === 1 ? 0.8 : 1); l[i] += d; g.cam[i] += d; } S.look(...g.cam); } if (w) { g.cam[0] += w[0] / 60; g.cam[2] += w[1] / 60; S.look(...g.cam); } await S.step(1000 / 60); } await S.wait(); }, sub); writeFileSync(resolve(out, `${s.name}_${String(i).padStart(2, "0")}.jpg`), await page.screenshot({ type: "jpeg", quality: 92 })); } }
    else for (const [v, code] of vary) { if (code) await page.evaluate(`(async () => { const S = window.__stage; ${code} })()`); await page.evaluate(async () => { const S = (window as any).__stage; for (let i = 0; i < 28; i++) await S.step(0); await S.wait(); }); writeFileSync(resolve(out, `${s.name}${v ? "_" + v : ""}.jpg`), await page.screenshot({ type: "jpeg", quality: 93 })); }
  }
} catch (e) { failed = true; console.error("men_face failed:", (e as Error).message); } finally { await browser.close(); await server.close(); }
process.exit(failed ? 1 : 0);
