// The scene at the gate entered from the real page and its hall, as the story will do it (world/stage/gate/index.ts, header), and back: no word of main.ts is changed for it. Pictures and times of both places. Headless.
//   tools/gpu_lock.sh gate npx tsx tools/gate/inpage.ts --out <dir>
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { createServer } from "vite";
import { launchChrome, REPO } from "../../scorer/ui/harness";
declare const window: any;
const i = process.argv.indexOf("--out"), out = resolve(i > 0 ? process.argv[i + 1] : "build/gate/inpage"); mkdirSync(out, { recursive: true });
const server = await createServer({ configFile: resolve(REPO, "world/stage/vite.config.ts"), logLevel: "error", server: { port: 0, host: "127.0.0.1", hmr: false, watch: null } }); await server.listen(); const { browser } = await launchChrome(true), page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
page.on("console", (m) => { if (m.type() === "error") console.log("[page]", m.text().slice(0, 600)); }); page.on("pageerror", (e) => console.log("[error]", String(e.stack ?? e).slice(0, 900)));
await page.addInitScript({ content: "globalThis.__name = (f) => f;" }); // tsx names the functions it hands over
try {
  await page.goto(`${server.resolvedUrls!.local[0]}index.html?capture=1&year=1914`); await page.waitForFunction(() => Boolean(window.__stage || window.__stageError), undefined, { timeout: 180000 }); console.log("page", await page.evaluate(() => window.__stageError ?? "ready"));
  await page.evaluate(async () => { const S = window.__stage; await S.load("1914"); await S.seek(63); const plan = "/core/plan.ts", { START: a, START_LOOK: l } = await import(/* @vite-ignore */ plan); S.look(a.x, a.eye, a.z, l?.yaw ?? 0, l?.pitch ?? 0, 60); for (let k = 0; k < 40; k++) await S.step(33); }); await page.screenshot({ path: resolve(out, "hall_before.png") });
  const r = await page.evaluate(async () => {
    const S = window.__stage, { pipe, camera, scene } = S, wait = (): Promise<unknown> => pipe.renderer.backend.device.queue.onSubmittedWorkDone(), t: Record<string, number[]> = { hall: [], gate: [], back: [] }; const url = (p: string): string => new URL(`files/${p}`, document.baseURI).href, path = "/gate/index.ts", { openGate } = await import(/* @vite-ignore */ path);
    for (let k = 0; k < 60; k++) { const a = performance.now(); pipe.render(1 / 30); await wait(); if (k > 20) t.hall.push(performance.now() - a); }
    const was = [camera.position.toArray(), camera.rotation.toArray(), camera.fov], a0 = performance.now(), gate = await openGate(url), a1 = performance.now(); await gate.ready(pipe, async () => { pipe.render(0); await wait(); }); const a2 = performance.now();
    pipe.enter(gate.scene); pipe.cut(); for (let k = 0; k < 90; k++) { const a = performance.now(), v = gate.show(k / 30, camera.aspect); camera.position.set(v.at[0], v.at[1], v.at[2]); camera.rotation.set(v.at[4], v.at[3], 0, "YXZ"); camera.fov = v.fov; camera.updateProjectionMatrix(); pipe.render(1 / 30); await wait(); if (k === 0) (window as any).first = performance.now() - a; if (k > 20) t.gate.push(performance.now() - a); }
    (window as any).back = async () => { camera.position.set(...(was[0] as [number, number, number])); camera.rotation.set(was[1][0], was[1][1], was[1][2], was[1][3]); camera.fov = was[2]; camera.updateProjectionMatrix(); pipe.enter(scene); gate.hide(); for (let k = 0; k < 40; k++) { pipe.render(1 / 30); await wait(); } };
    const mid: Record<string, number> = {}; for (const k in t) if (t[k].length) mid[k] = +t[k].sort((x, y) => x - y)[t[k].length >> 1].toFixed(1); return { ...mid, load: Math.round(a1 - a0), ready: Math.round(a2 - a1), first: Math.round((window as any).first) };
  }); console.log(JSON.stringify(r)); await page.screenshot({ path: resolve(out, "gate.png") }); await page.evaluate(() => window.back()); await page.screenshot({ path: resolve(out, "hall_after.png") });
} finally { await browser.close(); await server.close(); }
process.exit(0);
