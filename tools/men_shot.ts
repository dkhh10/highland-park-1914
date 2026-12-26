// Shots and clips of the men in their neutral test scene (world/stage/men/test). Run through tools/gpu_lock.sh.
//   npx tsx tools/men_shot.ts --out <dir> --views row,row_back,man3,head3,...  --q "row=shirt_a/0:walk:.4,..." [--ss 2] [--clip trio6 --secs 6] [--gpu 150]
declare const window: any;
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createServer } from "vite";
import { launchChrome, REPO } from "../scorer/ui/harness";
const arg = (n: string, d = "") => { const i = process.argv.indexOf("--" + n); return i > 0 ? process.argv[i + 1] : d; };
/** name -> eye, target, vertical field of view, time (s). <view><i> looks at the i-th man of the row. */
const GAP = Number(arg("gap", "1.15")), N = Number(arg("n", "10")), VIEWS: Record<string, (x: number) => [number[], number[], number, number]> = {
  // the wheel (?wheel=): from behind the tail of the car, from the side, close on the hands
  wheel: () => [[4.0, 1.6, .5], [1.35, .74, -1.95], 34, .4], wheelside: () => [[1.1, 1.5, 2.3], [1.2, .75, -1.6], 34, .4], wheelnear: () => [[2.35, 1.4, -.15], [.95, .72, -1.27], 34, .4],
  // from the car: his hands and face over the hub; and the feet
  wheelfront: () => [[-.55, 1.5, -.35], [.86, .80, -1.35], 36, .4], wheelhub: () => [[.35, 1.25, -.75], [.80, .78, -1.28], 34, .4], wheelfeet: () => [[2.5, .7, .5], [1.2, .12, -1.5], 34, .4],
  row: () => [[0, 1.5, 12 * N / 10 + 1], [0, .86, 0], 21, .4], back: () => [[0, 1.6, -12 * N / 10 - 1], [0, .86, 0], 21, .4],
  man: (x) => [[x + .35, 1.5, 3.4], [x, .90, 0], 33, .4], side: (x) => [[x + 3.2, 1.5, 1.0], [x, .90, 0], 33, .4], rear: (x) => [[x - .8, 1.6, -3.2], [x, .9, 0], 33, .4],
  nape: (x) => [[x - .55, 1.72, -.80], [x, 1.60, .02], 22, .4], head: (x) => [[x + .30, 1.64, .95], [x, 1.60, .05], 22, .4], headside: (x) => [[x + 1.0, 1.66, .1], [x, 1.60, .03], 22, .4], chest: (x) => [[x + .3, 1.45, 1.35], [x, 1.18, .05], 32, .4], hands: (x) => [[x + .6, 1.5, 1.3], [x + .05, 1.0, .35], 26, .4], feet: (x) => [[x + .6, .55, 1.3], [x, .16, 0], 28, .4], waist: (x) => [[x + .5, 1.2, 1.2], [x, .95, 0], 32, .4], rearup: (x) => [[x - .5, 1.6, -1.4], [x, 1.15, 0], 34, .4],
};
const V = new Proxy({} as Record<string, [number[], number[], number, number]>, { get: (_, k) => { const m = /^([a-z]+)(\d*)$/.exec(String(k))!; return VIEWS[m[1]]((Number(m[2] || 0) - (N - 1) / 2) * GAP); } });
const out = resolve(REPO, arg("out", "build/men/shots")), W = Number(arg("w", "1600")), H = Number(arg("h", "1000")), ss = arg("ss", "1"); mkdirSync(out, { recursive: true });
const server = await createServer({ configFile: resolve(REPO, "world/stage/men/test/vite.config.ts"), logLevel: "error", server: { port: 0, host: "127.0.0.1", hmr: false, watch: null } }); await server.listen();
const { browser, how } = await launchChrome(); console.log(how);
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 }); page.on("console", (m) => { const t = m.text(); if (!/vite|DevTools/.test(t)) console.log("[page]", t.slice(0, 1200)); }); page.on("pageerror", (e) => console.log("[error]", String(e.stack ?? e).slice(0, 1500)));
try {
  await page.goto(`${server.resolvedUrls!.local[0]}?gap=${GAP}&w=${W}&h=${H}&ss=${ss}&root=${encodeURIComponent(REPO)}${arg("q") ? "&" + arg("q") : ""}`);
  await page.waitForFunction(() => window.__men?.ready || window.__menError, null, { timeout: 240000 });
  const grab = async (f: string) => { const u = await page.evaluate(() => { const c = window.__men.renderer.domElement as HTMLCanvasElement; return new Promise<string>((ok) => c.toBlob((b) => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.readAsDataURL(b!); }, "image/png")); }); writeFileSync(f, Buffer.from(u.split(",")[1], "base64")); };
  const shot = (t: number, v: [number[], number[], number, number]) => page.evaluate(([t, a, b, f]: any) => window.__men.shot(t, a, b, f), [t, v[0], v[1], v[2]]);
  const pre = arg("eval"); if (pre) console.log("eval", JSON.stringify(await page.evaluate(pre)));
  for (const n of arg("views").split(",").filter(Boolean)) { const v = V[n]; await shot(v[3] - 1 / 30, v); await shot(v[3], v); await grab(resolve(out, `${n}.png`)); console.log("shot", n); }
  if (arg("clip")) for (const n of arg("clip").split(",")) { const v = V[n]; const d = resolve(out, `${n}_f`); mkdirSync(d, { recursive: true }); const M = Math.round(Number(arg("secs", "5")) * 30); for (let i = 0; i < M; i++) { await shot(i / 30, v); await grab(resolve(d, String(i).padStart(4, "0") + ".png")); } console.log("clip", n, M); }
  if (arg("thru")) { const v = V[arg("gpuview", "row")]; await shot(0, v); await shot(1 / 30, v); console.log("thru", JSON.stringify(await page.evaluate((n: number) => window.__men.thru(n), Number(arg("thru"))))); }
  if (arg("gpu")) { const v = V[arg("gpuview", "row")]; await shot(0, v); console.log("gpu", JSON.stringify(await page.evaluate((n: number) => window.__men.gpu(n), Number(arg("gpu"))))); }
} finally { await browser.close(); await server.close(); }
process.exit(0);
