// The showpiece viewer: shell, both simulations, year change. docs/showpiece/brief.md, contract.ts.
//
// URL (development and captures): ?year=1914&capture=1&off=men,cars&standin=hall&tier=high&renderer=webgl2&dev=1&set=ao=0,ssr=0,scale=0.5

import * as THREE from "three/webgpu";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import type { StageContext, StageFrame, StageModule, StageTier, WalkBlocker, Year } from "./contract";
import { Change } from "./core/change";
import { Visitor } from "./core/controls";
import { Pipeline, makeSun, sunDirection } from "./core/pipeline";
import { overlay } from "./core/overlay";
import { START, ZONE_NOTE } from "./core/plan";
import { SPEEDS, YearSim } from "./core/simhost";
import borrowed from "virtual:stage-from";
import { standInCars, standInHall, standInMen } from "./core/standins";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const q = new URLSearchParams(location.search);
const capture = q.get("capture") === "1";
const off = new Set((q.get("off") ?? "").split(",").filter(Boolean));
const forced = new Set((q.get("standin") ?? "").split(",").filter(Boolean));
const coarse = matchMedia("(pointer: coarse)").matches;
const tier = (q.get("tier") ?? (coarse ? "low" : "high")) as StageTier;
document.body.classList.toggle("capture", capture);

const gaps: string[] = [];
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 1, 0.08, 420);
const sun = makeSun(q.get("year") === "1914" ? "1914" : "1913");
const pipe = new Pipeline(scene, camera, sun, { tier, post: q.get("post") !== "0" }, q.get("renderer") === "webgl2");
for (const kv of (q.get("set") ?? "").split(",").filter(Boolean)) {
  const [k, v] = kv.split("=");
  if (k === "scale") pipe.scale = Number(v);
  else if (k in pipe.on) (pipe.on as Record<string, boolean>)[k] = v !== "0";
}
const visitor = new Visitor($("view"));
const sims: Record<Year, YearSim> = { "1913": new YearSim("1913"), "1914": new YearSim("1914") };
const modules: StageModule[] = [], names = new Map<StageModule, string>();

let year: Year = q.get("year") === "1914" ? "1914" : "1913";
let speedI = 0, paused = false, entered = false, running = false;
let frameNo = 0;

// ------------------------------------------------------------------ modules

const assetUrl = (p: string) => new URL(`files/${p.replace(/^\/?(assets\/)?/, "")}`, document.baseURI).href;
const found = import.meta.glob(["./hall/index.ts", "./men/index.ts", "./cars/index.ts", "./audio/index.ts", "./trace/index.ts"]) as Record<string, () => Promise<{ createModule(): StageModule }>>;

async function loadModules(): Promise<void> {
  const gltf = new GLTFLoader();
  gltf.setMeshoptDecoder(MeshoptDecoder);
  gltf.setKTX2Loader(new KTX2Loader().setTranscoderPath(assetUrl("basis/")).detectSupport(pipe.renderer as never));
  const cache = new Map<string, Promise<THREE.Group>>();
  const ctx: StageContext = {
    renderer: pipe.renderer, scene, camera, tier, sun, assetUrl,
    loadGlb: (p) => {
      let g = cache.get(p);
      if (!g) cache.set(p, (g = gltf.loadAsync(assetUrl(p)).then((r) => r.scene as unknown as THREE.Group)));
      return g;
    },
    gap: (m) => void (gaps.includes(m) || gaps.push(m)),
  };
  const stand: Record<string, () => StageModule> = { hall: standInHall, men: standInMen, cars: standInCars };
  await Promise.all(["hall", "men", "cars", "audio", "trace"].map(async (id) => {
    if (off.has(id)) return;
    let m: StageModule | null = null;
    const real = borrowed[id] ?? found[`./${id}/index.ts`];
    if (real && !forced.has(id)) {
      try {
        m = (await real()).createModule();
        await m.init(ctx);
      } catch (e) {
        console.error(`module ${id}`, e);
        ctx.gap(`module ${id} failed: ${(e as Error).message}`);
        m = null;
      }
    }
    if (!m && stand[id]) {
      m = stand[id]();
      await m.init(ctx);
    }
    if (m) { modules.push(m); names.set(m, id); }
  }));
  for (const m of modules) m.setYear(year);
  // Both faces cast: with only the far faces in the shadow map, sun creeps in along every inner corner.
  scene.traverse((o) => {
    const mat = (o as THREE.Mesh).material;
    for (const k of Array.isArray(mat) ? mat : mat ? [mat] : []) k.shadowSide ??= THREE.DoubleSide;
  });
}
const blockers = (): WalkBlocker[] => modules.flatMap((m) => (m.blockers ? [...m.blockers()] : []));

// ------------------------------------------------------------------ year, time

const CAPTIONS: Record<Year, string> = {
  "1913": "September. Each car is built where it stands. That the rows stood in this hall is an estimate.",
  "1914": "April. The car moves to the men.",
};
let captionTimer = 0;
function caption(): void {
  const c = $("caption");
  c.innerHTML = "";
  const b = document.createElement("b"), s = document.createElement("span");
  b.textContent = year;
  s.textContent = CAPTIONS[year];
  c.append(b, s);
  c.classList.add("on");
  clearTimeout(captionTimer);
  captionTimer = window.setTimeout(() => c.classList.remove("on"), 6500);
}

/** Without the pipeline (WebGL2) the held picture is a canvas over the page. It is drawn again first: its buffer is not kept. */
function holdPicture(): void {
  const src = pipe.renderer.domElement, f = $<HTMLCanvasElement>("fade");
  void pipe.renderer.render(scene, camera);
  f.width = src.width; f.height = src.height;
  f.getContext("2d")!.drawImage(src, 0, 0);
  f.style.opacity = "1";
}
const change = new Change({
  hold: () => (pipe.full ? pipe.hold() : holdPicture()),
  reveal: (a, far) => { if (pipe.full) pipe.reveal(a, far); else $("fade").style.opacity = String(1 - a * a * (3 - 2 * a)); },
  release: () => { pipe.release(); $("fade").style.opacity = "0"; },
  turn: (y) => applyYear(y),
});
const brief = matchMedia("(prefers-reduced-motion: reduce)").matches;
let wantYear: Year | null = null;
/** The key again while it changes: straight to the end. */
function setYear(y: Year): void {
  if (change.running) change.start(y);
  else if (y !== year) wantYear = y;
}
function applyYear(y: Year): void {
  year = y;
  sims[y].director.reset();
  sun.direction.copy(sunDirection(y));
  pipe.setSun();
  for (const m of modules) m.setYear(y);
  pipe.cut();
  document.querySelectorAll<HTMLButtonElement>("#years button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.year === y)));
  if (entered) caption();
  if (overlay.on) traceText();
}

// ------------------------------------------------------------------ paths of light (trace/index.ts)

/** While the first ten minutes are drawn the plant's clock runs at 60x; anything the visitor does to the clock ends that. */
const RUSH = SPEEDS.indexOf(60);
let rushFrom = -1;
const TRACE_TEXT: Record<Year, string> = {
  "1913": "The men go to the cars.",
  "1914": "The cars go to the men.",
};
function traceText(): void {
  $("trace-text").innerHTML = "";
  const b = document.createElement("strong"), s = document.createElement("span");
  b.textContent = TRACE_TEXT[year];
  s.textContent = " Each dash is half a second of the plant's time: long and wide apart is fast, run together is slow. An interpretation in the manner of the Gilbreths' chronocyclegraphs, not a record. Who works where and when comes from the simulation; the ways between are our estimate.";
  $("trace-text").append(b, s);
}
function setTrace(on: boolean): void {
  overlay.on = on;
  $("trace").setAttribute("aria-pressed", String(on));
  $("trace-note").classList.toggle("on", on);
  if (on) traceText();
  else endRush();
}
function endRush(): void { if (rushFrom >= 0) { const s = rushFrom; rushFrom = -1; setSpeed(s, true); } }
/** Called every frame. */
function traceTick(dt: number): void {
  overlay.ease(dt);
  if (!overlay.on) return;
  const full = overlay.drawn >= overlay.window - 0.5;
  if (!full && rushFrom < 0 && !paused && !rushed[year] && speedI < RUSH) { rushFrom = speedI; rushed[year] = true; setSpeed(RUSH, true); }
  if (full) endRush();
  if (frameNo % 10 === 0) {
    ($("trace-bar").firstElementChild as HTMLElement).style.width = `${(100 * overlay.drawn) / overlay.window}%`;
    $("trace-time").textContent = `${Math.floor(overlay.drawn / 60)} min ${String(Math.floor(overlay.drawn % 60)).padStart(2, "0")} s of the shift${full ? ", the last ten minutes" : ""}`;
  }
}
const rushed: Record<Year, boolean> = { "1913": false, "1914": false };

function setSpeed(i: number, own = false): void {
  if (!own) rushFrom = -1;
  speedI = Math.max(0, Math.min(SPEEDS.length - 1, i));
  $("speed").textContent = `${SPEEDS[speedI]}x`;
}
function setPaused(p: boolean): void {
  paused = p;
  if (p) endRush();
  $("pause").textContent = p ? "Play" : "Pause";
}

// ------------------------------------------------------------------ frame

let lastFrame: StageFrame | null = null;
const broken = new Set<StageModule>();
function show(f: StageFrame, dt: number, still = false): void {
  lastFrame = f;
  if (!still) visitor.update(dt, camera, blockers()); // first, or the modules choose what is in view for where he looked a frame ago
  const seen = change.view(f);
  for (const m of modules) {
    if (broken.has(m)) continue;
    try { m.update(m.id === "trace" ? f : seen); } catch (e) { // one module at fault must not freeze the walk; it stands still and is listed as a gap
      broken.add(m);
      gaps.push(`module ${names.get(m)} stopped: ${(e as Error).message}`);
      console.error(`module ${names.get(m)}`, e);
    }
  }
  pipe.render(dt, f.paused);
  frameNo++;
}
let last = 0;
const cpu: number[] = [];
function loop(now: number): void {
  const real = Math.min(0.25, last ? (now - last) / 1000 : 0.016), dt = Math.min(0.1, real); // the plant's clock stays right down to 4 frames a second
  last = now;
  if (!running) return;
  const t0 = performance.now();
  if (wantYear && sims[wantYear].ready) { change.start(wantYear, brief); wantYear = null; }
  change.advance(dt);
  visitor.rooted = change.rooted;
  sims[year].director.guest = entered && !visitor.fly ? visitor : null;
  traceTick(dt);
  show(sims[year].tick(real, SPEEDS[speedI] * change.pace, paused), dt);
  cpu.push(performance.now() - t0);
  if (cpu.length > 120) cpu.shift();
  steady(dt);
  if (!$("dev").hidden && frameNo % 20 === 0) dev(dt);
}
/** Frames that keep coming late although the main thread waits for a good part of them: the GPU has too much to do, so render smaller. */
const late: number[] = [];
function steady(dt: number): void {
  late.push(dt);
  if (late.length < 150) return;
  const mid = [...late].sort((a, b) => a - b)[75], idle = cpu.reduce((a, b) => a + b, 0) / cpu.length < mid * 700;
  late.length = 0;
  if (mid > 0.0195 && idle && pipe.scale > 0.44) {
    pipe.scale = Math.max(0.44, pipe.scale - 0.06);
    resize();
  }
}
function dev(dt: number): void {
  const i = pipe.info, f = lastFrame!;
  $("dev").textContent = [
    `${year}  t ${((f.t - sims[year].origin) / 1000).toFixed(1)} s  ${SPEEDS[speedI]}x  ${pipe.backend} ${tier} at ${pipe.scale.toFixed(2)}`,
    `${(1 / dt).toFixed(0)} fps  cpu ${(cpu.reduce((a, b) => a + b, 0) / cpu.length).toFixed(1)} ms  draws ${i.draws}  tris ${(i.triangles / 1e6).toFixed(2)} M`,
    `men ${f.men.length}  cars ${f.cars.length}  trucks ${f.trucks.length}`,
    `at X ${(visitor.x / 0.3048).toFixed(1)} Y ${(-visitor.z / 0.3048).toFixed(1)} ft  yaw ${visitor.yaw.toFixed(2)} pitch ${visitor.pitch.toFixed(2)}`,
    ...(year === "1914" ? [ZONE_NOTE] : []),
    ...gaps.map((g) => `gap: ${g}`),
  ].join("\n");
}

function resize(): void {
  const cap = tier === "high" ? 2560 : tier === "medium" ? 1920 : 1280;
  const ratio = Math.min(devicePixelRatio, cap / innerWidth);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect > 1 ? 58 : 74;
  camera.updateProjectionMatrix();
  pipe.resize(innerWidth, innerHeight, capture ? 1 : ratio);
}

// ------------------------------------------------------------------ start

const LOOK = { yaw: -0.24, pitch: -0.1 }; // up the row or the line, windows on the right
async function boot(): Promise<void> {
  await pipe.init();
  $("view").append(pipe.renderer.domElement);
  addEventListener("resize", resize);
  resize();
  visitor.set(START.x, START.eye, START.z, LOOK.yaw, LOOK.pitch);
  const part = { a: 0, b: 0, m: 0 };
  const bar = () => ($("bar").firstElementChild as HTMLElement).style.setProperty("width", `${Math.round(((part.a + part.b + part.m) / 3) * 100)}%`);
  const first = year, second: Year = year === "1913" ? "1914" : "1913";
  const mods = loadModules().then(() => { part.m = 1; bar(); });
  const s1 = sims[first].load((f) => { part.a = f; bar(); });
  const s2 = capture ? Promise.resolve() : sims[second].load((f) => { part.b = f; bar(); });
  await Promise.all([mods, s1]);
  if (capture) return captureApi();
  running = true;
  void pipe.renderer.setAnimationLoop(loop);
  await s2;
  rehearse(first, second);
  const e = $<HTMLButtonElement>("enter");
  e.disabled = false;
  $("enter-label").textContent = "Walk in";
  $("bar").style.visibility = "hidden";
  e.focus();
  e.onclick = enter;
}
/** Draws both years once in full, so that no shader is built when the visitor turns round or changes the year. */
function rehearse(first: Year, second: Year): void {
  const once = (y: Year) => show(sims[y].tick(0.001, 1, false), 0.001);
  for (const y of [second, first]) {
    applyYear(y);
    const culled: THREE.Object3D[] = [];
    scene.traverse((o) => { if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; } });
    once(y);
    for (const o of culled) o.frustumCulled = true;
  }
  if (pipe.full) { pipe.hold(); pipe.reveal(0, 1); once(first); pipe.release(); overlay.shown = 0.001; once(first); overlay.shown = 0; }
  last = 0;
}
function enter(): void {
  entered = visitor.enabled = true;
  $("start").classList.add("gone");
  $("hud").hidden = false;
  $("hints").innerHTML = coarse ? "" : "Walk W A S D, look with the mouse<br>Space changes the year, T draws the paths of light<br>Shift faster, F fly, P pause, Esc frees the mouse";
  setTimeout(() => $("hints").classList.add("gone"), 14000);
  if (!coarse) void ($("view").requestPointerLock() as unknown as Promise<void> | undefined)?.catch?.(() => undefined);
  caption();
  dispatchEvent(new CustomEvent("stage:enter")); // sound may start only after a gesture
}
visitor.onKey = (code, e) => {
  if (!entered) return;
  if (code === "Space") { e.preventDefault(); setYear((wantYear ?? year) === "1913" ? "1914" : "1913"); }
  else if (code === "KeyF") visitor.fly = !visitor.fly;
  else if (code === "KeyP") setPaused(!paused);
  else if (code === "KeyT") setTrace(!overlay.on);
  else if (code === "Period" || code === "Equal" || code === "BracketRight") setSpeed(speedI + 1);
  else if (code === "Comma" || code === "Minus" || code === "Slash") setSpeed(speedI - 1);
  else if (code === "Backquote" || code === "KeyI") $("dev").hidden = !$("dev").hidden;
};
document.querySelectorAll<HTMLButtonElement>("#years button").forEach((b) => (b.onclick = () => { setYear(b.dataset.year as Year); b.blur(); }));
$("pause").onclick = () => { setPaused(!paused); $("pause").blur(); };
$("trace").onclick = () => { setTrace(!overlay.on); $("trace").blur(); };
$("slower").onclick = () => { setSpeed(speedI - 1); $("slower").blur(); };
$("faster").onclick = () => { setSpeed(speedI + 1); $("faster").blur(); };
if (q.get("dev") === "1") $("dev").hidden = false;

// ------------------------------------------------------------------ captures (tools/stage_shot.ts)

/** Everything a capture needs, in exact simulated time and without the wall clock. */
function captureApi(): void {
  const api = {
    gaps,
    backend: pipe.backend,
    async load(y: Year) {
      if (!sims[y].ready) await sims[y].load(() => undefined);
      if (y !== year) applyYear(y);
    },
    async seek(sec: number) { lastFrame = await sims[year].seek(sec); for (const m of modules) m.update(lastFrame); },
    look(x: number, y: number, z: number, yaw: number, pitch: number, fov?: number) {
      if (fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
      visitor.set(x, y, z, yaw, pitch);
      visitor.fly = true;
      visitor.update(0, camera, []);
      pipe.cut();
    },
    /** Moves the camera without a cut (sequences). */
    move(x: number, y: number, z: number, yaw: number, pitch: number) { visitor.set(x, y, z, yaw, pitch); visitor.update(0, camera, []); },
    /** One frame, dt ms of simulated time later. */
    async step(dtMs: number, speed = 1) {
      change.advance(dtMs / 1000);
      const s = sims[year], v = speed * change.pace, f = await s.stepTo(s.t + dtMs * v, v, dtMs / 1000);
      (pipe.renderer as unknown as { _nodes: { nodeFrame: { update(): void } } })._nodes.nodeFrame.update();
      show(f, dtMs / 1000, true);
    },
    async wait() { await (pipe.renderer.backend as unknown as { device?: { queue: { onSubmittedWorkDone(): Promise<void> } } }).device?.queue.onSubmittedWorkDone(); },
    info: () => ({ ...pipe.info, men: lastFrame?.men.length, cars: lastFrame?.cars.length, trucks: lastFrame?.trucks.length }),
    passes: () => pipe.passes(),
    /** Presses the key of the other year; the change runs in the steps that follow. */
    async turn(y: Year) { if (!sims[y].ready) await sims[y].load(() => undefined); change.start(y); },
    /** Runs the plant's clock on without pictures, in steps of one second, so that the traces are drawn; 0 s = only show or hide them. */
    async trace(on: boolean, sec = 0) {
      overlay.on = on;
      const s = sims[year], T = modules.find((m) => m.id === "trace");
      for (let i = 0; i < sec * 2; i++) { lastFrame = await s.stepTo(s.t + 500, 30, 1 / 60); T?.update(lastFrame); }
      overlay.ease(9);
    },
    pipe, scene, camera, modules, sims, visitor, THREE,
  };
  (window as unknown as Record<string, unknown>).__stage = api;
}

/** Read-only state for the shell test (world/stage/core/test/shell.ui.ts). */
(window as unknown as Record<string, unknown>).__stageLive = () => ({
  year, entered, paused, speed: SPEEDS[speedI], t: sims[year].ready ? sims[year].t - sims[year].origin : 0, now: performance.now(), frame: frameNo, fly: visitor.fly, trace: { on: overlay.on, shown: overlay.shown, drawn: overlay.drawn },
  x: visitor.x, y: visitor.y, z: visitor.z, yaw: visitor.yaw, cpu: cpu.length ? cpu.reduce((a, b) => a + b, 0) / cpu.length : 0,
  men: lastFrame?.men.slice(0, 40).map((m) => [m.x, m.z]) ?? [], backend: pipe.backend, gaps, info: pipe.info,
});

void boot().catch((e) => {
  console.error(e);
  $("enter-label").textContent = `Could not start: ${(e as Error).message}`;
  (window as unknown as Record<string, unknown>).__stageError = String(e);
});
