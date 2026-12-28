// The two films of one followed flywheel (world/stage/magneto/wheel.ts), drawn by the visitor's own page and walk, and dense sheets of six pictures a second.
//   tools/gpu_lock.sh wheel npx tsx tools/magneto_wheel.ts --out build/clips/wheel_x [--years 1913,1914] [--fps 30] [--size 1600x900] [--from 0] [--to 21.9] [--names 1913=a,1914=b] [--stills 0.5,4,...]
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright-core";
const REPO = resolve(import.meta.dirname, ".."), arg = (n: string, d: string): string => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; }, out = resolve(REPO, arg("out", "build/magneto/wheel")), [W, H] = arg("size", "1600x900").split("x").map(Number), fps = Number(arg("fps", "30")), years = arg("years", "1913,1914").split(","), names = Object.fromEntries(arg("names", "1913=a,1914=b").split(",").map((s) => s.split("="))), from = Number(arg("from", "0")), to = Number(arg("to", "21.9"));
process.chdir(REPO); mkdirSync(out, { recursive: true });
const { createServer } = await import("vite"), server = await createServer({ configFile: resolve(REPO, "world/stage/vite.config.ts"), logLevel: "error", server: { port: 0, hmr: false, watch: null } }); await server.listen();
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist"] }), errors: string[] = [];
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } }); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 400)); }); page.on("pageerror", (e) => errors.push(String(e.stack ?? e).slice(0, 600))); await page.addInitScript("globalThis.__name = (f) => f");
  await page.goto(`${server.resolvedUrls!.local[0]}?capture=1&year=${years[0]}&off=cars,trace&keys=0&set=${arg("set", "scale=0.7")}`); await page.waitForFunction("window.__stage || window.__stageError", undefined, { timeout: 300000 }); const bad = await page.evaluate("window.__stageError"); if (bad) throw new Error(String(bad));
  const shot = (): Promise<Buffer> => page.screenshot({ type: "jpeg", quality: 92 }), begin = (y: string, s: number) => page.evaluate(async ([y, s]) => { const S = (window as any).__stage; (window as any).__w = await S.wheel(y, s); const w = (window as any).__w; for (let k = 0; k < 24; k++) { await S.step(1); w.s = s; } const c = document.getElementById("caption"); if (c) c.style.visibility = "hidden"; document.getElementById("hud")!.hidden = false; S.pipe.release(); await S.step(1); await S.wait(); }, [y, s] as const);
  for (const y of years) {
    if (arg("stills", "")) { for (const s of arg("stills", "").split(",").map(Number)) { await begin(y, s); writeFileSync(`${out}/${names[y]}_s${s.toFixed(1)}.jpg`, await shot()); } continue; }
    await begin(y, from); const mp4 = `${out}/${names[y]}.mp4`, ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(fps), "-c:v", "mjpeg", "-i", "-", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-movflags", "+faststart", mp4], { stdio: ["pipe", "inherit", "inherit"] });
    for (let f = 0, n = Math.round((to - from) * fps); f < n; f++) { if (f) await page.evaluate(async (ms) => { const S = (window as any).__stage; await S.step(ms / 2); await S.step(ms / 2); await S.wait(); }, 1000 / fps); ff.stdin.write(await shot()) || (await new Promise((ok) => ff.stdin.once("drain", ok))); }
    ff.stdin.end(); await new Promise((ok) => ff.on("close", ok)); spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-i", mp4, "-vf", `fps=6,scale=${arg("wide", "400")}:-1,tile=6x${arg("rows", "6")}`, `${out}/${names[y]}_%02d.png`], { stdio: "inherit" }); console.log(mp4);
  }
} finally { console.log("errors", errors.length, [...new Set(errors)].slice(0, 6).join("\n")); await browser.close(); await server.close(); }
process.exit(errors.length ? 1 : 0);
