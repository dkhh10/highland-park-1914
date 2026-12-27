// The free walk with one car in a real browser: make it his own and go along with it, walk away and come back, let time run, the same step in the other year; mouse, keys, touch.
//   tools/gpu_lock.sh walk npx tsx world/stage/core/test/walk.ui.ts [--size 1600x900] [--out build/walk/ui]      with --out: a picture of every stage
import { mkdirSync } from "node:fs";
import { loadavg } from "node:os";
import { resolve } from "node:path";

const arg = (n: string, d: string) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const [W, H] = arg("size", "1600x900").split("x").map(Number), out = arg("out", "");
interface N { unit: number; part: string; missing: string | null; place: string; going: boolean; x: number; z: number; at: number[]; soon: number | null }
interface Live { year: string; entered: boolean; t: number; now: number; frame: number; x: number; y: number; z: number; change: number; ride: object | null; gaps: string[]; follow: { own: Record<string, number | null>; unit: number | null; need: N | null; mode: string; rate: number; step: string | null; offer: { do: string } | null; words: Record<string, string> } }
declare const window: Window & { __stageLive(): Live; __stageError?: string; __slow: number[]; __runs: number };
const { createServer } = await import("vite");
const server = await createServer({ configFile: resolve(import.meta.dirname, "../../vite.config.ts"), logLevel: "error", server: { port: 0, hmr: false, watch: null } });
await server.listen();
const { chromium } = await import("playwright-core");
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist"] });
let bad = 0; const errors: string[] = [];
const check = (name: string, ok: boolean, note = "") => { console.log(`${ok ? "pass" : "FAIL"}  ${name}${note ? `  (${note})` : ""}`); if (!ok) bad++; };
type Page = import("playwright-core").Page;
const live = (p: Page) => p.evaluate(() => window.__stageLive());
const until = async (p: Page, what: string, f: (l: Live) => boolean, ms = 30_000): Promise<Live> => { const t0 = Date.now(); for (;;) { const l = await live(p); if (f(l)) return l; if (Date.now() - t0 > ms) { check(`waited for: ${what}`, false, JSON.stringify(l.follow).slice(0, 300)); return l; } await p.waitForTimeout(60); } };
const on = (l: Live) => l.change < 0 && l.follow.mode === "with the car";
/** Eye to car on the floor: 3.4 m at most from one of his places on it (core/mount.ts). */ const with_ = (l: Live) => l.follow.mode === "with the car" && away(l) < 3.7;
const away = (l: Live) => (l.follow.need ? Math.hypot(l.x - l.follow.need.x, l.z - l.follow.need.z) : Infinity);
async function open(p: Page, query = ""): Promise<void> {
  await p.addInitScript("globalThis.__name = (f) => f"); // the names that tsx puts into functions
  p.on("pageerror", (e) => errors.push(e.message)); p.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 300)); });
  await p.goto(`${server.resolvedUrls!.local[0]}${query}`); await p.waitForFunction(() => window.__stageError || !(document.getElementById("enter") as HTMLButtonElement).disabled, undefined, { timeout: 300_000 });
}
let n = 0; const snap = async (p: Page, name: string) => { if (out) { mkdirSync(resolve(out), { recursive: true }); await p.screenshot({ path: resolve(out, `${String(n++).padStart(2, "0")}_${name}.jpg`), type: "jpeg", quality: 85 }); } };
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } }); await open(page); console.log(`load ${loadavg()[0].toFixed(0)}`);
  await page.click("#enter"); await page.waitForTimeout(800);
  let a = await until(page, "a car is offered", (l) => l.follow.offer !== null, 8000);
  check("a car is offered to who has none, with its key", /Stay with this car/.test(await page.locator("#car-c").innerText()) && a.follow.unit === null); await snap(page, "offer");
  await page.keyboard.press("c"); a = await until(page, "own car", (l) => l.follow.unit !== null && with_(l) /* he is put there with the next picture */, 3000); const first = a.follow.unit;
  check("one key makes it his, and he goes along with it", first !== null && with_(a) && (await page.locator("#car-now").innerText()).length > 10, `car ${first}: ${a.follow.words.now} ${a.follow.words.next}`); await snap(page, "own");
  await page.keyboard.down("ShiftLeft"); await page.keyboard.down("KeyS"); await page.waitForTimeout(6000); await page.keyboard.up("KeyS"); await page.keyboard.up("ShiftLeft"); a = await live(page); const far = away(a);
  const mark = page.locator(".mark.own"), box = await mark.locator("i").boundingBox();
  check("its mark is seen from further off, inside the picture", Number(await mark.evaluate((e) => getComputedStyle(e).opacity)) > 0.5 && !!box && box.x > 0 && box.x < W && box.y > 0 && box.y < H, `${far.toFixed(1)} m away, mark at ${box?.x.toFixed(0)},${box?.y.toFixed(0)}`); await snap(page, "mark");
  if (a.follow.offer?.do !== "go") check("he can be taken to it", false, `${far.toFixed(1)} m`); else {
    await page.keyboard.press("c"); await page.waitForTimeout(150); a = await until(page, "at the car", on); check("one key takes him to it", with_(a), `${away(a).toFixed(1)} m from it`); await snap(page, "at_car");
  }
  a = await live(page); const t0 = a.t;
  a = await live(page); if (a.follow.words.run) {
    await page.evaluate(() => { window.__slow = []; let last = 0, f0 = -1; window.__runs = 1; const f = (t: number) => { const l = window.__stageLive(); if (l.frame !== f0) { if (last) window.__slow.push(t - last); last = t; f0 = l.frame; } if (window.__runs) requestAnimationFrame(f); }; requestAnimationFrame(f); });
    const w = a.follow.words.run; await page.keyboard.press("n"); await page.waitForTimeout(900); const b = await live(page), sign = await page.locator("#lapse").innerText();
    await snap(page, "run"); const c = await until(page, "time runs as usual again", (l) => l.follow.rate === 1 && l.follow.words.run !== "Stop here", 60_000); const slow = await page.evaluate(() => { window.__runs = 0; return window.__slow; });
    check("one key lets time run to the next thing, with its sign", b.follow.words.run === "Stop here" && /\dx/.test(sign), `"${w}": ${b.follow.rate.toFixed(0)}x, sign ${sign}, ${((c.t - a.t) / 1000).toFixed(0)} s of the plant in ${((c.now - a.now) / 1000).toFixed(1)} s`);
    console.log(`      longest picture meanwhile ${Math.max(...slow).toFixed(0)} ms, ${slow.filter((x) => x > 50).length} over 50 of ${slow.length}`);
  } void t0;
  await page.keyboard.down("KeyW"); await page.waitForTimeout(1400); await page.keyboard.up("KeyW"); a = await live(page); check("a walking key sets him down, and he walks", a.follow.mode === "free" && Math.abs(a.y - 1.66) < 0.1, `${a.follow.mode}, eye at ${a.y.toFixed(2)} m`); await snap(page, "down");
  // the car key never changes his car, on foot or from the air
  { const own = (await live(page)).follow.unit; for (let i = 0; i < 4; i++) { await page.keyboard.press("c"); await page.waitForTimeout(400); } await until(page, "at the car", on); a = await live(page); check("the car key never takes his car away", a.follow.unit === own);
    await page.keyboard.press("f"); await page.keyboard.down("KeyE"); await page.waitForTimeout(1500); await page.keyboard.up("KeyE"); await page.waitForTimeout(200); const up = await live(page), told = up.follow.words.car; await snap(page, "air"); await page.keyboard.press("c"); await page.waitForTimeout(200); a = await until(page, "back from the air", on);
    check("from the air the key takes him back to his car", up.y > 2.5 && told === "To my car" && a.follow.unit === own && with_(a), `from ${up.y.toFixed(1)} m, ${away(a).toFixed(1)} m from it`);
    let none = 0, looks = 0, off = 0; for (const t = Date.now(); Date.now() - t < 12_000; looks++) { const l = await live(page); if (!l.follow.words.run) none++; if (!with_(l)) off++; await page.waitForTimeout(100); } check("there is a way on at every moment", none === 0, `${looks} looks`); check("without a key he stays with his car (F154)", off === 0, `${off} of ${looks}`); }
  // the other year, the same step
  a = await until(page, "a step", (l) => l.follow.step !== null && l.change < 0); const step = a.follow.step, other = step === "small" ? "radiator" : step === "frame" ? "axles" : step /* what 1914 has instead (need.ts stepIn) */, T = Date.now(), leftAt = a.t; await page.keyboard.press(" ");
  let b = await until(page, "1914", (l) => l.year === "1914"); const ms = Date.now() - T, at = with_(b); b = await until(page, "the change is over", on, 20_000);
  check("he is at his car from the first picture of the other year (F153)", at && with_(b), `${away(b).toFixed(1)} m`);
  check("the other year keeps the step", b.follow.step === other && b.follow.unit !== null, `${step} at car ${b.follow.unit}, ${away(b).toFixed(1)} m from it, hall turned after ${ms} ms`);
  { const said = (await page.locator("#caption").innerText()).replace(/\s+/g, " "), bare = (l: string): string => l.replace(/:.*/, ""), from = bare(a.follow.words.label), to = bare(b.follow.words.label), one = from !== "" && to !== "" && (from.includes(to) || to.includes(from)); // the same step is said of the same part only, else that there is none (F128)
    check("and says so, or that there is none", one ? /the same step/i.test(said) && !/no such step/i.test(said) : /no such step/i.test(said) && !/the same step/i.test(said), `${from} -> ${to}: ${said}`); } await snap(page, "1914");
  a = await until(page, "hands on the part", (l) => !!l.follow.need?.going, 14_000); check("the step is then really done", a.follow.need?.going === true && a.follow.step === other, a.follow.words.now); await snap(page, "1914_done");
  await page.keyboard.press(" "); b = await until(page, "1913", (l) => l.year === "1913"); const sign = await page.locator("#lapse").innerText().catch(() => ""), shown = await page.locator("#lapse").evaluate((e) => e.classList.contains("on")); const jump = b.t - leftAt; b = await until(page, "the change is over", on, 20_000);
  check("back again, the same step; the time left out has its sign", b.follow.unit !== null && with_(b) && (Math.abs(jump - 3000) < 1500 || (shown && sign === "later") === jump > 3000), `${(jump / 1000).toFixed(0)} s left out, sign "${shown ? sign : ""}", ${b.follow.step} at car ${b.follow.unit}`); await snap(page, "1913_again");
  // the mouse: a click on another car
  await page.evaluate(() => document.exitPointerLock()); await page.reload(); await page.waitForFunction(() => !(document.getElementById("enter") as HTMLButtonElement).disabled, undefined, { timeout: 300_000 }); await page.click("#enter"); await page.waitForTimeout(700); await page.evaluate(() => document.exitPointerLock()); await page.waitForTimeout(300);
  await page.mouse.click(W * 0.24, H * 0.72); await page.waitForTimeout(300); a = await live(page); check("a click on a car makes it his", a.follow.unit !== null, `car ${a.follow.unit}`);
  await page.evaluate(() => document.exitPointerLock()); await page.waitForTimeout(200); a = await until(page, "a button", (l) => l.follow.words.run !== "", 20_000); const btn = "#car-n"; await page.click(btn); await page.waitForTimeout(500); b = await live(page); check("the buttons do the same with the mouse", b.follow.words.run === "Stop here", `${btn}: ${b.follow.mode}, ${b.follow.rate.toFixed(1)}x`);
  // the ride broken off: its car stays his
  await page.keyboard.press("r"); await until(page, "the ride", (l) => l.ride !== null, 60_000); await page.waitForTimeout(1500); await page.keyboard.press("w"); a = await until(page, "off the ride", (l) => l.ride === null); await page.waitForTimeout(300); a = await live(page);
  check("after the ride its car is his", a.follow.unit === 2219 && a.follow.need !== null, a.follow.words.now); await page.close();
  // touch
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), phone = await ctx.newPage(); await open(phone, "?tier=low");
  await phone.tap("#enter"); await phone.waitForTimeout(900); await phone.touchscreen.tap(844 * 0.24, 390 * 0.72); await phone.waitForTimeout(400); a = await live(phone);
  check("touch: a tap on a car makes it his", a.follow.unit !== null, `car ${a.follow.unit}`); await snap(phone, "phone");
  await phone.evaluate(([x, y]) => document.elementFromPoint(x, y)?.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: x, clientY: y, detail: 1 })), [844 * 0.24, 390 * 0.72]); await phone.waitForTimeout(200); a = await live(phone); check("touch: the click after the tap that chose the car lets no time run", a.follow.words.run !== "Stop here", a.follow.words.run); // under load it comes only after the panel is there
  const id = "#car-n"; if (await phone.locator(id).isVisible()) { const w = (await live(phone)).follow.words.run; await phone.tap(id); let top = 1; for (const t = Date.now(); Date.now() - t < 1500 && top <= 1.2 && (await live(phone)).follow.words.run !== "Stop here"; ) { top = Math.max(top, (await live(phone)).follow.rate); await phone.waitForTimeout(30); } b = await live(phone); check("touch: the buttons work", top > 1.2 || b.follow.words.run === "Stop here", `${id} "${w}": ${top.toFixed(1)}x, then "${b.follow.words.run}", ${b.follow.words.now}`); }
  const boxes = await phone.evaluate(() => ["car", "years", "trace", "time", "more"].map((k) => { const r = document.getElementById(k)!.getBoundingClientRect(); return [k, r.left, r.top, r.right, r.bottom] as const; })), hit = boxes.slice(1).filter((q) => q[3] > boxes[0][1] && q[1] < boxes[0][3] && q[4] > boxes[0][2] && q[2] < boxes[0][4]).map((q) => q[0]); check("touch: the panel covers no other control", hit.length === 0, hit.join(", "));
  check("no errors on the page", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) { bad++; console.error("walk test failed:", e); } finally { await browser.close(); await server.close(); }
console.log(bad ? `${bad} FAILED` : "all passed"); process.exit(bad ? 1 : 0);
