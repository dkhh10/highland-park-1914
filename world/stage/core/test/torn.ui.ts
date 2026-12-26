// Are men whole while they move? The same moment twice: as a visitor sees it, men in motion, and settled: the very same poses held still until
// the picture is complete. In the band of 3 pixels to either side of every man's outline a pixel counts as torn when it is brighter
// or darker by more than 20 of 255 than everything the settled picture has within one pixel of it: a soft or shifted edge does not count, a tooth or a stripe does.
//   tools/gpu_lock.sh torn npx tsx world/stage/core/test/torn.ui.ts [--dir build/stage/old_x] [--only 1913] [--out build/torn] [--set scale=0.42]
// --dir runs another version (a folder with world/, sim/, assets, node_modules). The exit code is 1 when a view is above its limit.
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright-core";
import { createServer } from "vite";
import { parseView, viewToWorld } from "../cameras";

const arg = (n: string, d: string) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
/** Year, second, view, limit in % of the band (set between the versions before and after 26 December 2026, facts_core.md section 5). */
const VIEWS: [string, number, string, number][] = [["1913", 402.4, "780.5,382.5,5.5,87.9,-10", 0.6], ["1913", 400, "across", 0.65], ["1913", 400, "end", 0.4], ["1913", 400, "806,335,5.45,290,-6", 0.1], ["1914", 400, "start", 0.25]];
const out = arg("out", "");
if (out) mkdirSync(out, { recursive: true });
const server = await createServer({ configFile: resolve(arg("dir", resolve(import.meta.dirname, "../../../..")), "world/stage/vite.config.ts"), logLevel: "error", server: { port: 0, hmr: false, watch: null } });
await server.listen();
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist"] });
let bad = 0;
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  await page.addInitScript("globalThis.__name = (f) => f");
  page.on("pageerror", (e) => { console.log(e.message); bad++; });
  for (const [year, t, view, limit] of VIEWS) {
    if (!`${year} ${view}`.includes(arg("only", ""))) continue;
    await page.goto(`${server.resolvedUrls!.local[0]}?${new URLSearchParams({ capture: "1", year, off: "audio", set: arg("set", "") })}`);
    await page.waitForFunction(() => (window as any).__stage || (window as any).__stageError, undefined, { timeout: 420_000 });
    const run = (n: number) => page.evaluate(async (n) => { const s = (window as any).__stage; for (let i = 0; i < n; i++) await s.step(1000 / 60); await s.wait(); }, n);
    /** More pictures of the same moment: nothing is moved on, and men have no way behind them. */
    const hold = (men: boolean) => page.evaluate(async (men) => {
      const s = (window as any).__stage, g = s.scene.getObjectByName("men").parent; g.visible = men;
      g.traverse((o: any) => { const a = o.geometry?.getAttribute("inst"); if (!a || a.held === a.version) return; for (let i = 0; i < a.array.length; i += 4) a.array[i + 1] = a.array[i]; a.clearUpdateRanges(); a.needsUpdate = true; a.held = a.version; });
      for (let i = 0; i < 48; i++) { s.pipe.renderer._nodes.nodeFrame.update(); s.pipe.render(0, true); if (i % 6 === 5) await s.wait(); }
      g.visible = true;
    }, men);
    const shot = async (name: string) => { const b = await page.screenshot({ type: "png" }); if (out) writeFileSync(`${out}/${year}_${view.replace(/[^\w]+/g, "_")}_${name}.png`, b); return b.toString("base64"); };
    await page.evaluate(async ({ t, P }) => { const s = (window as any).__stage; await s.seek(t); s.look(...P); }, { t, P: [...viewToWorld(parseView(view))] });
    let sum = 0, n = 0;
    for (let k = 0; k < 3; k++) { // three moments, a third of a second apart: one alone may catch every leg at rest
      await run(k ? 20 : 40);
      const live = await shot(`live${k}`);
      await hold(true);
      const still = await shot(`still${k}`);
      await hold(false);
      const empty = await shot(`empty${k}`);
      const [torn, band] = await page.evaluate(async (files) => {
        const [live, still, empty] = await Promise.all(files.map(async (f) => { const b = await createImageBitmap(await (await fetch(`data:image/png;base64,${f}`)).blob()), c = new OffscreenCanvas(b.width, b.height).getContext("2d")!; c.drawImage(b, 0, 0); return c.getImageData(0, 0, b.width, b.height); }));
        const W = live.width, H = live.height, at = (y: number, x: number) => y * W + x;
        /** How many of the 7 x 7 pixels around are set. */
        const around = (m: Uint8Array): Uint8Array => { const r = new Uint8Array(W * H); for (let y = 3; y < H - 3; y++) for (let x = 3; x < W - 3; x++) { let a = 0; for (let v = -3; v <= 3; v++) for (let u = -3; u <= 3; u++) a += m[at(y + v, x + u)]; r[at(y, x)] = a; } return r; };
        const seen = new Uint8Array(W * H);
        for (let i = 0; i < W * H; i++) { let d = 0; for (let c = 0; c < 3; c++) d += Math.abs(still.data[i * 4 + c] - empty.data[i * 4 + c]); seen[i] = +(d > 30); }
        const man = around(seen).map((n) => +(n >= 34)), rim = around(man); // whole men, not the single bright line of a window that has shifted
        let band = 0, torn = 0;
        for (let y = 3; y < H - 3; y++) for (let x = 3; x < W - 3; x++) {
          const a = rim[at(y, x)];
          if (!a || a === 49) continue;
          band++;
          let off = 0;
          for (let c = 0; c < 3; c++) { let lo = 255, hi = 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const q = still.data[at(y + v, x + u) * 4 + c]; lo = Math.min(lo, q); hi = Math.max(hi, q); } const q = live.data[at(y, x) * 4 + c]; off = Math.max(off, lo - q, q - hi); }
          if (off > 20) torn++;
        }
        return [torn, band];
      }, [live, still, empty]);
      sum += torn; n += band;
    }
    const share = (100 * sum) / n, ok = share <= limit;
    if (!ok) bad++;
    console.log(`${ok ? "pass" : "FAIL"}  ${year} ${view}: ${share.toFixed(2)} % of ${n} pixels of outline torn (limit ${limit})`);
  }
} finally { await browser.close(); await server.close(); }
process.exit(bad ? 1 : 0);
