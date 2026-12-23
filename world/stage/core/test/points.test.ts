// No man works through the car: the straight line from his hip and from his shoulder to his work point crosses no wheel, no frame and no
// motor that is on the car at that moment (F57: a trunk through a front wheel). The last tenth of the way is the hand at the part itself.
import { expect, it } from "vitest";
import { Plant } from "./helpers";
import { OPENING } from "../tour";
import { opNumber } from "../ops";
import type { CarPose, ManPose } from "../../contract";

const STEP = 0.5, SECONDS = 240;
/** Half a trunk (first half of the way) and half an arm (second half), and heights of hip and shoulder over the floor (m). */
const TRUNK = 0.1, ARM = 0.04, FROM = { hip: 0.95, shoulder: 1.35 };
const WHEEL = { a: 1.27, l: 0.71, r: 0.38 }, FRAME = { l: 0.29, a: 1.3, y0: 0.55, y1: 0.66 }, MOTOR = { a0: 0.3, a1: 1.15, l: 0.18, y0: 0.4, y1: 0.95 };
/** Operations of 1914 from which on the part is on every car of the line. 1913 says it with `fitted`. */
const WHEELS_ON = 34, MOTOR_ON = 11;

function crosses(m: ManPose, c: CarPose, year: "1913" | "1914"): string[] {
  const s = Math.sin(c.heading), k = Math.cos(c.heading), local = (x: number, z: number) => [(x - c.x) * s + (z - c.z) * k, (x - c.x) * k - (z - c.z) * s];
  const [a0, l0] = local(m.x, m.z), [a1, l1] = local(m.target![0], m.target![2]), y1 = m.target![1], no = opNumber(m.op), out = new Set<string>();
  const has = (part: string, from: number) => (year === "1914" ? no >= from : (c.fitted ?? []).includes(part));
  const inMotor = (a: number, l: number, y: number) => Math.abs(l) < MOTOR.l && a > MOTOR.a0 && a < MOTOR.a1 && y > MOTOR.y0 && y < MOTOR.y1;
  const atMotor = inMotor(a1, l1, y1 - c.y); // his work is on the motor itself: plugs, commutator
  for (const [who, y0] of Object.entries(FROM)) for (let i = 0; i <= 54; i++) {
    const u = i / 60, a = a0 + (a1 - a0) * u, l = l0 + (l1 - l0) * u, y = y0 + (y1 - y0) * u - c.y;
    for (const [w, fore, left] of [["fl", 1, 1], ["fr", 1, -1], ["rl", -1, 1], ["rr", -1, -1]] as const)
      if (Math.abs(l - left * WHEEL.l) < 0.08 && Math.hypot(a - fore * WHEEL.a, y - WHEEL.r) < WHEEL.r + (u < 0.5 ? TRUNK : ARM) && has(`wheel_${w}`, WHEELS_ON)) out.add(`${who} wheel_${w}`);
    if (Math.abs(Math.abs(l) - FRAME.l) < 0.04 && Math.abs(a) < FRAME.a && y > FRAME.y0 && y < FRAME.y1) out.add(`${who} frame`);
    if (!atMotor && inMotor(a, l, y) && has("motor", MOTOR_ON)) out.add(`${who} motor`);
  }
  return [...out];
}

it.each(["1913", "1914"] as const)("no man of %s works through a wheel, the frame or the motor", (year) => {
  const P = new Plant(year), bad = new Map<string, { n: number; first: number }>(); P.seek(OPENING[year]); let seen = 0;
  for (let t = 0; t < SECONDS; t += STEP) {
    const f = P.step(STEP);
    for (const m of f.men) {
      if (m.action !== "work" || !m.target || m.handling || !m.op || m.speed > 0.1) continue;
      const T = m.target, near = f.cars.filter((c) => { const a = (T[0] - c.x) * Math.sin(c.heading) + (T[2] - c.z) * Math.cos(c.heading), l = (T[0] - c.x) * Math.cos(c.heading) - (T[2] - c.z) * Math.sin(c.heading); return Math.abs(a) < 1.7 && Math.abs(l) < 1; })
        .sort((p, q) => Math.hypot(p.x - T[0], p.z - T[2]) - Math.hypot(q.x - T[0], q.z - T[2]))[0];
      if (!near) continue; seen++;
      for (const h of crosses(m, near, year)) { const k = `${m.id} ${m.op} ${h}`, e = bad.get(k) ?? { n: 0, first: t }; e.n++; bad.set(k, e); }
    }
  }
  expect(seen).toBeGreaterThan(1000);
  expect([...bad].map(([k, e]) => `${k}, ${e.n} pictures from ${e.first} s`)).toEqual([]);
}, 400_000);
