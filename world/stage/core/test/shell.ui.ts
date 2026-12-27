// The shell in a real browser: start, walk, collide, fly, change the year, pause, speed.
//   tools/gpu_lock.sh shell npx tsx world/stage/core/test/shell.ui.ts [--from hall=../stage-hall] [--size 1600x900] [--fps 8] [--renderer webgl2] [--built]
import { loadavg } from "node:os";
import { resolve } from "node:path";

const arg = (n: string, d: string) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
if (arg("from", "")) process.env.STAGE_FROM = arg("from", "");
const [W, H] = arg("size", "1600x900").split("x").map(Number);
type Live = { year: string; entered: boolean; paused: boolean; speed: number; now: number; t: number; frame: number; fly: boolean; x: number; y: number; z: number; yaw: number; change: number; tour: number; hint: string | null; governor: { level: number; note: string; scale: number; settled: number }; trace: { on: boolean; shown: number; drawn: number }; cpu: number; men: number[][]; backend: string; gaps: string[]; info: { draws: number; triangles: number } };
declare const window: { __stageLive(): Live; __stageError?: string };

const { createServer, preview } = await import("vite");
const configFile = resolve(import.meta.dirname, "../../vite.config.ts"), built = process.argv.includes("--built"); // the page made by build:stage
const server = built ? await preview({ configFile, logLevel: "error", preview: { port: 5199 } }) : await createServer({ configFile, logLevel: "error", server: { port: 0, hmr: false, watch: null } });
if ("listen" in server) await server.listen();
const { chromium } = await import("playwright-core");
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist"] });
let bad = 0;
const check = (name: string, ok: boolean, note = "") => { console.log(`${ok ? "pass" : "FAIL"}  ${name}${note ? `  (${note})` : ""}`); if (!ok) bad++; };
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } }), errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 300)); });
  const t0 = Date.now(), r = arg("renderer", "");
  await page.goto(`${server.resolvedUrls!.local[0]}${r ? `?renderer=${r}` : ""}`);
  await page.waitForFunction(() => window.__stageError || !(document.getElementById("enter") as HTMLButtonElement).disabled, undefined, { timeout: 300_000 });
  const live = () => page.evaluate(() => window.__stageLive());
  console.log(`ready after ${((Date.now() - t0) / 1000).toFixed(1)} s (${built ? "built page" : "dev server"}, load ${loadavg()[0].toFixed(0)})`);
  check("start screen shows no panels", await page.locator("#hud").isHidden());
  const text = (await page.locator("#start").innerText()).split(/\s+/).length;
  check("few words before the hall, and the hall is in sight", text < 30 && (await page.evaluate(() => /gradient/.test(getComputedStyle(document.getElementById("start")!).backgroundImage))), `${text} words`);
  await page.click("#view", { force: true, position: { x: W / 2, y: H / 3 } }).catch(() => undefined);
  if (!(await live()).entered) await page.mouse.click(W / 2, H / 3);
  await page.waitForTimeout(600);
  let a = await live();
  check("walk in", a.entered && !(await page.locator("#hud").isHidden()), `${a.backend}, ${a.gaps.length} gaps`);
  await page.waitForTimeout(1500);
  let b = await live();
  check("time runs at 1x", b.t > a.t && Math.abs((b.t - a.t) / (b.now - a.now) - 1) < 0.1, `${((b.t - a.t) / (b.now - a.now)).toFixed(3)} s per s`);
  check("men move", b.men.some((m, i) => Math.hypot(m[0] - a.men[i][0], m[1] - a.men[i][1]) > 0.3));

  a = await live();
  check("one hint: how to walk", a.hint === "walk", (await page.locator("#hints").innerText()).replace(/\s+/g, " "));
  await page.keyboard.down("KeyW"); await page.waitForTimeout(1200); await page.keyboard.up("KeyW");
  await page.waitForTimeout(500);
  b = await live();
  check("walks at eye height", Math.hypot(b.x - a.x, b.z - a.z) > 0.6 && Math.abs(b.y - 1.66) < 0.05, `${Math.hypot(b.x - a.x, b.z - a.z).toFixed(2)} m`);
  await page.keyboard.down("ShiftLeft"); await page.keyboard.down("KeyD"); await page.waitForTimeout(5000); await page.keyboard.up("KeyD"); await page.keyboard.up("ShiftLeft");
  b = await live();
  check("stops at wall, cars and columns", b.x < 818 * 0.3048 && b.x > 742.5 * 0.3048, `X ${(b.x / 0.3048).toFixed(1)} ft`);

  await page.waitForTimeout(500);
  a = await live();
  const t1 = Date.now();
  await page.keyboard.press("Space");
  await page.waitForFunction(() => window.__stageLive().year === "1914", undefined, { timeout: 10_000 });
  const ms = Date.now() - t1;
  b = await live();
  check("year changes in place on one key", Math.hypot(b.x - a.x, b.z - a.z) < 0.02 && Math.abs(b.yaw - a.yaw) < 1e-3, `${ms} ms, no loading`);
  b = await live();
  await page.keyboard.down("KeyW"); await page.waitForTimeout(700); await page.keyboard.up("KeyW");
  a = await live();
  check("the change goes on by itself, the visitor stands", a.change > 0 && Math.hypot(b.x - a.x, b.z - a.z) < 0.05, `${a.change.toFixed(1)} s after the key`);
  const at = await page.evaluate(async () => { let t = 0; while (window.__stageLive().change >= 0) { t = window.__stageLive().change; await new Promise((ok) => requestAnimationFrame(ok)); } return t; });
  check("the change ends", at > 4 && at < 9, `${at.toFixed(1)} s`);
  const idle = async () => { await page.waitForFunction((n) => window.__stageLive().frame > n + 2, (await live()).frame, { timeout: 15_000 }); return page.waitForFunction(() => window.__stageLive().change < 0, undefined, { timeout: 15_000 }); };
  await page.keyboard.press("Space"); await page.waitForTimeout(300); await page.keyboard.press("Space"); await idle();
  a = await live();
  check("the key again goes straight to the end", a.year === "1913");
  await page.keyboard.press("Space"); await idle();
  await page.evaluate(() => document.exitPointerLock()); // a visitor presses Esc
  await page.click('#years button[data-year="1913"]');
  await page.waitForFunction(() => window.__stageLive().year === "1913", undefined, { timeout: 10_000 });
  check("year changes with the visible control", true);
  await idle();

  await page.waitForTimeout(600);
  await page.click("#pause");
  await page.waitForTimeout(200);
  a = await live(); await page.waitForTimeout(700); b = await live();
  check("pause holds men and time, the picture runs on", b.t === a.t && b.frame > a.frame && b.men.every((m, i) => m[0] === a.men[i][0]));
  await page.click("#pause");
  for (let i = 0; i < 3; i++) await page.click("#faster");
  a = await live(); await page.waitForTimeout(2000); b = await live();
  check("speed", b.speed === 15 && (b.t - a.t) / (b.now - a.now) > 12, `${((b.t - a.t) / (b.now - a.now)).toFixed(1)} s per s at 15x`);
  for (let i = 0; i < 3; i++) await page.click("#slower");
  await page.keyboard.press("KeyT");
  await page.waitForTimeout(1500);
  const early = await live();
  await page.waitForTimeout(6000);
  b = await live();
  const note = await page.locator("#trace-text").innerText();
  check("paths of light: one key, the clock runs ahead to draw them", early.speed > 1.5 && b.trace.on && b.trace.shown === 1 && b.trace.drawn > 60 && /interpretation/i.test(note) && /estimate/i.test(note), `${b.trace.drawn.toFixed(0)} s drawn, "${note.split(".")[0]}"`);
  await page.click("#pause"); await page.waitForTimeout(200);
  b = await live();
  check("the visitor's own clock setting comes back", b.speed === 1 && b.paused);
  await page.click("#pause"); await page.click("#trace"); await page.waitForTimeout(1500);
  b = await live();
  check("paths of light: off with the visible control", !b.trace.on && b.trace.shown === 0);
  // after the paths: at this speed ten minutes are drawn at once and there would be no rush to see
  for (let i = 0; i < 6; i++) await page.click("#faster");
  a = await live(); await page.waitForTimeout(3000); b = await live();
  console.log(`      at 1000x: ${((b.t - a.t) / (b.now - a.now)).toFixed(0)} s per s reached`);
  for (let i = 0; i < 6; i++) await page.click("#slower");
  await page.keyboard.press("KeyF"); await page.keyboard.down("KeyE"); await page.waitForTimeout(700); await page.keyboard.up("KeyE");
  b = await live();
  check("fly", b.fly && b.y > 2, `${b.y.toFixed(1)} m up`);
  await page.keyboard.press("KeyF");

  await page.click("#tour");
  await page.waitForTimeout(9000);
  b = await live();
  check("shown round on one click, in 1913", b.tour > 5 && b.year === "1913" && !(await page.locator("#years").isVisible()), `${b.tour.toFixed(1)} s`);
  await page.keyboard.down("KeyW"); await page.waitForTimeout(500); await page.keyboard.up("KeyW");
  a = await live();
  check("a walking key takes over at once", a.tour < 0 && (await page.locator("#years").isVisible()) && Math.hypot(b.x - a.x, b.z - a.z) < 2.5);

  await page.click("#tour"); await page.keyboard.press("KeyW", { delay: 60 }); // while the plant is still being run on in the dark
  await page.waitForTimeout(300); a = await live();
  check("a walking key takes over while the walk gets ready", a.tour < 0 && (await page.locator("#years").isVisible()));

  for (const y of ["1913", "1914"]) {
    await page.click(`#years button[data-year="${y}"]`); await page.waitForTimeout(200); await idle();
    await page.waitForTimeout(2500);
    const f = await page.evaluate(async (n) => { const d: number[] = []; let l = performance.now(); for (let i = 0; i < n; i++) { const t = await new Promise<number>((ok) => requestAnimationFrame(ok)); d.push(t - l); l = t; } return d.slice(3).sort((p, q) => p - q); }, 240);
    b = await live();
    console.log(`frame ${y} ${W}x${H}: median ${f[f.length >> 1].toFixed(1)} ms, p95 ${f[Math.floor(f.length * 0.95)].toFixed(1)}, p99 ${f[Math.floor(f.length * 0.99)].toFixed(1)}; ${b.governor.note}; main thread ${b.cpu.toFixed(1)} ms; ${b.info.draws} draws, ${(b.info.triangles / 1e6).toFixed(2)} M triangles; load ${loadavg()[0].toFixed(0)}`);
  }
  check("no errors in the page", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) {
  bad++;
  console.error("shell test stopped:", (e as Error).message);
} finally {
  await browser.close();
  await server.close();
}
process.exit(bad ? 1 : 0);
