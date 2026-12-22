// What a car consists of at every milestone of the simulation, and how a part arrives while its operation runs.
import * as THREE from "three/webgpu";
import type { CarPose, StageFrame, Year } from "../contract";

export const IN = 0.0254;
export const HUB_Y = 0.381, AXLE_Z = 1.27, WHEEL_X = 28 * IN;
/** Milestones of sim/scenarios/slice2/chassis_B.json in order, with the groups each one adds. */
const ADDS_1914: [string, string[]][] = [
  ["brackets", ["brackets"]], ["springs", ["springs"]], ["axles", ["front_axle", "rear_axle"]], ["front_guards", ["front_guards"]], ["tank", ["tank", "tank_fit"]],
  ["motor", ["motor"]], ["dash", ["dash"]], ["muffler", ["muffler"]], ["pans", ["pans"]], ["wheels", ["wheels"]], ["radiator", ["radiator", "hoses"]], ["started", []], ["driven_off", []],
];
/** 1913 (chassis_A_sep1913): axles on their stands first, then the frame with its springs, wheels, everything else. */
const ADDS_1913: [string, string[]][] = [
  ["axles", ["front_axle", "rear_axle"]], ["frame", ["frame", "brackets", "springs"]], ["wheels", ["wheels"]],
  ["components", ["front_guards", "motor", "dash", "tank", "tank_fit", "muffler", "radiator", "hoses", "pans"]], ["driven_off", []],
];
/** Kit id (CarPose.fitted) to groups. */
export const FITTED: Record<string, string[]> = { front_axle: ["front_axle"], rear_axle: ["rear_axle"], frame: ["frame", "brackets", "springs"], wheels: ["wheels"], motor: ["motor"], dash: ["dash"], tank: ["tank", "tank_fit"], muffler: ["muffler"], radiator: ["radiator", "hoses"], small_parts: ["front_guards", "pans"] };
export const GROUPS = ["frame", "brackets", "springs", "front_axle", "rear_axle", "front_guards", "tank", "motor", "dash", "muffler", "pans", "radiator", "tank_fit", "hoses"] as const;

const cache = new Map<string, ReadonlySet<string>>();
export function groupsOf(year: Year, stage: string | null, fitted?: readonly string[]): ReadonlySet<string> {
  const key = `${year}|${stage}|${fitted?.join(",") ?? ""}`;
  let s = cache.get(key);
  if (!s) {
    const q = new Set<string>(year === "1914" ? ["frame"] : []), adds = year === "1914" ? ADDS_1914 : ADDS_1913;
    const n = stage === null ? -1 : adds.findIndex((a) => a[0] === stage);
    for (let i = 0; i <= n; i++) for (const g of adds[i][1]) q.add(g);
    for (const f of fitted ?? []) for (const g of FITTED[f] ?? []) q.add(g);
    if (cache.size > 400) cache.clear();
    cache.set(key, (s = q));
  }
  return s;
}

const opNo = (op: string): number => Number(/op(\d+)/.exec(op)?.[1] ?? 0);
export const ease = (t: number): number => { const q = Math.max(0, Math.min(1, t)); return q * q * (3 - 2 * q); };
/** Part on its way to the car (1914): group -> offset in the car frame (x left, y up, z ahead) and turns about x and z. */
export interface Arrival { group: string; x: number; y: number; z: number; rx: number; rz: number; /** Hangs on the hoist. */ hoist?: number }
export function arrivals(c: CarPose, has: ReadonlySet<string>): Arrival[] {
  const w = c.work;
  if (!w) return [];
  const p = w.progress, out: Arrival[] = [];
  const add = (group: string, a: Partial<Arrival>) => { if (!has.has(group)) out.push({ group, x: 0, y: 0, z: 0, rx: 0, rz: 0, ...a }); };
  switch (opNo(w.op)) {
    case 1: if (p > 0.45) add("brackets", {}); break;
    case 2: if (p > 0.3) add("springs", { y: 0.16 * (1 - ease((p - 0.3) / 0.35)) }); break;
    case 3: add("front_axle", { y: -0.22 * (1 - ease(p / 0.4)), z: 0.3 * (1 - ease(p / 0.3)) }); add("rear_axle", { y: -0.16 * (1 - ease((p - 0.15) / 0.45)), z: -0.4 * (1 - ease((p - 0.1) / 0.35)) }); break;
    case 4: if (p > 0.35) add("front_guards", {}); break;
    case 8: { add("tank_fit", {}); const q = ease((p - 0.06) / 0.4); add("tank", { x: 0.95 * (1 - ease((p - 0.04) / 0.3)), y: 0.42 * (1 - q), rz: 0.16 * (1 - q) }); break; }
    case 10: { const h = 1 - ease((p - 0.12) / 0.55); add("motor", { y: 0.02 + 1.05 * h, z: 0.10 * h, rx: -0.10 * Math.min(1, h * 2.2), hoist: p }); break; }
    case 18: { const q = ease((p - 0.05) / 0.4); add("dash", { x: 1.0 * (1 - ease(p / 0.3)), y: 0.4 * (1 - q), rx: 0.2 * (1 - q) }); break; }
    case 19: if (p > 0.08) add("muffler", { y: -0.24 * (1 - ease((p - 0.08) / 0.4)) }); break;
    case 30: if (p > 0.3) add("pans", {}); break;
    case 38: { const q = ease((p - 0.05) / 0.4); add("radiator", { z: 0.34 * (1 - ease((p - 0.1) / 0.4)), y: 0.36 * (1 - q), x: -0.7 * (1 - ease(p / 0.26)) }); break; }
  }
  return out;
}
/** Outward offset of each wheel (front left, front right, rear left, rear right) while op 33 runs; Infinity = not there yet. */
export function wheelsArriving(c: CarPose): number[] | null {
  if (!c.work || opNo(c.work.op) !== 33) return null;
  const p = c.work.progress;
  return [0.02, 0.05, 0.42, 0.46].map((t0) => (p < t0 ? Infinity : 0.55 * (1 - ease((p - t0) / 0.18))));
}
/** Rear wheels turned by the starting drive: operation 44, from the moment the rear axle is over the grooved wheels. */
export const spinning = (c: CarPose, rearS: number, driveS: number): boolean => !!c.work && opNo(c.work.op) === 44 && rearS > driveS - 0.2;

const T = new THREE.Matrix4(), R = new THREE.Matrix4();
/** Wheel i (front left, front right, rear left, rear right) turned by `roll` rad, pushed out by d. */
export function wheelMatrix(i: number, roll: number, d: number, out: THREE.Matrix4): THREE.Matrix4 {
  const left = i % 2 === 0, x = (WHEEL_X + d) * (left ? 1 : -1);
  out.makeRotationY(left ? 0 : Math.PI);
  T.makeTranslation(x, HUB_Y, i < 2 ? AXLE_Z : -AXLE_Z);
  R.makeRotationX(left ? roll : -roll);
  return out.premultiply(T).multiply(R);
}

/**
 * The share of an operation as the eye may see it. The core shows one operation per car; when a second one
 * was hidden behind the first, it appears in the middle. Here it starts at 0 and catches up.
 */
export class Shares {
  private seen = new Map<number, { op: string; p: number; f: number }>();
  private n = 0;
  forget(): void { this.seen.clear(); }
  apply(f: StageFrame): readonly CarPose[] {
    this.n++;
    const step = f.paused ? 0 : f.dt * f.speed;
    return f.cars.map((c) => {
      const s = this.seen.get(c.id);
      if (!c.work) { this.seen.set(c.id, { op: "", p: 0, f: this.n }); return c; }
      const q = c.work.progress, known = s && s.f === this.n - 1 && step < 2;
      const p = !known ? q : s.op !== c.work.op ? Math.min(q, 0.1 * step) : Math.max(s.p, Math.min(q, s.p + 0.09 * step));
      this.seen.set(c.id, { op: c.work.op, p, f: this.n });
      return p === q ? c : { ...c, work: { op: c.work.op, progress: p } };
    });
  }
}
