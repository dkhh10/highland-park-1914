// Tick and music in the real page, told once in real time (about three minutes): the piece asked for in the address is the one that plays, a pause in the middle of it silences both and they go on together,
// both are cut at the gate, the tick comes back alone with him and ends with the table. The bare phrase comes after her words at the first table and once more at the end.
//   tools/gpu_lock.sh music-live npx tsx world/stage/audio/test/music.ui.ts [--music 2] [--query "tier=low"]
import { resolve } from "node:path";
import { BAR, BEAT, plan } from "../beat";

const arg = (n: string, d: string) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; }, piece = arg("music", "2"), P = plan()!;
const { createServer } = await import("vite"), server = await createServer({ configFile: resolve(import.meta.dirname, "../../vite.config.ts"), logLevel: "error", server: { port: 0, hmr: false, watch: null } }); await server.listen();
const { chromium } = await import("playwright-core"), browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist", "--mute-audio"] });
interface Live { scene: string | null; s: number; state: string; db: number; music: { piece: number; ticks: number[]; music: { what: string; t: number }[] } | null; cost: number[] }
let bad = 0; const check = (ok: boolean, what: string) => { console.log(`${ok ? "ok  " : "FAIL"} ${what}`); if (!ok) bad++; };
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } }); page.on("pageerror", (e) => { console.log("[page error]", e.message.slice(0, 300)); bad++; });
  await page.goto(`${server.resolvedUrls!.local[0]}?story=1&music=${piece}&${arg("query", "tier=low")}`); await page.waitForFunction(() => document.body.classList.contains("ready"), undefined, { timeout: 420_000 }); await page.click("#enter");
  const live = () => page.evaluate("(() => { const a = window.__stageAudio(), l = window.__stageLive(); return { scene: l.story?.scene ?? null, s: l.story?.s ?? 0, state: a.state, db: a.db, music: a.music, cost: a.cost }; })()") as Promise<Live>;
  const until = async (id: string, s = 0) => { const t0 = Date.now(); for (;;) { const l = await live(); if (l.scene === id && l.s >= s) return l; if (Date.now() - t0 > 240_000) throw new Error(`${id} has not come, now ${l.scene} ${l.s}`); await page.waitForTimeout(60); } };
  let a = await until("hands", 0.3); check(a.music!.ticks.length === 0, "no tick yet"); check(a.music!.music.filter((q) => q.what === "phrase").length === 1, "the bare phrase after her words at the table");
  a = await until("rest", 0.1); check(a.music!.ticks.length === 0, "none before the jolt");
  a = await until("stands", 4); check(a.music!.piece === Number(piece), `piece ${a.music!.piece} plays`); check(a.music!.music.some((q) => q.what === "layer 1"), "its first layer is in");
  const n = a.music!.ticks.length; await page.keyboard.press("KeyP"); await page.waitForTimeout(1500); a = await live(); check(a.state === "suspended" && a.music!.ticks.length <= n + 1, `paused: ${a.state}, no more ticks`); await page.keyboard.press("KeyP");
  // row 10 is the gate: music and tick end with its first picture; the tick comes back with him and goes on through his day, and ends with the table
  a = await until("gate", 1.5); const m = a.music!, layers = m.music.filter((q) => q.what.startsWith("layer")).slice(-4), cut = m.music.filter((q) => q.what === "cut").at(-1)!.t, late = m.ticks.slice(-14), even = (T: number[]): boolean => T.every((t, i) => !i || Math.abs(t - T[i - 1] - BEAT) < 0.001);
  check(even(late), "ticks are even"); console.log("     last ticks", late.map((t) => t.toFixed(2)).join(" "), "| layers", layers.map((q) => q.t.toFixed(2)).join(" "), "| cut", cut.toFixed(2));
  const off = (t: number) => { const u = (t - late[late.length - 1]) / BEAT; return Math.abs(u - Math.round(u)) * BEAT; }; check(off(layers.at(-1)!.t + 0.03) < 0.002, `the last layer lies on the tick (${(1000 * off(layers.at(-1)!.t + 0.03)).toFixed(1)} ms)`);
  // where the last layer comes depends on the voices the page has loaded; where the cut falls between two ticks only on the scenes
  const bars = (cut - layers.at(-1)!.t - 0.03) / BAR, part = bars % 1, lag = ((cut - late[0] - P.cut) / BEAT) % 1; check(bars > 1 && part > 0.24 && part < 0.76, `cut inside a bar, ${bars.toFixed(2)} bars after it`); check(Math.min(Math.abs(lag), 1 - Math.abs(lag)) * BEAT < 0.01, "at the first picture of the gate"); check(late.at(-1)! < cut + 0.01, "the tick ends with it");
  const held = m.ticks.length; await page.waitForTimeout(2500); check((await live()).music!.ticks.length === held, "no tick at the gate");
  a = await until("day2", 3); const again1 = a.music!.ticks.slice(held); check(again1.length > 4 && even(again1), `the tick alone again with him, even (${again1.length})`); check(off(again1[0]) < 0.25, `on the same grid (${(1000 * off(again1[0])).toFixed(0)} ms beside it)`);
  a = await until("scored", 6.5); check(even(a.music!.ticks.slice(held)), `and even to the end of his day (${a.music!.ticks.length - held})`);
  a = await until("cold", 1.2); const end = a.music!.ticks.length; await page.waitForTimeout(2500); check((await live()).music!.ticks.length === end, "and ends with the table"); const c = [...a.cost].sort((x, y) => x - y); console.log(`     main thread: median ${c[c.length >> 1].toFixed(2)} ms, p99 ${c[Math.floor(c.length * 0.99)].toFixed(2)} ms`);
  a = await until("source", 1.5); const again = a.music!.music.filter((q) => q.what === "phrase again"), v = await page.evaluate("window.__stageAudio().voice.log.at(-1)") as { t: number; seconds: number }; check(again.length === 1 && again[0].t - v.t - v.seconds >= 2, `and once more at the end, ${again.length ? (again[0].t - v.t - v.seconds).toFixed(1) : "-"} s after the last word`);
  check(!a.music!.music.some((q) => q.t > cut + 0.01 && q !== again[0] && q.what !== "phrase again"), "no other music after the cut");
} catch (e) { console.log("FAIL", (e as Error).message.slice(0, 500)); bad++; } finally { await browser.close(); await server.close(); }
process.exit(bad ? 1 : 0);
