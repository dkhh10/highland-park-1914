// The showpiece viewer: shell, both simulations, year change. docs/showpiece/brief.md, contract.ts.
//
// URL (development and captures): ?year=1914&capture=1&off=men,cars&standin=hall&tier=high&renderer=webgl2&dev=1&set=ao=0,ssr=0,scale=0.5

import * as THREE from "three/webgpu";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import type { StageContext, StageFrame, StageModule, StageTier, WalkBlocker, Year } from "./contract";
import { Change, type Stagehand } from "./core/change";
import { Governor, START_LEVEL } from "./core/governor";
import { setDetail } from "./core/detail";
import { Visitor } from "./core/controls";
import { Pipeline, makeSun, sunDirection, skin } from "./core/pipeline";
import { clockAt, overlay } from "./core/overlay";
import { WAY } from "./story/way";
import { hours } from "./hall/hours";
import { A, COLUMN_X, COLUMN_Z, columnBox, HALL, START, START_LOOK as LOOK, WAIT_NOTE, ZONE_NOTE } from "./core/plan";
import { SPEEDS, YearSim } from "./core/simhost";
import { wayOut } from "./core/way";
import { Guide, type Hint } from "./core/guide";
import { OPENING, Tour, untilDrop } from "./core/tour";
import { FINEST, LAPSE, RIDE, Ride, Warp, type Scene } from "./core/ride";
import { calm, numberOf } from "./men/timing";
import { LOOKS_OF } from "./men/cast";
import { Story, takesOf, yearsOf } from "./story/story";
import { BEATS, HEADING, HERO, SCENES, SHIFT } from "./story/scenes";
import { Walk } from "./story/walk";
import { Places, type AsideId } from "./story/aside";
import narration from "./story/narration.json";
import { Cadence } from "./core/cadence";
import { GiveWay } from "./story/giveway";
import { Ahead } from "./core/ahead";
import { Follow, Marks } from "./core/follow";
import { later, takenSoon } from "./core/away";
import { points, tooNear } from "./core/near";
import { Yield } from "./core/yield";
import { landing, onSheet, PlantMap } from "./core/map";
import { called, same, spoken, stepIn, stepOf, type PartId } from "./core/need";
import { Door } from "./magneto/door";
import { fitted, lead as leadRoom, mark, SHOTS, WheelWalk, type ShotId } from "./magneto/wheel";
import type { ScoreOut } from "./audio/score";
import type { Crowd } from "./men/crowd";
import { FacePlate } from "./face/plate";
import borrowed from "virtual:stage-from";
import { standInCars, standInHall, standInMen } from "./core/standins";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const q = new URLSearchParams(location.search);
const capture = q.get("capture") === "1";
const off = new Set((q.get("off") ?? "").split(",").filter(Boolean));
const forced = new Set((q.get("standin") ?? "").split(",").filter(Boolean));
const coarse = matchMedia("(pointer: coarse)").matches;
const tier = (q.get("tier") ?? (coarse ? "low" : "high")) as StageTier;
document.body.classList.toggle("capture", capture); document.body.classList.toggle("coarse", coarse); document.body.classList.toggle("walk", q.get("hud") === "1");

const gaps: string[] = [];
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 1, 0.08, 420);
const sun = makeSun(q.get("year") === "1914" ? "1914" : "1913");
const pipe = new Pipeline(scene, camera, sun, { tier, post: q.get("post") !== "0" }, q.get("renderer") === "webgl2");
for (const kv of (q.get("set") ?? "").split(",").filter(Boolean)) {
  const [k, v] = kv.split("=");
  if (k === "scale") pipe.scale = Number(v);
  else if (k === "settled") pipe.settled = Number(v);
  else if (k === "haze" || k === "ssr_share") pipe.share[k === "haze" ? "haze" : "ssr"] = Number(v);
  else if (k in pipe.local) pipe.local[k as "dark"].value = Number(v);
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

let ctxOf: StageContext;
async function loadModules(): Promise<void> {
  const gltf = new GLTFLoader();
  gltf.setMeshoptDecoder(MeshoptDecoder);
  gltf.setKTX2Loader(new KTX2Loader().setTranscoderPath(assetUrl("basis/")).detectSupport(pipe.renderer as never));
  const cache = new Map<string, Promise<THREE.Group>>();
  const ctx: StageContext = (ctxOf = {
    renderer: pipe.renderer, scene, camera, tier, sun, assetUrl,
    loadGlb: (p) => {
      let g = cache.get(p);
      if (!g) cache.set(p, (g = gltf.loadAsync(assetUrl(p)).then((r) => r.scene as unknown as THREE.Group)));
      return g;
    },
    gap: (m) => void (gaps.includes(m) || gaps.push(m)),
  });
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
    for (const k of Array.isArray(mat) ? mat : mat ? [mat] : []) { k.shadowSide ??= THREE.DoubleSide; if (pipe.full) skin(k); }
  });
}
const blockers = (): readonly WalkBlocker[] => door.inside ? door.blockers() : modules.flatMap((m) => (m.blockers ? [...m.blockers()] : []));

// ------------------------------------------------------------------ year, time

const CAPTIONS: Record<Year, string> = {
  "1913": "September. Each car is built where it stands. That the rows stood in this hall is an estimate.",
  "1914": "April. The car moves to the men.",
};
/** The few words over the picture. Their fading follows the frames, so that a capture shows them as a visitor sees them. */
const said: { t: number; until: number; /** A figure stands as long as its picture and no longer: number of the scene. */ of: number } = { t: 1, until: 0, of: -1 };
/** Parts of a pair of figures, and when each comes (D564). */
let comes: [HTMLElement, number][] = [];
function words(big: string, small: string, seconds: number, own = "", as = "", come?: readonly [number, number], under?: readonly string[], also?: readonly [number, string], foot?: readonly [number, string]): void {
  const c = $("caption"), b = document.createElement("b"), t = document.createElement("span");
  b.textContent = big; t.textContent = small; comes = [];
  if (come) { const [one, other] = big.split("|").map((x, i) => { const e = document.createElement("span"); e.textContent = x; if (under) { const y = document.createElement("small"); y.textContent = under[i]; e.append(y); } return e; }), to = document.createElement("i"); to.textContent = " to "; b.replaceChildren(one, to, other); comes = [[one, come[0]], [to, Math.max(...come)], [other, come[1]]]; }
  if (as === "figure") { const [n, unit] = big.split("|"), y = document.createElement("small"); y.textContent = under![0]; b.replaceChildren(n); if (unit) { const u = document.createElement("i"); u.textContent = unit; b.append(u); } b.prepend(y); } // one figure, over the whole picture (D652)
  if (as === "notice" && under) { const u = document.createElement("small"); u.textContent = under[0]; t.append(u); }
  const more = document.createElement("span"); if (also) { more.textContent = also[1]; comes.push([more, also[0]]); } const last = document.createElement("span"); if (foot) { last.className = "last"; last.textContent = foot[1]; comes.push([last, foot[0]]); } for (const [e] of comes) e.style.opacity = "0";
  const a = document.createElement("span"); a.className = "own"; a.textContent = own;
  c.classList.toggle("low", story.running && !!story.scene.low && !as); c.classList.toggle("quote", as.startsWith("quote")); c.classList.toggle("foot", as.endsWith("foot")); c.classList.toggle("right", as.endsWith("right")); c.classList.toggle("head", as.endsWith("head")); c.classList.toggle("credit", as === "credit"); c.classList.toggle("figures", as === "figures"); c.classList.toggle("figure", as === "figure"); c.classList.toggle("notice", as === "notice");
  c.replaceChildren(...(big ? [b] : []), ...(small || !also ? [t] : []), ...(also ? [more] : []), ...(foot ? [last] : []), ...(own ? [a] : []));
  said.t = 0; said.until = seconds; said.of = as === "figure" ? story.i : -1;
}
function wordsTick(dt: number): void {
  if (said.t > said.until) return;
  said.t += dt;
  const figure = said.of >= 0; if (figure && story.i !== said.of && !(story.i === said.of + 1 && story.s < (story.scene.unseen ?? -1) + 0.019 /* its picture still stands */)) { said.t = said.until + 1; $("caption").style.opacity = "0"; return; } // it comes and goes with its picture, at the cut (D652)
  const a = figure ? 1 : Math.max(0, Math.min(1, said.t / ($("caption").classList.contains("right") ? 0.12 : 0.6) /* over pictures of less than a second words must be there at once */, (said.until - said.t) / 0.9)); $("caption").style.opacity = String(a);
  { const c = pipe.renderer.domElement.style, on = story.running && $("caption").classList.contains("notice"), f = on && a > 0 ? `blur(${(a * 0.45).toFixed(3)}vw) brightness(${(1 - 0.38 * a).toFixed(3)})` : ""; if (c.filter !== f) c.filter = f; } // the picture goes soft behind a notice (D571)
  for (const [e, at] of comes) e.style.opacity = String(Math.max(0, Math.min(1, (said.t - at) / 0.4)));
}
const caption = () => words(year, CAPTIONS[year], 6.5);

/** Without the pipeline (WebGL2) the held picture is a canvas over the page. It is drawn again first: its buffer is not kept. */
function holdPicture(): void {
  const src = pipe.renderer.domElement, f = $<HTMLCanvasElement>("fade");
  void pipe.renderer.render(scene, camera);
  f.width = src.width; f.height = src.height;
  f.getContext("2d")!.drawImage(src, 0, 0);
  f.style.opacity = "1";
}
let dips = false;
const stagehand: Stagehand = {
  hold: () => (pipe.full ? pipe.hold() : holdPicture()),
  reveal: (a, far) => {
    // from the street into the hall, or back: two places that have nothing in common, seen through each other, are a muddle (F166). There the picture goes dark and comes up again as the other one
    if (dips) { const lit = String(Math.min(1, Math.abs(a - 0.45) / 0.4)), old = a < 0.45; if (pipe.full) pipe.reveal(old ? 0 : 1, 0); else $("fade").style.opacity = old ? lit : "0"; pipe.renderer.domElement.style.opacity = old && !pipe.full ? "0" : lit; }
    else if (pipe.full) pipe.reveal(a, far); else $("fade").style.opacity = String(1 - a * a * (3 - 2 * a));
  },
  release: () => { pipe.release(); $("fade").style.opacity = "0"; if (dips) { dips = false; pipe.renderer.domElement.style.opacity = ""; } },
  turn: (y) => { const own = kept !== null, was = visitor.x; applyYear(y); follow1(y); dips = own && (was > HALL.maxX || visitor.x > HALL.maxX); },
};
const change = new Change(stagehand);
const brief = matchMedia("(prefers-reduced-motion: reduce)").matches;
let wantYear: Year | null = null;
/** The key again while it changes: straight to the end. */
function setYear(y: Year): void {
  if (door.inside) return wheel.on ? wheel.other(y) : door.turn(y);
  if (change.running) change.start(y);
  else if (y !== year) { if (!keepStep(y)) wantYear = y; }
}
function applyYear(y: Year): void {
  year = y;
  // its choreography stands where its clock stands: set up anew, forty crews of 1913 took hold a second time of motors that had long been on their cars
  sun.direction.copy(sunDirection(y));
  pipe.setSun();
  for (const m of modules) if (!door.inside || m.id === "audio") m.setYear(y); // the hall follows when he goes back
  pipe.cut();
  document.querySelectorAll<HTMLButtonElement>("#years button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.year === y)));
  if (entered && !tour.running && !ride.running && !story.running && !door.inside) caption();
  if (overlay.on && !story.running) { overlay.on = false; setTrace(true); }
}

// ------------------------------------------------------------------ being shown round (core/tour.ts)

const tour = new Tour({
  dim: (v) => { pipe.renderer.domElement.style.opacity = v ? String(1 - v) : ""; },
  turn: (y) => change.start(y, brief),
  trace: (on) => setTrace(on),
  ready: (sec) => getReady(sec),
  skipTo,
  toLift: (ahead, near, limit) => { inDark(() => sims["1913"].toLift(ahead, near, limit, () => tour.running)); },
  lift: () => sims["1913"].director.lift(),
  words,
  over: () => {
    visitor.led(null);
    setTrace(false);
    document.body.classList.remove("led");
  },
});
let readying: Promise<void> | null = null;
/** 1914 runs on behind the scenes of the guided walk; whoever goes there himself finds it where it has got to. */
function getReady(seconds: number): void {
  const go = () => tour.running && year === "1913" && !wantYear;
  readying = sims["1914"].runOn(seconds, untilDrop, go, capture ? async () => undefined : () => new Promise((r) => setTimeout(r, 4))).catch(() => undefined).then(() => { readying = null; });
}
/** The year shown runs on while the picture is dark; no frame is made until then. */
let skipping: Promise<unknown> | null = null;
/** One after the other: who stops the walk while it gets ready and clicks again finds the plant still on its way. */
function inDark(work: () => Promise<unknown>): void {
  const p: Promise<unknown> = (skipping ?? Promise.resolve()).then(work).catch(() => undefined).then(() => { if (skipping === p) skipping = null; pipe.cut(); });
  skipping = p;
}
function skipTo(test: (f: StageFrame) => boolean, limit: number): void {
  const go = () => tour.running;
  inDark(() => sims[year].runUntil((f) => test((lastFrame = f)), limit, go, capture ? async () => undefined : () => new Promise((r) => setTimeout(r, 0))));
}
function showRound(): void {
  if (change.running || !sims["1913"].ready || !sims["1914"].ready) return;
  if (year !== "1913") applyYear("1913");
  map.toggle(false); setPaused(false); setTrace(false); setSpeed(0);
  visitor.fly = false;
  document.body.classList.add("led");
  $("hud").hidden = false;
  visitor.led([visitor.x, visitor.y, visitor.z, visitor.yaw, visitor.pitch]); // from now on a walking key takes over, also while the plant is run on in the dark
  tour.start();
}
// ------------------------------------------------------------------ the free walk with a car of his own (core/follow.ts)

const follow = new Follow({
  visitor, camera, about: (u) => sims[year].director.about(u), blockers: () => blockers(),
  hold: () => { stagehand.hold(); pipe.pinned = true; },
  reveal: (a) => (a < 1 ? stagehand.reveal(a, 0) : change.running || stagehand.release()),
  sign: (text) => sign(text),
  other: () => setYear(year === "1913" ? "1914" : "1913"),
  leave: (u) => { const s = sims[year]; inDark(() => s.leave(u, 900)); },
});
const marks = new Marks($("marks")), yields = new Yield();
/** Seconds of the plant before the men lay hands on the part, when he comes to it in the other year; how long the other plant is searched for a car at the same step, and run on for the car he has there. Estimates. */
const BEFORE_HANDS = 5, SEARCH = 420, AGAIN = 1800;
let finding: Promise<void> | null = null;
/** `how`: his own car of that year as he left it, or run on to the step; or another one, because he had none there or it has left the hall. */
type How = "left" | "run on" | "first" | "gone" | "begins";
let kept: { y: Year; unit: number | null; from: number; part: PartId; how: How } | null = null, signFor = 0, waiting = -1;
/** Where each plant was left, null: not seen yet. */
const left: Record<Year, number | null> = { "1913": null, "1914": null };
/** The other year at the step his own car is at; false when he has none, or it cannot be done now. He comes back to the car he left there, for it stays his (F135): as he left it when it has got the step or is getting it now, else its plant runs on until it gets it. */
function keepStep(y: Year): boolean {
  const ends = follow.ended[year], at0 = follow.step, step = ends ? (y === "1914" ? "tank" : "wheels") : at0 && stepIn(y, at0), s = sims[y]; if (!step || !entered || ride.running || tour.running || skipping || !s.ready) return false;
  const part = follow.need ? spoken(follow.need) : "out", from = s.t, had = follow.own[y], own = had === null ? null : s.director.about(had), at = { step, ahead: BEFORE_HANDS, x: visitor.x, z: visitor.z };
  follow.wait(); change.across(y); left[year] = sims[year].t; waiting = 0;
  const there = own ? had : null, now = there !== null && (ends || own!.out !== undefined || !!own!.finish /* finished, or nearly: he sees it leave (F135) */ || later(y, stepOf(own!.part), step) || (stepOf(own!.part) === step && (own!.going || !!own!.finish || (own!.soon !== null && own!.soon < 2 * BEFORE_HANDS && step !== "out") || takenSoon(own!, s.director))));
  const done = (unit: number | null, how: How) => { kept = { y, unit, from: left[y] ?? (from > s.origin + OPENING[y] * 1000 + 3000 ? from : Infinity), part, how }; change.gate = false; finding = null; }, other = (how: How) => s.findAway({ ...at, limit: SEARCH, own: null }).catch(() => null).then((unit) => done(unit, how));
  finding = now ? Promise.resolve().then(() => done(there, "left")) : there === null ? other(ends ? "begins" : had === null ? "first" : "gone") : s.findAway({ ...at, limit: AGAIN, own: there, only: true }).catch(() => null).then((unit) => (unit === null ? other("gone") : done(unit, "run on")));
  return true;
}
function follow1(y: Year): void {
  const k = kept; kept = null; if (!k || k.y !== y) return;
  const s = sims[y], need = k.unit === null ? null : s.director.about(k.unit), then = y === "1914" ? "seven months later" : "seven months earlier"; pipe.pinned = true;
  if (!need) { follow.stop(); words(y, `${called(k.part)[0].toUpperCase()}${called(k.part).slice(1)}: no car is at this step just now ${then}. Pick one with C.`, 9); follow.own[y] = null; return; }
  follow.arrive(y, k.unit!, s.director.picture(), need);
  // no word of a same step where there is none (F128); one sentence on the step and one on whose car it is, for the panel says the rest (F151: up to six lines)
  const to = spoken(need), is = same(k.part, to), mine = k.how === "left" || k.how === "run on", part = `${called(k.part)[0].toUpperCase()}${called(k.part).slice(1)}`, was = y === "1914" ? "1913" : "1914";
  const how = to === "out" ? (y === "1914" ? "Here its driver takes it out." : "Here men push it out.") : y === "1914" ? "Men and part stay in their place, and the car comes to them." : "Here the car stands, and men and parts come to it.";
  const says = follow.ended[y] ? `This is your car of ${y}, finished, as you left it.` : k.how === "begins" ? `Your car of ${was} is finished. This is another one, of ${y}. ${how}` : follow.ended[was] ? `This is your car of ${y}, as you left it.`
    : is ? `The same step, ${then}: ${called(to)}. ${mine ? "It is your car." : how}` : mine ? `This is your car of ${y}. ${to === "out" ? "It is finished." : `It is at another step: ${called(to)}.`}` : `${part}: no such step ${then}. The nearest one: ${called(to)}.`;
  words(y, k.how === "gone" ? `You saw your car of ${y} leave. This is another one. ${says}` : says, 9);
  if (s.t - k.from > 3000) { sign("later"); signFor = 2.2; }
}
const panel = { now: "", next: "", car: "", run: "" };
function carPanel(dt: number): void {
  const still = ride.running || tour.running || change.turning, w = follow.words(); if (signFor > 0 || said.t < said.until && follow.need?.part !== "out") w.next = ""; // while the change of year has its say the panel keeps to the present
  if (signFor > 0 && (signFor -= dt) <= 0) sign("");
  marks.draw(follow, camera, dt, innerWidth, innerHeight, w.label, change.turning, w.own);
  if (frameNo % 15 === 0) marks.words = [...document.querySelectorAll<HTMLElement>("#car.on, #lapse.on, #years, #time, #more, #trace"), ...(said.t < said.until ? [$("caption")] : [])].map((e) => { const r = e.getBoundingClientRect(); return { left: r.left - 8, top: r.top - 8, right: r.right + 8, bottom: r.bottom + 8 }; });
  const show_ = !still && (w.now !== "" || w.car !== ""); if ($("car").classList.contains("on") !== show_) $("car").classList.toggle("on", show_); if (!show_) return;
  for (const [k, id, letter] of [["now", "car-now", ""], ["next", "car-next", ""], ["car", "car-c", "C"], ["run", "car-n", "N"]] as const) {
    if (panel[k] === w[k] && frameNo > 1) continue; panel[k] = w[k]; const e = $(id); e.hidden = w[k] === "";
    if (letter) { const b = document.createElement("kbd"); b.textContent = letter; e.replaceChildren(b, ` ${w[k]}`); } else e.textContent = w[k];
  }
}
// ------------------------------------------------------------------ the map (core/map.ts)

/** Something else has the camera, or the other year is on its way. */
const taken = (): boolean => ride.running || tour.running || change.running || skipping !== null;
const map = new PlantMap($("map"), () => ({ year, ...(door.inside ? onSheet(visitor.x, visitor.z) : { x: visitor.x, z: visitor.z }), there: door.inside, yaw: visitor.yaw, car: follow.need && follow.need.out !== "parked" ? follow.need : null, cars: lastFrame?.cars ?? [] }), (x, z) => {
  if (door.inside) { if (door.moves) return false; door.leave(() => { const to = lastFrame && landing(x, z, lastFrame, blockers(), visitor.yaw); if (to) visitor.set(to.x, START.eye, to.z, to.yaw, to.pitch); }); return true; }
  const to = lastFrame && !taken() ? landing(x, z, lastFrame, blockers(), visitor.yaw) : null; if (!to) return false;
  follow.stop(); visitor.fly = false; visitor.set(to.x, START.eye, to.z, to.yaw, to.pitch); pipe.cut(); return true; // his car stays his
}, (open) => { $("map-open").setAttribute("aria-expanded", String(open)); document.body.classList.toggle("mapped", open); if (open) door.prepare(year); if (coarse) return; if (open) document.exitPointerLock(); else void ($("view").requestPointerLock() as unknown as Promise<void> | undefined)?.catch?.(() => undefined); }, (id) => id === "magneto" && toRoom());
function showMap(on = !map.open): void { if (!on || !taken()) map.toggle(on); }
// ------------------------------------------------------------------ the magneto room (magneto/door.ts), ?room=magneto

const door = new Door({
  pipe, scene, ctx: () => ctxOf, crowd: () => (modules.find((m) => m.id === "men") as unknown as { dev: { crowd: Crowd } }).dev.crowd, visitor,
  dark: (v) => { pipe.renderer.domElement.style.opacity = v ? String(1 - v) : ""; }, wait: (w) => inDark(() => w), draw: () => { pipe.render(1 / 60, true); return (pipe.renderer.backend as unknown as { device?: GPUDevice }).device?.queue.onSubmittedWorkDone() ?? Promise.resolve(); },
  year: (y) => { if (!door.inside) wheel.stop(); if (y !== year || !door.inside) applyYear(y); document.body.classList.toggle("in-room", door.inside); roomHint(y); }, words, sign: (text) => sign(text, text !== ""),
});
/** One wheel on its way (magneto/wheel.ts): C or the button; 1913, then 1914; Space: the same second of the other year; a step leaves it. */
const wheel = new WheelWalk({ visitor, camera, room: () => door.room, hold: () => { stagehand.hold(); pipe.pinned = true; pipe.cut(); }, reveal: (a) => (a < 1 ? stagehand.reveal(a, 0) : door.moves || stagehand.release()), sign: (text) => sign(text, text !== ""), fov: () => usualFov(), changed: () => roomHint(year), turn: (y) => door.swap(y), words, shutter: (s) => { pipe.shutter = s; } });
function roomHint(y: Year): void {
  hintOff(); const on = door.inside && KEYS, other = y === "1913" ? "seven months later" : "back to 1913"; $("hints").innerHTML = !on ? "" : wheel.on ? `<kbd>Space</kbd> ${other} &ensp; <kbd>W</kbd> walk on` : `<kbd>C</kbd> follow a wheel &ensp; <kbd>Space</kbd> ${other}`; if (on) $("hints").classList.add("on"); $("wheel").setAttribute("aria-pressed", String(wheel.on));
}
function followOne(): void { if (!door.inside || door.moves || skipping || wheel.on) return; map.toggle(false); door.fast(false); setPaused(false); setSpeed(0); void wheel.begin(); }
function toRoom(y: Year = year): boolean { if (door.inside || door.moves || taken()) return false; follow.stop(); setTrace(false); setSpeed(0); visitor.fly = false; door.go(y); return true; }
/** The room in place of the hall, with the visitor's own walk, clock, map and sound. */
function showRoom(dt: number, still = false): void {
  const own = wheel.getting ? null : wheel.step(dt, paused); if (!still || own !== null) visitor.update(dt, camera, blockers(), entered ? door.room!.bodies() : []);
  if (!wheel.getting) { door.update(dt, own ?? (paused ? 0 : SPEEDS[speedI])); wheel.after(); }
  soundRoom(dt); map.tick(dt); pipe.render(dt, paused); frameNo++;
}
function soundRoom(dt: number): void {
  for (const m of modules) if (m.id === "audio") { (m as unknown as { extra: unknown }).extra = (o: ScoreOut, ear: { x: number; z: number }) => door.inside && door.room!.sound(o, ear); m.update({ year, t: door.room!.t[year] * 1000, speed: door.pace, paused, dt, men: [], cars: [], trucks: [], piles: [], chains: [], events: [], finished: 0, told: story.telling }); }
}
/** The room as the story shows it (story/scene.ts, `room`): the scene has the clock, the eye and the men. */
let roomAt = { i: -1, s: 0 };
function showTold(dt: number): void {
  const r = door.room!, was = roomAt.i === story.i ? roomAt.s : story.s, { v, rate } = door.cast.lead(r, story.scene.room!, was, story.s, dt), fov = fitted(v.fov, camera.aspect); roomAt = { i: story.i, s: story.s };
  visitor.led(v.at); if (Math.abs(camera.fov - fov) > 1e-3) { camera.fov = fov; camera.updateProjectionMatrix(); } pipe.shutter = paused ? 0 : v.shutter;
  visitor.update(dt, camera, []); door.update(dt, paused ? 0 : rate); mark(r, true); soundRoom(dt); map.tick(dt); pipe.render(dt, paused); frameNo++;
}
// ------------------------------------------------------------------ the ride with one car (core/ride.ts)

/** The sign for time that runs faster than life, or is left out. */
function sign(text: string, quick = /x$/.test(text)): void { const s = $("lapse"), on = text !== "" && q.get("words") !== "0"; s.classList.toggle("on", on); document.body.classList.toggle("lapsing", on); if (on) { s.classList.toggle("fast", quick); if (s.textContent !== text) s.textContent = text; } }
const next = new Ahead((y) => new YearSim(y), { year: "1914", scene: RIDE["1914"].scenes[RIDE["1914"].scenes.length - 1] });
const ride = new Ride({
  turn: (y) => change.start(y, brief, true),
  skip: (sec, lead) => {
    stagehand.hold(); pipe.pinned = true;
    const there = capture ? null : next.take(year, sec, sims[year]);
    if (there && !(there instanceof Promise)) { sims[year] = there; pipe.cut(); return; }
    skipping = Promise.resolve(there).then((s) => (s ? void (sims[year] = s) : sims[year].seek(sec, ...(lead ?? [8, 0.1])))).catch(() => undefined).then(() => { skipping = null; pipe.cut(); });
  },
  reveal: (a) => (a < 1 ? stagehand.reveal(a, 0) : change.running || stagehand.release()),
  words: (big, small, seconds) => { if (q.get("words") !== "0") words(big, small, seconds); },
  sign: (text) => sign(text),
  over: () => {
    visitor.led(null); visitor.steady = false;
    for (const y of ["1913", "1914"] as const) sims[y].director.finest = 0;
    document.body.classList.remove("led");
    follow.own["1913"] = RIDE["1913"].car; if (year === "1914") follow.own["1914"] = RIDE["1914"].car; // the car he came with stays his
  },
}, Number(q.get("lapse") ?? LAPSE));
/** Both plants at the hour of the ride; a plant that is past it begins its shift again. */
async function board(): Promise<void> {
  await Promise.all((["1913", "1914"] as const).map(async (y) => { // each in its own worker
    const s = sims[y], at = ride.warp[y].at(0).p;
    if (!s.ready || s.t > s.origin + at * 1000) await s.load(() => undefined);
    s.director.guest = y === "1913" ? ride.foothold(at) : null; s.director.finest = FINEST;
    return capture ? s.seek(at) : s.seekAway(at);
  }));
  if (year !== "1913") applyYear("1913");
  setPaused(false); setTrace(false); setSpeed(0);
  visitor.fly = false; visitor.steady = true;
  document.body.classList.add("led");
  $("hud").hidden = false;
  ride.start();
  pipe.cut();
}
async function boardLive(): Promise<void> {
  if (change.running || skipping || ride.running) return;
  map.toggle(false); tour.stop(); follow.stop(); follow.own["1913"] = follow.own["1914"] = null;
  if (q.get("spare") !== "0") next.load();
  skipping = board().catch(() => undefined).then(() => { skipping = null; });
}
visitor.onWalk = () => { if (wheel.on) return wheel.stop(); if (story.running && strolling()) return; tour.stop(); ride.stop(); story.stop(); if (door.inside) return; if (!change.turning) follow.free(); };
// ------------------------------------------------------------------ the guided story (story/scene.ts, story/scenes.ts), ?story=1

/** The empty floor of 1913 has been kept, for the picture with both years (D476). */
let floorKept = false;
const bothYears: ConstructorParameters<typeof Story>[1]["beside"] = (b) => {
  const e = $("beside"); pipe.pair = b ? b.open : null; if (q.get("words") === "0") b = null; e.hidden = b === null; if (!b) return; const [same, one, when1, two, when2] = b.text, say = (id: string, text: string, much: number) => { const n = $(id); if (n.textContent !== text) n.textContent = text; n.style.opacity = String(much); };
  say("same-1913", same, b.one); say("same-1914", same, b.two); say("beside-1913", one, b.one); say("when-1913", when1, b.one); say("beside-1914", two, b.two); say("when-1914", when2, b.two); e.style.setProperty("--years", String(b.years));
};
/** Where time is made to run: a small clock without figures, one turn of its long hand a minute of the plant, the same in both years (D535). */
function dial(on: boolean, sec?: number): void {
  const e = $("dial"); if (sec === undefined) { e.classList.toggle("on", on && q.get("words") !== "0"); return; }
  const [long, short] = e.querySelectorAll("line"), h = story.dial, turn = (l: SVGElement, deg: number) => l.setAttribute("transform", `rotate(${(deg % 360).toFixed(1)})`); e.classList.toggle("day", h !== null); turn(long, sec * 6); turn(short, sec / 2);
  // his day (D613): the hours gone since he came are filled in behind the short hand, so that every picture of the clock says which way it goes; where hours pass in a second the long hand goes out, for it would stand anywhere
  const a0 = (SHIFT.starts % 12) * 30, a1 = ((h ?? 0) % 12) * 30, at = (r: number, d: number) => `${(r * Math.sin((d * Math.PI) / 180)).toFixed(2)} ${(-r * Math.cos((d * Math.PI) / 180)).toFixed(2)}`;
  $("gone").setAttribute("d", h === null ? "" : `M0 0L${at(44, a0)}A44 44 0 ${+(a1 - a0 > 180)} 1 ${at(44, a1)}Z`); long.style.opacity = h === null ? "" : String(Math.max(0, Math.min(1, 1.4 - 6 * story.hurry))); short.setAttribute("y2", h === null ? "-22" : "-27");
}
/** Whoever has the sound off reads what the narrator says (D536); with it on nothing is written that is spoken. */
let quiet = q.get("captions") === "1", read = ""; addEventListener("stage:mute", (e) => { quiet = (e as CustomEvent<{ muted: boolean }>).detail.muted; });
function subtitles(): void {
  if (!story.running) { read = ""; return; } const { id } = story.scene, l = narration.lines.filter((w) => w.scene === id && w.who === "N" && story.s >= w.at).at(-1); if (!l || read === l.file) return; read = l.file;
  if (quiet) words(story.scene.words?.find((w) => w.big && !w.small)?.big ?? "", l.text, 1.2 + l.text.length / 15);
}
const story = new Story(SCENES, {
  hold: () => { stagehand.hold(); pipe.pinned = true; }, reveal: (a) => stagehand.reveal(a, 0), release: () => stagehand.release(),
  place: (s, from) => {
    if (s.year !== year) applyYear(s.year);
    const c = sims[s.year], at = c.origin + from * 1000; pipe.cut(); if (c.reel) return; if (Math.abs(c.t - at) < 500) return;
    skipping = (async () => { if (c.t > at) await c.load(() => undefined); await (capture ? c.seek(from, ...(s.plant.lead ?? LEAD)) : c.seekAway(from, ...(s.plant.lead ?? LEAD))); })().catch(() => undefined).then(() => { skipping = null; pipe.cut(); });
  },
  ready: () => door.told_,
  room: (s) => { const r = door.room!; mark(r, false); leadRoom(r, null); door.tell(s && s.year); roomAt.i = -1; if (s) { door.cast.enter(s.room!); if (s.year !== year) applyYear(s.year); } else applyYear(story.scene.year); },
  words: (big, small, seconds, own, as, come, under, also, foot) => { if (q.get("words") !== "0" && !(quiet && (as === "figures" || as === "figure" || as === "notice")) /* he is reading the sentence that says them */) words(big, small, seconds, own, as, come, under, also, foot); }, cut: () => pipe.cut(),
  fast: (on) => { if (on !== hurried) { hurried = on; dial(on); } if (on) dial(true, story.dial === null ? story.plant : story.dial * 60 /* of a real clock: its long hand goes round once in an hour (D592) */); },
  keep: () => { floorKept = pipe.store(); }, kept: () => floorKept, beside: bothYears,
  dark: (a) => { if (places.has(story.running ? story.scene.aside : undefined)) a = 0; const c = pipe.renderer.domElement.style; c.transition = a || story.running ? "" : "opacity 1.6s"; c.opacity = a ? String(1 - a) : ""; },
  over: (finished, inside, shot) => { places.leave(); hour(null); const angle = camera.fov; visitor.led(null); visitor.steady = false; visitor.brisk = 1; stroll = null; pipe.shutter = 0; walked = visitor.moved; if (sims["1913"].reel || sims["1914"].reel) { stagehand.hold(); pipe.pinned = true; stagehand.reveal(0, 0); skipping = Promise.all([sims["1913"].unreel(), sims["1914"].unreel()]).catch(() => undefined).then(() => { for (const y of ["1913", "1914"] as const) sims[y].director.finest = 0; skipping = null; pipe.cut(); back = 0; }); } for (const y of ["1913", "1914"] as const) delete LOOKS_OF[y]; document.body.classList.remove("led", "story", "strolls"); hintOff(); resize(); if (inside) { door.cast.stay(door.room!, shot!); mark(door.room!, false); leadRoom(door.room!, null); camera.fov = angle; wheel.widen(); document.body.classList.add("in-room"); roomHint(year); } if (finished) guide = new Guide(); /* the walk is his only now */ if (finished && capture) entered = true; if (finished && q.get("words") !== "0") words("", "Now stand where he stood.", 6); },
});
story.heroes = { "1913": HERO["1913"], "1914": HERO["1914"] };
let stroll: Walk | null = null, hurried = false, walked = 0;
/** Walking keys belong to the walk with the man; whoever still presses one while the eye goes up does not end the story with it. */
const strolling = () => story.walks || (story.running && story.scene.camera === null) /* his scene has begun, the one before still goes on over its first moment (D523) */ || (story.i > 0 && story.scenes[story.i - 1].camera === null);
const hintOff = () => { $("hints").classList.remove("on"); hinted = null; };
/** What the pictures of the story do not say themselves; behind "?". */
const STORY_NOTE = "About the letter: the words of the wife are from a letter to Henry Ford of 23 January 1914, by the wife of a final assembler; The Henry Ford, Dearborn. Her name is not known, nor any answer. Her words are shortened, not changed. Our man is not her husband: that his work stands for her husband\u2019s, and that the man of 1913 and the man of 1914 are the same, is our telling. His face from near is invented and was drawn beforehand. The chain first drew cars on 14 January 1914, on one line; the pictures of 1914 show April. Five dollars a day: announced on 5 January 1914, more than double the lowest wage before; not for everybody, and not at once (The Automobile, 8 January 1914, p. 156). Ten thousand men at the gate on the next morning: an estimate of the press (Garrett, Everybody\u2019s Magazine, April 1914, p. 464; Motor Age, 15 January 1914, p. 34). The table and the street before the gate are imagined places. The rope, too, is a staged picture and not the simulation: a trial with rope and windlass, in which the men went along with the car, is told by Arnold and Faurote, Ford Methods and the Ford Shops, 1915, p. 136; how it looked is imagined, also who walks beside it with what. The refusal of orders is from a letter of the company to its dealers of 5 May 1913, for touring cars and runabouts, until August, as a dealer printed it (The Watchman and Southron, 14 May 1913, p. 5); the sentence on the screen is shortened, not changed. Over the refusal of orders the film shows the hall of the autumn after it. About the empty hall of 1913 and the moment in which the men of 1914 stand still before the chain draws: it is the same room in both years; neither moment is on record, the film stops the time there. That 1914 stands where 1913 was from one picture to the next is the film\u2019s, too; the change took months. To show the whole line the floors above it are left out, and the machine shop beside it is not built here and stays dark. Cuts leave out time: in 1913 between the wheel he puts on and his walk down the hall, in 1914 between the start of the chain and his next wheel, in both before the cars at the door. One hand truck of 1913 and the two men at it are left out while the eye goes up, because the simulation leads it through a car. That he is seen in 1914 in the same picture as in 1913, from as near and as high, is the film\u2019s: he works at another place of the hall then, and the eye looks along the line instead of across it. His waiting at the line is the simulation\u2019s. In the whole simulated shift he works for a third of the time and waits for two thirds; how he holds himself while he waits is an estimate. Before his first wheel of 1914 a minute runs through in two and a half seconds, as the small clock shows, with nothing left out. After his face, his shift is told in that same picture (one man who stands right before the eye is left out of it): four seconds as in life; then three hours and a half in some eight seconds, as photographs, thirty in a second; then, as in life again, one more wheel. The photographs run on for a moment in the same minutes, and the next ones are taken many cars later, when the line stood at the same place, so that it looks like one unbroken movement: it is not. One sees three cars go through and not the hundred of these hours, and the time in which he only stands goes by faster than that in which he works, so that he waits in about half of the pictures and not in two thirds. At the end his way is drawn: for the first second and a half time runs about five times as fast as in life, then ever faster, and most cars are left out. The clock goes evenly; the photographs lie up to half an hour beside it. Which cars were photographed was chosen by how little the men jump. The soft edges of the men are those of a long exposure. The yellow line is his way alone, as he walks in the simulation from about seven in the evening to the end of the shift, every car of it; the ways of the others are not drawn. That the hall then stands empty under its lamps, and that they go down, is the film\u2019s. The hours are those of the evening shift of the car assemblers, 3:30 to 11:40, by a rule of 9 March 1914 (Arnold and Faurote, p. 60); that the chassis lines worked both shifts in April is not said there, nor is a pause, which is left out. The sky is that of the middle of April by the time then kept in Detroit; how bright the lamps were, how their light fell and when they were lit are estimates, and the picture shows the floor between them darker than it would have been. It says nothing of how many cars were made. About the lines: those on the floor are where the men walk in the simulation, drawn as light after the Gilbreths' motion photographs of 1913; ways between the work are estimates. Seen from above, the ways of 1913 and then those of 1914 cover the same length of time, a little under four minutes of each plant; they are drawn alike, and seen also through cars and men. In 1914 the simulation has fewer men there, about 210 to 500, and a part of the difference is that. In both years many of them walk only a few metres in that time; what goes is above all the long ways. The picture compares the ways, not how many cars were made. They show only the men who build the cars, and time runs fast there, as the small clock shows, and again before his wheel of 1914 and through his shift; in all other scenes the men move as in life. About the figures: they are history and do not come from the simulation, whose own pace is not that of the records. The pictures under them are moments of the two plants, autumn 1913 and April 1914, as in life: they do not show that figure, nor how many cars were made or how fast. Each pair of figures is one card: the first comes over the picture of 1913, the second with the cut to 1914, where both then stand. Under the cars of 1912\u201313 stands the autumn after that year, under the cars of 1913\u201314 and the prices April 1914. The work on one chassis is that of all men added together: 12 hours 28 minutes on the average of August 1913, one hour 33 minutes on a record day, 30 April 1914 (Arnold and Faurote, pp. 136 and 139); it is not the time between two cars. Cars a year are those of the company\u2019s years 1912\u201313 and 1913\u201314 (Henry Ford, My Life and Work, 1922, ch. X); other sources differ a little. Men: about 13,000 and 14,000 (Boyd Fisher, 1916, pp. 144 f.; Ford, ch. VIII). Price: the touring car, list price of August 1913 and of August 1914 (Motor Age, 28 August 1913, p. 100; Anderson Daily Intelligencer, 1 August 1914, p. 5). The chain is not the only reason for either: output had more than doubled the year before without it, and the price had been falling for years. The men of 1913 who bring the parts with hand trucks are in the hall but have no line, for in 1914 the simulation has no such men; what the builders of either year fetch themselves is drawn. That the chain sets the pace, hurrying the slow men and holding back the quick ones, is said by Arnold and Faurote, Ford Methods and the Ford Shops, 1915, p. 95. How a finished car leaves the hall is reconstructed: the man who walks it off the chain and drives it out, the order of the cars, the door and the light behind it.";
const LEAD: [number, number] = [30, 0.1];
/** The way of each finished car out of the hall is worked out while the plants are on their way: up to 58 ms a stand, half a second for all, which fell into the picture in which the car was let go. */
async function readyWays(): Promise<void> { for (let k = 0; k < 2 * A.perRow; k++) { wayOut(k); await new Promise((ok) => setTimeout(ok, 0)); } }
/** Brings the plants to the beginnings of their first scenes, so that nothing is waited for on the way. */
async function readyStory(): Promise<void> {
  for (const y of yearsOf(SCENES)) { LOOKS_OF[y] = { [numberOf(HERO[y])]: HERO.looks }; sims[y].director.guest = null; }
  await Promise.all([...(capture ? [] : [readyWays()]), ...yearsOf(SCENES).map(async (y) => { const s = sims[y], { from, lead } = SCENES.find((q) => q.year === y && !q.room)!.plant as { from: number; lead?: [number, number] }; if (!s.ready || s.t > s.origin + from * 1000 + 1) await s.load(() => undefined); s.renew(); s.director.finest = FINEST; await s.seekAway(from, ...(lead ?? LEAD)); s.film(takesOf(SCENES, y, s.origin, y === "1913" ? BEATS : null)); if (y === story.scenes[0].year) await s.reel!.ahead(6); })]);
  applyYear(SCENES[0].year);
}
function tellStory(): void {
  setPaused(false); setTrace(false); setSpeed(0); visitor.fly = false; visitor.steady = true;
  document.body.classList.add("led", "story"); $("hud").hidden = false; $("story-note").hidden = false; $("story-note").textContent = STORY_NOTE; said.t = said.until + 1; floorKept = false; story.start(); pipe.cut();
}
/** The plant as it stands at the beginning of the story, for pictures nobody sees yet. It must not go on by a hair for them: a millisecond off the beats, and forty seconds later the gang of 1913 walked otherwise than the way chosen for the visitor expects, and he lost the man (F210, D466). */
const standing = (y: Year): StageFrame => sims[y].director.picture(1, false, 0.001);
/** The room of the magnet wheels is made ready for the story (door.ts, forStory). What must be drawn for it is drawn while the picture stands still anyway: behind the title, or in the empty hall just before the room is shown (D449). */
const warmth: number[] = [];
const roomForStory = (): Promise<void> => !SCENES.some((x) => x.room) ? Promise.resolve() /* a story that does not go there need not carry the work of it (D522) */ : door.forStory(async (pieces) => {
  const next = () => new Promise((ok) => requestAnimationFrame(ok)); let held = false;
  for (const work of pieces) {
    while (!capture && entered && story.standing < (held ? 0.1 : 0.9)) { if (held) { stagehand.release(); held = false; } if (!story.running || story.inRoom) throw null; await next(); }
    if (!held) { stagehand.hold(); pipe.pinned = true; stagehand.reveal(0, 0); held = true; }
    const t = performance.now(); work(); modules.find((m) => m.id === "hall")?.setYear(year); pipe.setSun(); pipe.cut(); warmth.push(Math.round(performance.now() - t)); if (!capture) await next();
  }
  if (story.inRoom) return; if (!entered && !capture) { show(standing(year), 0.001); for (let i = 0; i < 16; i++) pipe.render(0, true); }
  if (!story.running || story.standing > 0) stagehand.release();
});
/** The table and the gate (story/aside.ts). The plant rests while one of them is shown; its sound, and the narrator, go on. */
const places = new Places(pipe, assetUrl, (what) => gaps.push(`place ${what}`));
/** His face from near (D630): drawn beforehand, over the live hall. ?faceplate=0: without. */
const FACED = "caught", facing = pipe.full === false && q.get("renderer") === "webgl2" || q.get("faceplate") === "0" ? null : new FacePlate(assetUrl("stage/face/caught.bin"), (what) => gaps.push(what));
const placesForStory = async (): Promise<void> => {
  // the light of the evening is drawn once behind the title: its maps lie on the graphics chip before they are wanted
  if (SCENES.some((s) => s.hour)) { await hours.loading; hour(20); show(standing(year), 0.001); hour(null); show(standing(year), 0.001); }
  await facing?.ready();
  if (q.get("places") !== "0") await places.ready(SCENES.flatMap((s): AsideId[] => (s.aside ? [s.aside] : [])));
};
function showPlace(dt: number): boolean {
  const s = story.scene, n = story.next; if (places.has(s.aside) && n && !n.aside && !n.dark && frameNo % 30 === 0) pipe.render(0, true); // drawn over at once: the hall's textures stay on the graphics chip (D429)
  if (places.has(s.aside)) overlay.uShown.value = overlay.uDusk.value = 0; // the ways belong to the plant's floor, not to a staged one that is made of the same boards
  if (!places.picture(s.aside, camera, story.s, paused ? 0 : dt, s.pieces)) return false;
  for (const m of modules) if (m.id === "audio") m.update({ year, t: sims[year].t, speed: 1, paused, dt, men: [], cars: [], trucks: [], piles: [], chains: [], events: [], finished: 0, told: story.telling }); frameNo++; return true;
}
/** The visitor's own walk within the story: begins and ends with its scene. */
function strolls(): void {
  const on = story.walks; if (on && story.s > 6) $("hints").classList.remove("on"); if (on === (stroll !== null)) return;
  stroll = on ? new Walk(START.eye, COLUMN_X.flatMap((_, i) => COLUMN_Z.map((z) => columnBox(i, z).bare ?? columnBox(i, z))), WAY) : null; visitor.steady = !on; visitor.brisk = on ? 1.5 : 1; overlay.you = null; document.body.classList.toggle("strolls", on); if (on) visitor.set(WAY[0][1], START.eye, WAY[0][2], ...HEADING);
  if (on && KEYS) { $("hints").innerHTML = HINTS.walk; $("hints").classList.add("on"); } else hintOff();
}
/** The worker has not yet played the plant so far (reel.ts): the story waits for it, or he would be led after a man who is not there yet. */
const lags = (dt: number): boolean => { const n = story.soon(dt), s = n && sims[n.year], r = s?.reel; waits = r && !r.has(s!.origin + n!.plant * 1000) ? { played: Math.round((r.head - s!.origin) / 1000), wanted: Math.round(n!.plant) } : null; return waits !== null; };
/** While the story waits for plates: how far they have come, and which one is wanted (s of the plant); for tools/stage_live.ts. */
let waits: { played: number; wanted: number } | null = null;
const giveWay = new GiveWay();
/** The story's picture of the plant, played ahead (reel.ts); men go round a visitor who walks by himself. */
const told = (dt: number, speed: number): StageFrame => { const s = sims[year], f = s.told(s.origin + story.plant * 1000, speed, paused, dt); return { ...f, men: giveWay.step(f.men, stroll?.met ? visitor : null, paused ? 0 : dt) }; };
/** The hour whose light is in the hall: that of the story's day (D590), or the morning. */
function hour(clock: number | null): void { const other = (hours.clock === null) !== (clock === null); hours.clock = clock; if (other) pipe.setSun(); }
/** Seconds since the story was left: the hall that is his now comes through the last picture of it (the plant is a moment farther on, D522). */
let back = -1; const HANDED = 0.4;
/** Everything that goes on beside the plant's clock; before the frame is made. */
function beside(dt: number): void {
  if (story.running) { change.advance(dt); if (paused) { pipe.shutter = 0; return; } const late = lags(dt); if (!late) story.advance(dt); subtitles(); if (!late) wordsTick(dt); /* words wait with the picture: else they were gone before their scene came */ strolls(); if (story.hour !== hours.clock) hour(story.hour); pipe.shutter = 0; for (const y of ["1913", "1914"] as const) if (sims[y].ready) if (!sims[y].reel) sims[y].director.finest = story.running ? story.finest : 0; if (story.running) return; }
  if (back >= 0) { back += dt; if (back < HANDED) stagehand.reveal(back / HANDED, 0); else { back = -1; stagehand.release(); } }
  if (tour.running) visitor.led(tour.advance(dt, lastFrame));
  change.advance(dt);
  if (ride.running && !capture) next.prepare(year, ride.next && { ...ride.next, at: ride.foothold(ride.next.from) }, FINEST);
  ride.advance(dt, change.pace, year); // after it: from the frame of the turn on it is the other year's clock
  follow.advance(dt, ride.running || tour.running || change.turning, paused);
  if (waiting >= 0) { if (!change.gate) { waiting = -1; if (signFor <= 0) sign(""); } else if ((waiting += dt) > 0.35 && waiting - dt <= 0.35) sign(year === "1913" ? "to 1914" : "to 1913"); }
  if (!ride.running) sims[year].director.finest = follow.finest;
  visitor.rooted = change.rooted;
  for (const y of ["1913", "1914"] as const) if (sims[y].ready) sims[y].director.guest = ride.running ? (y === "1913" ? ride.walker : null) : (entered || tour.running) && !follow.leading /* he stands on his car, not on the floor */ && !visitor.fly && visitor.y < 2.2 ? visitor : null;
  wordsTick(dt);
  traceTick(dt);
}

// ------------------------------------------------------------------ paths of light (trace/index.ts)

const TRACE_TEXT: Record<Year, string> = {
  "1913": "The men go to the cars.",
  "1914": "The cars go to the men.",
};
function traceText(): void {
  $("trace-text").innerHTML = "";
  const b = document.createElement("strong");
  b.textContent = TRACE_TEXT[year];
  const how = document.createElement("small"); // after the historian's wording (D252, facts_workforce.md section 3)
  how.textContent = "Light paths: our interpretation, after the Gilbreths' motion photographs of 1913. No evidence that Ford used them. Ways between the work: estimates.";
  $("trace-text").append(b);
  if (year === "1914") { // D253: so that the comparison is a fair one
    const less = document.createElement("small");
    less.textContent = "Not simulated for 1914: men fetching stock. The picture is somewhat too calm.";
    $("trace-text").append(less);
  }
  $("trace-text").append(how);
}
function setTrace(on: boolean): void {
  if (on && !overlay.on) {
    const e = camera.matrixWorld.elements, l = Math.hypot(e[8], e[10]) || 1;
    overlay.begin(sims[year].director.focus(e[12], e[14], -e[8] / l, -e[10] / l));
  }
  overlay.on = on;
  $("trace").setAttribute("aria-pressed", String(on));
  $("trace-note").classList.toggle("on", on);
  if (on) traceText();
}
/** Times the visitor's own speed: while the lines are drawn the plant's clock runs ahead. */
let ahead = 1;
/** Called every frame, before it is made. */
function traceTick(dt: number): void {
  overlay.ease(dt, year, paused);
  const was = ahead;
  ahead = !overlay.on || paused || speedI > 0 ? 1 : clockAt(year, overlay.t);
  if (Math.round(ahead) !== Math.round(was)) $("speed").textContent = `${Math.round(SPEEDS[speedI] * ahead)}x`;
}

function setSpeed(i: number): void {
  overlay.skip();
  speedI = Math.max(0, Math.min(SPEEDS.length - 1, i));
  $("speed").textContent = `${SPEEDS[speedI]}x`;
}
function setPaused(p: boolean): void {
  paused = p;
  $("pause").textContent = p ? "Play" : "Pause";
}

// ------------------------------------------------------------------ frame

let lastFrame: StageFrame | null = null;
const broken = new Set<StageModule>();
function show(f: StageFrame, dt: number, still = false): void {
  lastFrame = f;
  calm.behind = story.running ? story.behind * 1000 : ride.running ? ride.behind * 1000 : follow.behind > 0 && SPEEDS[speedI] * ahead <= 1 ? follow.behind * 1000 : null;
  follow.update(f, dt, ride.running || tour.running || change.turning);
  { const free = entered && !still && !ride.running && !tour.running && !change.turning && !follow.leading && !visitor.fly && !visitor.walks /* then he goes where he wants, and the men step round him */ && visitor.y < 2.2, d = yields.step(visitor, free ? points(f, visitor) : [], dt, () => blockers()); if (d) { visitor.x += d[0]; visitor.z += d[1]; } }
  story.aspect = camera.aspect; const shot = story.running ? story.pose(f, { at: [visitor.x, visitor.y, visitor.z, visitor.yaw, visitor.pitch], fov: camera.fov }) : null;
  if (stroll) { visitor.led(stroll.step(dt, visitor, f.men.find((m) => m.id === story.hero), visitor.walks, points(f, visitor).filter((p) => p.id.includes("/") && !p.id.startsWith(story.hero)))); if (visitor.walks) story.own = true; overlay.you = story.own ? visitor : null; } if (shot) { visitor.led(shot.at); if (Math.abs(camera.fov - shot.fov) > 1e-3) { camera.fov = shot.fov; camera.updateProjectionMatrix(); } }
  if (ride.running) visitor.led(ride.pose(f)); // from this very frame: the mount is on the car, not behind it
  if (!still) visitor.update(dt, camera, blockers(), entered && !visitor.fly && !follow.leading && visitor.y < 2.2 ? points(f, visitor) : []); // first, or the modules choose what is in view for where he looked a frame ago
  const eye = camera.position, bare = !ride.running && f.men.some((m) => tooNear(m, f, eye)) ? { ...f, men: f.men.filter((m) => !tooNear(m, f, eye)) } : f; // nobody is seen from inside (F162), nor by a camera that stands still or flies (D385)
  const faced = facing?.show(story.running && story.showing.id === FACED && pipe.full ? story.showing.s : null) ?? false, seenBy = faced ? { ...bare, men: bare.men.filter((m) => m.id !== story.hero) } : bare; pipe.face = facing?.look ?? null;
  const slack = ride.slack, now = story.running ? story.view(seenBy) : change.view(bare, visitor.z, visitor.x), seen = slack === undefined ? now : { ...now, slack }, below = story.below(seenBy), held = story.still(seen); if (story.running && !f.paused) pipe.shutter = story.soft; if (story.turns) pipe.cut();
  if (story.running && !story.inRoom && sims[year].reel) { const l = sims[year].reel!.passed(), m = modules.find((x) => x.id === "trace"); if (l.length && m && !broken.has(m)) for (const g of l) m.update(story.ways(g, story.view(g))); }
  for (const m of modules) {
    if (broken.has(m)) continue;
    const stands = held && (m.id === "men" || m.id === "cars") ? held : null; if (stands?.done) continue;
    try { m.update(stands ? stands.f : m.id === "trace" ? (story.running ? story.ways(f, seen) : f) : below && m.id === "men" ? { ...seen, men: [below] } : seen); } catch (e) { // one module at fault must not freeze the walk; it stands still and is listed as a gap
      broken.add(m);
      gaps.push(`module ${names.get(m)} stopped: ${(e as Error).message}`);
      console.error(`module ${names.get(m)}`, e);
    }
  }
  if (entered) carPanel(dt);
  map.tick(dt);
  pipe.render(dt, f.paused);
  frameNo++;
}
/** The visitor's own speed, or the one at which he lets time run to what comes next. */
const pace = (): number => (follow.rate > 1 ? follow.rate : SPEEDS[speedI] * ahead);
/** Speed that brings the plant's clock to where the ride has it. */
const ridden = (dt: number) => Math.max(story.running ? 1e-4 : 0.02, (sims[year].origin + (story.running ? story.plant : ride.plant) * 1000 - sims[year].t) / 1000 / Math.max(dt, 1e-3));
let last = 0, waited = 0; const cadence = new Cadence();
const cpu: number[] = [];
function loop(now: number): void {
  const since = last ? (now - last) / 1000 : 0.016, due = !story.running || skipping || paused ? (cadence.forget(), since) : cadence.due(since); last = now; if (due === null) return; // even steps in the story (cadence.ts)
  const real = Math.min(0.25, due), dt = Math.min(0.1, real); // the plant's clock stays right down to 4 frames a second
  if (!running || skipping) return;
  if (telling && !entered && ready) { if (++waited % 30 === 0) pipe.render(0, true); return; } // the hall stands behind the title; it is drawn twice a second all the same, or the GPU's driver puts its textures away and the first picture of the story stands until they are back (D429)
  const t0 = performance.now();
  if (wantYear && sims[wantYear].ready) { change.plain(wantYear, brief); wantYear = null; }
  door.advance(dt); if (skipping) return;
  if (door.inside && !story.running) { wordsTick(dt); showRoom(dt); cpu.push(performance.now() - t0); if (cpu.length > 120) cpu.shift(); return steady(dt); }
  beside(dt);
  if (skipping) return;
  if (door.inside) { if (story.running) showTold(dt); else showRoom(dt); cpu.push(performance.now() - t0); if (cpu.length > 120) cpu.shift(); return steady(dt); }
  if (story.running && showPlace(dt)) { cpu.push(performance.now() - t0); if (cpu.length > 120) cpu.shift(); return steady(dt); }
  hints(dt); if (story.running && sims[year].reel && !sims[year].reel!.begun) return;
  show(story.running && sims[year].reel ? told(real, Math.max(1e-4, story.rate)) : sims[year].tick(real, ride.running || story.running ? ridden(real) : pace() * change.pace, paused), dt);
  cpu.push(performance.now() - t0);
  if (cpu.length > 120) cpu.shift();
  steady(dt);
  if (!$("dev").hidden && frameNo % 20 === 0) dev(dt);
}
/** Holds the frame rate by the size of the picture and the dearest effects (core/governor.ts). */
const governor = new Governor(undefined, undefined, tier === "high" ? 0 : START_LEVEL);
const fixed = /scale|settled/.test(q.get("set") ?? "");
let timing = false;
if (tier === "high") setDetail(governor.ladder[START_LEVEL].detail);
/** Reading the timers of the GPU holds up one picture: three pictures later, by 16 to 41 ms on average when other programs use the GPU too (D428). So in the story they run only for the last moment before a scene that begins behind a held picture, and are read while it is held; the governor judges
 *  by the pictures after that. */
const judged = { read: -1, judging: false };
function steady(dt: number): void {
  const told = story.running, s = told ? story.scene : null;
  if (pipe.full) (pipe.renderer.backend as unknown as { trackTimestamp: boolean }).trackTimestamp = !s || (!!story.next?.unseen && s.seconds - story.s < 0.35);
  if (fixed || change.running) return governor.forget();
  if (pipe.full && !timing && (s ? story.unseen && judged.read !== story.i : frameNo % 20 === 0)) {
    timing = true; judged.read = story.i;
    void pipe.passes().then((r) => { const l = r.slice(1); if (told && l.length) { governor.forget(); governor.note = ""; judged.judging = true; } l.forEach((x) => governor.measured(x.frame, (x.bloom ?? 0) + (x["curve and lens"] ?? 0))); }).catch(() => undefined).finally(() => (timing = false));
  }
  if (told && pipe.full && !judged.judging) return;
  if (governor.frame({ dt: story.running ? dt / cadence.steps : dt, busy: cpu[cpu.length - 1] / 1000 })) quality();
  if (governor.note) judged.judging = false;
}
function quality(): void {
  const l = governor.ladder[governor.level], k = pipe.base / governor.ladder[START_LEVEL].scale;
  setDetail(l.detail);
  if (pipe.setQuality(l.scale * k, l.settled, l.haze, l.ssr) && !pipe.full) resize();
}
addEventListener("visibilitychange", () => { governor.forget(); last = 0; });
let guide = new Guide(), key = (k: string) => `<kbd>${k}</kbd>`;
const HINTS: Record<Exclude<Hint, null>, string> = coarse
  ? { walk: "Left thumb walks, right thumb looks", year: "Tap 1914: the same place seven months later", trace: "Paths of light: where men and cars went" }
  : { walk: `${key("W")}${key("A")}${key("S")}${key("D")} walk, the mouse looks`, year: `${key("Space")} the same place seven months later`, trace: `${key("Space")} back to 1913 &ensp; ${key("T")} the paths of men and cars, in light &ensp; ${key("H")} all keys` };
/** ?keys=0: a film shows no keys; whoever sees it has none (D381). */
const KEYS = q.get("keys") !== "0";
let hinted: Hint = null, hintedIn: Year = "1913";
function hints(dt: number): void {
  if (!entered || !KEYS) return;
  const h = guide.update(dt, { moved: visitor.moved - walked, year, changing: change.running, traced: overlay.on, led: tour.running || ride.running || story.running });
  if (h === hinted && year === hintedIn) return;
  hinted = h; hintedIn = year;
  if (h) $("hints").innerHTML = (h === "year" && follow.need ? HINTS[h].replace("the same place", /^(frame|small_parts)$/.test(spoken(follow.need)) ? "the nearest step" : "the same step") : HINTS[h]).replace("seven months later", year === "1914" && h === "year" ? "in 1913" : "seven months later").replace("back to 1913", year === "1913" ? "1914 again" : "back to 1913");
  $("hints").classList.toggle("on", h !== null);
  $("years").classList.toggle("call", h === "year");
  $("trace").classList.toggle("call", h === "trace");
}
function dev(dt: number): void {
  const i = pipe.info, f = lastFrame!;
  $("dev").textContent = [
    `${year}  t ${((f.t - sims[year].origin) / 1000).toFixed(1)} s  ${SPEEDS[speedI]}x  ${pipe.backend} ${tier} at ${pipe.scale.toFixed(2)}`,
    `${(1 / dt).toFixed(0)} fps  cpu ${(cpu.reduce((a, b) => a + b, 0) / cpu.length).toFixed(1)} ms  draws ${i.draws}  tris ${(i.triangles / 1e6).toFixed(2)} M`,
    governor.note,
    `men ${f.men.length}  cars ${f.cars.length}  trucks ${f.trucks.length}`,
    `at X ${(visitor.x / 0.3048).toFixed(1)} Y ${(-visitor.z / 0.3048).toFixed(1)} ft  yaw ${visitor.yaw.toFixed(2)} pitch ${visitor.pitch.toFixed(2)}`,
    WAIT_NOTE, ...(year === "1914" ? [ZONE_NOTE] : []),
    ...gaps.map((g) => `gap: ${g}`),
  ].join("\n");
}

const usualFov = (): number => (camera.aspect > 1 ? 58 : 74);
function resize(): void {
  const cap = tier === "high" ? 2560 : tier === "medium" ? 1920 : 1280;
  const ratio = Math.min(devicePixelRatio, cap / innerWidth);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = usualFov();
  camera.updateProjectionMatrix();
  // without the pipeline there is no upscaling: there the canvas itself gets smaller
  pipe.resize(innerWidth, innerHeight, capture ? 1 : pipe.full ? ratio : ratio * Math.min(1, pipe.scale / pipe.base));
  if (pipe.full) governor.resized();
}

// ------------------------------------------------------------------ start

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
  if (telling && q.get("plates") !== "0") for (const y of yearsOf(SCENES)) sims[y].files((name) => assetUrl(`stage/story/${name}`)); // ?plates=0: the workers play them
  const s1 = sims[first].load((f) => { part.a = f; bar(); });
  const s2 = capture ? Promise.resolve() : sims[second].load((f) => { part.b = f; bar(); });
  await Promise.all([mods, s1]);
  if (capture) return captureApi();
  if (!telling) await sims[first].seekAway(OPENING[first]); else { await s2; await readyStory(); show(standing(year), 0.001); await placesForStory(); }
  running = true;
  void pipe.renderer.setAnimationLoop(loop);
  await s2;
  if (!telling) await sims[second].seekAway(OPENING[second]);
  rehearse(first, second);
  if (q.get("room") === "magneto") await door.enter(first);
  ready = true; if (telling && SCENES.some((s) => s.room) && q.get("room") !== "0") void roomForStory();
  document.body.classList.add("ready"); // the hall comes out of the dark, with nothing in front of it
  $("enter").textContent = coarse ? "Tap to walk in" : "Click to walk in";
  $("enter").removeAttribute("disabled"); $("round").removeAttribute("disabled");
  $("enter").focus({ preventScroll: true });
}
/** The page opens with the story. */
const telling = q.get("story") === "1";
let ready = false;
/** Draws both years once in full, so that no shader is built when the visitor turns round or changes the year. */
function rehearse(first: Year, second: Year): void {
  const once = (y: Year) => show(telling ? standing(y) : sims[y].tick(0.001, 1, false), 0.001);
  for (const y of [second, first]) {
    applyYear(y);
    const culled: THREE.Object3D[] = [];
    scene.traverse((o) => { if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; } });
    once(y);
    for (const o of culled) o.frustumCulled = true;
  }
  if (pipe.full && telling) { pipe.store(); pipe.pair = 0; once(first); pipe.pair = null; }
  if (pipe.full) { pipe.hold(); pipe.reveal(0, 1); once(first); pipe.release(); pipe.shutter = 0.1; overlay.rehearse = true; overlay.shown = 0.001; once(first); once(first); overlay.shown = pipe.shutter = 0; overlay.rehearse = false; }
  if (telling) for (let i = 0; i < 16; i++) pipe.render(0, true); // it stands behind the title: shadows and edges are settled before it comes out of the dark, not under the eyes of the visitor
  last = 0;
}
function enter(round = false): void {
  if (!ready || entered) return;
  entered = visitor.enabled = true;
  $("start").classList.add("gone");
  $("hud").hidden = false;
  if (!coarse) void ($("view").requestPointerLock() as unknown as Promise<void> | undefined)?.catch?.(() => undefined);
  if (telling && !round) tellStory(); else if (round) showRound(); else if (door.inside) words(year, "Flywheel magnetos. The place of this line in the plant is an estimate.", 8); else caption();
  dispatchEvent(new CustomEvent("stage:enter")); // sound may start only after a gesture
}
visitor.onKey = (code, e) => {
  if (!entered) { if (/^(Key[WASD]|Arrow\w+)$/.test(code)) enter(); return; }
  if (tour.running && /^(Space|KeyT|KeyF)$/.test(code)) tour.stop();
  if (ride.running && /^(Space|KeyT|KeyF|KeyG)$/.test(code)) ride.stop();
  if (story.running && door.inside && /^(Space|Key[TFGRCNL]|Escape)$/.test(code)) { story.stop(); if (code !== "KeyL") return; } // he stays in the room
  if (door.inside && code === "KeyC") return followOne();
  if (door.inside && /^Key[FGRT]$/.test(code)) return; // these belong to the hall
  if (story.running && /^(Space|KeyT|KeyF|KeyG|KeyR|KeyC|KeyN|KeyL|Escape)$/.test(code)) { story.stop(); if (code === "Space") return; }
  if (code === "KeyH" || e.key === "?") $("keys").classList.toggle("on");
  else if (code === "KeyL") showMap();
  else if (code === "Escape") showMap(false);
  else if (code === "KeyG") showRound();
  else if (code === "KeyR") void boardLive();
  else if (code === "Space") { e.preventDefault(); setYear((wantYear ?? year) === "1913" ? "1914" : "1913"); }
  else if (/^Key[CN]$/.test(code)) act(code);
  else if (code === "KeyF") { follow.stop(); visitor.fly = !visitor.fly; }
  else if (code === "KeyP") setPaused(!paused);
  else if (code === "KeyT") setTrace(!overlay.on);
  else if (code === "Period" || code === "Equal" || code === "BracketRight") setSpeed(speedI + 1);
  else if (code === "Comma" || code === "Minus" || code === "Slash") setSpeed(speedI - 1);
  else if (code === "Backquote" || code === "KeyI") $("dev").hidden = !$("dev").hidden;
};
document.querySelectorAll<HTMLButtonElement>("#years button").forEach((b) => (b.onclick = () => { setYear(b.dataset.year as Year); b.blur(); }));
/** The two keys of his car; the same as the buttons in its panel. */
function act(code: string): void {
  if (ride.running || tour.running || change.turning || skipping) return;
  if (door.inside) { if (code === "KeyN" && !wheel.on) door.fast(); return; }
  if (code === "KeyC") follow.car(); else { if (paused) setPaused(false); setSpeed(0); if (overlay.on) setTrace(false); follow.hurry(); }
}
/** Where the finger or the mouse went down. A tap on a car brings up its panel, and the click that the browser sends after the same tap then fell on the button that had just come up there: time ran without anybody asking for it. Such a click is not one on the button; one by key (detail 0) is. */
let pressed: EventTarget | null = null; addEventListener("pointerdown", (e) => { pressed = e.target; }, true);
for (const [id, code] of [["car-c", "KeyC"], ["car-n", "KeyN"]] as const) $(id).onclick = (e) => { if (e.detail === 0 || $(id).contains(pressed as Node | null)) act(code); $(id).blur(); };
{ // a click or a tap on a car makes it his; a drag does not, nor the click with which he gives the mouse back to the walk when he has a car
  let down = { x: 0, y: 0, t: 0 }; const v = $("view"), at = (x: number, y: number) => entered && !ride.running && !tour.running && !change.turning && follow.pick((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2);
  v.addEventListener("pointerdown", (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  v.addEventListener("pointerup", (e) => { if (e.pointerType === "touch" && performance.now() - down.t < 350 && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 12) at(e.clientX, e.clientY); });
  v.addEventListener("click", (e) => { if (coarse || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6 && document.pointerLockElement !== v) return; if (document.pointerLockElement === v) at(innerWidth / 2, innerHeight / 2); else if (follow.need === null) at(e.clientX, e.clientY); });
}
$("start").onclick = (e) => enter((e.target as HTMLElement).id === "round");
$("help").onclick = () => { $("keys").classList.toggle("on"); $("help").blur(); };
$("map-open").onclick = () => { showMap(); $("map-open").blur(); };
$("wheel").onclick = () => { followOne(); $("wheel").blur(); };
$("map-close").onclick = () => showMap(false);
$("tour").onclick = () => { showRound(); $("tour").blur(); };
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
      door.advance(dtMs / 1000);
      await skipping; await readying; await finding;
      if (door.inside && !story.running) { (pipe.renderer as unknown as { _nodes: { nodeFrame: { update(): void } } })._nodes.nodeFrame.update(); wordsTick(dtMs / 1000); return showRoom(dtMs / 1000, !entered); }
      { const n = story.running ? story.soon(dtMs / 1000) : null, r = n && sims[n.year].reel; if (r) await r.until(sims[n!.year].origin + n!.plant * 1000); } // a picture of a film waits for its plate; asked again and again without a pause the worker was never heard
      beside(dtMs / 1000);
      await skipping;
      if (facing && story.running && story.showing.id === FACED) await facing.need(story.showing.s);
      if (door.inside) { (pipe.renderer as unknown as { _nodes: { nodeFrame: { update(): void } } })._nodes.nodeFrame.update(); return story.running ? showTold(dtMs / 1000) : showRoom(dtMs / 1000); }
      if (story.running && places.has(story.scene.aside)) { (pipe.renderer as unknown as { _nodes: { nodeFrame: { update(): void } } })._nodes.nodeFrame.update(); showPlace(dtMs / 1000); return; }
      places.leave();
      if (story.running && sims[year].reel) { const s = sims[year], t = s.origin + story.plant * 1000; await s.reel!.until(t); (pipe.renderer as unknown as { _nodes: { nodeFrame: { update(): void } } })._nodes.nodeFrame.update(); return show(told(dtMs / 1000, Math.max(0.02, story.rate)), dtMs / 1000, false); }
      if (ride.running || story.running) {
        const s = sims[year], to = s.origin + (story.running ? story.plant : ride.plant) * 1000;
        const f = await s.stepTo(Math.max(s.t + 0.01, to), Math.max(0.02, story.running ? story.rate : ride.rate * change.pace), dtMs / 1000);
        (pipe.renderer as unknown as { _nodes: { nodeFrame: { update(): void } } })._nodes.nodeFrame.update();
        return show(f, dtMs / 1000, false);
      }
      if (telling || entered) hints(dtMs / 1000);
      const s = sims[year], v = (follow.rate > 1 ? follow.rate : (tour.running ? SPEEDS[speedI] : speed) * ahead) * change.pace, f = await s.stepTo(s.t + dtMs * v, v, dtMs / 1000);
      (pipe.renderer as unknown as { _nodes: { nodeFrame: { update(): void } } })._nodes.nodeFrame.update();
      show(f, dtMs / 1000, !tour.running && !entered);
    },
    /** Films of the free walk: he has walked in, and the keys do what they do for a visitor. */
    async walk() { for (const y of ["1913", "1914"] as const) if (!sims[y].ready) { await sims[y].load(() => undefined); if (y !== year) await sims[y].seek(OPENING[y]); } entered = visitor.enabled = true; visitor.fly = false; $("hud").hidden = false; document.querySelectorAll<HTMLButtonElement>("#years button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.year === year))); return follow; },
    async act(code: string) { if (code === "Space") { setYear(year === "1913" ? "1914" : "1913"); if (wantYear) { change.plain(wantYear); wantYear = null; } } else act(code); },
    /** The guided walk from its beginning; step() then moves it on. False when it is over. */
    async tour(start = false) {
      if (start) {
        for (const y of ["1913", "1914"] as const) { if (!sims[y].ready) await sims[y].load(() => undefined); sims[y].director.guest = { x: START.x, z: START.z }; await sims[y].seek(OPENING[y]); }
        if (year !== "1913") applyYear("1913");
        visitor.set(START.x, START.eye, START.z, LOOK.yaw, LOOK.pitch);
        showRound();
        pipe.cut();
      }
      return tour.running;
    },
    /** The ride with one car from its beginning, or how far it is: seconds since the beginning, -1 when it is over. */
    async ride(start = false) { if (start) await board(); return ride.running ? { t: ride.t, year: ride.year, plant: ride.plant, rate: ride.rate } : null; },
    /** The story from its beginning, or from a scene on; or how far it is, null when it is over. */
    async story(start = false, scene = 0) { if (start) { for (const y of yearsOf(SCENES)) if (!sims[y].ready) await sims[y].load(() => undefined); await readyStory(); show(standing("1913"), 0.001); if (SCENES.some((s) => s.room) && q.get("room") !== "0") await roomForStory(); await placesForStory(); tellStory(); if (scene) story.start(scene); } return story.running ? { t: story.t, s: story.s, scene: story.scene.id, plant: story.plant, rate: story.rate } : null; },
    /** For looking at mounts: on to a moment of a year without the pictures between. */
    async rideTo(y: Year, p: number) { if (y !== year) applyYear(y); const lead = RIDE[y].scenes.find((s) => s.from === p)?.lead; await sims[y].seek(p, ...(lead ?? [])); ride.jump(y, p); stagehand.release(); pipe.cut(); },
    /** For looking for scenes: any car of a year, from a moment of the plant on, as the ride would show it. */
    async trial(y: Year, car: number, s: Scene) { RIDE[y].car = car; RIDE[y].scenes = s.lead ? [s] : [s, { from: 1e6, to: [1e6 + 1] }]; ride.warp[y] = new Warp(RIDE[y].scenes, ride.lapse); if (sims[y].t > sims[y].origin + s.from * 1000) await sims[y].load(() => undefined); if (s.lead) await sims[y].seek(s.from, ...s.lead); await api.rideTo(y, s.from); (ride as unknown as { shown: number }).shown = 99; },
    async wait() { await (pipe.renderer.backend as unknown as { device?: { queue: { onSubmittedWorkDone(): Promise<void> } } }).device?.queue.onSubmittedWorkDone(); },
    info: () => ({ ...pipe.info, men: lastFrame?.men.length, cars: lastFrame?.cars.length, trucks: lastFrame?.trucks.length }),
    passes: () => pipe.passes(),
    /** Presses the key of the other year; the change runs in the steps that follow. */
    async turn(y: Year) { if (!sims[y].ready) await sims[y].load(() => undefined); change.start(y); },
    /** Runs the plant's clock on without pictures, in steps of one second, so that the traces are drawn; 0 s = only show or hide them. */
    async trace(on: boolean, sec = 0) {
      setTrace(on); if (sec) overlay.skip();
      const s = sims[year], T = modules.find((m) => m.id === "trace");
      for (let i = 0; i < sec * 2; i++) { lastFrame = await s.stepTo(s.t + 500, 30, 1 / 60); T?.update(lastFrame); }
      overlay.ease(0.8, year); overlay.ease(0.8, year);
    },
    /** The magneto room at once, at a moment of its plant (s). */
    async room(y: Year, sec?: number) { await door.enter(y); if (sec !== undefined) await door.room!.show(y, sec); pipe.cut(); return door.room!.year; },
    /** One wheel followed from second s of its film on, as the visitor sees it: step() then moves it on (tools/magneto_wheel.ts). */
    async wheel(k: ShotId, s = 0) { const y = SHOTS[k].year; if (!door.inside || door.room!.year !== y) await door.enter(y); wheel.start(s, k); wheel.step(1, true); pipe.release(); pipe.cut(); return wheel; },
    async hour(clock: number | null) { await hours.loading; hour(clock); },
    door, pipe, scene, camera, modules, sims, visitor, THREE, SHOTS,
  };
  (window as unknown as Record<string, unknown>).__stage = api;
}

/** Read-only state for the shell test (world/stage/core/test/shell.ui.ts). */
(window as unknown as Record<string, unknown>).__stageLive = () => ({
  room: door.inside ? { t: door.room!.t[year], moves: door.moves, pace: door.pace, wheel: wheel.on ? wheel.s : null, shot: wheel.on ? wheel.shot : story.running ? story.scene.room ?? null : null, fov: camera.fov } : null, warmth, cast: door.cast.done, told: door.told_, year, entered, paused, speed: SPEEDS[speedI] * ahead, t: sims[year].ready ? sims[year].t - sims[year].origin : 0, now: performance.now(), frame: frameNo, fly: visitor.fly, tour: tour.t, ride: ride.running ? { t: ride.t, plant: ride.plant, rate: ride.rate } : null, story: story.running ? { t: story.t, s: story.s, scene: story.scene.id, plant: story.plant, rate: story.rate, change: change.running, waits, read: [sims["1913"].read, sims["1914"].read], total: SCENES.reduce((n, q) => n + q.seconds, 0) } : null, hint: hinted, map: map.open ? { sheet: map.sheet } : null, trace: { on: overlay.on, shown: overlay.shown, drawn: overlay.drawn },
  hero: story.running ? lastFrame?.men.filter((m) => m.id === story.hero).map((m) => [m.x.toFixed(1), m.z.toFixed(1), m.y.toFixed(1)].join(" "))[0] : undefined,
  x: visitor.x, y: visitor.y, z: visitor.z, yaw: visitor.yaw, cpu: cpu.length ? cpu.reduce((a, b) => a + b, 0) / cpu.length : 0,
  men: lastFrame?.men.slice(0, 40).map((m) => [m.x, m.z]) ?? [], backend: pipe.backend, gaps, info: pipe.info, governor: { level: governor.level - START_LEVEL, note: governor.note, scale: pipe.scale, settled: pipe.settled, steps: cadence.steps }, change: change.time, ahead: next.log,
  follow: { own: follow.own, unit: follow.own[year], need: follow.need, mode: follow.mode, rate: follow.rate, step: follow.step, offer: follow.offer, words: follow.words(), hands: lastFrame?.men.filter((m) => m.handling?.carId === follow.own[year]).map((m) => ({ part: m.handling!.part, phase: m.handling!.phase, u: m.handling!.u })) ?? [] },
});

void boot().catch((e) => {
  console.error(e);
  $("enter").textContent = `Could not start: ${(e as Error).message}`;
  (window as unknown as Record<string, unknown>).__stageError = String(e);
});
