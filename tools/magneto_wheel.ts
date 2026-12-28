// The scene of the flywheel line (world/stage/magneto/wheel.ts), 1913 and then 1914, drawn picture by picture by the visitor's own page with its words, and dense sheets of six pictures a second.
//   tools/gpu_lock.sh wheel npx tsx tools/magneto_wheel.ts --out build/clips/wheel_x [--name scene] [--fps 30] [--size 1600x900] [--stills 1913:0.5,1914:4,...]
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright-core";
const REPO = resolve(import.meta.dirname, ".."), arg = (n: string, d: string): string => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; }, out = resolve(REPO, arg("out", "build/magneto/wheel")), [W, H] = arg("size", "1600x900").split("x").map(Number), fps = Number(arg("fps", "30")), name = arg("name", "scene");
process.chdir(REPO); mkdirSync(out, { recursive: true });
const { createServer } = await import("vite"), server = await createServer({ configFile: resolve(REPO, "world/stage/vite.config.ts"), logLevel: "error", server: { port: 0, hmr: false, watch: null } }); await server.listen();
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist"] }), errors: string[] = [];
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } }); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 400)); }); page.on("pageerror", (e) => errors.push(String(e.stack ?? e).slice(0, 600))); await page.addInitScript("globalThis.__name = (f) => f");
  await page.goto(`${server.resolvedUrls!.local[0]}?capture=1&year=1913&off=cars,trace&keys=0&set=${arg("set", "scale=0.7")}`); await page.waitForFunction("window.__stage || window.__stageError", undefined, { timeout: 300000 }); const bad = await page.evaluate("window.__stageError"); if (bad) throw new Error(String(bad));
  const shot = (): Promise<Buffer> => page.screenshot({ type: "jpeg", quality: 92 }), begin = (y: string, s: number) => page.evaluate(async ([y, s]) => { const S = (window as any).__stage; (window as any).__w = await S.wheel(y, s); const w = (window as any).__w; for (let k = 0; k < 24; k++) { await S.step(1); w.s = s; } document.getElementById("hud")!.hidden = false; S.pipe.release(); await S.step(1); await S.wait(); }, [y, s] as const);
  if (arg("stills", "")) for (const q of arg("stills", "").split(",")) { const [y, t] = q.split(":"); await begin(y, Number(t)); writeFileSync(`${out}/${name}_${y}_${t}.jpg`, await shot()); }
  else {
    await begin("1913", 0); await page.evaluate("window.__w.start(0), window.__stage.pipe.release()"); const mp4 = `${out}/${name}.mp4`, ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(fps), "-c:v", "mjpeg", "-i", "-", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-movflags", "+faststart", mp4], { stdio: ["pipe", "inherit", "inherit"] });
    // while the men of the other year are worked out the visitor sees the last picture stand (below half a second): left out here
    for (let f = 0; f < 60 * fps; f++) { const at = await page.evaluate(async (ms) => { const S = (window as any).__stage, w = (window as any).__w; for (let i = 0; i < 2; i++) { await S.step(ms / 2); while (w.getting) await new Promise((r) => setTimeout(r, 20)); } await S.wait(); return { y: S.door.room.year, s: w.s }; }, 1000 / fps); if (at.y === "1914" && at.s > 17.05) break; if (!ff.stdin.write(await shot())) await new Promise((ok) => ff.stdin.once("drain", ok)); }
    ff.stdin.end(); await new Promise((ok) => ff.on("close", ok)); spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-i", mp4, "-vf", `fps=6,scale=${arg("wide", "400")}:-1,tile=6x${arg("rows", "6")}`, `${out}/${name}_%02d.png`], { stdio: "inherit" }); console.log(mp4);
  }
} finally { console.log("errors", errors.length, [...new Set(errors)].slice(0, 6).join("\n")); await browser.close(); await server.close(); }
process.exit(errors.length ? 1 : 0);
