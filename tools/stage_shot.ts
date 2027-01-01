// Headless captures of the showpiece viewer (world/stage): stills, videos and GPU timings.
//
//   tools/gpu_lock.sh shot npx tsx tools/stage_shot.ts --year 1913 --cam start --t 60 --out build/a.jpg
//   ... --year both --cam start,along,near --out build/shots/            one file per year and view
//   ... --cam 770,262,5.45,12,-3 --size 2560x1440                       X,Y,Z ft, compass yaw, pitch (deg)
//   ... --cam 'start;810,300,5.4,20,-3'                                 several, with ; between them
//   ... --off men,cars  --standin hall  --tier medium  --renderer webgl2
//   ... --from hall=../stage-hall,cars=../stage-cars                     modules straight from other worktrees
//   ... --set ao=0,ssr=0,shafts=0,bloom=0,lens=0,scale=0.5               parts of the pipeline, for comparing
//   ... --dist build/smooth/old                                       a built page in place of the sources, to compare two versions
//   ... --seconds 8 --fps 30 --speed 1 --to near --out build/walk.mp4   video, optionally moving to a second view
//   ... --turn 1914 --at 0,1,2,4,6                                     the change of year, stills at so many seconds after the key; with --seconds as video
//   ... --tour --out build/tour.mp4                                     the guided walk through both years, with its sound
//   ... --ride --out build/ride.mp4                                     the ride with one car (core/ride.ts), see below for --stills
//   ... --silent                                                        a video without sound (default: tours and videos get it, tools/stage_audio_render.ts)
//   ... --story --sound-only --size 320x180 --out build/x/story.mp4  only the written score of the story, no pictures: x/story.sound.json
//   ... --gpu 60                                                        GPU ms per pass over 60 moving frames
//   ... --trace 600                                                     paths of light over 600 s of the plant's time; with --seconds and --speed 60 it is drawn during the video
//
// t is seconds after the opening state (one shift warmed up, D021). Stills settle the temporal
// passes over --settle frames (24) with time standing still; --live keeps men moving while they
// settle, which shows what a visitor sees. Run it from your own worktree, always under gpu_lock.

import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { loadavg } from "node:os";
import { dirname, extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseView, viewToWorld, type View } from "../world/stage/core/cameras";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const arg = (n: string, d: string): string => {
  const i = process.argv.indexOf(`--${n}`);
  return i >= 0 && i + 1 < process.argv.length ? process.argv[i + 1] : d;
};
const has = (n: string) => process.argv.includes(`--${n}`);
type Api = {
  gaps: string[]; backend: string;
  load(y: string): Promise<void>; seek(s: number): Promise<void>;
  look(x: number, y: number, z: number, yaw: number, pitch: number, fov?: number): void;
  move(x: number, y: number, z: number, yaw: number, pitch: number): void;
  step(dt: number, speed?: number): Promise<void>; wait(): Promise<void>;
  info(): Record<string, number>; passes(): Promise<Record<string, number>[]>; trace(on: boolean, sec: number): Promise<void>; turn(y: string): Promise<void>; tour(start?: boolean): Promise<boolean>; ride(start?: boolean): Promise<{ t: number; year: string; plant: number; rate: number } | null>; rideTo(y: string, p: number): Promise<void>; trial(y: string, car: number, s: { from: number; to: number[]; lead?: [number, number] }): Promise<void>;
};
declare const window: { __stage?: Api; __stageError?: string };

const [W, H] = arg("size", "1600x900").split("x").map(Number);
const years = arg("year", "1913") === "both" ? ["1913", "1914"] : [arg("year", "1913")];
const camArg = arg("cam", "start");
const cams = camArg.includes(";") || /^[-\d.]+,/.test(camArg) ? camArg.split(";") : camArg.split(",");
const out = resolve(REPO, arg("out", "build/stage/shot.jpg")), seconds = Number(arg("seconds", "0")), fps = Number(arg("fps", "30")), speed = Number(arg("speed", "1"));
const t = Number(arg("t", "60")), settle = Number(arg("settle", "24")), gpu = Number(arg("gpu", "0"));

if (arg("from", "")) process.env.STAGE_FROM = arg("from", "");
const DIST = arg("dist", "");
const server = DIST ? await (await import("vite")).preview({ root: resolve(REPO, DIST, ".."), configFile: false, logLevel: "error", build: { outDir: resolve(REPO, DIST) }, preview: { port: 0 } })
  : await (await import("vite")).createServer({ configFile: resolve(REPO, "world/stage/vite.config.ts"), logLevel: "error", server: { port: 0, hmr: false, watch: null } });
if ("listen" in server) await server.listen();
const base = server.resolvedUrls!.local[0];
const { chromium } = await import("playwright-core");
const browser = await chromium.launch({ channel: "chrome", headless: !has("headed"), args: ["--enable-unsafe-webgpu", "--ignore-gpu-blocklist", "--enable-webgpu-developer-features", "--disable-dawn-features=timestamp_quantization"] });
let failed = false;
/** Sound of a video: the audio module writes its score down while the pictures are taken; rendered and put into the file afterwards. */
const mute = has("silent") || arg("off", "").split(",").includes("audio");
async function listen(page: import("playwright-core").Page): Promise<void> { if (!mute) await page.evaluate("window.__stageTape = []"); }
async function sound(page: import("playwright-core").Page, file: string, skip = 0): Promise<void> {
  if (mute) return;
  const tape = file.replace(/\.\w+$/, ".sound.json"), all: string[] = [], n = Number(await page.evaluate("window.__stageTape.length"));
  if (!n) { console.log("no sound: the audio module wrote nothing down"); return; }
  for (let i = 0; i < n; i += 300) all.push(String(await page.evaluate(`JSON.stringify(window.__stageTape.slice(${i}, ${i + 300})).slice(1, -1)`)));
  await page.evaluate("window.__stageTape = undefined");
  writeFileSync(tape, `[${all.join(",")}]`); if (has("sound-only")) return console.log(tape);
  await new Promise<void>((ok) => spawn("npx", ["tsx", resolve(REPO, "tools/stage_audio_render.ts"), "--tape", tape, "--film", file, "--skip", String(skip), "--out", file.replace(/\.\w+$/, ".sound")], { cwd: REPO, stdio: ["ignore", "ignore", "inherit"] }).on("close", (code) => { console.log(code ? `sound failed (${code}), the video is silent; its score is in ${tape}` : `${file} has its sound`); ok(); }));
}
function film(name: string): { add(jpeg: Buffer): Promise<void>; end(): Promise<void> } {
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(fps), "-c:v", "mjpeg", "-i", "-", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", arg("crf", "17"), "-preset", "medium", "-movflags", "+faststart", name.replace(/\.\w+$/, ".mp4")], { stdio: ["pipe", "inherit", "inherit"] });
  const done = new Promise<void>((ok, no) => ff.on("close", (code) => (code ? no(new Error(`ffmpeg ${code}`)) : ok())));
  return {
    async add(jpeg) { if (!ff.stdin.write(jpeg)) await new Promise((ok) => ff.stdin.once("drain", ok)); },
    async end() { ff.stdin.end(); await done; },
  };
}
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  page.on("console", (m) => { if (m.type() === "error" && /pipeline|ShaderModule|WGSL/i.test(m.text())) failed = true; if (m.type() === "error" || (has("log") && m.type() !== "debug")) console.log(`[page ${m.type()}]`, m.text().slice(0, 1500)); });
  page.on("pageerror", (e) => console.log("[page error]", e.message));
  const u = new URLSearchParams({ capture: "1", year: years[0] });
  for (const k of ["off", "standin", "tier", "renderer", "post", "set", "lapse", "words", "hud"]) if (arg(k, "")) u.set(k, arg(k, ""));
  if (has("story") && !has("keys")) u.set("keys", "0"); // a film shows no keys
  await page.goto(`${base}?${u}`);
  await page.waitForFunction(() => window.__stage || window.__stageError, undefined, { timeout: 420_000 });
  const err = await page.evaluate(() => window.__stageError);
  if (err) throw new Error(err);
  if (has("tour")) {
    // the guided walk (core/tour.ts) from beginning to end; --until s stops it early, --from-s s leaves the pictures before that out
    const name = extname(out) ? out : resolve(out, "tour.mp4"), ff = film(name), sub = Math.max(1, Math.round(60 / fps)), until = Number(arg("until", "200")), begin = Number(arg("from-s", "0"));
    mkdirSync(dirname(name), { recursive: true });
    await page.evaluate(() => window.__stage!.tour(true));
    await listen(page);
    let n = 0;
    for (let on = true; on && n / fps < until; n++) {
      on = await page.evaluate(async ({ sub, fps }) => { const s = window.__stage!; let on = true; for (let k = 0; k < sub && on; k++) { await s.step(1000 / fps / sub); on = await s.tour(); } await s.wait(); return on; }, { sub, fps });
      if (n / fps >= begin) await ff.add(await page.screenshot({ type: "jpeg", quality: 95 }));
    }
    await ff.end();
    console.log(`${name}, ${(n / fps).toFixed(1)} s`);
    await sound(page, name.replace(/\.\w+$/, ".mp4"), begin);
    years.length = 0;
  }
  if (arg("walk", "")) {
    // the free walk as a visitor uses it (core/follow.ts), a film with its panels: --t second of the plant, --cam where he stands, --walk 'own 2219;wait 2;key KeyN;look 0.4,-0.1,1.5;hold KeyW,2;free 6;snap a;wait 3'
    // key: pressed once; hold: a walking key for so many seconds; look: turns his head by yaw, pitch (rad) in so many seconds; free: until he is down from his car and time runs as usual, at most so many seconds; snap: a still beside the film
    const name = extname(out) ? out : resolve(out, "walk.mp4"), ff = has("no-film") ? null : film(name), sub = Math.max(1, Math.round(60 / fps)); mkdirSync(dirname(name), { recursive: true });
    const v = viewToWorld(parseView(cams[0]));
    await page.evaluate(async ({ y, t, v, n }) => { const s = window.__stage! as any; await s.load(y); await s.walk(); await s.seek(t); s.visitor.set(v[0], v[1], v[2], v[3], v[4]); s.pipe.cut(); for (let i = 0; i < n; i++) await s.step(1000 / 60); }, { y: years[0], t, v: [...v], n: 30 });
    await listen(page); let n = 0;
    const run = async (sec: number, turn = [0, 0], until = false) => {
      for (let i = 0; i < Math.round(sec * fps); i++, n++) {
        const free = await page.evaluate(async ({ sub, fps, turn }) => { const s = window.__stage! as any; for (let k = 0; k < sub; k++) { s.visitor.turn(-turn[0] / sub, -turn[1] / sub); await s.step(1000 / fps / sub); } await s.wait(); const l = (window as any).__stageLive(); return l.change < 0 && l.follow.mode !== "down" && l.follow.rate === 1; }, { sub, fps, turn });
        if (ff) await ff.add(await page.screenshot({ type: "jpeg", quality: 95 })); if (until && free && i > 3) break;
      }
    };
    for (const c of arg("walk", "").split(";")) {
      const [what, rest = ""] = c.trim().split(/ (.*)/), q = rest.split(",").map(Number), l = await page.evaluate(() => (window as any).__stageLive());
      if (has("log")) console.log(`${(n / fps).toFixed(1)} s  ${c}  |  ${l.year} ${l.t.toFixed?.(1)} ${l.follow.unit} ${l.follow.mode} at ${l.x.toFixed(1)},${l.z.toFixed(1)} | ${Object.values(l.follow.words).join(" / ")}`);
      if (what === "own") await page.evaluate((u) => (window as any).__stage.walk().then((f: any) => f.adopt(u)), q[0]);
      else if (what === "clock") { const [y, t] = rest.split(","); await page.evaluate(([y, t]) => (window as any).__stage.sims[y].seekAway(Number(t)).then(() => undefined), [y, t]); } // clock 1914,1200: the plant of the other year stands at that second when he goes there
      else if (what === "find") console.log(rest, await page.evaluate(async (step) => { const s = window.__stage! as any, y = (window as any).__stageLive().year, t0 = performance.now(), u = await s.sims[y].findAway({ step, ahead: 6, limit: 420, own: null, x: s.visitor.x, z: s.visitor.z }), ms = performance.now() - t0; await s.step(1); if (u !== null) (await s.walk()).adopt(u); await s.step(1); return `car ${u}, ${ms.toFixed(0)} ms`; }, rest)); // on to a car before this step
      else if (what === "wait") await run(q[0]); else if (what === "free") await run(q[0], [0, 0], true);
      else if (what === "look") { const m = Math.round(q[2] * fps), w = Array.from({ length: m }, (_, i) => Math.sin((Math.PI * (i + 0.5)) / m) ** 2), W = w.reduce((a, b) => a + b, 0); for (const k of w) await run(1 / fps, [(q[0] * k) / W, (q[1] * k) / W]); }
      else if (what === "key") await page.evaluate((k) => (window as any).__stage.act(k), rest);
      else if (what === "hold") { const [k, s] = rest.split(","); await page.keyboard.down(k); await run(Number(s)); await page.keyboard.up(k); }
      else if (what === "to") { // to wheels,200: the one key whenever it is offered, until that part is on, and 2 s more
        const [want, most] = rest.split(","); const had = new Set<string>(); let going = 0, still = 0, was = false, at = 0; for (let i = 0; i < Number(most) * 10; i++) {
          await run(0.1); const l = await page.evaluate(() => { const l = (window as any).__stageLive(), n = l.follow.need; return { t: l.t, part: n && (n.missing ?? n.part), on: !!n && n.going, near: !!n && !n.going && !n.missing && n.soon !== null && n.soon < 4, free: l.follow.rate === 1 && l.follow.mode !== "down", run: l.follow.words.run }; });
          if (l.part === want) was = true; else if (was) { console.log(`${(n / fps).toFixed(1)} s  ${want} is on, second ${(l.t / 1000).toFixed(0)}`); at = 1; } if (at) { await run(2); break; }
          going = l.on ? going + 0.1 : 0; still = l.free ? still + 0.1 : 0; if (going >= 0.8 - 1e-6) had.add(l.part);
          if (l.free && l.run !== "Stop here" && (l.on ? had.has(l.part) && still > 0.1 : !l.near && still > 0.3)) { console.log(`${(n / fps).toFixed(1)} s  N at ${l.part}, second ${(l.t / 1000).toFixed(0)}`); await page.evaluate(() => (window as any).__stage.act("KeyN")); still = 0; }
        }
      }
      else if (what === "steps") { // steps 1.2,240: with the one key through all the work on his car, a still so many seconds after hands are first on each part, and one (_on) while they set it on the car (phase seat, half through); at most so many seconds in all; steps 0.8,300,tank: only until hands are on that part; with --bare no stills, and the key sooner
        const had = new Set<string>(); let going = 0, still = 0; for (let i = 0; i < q[1] * 10; i++) {
          await run(0.1); const l = await page.evaluate(() => { const l = (window as any).__stageLive(), n = l.follow.need; return { year: l.year, part: n && (n.missing ?? n.part), on: !!n && (n.part === "out" ? n.out === "hands" || n.out === "rolls" : n.going), end: !n || n.out === "parked" || /^Your car of .* is finished/.test(l.follow.words.now), near: !!n && n.part !== "out" && !n.going && !n.missing && n.soon !== null && n.soon < 4, free: l.follow.rate === 1 && l.follow.mode !== "down", seat: l.follow.hands.find((h: any) => h.phase === "seat" && h.u > 0.45)?.part ?? null, now: l.follow.words.now }; }); if (l.end || (l.on && l.part === rest.split(",")[2] && going > 0.7)) break;
          going = l.on ? going + 0.1 : 0; still = l.free ? still + 0.1 : 0; if (going >= q[0] - 1e-6 && !had.has(l.part)) { had.add(l.part); if (has("bare")) continue; const f = resolve(dirname(name), `${l.year}_${String([...had].filter((k) => !k.endsWith("+")).length).padStart(2, "0")}_${l.part}.jpg`); writeFileSync(f, await page.screenshot({ type: "jpeg", quality: 90 })); console.log(f, l.now); }
          if (l.seat && !had.has(`${l.seat}+`)) { had.add(`${l.seat}+`); const f = resolve(dirname(name), `${l.year}_${l.seat}_on.jpg`); writeFileSync(f, await page.screenshot({ type: "jpeg", quality: 90 })); console.log(f, l.now); }
          if (l.free && (l.on ? had.has(l.part) && still > (has("bare") ? 0.1 : 0.3) : !l.near && still > (has("bare") ? 0.3 : 0.5))) await page.evaluate(() => (window as any).__stageLive().follow.rate === 1 && (window as any).__stage.act("KeyN"));
        }
      }
      else if (what === "snap") { const f = resolve(dirname(name), `${rest}.jpg`); writeFileSync(f, await page.screenshot({ type: "jpeg", quality: 88 })); console.log(f); }
      else throw new Error(`unknown: ${c}`);
    }
    if (ff) { await ff.end(); console.log(`${name}, ${(n / fps).toFixed(1)} s`); await sound(page, name.replace(/\.\w+$/, ".mp4")); }
    years.length = 0;
  }
  if (has("story")) {
    // the guided story (world/stage/story), a film with its sound; --scene 1 begins with that scene, --until s, --from-s s, --log
    const name = extname(out) ? out : resolve(out, "story.mp4"), still = has("sound-only"), ff = still ? { add: async () => undefined, end: async () => undefined } : film(name), sub = Number(arg("sub", String(Math.max(1, Math.round(60 / fps))))), until = Number(arg("until", "400")), begin = Number(arg("from-s", "0")); mkdirSync(dirname(name), { recursive: true });
    await page.evaluate((n) => (window.__stage as any).story(true, n), Number(arg("scene", "0"))); await listen(page);
    let n = 0; for (let on = true; on && n / fps < until; n++) {
      const r = await page.evaluate(async ({ sub, fps }) => { const s = window.__stage! as any; let r = await s.story(); for (let k = 0; k < sub && r; k++) { await s.step(1000 / fps / sub); r = await s.story(); } await s.wait(); return r; }, { sub, fps }); on = !!r;
      if (r && n % fps === 0 && has("log")) console.log(`${(n / fps).toFixed(0)} s: ${r.scene} ${r.s.toFixed(1)}, plant ${r.plant.toFixed(1)} x${r.rate.toFixed(1)}  ${await page.evaluate(() => { const l = (window as any).__stageLive(); return `at ${l.x.toFixed(1)},${l.z.toFixed(1)}, hero ${l.hero}`; })}`);
      if (r && n / fps >= begin && !still) await ff.add(await page.screenshot({ type: "jpeg", quality: 95 }));
    }
    for (let k = 0; k < Number(arg("after", "0")) * fps; k++, n++) { await page.evaluate(async ({ sub, fps }) => { const s = window.__stage!; for (let k = 0; k < sub; k++) await s.step(1000 / fps / sub); await s.wait(); }, { sub, fps }); await ff.add(await page.screenshot({ type: "jpeg", quality: 95 })); } // the free walk that follows
    await ff.end(); console.log(`${name}, ${(n / fps).toFixed(1)} s`); await sound(page, name.replace(/\.\w+$/, ".mp4"), begin); years.length = 0;
  }
  if (has("ride")) {
    // the ride with one car (core/ride.ts). --stills 1914@921,1913@1085 pictures at these seconds of the plant; else the film, --until s, --from-s s; --lapse 10 other times as fast; --words 0 without text, --both writes a second film _notext beside it
    await page.evaluate(() => window.__stage!.ride(true));
    if (arg("stills", "")) for (const w of arg("stills", "").split(",")) {
      const [y, p] = w.split("@"), file = resolve(out, `ride_${y}_${p}.jpg`);
      mkdirSync(dirname(file), { recursive: true });
      await page.evaluate(async ({ y, p, n }) => { const s = window.__stage!; await s.rideTo(y, p); for (let i = 0; i < n; i++) await s.step(1000 / 60); await s.wait(); }, { y, p: Number(p), n: settle });
      writeFileSync(file, await page.screenshot({ type: "jpeg", quality: 88 })); console.log(file);
    } else if (arg("parts", "")) {
      // --parts 1913@745.3+3,1914@928+9: a silent film each of so many seconds from that second of the plant on, all from one page; 1913:2422@5838+9 with another car than the ride's, in real time; 1914:701@900+9:905:930 the same with scene ends (real to the first, fast to the second and so on); @3794.4~355+9: set up 355 s before
      for (const w of arg("parts", "").split(",")) {
        const [who, q, m] = w.split(/[@+]/), [y, car] = who.split(":"), [p, lead] = q.split("~"), [n, ...to] = m.split(":").map(Number), name = resolve(out, `${y}_${car ? `${car}_` : ""}${p}.mp4`), ff = film(name), sub = Math.max(1, Math.round(60 / fps));
        mkdirSync(dirname(name), { recursive: true });
        await page.evaluate(async ({ y, p, car, to, lead }) => { const s = window.__stage!; if (car) await s.trial(y, car, { from: p, to: to.length ? to : [p + 999], ...(lead ? { lead: [lead, 0.4] as [number, number] } : {}) }); else await s.rideTo(y, p); for (let i = 0; i < 20; i++) await s.step(1); }, { y, p: Number(p), car: Number(car ?? 0), to, lead: Number(lead ?? 0) });
        for (let i = 0; i < n * fps; i++) {
          await page.evaluate(async ({ sub, fps }) => { const s = window.__stage!; for (let k = 0; k < sub; k++) await s.step(1000 / fps / sub); await s.wait(); }, { sub, fps });
          await ff.add(await page.screenshot({ type: "jpeg", quality: 95 }));
        }
        await ff.end(); console.log(name);
      }
    } else {
      const name = extname(out) ? out : resolve(out, "ride.mp4"), bare = has("both") ? film(name.replace(/(\.\w+)$/, "_notext$1")) : null, ff = film(name), sub = Math.max(1, Math.round(60 / fps)), until = Number(arg("until", "200")), begin = Number(arg("from-s", "0"));
      const jpeg = () => page.screenshot({ type: "jpeg", quality: 95 }), hud = (on: boolean) => page.evaluate((v) => { document.getElementById("hud")!.style.visibility = v; }, on ? "" : "hidden");
      mkdirSync(dirname(name), { recursive: true });
      await listen(page);
      let n = 0;
      for (let on = true; on && n / fps < until; n++) {
        const r = await page.evaluate(async ({ sub, fps }) => { const s = window.__stage!; let r = await s.ride(); for (let k = 0; k < sub && r; k++) { await s.step(1000 / fps / sub); r = await s.ride(); } await s.wait(); return r; }, { sub, fps });
        on = !!r;
        if (r && n % fps === 0 && has("log")) console.log(`${(n / fps).toFixed(0)} s: ${r.year} ${r.plant.toFixed(1)} x${r.rate.toFixed(1)}  ${await page.evaluate(() => { const l = (window as any).__stageLive(); return `at ${l.x.toFixed(1)},${l.z.toFixed(1)}, hero ${l.hero}`; })}`);
        if (n / fps >= begin) { await ff.add(await jpeg()); if (bare) { await hud(false); await bare.add(await jpeg()); await hud(true); } }
      }
      await ff.end(); await bare?.end();
      console.log(`${name}, ${(n / fps).toFixed(1)} s`);
      await sound(page, name.replace(/\.\w+$/, ".mp4"), begin);
    }
    years.length = 0;
  }
  for (const y of years) {
    await page.evaluate(async ([y, t]) => { await window.__stage!.load(y as string); await window.__stage!.seek(t as number); }, [y, t]);
    if (arg("trace", "")) await page.evaluate((n) => window.__stage!.trace(true, n), Number(arg("trace", "0")));
    for (const c of cams) {
      const v: View = parseView(c), P = viewToWorld(v);
      await page.evaluate(async ({ P, fov, n, dt }) => {
        const s = window.__stage!;
        s.look(...(P as [number, number, number, number, number]), fov);
        for (let i = 0; i < n; i++) await s.step(dt);
        await s.wait();
      }, { P, fov: v.fov, n: settle, dt: has("live") ? 1000 / 60 : 0 });
      const file = extname(out) ? (years.length * cams.length > 1 ? out.replace(/(\.\w+)$/, `_${y}_${/,/.test(c) ? "cam" : c}$1`) : out) : resolve(out, `${y}_${/,/.test(c) ? `cam${cams.indexOf(c)}` : c}.jpg`);
      mkdirSync(dirname(file), { recursive: true });
      if (gpu) {
        const r = await page.evaluate(async (n) => {
          const s = window.__stage!, all: Record<string, number>[] = [];
          await s.passes();
          // frames back to back, or the GPU clocks down between them and every pass looks slow
          for (let i = 0; i < n; i += 16) {
            for (let k = 0; k < 16; k++) await s.step(1000 / 60);
            await s.wait();
            all.push(...(await s.passes()).slice(2));
          }
          return { all, info: s.info(), backend: s.backend };
        }, gpu);
        const keys = [...new Set(r.all.flatMap((a) => Object.keys(a)))], med = (k: string, f = 0.5) => { const v = r.all.map((a) => a[k] ?? 0).sort((a, b) => a - b); return v[Math.floor((v.length - 1) * f)]; };
        console.log(`GPU ${y} ${c} ${W}x${H} ${r.backend}, load ${loadavg().map((x) => x.toFixed(0)).join(" ")}, ${JSON.stringify(r.info)}`);
        for (const k of keys.sort((a, b) => med(b) - med(a))) console.log(`  ${k.padEnd(34)} median ${med(k).toFixed(2).padStart(7)} ms   p10 ${med(k, 0.1).toFixed(2).padStart(7)}   p90 ${med(k, 0.9).toFixed(2).padStart(7)}`);
      }
      if (arg("turn", "") && !seconds) {
        // stills of the change of year, at so many seconds after the key
        let now = 0;
        for (const at of arg("at", "0,1,2,4,6").split(",").map(Number)) {
          await page.evaluate(async ({ to, n, first }) => {
            const s = window.__stage!;
            if (first) await s.turn(to);
            for (let i = 0; i < n; i++) await s.step(1000 / 60);
            await s.wait();
          }, { to: arg("turn", ""), n: Math.round((at - now) * 60), first: at > 0 && now === 0 });
          now = at;
          const f = file.replace(/(\.\w+)$/, `_turn${at}$1`);
          writeFileSync(f, await page.screenshot({ type: "jpeg", quality: Number(arg("quality", "88")) }));
          console.log(f);
        }
        continue;
      }
      if (arg("turn", "")) await page.evaluate((to) => window.__stage!.turn(to), arg("turn", ""));
      if (seconds > 0) {
        const n = Math.round(seconds * fps), to = arg("to", ""), Q = to ? viewToWorld(parseView(to)) : P;
        const ff = film(file);
        await listen(page);
        const sub = Math.max(1, Math.round(60 / fps)); // the viewer runs at 60: temporal passes see the same steps
        for (let i = 0; i < n; i++) {
          await page.evaluate(async ({ P, Q, i, n, sub, fps, speed }) => {
            const s = window.__stage!;
            for (let k = 0; k < sub; k++) {
              const f = Math.min(1, (i + k / sub) / Math.max(1, n - 1)), e = f * f * (3 - 2 * f), m = P.map((a, j) => a + (Q[j] - a) * e);
              s.move(...(m as [number, number, number, number, number]));
              await s.step(1000 / fps / sub, speed);
            }
            await s.wait();
          }, { P: [...P], Q: [...Q], i, n, sub, fps, speed });
          const shot = await page.screenshot({ type: "jpeg", quality: 95 });
          await ff.add(shot);
        }
        await ff.end();
        console.log(file.replace(/\.\w+$/, ".mp4"));
        await sound(page, file.replace(/\.\w+$/, ".mp4"));
      } else if (!has("no-image")) {
        writeFileSync(file, await page.screenshot(extname(file) === ".png" ? { type: "png" } : { type: "jpeg", quality: Number(arg("quality", "88")) }));
        console.log(file);
      }
    }
  }
  const gaps = await page.evaluate(() => window.__stage!.gaps);
  if (gaps.length) console.log("gaps:", gaps.join(" | "));
} catch (e) {
  failed = true;
  console.error("stage_shot failed:", (e as Error).message);
} finally {
  await browser.close();
  await server.close();
}
process.exit(failed ? 1 : 0);
