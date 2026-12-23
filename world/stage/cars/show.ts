// What stands where in one frame: every part of the cars, the plant and what is in the men's hands, each with its matrix. No renderer and no
// camera, so that the tests see the same picture as the visitor (test/contact.ts).
import * as THREE from "three/webgpu";
import { B as LINES } from "../core/plan";
import type { StageFrame, WalkBlocker } from "../contract";
import type { Part } from "./batch";
import { AXLE_Z, GIVE, GROUPS, HUB_Y, Shares, arrivals, groupsOf, rolls, spinning, stand, standOn, wheelMatrix } from "./car";
import { WHEEL, holding, type Held } from "../handling";
import { Carry } from "./carry";
import { Loads, Plant, STARTER_S, type Put, type Sees } from "./plant";

const hash = (n: number): number => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const M = new THREE.Matrix4(), A = new THREE.Matrix4(), B = new THREE.Matrix4(), W = new THREE.Vector3(), eul = new THREE.Euler(), Q = new THREE.Quaternion();

/** Wheels in the order of car.ts, and the phases in which one is neither in its row nor on the car. */
const AT = ["fl", "fr", "rl", "rr"], IN_HAND: ReadonlySet<string> = new Set(["roll", "move", "regrip", "lift", "seat"]);

export class Show {
  readonly plant: Plant; readonly carry: Carry;
  blockers: WalkBlocker[] = [];
  private readonly shares = new Shares();
  private readonly roll = new Map<number, number>(); private readonly spin = new Map<number, number>();
  private readonly on = stand();
  /** `ground` is told where a tyre stands on the floor or on a stand. */
  constructor(parts: Map<string, Part>, private readonly put: Put, private readonly ground: (x: number, y: number, z: number, heading: number) => void = () => undefined) {
    this.plant = new Plant(new Loads(parts), put); this.carry = new Carry(parts, this.plant, put);
  }
  forget(): void { this.turn.clear(); this.row = []; this.roll.clear(); this.spin.clear(); this.carry.forget(); this.plant.forget(); this.shares.forget(); }
  /** `eyeZ`: only what is far along the line from here is left out. `sees`: is this place in the visitor's view now? */
  frame(frame: StageFrame, eyeZ: number, sees?: Sees): void {
    const f: StageFrame = { ...frame, cars: this.shares.apply(frame) };
    this.blockers = [];
    this.carry.hands(f);
    this.taken(f);
    this.cars(f);
    if (f.year === "1913") { this.plant.sees = sees; this.plant.year1913(f, this.blockers); } else { this.plant.eyeZ = eyeZ; this.plant.rowWheels = []; this.plant.year1914(f, this.blockers); this.row = this.plant.rowWheels; }
  }

  /** Wheels that a man rolls or lifts now, by car and place, and how each of them is turned about its axle. */
  private readonly hand = new Map<number, Held>();
  private readonly turn = new Map<number, { x: number; z: number; a: number; off: number | null; tilt: THREE.Quaternion; way: number }>();
  private taken(f: StageFrame): void {
    this.hand.clear();
    for (const m of f.men) {
      const q = m.handling; if (!q || q.carId === null || !q.part.startsWith("wheel_") || !IN_HAND.has(q.phase)) continue;
      const c = f.cars.find((e) => e.id === q.carId); if (c) this.hand.set(c.id * 4 + AT.indexOf(q.at), holding(q, m, c));
    }
  }
  private inHand(k: number, h: Held): THREE.Matrix4 {
    let t = this.turn.get(k);
    if (!t) { // it goes on as it stood in the row; what it leant there, he takes out over the first hand's breadths
      let d = 0.3; const from = new THREE.Matrix4(); let found = false;
      for (const w of this.row) { const e = Math.hypot(w.elements[12] - h.x, w.elements[14] - h.z); if (e < d) { d = e; found = true; from.copy(w); } }
      B.makeRotationY(h.yaw).setPosition(h.x, h.y, h.z).invert().multiply(from);
      const q = new THREE.Quaternion(), a = found ? new THREE.Euler().setFromRotationMatrix(B, "ZYX").x : 0;
      if (found) q.setFromRotationMatrix(B.multiply(A.makeRotationX(-a)));
      this.turn.set(k, (t = { x: h.x, z: h.z, a, off: null, tilt: q, way: 0 }));
    }
    const e = Math.hypot(h.x - t.x, h.z - t.z); t.way += e;
    if (h.on === "floor") t.a += ((h.x - t.x) * Math.sin(h.yaw) + (h.z - t.z) * Math.cos(h.yaw)) / WHEEL.r;
    t.x = h.x; t.z = h.z; t.off = null;
    B.makeRotationFromQuaternion(Q.identity().slerp(t.tilt, Math.max(0, 1 - t.way / 0.4)));
    return B.premultiply(A.makeRotationY(h.yaw).setPosition(h.x, h.y, h.z)).multiply(A.makeRotationX(t.a));
  }
  /** The wheels of the rows as they stood in the last frame. */
  private row: Plant["rowWheels"] = [];
  private cars(f: StageFrame): void {
    const { roll, spin, carry, put, on } = this;
    const dt = f.paused ? 0 : f.dt * f.speed;
    for (const c of f.cars) {
      const seed = hash(c.id), has = groupsOf(f.year, c.stage, c.fitted), dirt = 0.75 + 0.6 * hash(c.id + 0.5);
      const r = ((roll.get(c.id) ?? seed * 6.28) + (f.year === "1913" || rolls(c, LINES.southZ - c.z, LINES.chainEndM) ? c.rolled / HUB_Y : 0)) % (Math.PI * 2000); roll.set(c.id, r);
      M.copy(standOn(c, f.year, has.has("wheels"), on).m);
      if (c.stage === "started") { const t = f.t / 1000; A.makeTranslation(0.0004 * Math.sin(t * 71 + seed * 9), 0.0005 * Math.sin(t * 83), 0); if (!f.paused) M.multiply(A); }
      for (const g of GROUPS) if (has.has(g)) { const m = carry.toCar(f, c, g, M); if (m) put(g, c.id, m, seed, dirt); }
      carry.seen(c.id, has);
      // in 1913 every part comes in the hands of the gang (carry.ts)
      if (f.year === "1914") for (const a of arrivals(c, has)) { B.makeRotationFromEuler(eul.set(a.rx, 0, a.rz)).setPosition(a.x, a.y, a.z).premultiply(M); put(a.group, c.id, B, seed, dirt); }
      const all = has.has("wheels");
      for (let i = 0; i < 4; i++) {
        const k = c.id * 4 + i, h = this.hand.get(k);
        if (!all && !c.fitted?.includes(`wheel_${AT[i]}`)) { if (h) put(i < 2 ? "wheel_f" : "wheel_r", k, this.inHand(k, h), hash(k + 0.25), dirt); continue; }
        let s = spin.get(c.id) ?? 0; if (i === 2 && spinning(c, LINES.southZ - c.z - AXLE_Z, STARTER_S)) spin.set(c.id, (s += Math.min(0.5, dt) * 9));
        const turned = r * (1 + 0.003 * i) + i * 1.7 + seed * 5 + (i > 1 ? s : 0), left = i % 2 === 0, own = this.turn.get(k);
        // it hangs as it came in his hands, and turns on from there
        if (own && own.off === null) own.off = (left ? own.a : -own.a) - turned;
        put(i < 2 ? "wheel_f" : "wheel_r", k, wheelMatrix(i, turned + (own?.off ?? 0), 0, B, on.lift[i]).premultiply(M), hash(k + 0.25), dirt);
        if (on.on && all) { W.setFromMatrixPosition(B); this.ground(W.x, W.y - HUB_Y + GIVE, W.z, c.heading); }
      }
      const h = Math.abs(Math.sin(c.heading)) > 0.7 ? [1.75, 0.8] : [0.8, 1.75];
      if (c.y < 1.2) this.blockers.push({ minX: c.x - h[0], maxX: c.x + h[0], minZ: c.z - h[1], maxZ: c.z + h[1] });
    }
  }
}
