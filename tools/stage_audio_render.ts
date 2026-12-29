// Renders the stage's sound without a sound card and measures it: the simulation and the score run
// in Node along a fixed path, the engine itself plays in Chrome's OfflineAudioContext.
//
//   tools/gpu_lock.sh sound npx tsx tools/stage_audio_render.ts [--only walk1913,walk1914] [--out build/audio] [--from 20]
//   ... --tape film.sound.json --film film.mp4 [--skip 0] [--no-voice]      sound track of a film made by tools/stage_shot.ts, put into it
//
// Writes per scene a WAV, a spectrogram (ffmpeg) and one report.json with loudness (LUFS, BS.1770),
// peak, onset rate, balance, rhythm and which recordings were played how often.

import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { readFileSync, renameSync } from "node:fs";
import { createSim, warmupMs, type SimEvent } from "../sim/src/index";
import { loadScenarioFiles, SCENARIO_DIR } from "../sim/node/files";
import type { Result, Step } from "../world/stage/audio/dev/render";
import type { Pose } from "../world/stage/audio/engine";
import { Score } from "../world/stage/audio/score";
import type { Year } from "../world/stage/contract";
import { Change } from "../world/stage/core/change";
import { Director, STAGE_EVENTS } from "../world/stage/core/director";
import { ofRecord } from "../world/stage/core/record";
import { RATE, audible, biquad, centroid, dB, envelope, loudness, onsets, peak, rms, spectra, writeWav, type Sig } from "./stage_audio_dsp";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), ".."), argOf = (n: string, d: string) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const OUT = resolve(REPO, argOf("out", "build/audio")), only = argOf("only", "").split(",").filter(Boolean), FPS = 30;
mkdirSync(OUT, { recursive: true });

/** Points of a path: seconds, x, z, compass yaw (0 = along the lines to the exit, 90 = to the right). */
type Leg = [number, number, number, number];
interface Scene { name: string; seconds: number; path: Leg[]; clock: { at: number; year?: Year; speed?: number; paused?: boolean; /** The key again while the year changes. */ skip?: boolean }[]; calm?: boolean; /** Only the first frame: what the standing graph costs the audio thread. */ first?: boolean; /** Seconds after the opening; default --from. */ from?: number }
const S = { x: 245.82, z: -87.48 };
/** 12 s at the entrance, then along the aisle at walking pace to where the finished cars leave, look round. */
const WALK: Leg[] = [[0, S.x, S.z, 0], [12, S.x, S.z, 0], [50, S.x, -140, 0], [55, S.x, -147, 0], [60, S.x, -147, 60]];
const still = (z: number, x = S.x): Leg[] => [[0, x, z, 0]];
const SCENES: Scene[] = [
  { name: "walk1913", seconds: 60, path: WALK, clock: [{ at: 0, year: "1913" }] },
  { name: "walk1914", seconds: 60, path: WALK, clock: [{ at: 0, year: "1914" }] },
  { name: "drive1914", seconds: 30, path: still(-166), clock: [{ at: 0, year: "1914" }] },
  // the change as the core runs it (core/change.ts): in full once each way, then the short one, then two skipped ones
  { name: "change", seconds: 40, path: still(S.z), clock: [{ at: 0, year: "1913" }, { at: 6, year: "1914" }, { at: 18, year: "1913" }, { at: 30, year: "1914" }, { at: 35, year: "1913" }] },
  { name: "skip", seconds: 24, path: still(S.z), clock: [{ at: 0, year: "1913" }, { at: 5, year: "1914" }, { at: 5.5, skip: true }, { at: 12, year: "1913" }, { at: 14.5, skip: true }] },
  { name: "skip2", seconds: 12, path: still(S.z), clock: [{ at: 0, year: "1913" }, { at: 4, year: "1914" }, { at: 5.95, skip: true }] },
  { name: "clock1913", seconds: 24, path: still(S.z), clock: [{ at: 0, year: "1913" }, { at: 5, paused: true }, { at: 8, paused: false }, { at: 12, speed: 5 }, { at: 16, speed: 60 }, { at: 20, speed: 1000 }] },
  { name: "clock1914", seconds: 24, path: still(S.z), clock: [{ at: 0, year: "1914" }, { at: 5, paused: true }, { at: 8, paused: false }, { at: 12, speed: 5 }, { at: 16, speed: 60 }, { at: 20, speed: 1000 }] },
];
SCENES.push(
  { name: "start1914", seconds: 40, from: 68, path: [[0, S.x, -156, -20]], clock: [{ at: 0, year: "1914" }] },
  { name: "start1913", seconds: 40, from: 5, path: [[0, S.x, -100, -20]], clock: [{ at: 0, year: "1913" }] },
);
/** Three places where a visitor stands: entrance, middle of the line, near its end. Without own steps. */
const PLACES: [string, number][] = [["entrance", S.z], ["middle", -118], ["end", -150]];
for (const year of ["1913", "1914"] as const) for (const [n, z] of PLACES) SCENES.push({ name: `${n}${year}`, seconds: 30, path: still(z), clock: [{ at: 0, year }] });
SCENES.push({ name: "cost", seconds: 20, path: still(S.z), clock: [{ at: 0, year: "1913" }], first: true });
/** One blow every 2.5 s from known places, nothing else: is it heard from there? Metres to the right and ahead. */
const PROBE: [string, number, number][] = [["left 3 m", -3, 0], ["right 3 m", 3, 0], ["ahead 3 m", 0, 3], ["left 10 m", -10, 0], ["right 10 m", 10, 0], ["ahead 10 m", 0, 10], ["left 30 m", -8, 29], ["right 30 m", 8, 29], ["ahead 60 m", 0, 60]];
SCENES.push({ name: "probe", seconds: PROBE.length * 2.5, path: still(S.z, 238), clock: [{ at: 0, year: "1913" }] });
const FROM = Number(argOf("from", "20"));

function pose(path: Leg[], t: number): Pose {
  let i = 0;
  while (i < path.length - 2 && path[i + 1][0] <= t) i++;
  const a = path[i], b = path[i + 1] ?? a, u = b === a ? 0 : Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))), m = (k: 1 | 2 | 3) => a[k] + (b[k] - a[k]) * u, yaw = (m(3) * Math.PI) / 180;
  return { x: m(1), y: 1.66, z: m(2), fx: Math.sin(yaw), fy: 0, fz: -Math.cos(yaw) };
}
/** A year's simulation, stepped with the frames. */
function plant(year: Year, from: number) {
  const f = loadScenarioFiles(year === "1913" ? "chassis_A_sep1913" : "chassis_B", join(SCENARIO_DIR, "slice2")), tables = ofRecord(f.tables), sim = createSim(f.scenario, tables, { seed: 1 });
  sim.step(warmupMs(sim.shiftMs));
  const d = new Director(year, sim.layout(), tables as never);
  let evs: SimEvent[] = [];
  sim.on((e) => { if (!STAGE_EVENTS || (STAGE_EVENTS as readonly string[]).includes(e.type)) evs.push(e); });
  d.setView(sim.view(), []);
  let t = sim.now, viewed = sim.now;
  const go = (dtSim: number, speed: number, paused: boolean, dt: number) => {
    t += dtSim;
    if (t > viewed) { viewed = Math.max(t, viewed + Math.max(60, 40 * speed)); sim.step(Math.round(viewed)); d.setView(sim.view(), evs); evs = []; }
    return d.frame(t, speed, paused, dt);
  };
  for (let i = 0; i < from * 20; i++) go(50, 1, false, 0.05);
  return go;
}
function steps(s: Scene): Step[] {
  if (s.name === "probe") return Array.from({ length: s.seconds * FPS }, (_, i) => {
    const t = i / FPS, p = pose(s.path, t), k = PROBE[i / FPS / 2.5];
    return { t, pose: p, out: { sounds: k ? [{ delay: 0, shot: "hammer" as const, level: 95, x: p.x + k[1], y: 1, z: p.z - k[2], soft: false }] : [], steady: [], chains: 0, bed: false, pace: 1, changing: false, empty: false, rush: 0, reach: 8 } };
  });
  const out: Step[] = [], plants = new Map<Year, ReturnType<typeof plant>>();
  let year: Year = s.clock[0].year!, speed = 1, paused = false, score = new Score(year), k = 1, turned = false;
  const change = new Change({ hold() {}, reveal() {}, release() {}, turn(y) { year = y; score = new Score(y); turned = true; } });
  for (const c of s.clock) if (c.year && !plants.has(c.year)) plants.set(c.year, plant(c.year, s.from ?? FROM));
  for (let i = 0; i < s.seconds * FPS; i++) {
    const t = i / FPS, step: Step = { t, pose: pose(s.path, t), out: null };
    while (k < s.clock.length && s.clock[k].at <= t) {
      const c = s.clock[k++];
      if (c.year) change.start(c.year);
      if (c.skip) change.start(year); // while it runs any year ends it
      if (c.speed) speed = c.speed;
      if (c.paused !== undefined) step.pause = paused = c.paused;
    }
    const dt = 1 / FPS;
    turned = false;
    change.advance(dt);
    if (turned) step.year = year;
    const v = speed * change.pace, f = change.view(plants.get(year)!(paused ? 0 : dt * 1000 * v, v, paused, dt));
    // the module does not update while the plant stands still (the context sleeps)
    if (!paused) step.out = score.frame(f, step.pose);
    out.push(step);
    if (s.first) break;
  }
  return out;
}

const r1 = (x: number) => Math.round(x * 10) / 10, fromB64 = (s: string): Sig => { const b = Buffer.from(s, "base64"); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
/** How firmly the level rises again after `period` seconds: correlation of its rises, blurred by 40 ms, 1 to 5 kHz. */
function pulse(x: Sig, period: number): number {
  const e = envelope(biquad(biquad(x, "hp", 1000), "lp", 5000), 20), d = e.map((v, i) => Math.max(0, v - (e[i - 1] ?? v))), b = d.map((v, i) => v + ((d[i - 1] ?? 0) + (d[i + 1] ?? 0)) / 2), m = b.reduce((p, c) => p + c, 0) / b.length, q = b.map((v) => v - m), lag = Math.round(period / 0.02);
  let a = 0, z = 0;
  for (let i = 0; i < q.length; i++) { z += q[i] * q[i]; if (i >= lag) a += q[i] * q[i - lag]; }
  return Math.round((100 * a * q.length) / (z * (q.length - lag))) / 100;
}
const LINK = 0.1016 / 0.03048; // s per chain link and line at the simulated speed, only to look for it
/** Strongest repetition between 1 and 6 s in the onset strength, 0..1, and its period. */
function rhythm(x: Sig): { period: number; strength: number } {
  const e = envelope(x, 20), d = e.map((v, i) => Math.max(0, v - (e[i - 1] ?? v))), m = d.reduce((a, b) => a + b, 0) / d.length, q = d.map((v) => v - m), e0 = q.reduce((a, b) => a + b * b, 0);
  let best = { period: 0, strength: 0 };
  for (let lag = 50; lag <= 300; lag++) { let s = 0; for (let i = lag; i < q.length; i++) s += q[i] * q[i - lag]; s /= e0 * ((q.length - lag) / q.length); if (s > best.strength) best = { period: lag * 0.02, strength: Math.round(s * 100) / 100 }; }
  return best;
}
function measure(l: Sig, r: Sig, from = 0, to = l.length / RATE) {
  const L = l.subarray(from * RATE, to * RATE), R = r.subarray(from * RATE, to * RATE), mono = L.map((v, i) => (v + R[i]) / 2), sec = to - from;
  const short = envelope(mono, 100), sorted = [...short].sort((a, b) => a - b), pct = (p: number) => sorted[Math.floor(p * (sorted.length - 1))];
  const on = onsets(mono, { gap: 0.05, over: 0.2 }), lu = loudness([L, R]);
  let lr = 0, ll = 0, rr = 0;
  for (let i = 0; i < L.length; i++) { lr += L[i] * R[i]; ll += L[i] ** 2; rr += R[i] ** 2; }
  const jump = (x: Sig) => { let m = 0; for (let i = 1; i < x.length; i++) m = Math.max(m, Math.abs(x[i] - x[i - 1])); return m; };
  return {
    lufs: r1(lu.integrated), peak: r1(dB(Math.max(peak(L), peak(R)))), level10: r1(pct(0.1)), level50: r1(pct(0.5)), level95: r1(pct(0.95)),
    crest: r1(dB(peak(mono)) - dB(rms(mono))), onsetsPerSecond: r1(on.length / sec), centroidHz: Math.round(centroid(mono)), balance: r1(10 * Math.log10(rr / ll)), correlation: Math.round((100 * lr) / Math.sqrt(ll * rr)) / 100,
    audible: audible([L, R]), link: pulse(mono, LINK), third: pulse(mono, LINK / 3), rhythm: rhythm(mono), biggestStep: Math.round(1000 * Math.max(jump(L), jump(R))) / 1000,
    perSecond: Array.from({ length: Math.floor(sec) }, (_, i) => r1(dB(rms(mono, i * RATE, (i + 1) * RATE)))),
  };
}

/** A film's own sound: what the audio module wrote down frame by frame while the pictures were taken. */
const tape = argOf("tape", "");
if (tape) {
  const st = JSON.parse(readFileSync(resolve(tape), "utf8")) as Step[];
  SCENES.length = 0; only.length = 0;
  SCENES.push({ name: "film", seconds: st[st.length - 1].t + 1 / 60, path: [], clock: [] });
}
/** One scene at a time: the scores of many would fill the memory. */
const work = SCENES.filter((s) => !only.length || only.includes(s.name)), scored = (s: Scene): Step[] => {
  const t0 = performance.now(), st = tape ? (JSON.parse(readFileSync(resolve(tape), "utf8")) as Step[]) : steps(s);
  console.log(`${s.name}: score of ${st.length} frames in ${Math.round(performance.now() - t0)} ms, ${st.reduce((a, b) => a + (b.out?.sounds.length ?? 0), 0)} sounds`);
  return st;
};
/** --seconds n: longer stand at the places, the first 30 s stay the same. --scores: only the score, no browser and no lock. */
if (argOf("seconds", "")) for (const s of work) s.seconds = Number(argOf("seconds", ""));
if (process.argv.includes("--scores")) {
  for (const s of work) writeFileSync(join(OUT, `${s.name}.score.json`), JSON.stringify(scored(s)));
  process.exit(0);
}
const { createServer } = await import("vite");
const server = await createServer({ configFile: resolve(REPO, "world/stage/vite.config.ts"), logLevel: "error", server: { port: 0, hmr: false, watch: null } });
await server.listen();
const { chromium } = await import("playwright-core");
const report: Record<string, unknown> = {};
try {
  for (const s of work) {
    // a browser for each scene, and no waiting for one that has died: others want the lock
    const browser = await chromium.launch({ channel: "chrome", headless: true }), page = await browser.newPage();
    const most = 60 + 12 * s.seconds, guard = setTimeout(() => { console.log(`${s.name}: no result after ${most} s, given up`); void browser.close().finally(() => process.exit(1)); }, most * 1000);
    page.on("crash", () => { console.log(`${s.name}: the page crashed`); void browser.close().finally(() => process.exit(1)); });
    page.on("console", (m) => { if (m.type() === "error") console.log("[page]", m.text().slice(0, 600)); });
    page.on("pageerror", (e) => console.log("[page error]", e.message));
    await page.goto(`${server.resolvedUrls!.local[0]}audio/dev/render.html`);
    await page.waitForFunction(() => "__render" in window, undefined, { timeout: 60_000 });
    let st = scored(s);
    // in pieces: a film's score is tens of megabytes
    await page.evaluate("window.__steps = []");
    for (let i = 0; i < st.length; i += 400) await page.evaluate((x) => void (window as unknown as { __steps: unknown[] }).__steps.push(...x), st.slice(i, i + 400) as unknown[]);
    st = [];
    const res = await page.evaluate(([n, c, v]) => { const w = window as unknown as { __steps: unknown[]; __render(a: unknown, b: unknown, c: unknown): Promise<unknown> }; return (w.__render as (...a: unknown[]) => Promise<unknown>)(w.__steps, n, c, v); }, [s.seconds, !!s.calm, !process.argv.includes("--no-voice")] as const) as Result;
    clearTimeout(guard);
    await browser.close();
    const l = fromB64(res.left), r = fromB64(res.right), wav = join(OUT, `${s.name}.wav`);
    writeWav(wav, [l, r]);
    execFileSync("ffmpeg", ["-y", "-v", "error", "-i", wav, "-lavfi", "aformat=channel_layouts=stereo,showspectrumpic=s=1400x620:legend=1:scale=log:fscale=log:drange=90:limit=-8:stop=16000", "-frames:v", "1", "-q:v", "4", join(OUT, `${s.name}.jpg`)]);
    const ms = [...res.frameMs].sort((a, b) => a - b), all = measure(l, r), { log, ...stats } = res.stats;
    const near = (log ?? []).filter((q) => q.place !== "field");
    report[s.name] = { ...all, parts: s.clock.length > 1 ? s.clock.flatMap((c, i) => { const from = c.at + (i ? 1 : 0), to = s.clock[i + 1]?.at ?? s.seconds; return to - from < 2 ? [] : [{ ...c, ...measure(l, r, from, to), perSecond: undefined }]; }) : undefined, engineMs: { median: ms[ms.length >> 1], p99: ms[Math.floor(ms.length * 0.99)] }, renderRatio: Math.round((1000 * res.renderMs) / (s.seconds * 1000)) / 1000, dropped: res.dropped, spoken: res.spoken, starts: stats.starts, places: { hrtf: stats.hrtf, pan: stats.pan, field: stats.field, drop: stats.drop }, shots: stats.shots, loudest: near.sort((a, b) => b.level - a.level).slice(0, 12).map((q) => `${q.t.toFixed(1)}s ${q.shot} ${q.level.toFixed(0)} dB ${q.x.toFixed(1)},${q.z.toFixed(1)}`) };
    if (s.name === "probe") for (const [i, [name]] of PROBE.entries()) {
      const a = Math.round((i * 2.5 + 0.05) * RATE), e = (x: Sig, f: number, n: number) => rms(x, a + Math.round(f * RATE), a + Math.round(n * RATE)) ** 2 * (n - f), first = e(r, 0, 0.03) / e(l, 0, 0.03), early = e(l, 0, 0.08) + e(r, 0, 0.08), late = e(l, 0.08, 2.3) + e(r, 0.08, 2.3);
      console.log(`  ${name.padEnd(11)} right minus left in the first 30 ms ${r1(10 * Math.log10(first))} dB, early to late (C80) ${r1(10 * Math.log10(early / late))} dB, level ${r1(10 * Math.log10(early + late))} dB, centroid ${Math.round(centroid(l.slice(a, a + RATE).map((v, j) => v + r[a + j])))} Hz`);
    }
    writeFileSync(join(OUT, "report.json"), JSON.stringify(report, null, 1));
    console.log(s.name, JSON.stringify({ ...(report[s.name] as object), shots: undefined, loudest: undefined, parts: undefined }));
  }
} finally {
  await server.close();
}
void spectra;
const film = argOf("film", "");
if (tape && film) {
  // the sound opens and closes softly; --skip s: the film leaves out its first seconds
  const to = resolve(film), from = Number(argOf("skip", "0")), end = work[0].seconds - from, tmp = to.replace(/(\.\w+)$/, ".sound$1");
  execFileSync("ffmpeg", ["-y", "-v", "error", "-i", to, "-ss", String(from), "-i", join(OUT, "film.wav"), "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-af", `afade=t=in:d=0.4,afade=t=out:st=${Math.max(0, end - 0.6).toFixed(2)}:d=0.6`, "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", "-shortest", tmp]);
  renameSync(tmp, to);
  console.log(`${to} has its sound`);
}
process.exit(0);
