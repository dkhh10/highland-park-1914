// What a car consists of at every milestone of the simulation, and how a part arrives while its operation runs.
import { KING } from "../steer";
import * as THREE from "three/webgpu";
import type { CarPose, StageFrame, Year } from "../contract";
import { B, FT, HALL } from "../core/plan";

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
export interface Arrival { group: string; x: number; y: number; z: number; rx: number; rz: number }
export function arrivals(c: CarPose, has: ReadonlySet<string>): Arrival[] {
  const w = c.work;
  if (!w) return [];
  const p = w.progress, out: Arrival[] = [];
  const add = (group: string, a: Partial<Arrival>) => { if (!has.has(group)) out.push({ group, x: 0, y: 0, z: 0, rx: 0, rz: 0, ...a }); };
  switch (opNo(w.op)) {
    case 1: if (p > 0.45) add("brackets", {}); break;
    case 2: if (p > 0.3) add("springs", { y: 0.16 * (1 - ease((p - 0.3) / 0.35)) }); break;
    case 3: add("front_axle", { y: -0.22 * (1 - ease((p - 0.36) / 0.3)), z: 0.3 * (1 - ease((p - 0.36) / 0.25)) }); add("rear_axle", { y: -0.16 * (1 - ease((p - 0.36) / 0.36)), z: -0.4 * (1 - ease((p - 0.36) / 0.3)) }); break; // not before the men who bring the frame are back at them (D259)
    case 4: if (p > 0.35) add("front_guards", {}); break;
    case 8: break; // the tank comes in a man's hands with its fittings (fetch.ts), as does the radiator; the dash: carry.ts
    case 10: break; // the motor hangs on the hoist (Plant.motors)
    case 19: if (p > 0.08 && Math.abs(c.x - B.lineX[0]) < 0.5) add("muffler", { y: -0.24 * (1 - ease((p - 0.08) / 0.4)) }); break;
    case 30: if (p > 0.3) add("pans", {}); break;
  }
  return out;
}
/** Rear wheels turned by the starting drive: operation 44, while the rear tyres rest on the grooved wheels (their weighted lever follows for a hand's breadth or two). */
export const spinning = (c: CarPose, rearS: number, driveS: number): boolean => !!c.work && opNo(c.work.op) === 44 && Math.abs(rearS - driveS) < 0.36;
/** On the high rails the axles slide and the wheels hang in the air; they roll on the floor and on the roller frames past the chain. */
export const rolls = (c: CarPose, s: number, chainEnd: number): boolean => c.y < 0.03 || s > chainEnd + 0.3;

const SEAT = new THREE.Matrix4();
/** Place of a car. On the rails the front beam and the rear tube are the seats: 6.1 and 3.4 cm under the hub line, which is 3 cm above the rail. */
export function carMatrix(c: CarPose, out: THREE.Matrix4): THREE.Matrix4 {
  out.makeRotationY(c.heading).setPosition(c.x, c.y, c.z);
  if (c.y > 0.02) { const k = Math.min(1, c.y / 0.27); out.multiply(SEAT.makeRotationX(-0.0106 * k).setPosition(0, 0.0175 * k, 0)); }
  return out;
}

// ------------------------------------------------------------------ what the tyres stand on
/** Height of the street outside door D, [X ft, m]: the ground of world/stage/hall/exterior.ts (test: test/ground.test.ts). */
export const STREET: readonly [number, number][] = [[817.9, -0.012], [819.3, -0.012], [829.3, -0.02], [838, -0.02], [862, -0.05]];
/** Behind the chain the cars run on roller frames down to the floor: height under the tyres, s metres from the south end. */
export function runOut(line: number, s: number): number { const f = Math.max(0, Math.min(1, (s - B.chainEndM - 1) / (B.starterM - 2 - B.chainEndM))); return (B.railTop[line] + 0.03 - HUB_Y) * (1 - f); }
export function ground(x: number, z: number, year: Year = "1913"): number {
  const X = x / FT, s = B.southZ - z;
  if (year === "1914" && s > B.chainEndM && s < B.starterM) { const l = B.lineX.findIndex((q) => Math.abs(q - x) < 0.95); if (l >= 0) return runOut(l, s); }
  if (x < HALL.maxX || X < STREET[0][0]) return 0;
  if (X < STREET[0][0] + 0.3) return ((X - STREET[0][0]) / 0.3) * STREET[0][1]; // the tyre rolls over the edge of the sill
  for (let i = 1; i < STREET.length; i++) if (X <= STREET[i][0]) { const [a, p] = STREET[i - 1], [b, q] = STREET[i]; return p + ((q - p) * (X - a)) / (b - a); }
  return STREET[STREET.length - 1][1];
}
/** A loaded tyre gives a little; the flat it stands on is then about 11 cm long (estimate). */
export const GIVE = 0.004;
/** Place of a car on its four wheels: every tyre on its own ground, the body on the plane through the axles. `lift`: what each wheel needs on top of the body's place (m); null while the axles rest on the rails. */
export interface Stand { m: THREE.Matrix4; lift: [number, number, number, number]; on: boolean }
export const stand = (): Stand => ({ m: new THREE.Matrix4(), lift: [0, 0, 0, 0], on: false });
const E3 = new THREE.Euler(), hub = [0, 0, 0, 0], W3 = new THREE.Vector3();
export function standOn(c: CarPose, year: Year, wheels: boolean, out: Stand): Stand {
  const line = year === "1914" && Math.abs(Math.sin(c.heading)) < 0.02 && Math.cos(c.heading) < 0 ? B.lineX.findIndex((x) => Math.abs(x - c.x) < 0.03) : -1, s = B.southZ - c.z;
  out.lift.fill(0); out.on = false;
  if (!wheels || (year === "1914" && c.y > 0.02 && !(line >= 0 && s > B.chainEndM - AXLE_Z)) || (year === "1913" && c.y > 0.02)) { if (year === "1914") carMatrix(c, out.m); else out.m.makeRotationY(c.heading).setPosition(c.x, c.y, c.z); return out; }
  const sn = Math.sin(c.heading), cs = Math.cos(c.heading);
  for (let i = 0; i < 4; i++) {
    const l = i % 2 ? -WHEEL_X : WHEEL_X, a = i < 2 ? AXLE_Z : -AXLE_Z, sw = s + a;
    if (line >= 0 && sw < B.chainEndM + 0.5) { // from the rail, on which the axle lies, over to the rollers, on which the wheel stands
      const k = ease((sw - B.chainEndM) / 0.5); hub[i] = (B.railTop[line] + (i < 2 ? 0.061 : 0.034)) * (1 - k) + (runOut(line, sw) + HUB_Y - GIVE) * k;
    } else hub[i] = ground(c.x + a * sn + l * cs, c.z + a * cs - l * sn, year) + HUB_Y - GIVE;
  }
  const front = (hub[0] + hub[1]) / 2, rear = (hub[2] + hub[3]) / 2, left = (hub[0] + hub[2]) / 2, right = (hub[1] + hub[3]) / 2, mid = (front + rear) / 2;
  // what the choreography adds while he drives is the give of the springs: the body moves, the wheels stay down
  const ride = line >= 0 && s < B.starterM ? 0 : (c.y - ground(c.x, c.z, year)) * ease(Math.abs(c.x / FT - 818.1) / 1.5), body = ride * (1 - ease((Math.abs(ride) - 0.005) / 0.007)); // at the sill the core steps down at once, the tyres roll over it: there the wheels alone say where the body is
  out.m.makeRotationFromEuler(E3.set(-Math.atan2(front - rear, 2 * AXLE_Z), c.heading, Math.atan2(left - right, 2 * WHEEL_X), "YXZ")).setPosition(c.x, mid - HUB_Y + body, c.z);
  for (let i = 0; i < 4; i++) out.lift[i] = hub[i] - W3.set(i % 2 ? -WHEEL_X : WHEEL_X, HUB_Y, i < 2 ? AXLE_Z : -AXLE_Z).applyMatrix4(out.m).y;
  out.on = !(line >= 0 && s - AXLE_Z < B.chainEndM + 0.5);
  return out;
}

const T = new THREE.Matrix4(), R = new THREE.Matrix4();
/** Wheel i (front left, front right, rear left, rear right) turned by `roll` rad, pushed out by d. */
export function wheelMatrix(i: number, roll: number, d: number, out: THREE.Matrix4, lift = 0, steer = 0): THREE.Matrix4 {
  const left = i % 2 === 0, x = (WHEEL_X + d) * (left ? 1 : -1);
  out.makeRotationY(left ? 0 : Math.PI);
  T.makeTranslation(x, HUB_Y + lift, i < 2 ? AXLE_Z : -AXLE_Z);
  R.makeRotationX(left ? roll : -roll);
  out.premultiply(T).multiply(R);
  // front wheels turn about their king bolts
  if (i < 2 && steer) { const k = left ? KING : -KING; out.premultiply(T.makeTranslation(-k, 0, -AXLE_Z)).premultiply(R.makeRotationY(steer)).premultiply(T.makeTranslation(k, 0, AXLE_Z)); }
  return out;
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
