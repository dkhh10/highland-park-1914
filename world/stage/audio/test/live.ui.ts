// The sound module in the real shell, with whatever real modules the branch holds: starts with the
// visitor's click, follows the clock, sleeps when the plant stands still or the tab is hidden,
// survives the change of year, keeps to reduced motion.
//
//   tools/gpu_lock.sh sound-live npx tsx world/stage/audio/test/live.ui.ts [--browser webkit] [--query "tier=low&renderer=webgl2"]
//
// A headless browser cannot hide its tab: document.hidden is overridden and the event sent by hand.

import { resolve } from "node:path";

const REPO = resolve(import.meta.dirname, "../../../..");
const arg = (n: string, d: string) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const { createServer } = await import("vite");
const server = await createServer({ configFile: resolve(REPO, "world/stage/vite.config.ts"), logLevel: "error", server: { port: 0, hmr: false, watch: null } });
await server.listen();
const pw = await import("playwright-core"), kind = arg("browser", "chrome");
const browser = kind === "webkit" ? await pw.webkit.launch({ headless: true, ...(process.env.WEBKIT_PATH ? { executablePath: process.env.WEBKIT_PATH } : {}) }) : await pw.chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist", "--mute-audio"] });
interface Live { state: string; playing: boolean; muted: boolean; year: string; cost: number[]; db: number; stats?: { hrtf: number; pan: number; field: number; drop: number } }
let bad = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? "ok  " : "FAIL"} ${what}`); if (!ok) bad++; };
const url = `${server.resolvedUrls!.local[0]}?${arg("query", "")}`;
async function open(calm: boolean) {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 }, reducedMotion: calm ? "reduce" : "no-preference" });
  page.on("pageerror", (e) => { console.log("[page error]", e.message.slice(0, 300)); bad++; });
  page.on("console", (m) => { if (m.type() === "error") console.log("[page]", m.text().slice(0, 300)); });
  await page.goto(url);
  await page.waitForFunction(() => (window as unknown as { __stageError?: string }).__stageError || (document.getElementById("enter") && !(document.getElementById("enter") as HTMLButtonElement).disabled), undefined, { timeout: 420_000 });
  const err = await page.evaluate(() => (window as unknown as { __stageError?: string }).__stageError);
  if (err) throw new Error(err);
  const live = () => page.evaluate(() => (window as unknown as { __stageAudio?: () => unknown }).__stageAudio?.()) as Promise<Live>;
  /** Mean level of some moments. */
  const level = async (n = 12) => { let s = 0; for (let i = 0; i < n; i++) { s += 10 ** ((await live()).db / 10); await page.waitForTimeout(170); } return 10 * Math.log10(s / n); };
  // as text: the TypeScript runner puts a helper into functions that the page does not have
  const hide = (on: boolean) => page.evaluate(`Object.defineProperty(document, "hidden", { configurable: true, value: ${on} }); document.dispatchEvent(new Event("visibilitychange"));`);
  const enter = async () => { await page.click("#enter"); await page.waitForFunction(() => (window as unknown as { __stageAudio(): Live }).__stageAudio().playing, undefined, { timeout: 30_000 }); await page.waitForTimeout(4000); };
  return { page, live, level, enter, hide };
}
const total = (l: Live) => l.stats!.hrtf + l.stats!.pan + l.stats!.field;
/** The first frames set voices up and warm the code: they stand apart. */
const ms = (c0: number[], first = 0) => { const c = c0.slice(first); const s = [...c].sort((a, b) => a - b); return `median ${s[s.length >> 1]?.toFixed(2)} ms, p99 ${s[Math.floor(s.length * 0.99)]?.toFixed(2)} ms, ${s.length} frames${first ? `; first ${first} frames at most ${Math.max(...c0.slice(0, first)).toFixed(1)} ms` : ""}`; };
try {
  const { page, live, level, enter, hide } = await open(false);
  let a = await live();
  check(!!a && !a.playing && a.state !== "running", `silent before entry (${a?.state})`);
  await enter();
  a = await live();
  check(a.state === "running" && total(a) > 50, `runs after the click, ${total(a)} blows in 4 s`);
  const here = await level();
  check(here > -50 && here < -12, `sounds, ${here.toFixed(1)} dBFS`);
  a = await live();
  console.log(`main thread 1913: ${ms(a.cost, 20)}`);
  await page.keyboard.press("KeyP"); await page.waitForTimeout(1600);
  a = await live();
  check(a.state === "suspended", `asleep while paused (${a.state})`);
  await page.keyboard.press("KeyP"); await page.waitForTimeout(900);
  check((await live()).state === "running", "awake again");
  await hide(true);
  await page.waitForTimeout(1600);
  const n = total(await live());
  a = await live();
  check(a.state === "suspended", `asleep in a hidden tab (${a.state})`);
  await page.waitForTimeout(1500);
  check(total(await live()) === n, "and nothing is queued up there");
  await hide(false);
  await page.waitForTimeout(900);
  const back = await level();
  check((await live()).state === "running" && back > -50 && back < here + 9, `back in the tab without a burst, ${back.toFixed(1)} dBFS`);
  await page.keyboard.press("KeyM"); await page.waitForTimeout(600);
  const quiet = await level(3);
  check((await live()).muted && quiet < -90, `M mutes (${quiet.toFixed(0)} dBFS)`);
  await page.keyboard.press("KeyM"); await page.waitForTimeout(400);
  for (let i = 0; i < 6; i++) await page.keyboard.press("Period");
  await page.waitForTimeout(2500);
  const fast = await level(), t0 = total(await live());
  await page.waitForTimeout(3000);
  a = await live();
  check(fast > here - 3, `1000x in 1913: ${fast.toFixed(1)} dBFS, ${((total(a) - t0) / 3).toFixed(0)} blows a second`);
  console.log(`main thread 1000x: ${ms(a.cost.slice(-90))}`);
  for (let i = 0; i < 6; i++) await page.keyboard.press("Comma");
  await page.keyboard.press("Space"); await page.waitForTimeout(4000);
  a = await live();
  const after = await level();
  check(a.year === "1914" && a.playing && a.state === "running" && after > -55, `follows the change of year, ${after.toFixed(1)} dBFS`);
  console.log(`main thread 1914: ${ms(a.cost.slice(-120))}`);
  console.log("gaps:", await page.evaluate(() => (window as unknown as { __stageLive(): { gaps: string[]; backend: string } }).__stageLive()).then((l) => [l.backend, ...l.gaps]));
  await page.close();
  if (!process.argv.includes("--short")) {
    const calm = await open(true);
    await calm.enter();
    const soft = await calm.level();
    await calm.page.keyboard.press("Space"); await calm.page.waitForTimeout(3000);
    a = await calm.live();
    check(soft > -50 && a.year === "1914" && a.playing, `reduced motion: plays (${soft.toFixed(1)} dBFS) and changes the year`);
  }
} catch (e) {
  console.log("FAIL", (e as Error).message.slice(0, 600)); bad++;
} finally {
  await browser.close();
  await server.close();
}
process.exit(bad ? 1 : 0);
