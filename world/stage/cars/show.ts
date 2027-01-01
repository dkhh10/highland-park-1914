// What stands where in one frame: every part of the cars, the plant and what is in the men's hands, each with its matrix. No renderer and no
// camera, so that the tests see the same picture as the visitor (test/contact.ts).
import { hyp } from "../core/hyp";
import * as THREE from "three/webgpu";
import { AXIS, HUB, steerOf, wheelTurn } from "../steer";
import { B as LINES } from "../core/plan";
import { AXLE_NUT } from "./steering";
import type { CarPose, Handling, StageFrame, WalkBlocker } from "../contract";
import type { Part } from "./batch";
import { AXLE_Z, GIVE, GROUPS, HUB_Y, WHEEL_X, Shares, arrivals, groupsOf, rolls, spinning, stand, standOn, wheelMatrix } from "./car";
import { WHEEL, holding, type Held } from "../handling";
import { Carry } from "./carry";
import { eyes, type Sees } from "../eyes";
import { Loads, Plant, STARTER_S, type Put } from "./plant";

const hash = (n: number): number => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const M = new THREE.Matrix4(), A = new THREE.Matrix4(), B = new THREE.Matrix4(), W = new THREE.Vector3(), eul = new THREE.Euler(), Q = new THREE.Quaternion();

/** Wheels in the order of car.ts, and the phases in which one is neither in its row nor on the car. */
const B2 = new THREE.Matrix4(), W4 = new THREE.Matrix4(), NUT = new THREE.Matrix4().makeTranslation(AXLE_NUT.x, 0, 0), SPOKE = Math.PI / 6; // twelve spokes
const AT = ["fl", "fr", "rl", "rr"], IN_HAND: ReadonlySet<string> = new Set(["roll", "move", "regrip", "lift", "seat"]);

/** More factory time than this between two pictures, beyond what the clock explains, is a jump (ms). */
const SKIP = 10_000;
export class Show {
  readonly plant: Plant; readonly carry: Carry;
  blockers: WalkBlocker[] = [];
  private readonly shares = new Shares();
  private readonly roll = new Map<number, number>(); private readonly spin = new Map<number, number>();
  private readonly on = stand();
  /** `ground` is told where a tyre stands on the floor or on a stand. */
  private readonly put: Put; private eyeZ = 0;
  constructor(parts: Map<string, Part>, draw: Put, private readonly ground: (x: number, y: number, z: number, heading: number) => void = () => undefined) {
    // the steering wheel goes wherever its dash board goes, and turns with the front wheels (steer.ts)
    const S = new THREE.Matrix4(), O = new THREE.Matrix4(), axis = new THREE.Vector3(...AXIS), own = new Map<string | number, number>(), put: Put = (part, key, m, seed, dirt, old) => {
      draw(part, key, m, seed, dirt, old); if (part !== "dash") return; const now = typeof key === "number" ? this.steer.get(key) ?? 0 : 0;
      const on = (a: number, m: THREE.Matrix4, out: THREE.Matrix4): THREE.Matrix4 => { S.makeRotationAxis(axis, a).setPosition(...HUB); return out.copy(m).multiply(S).multiply(S.makeTranslation(-HUB[0], -HUB[1], -HUB[2])); };
      draw("steering", key, on(now, m, B2), seed, dirt, old && on(own.get(key) ?? now, old, O)); if (now) own.set(key, now); else own.delete(key);
    };
    this.put = put; this.plant = new Plant(new Loads(parts), put); this.carry = new Carry(parts, this.plant, put);
  }
  private last = 0;
  forget(): void { this.turn.clear(); this.steer.clear(); this.swing.clear(); this.row = []; this.roll.clear(); this.spin.clear(); this.carry.forget(); this.plant.forget(); this.shares.forget(); }
  /** `eyeZ`: only what is far along the line from here is left out. `sees`: is this place in the visitor's view now? `eye`: where he looks from. */
  frame(frame: StageFrame, eyeZ: number, sees?: Sees, eye?: { x: number; y: number; z: number }): void {
    // the film lets the plant run on for minutes behind a dark picture (skipTo in core/tour.ts): what was done meanwhile is done, nothing of it is still to be shown
    const on = frame.t - this.last; if (this.last && (on < 0 || on > frame.dt * frame.speed * 1000 + SKIP)) this.forget(); this.last = frame.t;
    const f: StageFrame = { ...frame, cars: this.shares.apply(frame) };
    this.blockers = []; this.eyeZ = eyeZ; this.plant.sees = sees; eyes.sees = f.dt * f.speed > 2 ? undefined : sees; this.plant.eye = eye; this.plant.men = f.men;
    this.carry.hands(f);
    this.taken(f);
    this.cars(f);
    if (f.year === "1913") { this.plant.rowWheels = []; this.plant.year1913(f, this.blockers); this.row = this.plant.rowWheels; } else { this.plant.eyeZ = eyeZ; this.plant.rowWheels = []; this.plant.year1914(f, this.blockers); this.row = this.plant.rowWheels; }
  }

  /** Wheels that a man rolls or lifts now, by car and place, and how each of them is turned about its axle. */
  private readonly hand = new Map<number, Held>(); private readonly what = new Map<number, Handling>();
  /** Wheels on which the nut is still in his fingers (drawn by the men module). */
  private readonly bare = new Set<number>();
  private readonly turn = new Map<number, { x: number; z: number; a: number; y: number; off: number | null; tilt: THREE.Quaternion; way: number }>();
  private taken(f: StageFrame): void {
    this.hand.clear(); this.what.clear(); this.bare.clear();
    for (const m of f.men) {
      const q = m.handling; if (!q || q.carId === null || !q.part.startsWith("wheel_")) continue; const k = q.carId * 4 + AT.indexOf(q.at);
      if (q.phase === "release" || q.phase === "start") this.bare.add(k); if (!IN_HAND.has(q.phase)) continue;
      const c = f.cars.find((e) => e.id === q.carId); if (c) { this.hand.set(k, holding(q, m, c)); this.what.set(k, q); }
    }
  }
  private inHand(k: number, h: Held): THREE.Matrix4 {
    const q = this.what.get(k);
    let t = this.turn.get(k);
    if (!t) { // it goes on as it stood in the row; what it leant there, he takes out over the first hand's breadths
      let d = 0.3; const from = new THREE.Matrix4(); let found = false;
      for (const w of this.row) { const e = hyp(w.elements[12] - h.x, w.elements[14] - h.z); if (e < d) { d = e; found = true; from.copy(w); } }
      B.makeRotationY(h.yaw).setPosition(h.x, h.y, h.z).invert().multiply(from);
      const lean = new THREE.Quaternion(), a = found ? new THREE.Euler().setFromRotationMatrix(B, "ZYX").x : 0;
      if (found) lean.setFromRotationMatrix(B.multiply(A.makeRotationX(-a)));
      this.turn.set(k, (t = { x: h.x, z: h.z, y: h.y, a, off: null, tilt: lean, way: 0 }));
    }
    const e = hyp(h.x - t.x, h.z - t.z); t.way += h.on === "hands" ? hyp(e, h.y - t.y) : e; t.y = h.y;
    if (h.on === "floor") {
      const d = ((h.x - t.x) * Math.sin(h.yaw) + (h.z - t.z) * Math.cos(h.yaw)) / WHEEL.r; t.a += d;
      // at the end of the way a spoke lies level, for he lifts it by two spokes: the at most 15 degrees that are missing are spread over the way that is left (handling.ts footing: how far he has come at u)
      if (q && (q.phase === "roll" || q.phase === "move") && q.u > 0.3 && Math.abs(d) > 1e-5) {
        const r = 0.25, u = q.u, p = (u > 1 - r ? 1 - r - ((1 - u) * (1 - u)) / (2 * r) : u - r / 2) / (1 - r), left = (t.way * (1 - p)) / p / WHEEL.r, end = t.a + Math.sign(d) * left, miss = Math.round(end / SPOKE) * SPOKE - end;
        t.a += miss * Math.min(1, Math.abs(d) / (left + Math.abs(d)));
      }
    }
    t.x = h.x; t.z = h.z; t.off = null;
    B.makeRotationFromQuaternion(Q.identity().slerp(t.tilt, Math.max(0, 1 - t.way / 0.4)));
    return B.premultiply(A.makeRotationY(h.yaw).setPosition(h.x, h.y, h.z)).multiply(A.makeRotationX(t.a));
  }
  /** The wheels of the rows as they stood in the last frame. */
  private row: Plant["rowWheels"] = [];
  /** Turn of the steering wheels now, by car; and how a car has turned since it left its stand: the wheels on the outside of a curve go farther. */
  private readonly steer = new Map<number, number>(); private readonly swing = new Map<number, { h: number; more: [number, number, number, number] }>();
  private curve(c: CarPose): [number, number, number, number] {
    let s = this.swing.get(c.id); if (!s) this.swing.set(c.id, (s = { h: c.heading, more: [0, 0, 0, 0] })); const d = Math.atan2(Math.sin(c.heading - s.h), Math.cos(c.heading - s.h)), a = steerOf(c); s.h = c.heading; if (!d || !c.rolled) return s.more;
    // on the rear axle +-half the track; on the front axle the same, seen along the turned wheel, and its way sideways
    for (let i = 0; i < 4; i++) { const w = c.rolled + (i % 2 ? WHEEL_X : -WHEEL_X) * d; s.more[i] += ((i < 2 ? w * Math.cos(a) + 2 * AXLE_Z * d * Math.sin(a) : w) - c.rolled) / HUB_Y; } return s.more;
  }
  private cars(f: StageFrame): void {
    const { roll, spin, carry, put, on } = this; this.steer.clear(); for (const c of f.cars) if (steerOf(c)) this.steer.set(c.id, wheelTurn(steerOf(c)));
    const dt = f.paused ? 0 : f.dt * f.speed;
    for (const c of f.cars) {
      const seed = hash(c.id), has = groupsOf(f.year, c.stage, c.fitted), dirt = 0.75 + 0.6 * hash(c.id + 0.5);
      const r = ((roll.get(c.id) ?? seed * 6.28) + (f.year === "1913" || rolls(c, LINES.southZ - c.z, LINES.chainEndM) ? c.rolled / HUB_Y : 0)) % (Math.PI * 2000); roll.set(c.id, r);
      M.copy(standOn(c, f.year, has.has("wheels"), on).m);
      if (c.stage === "started") { const t = f.t / 1000; A.makeTranslation(0.0004 * Math.sin(t * 71 + seed * 9), 0.0005 * Math.sin(t * 83), 0); if (!f.paused) M.multiply(A); }
      for (const g of GROUPS) if (has.has(g)) { const m = carry.toCar(f, c, g, M); if (m) put(g, c.id, m, seed, dirt); }
      carry.seen(c.id, has);
      // in 1913 every part comes in the hands of the gang (carry.ts)
      if (f.year === "1914") for (const a of arrivals(c, has)) { B.makeRotationFromEuler(eul.set(a.rx, 0, a.rz)).setPosition(a.x, a.y, a.z).premultiply(M); if (!carry.waits(f, c, a.group, B, true)) put(a.group, c.id, B, seed, dirt); }
      const all = has.has("wheels");
      const curve = this.curve(c), near = Math.abs(c.z - this.eyeZ) < 20; // farther off a nut is under two screen pixels, dark on a dark hub
      for (let i = 0; i < 4; i++) {
        const k = c.id * 4 + i, h = this.hand.get(k);
        if (!all && !c.fitted?.includes(`wheel_${AT[i]}`)) { if (h) put(i < 2 ? "wheel_f" : "wheel_r", k, this.inHand(k, h), hash(k + 0.25), dirt); continue; }
        let s = spin.get(c.id) ?? 0; if (i === 2 && spinning(c, LINES.southZ - c.z - AXLE_Z, STARTER_S)) spin.set(c.id, (s += Math.min(0.5, dt) * 9));
        const turned = r + curve[i] + i * 1.7 + seed * 5 + (i > 1 ? s : 0), left = i % 2 === 0, own = this.turn.get(k);
        // it hangs as it came in his hands, and turns on from there
        if (own && own.off === null) own.off = (left ? own.a : -own.a) - turned;
        put(i < 2 ? "wheel_f" : "wheel_r", k, wheelMatrix(i, turned + (own?.off ?? 0), 0, B, on.lift[i], steerOf(c)).premultiply(M), hash(k + 0.25), dirt);
        if (near && !this.bare.has(k)) put("nut", k, W4.copy(B).multiply(NUT), hash(k + 0.7), 0.6);
        if (on.on && all) { W.setFromMatrixPosition(B); this.ground(W.x, W.y - HUB_Y + GIVE, W.z, c.heading); }
      }
      const h = Math.abs(Math.sin(c.heading)) > 0.7 ? [1.75, 0.8] : [0.8, 1.75];
      if (c.y < 1.2) this.blockers.push({ minX: c.x - h[0], maxX: c.x + h[0], minZ: c.z - h[1], maxZ: c.z + h[1] });
    }
  }
}
