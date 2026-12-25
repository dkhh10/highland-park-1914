import { describe, expect, it } from "vitest";
import { HALL } from "../plan";
import { MOUNTS, RIDE, Warp, type Pose } from "../ride";
import { ridden } from "./ridden";

/** The eye as seen from a car: ahead, to the left, up (m). */
const onCar = (at: Pose, c: { x: number; y: number; z: number; heading: number }) => { const s = Math.sin(c.heading), k = Math.cos(c.heading), dx = at[0] - c.x, dz = at[2] - c.z; return [dx * s + dz * k, dx * k - dz * s, at[1] - c.y]; };

describe("the ride with one car", () => {
  const still = new Set<string>(), off: number[] = [], eye = MOUNTS.driver.eye;
  let went = 0, jump = 0, turned = 0, last: { at: Pose; year: string; x: number; z: number } | null = null, out = false, lost = 0, pushed = 0;
  const motor = { "1913": 0, "1914": 0 };
  const r = ridden((s) => {
    const c = s.f.cars.find((q) => q.id === RIDE[s.year].car);
    if (s.year === "1913") still.add(s.at.join());
    else if (!c) { if (s.since > 3) lost++; } // the first seconds of the change show no car
    else {
      // once the mount has gone round into the line it is on the car to the millimetre, until it moves back a little for the driver
      if (s.since > 4.9 && s.plant < 3300) onCar(s.at, c).forEach((v, i) => off.push(Math.abs(v - eye[i])));
      if (last?.year === "1914") went += Math.hypot(c.x - last.x, c.z - last.z);
      if (c.x > HALL.maxX + 2) out = true;
    }
    if (last?.year === s.year) { // 60 pictures a second
      jump = Math.max(jump, Math.hypot(...[0, 1, 2].map((i) => s.at[i] - last!.at[i])));
      turned = Math.max(turned, Math.abs(Math.atan2(Math.sin(s.at[3] - last.at[3]), Math.cos(s.at[3] - last.at[3]))));
    }
    if (s.year === "1913" && s.f.men.some((m) => c && m.handling?.part === "motor" && Math.hypot(m.x - c.x, m.z - c.z) < 3) && s.rate === 1) motor["1913"]++;
    if (s.year === "1913" && s.rate < 1.01 && s.f.men.filter((m) => m.handling?.part === "car" && m.handling.carId === c?.id && m.action === "push_truck").length === 2) pushed += 1 / 60;
    if (s.year === "1914" && c?.work?.op.includes("op10.") && s.rate === 1) motor["1914"]++;
    last = { at: s.at, year: s.year, x: c?.x ?? 0, z: c?.z ?? 0 };
  });
  it("does not move in 1913", () => { expect(still.size).toBe(1); });
  it("goes exactly with the car in 1914, the whole length of the line", () => {
    expect(lost).toBe(0);
    expect(off.length).toBeGreaterThan(3000);
    expect(Math.max(...off)).toBeLessThan(0.001);
    expect(went).toBeGreaterThan(90);
  });
  it("never jumps within a year", () => { expect(jump).toBeLessThan(0.13); expect(turned).toBeLessThan(0.03); });
  it("shows both motors at the speed of life", () => { expect(motor["1913"] / 60).toBeGreaterThan(4); expect(motor["1914"] / 60).toBeGreaterThan(4); });
  it("ends with the car pushed out, and outside the door", () => { expect(r.finished).toBe(true); expect(pushed).toBeGreaterThan(3); expect(out).toBe(true); expect(r.end).toBeLessThan(135); });
}, 180_000);

describe("its clock", () => {
  it("goes on without a jump, in time and in speed, and hits every moment", () => {
    for (const y of ["1913", "1914"] as const) {
      const W = new Warp(RIDE[y].beats);
      for (let w = 0, a = W.at(0); w < W.end; w += 1 / 60) { const b = W.at(w); expect(b.p).toBeGreaterThanOrEqual(a.p); expect(Math.abs(Math.log(b.rate / a.rate))).toBeLessThan(0.1); expect(b.p - a.p).toBeLessThan((Math.max(a.rate, b.rate) + 0.1) / 60 + 1e-6); a = b; }
      for (const b of RIDE[y].beats) expect(W.at(W.when(b.from) + 0.01).rate / b.rate).toBeCloseTo(1, 1);
      expect(W.at(W.end).p).toBeCloseTo(RIDE[y].beats[RIDE[y].beats.length - 1].to, 3);
    }
  });
});
