// Parts in men's hands: from the kit or the stock, on the way, and onto the car. The choreography says who holds
// what (ManPose.carrying) and when a part is on (CarPose.fitted); here the part follows the hands in between.
// All shapes are modelled in the frame of the car, so a carried part is the car's own part, moved.
import * as THREE from "three/webgpu";
import { CARRY } from "../core/ops";
import { A as ROWS, FT, standAt } from "../core/plan";
import type { CarPose, StageFrame } from "../contract";
import type { Part } from "./batch";
import { FITTED } from "./car";
import { componentOf, pose, type Plant, type Put } from "./plant";

/** Height of the middle of a carried part (m) and distance from a man's axis to it when he carries it alone. Estimates. */
const HIGH: Record<string, number> = { frame: 0.92, front_axle: 0.72, rear_axle: 0.72, motor: 1.0, tank: 1.12, dash: 1.12, radiator: 1.08, muffler: 0.98 }, REACH = 0.4;
/** Simulated ms: out of the kit into the hands, and out of the hands onto the car. */
const LIFT = CARRY.up, FIT = 1300;
/** These come with their part but were never in anybody's hands: they show when it sits. */
const EXTRA = new Set(["hoses", "tank_fit"]);

interface Held { from: THREE.Matrix4; m: THREE.Matrix4; t0: number; at: THREE.Vector3; yaw: number; comp: string; crew: number; f: number; hx: number; hz: number }
const P0 = new THREE.Vector3(), P1 = new THREE.Vector3(), Q0 = new THREE.Quaternion(), Q1 = new THREE.Quaternion(), S = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0), O = new THREE.Matrix4();
const ease = (t: number) => { const q = Math.max(0, Math.min(1, t)); return q * q * (3 - 2 * q); };

export class Carry {
  private readonly held = new Map<string, Held>();
  private readonly going = new Map<string, { from: THREE.Matrix4; t0: number; arc: number }>();
  private readonly had = new Map<number, ReadonlySet<string>>();
  private readonly out = new THREE.Matrix4();
  private n = 0;
  constructor(private readonly parts: Map<string, Part>, private readonly plant: Plant, private readonly put: Put) {}
  forget(): void { this.held.clear(); this.going.clear(); this.had.clear(); }

  /** From A to B along the way of the part's middle; the shapes' origin is a metre away from it. */
  private between(a: THREE.Matrix4, b: THREE.Matrix4, e: number, c: THREE.Vector3, arc = 0): THREE.Matrix4 {
    a.decompose(P0, Q0, S); b.decompose(P1, Q1, S);
    P0.copy(c).applyMatrix4(a); P1.copy(c).applyMatrix4(b);
    P0.lerp(P1, e); P0.y += arc * Math.sin(Math.PI * Math.min(1, e));
    Q0.slerp(Q1, e);
    return this.out.compose(P0, Q0, ONE).multiply(O.makeTranslation(-c.x, -c.y, -c.z));
  }

  /** Every part that is in somebody's hands now. */
  hands(f: StageFrame): void {
    this.n++;
    const crews = new Map<string, { comp: string; car: CarPose; x: number; z: number; n: number; h: number }>();
    for (const m of f.men) {
      const comp = m.carrying;
      if (!comp || !(comp in HIGH) || m.action === "push_truck" || (f.year === "1913" && !m.op?.includes(".op"))) continue;
      let car: CarPose | null = null, d = 9;
      for (const c of f.cars) { const q = Math.hypot(c.x - m.x, (c.z - m.z) * (f.year === "1913" ? 1.6 : 0.4)); if (q < d) [d, car] = [q, c]; }
      if (!car) continue;
      const key = f.year === "1913" ? `${comp}/${car.id}` : `${comp}/${m.id}`, k = crews.get(key);
      if (k) { k.x += m.x; k.z += m.z; k.n++; } else crews.set(key, { comp, car, x: m.x, z: m.z, n: 1, h: m.heading });
    }
    for (const [key, c] of crews) {
      const groups = FITTED[c.comp].filter((g) => !EXTRA.has(g)), mid = this.parts.get(groups[0])!.centre, alone = c.n === 1;
      const x = c.x / c.n + (alone ? Math.sin(c.h) * REACH : 0), z = c.z / c.n + (alone ? Math.cos(c.h) * REACH : 0);
      let H = this.held.get(key);
      const fresh = !H || H.f !== this.n - 1;
      if (!H || fresh) {
        const from = this.origin(f, c.comp, c.car, groups[0], x, z, mid);
        P0.copy(mid).applyMatrix4(from);
        this.held.set(key, (H = { from, m: new THREE.Matrix4(), t0: f.t, at: P0.clone(), yaw: c.car.heading, comp: c.comp, crew: c.n, f: this.n, hx: alone ? 0 : P0.x - x, hz: alone ? 0 : P0.z - z }));
      }
      H.f = this.n;
      const e = ease((f.t - H.t0) / LIFT);
      // several men: the part keeps the place it had among them when they lifted it
      Q1.setFromAxisAngle(UP, H.yaw);
      P1.set(x + H.hx, HIGH[c.comp], z + H.hz);
      const to = new THREE.Matrix4().compose(P1, Q1, ONE).multiply(O.makeTranslation(-mid.x, -mid.y, -mid.z));
      H.m.copy(this.between(H.from, to, e, mid));
      groups.forEach((g, i) => this.put(g, `h/${key}/${i}`, H!.m, (c.car.id % 97) / 97));
    }
    for (const [k, h] of this.held) if (h.f < this.n - 2) this.held.delete(k);
  }
  /** Where the part lay before it was lifted. */
  private origin(f: StageFrame, comp: string, car: CarPose, g: string, x: number, z: number, mid: THREE.Vector3): THREE.Matrix4 {
    if (f.year === "1913") return this.kit(comp, car, g) ?? this.at(x, 0.4, z, car.heading, mid);
    const p = f.piles.find((q) => componentOf(q.part) === comp);
    // the table under the slide, or the platform overhead
    if (p && comp === "radiator" && Math.abs(p.x - x) < 1.2) return this.at(p.x, 1.24, p.z - 0.5, car.heading, mid);
    return this.at(x, 2.42, z, car.heading, mid);
  }
  private at(x: number, y: number, z: number, h: number, mid: THREE.Vector3): THREE.Matrix4 {
    return new THREE.Matrix4().makeRotationY(h).setPosition(x, y, z).multiply(O.makeTranslation(-mid.x, -mid.y, -mid.z));
  }
  private kit(comp: string, c: CarPose, g: string): THREE.Matrix4 | null {
    const row = Math.abs(c.x - standAt(0).x) < 0.2 ? 0 : 1, i = row * ROWS.perRow + Math.round((standAt(row * ROWS.perRow).z - c.z) / (ROWS.pitchFt * FT));
    const base = this.plant.kitAt.get(`kit.${i}.${comp}`), it = this.plant.loads.unit(comp, 0, "kit").find((q) => q[0] === g);
    // on the floor the guard irons lie as single pieces ("irons"); on their way to the car they are the car's own part
    if (base && g === "front_guards") return base.clone().multiply(pose(-46, 2, 6, 0, 0, 78)).multiply(this.plant.loads.rest(["front_guards"]).m);
    return base && it ? new THREE.Matrix4().multiplyMatrices(base, it[1]) : null;
  }

  /** Matrix of a group that belongs to the car: at its place, or on the last bit of the way there. null = not to be seen yet. */
  toCar(f: StageFrame, c: CarPose, g: string, home: THREE.Matrix4): THREE.Matrix4 | null {
    const before = this.had.get(c.id), key = `${c.id}/${g}`, comp = COMP[g];
    if (before && !before.has(g) && comp && !this.going.has(key) && f.dt * f.speed < 1) {
      const src = this.lastHeld(f, comp, c, home);
      if (src) this.going.set(key, { from: src, t0: f.t, arc: 0 });
      else if (f.year === "1913" && !EXTRA.has(g)) { const k = this.kit(comp, c, g); if (k) this.going.set(key, { from: k, t0: f.t, arc: 0.55 }); }
    }
    const w = this.going.get(key);
    if (!w) return home;
    const k = (f.t - w.t0) / (w.arc ? 2 * FIT : FIT);
    if (k >= 1 || k < 0) { this.going.delete(key); return home; }
    return EXTRA.has(g) ? null : this.between(w.from, home, ease(k), this.parts.get(g)!.centre, w.arc);
  }
  /** Call after the groups of a car: what it has now. */
  seen(id: number, has: ReadonlySet<string>): void { this.had.set(id, has); }
  private lastHeld(f: StageFrame, comp: string, c: CarPose, home: THREE.Matrix4): THREE.Matrix4 | null {
    if (f.year === "1913") return this.held.get(`${comp}/${c.id}`)?.m.clone() ?? null;
    let best: Held | null = null, d = 2.6;
    const mid = this.parts.get(FITTED[comp][0])!.centre;
    for (const h of this.held.values()) if (h.comp === comp) { const q = P0.copy(mid).applyMatrix4(h.m).distanceTo(P1.copy(mid).applyMatrix4(home)); if (q < d) [d, best] = [q, h]; }
    return best ? best.m.clone() : null;
  }
}
const COMP: Record<string, string> = Object.fromEntries(Object.entries(FITTED).flatMap(([c, gs]) => gs.map((g) => [g, c])));
