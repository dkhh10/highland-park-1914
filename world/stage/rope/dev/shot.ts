// Stills, dense sheets, every picture of a clip, and the time a picture takes, of the rope trial. Headless.
//   tools/gpu_lock.sh rope npx tsx world/stage/rope/dev/shot.ts --out <dir> [--view along|drum|under|wheel] [--at 0,4,9] [--sheet 4] [--film 30] [--cost: with everything, and the hall alone from the same eye] [--w 1600 --h 900]
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createServer } from "vite";
import { launchChrome, REPO } from "../../../../scorer/ui/harness";
declare const window: any;
const arg = (n: string, d = ""): string => { const i = process.argv.indexOf("--" + n); return i > 0 ? process.argv[i + 1] : d; }, has = (n: string): boolean => process.argv.includes("--" + n), out = resolve(arg("out", "build/rope/shots")), W = Number(arg("w", "1600")), H = Number(arg("h", "900")); mkdirSync(out, { recursive: true });
const server = await createServer({ configFile: resolve(REPO, "world/stage/vite.config.ts"), logLevel: "error", server: { port: 0, host: "127.0.0.1", hmr: false, watch: null } }); await server.listen(); const { browser } = await launchChrome(true), page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 }); let bad = false;
page.on("console", (m) => { const t = m.text(); if (!/vite|DevTools/.test(t)) console.log("[page]", t.slice(0, 1200)); }); page.on("pageerror", (e) => { bad = true; console.log("[error]", String(e.stack ?? e).slice(0, 1500)); });
try {
  for (const view of arg("view", "along").split(",")) {
    await page.goto(`${server.resolvedUrls!.local[0]}rope/index.html?still=1&view=${view}&w=${W}&h=${H}${arg("q") ? "&" + arg("q") : ""}`); for (let i = 0; i < 900 && !bad && !(await page.evaluate(() => Boolean(window.__rope?.ready))); i++) await page.waitForTimeout(200); if (bad || !(await page.evaluate(() => Boolean(window.__rope?.ready)))) throw new Error("page failed");
    console.log(view, "ready in", await page.evaluate(() => Math.round(window.__rope.loaded)), "ms", JSON.stringify(await page.evaluate(() => window.__rope.aside.rope.men.stats())));
    if (arg("js")) await page.evaluate(arg("js"));
    const snap = async (f: string): Promise<void> => { await page.screenshot({ path: resolve(out, f), type: f.endsWith("jpg") ? "jpeg" : "png", ...(f.endsWith("jpg") ? { quality: 90 } : {}) }); };
    /** Every picture from `from` to `to` at 30 a second, so that the smoothing over time has settled as in the film. */
    const run = async (from: number, to: number, cut = false): Promise<void> => { await page.evaluate(async ([a, b, c]) => { const g = window.__rope; if (c) { g.aside.rope.hide(); g.picture(a, 0); g.pipe.cut(); } for (let k = c ? 0 : 1; a + k / 30 <= b + 1e-4; k++) { g.picture(a + k / 30, 1 / 30); await g.done(); await new Promise((r) => requestAnimationFrame(r)); } }, [from, to, cut] as const); };
    if (arg("at")) for (const t of arg("at").split(",").map(Number)) { await run(Math.max(0, t - 0.6), t, true); if (t < 0.6) await run(t - 1 / 30, t); await snap(`${view}_${t}.png`); }
    const each = Number(arg("film") || arg("sheet") || 0); if (each) { const S = Number(arg("until")) || await page.evaluate(() => window.__rope.SECONDS); let was = 0, i = 0; await run(0, 0, true); for (let k = 0; k / each < S - 1e-6; k++, i++) { const s = k / each; if (k) await run(was, s); was = s; await snap(`f_${String(i).padStart(3, "0")}.jpg`); } console.log("pictures", i); }
    if (has("cost")) for (const alone of [false, true, false, true]) { const r = await page.evaluate(async (alone) => { for (const o of window.__rope.aside.rope.scene.children) if (/^(men|men\.shadow|cars|windlass and rope)$/.test(o.name)) o.visible = !alone; window.__rope.aside.rope.men.dev.crowd.group.visible = !alone; const g = window.__rope, gpu: number[] = [], cpu: number[] = []; for (let i = 0; i < 180; i++) { const a = performance.now(); g.picture(i / 30, 1 / 30); const b = performance.now(); await g.done(); const c = performance.now(); if (i > 30) { cpu.push(b - a); gpu.push(c - a); } await new Promise((q) => setTimeout(q, 4)); } return { draws: g.pipe.info.draws, triangles: g.pipe.info.triangles, cpu, gpu }; }, alone), at = (l: number[], p: number): string => [...l].sort((x, y) => x - y)[Math.floor(l.length * p)].toFixed(1), c = { view, what: alone ? "hall alone" : "whole scene", draws: r.draws, triangles: r.triangles, wholeMedian: at(r.gpu, 0.5), whole95: at(r.gpu, 0.95), cpuMedian: at(r.cpu, 0.5), cpu95: at(r.cpu, 0.95) }; console.log("cost", JSON.stringify(c)); writeFileSync(resolve(out, `cost_${alone ? "hall" : "scene"}.json`), JSON.stringify(c)); }
  }
} finally { await browser.close(); await server.close(); }
process.exit(0);
