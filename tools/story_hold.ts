// Looks for an eye of the story while it runs: plays it from one scene on and stops at given seconds of given scenes; there stills from given eyes, everything else as the film has it (lines, light, words). For choosing, not for the film.
//   tools/gpu_lock.sh eyes npx tsx tools/story_hold.ts --in hold.json --out dir [--size 960x540] [--fps 12]
// hold.json: { "from": 3, "stops": [{ "scene": "late", "s": 7, "eyes": { "name": [x, y, z, toX, toY, toZ, fov] } }] }; without eyes: as the scene has it. Metres as in story/scenes.ts.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { createServer } from "vite";
import { chromium } from "playwright-core";
const arg = (n: string, d = "") => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; }, [W, H] = arg("size", "960x540").split("x").map(Number), out = resolve(arg("out")), fps = Number(arg("fps", "12")); mkdirSync(out, { recursive: true });
const job = JSON.parse(readFileSync(arg("in"), "utf8")) as { from: number; stops: { scene: string; s: number; eyes?: Record<string, number[]> }[] };
const server = await createServer({ configFile: resolve(import.meta.dirname, "../world/stage/vite.config.ts"), logLevel: "error", server: { port: 0, hmr: false, watch: null } }); await server.listen();
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 }); page.on("pageerror", (e) => console.log("[page error]", e.message)); page.on("console", (m) => { if (m.type() === "error") console.log(m.text().slice(0, 400)); });
  await page.goto(`${server.resolvedUrls!.local[0]}?capture=1&off=audio&keys=0&year=1913`); await page.waitForFunction(() => (window as any).__stage || (window as any).__stageError, undefined, { timeout: 420_000 });
  await page.evaluate("window.__name = (f) => f"); await page.evaluate((n) => (window as any).__stage.story(true, n), job.from);
  for (const q of job.stops) {
    for (;;) { const r = await page.evaluate(async (fps) => { const s = (window as any).__stage; for (let k = 0; k < 5; k++) await s.step(200 / fps); await s.wait(); return s.story(); }, fps); if (!r) throw new Error(`over before ${q.scene}`); if (r.scene === q.scene && r.s >= q.s) break; }
    for (const [name, e] of Object.entries(q.eyes ?? { "": null as never })) {
      await page.evaluate(async ({ e, id }) => { const s = (window as any).__stage, src = [...document.querySelectorAll("script[src]")].map((x) => (x as HTMLScriptElement).src).find((x) => /main\.ts/.test(x))!; const { SCENES } = await import(/* @vite-ignore */ new URL("./story/scenes.ts", src).href); const k = SCENES.find((x: any) => x.id === id), was = k.camera; if (e) k.camera = [[0, ...e]]; for (let i = 0; i < 20; i++) await s.step(0); await s.wait(); k.camera = was; }, { e, id: q.scene });
      writeFileSync(join(out, `${name}_${q.scene}.jpg`), await page.screenshot({ type: "jpeg", quality: 88 }));
    }
    console.log(q.scene);
  }
} finally { await browser.close(); await server.close(); }
