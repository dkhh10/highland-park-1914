// Writes down how the man of the story stands in his close-up (story scene "caught"), picture by picture, for the Cycles plate (world/blender/stage/face): bones, weights and place as the page has them, and the eye. Also stills of the live picture.
//   tools/gpu_lock.sh face npx tsx tools/face_dump.ts --out build/face/dump [--frames 92]
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { SCENES } from "../world/stage/story/scenes";
const REPO = resolve(import.meta.dirname, ".."), arg = (n: string, d = "") => { const i = process.argv.indexOf("--" + n); return i > 0 ? process.argv[i + 1] : d; }, out = resolve(REPO, arg("out", "build/face/dump")), N = Number(arg("frames", "92")); mkdirSync(out, { recursive: true });
const { createServer } = await import("vite"), { chromium } = await import("playwright-core");
const server = await createServer({ configFile: resolve(REPO, "world/stage/vite.config.ts"), logLevel: "error", server: { port: 0, hmr: false, watch: null } }); await server.listen();
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 }); await page.addInitScript("globalThis.__name = (f) => f");
  page.on("console", (m) => { if (m.type() === "error") console.log("[page]", m.text().slice(0, 800)); });
  await page.goto(`${server.resolvedUrls!.local[0]}?capture=1&off=audio&words=0&keys=0&year=1914&faceplate=0`); await page.waitForFunction(() => (window as any).__stage || (window as any).__stageError, undefined, { timeout: 420_000 });
  await page.evaluate((n) => (window as any).__stage.story(true, n), SCENES.findIndex((s) => s.id === "caught"));
  const shot = async (n: string) => writeFileSync(resolve(out, n), await page.screenshot({ type: "png" })), frames: unknown[] = [];
  for (let i = 0; i < N; i++) {
    const r = await page.evaluate(async () => { const S = (window as any).__stage; await S.step(1000 / 60); await S.step(1000 / 60); const st = await S.story(), men = S.modules.find((m: any) => m.id === "men"), id = "w66", q = men.dev.slotOf(id), C = men.dev.crowd; if (!q || !st || st.scene !== "caught") return st ? { scene: st.scene } : null; const o = q.slot * C.stride * 4, c = S.camera ?? S.pipe?.camera; return { s: st.s, scene: st.scene, clip: q.clip, rows: [...C.data.slice(o, o + C.stride * 4)], bones: C.h.bones, cam: c ? [...c.matrixWorld.elements] : null, fov: c?.fov, aspect: c?.aspect }; });
    if (!r || r.scene !== "caught") { console.log("end at", i, JSON.stringify(r)); break; } frames.push(r); if (i % 30 === 0) { await page.evaluate(() => (window as any).__stage.wait()); await shot(`live_${String(i).padStart(3, "0")}.png`); }
  }
  writeFileSync(resolve(out, "frames.json"), JSON.stringify(frames)); console.log(frames.length, "frames", (frames[0] as any)?.cam, (frames[0] as any)?.fov);
} catch (e) { console.error("failed", (e as Error).message); } finally { await browser.close(); await server.close(); }
process.exit(0);
