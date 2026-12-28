// Pictures and films of the magneto room (world/stage/magneto) in the visitor's own page.
//   tools/gpu_lock.sh room npx tsx tools/magneto_room.ts --out build/magneto/room --views '1913:24:3:-2.6,2.1:0.5,0,0.95;1914:31:entry'
//       year:second:man:along,across:look along,across,height[:eye height[:field of view]]; a "/" name before it names the file
//   ... --film '1913:24:3:-6,2:0,0,1 > 6:3:-1.2,1.4:0,0,1 > 14:...' --fps 30 --size 1600x900      places with the seconds at which he is there; --sound
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright-core";
const REPO = resolve(import.meta.dirname, ".."), arg = (n: string, d: string): string => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; }, out = resolve(REPO, arg("out", "build/magneto/room")), [W, H] = arg("size", "1600x900").split("x").map(Number);
process.chdir(REPO); mkdirSync(out, { recursive: true });
const { createServer } = await import("vite"), server = await createServer({ configFile: resolve(REPO, "world/stage/vite.config.ts"), logLevel: "error", server: { port: 0, hmr: false, watch: null } }); await server.listen(); const port = (server.httpServer!.address() as { port: number }).port;
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist"] }), errors: string[] = [];
interface At { k: number; along: number; across: number; look: [number, number, number]; eye: number; fov: number }
const at = (p: string[]): At => { const [a, c] = p[1].split(",").map(Number), l = p[2].split(",").map(Number) as [number, number, number]; return { k: Number(p[0]), along: a, across: c, look: l, eye: Number(p[3] || 1.66), fov: Number(p[4] || 58) }; };
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } }); page.on("console", (m) => { if (m.type() === "error" || (m.type() === "warning" && /THREE|WebGPU/.test(m.text()))) errors.push(m.text().slice(0, 400)); }); page.on("pageerror", (e) => errors.push(String(e.stack ?? e).slice(0, 600)));
  await page.addInitScript("globalThis.__name = (f) => f"); const views = arg("views", ""), film = arg("film", ""), first = (views || film).replace(/^\w+\//, "").slice(0, 4);
  await page.goto(`http://127.0.0.1:${port}/?capture=1&year=${first}${arg("time", "") ? "" : "&off=cars,trace"}&set=${arg("set", "scale=0.7")}${arg("query", "") && `&${arg("query", "")}`}`); await page.waitForFunction("window.__stage || window.__stageError", undefined, { timeout: 180000 }); const bad = await page.evaluate("window.__stageError"); if (bad) throw new Error(String(bad));
  const shot = (): Promise<Buffer> => page.screenshot({ type: "jpeg", quality: 92 });
  const set = (year: string, t: number, a: At | null) => page.evaluate(async ([y, s, q]) => { const S = (window as any).__stage; if (!S.door.inside || S.door.room.year !== y || s >= 0) await S.room(y, s); const e = q ? { ...S.door.room.beside(q.k, q.along, q.across, q.look, q.eye), y: q.eye } : { ...S.door.room.entry(y), y: 1.66 }; S.look(e.x, e.y, e.z, e.yaw, e.pitch, q?.fov ?? 58); }, [year, t, a] as const);
  let i = 0; for (const v of views.split(";").filter(Boolean)) {
    const m = /^(?:([A-Za-z]\w*)\/)?(.*)$/.exec(v.trim())!, p = m[2].split(":"), t0 = Date.now(); await set(p[0], Number(p[1]), p[2] === "entry" ? null : at(p.slice(2)));
    await page.evaluate(async (n) => { const S = (window as any).__stage; for (let k = 0; k < n; k++) await S.step(1); await S.wait(); }, Number(arg("settle", "28"))); const f = `${out}/${m[1] ?? `v${i}`}_${p[0]}.jpg`; writeFileSync(f, await shot()); i++; console.log(f, Date.now() - t0, "ms", JSON.stringify(await page.evaluate("window.__stage.info()")));
  }
  if (arg("time", "")) { // ms of a frame, processor and all, with parts of the room left out in turn; the same for the hall
    const r = await page.evaluate(async (n) => { const S = (window as any).__stage, out: Record<string, number[]> = {}, R = S.door.room, run = async (name: string): Promise<void> => { const a: number[] = [], c: number[] = []; for (let i = 0; i < n; i++) { const t = performance.now(); await S.step(33); c.push(performance.now() - t); await S.wait(); a.push(performance.now() - t); } const m = (x: number[]) => +x.sort((p, q) => p - q)[n >> 1].toFixed(1); out[name] = [m(a), m(c)]; };
      await run("room"); let t = 0; const u = R.update.bind(R); R.update = (d: number, k: number) => { const q = performance.now(); u(d, k); t += performance.now() - q; }; await run("room, again"); out["of it update()"] = [+(t / n).toFixed(1)]; R.update = u; const g = R.line_.group; const v = R.update; R.update = (d: number, k: number) => { v(d, k); g.visible = false; }; await run("without line"); R.update = v; g.visible = true;
      g.traverse((o: any) => { o.__c = o.castShadow; o.castShadow = false; }); await run("line without shadows"); g.traverse((o: any) => { o.castShadow = o.__c; }); const h = R.line_.crew; const old = h.crowd.draw; h.crowd.draw = () => undefined; await run("without men"); h.crowd.draw = old; S.door.inside = false; S.pipe.enter(S.scene); await run("hall, warming"); await run("hall"); return out; }, Number(arg("time", "40"))); console.log(JSON.stringify(r));
  }
  if (film) {
    const l = film.split(">").map((s) => s.trim()), head = l[0].split(":"), year = head[0], keys = l.map((s, j) => { const p = s.split(":"); return j ? { t: Number(p[0]), a: at(p.slice(1)) } : { t: 0, a: at(p.slice(2)) }; }), fps = Number(arg("fps", "30")), n = Math.round(keys[keys.length - 1].t * fps), name = `${out}/${arg("name", `film_${year}`)}.mp4`;
    await set(year, Number(head[1]), keys[0].a); await page.evaluate(async () => { const S = (window as any).__stage; for (let k = 0; k < 24; k++) await S.step(1); }); if (process.argv.includes("--sound")) await page.evaluate("window.__stageTape = []");
    const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(fps), "-c:v", "mjpeg", "-i", "-", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-movflags", "+faststart", name], { stdio: ["pipe", "inherit", "inherit"] });
    let was = 0; for (let f = 0; f < n; f++) {
      const s = f / fps; let j = 0; while (j < keys.length - 2 && keys[j + 1].t <= s) j++; const A = keys[j], B = keys[j + 1], x = Math.max(0, Math.min(1, (s - A.t) / (B.t - A.t))), u = x * x * (3 - 2 * x); if (j !== was && keys[was + 1].t === A.t && j > was + 1) await page.evaluate("window.__stage.pipe.cut()"); was = j; // two places at one time: a cut
      await page.evaluate(async ([a, b, u, ms]) => { const S = (window as any).__stage, R = S.door.room, P = R.beside(a.k, a.along, a.across, a.look, a.eye), Q = R.beside(b.k, b.along, b.across, b.look, b.eye), m = (p: number, q: number) => p + (q - p) * u, d = Math.atan2(Math.sin(Q.yaw - P.yaw), Math.cos(Q.yaw - P.yaw)); S.camera.fov = m(a.fov, b.fov); S.camera.updateProjectionMatrix(); S.move(m(P.x, Q.x), m(a.eye, b.eye), m(P.z, Q.z), P.yaw + d * u, m(P.pitch, Q.pitch)); await S.step(ms / 2); await S.step(ms / 2); await S.wait(); }, [A.a, B.a, u, 1000 / fps] as const);
      ff.stdin.write(await shot()) || (await new Promise((ok) => ff.stdin.once("drain", ok)));
    }
    ff.stdin.end(); await new Promise((ok) => ff.on("close", ok)); console.log(name);
    if (process.argv.includes("--sound")) { const all: string[] = [], N = Number(await page.evaluate("window.__stageTape.length")); for (let k = 0; k < N; k += 200) all.push(await page.evaluate(`window.__stageTape.slice(${k}, ${k + 200}).map((x) => JSON.stringify(x)).join(",")`) as string); const tape = name.replace(".mp4", ".sound.json"); writeFileSync(tape, `[${all.join(",")}]`); await new Promise((ok) => spawn("npx", ["tsx", "tools/stage_audio_render.ts", "--tape", tape, "--film", name, "--skip", "0", "--out", name.replace(".mp4", ".sound")], { stdio: ["ignore", "ignore", "inherit"] }).on("close", ok)); }
  }
  console.log("gaps", JSON.stringify(await page.evaluate("window.__stage.gaps")).slice(0, 600));
} finally { console.log("errors", errors.length, [...new Set(errors)].slice(0, 6).join("\n")); await browser.close(); await server.close(); }
process.exit(0);
