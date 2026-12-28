// What carries the cars and what waits beside them. 1913: horses, stands, trucks, kits. 1914: rails, chains,
// platforms, hoist, slide, chutes, starter, stocks. Positions come from core/plan.ts (D248, D249); shapes from
// world/blender/stage/cars/plant.py. Everything here is an estimate of arrangement unless facts_cars.md says otherwise.
import * as THREE from "three/webgpu";
import type { CarPose, ManPose, PilePose, StageFrame, WalkBlocker } from "../contract";
import { A, B, SIDE_ENDS, local, COLUMN_HALF, COLUMN_X, COLUMN_Z, EAST, KIT_AT, NORTH, ZONES, standAt, standHeading, wx, wz, FT } from "../core/plan";
import { CHASSIS_LAYOUT, polylineAt } from "../../src/chassisLayout";
import type { Part } from "./batch";
import { isCrewed, pileAt } from "../crew";
import { AT_CAR, wheelInKit } from "../core/wheelsA";
import { CHAIN, DROP, dropAt, besideAt, chainPath, gathered, handChain, hoistSpot, hung, risen, rising, slingShape } from "../hoist";
import { ROW_FULL, ROW_PITCH, WHEEL, rowPlace } from "../handling";
import { AXLE_Z, IN, ease, carMatrix, groupsOf, runOut } from "./car";
import { Supply } from "./supply";
import { KIT_TURN, pieceOf } from "../muffle";
import type { Sees } from "../eyes";

export type Put = (part: string, key: string | number, m: THREE.Matrix4, seed: number, dirt?: number, old?: THREE.Matrix4) => void;
export type { Sees };
/** An empty truck back at the docks is loaded again when it has stood this long (ms) and nobody is at it (estimate). */
const PARKED = 20_000;
/** Number of the stand of 1913 a car at (x, z) stands on. */
export const standNear = (x: number, z: number): number => { const row = Math.abs(x - standAt(0).x) < 0.2 ? 0 : 1; return row * A.perRow + Math.round((standAt(row * A.perRow).z - z) / (A.pitchFt * FT)); };
export const hash = (n: number): number => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const RAD = Math.PI / 180;
/** Pose in the parts' axes: X ahead, Y left, Z up (in); turns about X, Y, Z (deg, applied X, then Y, then Z). */
export function pose(X = 0, Y = 0, Z = 0, rx = 0, ry = 0, rz = 0): THREE.Matrix4 {
  return new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(ry * RAD, rz * RAD, rx * RAD, "YXZ")).setPosition(Y * IN, Z * IN, X * IN);
}
const at = (x: number, y: number, z: number, h: number): THREE.Matrix4 => new THREE.Matrix4().makeRotationY(h).setPosition(x, y, z);
export type Item = [part: string, m: THREE.Matrix4];

/** Component ids of 1913 and part names of 1914 stocks to one vocabulary. */
export function componentOf(part: string): string {
  const p = part.toLowerCase();
  if (/front/.test(p)) return "front_axle";
  if (/rear/.test(p)) return "rear_axle";
  for (const k of ["frame", "wheel", "motor", "dash", "radiator", "tank", "muffler", "small", "fluid"]) if (p.includes(k)) return k === "wheel" ? "wheels" : k === "small" ? "small_parts" : k === "fluid" ? "fluids" : k;
  return p;
}
const GROUPS_OF: Record<string, string[]> = { front_axle: ["front_axle"], rear_axle: ["rear_axle"], frame: ["frame", "brackets", "springs"], motor: ["motor"], dash: ["dash"], radiator: ["radiator"], tank: ["tank"], muffler: ["muffler"] };

/** What comes with a part from the first on: its hoses hang on the radiator. Not the tank's feed pipe: it is 0.9 m long and would lie in the kit of the next stand. */
const WITH: Record<string, string[]> = { radiator: ["hoses"] };
export class Loads {
  constructor(readonly parts: Map<string, Part>) {}
  private rests = new Map<string, { m: THREE.Matrix4; h: number }>();
  private cache = new Map<string, Item[]>();
  /** Groups turned as given, lowest point on z = 0 and centred over the origin; h = height (in). */
  rest(groups: string[], rx = 0, ry = 0, rz = 0): { m: THREE.Matrix4; h: number } {
    const key = `${groups}|${rx}|${ry}|${rz}`;
    let r = this.rests.get(key);
    if (r) return r;
    const R = pose(0, 0, 0, rx, ry, rz), b = new THREE.Box3(), v = V();
    for (const g of groups) { const p = this.parts.get(g)!.lods[2].getAttribute("position"); for (let i = 0; i < p.count; i++) b.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(R)); }
    const c = b.getCenter(V());
    r = { m: new THREE.Matrix4().makeTranslation(-c.x, -b.min.y, -c.z).multiply(R), h: (b.max.y - b.min.y) / IN };
    this.rests.set(key, r);
    return r;
  }
  private group(groups: string[], p: THREE.Matrix4, rx = 0, ry = 0, rz = 0): Item[] {
    const m = p.multiply(this.rest(groups, rx, ry, rz).m);
    return [...groups, ...(WITH[groups[0]] ?? [])].map((g) => [g, m]);
  }
  /**
   * Unit i of a component as it lies in its place. "kit": beside a stand; "truck": on the deck of a hand truck;
   * "floor": in a line-side stock, X along the aisle. Origin: middle of the footprint, on the surface.
   */
  unit(comp: string, i: number, where: "kit" | "truck" | "floor"): Item[] {
    const key = `${comp}|${i}|${where}`;
    let q = this.cache.get(key);
    if (!q) this.cache.set(key, (q = this.make(comp, i, where)));
    return q;
  }
  private make(comp: string, i: number, where: string): Item[] {
    const j = (k: number, a: number) => (hash(i * 7.7 + k + comp.length) - 0.5) * 2 * a, kit = where === "kit", truck = where === "truck";
    switch (comp) {
      case "front_axle":
        if (kit) return this.group(["front_axle"], pose(0, 0, 0, 0, 0, 6));
        return truck ? this.group(["front_axle"], pose(j(1, 1.5), i % 2 ? 4 : -4, i * 4.4, 0, 0, (i % 2 ? 90 : -90) + j(2, 1.5)))
          : this.group(["front_axle"], pose((i % 2 ? 6 : -6) + j(1, 1), j(3, 1.5), 3.5 + i * 4.4, 0, 0, (i % 2 ? 180 : 0) + j(2, 1.5)));
      case "rear_axle": return this.group(["rear_axle"], pose(kit ? 0 : (i % 2 ? 6 : -6) + j(1, 1), j(2, 1), (where === "floor" ? 3.5 : 0) + (kit ? 0 : i * 6.4), 0, 0, (i % 2 ? 180 : 0) + (kit ? -4 : j(3, 1.2))));
      case "frame": return this.group(GROUPS_OF.frame, pose(truck ? 20 : 0, j(1, 0.6), i * 7.2, 0, 0, j(2, 1)));
      case "wheels": {
        const out: Item[] = [];
        // beside a stand they stand on their treads, as they were set down: a wheel is rolled to its hub (core/wheelsA.ts)
        // a spoke lies level, for by two spokes he lifts it (handling.ts)
        if (kit) { AT_CAR.forEach((at, k) => { const w = wheelInKit(at, i), t = 0.05 * (hash(i * 5.3 + k) - 0.5); out.push([k < 2 ? "wheel_f" : "wheel_r", new THREE.Matrix4().makeTranslation(w.l - KIT_AT.wheels[1], WHEEL.r * Math.cos(t), w.a - KIT_AT.wheels[0]).multiply(O.makeRotationY(w.turn)).multiply(O.makeRotationZ(t)).multiply(O.makeRotationX((Math.floor(hash(i * 3 + k) * 12) * Math.PI) / 6))]); }); return out; }
        for (let k = 0; k < 4; k++) {
          const w = i * 4 + k, g = k < 2 ? "wheel_f" : "wheel_r";
          { const row = w % 4, col = (w >> 2) % 2, tier = w >> 3; out.push([g, pose(col ? 15.6 : -15.4, -8.4 + row * 5.0, 15.2 + tier * 30.2, 0, 0, 0).multiply(pose(0, 0, 0, 0, hash(w) * 360, 0))]); }
        }
        return out;
      }
      case "motor": {
        // two on a truck stand crosswise; the cradle sits under pan and front bearing
        const p = truck ? pose(i ? 15.5 : -15.5, 0, 0, 0, 0, i ? 90 : -90) : pose(0, 0, 0, 0, 0, kit ? 5 : j(1, 3)), low = this.parts.get("motor")!.lods[2]; low.computeBoundingBox();
        return [["cradle", p.clone()], ["motor", p.clone().multiply(pose(-26, 0, 2.6 - low.boundingBox!.min.y / IN))]];
      }
      case "dash": return kit ? this.group(["dash"], pose(0, 0, 0, 0, 0, 1), 0, -43, 0) : truck ? this.group(["dash"], pose(i * 5.6 - 30, j(1, 0.6), 0, 0, 0, j(2, 1.2)), 0, -10, 0) // leaning against the handle
        : this.group(["dash"], pose(i * 5.2 - 30, j(1, 0.6), 0, 0, 0, j(2, 1.2)));
      case "radiator": return this.group(["radiator"], pose(kit ? 0 : (i - 3.5) * 6.2, j(1, 0.5), 0, 0, kit ? -4 : -3 + j(3, 1), kit ? 0 : j(2, 1.5)));
      case "tank": {
        if (kit) return this.group(["tank"], pose(0, 0, 0, 0, 0, 80));
        if (where === "floor") { const c = i % 4, r = (i >> 2) % 3, t = Math.floor(i / 12); return this.group(["tank"], pose((c - 1.5) * 12, (r - 1) * 12, t * 29.2), 90, 0, 0); } // on end, two high (R007)
        const row = i < 5 ? 0 : i < 9 ? 1 : 2, n = row ? i - (row === 1 ? 5 : 9) : i;
        return this.group(["tank"], pose((n - (4 - row) / 2) * 11, j(1, 1), row * 9.4));
      }
      case "muffler": return kit ? this.group(["muffler"], pose(0, 0, 0, 0, 0, KIT_TURN)) : this.group(["muffler"], pose(where === "floor" && i % 4 === 3 ? 0 /* the row he takes from lies as muffle.ts says */ : j(1, 2), ((i % 4) - 1.5) * 7.4, (where === "floor" ? 3.5 : 0) + (i >> 2) * 6.6, 0, 0, i % 2 ? 180 : 0));
      case "small_parts": {
        const out: Item[] = [["crate", kit ? pose(4, 0, 0, 0, 0, 78) : pose((i % 4 - 1.5) * 15, 0, (i >> 2) * 9.4, 0, 0, 90)]];
        if (kit) out.push(...this.group(["pans"], pose(-24, 0, 0, 0, 0, 70)), ["irons", pose(-46, 2, 0, 0, 0, 78)]);
        return out;
      }
      case "fluids": return kit ? [0, 1, 2].map((k) => ["can", pose([0, 12.5, 4][k], [0, 3, -13][k], 0, 0, 0, k * 130)] as Item) : [["can", pose((i % 4 - 1.5) * 13, i < 4 ? -6.6 : 6.6, 0, 0, 0, hash(i) * 360)]];
    }
    return [["crate", pose(0, 0, 0)]];
  }
}

const M = new THREE.Matrix4(), N = new THREE.Matrix4(), O = new THREE.Matrix4();
const TRUCK_WHEELS = [[23.6, 8.8], [23.6, -8.8], [-23.6, 8.8], [-23.6, -8.8]].map(([x, y]) => pose(x, y, 6.7));
const HORSE_X = -38;

export class Plant {
  private readonly roll = new Map<string, number>();
  private readonly odo = new Map<string, number>();
  private readonly fixed: Record<"1913" | "1914", [string, THREE.Matrix4][]>;
  private readonly tracks: number[] = [];
  /** Where each kit lay when it was last on the floor, for the way of its parts to the car. */
  readonly kitAt = new Map<string, THREE.Matrix4>();
  /** Is this place in the visitor's view? Set by Show. */
  sees?: Sees;
  /** The visitor's eye and the men in this picture, for `hidden`. */
  eye?: { x: number; y: number; z: number }; men: readonly ManPose[] = [];
  private readonly samples = new Map<string, THREE.Vector3[]>();
  /** Can these parts be laid down or taken away where they are drawn without being seen (D259)? Judged by points of the parts themselves: each is out of the visitor's view or behind a man who stands before it; nearer than 12 m all of them, and well behind him, farther off three quarters of them (measured at stand 35: no man ever covers a frame there by more than 82 % before the gang takes it up). */
  hidden(items: readonly (readonly [string, THREE.Matrix4])[], /** All of it at any distance: for a stock, which can wait for a better moment. */ whole = false): boolean {
    if (!this.sees) return true; const e = this.eye; let n = 0, open = 0, near = false; const v = new THREE.Vector3();
    for (const [part, m] of items) {
      let q = this.samples.get(part);
      if (!q) { q = []; const g = this.loads.parts.get(part)?.lods; if (!g) continue; const a = g[g.length - 1].getAttribute("position"), k = Math.max(1, Math.floor(a.count / 40)); for (let i = 0; i < a.count; i += k) q.push(new THREE.Vector3().fromBufferAttribute(a as THREE.BufferAttribute, i)); this.samples.set(part, q); }
      for (const p of q) {
        v.copy(p).applyMatrix4(m); n++; if (!this.sees(v.x, v.z, v.y)) continue; if (!e) return false;
        const dx = v.x - e.x, dz = v.z - e.z, L = Math.hypot(dx, dz), w = L < 12 ? 0.1 : 0.16; if (L < 12 || whole) near = true;
        if (!this.men.some((o) => { const a = ((o.x - e.x) * dx + (o.z - e.z) * dz) / L; return a > 0.5 && a < L - 0.2 && Math.abs((o.x - e.x) * dz - (o.z - e.z) * dx) / L < w && e.y + ((v.y - e.y) * a) / L < o.y + 1.45; })) { open++; if (near) return false; }
      }
    }
    return open <= (near ? 0 : 0.25 * n);
  }
  /** Parts of the kits that lie on the floor, and those a gang takes hold of now. */
  private readonly laid = new Set<string>();
  private readonly wanted = new Set<string>();
  private running = false;
  /** 1913: stands and horses that are under their car, or under the place of the next one. */
  private readonly under = new Map<string, boolean>();
  /** 1913: the car that stands or stood last on each stand. */
  private readonly last = new Map<number, number>();
  readonly supply: Supply;
  constructor(readonly loads: Loads, private readonly put: Put) {
    this.supply = new Supply(loads, put, (items) => this.hidden(items, true));
    this.fixed = { "1913": [], "1914": this.lines() };
  }
  forget(): void { this.supply.forget(); this.odo.clear(); this.roll.clear(); this.kitAt.clear(); this.laid.clear(); this.shown.clear(); this.taken.clear(); this.left.clear(); this.stood.clear(); this.under.clear(); this.last.clear(); this.parked = []; this.running = false; for (const h of this.hoists) { h.id = -1; h.r = -1; h.floor = []; h.next = -1; h.at = 0; } }
  /** Units drawn of a stock at which nobody of the simulation is seen to lay down or to take away (axles, mufflers): it changes, unit by unit from the top, only where the visitor does not see it. */
  private readonly shown = new Map<string, number>();
  private shelf(key: string, want: number, fast: boolean, at: (i: number) => (readonly [string, THREE.Matrix4])[]): number {
    let n = this.shown.get(key) ?? want; if (fast) n = want;
    while (n < want && this.hidden(at(n), true)) n++; while (n > want && this.hidden(at(n - 1), true)) n--;
    this.shown.set(key, n); return n;
  }
  /** Mufflers of 1914 that are gone from the row of the pile next to the man, by pile (its x, to the metre) and layer (muffle.ts). Nobody of the simulation is seen to bring new ones: they lie there again when the visitor does not see the place. */
  private readonly taken = new Set<string>();
  /** The man at x lifts the one of this layer. Were others above it still missing from the last round, they stay so. */
  takeMuffler(x: number, layer: number): void { if (layer === 2) for (const k of [...this.taken]) if (k.startsWith(`${this.pileOf(x)}/`)) this.taken.delete(k); this.taken.add(`${this.pileOf(x)}/${layer}`); }
  private pileOf(x: number): number { return Math.round(Math.min(...B.lineX.map((l) => Math.abs(l - 1.75 - x) < 1.2 ? l : 999)) * 10); }
  /** Since when each truck stands (ms). */
  private readonly stood = new Map<string, number>();
  /** The trucks of the last picture. */
  private parked: { id: string; component: string; x: number; z: number }[] = [];
  /** 1913: cans, crates, irons and pans have no hands that take them up either: they lie on until the visitor does not see the place, or until the next ones come there. */
  private readonly left = new Map<string, { items: [string, THREE.Matrix4][]; seed: number }>();
  private items(list: Item[], base: THREE.Matrix4, key: string, seed: number): void {
    list.forEach(([part, m], k) => this.put(part, `${key}/${k}`, N.multiplyMatrices(base, m), hash(seed + k * 3.3)));
  }

  // ------------------------------------------------------------------ 1913
  year1913(f: StageFrame, block: WalkBlocker[]): void {
    const on = new Map<number, CarPose>(), quick = f.dt * f.speed > 1 || !this.running;
    for (const c of f.cars) if (c.stage !== "driven_off") on.set(Math.round(c.x * 10) * 100000 + Math.round(-c.z * 10), c);
    for (let i = 0; i < A.perRow * A.rows.length; i++) {
      const s = standAt(i), h = standHeading(s.row), c = on.get(Math.round(s.x * 10) * 100000 + Math.round(-s.z * 10));
      M.makeRotationY(h).setPosition(s.x, 0, s.z);
      const wheels = !!c && (c.stage === "wheels" || c.stage === "components" || !!c.fitted?.includes("wheels"));
      const j = (k: number, a: number) => (hash(i * 13.1 + k) - 0.5) * 2 * a;
      // short stands under the axles and the tall horse under the frame until the wheels are on. Nobody of the simulation takes them away or brings them back: each goes and comes while the visitor does not see it (F184), at the latest when the car is pushed out, or it rolled over them (F177), and when the next axles come
      if (c) this.last.set(i, c.id); const leaves = f.cars.some((q) => q.id === this.last.get(i) && q.stage === "driven_off" && Math.hypot(q.x - s.x, q.z - s.z) < 3.6), bears = !!c && !wheels && (c.stage !== null || !!c.fitted?.length);
      const stays = (key: string, part: string, m: THREE.Matrix4): boolean => {
        const want = !wheels && !leaves; let on = this.under.get(key) ?? want; if (on !== want && (quick || this.hidden([[part, m]], true))) on = want;
        if (on !== want && (leaves || bears)) { on = want; this.stared++; } this.under.set(key, on); return on;
      };
      for (let k = 0; k < 4; k++) {
        const front = k < 2, side = k % 2 ? 1 : -1;
        const p = pose((front ? 50 : -50) + j(k, 0.4), side * (front ? 15.5 : 18) + j(k + 3, 0.7), front ? -0.05 : 0.95, 0, 0, j(k + 5, 4));
        N.multiplyMatrices(M, p); if (stays(`stand/${i}/${k}`, "axle_stand", N)) this.put("axle_stand", i * 8 + k, N, hash(i * 8 + k));
      }
      // the tray lies under the middle of the car, along it: beside the car a man stands or walks on every spot sooner or later (estimate, no source)
      if (hash(i + 0.77) > 0.25) this.put("tools", i, N.multiplyMatrices(M, pose(8 + j(30, 7), j(32, 2), 0, 0, 0, j(33, 6))), hash(i + 0.6));
      N.multiplyMatrices(M, pose(HORSE_X + j(20, 0.8), j(21, 0.8), 0, 0, 0, j(22, 2))); if (stays(`horse/${i}`, "horse", N)) this.put("horse", i, N, hash(i + 0.3));
    }
    const fast = f.dt * f.speed > 1 || !this.running, dock = new Map(f.piles.filter((p) => p.id.startsWith("dock.")).map((p) => [componentOf(p.part), Math.round(p.count / 3)]));
    for (const t of f.trucks) {
      // a parked truck that is sent out gets another number (core/choreoA.ts): what lies on it stays on it
      if (!this.shown.has(t.id)) { const o = this.parked.find((q) => q.component === t.component && Math.hypot(q.x - t.x, q.z - t.z) < 0.3), n = o && this.shown.get(o.id); if (n !== undefined) this.shown.set(t.id, n); }
      if (t.rolled || !this.stood.has(t.id)) this.stood.set(t.id, f.t);
      const r = (this.roll.get(t.id) ?? 0) + t.rolled / (6.7 * IN); this.roll.set(t.id, r);
      const base = at(t.x, t.y, t.z, t.heading), comp = componentOf(t.component), seed = hash(t.id.length + r * 0 + Number(/(\d+)$/.exec(t.id)?.[1] ?? 0));
      this.put("truck", t.id, base, seed);
      TRUCK_WHEELS.forEach((w, k) => this.put("truck_wheel", `${t.id}/${k}`, N.multiplyMatrices(base, w).multiply(O.makeRotationX(r + k)), seed));
      if (comp === "wheels") this.put("truck_rack", t.id, base, seed);
      O.copy(base).multiply(pose(0, 0, 17)); const deck = O.clone();
      // the simulation says how many are on it, not who loads and unloads: a part goes on or off while the visitor does not see it; a truck that sets out has its load
      const full = t.load || (t.z > wz(A.crossBackY) && f.t - (this.stood.get(t.id) ?? f.t) > PARKED && !f.men.some((m) => Math.hypot(m.x - t.x, m.z - t.z) < 1.6) ? dock.get(comp) ?? 0 : 0), n = this.shelf(t.id, full, fast || (!!t.rolled && (this.shown.get(t.id) ?? 0) < t.load), (i) => this.loads.unit(comp, i, "truck").map(([part, m]) => [part, new THREE.Matrix4().multiplyMatrices(deck, m)] as const));
      for (let i = 0; i < n; i++) this.items(this.loads.unit(comp, i, "truck"), deck, `${t.id}/${i}`, i + seed * 50);
      block.push({ minX: t.x - 0.45, maxX: t.x + 0.45, minZ: t.z - 0.95, maxZ: t.z + 0.95 });
    }
    this.parked = f.trucks.map(({ id, component, x, z }) => ({ id, component, x, z })); for (const k of this.shown.keys()) if (k.startsWith("truck.") && !f.trucks.some((t) => t.id === k)) { this.shown.delete(k); this.stood.delete(k); }
    const here = new Set(f.piles.map((p) => p.id)); for (const k of this.laid) if (!here.has(k)) this.laid.delete(k);
    this.wanted.clear(); for (const m of f.men) if (m.handling && isCrewed(m.handling.part) && m.handling.carId !== null) { const c = f.cars.find((q) => q.id === m.handling!.carId); if (c) this.wanted.add(`kit.${standNear(c.x, c.z)}.${m.handling.part}`); }
    const gone = new Set<string>(); for (const m of f.men) if (m.handling?.part.startsWith("wheel_") && m.handling.carId !== null) { const c = f.cars.find((q) => q.id === m.handling!.carId); if (c) { const k = `kit.${standNear(c.x, c.z)}.wheels`; this.wanted.add(k); if (m.handling.phase !== "reach" && m.handling.phase !== "grip") gone.add(`${k}.${m.handling.at}`); } }
    for (const c of on.values()) for (const w of c.fitted ?? []) if (w.startsWith("wheel_")) gone.add(`kit.${standNear(c.x, c.z)}.wheels.${w.slice(6)}`);
    const there = new Set<string>();
    for (const p of f.piles) {
      const comp = componentOf(p.part);
      if (p.id.startsWith("dock.")) {
        const base = at(p.x, 0, p.z, EAST), n = Math.round(p.count / 3);
        for (const y of [-20, 20]) this.put("bearer", `${p.id}/b${y}`, N.multiplyMatrices(base, pose(y, 0, 0)), hash(y));
        const up = O.copy(base).multiply(pose(0, 0, 3.5)).clone();
        for (let i = 0; i < n; i++) this.items(this.loads.unit(comp, i, "truck"), up, `${p.id}/${i}`, i);
      } else {
        const i = Number(p.id.split(".")[1]), spot = standAt(i), own = { ...spot, y: 0, heading: standHeading(spot.row) }, [px, pz] = isCrewed(comp) ? local(own.x, own.z, own.heading, ...pileAt(comp, own)) : [p.x, p.z];
        const base = at(px, 0, pz, isCrewed(comp) || comp === "wheels" ? own.heading : p.heading + (comp === "dash" ? 0 : (hash(p.x * 3 + p.z) - 0.5) * 0.1)); // what is lifted by a table of grips lies where the grips are (crew.ts, kit.ts)
        this.kitAt.set(p.id, base);
        // the simulation has nobody who takes a part from the truck and lays it down: it lies there as soon as the visitor does not look at the place or men stand before it, at the latest when somebody reaches for it
        if (!this.laid.has(p.id) && f.dt * f.speed > 0 && f.dt * f.speed < 1 && this.running && !this.wanted.has(p.id) && !this.hidden(this.loads.unit(comp, 0, "kit").map(([part, m]) => [part, new THREE.Matrix4().multiplyMatrices(base, m)] as const))) continue;
        this.laid.add(p.id);
        if (comp === "wheels") { // each has its number and keeps it when others are taken; the one that is rolled away goes on as it stood
          this.loads.unit(comp, i, "kit").forEach(([part, m], k) => { if (gone.has(`${p.id}.${AT_CAR[k]}`)) return; const w = new THREE.Matrix4().multiplyMatrices(base, m); this.put(part, `${p.id}/${k}`, w, hash(p.z + k)); this.rowWheels.push(w); }); continue;
        }
        const seed = hash(p.z) * 100; this.items(this.loads.unit(comp, 0, "kit"), base, p.id, seed); if (comp === "small_parts" || comp === "fluids") { this.left.set(p.id, { items: this.loads.unit(comp, 0, "kit").map(([part, m]) => [part, new THREE.Matrix4().multiplyMatrices(base, m)]), seed }); there.add(p.id); }
      }
    }
    for (const [k, q] of this.left) if (!there.has(k)) { if (fast || this.hidden(q.items, true)) this.left.delete(k); else q.items.forEach(([part, m], i) => this.put(part, `${k}/${i}`, m, hash(q.seed + i * 3.3))); }
    this.running = true;
  }

  // ------------------------------------------------------------------ 1914
  private lines(): [string, THREE.Matrix4][] {
    const out: [string, THREE.Matrix4][] = [], BAY = 96 * IN, z = (s: number) => B.southZ - s;
    B.lineX.forEach((x, l) => {
      const rail = B.railTop[l] > 0.65 ? "rail_hi" : "rail_lo", low = B.railTop[l] / IN - 26.75;
      for (let k = 0; k < 44; k++) out.push([rail, at(x, 0, z(B.chainEndM - (k + 1) * BAY), NORTH)]);
      const y0 = this.chainY(l) - 20.15 * IN;
      out.push(["idler", at(x, y0 + 12.42 * IN, z(B.chainEndM - 41 * BAY), NORTH)], ["drive", at(x, low * IN, z(B.chainEndM), NORTH)]);
      // rollers from rail height down to the floor, under the wheels
      for (let k = 0; k < 3; k++) {
        const a = B.chainEndM + 0.45 + k * BAY, y = (s: number) => runOut(l, s) - 6.0 * IN;
        const p = Math.atan2(y(a + BAY) - y(a), BAY);
        out.push(["starter", at(x, y(a), z(a), NORTH).multiply(new THREE.Matrix4().makeRotationX(-p))]);
        if (y(a) > 0.08) for (const q of [0.4, 1.9]) out.push(["bearer", at(x, y(a + q) - 3.6 * IN, z(a + q), NORTH)]);
      }
      const st = ZONES[44].mid;
      out.push(["friction_frame", at(x, 0, z(STARTER_S), NORTH)]);
      out.push(["hood", at(x, 0, z(st - 0.35), NORTH)]);
    });
    out.push(...Supply.fixed()); // platforms over the lines and slides for tanks (op 8), dashes (op 18) and radiators (op 38)
    // five crosswise runways for the motor hoists (plan of April 1914: five tracks over the lines)
    for (let k = 0; k < 5; k++) {
      const s = ZONES[10].startM + DROP.middle + 26.7 * IN + (k - 2) * 54 * IN; this.tracks.push(s); // over the middle of the way on which the motor is seated
      for (const d of [-13.7, 13.7]) for (let q = 0; q < 4; q++) out.push(["hoist_beam", at(249.2 - 4 * 120 * IN + q * 120 * IN, 129.5 * IN, z(s + d * IN), EAST)]);
    }
    // frame lines (operations 1 and 2) with their presses
    for (const t of SIDE_ENDS) {
      for (let k = 0; k < t.count; k++) out.push(["side_rail", at(t.x, 0, t.from + k * t.pitch, 0)]);
      const q = polylineAt(CHASSIS_LAYOUT.transports.find((o) => o.id === t.id)!.path, 0.12); for (const s of [1, -1]) out.push(["press", at(wx(q.X) + s * 1.05, 0, wz(q.Y), s > 0 ? -Math.PI / 2 : Math.PI / 2)]);
    }
    // tools along the lines, half under the rail and clear of the feet of the men who go along (they walked through them at 0.66 m); none where the two men at the hoist go up to the line
    for (const [l, x] of B.lineX.entries()) for (let s = 3; s < B.chainEndM - 2; s += 2.04 * 1.5) { const q = s * 3.7 + l * 11, side = hash(q) > 0.5 ? 1 : -1; if (hash(q + 2) > 0.3 && Math.abs(s + hash(q + 4) - ZONES[10].mid) > 2.5) out.push(["tools", at(x + side * (0.44 + 0.04 * hash(q + 3)), 0, B.southZ - s - hash(q + 4), hash(q + 5) * 0.3 - 0.15)]); }
    // small parts for the fitters: racks, benches and bundles on the column rows, clear of the men (estimate)
    const kinds = ["bin_rack", "bench", "rods", "bin_rack", "barrel", "bench"];
    for (let i = 0; i + 1 < COLUMN_Z.length; i++) {
      const c = (COLUMN_Z[i] + COLUMN_Z[i + 1]) / 2, s = B.southZ - c;
      if (s < 4 || s > B.chainEndM - 3) continue;
      const near = [8, 10, 18, 19, 33, 38].some((o) => Math.abs(s - ZONES[o].mid) < (o === 38 ? 5 : 3.6));
      out.push([kinds[i % 6], at(COLUMN_X[1] + 0.2, 0, c + 0.4 * hash(i), i % 2 ? 0.02 : NORTH + 0.03)], [kinds[(i + 2) % 6], at(COLUMN_X[1] + 0.1, 0, c - 1.9 + 0.3 * hash(i + 5), NORTH - 0.02)]);
      if (!near) out.push([kinds[(i + 3) % 6], at(COLUMN_X[0] + 0.52 /* the men of line 3 wait at +0 to +0.2: three of them stood in a bench (F176) */, 0, c + 0.3, NORTH)]);
    }
    return out;
  }
  /** Height of the chain's roller centres: the trough hangs 6.6 in under the rail. */
  private chainY(l: number): number { return B.railTop[l] - 6.6 * IN; }

  year1914(f: StageFrame, block: WalkBlocker[]): void {
    this.fixed["1914"].forEach(([part, m], i) => this.put(part, i, m, hash(i * 1.37)));
    const z = (s: number) => B.southZ - s, BAY = 96 * IN, two = 8 * IN;
    if (!f.paused) this.drive = (this.drive - Math.min(0.5, f.dt * f.speed) * 9 * 15 / 5.75) % (Math.PI * 2); // the starting drive runs all day from the line shaft, against the tyre (15 in) that rests on it
    B.lineX.forEach((x, l) => {
      const c = f.chains.find((q) => q.transport.endsWith(`line${l + 1}`)), odo = c?.odometer ?? 0, was = this.odo.get(`${l}`) ?? odo, d = odo - was; this.odo.set(`${l}`, odo);
      const y = this.chainY(l), u = ((odo % two) + two) % two, a0 = B.chainEndM - 41 * BAY, still = Math.abs(d) > 0.5;
      for (let k = 0; k < 41; k++) {
        const s = a0 + k * BAY;
        this.put("chain", l * 200 + k, at(x, y, z(s + u), NORTH), hash(k), 1, at(x, y, z(s + u - (still ? 0 : d)), NORTH));
        if (Math.abs(z(s) - this.eyeZ) < 30) this.put("chain", l * 200 + 100 + k, at(x, y - 15.45 * IN, z(s + two - u), NORTH), hash(k + 50), 1, at(x, y - 15.45 * IN, z(s + two - u + (still ? 0 : d)), NORTH));
      }
      const turn = (odo * Math.PI) / 6 / (4 * IN) + Math.PI / 12;
      for (const [k, s] of [[0, a0], [1, B.chainEndM]] as const) this.put("sprocket", l * 2 + k, at(x, y - 7.73 * IN, z(s), NORTH).multiply(O.makeRotationX(turn % (Math.PI * 2))), hash(l + k), 1);
      const spin = this.drive;
      for (const side of [1, -1]) this.put("friction", l * 2 + (side > 0 ? 1 : 0), at(x + side * 28 * IN, B.railTop[l] + 0.03 - 0.381 - 5.75 * IN, z(STARTER_S), NORTH).multiply(O.makeRotationX(spin % (Math.PI * 2))), 0.4);
      block.push({ minX: x - 0.48, maxX: x + 0.48, minZ: z(B.starterM), maxZ: z(-6) }, { minX: x + 0.9, maxX: x + 1.25, minZ: z(B.chainEndM + 0.45), maxZ: z(B.chainEndM - 0.45) });
    });
    for (const c of f.cars) {
      const l = B.lineX.findIndex((x) => Math.abs(x - c.x) < 0.05), s = B.southZ - c.z;
      if (l < 0 || c.y < 0.15 || c.y > B.railTop[l] + 0.03 - 0.381 + 0.05 /* over the rails in men's hands */) continue;
      const bare = c.stage === null || c.stage === "brackets" || c.stage === "springs";
      M.makeRotationY(NORTH).setPosition(c.x, B.railTop[l], c.z);
      if (bare && !(c.work && /op0?3\b/.test(c.work.op) && c.work.progress > 0.5)) for (const e of [34, -34]) this.put("saddle", c.id * 2 + (e > 0 ? 1 : 0), N.multiplyMatrices(M, pose(e, 0, 0)), hash(c.id + e));
      if (s > 1.6 && s < B.chainEndM + 1.2) this.put("dog", c.id, N.multiplyMatrices(M, pose(-57.4, 0, -6.6)), hash(c.id));
    }
    for (const p of f.piles) this.stock(p, f, block);
  }

  private clear(x: number, z: number, hx: number, hz: number): boolean {
    return !COLUMN_X.some((c) => Math.abs(c - x) < COLUMN_HALF + hx) || !COLUMN_Z.some((c) => Math.abs(c - z) < COLUMN_HALF + hz);
  }
  private stock(p: PilePose, f: StageFrame, block: WalkBlocker[]): void {
    const comp = componentOf(p.part), n = p.count, key = p.id;
    const along = (s: number, x = 0, y = 0) => at(p.x + x, y, p.z - s, NORTH);
    const box = (hx: number, s0: number, s1: number) => block.push({ minX: p.x - hx, maxX: p.x + hx, minZ: p.z - s1, maxZ: p.z - s0 });
    const unit = (i: number, base: THREE.Matrix4, k = i, as: "floor" | "truck" = "floor") => this.items(this.loads.unit(comp, k, as), base, `${key}/${i}`, i + hash(p.x) * 90);
    // nobody of the simulation brings these or takes one off, so the stack changes only while the visitor does not see that place (F116: ten mufflers came at once before his eyes)
    const stack = (base: THREE.Matrix4): number => this.shelf(key, n, f.dt * f.speed > 2, (i) => this.loads.unit(comp, i, "floor").map(([part, m]) => [part, new THREE.Matrix4().multiplyMatrices(base, m)] as const));
    switch (comp) {
      case "front_axle": case "rear_axle": {
        const base = along(0); for (const e of [-14, 14]) this.put("bearer", `${key}/b${e}`, N.multiplyMatrices(base, pose(e, 0, 0)), hash(e + p.x));
        for (let i = 0, m = stack(base); i < m; i++) unit(i, base);
        box(0.55, -0.7, 0.7); break;
      }
      case "tank": case "dash": case "radiator": this.supply.stock(comp, p, f, block); break;
      case "muffler": {
        const base = along(0); for (const e of [-20, 20]) this.put("bearer", `${key}/b${e}`, N.multiplyMatrices(base, pose(e, 0, 0)).multiply(new THREE.Matrix4().makeScale(0.55, 1, 1)), hash(e));
        const own = this.pileOf(p.x), at3 = (i: number) => this.loads.unit(comp, i, "floor").map(([part, m]) => [part, new THREE.Matrix4().multiplyMatrices(base, m)] as [string, THREE.Matrix4]);
        for (let i = 0, m = Math.min(15, stack(base)); i < m; i++) if (i % 4 !== 3) unit(i, base);
        for (const l of [0, 1, 2]) { const i = pieceOf(l), k = `${own}/${l}`; if (this.taken.has(k) && (f.dt * f.speed > 2 || (!this.taken.has(`${own}/${l - 1}`) && this.hidden(at3(i), true)))) this.taken.delete(k); if (!this.taken.has(k)) unit(i, base); }
        box(0.4, -0.8, 0.8); break;
      }
      case "wheels": case "wheel": this.row(p, block); break;
      case "motor": this.motors(p, f, block); break;
      default: for (let i = 0; i < Math.min(n, 12); i++) unit(i, along(0), i, "truck");
    }
  }

  /** Wheels stand on their treads in a row beside the line, hub behind hub, as in R013 (S001 p.146); the southernmost goes next. `p.z`: south end of a full row. */
  private row(p: PilePose, block: WalkBlocker[]): void {
    const wall = p.id.endsWith(".east"), n = Math.min(p.count, wall ? 6 : ROW_FULL);
    // front and rear wheels stand in the order in which they are fetched: two men share a row between two lines (front, front, rear, rear), one has the others for himself
    const part = (k: number) => (/\.row(12|23)$/.test(p.id) ? k % 4 > 1 : k % 2 === 1) ? "wheel_f" : "wheel_r";
    for (let i = 0; i < p.count; i++) {
      const k = p.count - 1 - i, spin = hash(k * 3.1 + p.x) * 6.28, on = wall ? k < n : i < n; // counted from the north, a wheel keeps its number when others go
      // against the wall one behind the other, leaning; in the row upright, as men set them down: not quite in line, not quite straight; more of them lie in stacks behind the row
      const e = rowPlace(p.x, p.z, p.count, i), tip = on && !wall ? 0.07 * (hash(k * 2.3 + p.x) - 0.5) : 0, q = wall ? k - n : i - n, m = !on ? at(p.x + 0.02 * (hash(k) - 0.5), 0.055 + 0.11 * (q % 7), p.z - ROW_FULL * ROW_PITCH - 0.85 - 0.84 * Math.floor(q / 7), NORTH).multiply(O.makeRotationZ(Math.PI / 2))
        : wall ? at(p.x + 0.14, 0.375, p.z - 0.4 - 0.8 * k, NORTH).multiply(O.makeRotationZ(-0.16)) : at(e.x, WHEEL.r * Math.cos(tip), e.z, -Math.PI / 2 + 0.12 * (hash(k * 5.3 + p.x) - 0.5)).multiply(O.makeRotationZ(tip));
      this.put(part(k), `${p.id}/${k}`, m.multiply(O.makeRotationX(spin)), hash(k + p.x));
      if (on && !wall) this.rowWheels.push(m.clone());
    }
    if (n && !wall) block.push({ minX: p.x - 0.4, maxX: p.x + 0.4, minZ: rowPlace(p.x, p.z, p.count, n - 1).z - 0.1, maxZ: rowPlace(p.x, p.z, p.count, 0).z + 0.1 });
    if (p.count > n) block.push({ minX: p.x - 0.42, maxX: p.x + 0.42, minZ: p.z - ROW_FULL * ROW_PITCH - 0.85 - 0.84 * Math.ceil((p.count - n) / 7), maxZ: p.z - ROW_FULL * ROW_PITCH - 0.4 });
  }
  /** Where the wheels of the rows stand in this frame, and how each is turned: the one that is rolled away goes on from there. */
  rowWheels: THREE.Matrix4[] = [];

  /** Motor stock under the runways and the hoist of this line, driven by operation 10. */
  private motors(p: PilePose, f: StageFrame, block: WalkBlocker[]): void {
    const l = B.lineX.reduce((b, x, i) => (Math.abs(x - p.x - 1.8) < Math.abs(B.lineX[b] - p.x - 1.8) ? i : b), 0), x = B.lineX[l], y0 = (B.railTop[l] + 0.03 - 0.381);
    const car = f.cars.find((c) => Math.abs(c.x - x) < 0.05 && c.work && /op10\b/.test(c.work.op)), C = 26.7 * IN;
    // The clock of the drop is the way the car has gone in its zone (hoist.ts): men and motor go by the same one. From the unhooking on, seconds.
    // The runways lie across the lines (S001 p.144 plate), so the hoist cannot follow the car: the motor hangs plumb over the place
    // where the car will be, and only the last 14 cm of the car's way are used to seat it.
    const st = this.hoists[l], step = f.paused ? 0 : f.dt * f.speed, near = f.cars.find((c) => { if (Math.abs(c.x - x) > 0.05) return false; const a = dropAt(c); return a >= 0 && a < DROP.unhook; });
    if (near && st.id !== near.id) Object.assign(st, { id: near.id, a: 0, r: -1 });
    else if (!near) { // after a cut or a jump of the clock the operation can be half done: the motor is in this car already, and the hoist did not see it go in
      const past = f.cars.find((c) => Math.abs(c.x - x) < 0.05 && dropAt(c) >= DROP.unhook && dropAt(c) < ZONES[10].endM - ZONES[10].startM && !groupsOf(f.year, c.stage, c.fitted).has("motor"));
      if (past && st.id !== past.id) Object.assign(st, { id: past.id, a: DROP.unhook, r: BACK.end });
    }
    const mine = f.cars.find((c) => c.id === st.id);
    if (st.id >= 0 && st.r < 0) { if (mine && near === mine) st.a = dropAt(mine); else st.r = step > 2 ? BACK.end : 0; }
    else if (st.id >= 0) st.r = step > 2 ? BACK.end : Math.min(BACK.end, st.r + step);
    const row0 = 2, // the middle runway: over the middle of the zone
       slots: [number, number][] = [], lead = hoistSpot(0, { x, y: 0, z: B.southZ - ZONES[10].startM, heading: NORTH }, 0),
       leads = (px: number, s: number): boolean => Math.abs(px - lead.x) < 0.48 && Math.abs(B.southZ - s - 0.1 - lead.z) < 0.9; // where the man stands who leads the hanging motor over, none lies on the floor (line 2)
    for (const r of [0, 1, -1, 2, -2, 3, -3, 4, -4]) for (const c of [0.31, -0.33]) { const s = this.tracks[row0 + r]; if (s !== undefined && this.clear(p.x + c, B.southZ - s, 0.24, 0.5) && !leads(p.x + c, s)) slots.push([p.x + c, s]); }
    // line 2 has a pier and the leading man in the way: the rest of a full stock stands beyond the outer runways where nobody passes, else a motor that has no place comes out of nothing when the hoist takes the next one
    for (const [r, c] of [[4, 0.31], [-3, -0.33], [-3, 0.31]]) if (slots.length < p.capacity) slots.push([p.x + c, this.tracks[row0] + r * 54 * IN]);
    // one motor hangs ready in the slings, except while the hoist is away with the one that goes in now; the others lie on the floor and stay
    // where they lie (F69: before, the next one slid over the floor on its stand until it was under the hoist). The hoist takes the one under its own
    // runway. A gap is filled, there or in the rest of the stock, only while nobody sees it: out of the visitor's view or behind men
    const own = slots.filter((q) => q[1] === slots[0][1]).length;
    const busy = st.id >= 0 && st.r < BACK.end, away = busy && st.r < BACK.home, onFloor = !busy || st.r >= BACK.down ? p.count - 1 : p.count, mb = this.parts();
    if (step > 2 || !busy || st.r >= BACK.down) { if (st.next >= 0) { st.floor = st.floor.filter((k) => k !== st.next); st.at = st.next; } st.next = -1; }
    const lies = (k: number): [string, THREE.Matrix4][] => this.loads.unit("motor", 0, "floor").map(([n, m]) => [n, at(slots[k][0], 0, B.southZ - slots[k][1] + 0.018, NORTH).multiply(m)]);
    const fresh = step > 2 || !st.known, unseen = (k: number): boolean => fresh || this.hidden(lies(k), true), free = (k: number): boolean => !st.floor.includes(k) && (k !== st.at || !busy); st.known = true; // the place under the hanging motor is free again once it hangs
    // the level falls one picture before the hoist is seen to be at work: one too many for that long, none goes before the visitor's eyes
    for (const k of [...st.floor].sort((a, b) => b - a)) if (st.floor.length > Math.max(0, onFloor) && k !== st.next && unseen(k)) st.floor.splice(st.floor.indexOf(k), 1);
    for (let k = 0; k < slots.length && st.floor.length < onFloor; k++) if (free(k) && unseen(k)) st.floor.push(k);
    for (let k = 0; k < own; k++) { const m = Math.max(...st.floor); if (m >= own && free(k) && unseen(k) && unseen(m)) st.floor[st.floor.indexOf(m)] = k; }
    if (busy && st.r < BACK.down && st.next < 0 && (st.r >= 0 || st.a > DROP.across + 0.01) && (st.floor.length || p.count > 0)) {
      if (!st.floor.length) { st.floor.push(0); this.stared++; }
      st.next = Math.min(...st.floor);
      if (st.next >= own) { const k = st.next; st.next = 0; st.floor[st.floor.indexOf(k)] = 0; this.stared++; } // somebody has had his eyes on the place for the whole time from car to car: it is suddenly there. Counted, named in facts_core.md
    }
    const goal = st.next >= 0 ? st.next : st.at, ready = x - DROP.from, /* where the next one hangs: as far from the line as hoist.ts takes it over, not over the pile, which stands 23 cm farther off at line 2 */ [fx, hs] = slots[st.r >= 0 ? goal : 0], hx = st.r >= 0 ? fx : ready, LIFT = y0 + DROP.lift + 0.018; // hangs as high as hoist.ts takes it over
    for (const k of st.floor) this.items(this.loads.unit("motor", 0, "floor"), at(slots[k][0], 0, B.southZ - slots[k][1] + 0.018, NORTH), `${p.id}/${k}`, k); // 18 mm: so that it lies plumb under the slings
    for (let k = 0; k < own; k++) if (!st.floor.includes(k)) this.put("cradle", `${p.id}/c${k}`, lies(k)[0][1], hash(k)); // an empty cradle stays where it stands, turned and coloured as it was under its motor
    let X = hx, S = hs, Y = LIFT, load = p.count > 0 && (!busy || st.r >= BACK.down);
    const track = this.tracks[row0], floorY = 2.6 * IN - mb, mm = new THREE.Matrix4();
    if (away) {
      const at0 = track - C, carS = mine ? B.southZ - mine.z : at0;
      load = st.r < 0;
      if (st.r < 0) {
        const q = hung(mine!); X = q.x; Y = y0 + q.h; mm.copy(q.m);
      } else {
        const free = ease(st.r / 1.2), r = ease((st.r - BACK.up + 0.4) / (BACK.home - BACK.up + 0.4));
        X = x + (hx - x) * r; S = track + (carS - at0) * (1 - free) + (hs - track) * r; Y = y0 + risen(st.r);
      }
    } else if (busy) Y = st.r < BACK.down ? LIFT - (LIFT - floorY) * ease((st.r - BACK.home) / (BACK.down - BACK.home)) : floorY + (LIFT - floorY) * ease((st.r - BACK.down - 0.15) / (BACK.end - BACK.down - 0.15)); /* the sling closes round it first, then it rises */;
    if (st.r >= 0 && st.r >= BACK.down) X = hx + (ready - hx) * ease((st.r - BACK.down - 0.8) / (BACK.end - BACK.down - 0.8)); // back to where the next one hangs ready
    if (!(away && st.r < 0)) mm.copy(at(X, Y, B.southZ - S, NORTH)).multiply(pose(-26.7, 0, 0));
    if (busy && !away && st.r >= BACK.down) { // it rises as it lay, a little askew, and turns straight in the sling
      const k = ease((st.r - BACK.down - 0.15) / (BACK.end - BACK.down - 0.15)), lay = at(hx, 0, B.southZ - hs + 0.018, NORTH).multiply(this.loads.unit("motor", 0, "floor")[1][1]), hangs = at(hx, floorY, B.southZ - hs, NORTH).multiply(pose(-26.7, 0, 0));
      const P = V(), Q = V(), a = new THREE.Quaternion(), b = new THREE.Quaternion(), one = V(); lay.decompose(P, a, one); mm.decompose(Q, b, one);
      mm.compose(Q.addScaledVector(P.sub(V().setFromMatrixPosition(hangs)), 1 - k), a.slerp(b, k), one);
    }
    const trolleyX = X;
    // from here to the end of the operation the car's own motor sits in the frame
    if (st.id >= 0 && mine && !groupsOf(f.year, mine.stage, mine.fitted).has("motor")) { if (st.r >= 0) carMatrix(mine, O2); this.put("motor", `op/${mine.id}`, st.r < 0 ? mm : O2, hash(mine.id), 1); }
    if (!away && load) this.put("motor", `${p.id}/hang${l}`, mm, 0.37);
    N.copy(mm); if (away) N.multiply(st.r < 0 ? slingShape(gathered(st.a), 0) : slingShape(1, rising(st.r))); else if (!load) N.multiply(slingShape(1, 1)); // drawn off by hand (hoist.ts, SLING), not from one picture to the next (F91)
    this.put("sling", l, N, 0.4 + l * 0.1);
    const top = 129.5 * IN;
    [[40.4, 13.7], [13.0, -13.7]].forEach(([hook, side], k) => {
      const seat = V(0, (k ? 40.6 : 41.6) * IN, hook * IN).applyMatrix4(mm), tz = B.southZ - (track + side * IN);
      this.put("hoist", l * 2 + k, at(trolleyX, top, tz, EAST), 0.5 + 0.1 * k);
      const a = V(trolleyX, top - 9.5 * IN, tz), b = V(seat.x, seat.y + 8 * IN, seat.z), dir = V().subVectors(b, a), len = dir.length(), m = Math.max(1, Math.round(len / (5.6 * IN)));
      this.put("hook", l * 2 + k, at(b.x, b.y, b.z, EAST), 0.3);
      const turn = new THREE.Quaternion().setFromUnitVectors(V(0, -1, 0), dir.clone().divideScalar(len)), one = V(1, len / (m * 5.6 * IN), 1);
      for (const fall of [1, -1]) for (let i = 0; i < m; i++) {
        const c = a.clone().addScaledVector(dir, i / m).add(V(0, 0, fall * (2.3 - 0.9 * (i / m)) * IN).applyAxisAngle(V(0, 1, 0), Math.PI / 2));
        this.put("links", (l * 2 + k) * 400 + i * 2 + (fall > 0 ? 1 : 0), new THREE.Matrix4().compose(c, turn, one), 0.3);
      }
      // endless hand chain; each runs through the hand of a man while the motor goes down (hoist.ts)
      const wz = B.southZ - (track + CHAIN.ahead[k]), hand = k ? 1 : -1, beside = st.r >= BACK.down && busy ? ease((st.r - BACK.down - 0.15) / 0.6) : load ? 1 : st.r >= 0 ? 1 - ease((st.r - BACK.up) / 0.8) : 0, led = away && st.r < 0 && mine ? handChain(mine, k) : null, path = (led?.path ?? chainPath(trolleyX, wz, hand, trolleyX + hand * (CHAIN.half + ((busy && st.r < BACK.down ? besideAt(k, DROP.unhook) : CHAIN.beside[k]) - CHAIN.half) * beside))).map((q) => V(...q)), pitch = 5.6 * IN * 0.62;
      let from = led ? led.run % pitch : 0, n = 0;
      for (let q = 1; q < path.length; q++) {
        const a = path[q - 1], d = V().subVectors(path[q], a), len = d.length(), turn = new THREE.Quaternion().setFromUnitVectors(V(0, -1, 0), d.divideScalar(len || 1));
        for (; from < len && n < 98; from += pitch, n++) this.put("links", (l * 2 + k) * 400 + 200 + n, new THREE.Matrix4().compose(a.clone().addScaledVector(d, from), turn, V(0.62, 0.62, 0.62)), 0.6);
        from -= len;
      }
    });
    const ss = [hs, ...st.floor.map((k) => slots[k][1])];
    block.push({ minX: p.x - 0.6, maxX: p.x + 0.6, minZ: B.southZ - Math.max(...ss) - 0.6, maxZ: B.southZ - Math.min(...ss) + 0.6 });
  }
  /** Lowest point of the motor in the car frame (m). */
  private parts(): number { return this.low ??= (() => { const r = this.loads.unit("motor", 0, "floor")[1][1]; return 2.6 * IN - r.elements[13]; })(); }
  /** Where the visitor stands (z), for things seen only from close by. */
  eyeZ = 0;
  private drive = 0;
  private low?: number;
  /** Motors that had to come to the place under the hoist while the visitor saw it. */
  stared = 0;
  private readonly hoists = [0, 1, 2].map(() => ({ known: false, id: -1, from: 0, a: 0, r: -1, /** Places taken on the floor. */ floor: [] as number[], next: -1, /** Place over which the hoist hangs. */ at: 0 }));
}
/** Grooved wheels of the starting drive (m from the south end): under the rear tyres in the middle of operation 44. Estimate. */
export const STARTER_S = ZONES[44].startM + 0.28 - AXLE_Z;
/** The hoist's way back: seconds since the unhooking. */
const BACK = { up: 1.8, home: 5.2, down: 7, end: 10 };
const O2 = new THREE.Matrix4();
