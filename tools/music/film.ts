// The sound of a film of the story again, with one of the pieces of music, and the picture copied as it is (D558). The tape is what tools/stage_shot.ts wrote beside the film.
//   tools/gpu_lock.sh music npx tsx tools/music/film.ts --tape story.sound.json --out <folder> [--music 1,2,3] [--film story.mp4] [--parts | --only music] [--till seconds]
// Writes music_<k>.wav and .json (what was said, ticks, music), with --film music_<k>.mp4, with --parts also the voices, the music and the hall each alone, for measuring (--only voice|music|hall|rest: that alone).
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { Part, Result, Step } from "../../world/stage/audio/dev/render";
import { writeWav } from "../stage_audio_dsp";

const arg = (n: string, d = ""): string => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; }, REPO = resolve(import.meta.dirname, "../.."), OUT = resolve(arg("out")), film = arg("film") && resolve(arg("film"));
mkdirSync(OUT, { recursive: true }); const tape = JSON.parse(readFileSync(resolve(arg("tape")), "utf8")) as Step[], seconds = Math.min(Number(arg("till", "1e9")), tape[tape.length - 1].t + 1 / 60);
const { createServer } = await import("vite"), server = await createServer({ configFile: resolve(REPO, "world/stage/vite.config.ts"), logLevel: "error", server: { port: 0, hmr: false, watch: null } }); await server.listen();
const { chromium } = await import("playwright-core");
let bad = 0; const one = arg("only") as Part, parts: (Part | undefined)[] = one ? [one] : process.argv.includes("--parts") ? [undefined, "voice", "music", "hall"] : [undefined];
try {
  for (const k of arg("music", "1,2,3").split(",").map(Number)) for (const only of parts) {
    const browser = await chromium.launch({ channel: "chrome", headless: true }), guard = setTimeout(() => { console.log("no result, given up"); void browser.close().finally(() => process.exit(1)); }, 900_000);
    try {
      const page = await browser.newPage(); page.on("console", (m) => { if (m.type() === "error" && !m.location().url.endsWith("favicon.ico")) { bad++; console.log("[page]", m.text().slice(0, 600)); } }); page.on("pageerror", (e) => { bad++; console.log("[page error]", e.message); });
      await page.goto(`${server.resolvedUrls!.local[0]}audio/dev/render.html`); await page.waitForFunction(() => "__render" in window, undefined, { timeout: 60_000 }); await page.evaluate("window.__steps = []");
      for (let i = 0; i < tape.length; i += 400) await page.evaluate((x) => void (window as unknown as { __steps: unknown[] }).__steps.push(...x), tape.slice(i, i + 400) as unknown[]);
      const r = await page.evaluate(([n, m, o]) => { const w = window as unknown as { __steps: unknown[]; __render(...a: unknown[]): Promise<unknown> }; return w.__render(w.__steps, n, false, true, m, o); }, [seconds, k, only] as const) as Result;
      const sig = (s: string) => { const b = Buffer.from(s, "base64"); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); }, name = join(OUT, `music_${k}${only ? `_${only}` : ""}`); writeWav(`${name}.wav`, [sig(r.left), sig(r.right)]);
      console.log(`${name}.wav: ${seconds.toFixed(1)} s in ${(r.renderMs / 1000).toFixed(0)} s, ${r.dropped} grains left out`); if (only) continue;
      writeFileSync(`${name}.json`, JSON.stringify({ spoken: r.spoken, ...r.beat, dropped: r.dropped }, null, 1));
      if (film) execFileSync("ffmpeg", ["-y", "-v", "error", "-i", film, "-i", `${name}.wav`, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-af", `afade=t=in:d=0.1,afade=t=out:st=${(seconds - 0.3).toFixed(2)}:d=0.3`, "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", "-shortest", `${name}.mp4`]);
    } finally { clearTimeout(guard); await browser.close(); }
  }
} finally { await server.close(); }
process.exit(bad ? 1 : 0);
