// Stills and frames of the kitchen table (world/stage/table), headless. Run through tools/gpu_lock.sh.
//   npx tsx tools/table_shot.ts --out DIR [--at opening:3,end:2] [--film] [--fps 30] [--w 1600 --h 900] [--ss 1.5]
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createServer } from "vite";
import { launchChrome, REPO } from "../scorer/ui/harness";
declare const window: any;
const arg = (n: string, d = ""): string => { const i = process.argv.indexOf("--" + n); return i > 0 ? process.argv[i + 1] : d; }, has = (n: string): boolean => process.argv.includes("--" + n), out = resolve(arg("out", "build/table")), W = Number(arg("w", "1600")), H = Number(arg("h", "900")); mkdirSync(out, { recursive: true });
const server = await createServer({ configFile: resolve(REPO, "world/stage/vite.config.ts"), logLevel: "error", server: { port: 0, host: "127.0.0.1", hmr: false, watch: null } }); await server.listen();
const { browser, how } = await launchChrome(); console.log(how); const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 }); let bad = ""; page.on("console", (m) => { if (!/vite|DevTools/.test(m.text())) console.log("[page]", m.text().slice(0, 900)); }); page.on("pageerror", (e) => { bad = String(e.stack ?? e).slice(0, 1500); });
try {
  await page.goto(`${server.resolvedUrls!.local[0]}table/index.html?still=1&ss=${arg("ss", "1.5")}`); while (!bad && !(await page.evaluate(() => Boolean(window.__table)))) await page.waitForTimeout(100); if (bad) throw new Error(bad);
  console.log("loaded", JSON.stringify(await page.evaluate(() => window.__table.weight)));
  const shot = async (part: string, s: number, file: string, type: string): Promise<void> => { const u = await page.evaluate(async ([p, s, type]: any) => { const T = window.__table; await T.shot(p, s); return new Promise<string>((ok) => (T.renderer.domElement as HTMLCanvasElement).toBlob((b) => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.readAsDataURL(b!); }, type, 0.95)); }, [part, s, type] as any); writeFileSync(file, Buffer.from(u.split(",")[1], "base64")); };
  for (const q of arg("at").split(",").filter(Boolean)) { const [p, s] = q.split(":"); await shot(p, Number(s), resolve(out, `${p}_${s}.png`), "image/png"); }
  if (has("film")) { const fps = Number(arg("fps", "30")); let n = 0; for (const p of ["opening", "end"]) { const L = await page.evaluate((p) => window.__table.seconds[p], p); for (let i = 0; i < Math.round(L * fps); i++) await shot(p, i / fps, resolve(out, `${String(n++).padStart(4, "0")}.jpg`), "image/jpeg"); } console.log("frames", n); }
  if (bad) throw new Error(bad);
} finally { await browser.close(); await server.close(); }
process.exit(0);
