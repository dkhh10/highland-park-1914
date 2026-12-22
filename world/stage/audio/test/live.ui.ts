// The sound module in the real shell: starts with the visitor's click, follows the clock, sleeps
// when the plant stands still, survives the change of year. Hall, men and cars are stand-ins.
//
//   tools/gpu_lock.sh sound-live npx tsx world/stage/audio/test/live.ui.ts

import { resolve } from "node:path";

const REPO = resolve(import.meta.dirname, "../../../..");
const { createServer } = await import("vite");
const server = await createServer({ configFile: resolve(REPO, "world/stage/vite.config.ts"), logLevel: "error", server: { port: 0, hmr: false, watch: null } });
await server.listen();
const { chromium } = await import("playwright-core");
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist", "--mute-audio"] });
interface Live { state: string; playing: boolean; muted: boolean; year: string; cost: number[]; stats?: { hrtf: number; pan: number; field: number; drop: number } }
let bad = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? "ok  " : "FAIL"} ${what}`); if (!ok) bad++; };
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.on("pageerror", (e) => { console.log("[page error]", e.message); bad++; });
  page.on("console", (m) => { if (m.type() === "error") console.log("[page]", m.text().slice(0, 300)); });
  const live = () => page.evaluate(() => (window as unknown as { __stageAudio?: () => unknown }).__stageAudio?.()) as Promise<Live>;
  await page.goto(`${server.resolvedUrls!.local[0]}?standin=hall,men,cars&tier=low&post=0`);
  await page.waitForFunction(() => !(document.getElementById("enter") as HTMLButtonElement)?.disabled, undefined, { timeout: 420_000 });
  let a = await live();
  check(!!a && !a.playing && a.state === "suspended", `silent before entry (${a?.state})`);
  await page.click("#enter");
  await page.waitForFunction(() => (window as unknown as { __stageAudio(): Live }).__stageAudio().playing, undefined, { timeout: 20_000 });
  await page.waitForTimeout(5000);
  a = await live();
  const total = (l: Live) => l.stats!.hrtf + l.stats!.pan + l.stats!.field;
  check(a.state === "running" && total(a) > 50, `runs after the click, ${total(a)} blows in 5 s`);
  const c = [...a.cost].sort((x, y) => x - y);
  console.log(`main thread 1913: median ${c[c.length >> 1].toFixed(2)} ms, p99 ${c[Math.floor(c.length * 0.99)].toFixed(2)} ms, ${c.length} frames`);
  check(c[c.length >> 1] < 1, "median under 1 ms");
  await page.keyboard.press("KeyP");
  await page.waitForTimeout(1500);
  a = await live();
  check(a.state === "suspended", `asleep while paused (${a.state})`);
  await page.keyboard.press("KeyP");
  await page.waitForTimeout(700);
  check((await live()).state === "running", "awake again");
  await page.keyboard.press("KeyM");
  check((await live()).muted, "M mutes");
  await page.keyboard.press("KeyM");
  check(!(await live()).muted, "M again plays");
  await page.keyboard.press("Space");
  await page.waitForTimeout(4000);
  a = await live();
  check(a.year === "1914" && a.playing && a.state === "running", "follows the change of year");
  const d = a.cost.slice(-120).sort((x, y) => x - y);
  console.log(`main thread 1914: median ${d[d.length >> 1].toFixed(2)} ms, p99 ${d[Math.floor(d.length * 0.99)].toFixed(2)} ms`);
  for (let i = 0; i < 6; i++) await page.keyboard.press("Period");
  const n0 = total(await live());
  await page.waitForTimeout(3000);
  a = await live();
  const e = a.cost.slice(-60).sort((x, y) => x - y);
  check(a.playing, `at 1000x: ${((total(a) - n0) / 3).toFixed(0)} blows a second, median ${e[e.length >> 1].toFixed(2)} ms`);
  console.log("gaps:", await page.evaluate(() => (window as unknown as { __stageLive(): { gaps: string[] } }).__stageLive().gaps.filter((g) => /sound|audio/.test(g))));
} finally {
  await browser.close();
  await server.close();
}
process.exit(bad ? 1 : 0);
