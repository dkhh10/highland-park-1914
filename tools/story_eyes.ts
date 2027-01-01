// Looks for an eye of the story: stills of one plant at given seconds from given eyes, two or more in one page. For choosing, not for the film.
//   tools/gpu_lock.sh eyes npx tsx tools/story_eyes.ts --in eyes.json --out dir [--size 800x450]
// eyes.json: [{ "year": "1914", "t": 836, "eyes": { "name": [x, y, z, toX, toY, toZ, fov] } }], seconds rising within a year; metres as in story/scenes.ts.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { createServer } from "vite";
import { chromium } from "playwright-core";
import { towards } from "../world/stage/story/scene";
const arg = (n: string, d = "") => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; }, [W, H] = arg("size", "800x450").split("x").map(Number), out = resolve(arg("out")); mkdirSync(out, { recursive: true });
const list = JSON.parse(readFileSync(arg("in"), "utf8")) as { year: string; t: number; eyes: Record<string, number[]> }[];
const server = await createServer({ configFile: resolve(import.meta.dirname, "../world/stage/vite.config.ts"), logLevel: "error", server: { port: 0, hmr: false, watch: null } }); await server.listen();
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 }); page.on("pageerror", (e) => console.log("[page error]", e.message)); let year = "";
  await page.goto(`${server.resolvedUrls!.local[0]}?capture=1&off=audio&year=${list[0].year}`); await page.waitForFunction(() => (window as any).__stage || (window as any).__stageError, undefined, { timeout: 420_000 });
  for (const q of list) {
    if (q.year !== year) { year = q.year; await page.evaluate((y) => (window as any).__stage.load(y), year); } await page.evaluate((t) => (window as any).__stage.seek(t), q.t);
    for (const [name, e] of Object.entries(q.eyes)) {
      await page.evaluate(async ({ P, fov }) => { const s = (window as any).__stage; s.look(...P, fov); for (let i = 0; i < 16; i++) await s.step(0); await s.wait(); }, { P: [...towards(e.slice(0, 3), e.slice(3, 6))], fov: e[6] });
      writeFileSync(join(out, `${name}_${q.year}_${q.t}.jpg`), await page.screenshot({ type: "jpeg", quality: 85 }));
    }
    console.log(q.year, q.t);
  }
} finally { await browser.close(); await server.close(); }
