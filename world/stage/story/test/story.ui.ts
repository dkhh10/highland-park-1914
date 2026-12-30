// The story as a visitor has it, in a real page of the built site: the voice, the clock, what is written when the sound is off, P and M, its end, and a step that leaves it.
//   npx vite build -c world/stage/vite.config.ts && tools/gpu_lock.sh story-ui npx tsx world/stage/story/test/story.ui.ts
import { preview } from "vite";
import { chromium } from "playwright-core";
import { SCENES } from "../scenes";
if (SCENES[0].id !== "table") throw new Error("the story begins otherwise");
const server = await preview({ configFile: "world/stage/vite.config.ts", preview: { port: 0 } }), browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist", "--mute-audio"] });
let bad = 0; const ok = (what: string, is: boolean, seen: unknown) => { if (!is) bad++; console.log(is ? "ok  " : "FAIL", what, JSON.stringify(seen)); };
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } }), errors: string[] = [], live = () => page.evaluate(() => { const l = (window as any).__stageLive(); return { scene: l.story?.scene ?? null, s: l.story?.s ?? 0, x: l.x, z: l.z, hero: l.hero, year: l.year, room: l.room, frame: l.frame, y: l.y, cast: l.cast, paused: l.paused, hint: document.getElementById("hints")!.classList.contains("on") }; });
  const until = async (scene: string | null, s: number, limit = 90) => { for (let i = 0; i < limit * 10; i++) { const l = await live(); if (l.scene === scene && l.s >= s) return l; await page.waitForTimeout(100); } return live(); };
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 300)); }); page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${server.resolvedUrls!.local[0]}?story=1`); await page.waitForFunction(() => document.body.classList.contains("ready"), undefined, { timeout: 300_000 }); await page.click("#enter");
  // the narrator (audio/voice.ts): speaks after the first click, over a hall that has gone down; which rows he says when is written in story/narration.json
  const heard = () => page.evaluate(() => { const q = (window as any).__stageAudio(); return { speaking: q.voice?.speaking ?? null, rows: (q.voice?.log ?? []).map((l: any) => `${l.row}${l.who}${l.from ? "+" : ""}`), db: q.db, muted: q.muted }; }), talks = async (n = 100) => { for (let i = 0; i < n; i++) { const h = await heard(); if (h.speaking !== null && h.speaking >= 0) return h; await page.waitForTimeout(100); } return heard(); };
  const v0 = await talks(); ok("the narrator speaks after the first click", v0.speaking !== null && v0.speaking >= 0, v0);
  await page.waitForTimeout(1500); await page.keyboard.press("KeyP"); await page.waitForTimeout(600); const v1 = await heard(); await page.keyboard.press("KeyP"); const v2 = await talks(30); ok("he waits with P and takes the sentence up again", v1.speaking === -1 && v2.speaking === v0.speaking && v2.rows.some((q: string) => q.endsWith("+")), [v1, v2]);
  await page.keyboard.press("KeyM"); await page.waitForTimeout(500); const v3 = await heard(); await page.keyboard.press("KeyM"); await page.waitForTimeout(500); const v4 = await heard(); ok("M silences him and all else", v3.muted && v3.db < -90 && !v4.muted && v4.db > -70, [v3, v4]);
  const caption = () => page.evaluate(() => { const c = document.getElementById("caption")!; return { text: c.textContent ?? "", dial: document.getElementById("dial")!.classList.contains("on"), hand: document.querySelector("#dial line")!.getAttribute("transform") }; });
  await until("walk", 0.5); const c0 = await caption(); ok("no clock while life goes at its own pace (D535)", !c0.dial, c0);
  await until("tangle", 3.8); const c1 = await caption(); await page.waitForTimeout(400); const c2 = await caption(); ok("the small clock runs where time runs", c1.dial && c2.dial && c1.hand !== c2.hand, [c1.hand, c2.hand]);
  await page.keyboard.press("KeyP"); const p0 = await live(); await page.waitForTimeout(700); const p1 = await live(); ok("P stops the scene, and pictures go on", p1.paused && p1.s === p0.s && p1.frame > p0.frame, [p0.s, p1.s]); await page.keyboard.press("KeyP"); const p2 = await until("tangle", p0.s + 0.5, 10); ok("and P lets it go on", !p2.paused, p2.s);
  const q0 = await until("door", 1.2); const c3 = await caption(); ok("the door of 1913, without a clock, and nothing written that is spoken", q0.scene === "door" && q0.year === "1913" && !c3.dial && !/buyers/.test(c3.text), c3);
  await page.keyboard.press("KeyM"); await until("rope", 1.6); const c4 = await caption(); ok("with the sound off he reads what is said (D536)", /What if the work came/.test(c4.text), c4); await page.keyboard.press("KeyM");
  const j = await until("jolt", 0.3); ok("1914 follows by itself, and says so", j.scene === "jolt" && j.year === "1914" && /1914/.test((await caption()).text), j);
  await until("both", 4.4); const pair = await page.evaluate(() => { const e = document.getElementById("beside")!; return { shown: !e.hidden, text: e.textContent }; }); ok("both years stand in one picture (D545)", pair.shown && /1913/.test(pair.text!) && /1914/.test(pair.text!), pair);
  const n = await until("caught", 1, 60); ok("up, back and then near to him without a stop", n.scene === "caught" && n.year === "1914", n); await until("wheel3", 1.2); const c5 = await caption(); ok("her words are always written", /slave driver/.test(c5.text), c5);
  const e = await until(null, 0, 90); ok("it ends in 1914, on the floor", e.scene === null && e.year === "1914" && e.y < 2.2, e); await page.waitForTimeout(1500); ok("with the keys shown", (await live()).hint, null);
  await page.keyboard.down("KeyW"); await page.waitForTimeout(1500); await page.keyboard.up("KeyW"); const f = await live(); ok("and he walks by himself", Math.hypot(f.x - e.x, f.z - e.z) > 0.4, f); const h1 = await heard(); await page.waitForTimeout(1500); const h2 = await heard(); ok("outside the story nobody narrates", h1.speaking === -1 && h2.rows.length === h1.rows.length, h2);
  await page.reload(); await page.waitForFunction(() => document.body.classList.contains("ready"), undefined, { timeout: 300_000 }); await page.click("#enter"); await until("carry", 1); await page.keyboard.down("KeyW"); await page.waitForTimeout(900); await page.keyboard.up("KeyW"); const g = await live(); ok("a step leaves the story, on his feet, in the hall", g.scene === null && Math.abs(g.y - 1.66) < 0.1, g);
  ok("no errors on the page", errors.length === 0, errors.slice(0, 3));
} finally { await browser.close(); await server.close(); }
process.exit(bad ? 1 : 0);
