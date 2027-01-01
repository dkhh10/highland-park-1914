// The rope trial entered from the real page and its hall, as the story will do it (`open`, world/stage/rope/index.ts), 9.5 s long, and back: no word of main.ts is changed for it. Pictures and times of both places. Headless.
//   tools/gpu_lock.sh rope npx tsx world/stage/rope/dev/inpage.ts --out <dir>
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { createServer } from "vite";
import { launchChrome, REPO } from "../../../../scorer/ui/harness";
declare const window: any;
const i = process.argv.indexOf("--out"), out = resolve(i > 0 ? process.argv[i + 1] : "build/rope/inpage"); mkdirSync(out, { recursive: true });
const server = await createServer({ configFile: resolve(REPO, "world/stage/vite.config.ts"), logLevel: "error", server: { port: 0, host: "127.0.0.1", hmr: false, watch: null } }); await server.listen(); const { browser } = await launchChrome(true), page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
page.on("console", (m) => { if (m.type() === "error") console.log("[page]", m.text().slice(0, 600)); }); page.on("pageerror", (e) => console.log("[error]", String(e.stack ?? e).slice(0, 900)));
await page.addInitScript({ content: "globalThis.__name = (f) => f;" }); // tsx names the functions it hands over
try {
  await page.goto(`${server.resolvedUrls!.local[0]}index.html?capture=1&year=1913`); await page.waitForFunction(() => Boolean(window.__stage || window.__stageError), undefined, { timeout: 180000 }); console.log("page", await page.evaluate(() => window.__stageError ?? "ready"));
  await page.evaluate(async () => { const S = window.__stage; await S.load("1913"); await S.seek(600); const plan = "/core/plan.ts", { START: a, START_LOOK: l } = await import(/* @vite-ignore */ plan); window.eye = [a.x, a.eye, a.z, l.yaw, l.pitch, 60]; S.look(...window.eye); for (let k = 0; k < 40; k++) await S.step(33); }); await page.screenshot({ path: resolve(out, "hall_before.png") });
  const r = await page.evaluate(async () => {
    const S = window.__stage, { pipe, camera } = S, wait = (): Promise<unknown> => pipe.renderer.backend.device.queue.onSubmittedWorkDone(), t: Record<string, number[]> = { hall: [], rope: [], back: [] }, path = "/rope/index.ts", { open } = await import(/* @vite-ignore */ path), hall = pipe.scene;
    const run = async (k: string, n: number, f: (i: number) => void): Promise<number> => { let first = 0; for (let i = 0; i < n; i++) { const a = performance.now(); f(i); await wait(); const d = performance.now() - a; if (!i) first = d; if (i > 20) t[k].push(d); } return first; };
    await run("hall", 60, () => pipe.render(1 / 30)); const a0 = performance.now(), aside = await open((p: string) => new URL(`files/${p}`, document.baseURI).href), a1 = performance.now(); await aside.ready(pipe); const a2 = performance.now(); await aside.ready(pipe); const again = performance.now() - a2, kept = pipe.scene === hall;
    const first = await run("rope", 286, (i) => aside.picture(pipe, camera, i / 30, i ? 1 / 30 : 0)); window.aside = aside;
    const mid: Record<string, number> = {}; for (const k in t) if (t[k].length) { t[k].sort((x, y) => x - y); mid[k] = +t[k][t[k].length >> 1].toFixed(1); mid[`${k}95`] = +t[k][Math.floor(t[k].length * 0.95)].toFixed(1); } window.home = async () => { aside.leave(pipe); S.look(...window.eye); for (let k = 0; k < 40; k++) { pipe.render(1 / 30); await wait(); } return { back: pipe.scene === hall }; };
    return { ...mid, load: Math.round(a1 - a0), ready: Math.round(a2 - a1), again: +again.toFixed(1), kept, first: Math.round(first) };
  }); console.log(JSON.stringify(r)); await page.screenshot({ path: resolve(out, "rope_9.5.png") }); console.log(JSON.stringify(await page.evaluate(() => window.home()))); await page.screenshot({ path: resolve(out, "hall_after.png") });
  console.log(JSON.stringify(await page.evaluate(async () => { const S = window.__stage; await window.aside.ready(S.pipe); window.aside.picture(S.pipe, S.camera, 0, 0); await S.pipe.renderer.backend.device.queue.onSubmittedWorkDone(); return { twice: S.pipe.scene.name }; }))); await page.screenshot({ path: resolve(out, "rope_again.png") });
} finally { await browser.close(); await server.close(); }
process.exit(0);
