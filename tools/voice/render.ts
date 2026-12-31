// Speaks the lines of world/stage/story/narration.json that have changed and makes small files of them. Called by tools/voice.sh.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { RATE, biquad, dB, gain, loudness, peak, read, writeWav, type Sig } from "../stage_audio_dsp";
import { SCENES } from "../../world/stage/story/scenes";
import { keyOf, placed, type Speaker } from "./key";

interface Said { row: number; who: string; scene: string | null; at: number; text: string; /** Spelled for the voice, where it reads a word wrongly. After a change here take the line out of rendered.json. */ say?: string; file: string }
const REPO = resolve(import.meta.dirname, "../.."), home = process.env.VOICE_HOME!, OUT = join(REPO, "assets/stage/voice"), arg = (n: string) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : ""; };
const table = JSON.parse(readFileSync(join(REPO, "world/stage/story/narration.json"), "utf8")) as { voices: string; lines: Said[] }, voices = JSON.parse(readFileSync(join(import.meta.dirname, "voices.json"), "utf8")) as Record<string, Record<string, Speaker>>;
/** Loudness of one line in its file (mono; it plays on both sides, 3 dB more), and its highest peak (dBFS). */
const LOUD = -22, PEAK = -4;
const tmp = mkdtempSync(join(tmpdir(), "voice-"));
/** Silence before and after cut off, rumble taken out, all lines equally loud. */
function finish(file: string): Sig {
  const x = biquad(read(file)[0], "hp", 70), hop = RATE / 100, e = Array.from({ length: Math.floor(x.length / hop) }, (_, i) => dB(peak(x.subarray(i * hop, (i + 1) * hop)))), top = Math.max(...e), a = e.findIndex((v) => v > top - 38), b = e.length - 1 - [...e].reverse().findIndex((v) => v > top - 42);
  const y = x.slice(Math.max(0, (a - 4) * hop), Math.min(x.length, (b + 12) * hop)), n = 0.01 * RATE, m = 0.08 * RATE; for (let i = 0; i < n; i++) y[i] *= i / n; for (let i = 0; i < m; i++) y[y.length - 1 - i] *= i / m;
  const g = Math.min(LOUD - loudness([y]).integrated, PEAK - dB(peak(y))); return gain(y, 10 ** (g / 20));
}
/** Lines of both voices, each by its own. */
function speak(lines: Said[], pair: Record<string, Speaker>): Sig[] { const out: Sig[] = []; for (const who of new Set(lines.map((l) => l.who))) { const own = lines.filter((l) => l.who === who); one(own, pair[who]).forEach((x, i) => { out[lines.indexOf(own[i])] = x; }); } return out; }
function one(lines: Said[], voice: Speaker): Sig[] {
  const job = join(tmp, "job.json"); writeFileSync(job, JSON.stringify({ model: join(home, "model"), out: tmp, voice, lines: lines.map((l) => ({ text: l.text, ...(l.say ? { say: l.say } : {}), file: l.file.replace(/\.\w+$/, ".wav") })) }));
  console.log(execFileSync(join(home, "env/bin/python"), ["-I", join(import.meta.dirname, "say.py"), job], { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }).trim());
  return lines.map((l) => finish(join(tmp, l.file.replace(/\.\w+$/, ".wav"))));
}
/** Every line with its length, when it is said in the story as it stands, and whether it fits. */
function plan(): void {
  const done = JSON.parse(readFileSync(join(OUT, "rendered.json"), "utf8")) as Record<string, { seconds: number }>, all = placed(table.lines, done);
  console.log("row who  scene    wanted  said   length  ends in"); for (const l of table.lines) { const p = all.get(l)!; console.log(`${String(l.row).padStart(3)} ${l.who}    ${(l.scene ?? "none yet").padEnd(8)} ${p.want === null ? "     -" : p.want.toFixed(1).padStart(6)} ${p.from === null ? "  left out" : `${p.from.toFixed(1).padStart(5)}`} ${done[l.file].seconds.toFixed(2).padStart(7)}  ${p.ends ?? ""}`); }
  console.log(`speech ${table.lines.reduce((a, l) => a + done[l.file].seconds, 0).toFixed(1)} s in all; story ${SCENES.reduce((a, q) => a + q.seconds, 0).toFixed(1)} s`);
}
try {
  if (process.argv.includes("--plan")) plan();
  else if (arg("try")) {
    const rows = (arg("rows") || "1,2,10,12,14").split(",").map(Number), l = speak(table.lines.filter((q) => rows.includes(q.row)), voices[arg("try")]), rest = new Float32Array(0.9 * RATE), all = l.flatMap((x) => [x, rest]), y = new Float32Array(all.reduce((a, x) => a + x.length, 0)); let o = 0; for (const x of all) { y.set(x, o); o += x.length; }
    const wav = join(tmp, "all.wav"), to = resolve(arg("out")); writeWav(wav, [y]); execFileSync("ffmpeg", ["-y", "-v", "error", "-i", wav, "-b:a", "128k", to]); console.log(`${to}, ${(y.length / RATE).toFixed(1)} s`);
  } else {
    mkdirSync(OUT, { recursive: true });
    const list = join(OUT, "rendered.json"), was = existsSync(list) ? (JSON.parse(readFileSync(list, "utf8")) as Record<string, { key: string; seconds: number }>) : {}, v = voices[table.voices], now: typeof was = {}, todo = table.lines.filter((l) => was[l.file]?.key !== keyOf(l.text, v[l.who]) || !existsSync(join(OUT, l.file)));
    if (todo.length) speak(todo, v).forEach((x, i) => { const wav = join(tmp, "one.wav"), l = todo[i]; writeWav(wav, [x]); execFileSync("ffmpeg", ["-y", "-v", "error", "-i", wav, "-c:a", "aac", "-b:a", "72k", "-map_metadata", "-1", "-movflags", "+faststart", join(OUT, l.file)]); was[l.file] = { key: keyOf(l.text, v[l.who]), seconds: Math.round((100 * x.length) / RATE) / 100 }; });
    for (const l of table.lines) now[l.file] = was[l.file];
    for (const f of readdirSync(OUT)) if (f.endsWith(".m4a") && !now[f]) rmSync(join(OUT, f));
    writeFileSync(list, `${JSON.stringify(now, null, 1)}\n`);
    console.log(`${todo.length} of ${table.lines.length} lines spoken again, ${Math.round(readdirSync(OUT).reduce((a, f) => a + statSync(join(OUT, f)).size, 0) / 1000)} kB in all. `); plan();
  }
} finally { rmSync(tmp, { recursive: true, force: true }); }
