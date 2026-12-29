// Measures the sound track of the guided story scene by scene: how even it is, what happens at the cuts, how many sounds stand out at once, how far left and
// right swing, and how many of those that stand out come from where nobody looks. It hears nothing: numbers only.
// --directed: the tape as the story has it heard (world/stage/audio/story.ts), otherwise everything the hall does.
//   npx tsx tools/stage_story_sound.ts --tape story.sound.json --wav story.sound/film.wav
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { gains } from "../world/stage/audio/acoustics";
import type { Step } from "../world/stage/audio/dev/render";
import { Directed, SEAT } from "../world/stage/audio/story";
import { SCENES } from "../world/stage/story/scenes";
import { clocksOf } from "../world/stage/story/story";
import { RATE, aWeighted, audible, loudness, read } from "./stage_audio_dsp";

const arg = (n: string) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? resolve(process.argv[i + 1]) : ""; };
const [l, r] = read(arg("wav"), 2), raw = arg("tape") ? (JSON.parse(readFileSync(arg("tape"), "utf8")) as Step[]) : [], d0 = new Directed(), steps = process.argv.includes("--directed") ? raw.map((s, i): Step => (s.out && s.told ? { ...s, pose: SEAT, out: d0.frame(s.out, s.pose, s.told, i ? s.t - raw[i - 1].t : 0) } : s)) : raw, clocks = clocksOf(SCENES);
const r1 = (x: number) => (Math.round(x * 10) / 10).toFixed(1).padStart(6), mid = (a: number[], p = 0.5) => [...a].sort((x, y) => x - y)[Math.floor(p * (a.length - 1))] ?? NaN;
const W = [aWeighted(l), aWeighted(r)], e = (x: Float32Array, a: number, b: number) => { let s = 1e-12; const i0 = Math.max(0, Math.round(a * RATE)), i1 = Math.min(x.length, Math.round(b * RATE)); for (let i = i0; i < i1; i++) s += x[i] * x[i]; return s / Math.max(1, i1 - i0); }, lev = (a: number, b: number) => 10 * Math.log10(e(W[0], a, b) + e(W[1], a, b)), side = (a: number, b: number) => 10 * Math.log10(e(W[1], a, b) / e(W[0], a, b));
/** What is as loud at the ear as the loudest of its second but for 10 dB, each place counted once. */
const heardAt = steps.map((s) => ({ t: s.t, p: s.pose, list: (s.out?.sounds ?? []).map((q) => { const d = Math.hypot(q.x - s.pose.x, q.y - s.pose.y, q.z - s.pose.z), a = Math.acos(((q.x - s.pose.x) * s.pose.fx + (q.y - s.pose.y) * s.pose.fy + (q.z - s.pose.z) * s.pose.fz) / Math.max(0.01, d)); return { ear: gains(q.level, d, s.out!.reach).ear, off: a > 0.7, key: `${Math.round(q.x / 1.5)},${Math.round(q.z / 1.5)}`, shot: q.shot }; }) }));
console.log("scene      from   s   pace  LUFS   most  spread  events/min  at once  kinds  sounds/s  unseen%  L/R sd  | cut: jump  hole  L/R jump");
let t = 0; const at: number[] = [];
const lu = loudness([l, r]);
SCENES.forEach((q, i) => {
  const a = t, b = Math.min(l.length / RATE, t + q.seconds); t = b; at.push(a); if (b - a < 0.5) return;
  const m = lu.momentary.slice(Math.round(a * 10), Math.round(b * 10) - 3), au = audible([l.subarray(a * RATE, b * RATE), r.subarray(a * RATE, b * RATE)]);
  let once = 0, n = 0, off = 0, top = 0, all = 0; const kinds = new Set<string>();
  for (let s = a; s + 1 <= b; s++) { const w = heardAt.filter((h) => h.t >= s && h.t < s + 1).flatMap((h) => h.list); all += w.length; n++; if (!w.length) continue; const best = Math.max(...w.map((k) => k.ear)), up = w.filter((k) => k.ear > best - 10); once += new Set(up.map((k) => k.key)).size; up.forEach((k) => { kinds.add(k.shot); top++; if (k.off) off++; }); }
  const lr: number[] = []; for (let s = a; s + 0.5 <= b; s += 0.5) lr.push(side(s, s + 0.5)); const av = lr.reduce((x, y) => x + y, 0) / lr.length, sd = Math.sqrt(lr.reduce((x, y) => x + (y - av) ** 2, 0) / lr.length);
  const hole = Math.min(...Array.from({ length: 20 }, (_, k) => lev(a - 0.3 + k * 0.05, a - 0.25 + k * 0.05))) - mid([lev(a - 1.3, a - 0.3), lev(a + 0.8, a + 1.8)]);
  const rates = Array.from({ length: 20 }, (_, k) => clocks[i].at((q.seconds * k) / 20).rate);
  console.log(`${q.id.padEnd(8)} ${r1(a)} ${r1(b - a)} ${String(Math.round(Math.max(...rates))).padStart(4)}x ${r1(mid(m))} ${r1(Math.max(...m))} ${r1(mid(m, 0.95) - mid(m, 0.1))} ${String(au.perMinute).padStart(8)} ${r1(once / n)} ${String(kinds.size).padStart(6)} ${r1(all / n)} ${String(top ? Math.round((100 * off) / top) : 0).padStart(8)} ${r1(sd)}   | ${i ? `${r1(lev(a + 0.1, a + 0.7) - lev(a - 0.7, a - 0.1))} ${r1(hole)} ${r1(side(a + 0.1, a + 1.1) - side(a - 1.1, a - 0.1))}` : ""}`);
});
const every = Array.from({ length: Math.floor(l.length / RATE) }, (_, i) => lev(i, i + 1)), hop = every.slice(1).map((v, i) => Math.abs(v - every[i]));
console.log(`whole: ${r1(lu.integrated)} LUFS, peak ${r1(20 * Math.log10(lu.peak))} dBFS, second to second ${r1(hop.reduce((a, b) => a + b, 0) / hop.length)} dB on average, ${hop.filter((h) => h > 6).length} of ${hop.length} steps over 6 dB, seconds below -60 dB(A): ${every.filter((v) => v < -60).length}`);
