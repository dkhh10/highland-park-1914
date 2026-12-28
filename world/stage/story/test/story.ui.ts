// The walk within the story as a visitor does it, in a real page of the built site: his keys move him, do not end the story, and he is taken along again when he lets go.
//   npx vite build -c world/stage/vite.config.ts && tools/gpu_lock.sh story-ui npx tsx world/stage/story/test/story.ui.ts
import { WAY } from "../way";
import { preview } from "vite";
import { chromium } from "playwright-core";
const server = await preview({ configFile: "world/stage/vite.config.ts", preview: { port: 0 } }), browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist", "--mute-audio"] });
let bad = 0; const ok = (what: string, is: boolean, seen: unknown) => { if (!is) bad++; console.log(is ? "ok  " : "FAIL", what, JSON.stringify(seen)); };
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } }), live = () => page.evaluate(() => { const l = (window as any).__stageLive(); return { scene: l.story?.scene ?? null, s: l.story?.s ?? 0, x: l.x, z: l.z, hero: l.hero, year: l.year, hint: document.getElementById("hints")!.classList.contains("on") }; });
  const until = async (scene: string | null, s: number, limit = 90) => { for (let i = 0; i < limit * 10; i++) { const l = await live(); if (l.scene === scene && l.s >= s) return l; await page.waitForTimeout(100); } return live(); };
  await page.goto(`${server.resolvedUrls!.local[0]}?story=1`); await page.waitForFunction(() => document.body.classList.contains("ready"), undefined, { timeout: 300_000 }); await page.click("#enter");
  await until("walk", 0.4); const a = await live(); await page.keyboard.down("KeyS"); const b = await until("walk", 1.7); await page.keyboard.up("KeyS");
  ok("his own key moves him, and the story goes on", b.scene === "walk" && Math.hypot(b.x - a.x, b.z - a.z) > 0.8, [a, b]); ok("the keys are shown", b.hint, b.hint);
  const own = await page.evaluate(() => document.querySelector("#caption .own")?.textContent ?? ""); const c = await until("walk", 5.3), [, wx, wz] = WAY[WAY.length - 1]; ok("taken along again when he lets go", Math.hypot(c.x - wx, c.z - wz) < 1.2, c);
  await until("tangle", 3.6); const said = await page.evaluate(() => document.querySelector("#caption .own")?.textContent ?? ""); ok("his own way is named, and only then", own === "" && said !== "", [own, said]); await page.keyboard.press("KeyW"); const d = await until("tangle", 5); ok("a key that comes late does not end the story", d.scene === "tangle", d);
  const e = await until(null, 0, 120); ok("it ends in 1914, on the floor", e.scene === null && e.year === "1914", e); await page.waitForTimeout(1500); ok("with the keys shown", (await live()).hint, null);
  await page.keyboard.down("KeyW"); await page.waitForTimeout(1500); await page.keyboard.up("KeyW"); const f = await live(); ok("and he walks by himself", Math.hypot(f.x - e.x, f.z - e.z) > 0.4, f);
} finally { await browser.close(); await server.close(); }
process.exit(bad ? 1 : 0);
