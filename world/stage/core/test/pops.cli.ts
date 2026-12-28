// npx tsx world/stage/core/test/pops.cli.ts [out.json] [only: words of the scenes, comma]: what appears, vanishes, moves by itself, goes sideways or jumps before the visitor's eyes, along what he
// really does: standing, walking the aisles, with his own car at the speed of life and with N, the guided walk, the change of year. Every drawn picture is compared with the one before.
// Diagnosis only. Not seen: nuts, chain links, the men's bodies (only their places), what the dissolves of the pipeline cover.
import { writeFileSync } from "node:fs";
import * as THREE from "three/webgpu";
import { readFileSync } from "node:fs";
import type { CarPose, ManPose, StageFrame, Year } from "../../contract";
import { parts } from "../../cars/test/parts";
import { Show } from "../../cars/show";
import { EYESIGHT } from "../../eyes";
import { A, B, CAR, COLUMN_HALF, COLUMN_X, COLUMN_Z, HALL, START, START_LOOK, toLocal, wx, wz } from "../plan";
import { OPENING } from "../tour";
import { Plant } from "./helpers";
import { led } from "./led";
import { Guest } from "./own";

const FPS = 30, FAR = 30, STEP = 1 / FPS;
/** Machines and small things that are not asked for. */
const SKIP = new Set(["links", "chain", "sprocket", "friction", "nut", "hook", "sling", "hoist", "dog", "saddle", "truck_wheel", "steering", "contact"]);
/** They go with the piece they hang on, which is asked for. */
const TRIM = new Set(["brackets", "springs", "hoses", "pans", "tank_fit", "front_guards"]);
interface Item { part: string; key: string; m: THREE.Matrix4; c: THREE.Vector3 }
interface Eye { x: number; y: number; z: number; yaw: number; pitch: number }
interface Ev { scene: string; kind: string; sig: string; who: string; from: number; to: number; plant: number; year: Year; seen: number; near: number; way: number; speed: number; fast: boolean; px: number; eye: Eye | null; at: [number, number]; end: [number, number]; /** Where in the picture it was first and last seen (-1 left edge, 1 right edge). */ across: [number, number] | null; note: string }
const evs: Ev[] = [];

class Watch {
  private now = new Map<string, Item>(); private old = new Map<string, Item>();
  private cars = new Map<number, CarPose>(); private men = new Map<string, ManPose>(); private trucks = new Map<string, { x: number; z: number; heading: number }>();
  private readonly cam = new THREE.PerspectiveCamera(58, 16 / 9, 0.08, 420); private fr = new THREE.Frustum(); private frOld = new THREE.Frustum(); private last: Eye | null = null; private lastT = -1; private year: Year | null = null;
  private readonly open = new Map<string, Ev>(); t = 0; private readonly sp = new THREE.Sphere(new THREE.Vector3(), 0.3);
  readonly show = new Show(parts as never, (part, key, m) => { if (SKIP.has(part)) return; const p = parts.get(part), e = m.elements; if (!p || Math.hypot(e[12] - this.eye!.x, e[14] - this.eye!.z) > FAR + 4) return; const c = /^wheel_/.test(part) ? new THREE.Vector3().setFromMatrixPosition(m) /* its hub: the middle of its outline wobbles as it turns */ : p.centre.clone().applyMatrix4(m); if (Math.hypot(c.x - this.eye!.x, c.z - this.eye!.z) < FAR + 2) this.now.set(`${part}|${key}`, { part, key: String(key), m: m.clone(), c }); });
  private eye: Eye | null = null; private readonly nd = new THREE.Vector3();
  constructor(readonly scene: string) {}
  /** Is it in the picture, nearer than FAR, and neither behind a pier nor (parts) wholly behind men? */
  private sees(c: THREE.Vector3, both = false): boolean {
    const e = this.eye!; this.sp.center.copy(c); if (!this.fr.intersectsSphere(this.sp) || (both && !this.frOld.intersectsSphere(this.sp)) || Math.hypot(c.x - e.x, c.z - e.z) > FAR) return false;
    if ((c.x > HALL.maxX) !== (e.x > HALL.maxX)) { const k = (HALL.maxX - e.x) / (c.x - e.x); if (Math.abs(e.z + (c.z - e.z) * k - HALL.door.z) > HALL.door.halfW) return false; } // through the wall, not through the door; what the windows show is not asked for
    for (const x of COLUMN_X) for (const z of COLUMN_Z) { const dx = c.x - e.x, dz = c.z - e.z, L = dx * dx + dz * dz, k = ((x - e.x) * dx + (z - e.z) * dz) / L; if (k > 0 && k < 0.97 && Math.abs((x - e.x) * dz - (z - e.z) * dx) / Math.sqrt(L) < COLUMN_HALF * 0.8) return false; }
    return true;
  }
  private note(kind: string, sig: string, who: string, c: THREE.Vector3, vis: boolean, way: number, speed: number, rate: number, plant: number, r = 0.5, extra = ""): void {
    const k = `${kind}|${sig}|${who}`; let e = this.open.get(k); const d = Math.hypot(c.x - this.eye!.x, c.y - this.eye!.y, c.z - this.eye!.z);
    if (!e || this.t - e.to > 0.3) { e = { scene: this.scene, kind, sig, who, from: this.t, to: this.t, plant, year: this.year!, seen: 0, near: Infinity, way: 0, speed: 0, fast: rate > 1.6, px: 0, eye: null, at: [c.x, c.z], end: [c.x, c.z], across: null, note: extra }; this.open.set(k, e); evs.push(e); }
    e.to = this.t; e.end = [c.x, c.z]; e.way += way; e.speed = Math.max(e.speed, speed); if (vis) { e.seen += STEP; if (d < e.near) { e.near = d; e.px = Math.round((812 * 2 * r) / d); } e.eye ??= { ...this.eye! }; const X = this.nd.copy(c).project(this.cam).x; e.across = [e.across?.[0] ?? X, X]; }
  }
  look(f0: StageFrame, eye: Eye, plant: number, rate: number, cut: boolean, modes: (id: number) => string): void {
    this.t += STEP; const f = { ...f0, dt: STEP, speed: rate } as StageFrame; this.eye = eye;
    this.cam.position.set(eye.x, eye.y, eye.z); this.cam.rotation.set(eye.pitch, eye.yaw, 0, "YXZ"); this.cam.updateMatrixWorld(); this.frOld.copy(this.fr); this.fr.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse));
    if (f.year !== this.year) { this.show.forget(); this.year = f.year; cut = true; }
    if (this.lastT >= 0 && Math.abs(plant - this.lastT) > STEP * rate + 5) cut = true;
    if (this.last && Math.hypot(eye.x - this.last.x, eye.z - this.last.z) > 1) cut = true; // he is somewhere else, under a dissolve
    [this.old, this.now] = [this.now, this.old]; this.now.clear();
    const spot = new THREE.Sphere(new THREE.Vector3(), 1.6);
    this.show.frame(f, eye.z, (x, z, y = 0.4) => { spot.center.set(x, y, z); return Math.hypot(x - eye.x, z - eye.z) < EYESIGHT && this.fr.intersectsSphere(spot); }, eye);
    const dt = Math.max(1e-6, plant - this.lastT);
    if (!cut && this.lastT >= 0) { this.things(f, dt, rate, plant); this.chassis(f, dt, rate, plant, modes); this.people(f, dt, rate, plant); this.carts(f, dt, rate, plant); }
    this.cars = new Map(f.cars.map((c) => [c.id, { ...c }])); this.men = new Map(f.men.map((m) => [m.id, { ...m, handling: m.handling && { ...m.handling } }])); this.trucks = new Map(f.trucks.map((t) => [t.id, { x: t.x, z: t.z, heading: t.heading }]));
    this.last = { ...eye }; this.lastT = plant;
  }
  /** Which car a drawn piece belongs to, or null. */
  private carOf(i: Item): number | null { if (!/^-?\d+$/.test(i.key)) return null; const n = Number(i.key); if (/^wheel_/.test(i.part)) return Math.floor(n / 4); return ["horse", "axle_stand", "tools"].includes(i.part) ? null : this.cars.has(n) ? n : null; }
  private things(f: StageFrame, dt: number, rate: number, plant: number): void {
    const fresh: Item[] = [], gone: Item[] = [], R = (i: Item) => parts.get(i.part)!.radius, now = new Map(f.cars.map((c) => [c.id, c]));
    const src = (i: Item): string => /^h\//.test(i.key) ? "in hands" : /^lies\//.test(i.key) ? "left lying" : /^kit\./.test(i.key) ? "kit on the floor" : /^truck\./.test(i.key) ? "on a truck" : /stock/.test(i.key) ? `stock ${/deck/.test(i.key) ? "deck" : /hang/.test(i.key) ? "hanging" : ""}` : /^op\//.test(i.key) ? "hoist" : this.carOf(i) !== null || (/^\d+$/.test(i.key) && now.has(/^wheel_/.test(i.part) ? Math.floor(Number(i.key) / 4) : Number(i.key))) ? "on a car" : "fixture";
    for (const [k, i] of this.now) if (!this.old.has(k)) fresh.push(i); for (const [k, i] of this.old) if (!this.now.has(k)) gone.push(i);
    const whole = (i: Item, m: Map<number, CarPose>): boolean => { const s = Number(i.key); return /^-?\d+$/.test(i.key) && !m.has(/^wheel_/.test(i.part) ? Math.floor(s / 4) : s) && src(i) !== "fixture"; };
    const used = new Set<Item>(), pairs: [Item, Item][] = [];
    for (const i of fresh) { let best: Item | null = null, d = 0.35 + 1.5 * dt; for (const g of gone) if (!used.has(g) && g.part === i.part) { const q = g.c.distanceTo(i.c); if (q < d) { d = q; best = g; } } if (best) { used.add(best); pairs.push([best, i]); } }
    const got = new Set(pairs.map((p) => p[1])), hid = (i: Item): string => (this.show.plant.hidden([[i.part, i.m]]) ? " (men before it)" : "");
    for (const i of fresh) if (!got.has(i)) { const d = Math.hypot(i.c.x - this.eye!.x, i.c.z - this.eye!.z); if (d > FAR) continue; const w = this.carOf(i) !== null || src(i) === "on a car"; if (w && !this.cars.has(/^wheel_/.test(i.part) ? Math.floor(Number(i.key) / 4) : Number(i.key))) continue; /* whole car: chassis() */ const h = hid(i); this.note("a appears", `${i.part}, ${src(i)}`, i.key, i.c, this.sees(i.c, true) && !h, 0, 0, rate, plant, R(i), h); }
    for (const i of gone) if (!used.has(i)) { const d = Math.hypot(i.c.x - this.eye!.x, i.c.z - this.eye!.z); if (d > FAR || whole(i, now)) continue; const h = hid(i); this.note("a vanishes", `${i.part}, ${src(i)}`, i.key, i.c, this.sees(i.c, true) && !h, 0, 0, rate, plant, R(i), h); }
    for (const [k, i] of this.now) { const o = this.old.get(k); if (o && !o.c.equals(i.c)) pairs.push([o, i]); }
    const I = new THREE.Matrix4(), q = new THREE.Vector3(), g = new THREE.Vector3();
    for (const [o, i] of pairs) {
      let way = i.c.distanceTo(o.c); const s = src(i); if (s === "on a truck" || i.part === "truck" || i.part === "truck_rack") continue;
      const car = s === "on a car" ? (/^wheel_/.test(i.part) ? Math.floor(Number(i.key) / 4) : Number(i.key)) : null;
      if (car !== null) { const a = this.cars.get(car), b = now.get(car); if (a && b) { q.copy(o.c); const [u, v] = toLocal(a.x, a.z, a.heading, q.x, q.z); g.copy(i.c); const [w, z] = toLocal(b.x, b.z, b.heading, g.x, g.z); way = Math.hypot(u - w, v - z, (o.c.y - a.y) - (i.c.y - b.y)); } }
      if (way > 0.3 + 2.5 * dt) { this.note("d leaps", `${i.part}, ${src(o)} -> ${s}`, i.key, i.c, this.sees(i.c), way, way / dt, rate, plant, R(i)); continue; }
      if (way < 0.02 * dt || way < 0.0015) continue;
      if (/hoist|stock/.test(s) || /^bridge|slide|skid/.test(i.part)) continue; // slides and hoist
      // a man at it: his axis nearer than 0.75 m to the piece's box
      I.copy(i.m).invert(); const box = parts.get(i.part)!.lods[0]; if (!box.boundingBox) box.computeBoundingBox();
      let by = Infinity; for (const m of f.men) { if (Math.hypot(m.x - i.c.x, m.z - i.c.z) > R(i) + 1.2 || !(m.handling || m.carrying || m.action === "work")) continue; for (const y of [0.4, 0.9, 1.4]) by = Math.min(by, box.boundingBox!.distanceToPoint(q.set(m.x, m.y + y, m.z).applyMatrix4(I))); }
      if (by > 0.75 && !TRIM.has(i.part) && !(i.part === "wheel_f" && car !== null && now.get(car)?.stage === "driven_off") /* it is steered about its king bolt */) this.note("b moves alone", `${i.part}, ${s}`, i.key, i.c, this.sees(i.c), way, way / dt, rate, plant, R(i), `nearest man at work ${by > 9 ? "none" : by.toFixed(1) + " m"}`);
    }
  }
  private chassis(f: StageFrame, dt: number, rate: number, plant: number, modes: (id: number) => string): void {
    const P = new THREE.Vector3(), now = new Set(f.cars.map((c) => c.id));
    for (const c of f.cars) {
      P.set(c.x, c.y + 0.6, c.z); if (Math.hypot(c.x - this.eye!.x, c.z - this.eye!.z) > FAR) continue; if (f.year === "1913" && c.stage === null && !c.fitted?.length) continue; /* an empty stand */ const o = this.cars.get(c.id), mode = modes(c.id), vis = this.sees(P);
      if (!o) { this.note("a appears", `CAR ${mode} stage ${c.stage}`, String(c.id), P, vis, 0, 0, rate, plant, 1.7); continue; }
      const dx = c.x - o.x, dz = c.z - o.z, way = Math.hypot(dx, dz), v = way / dt, turn = Math.abs(Math.atan2(Math.sin(c.heading - o.heading), Math.cos(c.heading - o.heading))) / dt;
      if (way > 0.3 + 2.6 * dt) { this.note("d leaps", `CAR ${mode}`, String(c.id), P, vis, way, v, rate, plant, 1.7); continue; }
      if (Math.abs(c.y - o.y) > 0.05 + 0.6 * dt) this.note("d leaps", `CAR ${mode} in height`, String(c.id), P, vis, Math.abs(c.y - o.y), Math.abs(c.y - o.y) / dt, rate, plant, 1.7);
      if (turn > 1.2) this.note("d turns too fast", `CAR ${mode}`, String(c.id), P, vis, way, turn, rate, plant, 1.7);
      if (v < 0.01) continue;
      const hands = f.men.filter((m) => { const [a, l] = toLocal(c.x, c.z, c.heading, m.x, m.z); return Math.abs(a) < 2.6 && Math.abs(l) < 1.5 && (m.handling?.part === "car" || m.handling?.part === "driver" || m.carrying === "frame" || m.op === "stage.drive" || (/side/.test(mode) && m.action === "work")); });
      const l = f.chains.find((q) => q.transport.endsWith(`line${B.lineX.findIndex((x) => Math.abs(x - c.x) < 0.05) + 1}`)), chain = !!l && l.running && Math.abs(v - l.speed) < 0.012;
      if (!hands.length && !chain) this.note("b moves alone", `CAR ${mode}`, String(c.id), P, vis, way, v, rate, plant, 1.7, `chain ${l?.running ? l.speed.toFixed(3) : "none"}`);
      // cars on wheels: where the rear axle goes; frames: their middle
      const back = c.stage === "driven_off" ? CAR.axle : 0, rx = c.x - Math.sin(c.heading) * back - (o.x - Math.sin(o.heading) * back), rz = c.z - Math.cos(c.heading) * back - (o.z - Math.cos(o.heading) * back), h = (c.heading + o.heading) / 2, side = Math.abs(rx * Math.cos(h) - rz * Math.sin(h)), on = Math.abs(rx * Math.sin(h) + rz * Math.cos(h));
      if (side / dt > 0.03 && side > 0.36 * on) this.note("c sideways", `CAR ${mode}, ${hands.length ? "men at it" : "nobody at it"}`, String(c.id), P, vis, side, side / dt, rate, plant, 1.7);
    }
    for (const [id, o] of this.cars) if (!now.has(id)) { P.set(o.x, o.y + 0.6, o.z); if (Math.hypot(o.x - this.eye!.x, o.z - this.eye!.z) <= FAR + 20) this.note("a vanishes", `CAR stage ${o.stage}${o.x > HALL.maxX ? ", street" : ""}`, String(id), P, this.sees(P, true), 0, 0, rate, plant, 1.7); }
  }
  private people(f: StageFrame, dt: number, rate: number, plant: number): void {
    const P = new THREE.Vector3();
    for (const m of f.men) {
      const o = this.men.get(m.id); if (Math.hypot(m.x - this.eye!.x, m.z - this.eye!.z) > FAR) continue; P.set(m.x, m.y + 1, m.z); const vis = this.sees(P);
      if (!o) { this.note("a appears", "MAN", m.id, P, vis, 0, 0, rate, plant, 0.9); continue; }
      const way = Math.hypot(m.x - o.x, m.z - o.z), v = way / dt, turn = Math.abs(Math.atan2(Math.sin(m.heading - o.heading), Math.cos(m.heading - o.heading))), sig = `MAN ${o.handling?.part ?? o.action} -> ${m.handling?.part ?? m.action}`;
      if (way > 0.12 + 2.8 * dt) this.note("d leaps", sig, m.id, P, vis, way, v, rate, plant, 0.9); else if (v > 2.8 && way > 0.05) this.note("d too fast", sig, m.id, P, vis, way, v, rate, plant, 0.9);
      if (turn > 0.3 + 7 * dt) this.note("d turns too fast", sig, m.id, P, vis, 0, turn / dt, rate, plant, 0.9);
      if (rate > 1.6 && way > 0.5) this.note("e fast time: over half a metre a picture", "MAN", m.id, P, vis, way, v, rate, plant, 0.9);
    }
  }
  private carts(f: StageFrame, dt: number, rate: number, plant: number): void {
    const P = new THREE.Vector3(), now = new Set(f.trucks.map((t) => t.id));
    // a parked truck sent out again gets another number
    for (const t of f.trucks) {
      if (Math.hypot(t.x - this.eye!.x, t.z - this.eye!.z) > FAR) continue; P.set(t.x, 0.6, t.z); const vis = this.sees(P), o = this.trucks.get(t.id) ?? [...this.trucks].find(([k, q]) => !now.has(k) && Math.hypot(q.x - t.x, q.z - t.z) < 0.4)?.[1], sig = `TRUCK ${t.component}`;
      if (!o) { this.note("a appears", "TRUCK", t.id, P, vis, 0, 0, rate, plant, 1); continue; }
      const dx = t.x - o.x, dz = t.z - o.z, way = Math.hypot(dx, dz), v = way / dt; if (way > 0.3 + 2.6 * dt) { this.note("d leaps", "TRUCK", t.id, P, vis, way, v, rate, plant, 1); continue; } if (v < 0.03) continue;
      const near = Math.min(9, ...f.men.filter((m) => m.action === "push_truck").map((m) => { const [a, l] = toLocal(t.x, t.z, t.heading, m.x, m.z); return a < -0.8 ? Math.hypot(a + 1.65, l) : 9; })), by = near < 0.6, h = (t.heading + o.heading) / 2, side = Math.abs(dx * Math.cos(h) - dz * Math.sin(h)), on = Math.abs(dx * Math.sin(h) + dz * Math.cos(h));
      if (!by) this.note("b moves alone", "TRUCK", t.id, P, vis, way, v, rate, plant, 1, `${sig}, its man ${near < 9 ? near.toFixed(1) + " m from the bar" : "not pushing"}`); if (side / dt > 0.05 && side > 0.36 * on) this.note("c sideways", "TRUCK", t.id, P, vis, side, side / dt, rate, plant, 1, sig);
    }
    for (const [id, o] of this.trucks) if (!now.has(id) && !f.trucks.some((t) => Math.hypot(t.x - o.x, t.z - o.z) < 0.4 + 2 * dt) && Math.hypot(o.x - this.eye!.x, o.z - this.eye!.z) <= FAR) this.note("a vanishes", "TRUCK", id, P.set(o.x, 0.6, o.z), this.sees(P, true), 0, 0, rate, plant, 1);
  }
}
/** What the choreography does with a car now. */
const modesOf = (p: Plant) => (id: number): string => { const c = p.director.choreo as unknown as { body?: Map<number, { mode: string; line: number }>; out?: { id: number; phase: string; driver: string | null }[]; leaving?: { unit: number; men: string[]; s: number }[] }; const b = c.body?.get(id); if (b) return `1914 ${b.mode}`; const o = c.out?.find((q) => q.id === id); if (o) return `1914 out ${o.phase}`; const l = c.leaving?.find((q) => q.unit === id); return l ? `1913 leaving, ${l.men.length} men called` : "1913 stand"; };

const [file = "", only = ""] = process.argv.slice(2), wanted = only.split(",").filter(Boolean);
const HALLS = JSON.parse(readFileSync("assets/stage/hall/layout.json", "utf8")) as { blockers: Record<Year, number[][]> };
let looked: Record<string, number> = {};
const scene = (name: string, run: (w: Watch) => void): void => { if (wanted.length && !wanted.some((q) => name.includes(q))) return; const t = Date.now(), n = evs.length, w = new Watch(name); run(w); looked[name] = w.t; if (file) writeFileSync(file, JSON.stringify({ looked, evs })); console.error(`${name}: ${w.t.toFixed(0)} s looked at, ${evs.length - n} events, ${((Date.now() - t) / 1000).toFixed(0)} s`); };
/** Walking free: his eye at each second. */
const free = (year: Year, secs: number, at: (t: number) => Eye, from = OPENING[year]) => (w: Watch): void => { const p = new Plant(year); p.director.guest = at(0); p.seek(from); for (let i = 1; i <= secs * FPS; i++) { const e = at(i * STEP); p.director.guest = { x: e.x, z: e.z }; w.look(p.step(STEP), e, p.t, 1, false, modesOf(p)); } };
/** Up or down an aisle at 1.4 m/s, his head going from side to side. */
const aisle = (X: number, Y0: number, Y1: number) => (t: number): Eye => { const d = Math.sign(Y1 - Y0), s = Math.min(Math.abs(Y1 - Y0) * 0.3048, 1.4 * t); return { x: wx(X), y: START.eye, z: wz(Y0) - d * s, yaw: (d > 0 ? 0 : Math.PI) + 0.9 * Math.sin(t * 0.5), pitch: -0.1 }; };
for (const y of ["1913", "1914"] as const) {
  scene(`${y} start, still`, free(y, 240, () => ({ ...START, y: START.eye, ...START_LOOK })));
  scene(`${y} start, looks round`, free(y, 240, (t) => ({ ...START, y: START.eye, yaw: START_LOOK.yaw + (t * Math.PI) / 20, pitch: -0.1 })));
  for (const [n, X, a, b] of y === "1913" ? [["window aisle north", A.walk.E, 150, 700], ["middle aisle south", A.walk.C, 700, 130], ["west aisle north", A.walk.W, 130, 700], ["window aisle south", A.walk.E, 700, 130]] as const : [["lanes 1-2 north", 806.5, 287, 640], ["window aisle south", 815, 640, 170], ["lanes 2-3 south", 787, 640, 180], ["west north", 772, 180, 600], ["south end", 790, 260, 180]] as const)
    scene(`${y} walk ${n}`, free(y, Math.ceil((Math.abs(b - a) * 0.3048) / 1.4) + (n === "south end" ? 150 : 0), aisle(X, a, b)));
  const blockers = HALLS.blockers[y].map(([minX, maxX, minZ, maxZ]) => ({ minX, maxX, minZ, maxZ }));
  const own = (N: boolean, secs: number, from: number) => (w: Watch): void => {
    const g = new Guest(y, from, blockers); Object.assign(g.v, START_LOOK); let idle = 0, was = g.plant.t; g.step(STEP); g.key("C");
    for (let i = 0; i < secs * FPS; i++) {
      if (N && !g.follow.running) { idle += STEP; if (idle > 1.5 && !g.follow.ended[y]) { g.key("N"); idle = 0; } } else idle = 0;
      const l = g.step(STEP), rate = Math.max(1, l.rate), jump = Math.abs(g.plant.t - was - STEP * rate) > 1; was = g.plant.t;
      w.look(g.frame, { x: g.v.x, y: g.v.y, z: g.v.z, yaw: g.v.yaw, pitch: g.v.pitch }, g.plant.t, rate, jump, modesOf(g.plant)); if (g.follow.ended[y] && (idle += STEP) > 12) break;
    }
  };
  scene(`${y} own car, speed of life`, own(false, 300, OPENING[y])); scene(`${y} own car, N`, own(true, 400, OPENING[y])); scene(`${y} own car, N, later`, own(true, 400, OPENING[y] + 700));
}
scene("tour", (w) => { let was = -1, plant = 0; led((l) => { const jump = l.year !== (was as unknown) && false; void jump; w.look(l.f, { x: l.at[0], y: l.at[1], z: l.at[2], yaw: l.at[3], pitch: l.at[4] }, l.plant, l.clock, Math.abs(l.plant - plant - STEP * l.clock) > 0.5 || l.shot !== was, (id) => { const c = l.f.cars.find((q) => q.id === id)!; return `${l.year} ${c.stage === "driven_off" ? "leaving" : c.stage === "started" ? "out" : Math.abs(c.heading - Math.PI) < 0.1 && B.lineX.some((x) => Math.abs(x - c.x) < 0.05) ? "line" : "elsewhere"}`; }); was = l.shot; plant = l.plant; }); });
// the change of year without a car of his own, there and back twice: each plant stands while the other is shown (main.ts), and goes on where it was
scene("change of year", (w) => { const P = { "1913": new Plant("1913"), "1914": new Plant("1914") }; for (const y of ["1913", "1914"] as const) { P[y].director.guest = START; P[y].seek(OPENING[y]); } for (const y of ["1913", "1914", "1913", "1914", "1913"] as const) for (let i = 0; i < 12 * FPS; i++) w.look(P[y].step(STEP), { ...START, y: START.eye, ...START_LOOK }, P[y].t, 1, i === 0, modesOf(P[y])); });

const table = (fast: boolean): void => {
  const G = new Map<string, Ev[]>(); for (const e of evs) if (e.fast === fast && e.seen > 0) { const k = `${e.year}|${e.kind}|${e.sig}`; (G.get(k) ?? G.set(k, []).get(k)!).push(e); }
  console.log(`\n${fast ? "WHILE TIME RUNS FAST" : "AT THE SPEED OF LIFE"} (in view)\ncases seconds nearest px  way  speed`);
  for (const [k, l] of [...G].sort((a, b) => b[1].reduce((s, e) => s + e.seen * e.px, 0) - a[1].reduce((s, e) => s + e.seen * e.px, 0))) { const n = l.reduce((p, q) => (q.near < p.near ? q : p)); console.log(`${String(l.length).padStart(5)} ${l.reduce((s, e) => s + e.seen, 0).toFixed(1).padStart(7)} ${n.near.toFixed(1).padStart(6)} ${String(n.px).padStart(4)} ${Math.max(...l.map((e) => e.way)).toFixed(1).padStart(5)} ${Math.max(...l.map((e) => e.speed)).toFixed(2).padStart(6)}  ${k}  [${new Set(l.map((e) => e.scene)).size} scenes; nearest: ${n.scene}, ${n.who}, plant ${n.plant.toFixed(1)}, ${n.from.toFixed(1)} s ${n.note}]`); }
};
table(false); table(true);
