// The ride with one car in a real browser, from the key to the end: does the picture ever stand still, above all where one scene goes over into the next (F82)?
//   tools/gpu_lock.sh ride-live npx tsx world/stage/core/test/ride.ui.ts [--size 1600x900] [--until 100] [--spare 0: without the second plant, as it was]
import { loadavg } from "node:os";
import { resolve } from "node:path";

const arg = (n: string, d: string) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const [W, H] = arg("size", "1600x900").split("x").map(Number), until = Number(arg("until", "105"));
/** Longest time one and the same picture may stand (s). */
const HOLD = 0.3;
const { createServer } = await import("vite");
const server = await createServer({ configFile: resolve(import.meta.dirname, "../../vite.config.ts"), logLevel: "error", server: { port: 0, hmr: false, watch: null } });
await server.listen();
const { chromium } = await import("playwright-core");
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist"] });
let bad = 0;
const check = (name: string, ok: boolean, note = "") => { console.log(`${ok ? "pass" : "FAIL"}  ${name}${note ? `  (${note})` : ""}`); if (!ok) bad++; };
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } }), errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 300)); });
  await page.goto(`${server.resolvedUrls!.local[0]}?${arg("spare", "") === "0" ? "spare=0" : ""}`);
  await page.waitForFunction("window.__stageError || !document.getElementById('enter').disabled", undefined, { timeout: 300_000 });
  await page.mouse.click(W / 2, H / 3); await page.waitForTimeout(500);
  await page.evaluate(`(() => { const L = (window.__log = []); let n = -1, was = 0; const go = (now) => { const s = window.__stageLive(); if (s.frame !== n) { if (n >= 0) L.push([now, now - was, s.ride ? s.ride.plant : -1, s.ride ? s.ride.rate : 0, s.year === "1914" ? 1 : 0, s.cpu]); n = s.frame; was = now; } requestAnimationFrame(go); }; requestAnimationFrame(go); })()`);
  const key = Date.now();
  await page.keyboard.press("KeyR");
  await page.waitForFunction("window.__stageLive().ride", undefined, { timeout: 60_000 });
  console.log(`  begins ${((Date.now() - key) / 1000).toFixed(1)} s after its key`);
  const t0 = Date.now();
  while (Date.now() - t0 < until * 1000 && (await page.evaluate("!!window.__stageLive().ride"))) await page.waitForTimeout(500);
  const L = (await page.evaluate("window.__log")) as number[][], on = L.map((r, i) => ({ t: r[0], dt: r[1] / 1000, p: r[2], rate: r[3], y: r[4], first: i })).filter((r) => r.p >= 0).slice(5);
  const cuts = on.filter((r, i) => i && r.y === on[i - 1].y && r.p - on[i - 1].p > 60);
  console.log(`load ${loadavg()[0].toFixed(0)}, ${on.length} pictures in ${((on[on.length - 1].t - on[0].t) / 1000).toFixed(1)} s`);
  // the hold is the time from the last picture of one scene to the second of the next
  const holds = cuts.map((c) => { const i = on.indexOf(c); return Math.max(on[i].dt, on[i + 1]?.dt ?? 0); });
  check(`no dissolve holds the picture longer than ${HOLD} s`, cuts.length > 0 && Math.max(...holds) <= HOLD, holds.map((h) => h.toFixed(2)).join(" "));
  const g = (v: number[], p: number) => { v.sort((a, b) => a - b); return (1000 * v[Math.floor((v.length - 1) * p)]).toFixed(1); };
  for (const [n, f] of [["real time", (r: { rate: number }) => r.rate <= 1.001], ["fast time", (r: { rate: number }) => r.rate > 1.001]] as const) { const v = on.filter((r) => f(r) && !cuts.includes(r as never)).map((r) => r.dt); console.log(`  ${n}: ${v.length} pictures, ms between them median ${g(v, 0.5)} p95 ${g(v, 0.95)} most ${g(v, 1)}`); }
  check("rides to its end", !(await page.evaluate("!!window.__stageLive().ride")));
  check("no errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) { bad++; console.error(e); } finally { await browser.close(); await server.close(); }
process.exit(bad ? 1 : 0);
