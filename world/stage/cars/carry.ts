// Parts in men's hands: from the kit or the stock, on the way, and onto the car. The choreography says who holds
// what (ManPose.carrying) and when a part is on (CarPose.fitted); here the part follows the hands in between.
// All shapes are modelled in the frame of the car, so a carried part is the car's own part, moved.
import { hyp } from "../core/hyp";
import { HEFT, hefted, isHefted } from "../heft";
import * as THREE from "three/webgpu";
import { CARRY, HAUL } from "../core/ops";
import { KIT_AT, local } from "../core/plan";
import type { CarPose, StageFrame } from "../contract";
import { numberOf, sizeOf } from "../men/timing";
import type { Part } from "./batch";
import { FITTED, groupsOf, stand, standOn } from "./car";
import { CREWED, isCrewed } from "../crew";
import { isFetched } from "../fetch";
import { inKit } from "../kit";
import { isMuffler } from "../muffle";
import { holding } from "../handling";
import { carried, LOADS, mineOf, onTruck } from "../deliver";
import { hash, pose, standNear, type Plant, type Put } from "./plant";
import { Supply } from "./supply";

/** Height of the middle of a carried part (m) and distance from a man's axis to it when he carries it alone. Estimates. */
const HIGH: Record<string, number> = { frame: 0.92, front_axle: 0.72, rear_axle: 0.72, motor: 1.0, tank: 1.16, dash: 1.02, radiator: 1.3, muffler: 0.98 }, REACH = 0.4;
/** Where a man's hands are when he carries a load (m; his own axes: left, up, ahead): the clips `carry` and `hold_load` of the men, times his size. */
const HANDS = { up: 1.02, ahead: 0.36 } as const;
/** How far above its place on the car a group carries a heavy part (m): its bottom clears the frame and the tyres, its grips lie at the hands. */
const HAUL_UP: Record<string, number> = { front_axle: 0.58, rear_axle: 0.58, frame: 0.36, motor: 0.6 };
const put3 = (x: number, y: number, z: number) => new THREE.Matrix4().makeTranslation(x, y, z);
/** How one man holds a part: from the car's axes (left, up, ahead) to his own. Estimates. The hands hold a radiator by its sides, its front to his chest: so it lies in the kit, and so it comes over the front axle, before which he stands. */
const HOLD: Record<string, (p: Part, size: number) => THREE.Matrix4> = {
  // the steering column lies level across both fists between the board and the wheel, the board at his left, edge-on to him
  dash: (_, k) => put3(0.33, HANDS.up * k, HANDS.ahead * k).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)).multiply(new THREE.Matrix4().makeRotationX(-(40 * Math.PI) / 180)).multiply(put3(-0.211, -0.894, -0.559)),
  tank: (p, k) => { const b = boxOf(p); return put3(0, HEFT.tank.up * k, HEFT.tank.ahead * k).multiply(put3(0, -(b.min.y + b.max.y) / 2, -(b.min.z + b.max.z) / 2)); },
  radiator: (p, k) => { const b = boxOf(p); return put3(0, HEFT.radiator.up * k, HEFT.radiator.ahead * k).multiply(new THREE.Matrix4().makeRotationY(Math.PI)).multiply(put3(0, -(b.min.y + b.max.y) / 2, -(b.min.z + b.max.z) / 2)); },
};
const boxes = new Map<string, THREE.Box3>();
const boxOf = (p: Part): THREE.Box3 => { let b = boxes.get(p.name); if (!b) { const g = p.lods[0]; g.computeBoundingBox(); boxes.set(p.name, (b = g.boundingBox!)); } return b; };
/** Simulated ms: out of the kit into the hands, and out of the hands onto the car. */
const LIFT = CARRY.up, FIT = 1300;
/** A dash is turned with the wheel towards him while it comes off the table: slower, and still turning at his first step. */
const LIFTS: Record<string, number> = { dash: 1700 };
/** A dash comes with its wheel to the rear, so the man on the right of the car turns it half round: more time (ms). */
const FITS: Record<string, number> = { dash: 2200 };
/** They hang on their part (radiator, tank) and go its way in 1914. In 1913 the hoses with the water pipe (0.7 m) and the feed pipe (0.9 m) would stand out from it into the men beside it: they show later, as SMALL does. */
const EXTRA = new Set(["hoses", "tank_fit"]);
/** 1914: small pieces that no table of grips has in a man's hands: each shows when the visitor does not see its place, or under the hands of a man who works there (F185); after so long (simulated ms, estimate) it is there all the same. */
const SMALL = new Set(["front_guards", "pans", "muffler", "brackets"]), WAITS = 120000, /** m from his work point to the piece */ UNDER = 0.25;
/** So long at most a part that had no hands lies beside the car in full view (simulated ms, estimate); it ends sooner when the car gets its next part. */
const LIE = 120000;

interface Held { from: THREE.Matrix4; m: THREE.Matrix4; t0: number; at: THREE.Vector3; yaw: number; comp: string; crew: number; f: number; hx: number; hz: number }
const P0 = new THREE.Vector3(), P1 = new THREE.Vector3(), Q0 = new THREE.Quaternion(), Q1 = new THREE.Quaternion(), S = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0), O = new THREE.Matrix4();
const ease = (t: number) => { const q = Math.max(0, Math.min(1, t)); return q * q * (3 - 2 * q); };

export class Carry {
  private readonly held = new Map<string, Held>();
  private readonly going = new Map<string, { from: THREE.Matrix4; t0: number; arc: number; ms: number }>();
  private readonly had = new Map<number, ReadonlySet<string>>();
  /** 1913: parts the car has by the simulation, but nobody's hands had time for: they still lie on the floor. */
  private readonly lies = new Map<string, { at: THREE.Matrix4; t0: number; /** Groups the car had just after. */ n?: number }>();
  private readonly out = new THREE.Matrix4();
  private readonly on = stand();
  /** Men who have a tank or a radiator off the table. */
  private readonly mine = new Set<string>();
  /** Heavy parts of 1913 that men lead by the table of grips, and in which frame last. */
  private readonly led = new Map<string, number>();
  /** 1913: components that came on a car without hands (F47), for the count in test/contact.ts. */
  readonly missed: { car: number; comp: string; x: number; z: number }[] = [];
  private n = 0;
  /** First frame after a jump: who holds something has held it for a while. */
  private fresh = true;
  constructor(private readonly parts: Map<string, Part>, private readonly plant: Plant, private readonly put: Put) {}
  forget(): void { this.held.clear(); this.going.clear(); this.lies.clear(); this.had.clear(); this.mine.clear(); this.led.clear(); this.small.clear(); this.fresh = true; }

  /** From A to B along the way of the part's middle; the shapes' origin is a metre away from it. */
  private between(a: THREE.Matrix4, b: THREE.Matrix4, e: number, c: THREE.Vector3, arc = 0): THREE.Matrix4 {
    a.decompose(P0, Q0, S); b.decompose(P1, Q1, S);
    P0.copy(c).applyMatrix4(a); P1.copy(c).applyMatrix4(b);
    P0.lerp(P1, e); P0.y += arc * Math.sin(Math.PI * Math.min(1, e));
    Q0.slerp(Q1, e);
    return this.out.compose(P0, Q0, ONE).multiply(O.makeTranslation(-c.x, -c.y, -c.z));
  }

  /** 1913: the car for which a man carries his radiator or tank. */
  private readonly whose = new Map<string, { comp: string; car: number; n: number }>();
  /** Every part that is in somebody's hands now. */
  hands(f: StageFrame): void {
    this.n++;
    // tank and radiator of 1914: the table of the grips says where they are, phase by phase (fetch.ts)
    // what the truck gangs of 1913 have in their hands, from the deck to the floor and from the stock to the deck: the first man at each piece draws it (deliver.ts)
    for (const m of f.men) {
      const q = m.handling; if (!q?.load || (q.load.down && (q.phase === "reach" || q.phase === "grip")) || !mineOf(LOADS[q.load.comp], q.slot).first) continue;
      const h = carried(q, m), names = onTruck(q.load.comp, q.load.unit, q.load.from.nose); h.items.forEach((w, k) => { const g = names[h.mine[k]][0]; this.put(g, `h/${q.load!.comp}/${m.id}/${g}${k}`, w, hash(q.load!.unit + k * 3.3)); });
    }
    for (const m of f.men) {
      const q = m.handling; if (!q || q.load || !isFetched(q.part) || q.phase === "reach" || q.phase === "grip" || q.phase === "release") { this.mine.delete(m.id); continue; }
      if (inKit(q)) this.led.set(`${q.part}/${q.carId}`, this.n); else if (!this.mine.has(m.id)) { this.mine.add(m.id); if (q.phase === "lift" && !this.fresh) this.plant.supply.take(q.part, m.x); }
      const h = holding(q, m, q.carId === null ? null : f.cars.find((c) => c.id === q.carId) ?? null);
      FITTED[q.part].forEach((g) => this.put(g, `h/${q.part}/${m.id}/${g}`, h.m!, hash(numberOf(m.id) + 0.3)));
    }
    // the muffler of both years (muffle.ts): off the floor or the pile when he lifts it, and in his hands until it is at its place
    for (const m of f.men) {
      const q = m.handling; if (!q || !isMuffler(q.part) || q.phase === "reach" || q.phase === "grip" || q.phase === "release") continue;
      this.led.set(`${q.part}/${q.carId}`, this.n); if (q.slot && q.phase === "lift" && !this.fresh) this.plant.takeMuffler(m.x, q.slot - 1);
      this.put("muffler", `h/muffler/${m.id}`, holding(q, m, q.carId === null ? null : f.cars.find((c) => c.id === q.carId) ?? null).m!, hash(numberOf(m.id) + 0.3));
    }
    // heavy parts of 1913: several men, one part; the first of them who has hold of it says where it is (crew.ts)
    const led = new Set<string>();
    for (const m of f.men) {
      const q = m.handling?.load ? null : m.handling, key = q ? `${q.part}/${q.carId}` : ""; if (!q || !isCrewed(q.part) || q.carId === null || led.has(key) || CREWED[q.part].men[q.slot].ready) continue;
      led.add(key); if (q.phase === "reach" || q.phase === "grip" || q.phase === "release") continue;
      const h = holding(q, m, f.cars.find((c) => c.id === q.carId) ?? null);
      if (h.m) FITTED[q.part].forEach((g, i) => this.put(g, `h/${key}/${i}`, h.m!, (q.carId! % 97) / 97));
    }
    for (const k of led) this.led.set(k, this.n);
    for (const [k, n] of this.led) if (n < this.n - 90) this.led.delete(k);
    const crews = new Map<string, { comp: string; car: CarPose; x: number; z: number; n: number; h: number; size: number; heft?: number }>();
    for (const m of f.men) {
      const comp = m.carrying; if (f.year === "1914" && comp === "frame") continue; // it is a car already and drawn as one, once, not once more for each of the three (F182)
      if (!comp || m.handling || !(comp in HIGH) || m.action === "push_truck" || (f.year === "1913" && !m.op?.includes(".op"))) continue;
      let car: CarPose | null = null, d = 9;
      // 1913: the car on whose side of the gap the part lies that he faces
      const ax = f.year === "1913" ? m.x + Math.sin(m.heading) * 0.5 : m.x, az = f.year === "1913" ? m.z + Math.cos(m.heading) * 0.5 : m.z;
      // one man with a radiator or a tank stays with the car whose kit he took it from: went another car by nearer, it lay on the floor again and rose from that one's kit
      const own = f.year === "1913" && isHefted(comp) ? this.whose.get(m.id) : undefined; if (own?.comp === comp && own.n === this.n - 1) car = f.cars.find((c) => c.id === own.car) ?? null;
      if (!car && m.heft) for (const c of f.cars) { const [x, z] = local(c.x, c.z, c.heading, KIT_AT[comp][0], KIT_AT[comp][1]), q = hyp(x - ax, z - az); if (q < d) [d, car] = [q, c]; }
      if (!car) for (const c of f.cars) { const q = hyp(c.x - ax, (c.z - az) * (f.year === "1913" ? 1.6 : 0.4)); if (q < d) [d, car] = [q, c]; }
      if (!car) continue; if (isHefted(comp)) this.whose.set(m.id, { comp, car: car.id, n: this.n });
      const key = f.year === "1913" ? `${comp}/${car.id}` : `${comp}/${m.id}`, k = crews.get(key);
      if (k) { k.x += m.x; k.z += m.z; k.n++; } else crews.set(key, { comp, car, x: m.x, z: m.z, n: 1, h: m.heading, size: sizeOf(numberOf(m.id)), heft: m.heft && hefted(m.heft.u) });
    }
    for (const [key, c] of crews) {
      const groups = FITTED[c.comp], mid = this.parts.get(groups[0])!.centre, alone = c.n === 1;
      const x = c.x / c.n + (alone ? Math.sin(c.h) * REACH : 0), z = c.z / c.n + (alone ? Math.cos(c.h) * REACH : 0);
      let H = this.held.get(key);
      const fresh = !H || H.f !== this.n - 1;
      if (!H || fresh) {
        const from = this.fresh ? this.pose(c.comp, x, z, c.h, c.car, mid, alone, 0, 0, c.size) : this.origin(f, c.comp, c.car, groups[0], x, z, mid);
        P0.copy(mid).applyMatrix4(from);
        this.held.set(key, (H = { from, m: new THREE.Matrix4(), t0: this.fresh ? f.t - 2 * LIFT - 1700 : f.t, at: P0.clone(), yaw: c.car.heading, comp: c.comp, crew: c.n, f: this.n, hx: alone ? 0 : P0.x - x, hz: alone ? 0 : P0.z - z }));
      }
      H.f = this.n;
      const e = c.heft ?? ease((f.t - H.t0) / (LIFTS[c.comp] ?? LIFT));
      const to = this.group(f, c) ?? this.pose(c.comp, c.x / c.n, c.z / c.n, c.h, c.car, mid, alone, H.hx, H.hz, c.size);
      H.m.copy(this.between(H.from, to, e, mid));
      groups.forEach((g, i) => { if (f.year !== "1913" || !EXTRA.has(g)) this.put(g, `h/${key}/${i}`, H!.m, (c.car.id % 97) / 97); });
    }
    for (const [k, q] of this.whose) if (q.n !== this.n) this.whose.delete(k);
    this.fresh = false;
    for (const [k, h] of this.held) if (h.f < this.n - 2) this.held.delete(k);
  }
  /** 1913, several men with one heavy part: they keep their places at it (HAUL), so their middle says where it is. */
  private group(f: StageFrame, c: { comp: string; car: CarPose; x: number; z: number; n: number }): THREE.Matrix4 | null {
    const H = f.year === "1913" ? HAUL[c.comp] : undefined;
    if (!H || c.n < Math.min(2, H.men.length)) return null;
    let a = 0, l = 0; for (let i = 0; i < Math.min(c.n, H.men.length); i++) { a += H.men[i].at[0]; l += H.men[i].at[1]; }
    const n = Math.min(c.n, H.men.length), [x, z] = local(c.car.x, c.car.z, c.car.heading, a / n, l / n);
    standOn(c.car, "1913", groupsOf("1913", c.car.stage, c.car.fitted).has("wheels"), this.on);
    return new THREE.Matrix4().makeTranslation(c.x / c.n - x, HAUL_UP[c.comp], c.z / c.n - z).multiply(this.on.m);
  }
  /** The part in the hands of a man at (x, z) who faces h; or among several men, where it keeps the place it had when they lifted it. */
  private pose(comp: string, x: number, z: number, h: number, car: CarPose, mid: THREE.Vector3, alone: boolean, hx: number, hz: number, size: number): THREE.Matrix4 {
    const hold = alone ? HOLD[comp] : undefined;
    if (hold) return new THREE.Matrix4().makeRotationY(h).setPosition(x, 0, z).multiply(hold(this.parts.get(FITTED[comp][0])!, size));
    if (alone) { x += Math.sin(h) * REACH; z += Math.cos(h) * REACH; }
    return this.at(x + hx, HIGH[comp], z + hz, car.heading, mid);
  }
  /** Where the part lay before it was lifted. */
  private origin(f: StageFrame, comp: string, car: CarPose, g: string, x: number, z: number, mid: THREE.Vector3): THREE.Matrix4 {
    if (f.year === "1913") return this.kit(comp, car, g) ?? this.at(x, 0.4, z, car.heading, mid);
    return Supply.serves(comp) ? this.plant.supply.take(comp, x) : this.at(x, HIGH[comp], z, car.heading, mid);
  }
  private at(x: number, y: number, z: number, h: number, mid: THREE.Vector3): THREE.Matrix4 {
    return new THREE.Matrix4().makeRotationY(h).setPosition(x, y, z).multiply(O.makeTranslation(-mid.x, -mid.y, -mid.z));
  }
  private kit(comp: string, c: CarPose, g: string): THREE.Matrix4 | null {
    const i = standNear(c.x, c.z);
    const base = this.plant.kitAt.get(`kit.${i}.${comp}`), it = this.plant.loads.unit(comp, 0, "kit").find((q) => q[0] === g);
    // on the floor the guard irons lie as single pieces ("irons"); on their way to the car they are the car's own part
    const irons = this.plant.loads.unit(comp, 0, "kit").find((q) => q[0] === "irons");
    if (base && irons && g === "front_guards") return base.clone().multiply(irons[1]).multiply(pose(0, 0, 6)).multiply(this.plant.loads.rest(["front_guards"]).m);
    return base && it ? new THREE.Matrix4().multiplyMatrices(base, it[1]) : null;
  }

  /** Matrix of a group that belongs to the car: at its place, or on the last bit of the way there. null = not to be seen yet. */
  toCar(f: StageFrame, c: CarPose, g: string, home: THREE.Matrix4): THREE.Matrix4 | null {
    const before = this.had.get(c.id), key = `${c.id}/${g}`, comp = COMP[g];
    if (f.year === "1914" && isFetched(comp)) return home; // from hand to car without a gap
    if (this.led.has(`${comp}/${c.id}`)) return home;
    if (before && !before.has(g) && comp && !this.going.has(key) && f.dt * f.speed < 1) {
      const src = f.year === "1913" && EXTRA.has(g) ? null : this.lastHeld(f, comp, c, home);
      if (src) this.going.set(key, { from: src, t0: f.t, arc: 0, ms: FITS[comp] ?? FIT });
      // the operation was too short for his hands (D108: its time stays): nothing flies. It lies at the car until nobody sees the two places or men stand before them (D259)
      else if (f.year === "1913" && !EXTRA.has(g)) { if (g === FITTED[comp][0]) this.missed.push({ car: c.id, comp, x: c.x, z: c.z }); const k = this.kit(comp, c, g); if (k) this.lies.set(key, { at: k, t0: f.t }); }
    }
    if ((f.year === "1914" || EXTRA.has(g)) && this.waits(f, c, g, home, !!before && !before.has(g) && !this.lies.has(key) && !this.going.has(key))) return null;
    // the first piece of a component decides for the others (the frame for its brackets and springs): GROUPS has it first
    const lead = comp ? `${c.id}/${FITTED[comp][0]}` : key, l = this.lies.get(lead);
    if (l && lead === key) {
      const free = (m: THREE.Matrix4): boolean => this.plant.hidden([[g, m]]);
      if (before?.has(g)) l.n ??= before.size;
      if ((before && l.n !== undefined && before.size > l.n) || f.t - l.t0 >= LIE || f.t < l.t0 || f.dt * f.speed >= 1 || (free(home) && free(l.at))) this.lies.delete(key);
    }
    if (this.lies.has(lead)) { const own = this.lies.get(key); if (own && comp !== "small_parts" /* irons and pans are drawn where they lie (plant.ts, left) */) this.put(g, `lies/${key}`, own.at, hash(c.id)); return null; }
    this.lies.delete(key);
    const w = this.going.get(key);
    if (!w) return home;
    const k = (f.t - w.t0) / w.ms;
    if (k >= 1 || k < 0) { this.going.delete(key); return home; }
    return this.between(w.from, home, ease(k), this.parts.get(EXTRA.has(g) ? FITTED[comp][0] : g)!.centre, w.arc);
  }
  private readonly small = new Map<string, number>();
  /** Has this small piece still to wait? `comes`: it is new on this car in this picture. */
  waits(f: StageFrame, c: CarPose, g: string, at: THREE.Matrix4, comes: boolean): boolean {
    if (!(SMALL.has(g) || (f.year === "1913" && EXTRA.has(g))) || f.dt * f.speed >= 1) return false; const key = `${c.id}/${g}`;
    if (comes && !this.small.has(key)) this.small.set(key, f.t); const t = this.small.get(key); if (t === undefined || t < 0) return false;
    if (f.t - t < WAITS && !this.plant.hidden([[g, at]]) && !this.touched(f, g, at)) return true;
    this.small.set(key, -1); return false;
  }
  private touched(f: StageFrame, g: string, at: THREE.Matrix4): boolean {
    const b = boxOf(this.parts.get(g)!), inv = O.copy(at).invert(); return f.men.some((m) => m.action === "work" && !!m.target && hyp(m.x - at.elements[12], m.z - at.elements[14]) < 3 && b.distanceToPoint(P0.set(...m.target).applyMatrix4(inv)) < UNDER);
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
