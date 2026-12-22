// Shots and clips of the men in their neutral test scene (world/stage/men/test), new or old workers at the
// same cameras. Run through tools/gpu_lock.sh.
//   npx tsx tools/men_shot.ts --who new|old --out <dir> --views trio,head_B,... [--ss 2] [--clip trio6 --secs 6] [--gpu 150]
declare const window: any;
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createServer } from "vite";
import { launchChrome, REPO } from "../scorer/ui/harness";
const arg = (n: string, d = "") => { const i = process.argv.indexOf("--" + n); return i > 0 ? process.argv[i + 1] : d; };
/** name -> eye, target, vertical field of view, time (s). */
const V: Record<string, [number[], number[], number, number]> = {
  trio: [[0, 1.55, 6], [0, .82, .1], 27, .4], trio_side: [[5.2, 1.5, 3.0], [0, .88, .1], 24, .9], trio_back: [[-1.0, 1.6, -5.4], [0, .85, 0], 28, .4],
  A15: [[-1.75, 1.45, 1.55], [-1.42, .88, .15], 50, .5], B15: [[.35, 1.55, 1.5], [0, 1.10, 0], 46, .3], C15: [[.55, 1.55, 1.40], [1.24, 1.10, .1], 48, .5],
  B_full: [[.9, 1.4, 2.9], [0, .88, 0], 36, .3], C_side: [[2.95, 1.35, 1.9], [1.3, .85, .2], 38, .5], A_side: [[-3.3, 1.3, 1.6], [-1.45, .75, .15], 38, .5],
  head_A: [[-1.62, 1.02, 1.35], [-1.50, 1.16, .55], 20, .5], head_B: [[.28, 1.60, .92], [.03, 1.55, .08], 21, .3], head_C: [[.72, 1.50, .98], [1.12, 1.41, .27], 24, .5], head_Bs: [[.95, 1.62, .35], [0, 1.55, .03], 20, .3], head_Cb: [[1.95, 1.75, -.55], [1.2, 1.53, .2], 22, .5],
  face_A: [[-1.62, .52, 1.12], [-1.27, 1.02, .66], 34, .5], hands_A: [[-1.75, 1.05, 1.15], [-1.52, .66, .38], 27, .5], hands_C: [[.82, 1.25, 1.35], [1.08, 1.03, .62], 24, .5], hand_B: [[.75, 1.0, .75], [.22, .85, .05], 25, .3], cloth_B: [[.55, 1.35, 1.0], [.05, 1.18, .08], 28, .3], cloth_C: [[.45, 1.2, 1.35], [1.2, .85, .2], 34, .5], boots_B: [[.7, .45, 1.1], [.02, .12, .05], 30, .3], knee_A: [[-2.2, .8, 1.2], [-1.35, .45, 0], 34, .5],
};
const who = arg("who", "new"), out = resolve(REPO, arg("out", "build/men/shots")), W = Number(arg("w", "1600")), H = Number(arg("h", "1000")), ss = arg("ss", "1"); mkdirSync(out, { recursive: true });
const server = await createServer({ configFile: resolve(REPO, "world/stage/men/test/vite.config.ts"), logLevel: "error", server: { port: 0, host: "127.0.0.1", hmr: false, watch: null } }); await server.listen();
const { browser, how } = await launchChrome(); console.log(how);
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 }); page.on("console", (m) => { const t = m.text(); if (!/vite|DevTools/.test(t)) console.log("[page]", t.slice(0, 1200)); }); page.on("pageerror", (e) => console.log("[error]", String(e.stack ?? e).slice(0, 1500)));
try {
  await page.goto(`${server.resolvedUrls!.local[0]}?who=${who}&w=${W}&h=${H}&ss=${ss}${arg("q") ? "&" + arg("q") : ""}`);
  await page.waitForFunction(() => window.__men?.ready, null, { timeout: 240000 });
  const grab = async (f: string) => { const u = await page.evaluate(() => { const c = window.__men.renderer.domElement as HTMLCanvasElement; return new Promise<string>((ok) => c.toBlob((b) => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.readAsDataURL(b!); }, "image/png")); }); writeFileSync(f, Buffer.from(u.split(",")[1], "base64")); };
  const shot = (t: number, v: [number[], number[], number, number]) => page.evaluate(([t, a, b, f]: any) => window.__men.shot(t, a, b, f), [t, v[0], v[1], v[2]]);
  const pre = arg("eval"); if (pre) console.log("eval", JSON.stringify(await page.evaluate(pre)));
  for (const n of arg("views").split(",").filter(Boolean)) { const v = V[n]; await shot(v[3] - 1 / 30, v); await shot(v[3], v); await grab(resolve(out, `${who}_${n}.png`)); console.log("shot", n); }
  if (arg("clip")) for (const n of arg("clip").split(",")) { const v = V[n]; const d = resolve(out, `${who}_${n}_f`); mkdirSync(d, { recursive: true }); const N = Math.round(Number(arg("secs", "5")) * 30); for (let i = 0; i < N; i++) { await shot(i / 30, v); await grab(resolve(d, String(i).padStart(4, "0") + ".png")); } console.log("clip", n, N); }
  if (arg("thru")) { const v = V[arg("gpuview", "trio")]; await shot(0, v); await shot(1 / 30, v); console.log("thru", JSON.stringify(await page.evaluate((n: number) => window.__men.thru(n), Number(arg("thru"))))); }
  if (arg("gpu")) { const v = V[arg("gpuview", "trio")]; await shot(0, v); console.log("gpu", JSON.stringify(await page.evaluate((n: number) => window.__men.gpu(n), Number(arg("gpu"))))); }
} finally { await browser.close(); await server.close(); }
process.exit(0);
