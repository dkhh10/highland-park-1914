// Stills of the bench. tools/gpu_lock.sh cars npx tsx world/stage/cars/dev/shot.ts <shots.json> [--q "ev=1"] [--size 1600x1000]
// shots.json: [{ "out": "a.jpg", "eye": [x,y,z], "at": [x,y,z], "fov": 40, "frame": { ...StageFrame } }, ...]
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
const REPO = resolve(import.meta.dirname, "../../../.."), arg = (n: string, d: string) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const shots = JSON.parse(readFileSync(process.argv[2], "utf8")) as { out: string; eye: number[]; at: number[]; fov?: number; frame?: object; n?: number }[];
const [w, h] = arg("size", "1600x1000").split("x").map(Number);
const { createServer } = await import("vite"), { chromium } = await import("playwright-core");
const server = await createServer({ configFile: resolve(REPO, "world/stage/vite.config.ts"), logLevel: "error", server: { port: 0, hmr: false, watch: null } }); await server.listen();
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") console.log(`[${m.type()}]`, m.text().slice(0, 1800)); });
  page.on("pageerror", (e) => console.log("[page error]", e.message, e.stack?.slice(0, 600)));
  await page.goto(`${server.resolvedUrls!.local[0]}cars/dev/index.html?${arg("q", "")}`);
  await page.waitForFunction(() => (window as never as { __bench?: unknown }).__bench, undefined, { timeout: 240_000 });
  for (const s of shots) {
    const r = await page.evaluate(async (s: { frame?: object; eye: number[]; at: number[]; fov?: number; n?: number }) => { const b = (window as never as { __bench: Record<string, (...a: unknown[]) => unknown> }).__bench; if (s.frame) b.show(s.frame); b.look(s.eye, s.at, s.fov); return b.step(s.n ?? 4); }, s);
    const o = resolve(REPO, s.out); mkdirSync(dirname(o), { recursive: true }); await page.screenshot({ path: o, type: "jpeg", quality: 88 }); console.log(s.out, JSON.stringify(r));
  }
} finally { await browser.close(); await server.close(); }
