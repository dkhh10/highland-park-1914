// Stills, dense sheets and films of the magneto test (world/stage/magneto). Run through tools/gpu_lock.sh.
// A view may also be c<ex>:<ey>:<ez>:<tx>:<ty>:<tz>:<fov>:<k>: eye and target from man k's place (x), height and z of the room.
//   npx tsx tools/magneto_shot.ts --state A --out <dir> --at 9,10.5 [--view main|man3|hands3] [--film] [--dense 6] [--from 6 --secs 14] [--ss 1.5]
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createServer } from "vite";
import { launchChrome, REPO } from "../scorer/ui/harness";
declare const window: any;
const arg = (n: string, d = ""): string => { const i = process.argv.indexOf("--" + n); return i > 0 ? process.argv[i + 1] : d; }, has = (n: string): boolean => process.argv.includes("--" + n);
const state = arg("state", "A"), out = resolve(arg("out", "build/magneto/shots")), W = Number(arg("w", "1600")), H = Number(arg("h", "900")); mkdirSync(out, { recursive: true });
const server = await createServer({ configFile: resolve(REPO, "world/stage/vite.config.ts"), logLevel: "error", server: { port: 0, host: "127.0.0.1", hmr: false, watch: null } }); await server.listen();
const { browser, how } = await launchChrome(); console.log(how); const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 }); let bad = false;
page.on("console", (m) => { const t = m.text(); if (!/vite|DevTools/.test(t)) console.log("[page]", t.slice(0, 900)); }); page.on("pageerror", (e) => { bad = true; console.log("[error]", String(e.stack ?? e).slice(0, 1500)); });
try {
  const t0 = Date.now(); await page.goto(`${server.resolvedUrls!.local[0]}${arg("page", "magneto")}/index.html?still=1&state=${state}&w=${W}&h=${H}&ss=${arg("ss", "1.5")}${arg("q") ? "&" + arg("q") : ""}`);
  while (!bad && !(await page.evaluate(() => Boolean(window.__mag?.ready)))) await page.waitForTimeout(200); if (bad) throw new Error("page failed"); console.log("ready", ((Date.now() - t0) / 1000).toFixed(1), "s");
  const views = arg("view", "main").split(","), from = Number(arg("from", "NaN"));
  // man<k>, hands<k>: the k-th man of the seven, from across the line; side<k>: from his left
  const shot = async (t: number, v: string, file: string, type = "png"): Promise<void> => {
    const u = await page.evaluate(async ([t, v, type]: any) => { const M = window.__mag; if (/^c-?[\d.]/.test(v)) { const n = v.slice(1).split(":").map(Number), o = M.shop.x[n[7] ?? 0]; await M.shot(t, [o + n[0], n[1], n[2]], [o + n[3], n[4], n[5]], n[6]); } const m = /^([a-z]+)(\d*)/.exec(v)!, k = Number(m[2] || 0), x = M.shop.x[k] ?? 0, f = M.shop.facing(k), y = M.shop.plan.rail; if (m[1] === "c") { /* done above */ } else if (m[1] === "main") await M.shot(t); else { const V: any = { man: [[x + 0.5, y + 0.75, -f * 1.9], [x, y + 0.2, f * 0.2], 34], hands: [[x + 0.28, y + 0.62, -f * 0.85], [x, y + 0.06, f * 0.02], 34], side: [[x + 1.9, y + 0.6, -f * 0.3], [x, y + 0.2, f * 0.3], 38], over: [[x - 0.1, y + 1.15, -f * 0.25], [x, y, 0], 34], tool: [[x - 0.5, y + 0.55, -f * 0.75], [x - 0.02, y + 0.35, f * 0.12], 34], low: [[x + 0.1, y + 0.16, -f * 0.7], [x, y + 0.05, f * 0.1], 34], near: [[x + 0.2, y + 0.4, -f * 0.5], [x, y + 0.07, f * 0.05], 30] }[m[1]]; await M.shot(t, V[0], V[1], V[2]); }
      const c = M.renderer.domElement as HTMLCanvasElement; return new Promise<string>((ok) => c.toBlob((b) => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.readAsDataURL(b!); }, type === "png" ? "image/png" : "image/jpeg", 0.95)); }, [t, v, type] as any); writeFileSync(file, Buffer.from(u.split(",")[1], "base64"));
  };
  if (arg("at")) for (const v of views) for (const t of arg("at").split(",")) { await shot(Number(t) - 1 / 60, v, resolve(out, `${state}_${v}_${t}.png`)); await shot(Number(t), v, resolve(out, `${state}_${v}_${t}.png`)); }
  const fps = has("film") ? 30 : Number(arg("dense", "0")); if (fps) for (const v of views) { const d = resolve(out, `${state}_${v}_f`); mkdirSync(d, { recursive: true }); const a = Number.isNaN(from) ? await page.evaluate(() => window.__mag.from) : from, n = Math.round(Number(arg("secs", "14")) * fps); for (let i = 0; i < n; i++) await shot(a + i / fps, v, resolve(d, String(i).padStart(4, "0") + ".jpg"), "jpeg"); console.log("frames", v, n); }
  if (arg("eval")) console.log("eval", JSON.stringify(await page.evaluate(arg("eval"))));
} finally { await browser.close(); await server.close(); }
process.exit(0);
