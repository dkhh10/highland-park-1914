/**
 * Stills of the hall alone. Run under the GPU lock:
 *   tools/gpu_lock.sh hall npx tsx world/stage/hall/dev/shot.ts <out dir> "name?query" ["name?query" ...]
 */
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright-core";
import { createServer } from "vite";

const [out, ...jobs] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const server = await createServer({ configFile: resolve(import.meta.dirname, "vite.config.ts"), logLevel: "error" });
await server.listen();
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--enable-features=Vulkan", "--ignore-gpu-blocklist"] });
try {
  for (const j of jobs) {
    const [name, query] = j.split("?");
    const p = new URLSearchParams(query), w = Number(p.get("w") ?? 1600), h = Number(p.get("h") ?? 900);
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    const seen = new Set<string>();
    page.on("console", (m) => { const t = m.text().slice(0, 900); if ((m.type() === "error" || m.type() === "warning" || t.startsWith("gap") || t.startsWith("init")) && !seen.has(t)) { seen.add(t); console.log(`  [${m.type()}] ${t}`); } });
    page.on("pageerror", (e) => console.log("  pageerror", e.message));
    await page.goto(`http://127.0.0.1:5197/?${query ?? ""}`);
    await page.waitForFunction(() => (window as any).__ready, null, { timeout: 240000 });
    const r = await page.evaluate(() => ({ info: (window as any).__info, error: (window as any).__error }));
    await page.screenshot({ path: `${out}/${name}.jpg`, type: "jpeg", quality: 90 });
    console.log(name, JSON.stringify(r));
    await page.close();
  }
} finally { await browser.close(); await server.close(); }
process.exit(0);
