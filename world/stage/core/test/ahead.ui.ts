// The room's shaders are made behind the hall while the picture changes its size between two pictures (D437): none may be lost.
// Run: tools/gpu_lock.sh ui npx tsx world/stage/core/test/ahead.ui.ts   (after a build)
import { chromium } from "playwright-core";
import { preview } from "vite";
const s = await preview({ configFile: "world/stage/vite.config.ts", logLevel: "error", preview: { port: 0 } }), b = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist", "--mute-audio"] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } }), e: string[] = []; p.on("console", (m) => { if (m.type() === "error") e.push(m.text().slice(0, 170)); }); p.on("pageerror", (x) => e.push(x.message));
await p.addInitScript(`globalThis.__made=0;const f=GPUDevice.prototype.createRenderPipelineAsync;GPUDevice.prototype.createRenderPipelineAsync=function(d){globalThis.__made++;return f.call(this,d)};`);
await p.goto(s.resolvedUrls!.local[0]); await p.waitForFunction(() => !(document.getElementById("enter") as HTMLButtonElement).disabled, undefined, { timeout: 120000 }); await p.click("#enter"); await p.waitForTimeout(1500);
const was = await p.evaluate("__made"); await p.keyboard.press("l");
await p.evaluate(`(()=>{const W=innerWidth;let n=0;Object.defineProperty(window,"innerWidth",{get:()=>W-(n%2)*80,configurable:true});globalThis.__n=()=>n;setInterval(()=>{n++;dispatchEvent(new Event("resize"))},9)})()`);
const t = Date.now(); let made = 0, still = 0; while (Date.now() - t < 45000 && still < 8) { await p.waitForTimeout(1000); const m = (await p.evaluate("__made")) as number; still = m > was && m === made ? still + 1 : 0; made = m; }
const n = await p.evaluate("__n()"); console.log("shaders made ahead", made - (was as number), "in s", (Date.now() - t) / 1000);
const ok = made > (was as number) && (n as number) > 50 && e.length === 0; console.log(`${ok ? "pass" : "FAIL"}  no shader is lost when the size changes  (${n} changes, ${e.length} errors) ${[...new Set(e)].slice(0, 2).join(" | ")}`); await b.close(); await s.close(); process.exit(ok ? 0 : 1);
