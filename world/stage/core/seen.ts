// What the visitor sees being done to his car, read off the picture that is drawn and off nothing else (D303): which man in the picture has his hands on which part of it. The sentences (need.ts), the pace of the
// clock (follow.ts) and nothing of the plan go by it. A man counts when his hands are at the part, when hands and head are inside the picture, clear of the words, and when no other man, no tank and no dash stands before his hands.
import * as THREE from "three/webgpu";
import { groupsOf } from "../cars/car";
import type { CarPose, ManPose, StageFrame } from "../contract";
import { holding } from "../handling";
import { CLIPS } from "../men/clipdata";
import { numberOf, playOf, SHOWN, sizeOf, STILL, widthOf } from "../men/timing";
import { headOf } from "./near";
import type { Need, PartId } from "./need";
import { opNumber } from "./ops";
import { toLocal } from "./plan";

type P3 = readonly [number, number, number];
/** One man at his car. `take`: he takes it up; `bring`: he goes with it; `set`: he puts it on; `fix`: it is on and he fastens it; `work`: he works at a place of the car, in 1914 by operation `op`; `out`: he gets on the finished car, or has hold of it. */
export interface Deed { man: string; part: PartId | null; does: "take" | "bring" | "set" | "fix" | "work" | "out"; op: number; hoist: boolean; at: P3; /** The man is to be seen at it, and so it is told: his head stands clear of the words, his hands are in the picture, be it behind the words or behind the tank he leans over. Else he is only somewhere in it, which is enough for the pace of time. */ seen: boolean; /** The place under his hands is clear to be seen as well. */ clear: boolean }
const PARTS: Record<string, PartId> = { front_axle: "front_axle", rear_axle: "rear_axle", frame: "frame", wheel_f: "wheels", wheel_r: "wheels", motor: "motor", hoist_motor: "motor", dash: "dash", tank: "tank", radiator: "radiator", muffler: "muffler" };
/** Hands farther than this from the point they work at are not on it (m); a part farther than this from the car is not told of; a part that is carried without a table of grips is so far ahead of him and so high (m). Estimates. */
const TOUCH = 0.35, NEAR = 5, HOLDS = [0.45, 1.05] as const;
/** A part in hands reaches so far above the point by which it is held (m): the motor stands out over the words while its lower end lies behind them. Estimate. */
const TOP = 0.3;
/** So far he has gone with it: he brings it. Measured over 40 carries of 1913: at most 0.04 m while he picks it up, 0.28 m and more at the car. */
const GONE = 0.15;
/** Share of the picture, from the middle, in which hands and head must lie; and the corner of the words about his car (from the left and from below, of the whole picture). */
const EDGE = 0.95, WORDS = [0.36, 0.38] as const, /** where they really end */ BARELY = [0.33, 0.35] as const;
/** What stands on the car between him and the hands (car's frame, m): ahead, half its width, height of its top over the tyres' floor. Boxes of the parts as drawn (car.glb), the dash without its column. */
const BEFORE = { tank: [-0.22, 0.37, 0.95], dash: [0.58, 0.4, 1.2] } as const;

const phases = { take: /^(grip|lift)$/, bring: /^(roll|regrip|move)$/, set: /^seat$/, fix: /^(start|rundown|tighten)$/ };
/** Where a man's hands are when they work at something, by the clip in which he is drawn; null: his hands are free, or he walks. */
export function handsAt(m: ManPose, f: StageFrame): P3 | null {
  if (m.action !== "work" || !m.target || m.speed > STILL) return null; const h = CLIPS[playOf(m, f.year, f.t, f.speed).clip].hand; if (!h) return null;
  const n = numberOf(m.id), k = sizeOf(n), b = k * widthOf(n), c = Math.cos(m.heading), s = Math.sin(m.heading), x = m.x + (c * h[0] + s * h[2]) * b, z = m.z + (c * h[2] - s * h[0]) * b;
  return Math.hypot(x - m.target[0], z - m.target[2]) < TOUCH ? [m.target[0], m.target[1], m.target[2]] : null;
}
export class Seen {
  /** Where each man got what he carries; null: he had it already when he was first looked at. And who was there in the last look, and in which year. */
  private readonly got = new Map<string, readonly [number, number] | null>(); private known = new Set<string>(); private year = ""; private t = 0; private readonly q = new THREE.Vector3();
  /** Somebody in the picture is at work on his car, wherever his hands are just now: then it does not wait. */ busy = false;
  constructor(private readonly camera: THREE.PerspectiveCamera) {}
  private covered(p: P3, w: readonly [number, number]): boolean { const q = this.q.fromArray(p).project(this.camera); return (q.x + 1) / 2 < w[0] && (q.y + 1) / 2 < w[1]; }
  /** Inside the picture and clear of the words. */
  shows(p: P3): boolean { const q = this.q.fromArray(p).project(this.camera); return q.z < 1 && Math.abs(q.x) < EDGE && Math.abs(q.y) < EDGE && !((q.x + 1) / 2 < WORDS[0] && (q.y + 1) / 2 < WORDS[1]); }
  private in(p: P3, rim = 1): boolean { const q = this.q.fromArray(p).project(this.camera); return q.z < 1 && Math.abs(q.x) < rim && Math.abs(q.y) < rim; }
  /** Does something stand before that point: another man; or, where he works at a place of the car, its tank or its dash? A whole part in his hands stands out over them. */
  private hidden(p: P3, by: string, f: StageFrame, car: CarPose, part: boolean): boolean {
    const e = this.camera.position, dx = p[0] - e.x, dz = p[2] - e.z, L = Math.hypot(dx, dz) || 1;
    if (f.men.some((m) => { if (m.id === by || Math.abs(m.x - e.x) > 9) return false; const t = ((m.x - e.x) * dx + (m.z - e.z) * dz) / (L * L); return t > 0 && t < 1 - 0.3 / L && Math.abs((m.x - e.x) * dz - (m.z - e.z) * dx) / L < 0.24 && e.y + (p[1] - e.y) * t < headOf(m, f.year, f.t, f.speed)[1]; })) return true; if (part) return false;
    const a = toLocal(car.x, car.z, car.heading, e.x, e.z), b = toLocal(car.x, car.z, car.heading, p[0], p[2]);
    const on = groupsOf(f.year, car.stage, car.fitted); return (["tank", "dash"] as const).some((k) => { const [at, half, top] = BEFORE[k]; if (!on.has(k) || b[0] < at + 0.12 || a[0] > at) return false; const t = (at - a[0]) / (b[0] - a[0]); return Math.abs(a[1] + (b[1] - a[1]) * t) < half && e.y + (p[1] - e.y) * t < car.y + top; });
  }
  /** Everybody in the picture who has his hands on his car, or on a part for it. */
  at(n: Need, f: StageFrame): Deed[] {
    if (f.year !== this.year || f.t < this.t || f.t - this.t > 5000) { this.got.clear(); this.known.clear(); } this.year = f.year; this.t = f.t;
    for (const m of f.men) if (!m.carrying) this.got.delete(m.id); else if (!this.got.has(m.id)) this.got.set(m.id, this.known.has(m.id) ? [m.x, m.z] : null); this.known = new Set(f.men.map((m) => m.id));
    const car = f.cars.find((c) => c.id === n.unit), out: Deed[] = []; this.busy = false; if (!car) return out;
    for (const m of f.men) {
      const far = Math.hypot(m.x - car.x, m.z - car.z); if (far > NEAR) continue; if (m.action === "work" && m.target && Math.hypot(m.target[0] - car.x, m.target[2] - car.z) < 2 && this.in(m.target)) this.busy = true; const d = this.deed(m, n, f, car, far); if (!d) continue;
      const head = headOf(m, f.year, f.t, f.speed); if (this.in(d.at) || (d.part && this.in(head))) out.push({ ...d, seen: this.in(d.at, 0.997 /* not on its very rim */) && this.in(head) && !this.covered(head, BARELY), clear: (this.shows(d.at) || d.part !== null && this.shows([d.at[0], d.at[1] + TOP, d.at[2]])) && this.shows(head) && !this.hidden(d.at, m.id, f, car, d.part !== null) });
    }
    return out;
  }
  private deed(m: ManPose, n: Need, f: StageFrame, car: CarPose, far: number): Omit<Deed, "clear" | "seen"> | null {
    const h = m.handling, op = opNumber(m.op), base = { man: m.id, op, hoist: h?.part === "hoist_motor" };
    if (h) {
      if (h.part === "driver" || h.part === "car") { if (h.carId !== n.unit || h.phase === "reach" || h.phase === "release") return null; const p = holding(h, m, car); return { ...base, part: null, does: "out", at: [p.x, p.y, p.z] }; }
      const part = PARTS[h.part]; if (!part || h.carId !== n.unit) return null;
      const does = (["take", "bring", "set", "fix"] as const).find((k) => phases[k].test(h.phase)); if (!does || base.hoist && does === "fix") return null;
      if (does !== "fix" && isOn(car, n, part, h.at)) return null; /* it is on already */ const p = holding(h, m, car); return { ...base, part, does: part === "wheels" && h.phase === "lift" && !h.both ? "set" : does, at: [p.x, p.y, p.z] };
    }
    if (m.carrying) {
      const part = PARTS[m.carrying]; if (!part || !SHOWN.has(m.carrying) || !n.bring.includes(m.id) || isOn(car, n, part)) return null;
      const g = this.got.get(m.id), walked = !g || Math.hypot(m.x - g[0], m.z - g[1]) > GONE, at: P3 = [m.x + Math.sin(m.heading) * HOLDS[0], m.y + HOLDS[1], m.z + Math.cos(m.heading) * HOLDS[0]];
      return { ...base, part, at, does: !walked ? "take" : m.speed >= 0.2 || far > 2.6 ? "bring" : "set" };
    }
    const at = handsAt(m, f); if (!at || Math.hypot(at[0] - car.x, at[2] - car.z) > 1.75) return null; return { ...base, part: null, does: "work", at };
  }
}
/** Is this part on the car as it is drawn? A car of 1914 has it as well when another part is the next. */
const isOn = (car: CarPose, n: Need, part: PartId, at = ""): boolean => (part === "wheels" ? !!car.fitted?.includes(`wheel_${at}`) : groupsOf(n.year, car.stage, car.fitted).has(part) || (n.year === "1914" && part !== n.part));
