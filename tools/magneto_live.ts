// The way of a visitor into the magneto room and back, with his own keys in a real Chrome window: does it work, and how long does each picture stand?
//   npx vite build -c world/stage/vite.config.ts && tools/gpu_lock.sh live npx tsx tools/magneto_live.ts [--out build/live/room.json] [--renderer webgl2] [--shots DIR]
import { createReadStream, mkdirSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { loadavg } from "node:os";
import { dirname, extname, join, normalize, resolve } from "node:path";
import { chromium } from "playwright-core";
const REPO = resolve(import.meta.dirname, ".."), arg = (n: string, d: string): string => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; }, DIST = resolve(REPO, arg("dist", "dist/stage"));
const T: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".wasm": "application/wasm", ".json": "application/json" }; let sent = 0; const room: string[] = [];
const server = createServer((q, r) => { const p = normalize(decodeURIComponent(q.url!.split("?")[0])), f = join(DIST, p === "/" ? "index.html" : p); try { const n = statSync(f).size; sent += n; if (/magneto/.test(p)) room.push(`${p} ${n}`); r.writeHead(200, { "Content-Type": T[extname(f)] ?? "application/octet-stream", "Content-Length": n }); createReadStream(f).pipe(r); } catch { r.writeHead(404); r.end(); } });
await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok)); const base = `http://127.0.0.1:${(server.address() as { port: number }).port}/`, more = arg("renderer", "") ? `&renderer=${arg("renderer", "")}` : "";
const browser = await chromium.launch({ channel: "chrome", headless: !process.argv.includes("--headed"), args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist", "--mute-audio"] }), errors: string[] = [], bad: string[] = [], out: Record<string, unknown> = { load: loadavg()[0] };
const ok = (what: string, v: boolean): void => { console.log(v ? "ok  " : "FAIL", what); if (!v) bad.push(what); };
type S = { room: { t: number; moves: boolean; pace: number } | null; year: string; frame: number; backend: string; gaps: string[] };
try {
  const open = async (query: string) => {
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2 }); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 300)); }); page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(() => { (globalThis as any).__name = (f: unknown) => f; Element.prototype.requestPointerLock = () => Promise.resolve(); });
    const t0 = Date.now(); sent = 0; await page.goto(`${base}?${query}${more}`); await page.waitForFunction("document.body.classList.contains('ready') || window.__stageError", undefined, { timeout: 300000, polling: 50 }); const e = await page.evaluate("window.__stageError"); if (e) throw new Error(String(e)); return { page, ready: Date.now() - t0, MB: +(sent / 1e6).toFixed(1) };
  };
  const { page, ready, MB } = await open(""); Object.assign(out, { ready, MB }); console.log("hall ready after", ready, "ms,", MB, "MB"); ok("nothing of the room is loaded with the hall", room.length === 0);
  const live = (): Promise<S> => page.evaluate("window.__stageLive()"), shots = arg("shots", ""); let shotN = 0; const shot = async (n: string): Promise<void> => { if (shots) { mkdirSync(shots, { recursive: true }); writeFileSync(join(shots, `${++shotN}_${n}.jpg`), await page.screenshot({ type: "jpeg", quality: 85 })); } };
  /** Longest pictures while something is done. */
  const during = async (name: string, act: () => Promise<unknown>): Promise<void> => {
    await page.evaluate(() => { const w = window as any; w.__on = true; w.__r = []; let last = 0, n = -1; const f = (t: number): void => { const s = w.__stageLive(); if (s.frame !== n) { if (last) w.__r.push(t - last); last = t; n = s.frame; } if (w.__on) requestAnimationFrame(f); }; requestAnimationFrame(f); });
    await act(); const r = (await page.evaluate("window.__on = false, window.__r")) as number[], s = [...r].sort((a, b) => a - b), q = (k: number): number => Math.round(s[Math.min(s.length - 1, Math.floor(k * s.length))] * 10) / 10; const v = { pictures: s.length, median: q(0.5), p95: q(0.95), p99: q(0.99), longest: q(1), over50: s.filter((x) => x > 51).length }; out[name] = v; console.log(name, JSON.stringify(v));
  };
  const walk = async (): Promise<void> => { for (const [k, ms] of [["w", 2500], ["a", 1200], ["d", 1200], ["s", 1500], ["w", 1500]] as const) { await page.keyboard.down(k); await page.waitForTimeout(ms); await page.keyboard.up(k); } };
  const until = async (f: string, ms = 60000): Promise<boolean> => page.waitForFunction(f, undefined, { timeout: ms, polling: 50 }).then(() => true, () => false);
  await page.click("#enter"); await page.waitForTimeout(5000); await during("hall, walking", walk);
  const place = (): Promise<number[]> => page.evaluate(() => { const v = (window as any).__stageLive(); return [v.x ?? v.visitor?.x ?? 0, v.z ?? v.visitor?.z ?? 0]; }); const from = await place();
  /** How long the picture is black (ms): from the first to the last moment at which less than a twentieth of it is left. */
  const dark = async (act: () => Promise<unknown>): Promise<number> => { await page.evaluate(() => { const w = window as any, c = document.querySelector("canvas")!; w.__d = [0, 0]; w.__di = setInterval(() => { const o = c.style.opacity; if (o !== "" && Number(o) < 0.05) { const t = performance.now(); w.__d[0] ||= t; w.__d[1] = t; } else if (w.__d[1] && !w.__d[2]) w.__d[2] = performance.now(); }, 4); }); await act(); return Math.round((await page.evaluate("clearInterval(window.__di), (window.__d[2] ?? window.__d[1]) - window.__d[0]")) as number); };
  // the room is made ready while he looks at the map
  await during("map open, room on its way", async () => { await page.keyboard.press("l"); await page.waitForTimeout(Number(arg("look", "4000"))); }); await shot("map"); const t1 = Date.now(); out.dark = await dark(() => during("way in", async () => { await page.click("#map .dept.open rect", { force: true }); ok("the map leads into the room", await until("window.__stageLive().room && !window.__stageLive().room.moves")); })); console.log("black for", out.dark, "ms"); ok("at most a second of black on the first way in", (out.dark as number) <= 1000); out.wayIn = Date.now() - t1; console.log("way in", out.wayIn, "ms"); out.roomMB = +(room.reduce((a, s) => a + Number(s.split(" ").pop()), 0) / 1e6).toFixed(2);
  await page.waitForTimeout(500); await shot("room_1913"); await during("room 1913, walking", walk); const a = await live(); ok("the line runs", a.room!.t > 25); 
  await during("other year", async () => { await page.keyboard.press("Space"); ok("Space turns the year in the room", await until("window.__stageLive().year === '1914' && window.__stageLive().room && !window.__stageLive().room.moves")); await page.waitForTimeout(500); }); await shot("room_1914");
  await during("room 1914, walking", walk); await during("fast", async () => { await page.keyboard.press("n"); await page.waitForTimeout(3000); }); ok("N makes time run faster", (await live()).room!.pace > 1); await page.keyboard.press("n"); await page.waitForTimeout(300); ok("N again: its own pace", (await live()).room!.pace === 1);
  await page.keyboard.press("p"); await page.waitForTimeout(300); const p0 = (await live()).room!.t; await page.waitForTimeout(500); ok("P stops the time", (await live()).room!.t === p0); await page.keyboard.press("p");
  await page.keyboard.press("m"); await page.waitForTimeout(2500); await page.keyboard.press("m"); await page.waitForTimeout(300);
  await page.keyboard.press("l"); await page.waitForTimeout(600); await shot("map_in_room"); await during("way back", async () => { await page.click("#map .hall rect", { force: true }); ok("the map leads back", await until("!window.__stageLive().room")); await page.waitForTimeout(1500); }); ok("the hall is of the year he chose", (await live()).year === "1914"); await shot("hall_again"); console.log("place before and after", from, await place());
  await during("hall again, walking", walk); await during("second way in", async () => { await page.keyboard.press("l"); await page.waitForTimeout(400); await page.click("#map .dept.open rect", { force: true }); ok("a second way in", await until("window.__stageLive().room && !window.__stageLive().room.moves")); }); await page.close();
  for (const y of ["1913", "1914"]) { const d = await open(`room=magneto&year=${y}`), s = (await d.page.evaluate("window.__stageLive()")) as S; ok(`direct address, ${y} (${d.ready} ms)`, !!s.room && s.year === y); await d.page.close(); }
  out.gaps = a.gaps; out.backend = a.backend;
} catch (e) { bad.push(String((e as Error).message)); } finally { await browser.close(); server.close(); }
Object.assign(out, { errors: [...new Set(errors)].slice(0, 6), bad, loadAfter: loadavg()[0] }); console.log(JSON.stringify(out)); if (arg("out", "")) { const f = resolve(REPO, arg("out", "")); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, JSON.stringify(out, null, 1)); }
process.exit(bad.length || errors.length ? 1 : 0);
