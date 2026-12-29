// The walk within the story as a visitor does it, in a real page of the built site: his keys move him, do not end the story, and he is taken along again when he lets go.
//   npx vite build -c world/stage/vite.config.ts && tools/gpu_lock.sh story-ui npx tsx world/stage/story/test/story.ui.ts
import { WAY } from "../way";
import { preview } from "vite";
import { chromium } from "playwright-core";
const server = await preview({ configFile: "world/stage/vite.config.ts", preview: { port: 0 } }), browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist", "--mute-audio"] });
let bad = 0; const ok = (what: string, is: boolean, seen: unknown) => { if (!is) bad++; console.log(is ? "ok  " : "FAIL", what, JSON.stringify(seen)); };
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } }), errors: string[] = [], live = () => page.evaluate(() => { const l = (window as any).__stageLive(); return { scene: l.story?.scene ?? null, s: l.story?.s ?? 0, x: l.x, z: l.z, hero: l.hero, year: l.year, room: l.room, frame: l.frame, y: l.y, cast: l.cast, paused: l.paused, hint: document.getElementById("hints")!.classList.contains("on") }; });
  const until = async (scene: string | null, s: number, limit = 90) => { for (let i = 0; i < limit * 10; i++) { const l = await live(); if (l.scene === scene && l.s >= s) return l; await page.waitForTimeout(100); } return live(); };
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 300)); }); page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${server.resolvedUrls!.local[0]}?story=1`); await page.waitForFunction(() => document.body.classList.contains("ready"), undefined, { timeout: 300_000 }); await page.click("#enter");
  await until("walk", 0.4); const a = await live(); await page.keyboard.down("KeyS"); const b = await until("walk", 1.7); await page.keyboard.up("KeyS");
  ok("his own key moves him, and the story goes on", b.scene === "walk" && Math.hypot(b.x - a.x, b.z - a.z) > 0.8, [a, b]); ok("the keys are shown", b.hint, b.hint);
  const own = await page.evaluate(() => document.querySelector("#caption .own")?.textContent ?? ""); const c = await until("walk", 5.3), [, wx, wz] = WAY[WAY.length - 1]; ok("taken along again when he lets go", Math.hypot(c.x - wx, c.z - wz) < 1.2, c);
  await until("tangle", 3.6); const said = await page.evaluate(() => document.querySelector("#caption .own")?.textContent ?? ""); ok("his own way is named, and only then", own === "" && said !== "", [own, said]); await page.keyboard.press("KeyW"); const d = await until("tangle", 5); ok("a key that comes late does not end the story", d.scene === "tangle", d);
  ok("the room of the magnet wheels is ready long before its scene", d.cast, d.cast);
  const r = await until("row", 0.5, 40); ok("it comes after the tangle, in 1913", r.scene === "row" && r.year === "1913" && r.room !== null && r.y > 3, r);
  await page.keyboard.press("KeyP"); const p0 = await live(); await page.waitForTimeout(700); const p1 = await live(); ok("P stops the scene and the plant, and pictures go on", p1.paused && p1.s === p0.s && p1.room.t === p0.room.t && p1.frame > p0.frame, [p0.s, p1.s]); await page.keyboard.press("KeyP"); const p2 = await until("row", p0.s + 0.5, 10); ok("and P lets it go on", p2.scene === "row" && !p2.paused, p2.s);
  const w = await until("chain", 3.6, 40); ok("1914 follows by itself, with its words", w.year === "1914" && /The men stay/.test(await page.evaluate(() => document.querySelector("#caption")?.textContent ?? "")), w.s);
  const h = await until("hall", 3.5, 40); ok("and then the hall again, in 1914", h.scene === "hall" && h.room === null && h.year === "1914", h);
  const e = await until(null, 0, 120); ok("it ends in 1914, on the floor", e.scene === null && e.year === "1914", e); await page.waitForTimeout(1500); ok("with the keys shown", (await live()).hint, null);
  await page.keyboard.down("KeyW"); await page.waitForTimeout(1500); await page.keyboard.up("KeyW"); const f = await live(); ok("and he walks by himself", Math.hypot(f.x - e.x, f.z - e.z) > 0.4, f);
  // whoever goes on by himself inside the room stays there and walks; the map takes him back to the hall
  await page.reload(); await page.waitForFunction(() => document.body.classList.contains("ready"), undefined, { timeout: 300_000 }); await page.click("#enter"); const go = await until("walk", 5, 60), him = String(go.hero).split(" ").map(Number); ok("the man of 1913 walks where the way chosen for the visitor expects him (F210)", Math.hypot(him[0] - 240.5, him[1] + 93.9) < 0.5 && Math.hypot(him[0] - go.x, him[1] - go.z) < 4, go); const k = await until("push", 1, 90); await page.keyboard.down("KeyS"); await page.waitForTimeout(900); await page.keyboard.up("KeyS"); await page.waitForTimeout(1200); const g = await live();
  ok("a step leaves the story in the room, on his feet", k.scene === "push" && g.scene === null && g.room !== null && Math.abs(g.y - 1.66) < 0.06 && Math.abs(g.room.fov - 58) < 0.2 && g.hint, g); await page.waitForTimeout(500); const g1 = await live(); ok("and the line works on at the pace of life", g1.room.pace === 1 && g1.room.t > g.room.t, g1.room);
  await page.keyboard.press("KeyL"); await page.waitForTimeout(600); await page.click("#map .hall rect", { force: true }); for (let i = 0; i < 100 && (await live()).room; i++) await page.waitForTimeout(100); await page.waitForTimeout(1500); const m = await live(); ok("the map takes him back to the hall", m.room === null && m.year === "1913", m); await page.screenshot({ path: "build/wheel3/after_map.jpg", type: "jpeg" });
  ok("no errors on the page", errors.length === 0, errors.slice(0, 3));
} finally { await browser.close(); await server.close(); }
process.exit(bad ? 1 : 0);
