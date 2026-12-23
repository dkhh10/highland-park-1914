// What stands where in one frame: every part of the cars, the plant and what is in the men's hands, each with its matrix. No renderer and no
// camera, so that the tests see the same picture as the visitor (test/contact.ts).
import * as THREE from "three/webgpu";
import { B as LINES } from "../core/plan";
import type { StageFrame, WalkBlocker } from "../contract";
import type { Part } from "./batch";
import { AXLE_Z, GIVE, GROUPS, HUB_Y, Shares, arrivals, groupsOf, rolls, spinning, stand, standOn, wheelMatrix, wheelsArriving } from "./car";
import { Carry } from "./carry";
import { Loads, Plant, STARTER_S } from "./plant";

export type Put = (part: string, key: string | number, m: THREE.Matrix4, seed: number, dirt?: number, old?: THREE.Matrix4) => void;
const hash = (n: number): number => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const M = new THREE.Matrix4(), A = new THREE.Matrix4(), B = new THREE.Matrix4(), W = new THREE.Vector3(), eul = new THREE.Euler();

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
  forget(): void { this.roll.clear(); this.spin.clear(); this.carry.forget(); this.plant.forget(); this.shares.forget(); }
  /** `eyeZ`: only what is far along the line from here is left out. */
  frame(frame: StageFrame, eyeZ: number): void {
    const f: StageFrame = { ...frame, cars: this.shares.apply(frame) };
    this.blockers = [];
    this.carry.hands(f);
    this.cars(f);
    if (f.year === "1913") this.plant.year1913(f, this.blockers); else { this.plant.eyeZ = eyeZ; this.plant.year1914(f, this.blockers); }
  }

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
      for (const a of arrivals(c, has)) { B.makeRotationFromEuler(eul.set(a.rx, 0, a.rz)).setPosition(a.x, a.y, a.z).premultiply(M); put(a.group, c.id, B, seed, dirt); }
      const wa = has.has("wheels") ? null : wheelsArriving(c);
      if (has.has("wheels") || wa) for (let i = 0; i < 4; i++) {
        const d = wa ? wa[i] : 0; if (!Number.isFinite(d)) continue;
        let s = spin.get(c.id) ?? 0; if (i === 2 && spinning(c, LINES.southZ - c.z - AXLE_Z, STARTER_S)) spin.set(c.id, (s += Math.min(0.5, dt) * 9));
        put(i < 2 ? "wheel_f" : "wheel_r", c.id * 4 + i, wheelMatrix(i, r * (1 + 0.003 * i) + i * 1.7 + seed * 5 + (i > 1 ? s : 0), d, B, on.lift[i]).premultiply(M), hash(c.id * 4 + i + 0.25), dirt);
        if (on.on && !wa) { W.setFromMatrixPosition(B); this.ground(W.x, W.y - HUB_Y + GIVE, W.z, c.heading); }
      }
      const h = Math.abs(Math.sin(c.heading)) > 0.7 ? [1.75, 0.8] : [0.8, 1.75];
      if (c.y < 1.2) this.blockers.push({ minX: c.x - h[0], maxX: c.x + h[0], minZ: c.z - h[1], maxZ: c.z + h[1] });
    }
  }
}
