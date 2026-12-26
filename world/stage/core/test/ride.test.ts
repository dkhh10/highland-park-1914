import { describe, expect, it } from "vitest";
import type { CarPose, StageFrame, Year } from "../../contract";
import { FT, HALL } from "../plan";
import { carOf, LAPSE, MOUNT, RIDE, Warp, type Pose } from "../ride";
import { ridden } from "./ridden";

/** The eye as seen from a car: ahead, to the left, up (m). */
const onCar = (at: Pose, c: { x: number; y: number; z: number; heading: number }) => { const s = Math.sin(c.heading), k = Math.cos(c.heading), dx = at[0] - c.x, dz = at[2] - c.z; return [dx * s + dz * k, dx * k - dz * s, at[1] - c.y]; };
const apart = (a: Pose, b: Pose) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const turned = (a: Pose, b: Pose) => Math.max(Math.abs(Math.atan2(Math.sin(a[3] - b[3]), Math.cos(a[3] - b[3]))), Math.abs(a[4] - b[4]));

describe("the ride with one car", () => {
  const still = new Set<string>(), off: number[] = [], cuts: Record<Year, number> = { "1913": 0, "1914": 0 }, top: Record<Year, number> = { "1913": 0, "1914": 0 }, wrong: string[] = [];
  let jump = 0, turn = 0, went = 0, rode = 0, lost = 0, out = false, pushed = 0, change = -1, hands = 0, none = -1, cutAt = 0, crept = 0, set = 0, unsaid = 0, backwards = 0;
  let from: CarPose | null = null;
  let last: { at: Pose; year: Year; plant: number; car: CarPose | null; scene: number; f: StageFrame; eye: number[] | null } | null = null;
  const motor = { "1913": 0, "1914": 0 }, dash = { "1913": 0, "1914": 0 }, brought: Record<Year, Set<string>> = { "1913": new Set(), "1914": new Set() }, seated: Record<Year, Set<string>> = { "1913": new Set(), "1914": new Set() }, long: Record<Year, number> = { "1913": 0, "1914": 0 };
  /** 1914: metres on the chain in one scene, without a cut. 1913: longest time (s) for which the car stands there and nobody has a hand on it. Frames of the last scene since the driver sits, and those of them without him; seconds for which he is seen to walk up. */
  const glide: number[] = []; let bare = 0, barest = 0, driven = 0, driverless = 0, walked = 0;
  const r = ridden((s) => {
    const c = s.f.cars.find((q) => q.id === carOf(s.year, s.ride.scene)), eye = c && s.year === "1914" ? onCar(s.at, c) : null;
    if (s.year === "1913") { if (s.ride.settled) still.add(s.at.join()); }
    else if (!c) lost++;
    else {
      const end = s.ride.scene === RIDE["1914"].scenes.length - 1;
      eye!.forEach((v, i) => off.push(Math.abs(v - (RIDE["1914"].scenes[s.ride.scene].mount ?? MOUNT).eye[i])));
      if (end) { const on = s.f.men.some((m) => m.op === "stage.drive" && m.action === "rest" && Math.hypot(m.x - c.x, m.z - c.z) < 1.2); if (on || driven) driven++; if (driven && !on) driverless++; }
      if (!driven && s.rate === 1 && !s.ride.dissolving && s.f.men.some((m) => m.op === "stage.drive" && m.action === "walk" && !m.handling && Math.hypot(m.x - c.x, m.z - c.z) < 5)) walked += 1 / 60;
      if (c.x > HALL.maxX) out = true;
    }
    top[s.year] = Math.max(top[s.year], s.rate);
    // time is not real: it runs fast, or some of it has been left out; the change of year speaks for itself
    if (!s.changing && (s.skipped || s.ride.dissolving ? s.sign !== "later" : s.rate > 1.001 ? s.sign !== `${LAPSE}x` : s.sign !== "" && s.sign !== "later")) wrong.push(`${s.t.toFixed(2)} ${s.rate.toFixed(1)} "${s.sign}"`);
    if (last && last.year === s.year) {
      if (s.skipped) { cuts[s.year]++; if (s.sign !== "later") unsaid++; }
      else {
        jump = Math.max(jump, apart(s.at, last.at)); turn = Math.max(turn, turned(s.at, last.at));
        if (s.plant - last.plant > (LAPSE + 0.1) / 60) unsaid++;
        if (c && last.car && s.year === "1914") {
          const d = Math.hypot(c.x - last.car.x, c.z - last.car.z); if (s.ride.scene < RIDE["1914"].scenes.length - 1) { rode += d; glide[s.ride.scene] = (glide[s.ride.scene] ?? 0) + d; }
          if (eye && last.eye && Math.hypot(...eye.map((v, i) => v - last!.eye![i])) > 1e-4) went = Math.max(went, d); // the mount moves on the car: the hall must stand
        }
      }
      if (s.plant < last.plant) backwards++;
    } else if (last) {
      // the two years meet at one cut: the car and the camera's place on it the same; the hall the same but for whole bays between them; the car of 1914 on its rails
      const a = onCar(last.at, last.car!), b = onCar(s.at, c!), bays = (s.at[2] - last.at[2]) / (20 * FT);
      change = Math.max(...a.map((v, i) => Math.abs(v - b[i])), turned(s.at, last.at), Math.abs(s.at[0] - last.at[0]) - 0.03, Math.abs(bays - Math.round(bays)) * 20 * FT);
      hands = last.f.men.filter((m) => m.handling?.part === "car" && m.handling.carId === carOf("1913", last!.scene) && m.action === "push_truck").length; none = s.f.men.filter((m) => m.handling?.carId === c!.id && m.handling.part === "car").length;
      cutAt = s.t; from = c!;
    }
    if (s.year === "1914" && c && s.ride.scene === 0) { if (s.t < cutAt + 1) crept = Math.hypot(c.x - from!.x, c.z - from!.z); if (s.t < cutAt + 3) set = Math.hypot(c.x - from!.x, c.z - from!.z); }
    const hand = (p: string) => s.rate === 1 && s.f.men.some((m) => m.handling?.part === p && m.handling.carId === RIDE[s.year].car);
    if (hand("motor")) motor["1913"] += 1 / 60;
    if (hand("hoist_motor")) motor["1914"] += 1 / 60;
    if (s.rate === 1 && c && s.f.men.some((m) => (m.handling?.part === "dash" || m.carrying === "dash") && Math.hypot(m.x - c.x, m.z - c.z) < 4)) dash[s.year] += 1 / 60;
    // a wheel that a man rolls (1914) or carries (1913) here, and lifts on to its axle, all at the speed of life
    if (s.rate === 1 && !s.ride.dissolving) for (const m of s.f.men) if (m.handling?.part === "wheel_f" && m.handling.carId === RIDE[s.year].car) { if (m.handling.phase === (s.year === "1914" ? "roll" : "move")) brought[s.year].add(m.handling.at); if (m.handling.phase === "seat" && brought[s.year].has(m.handling.at)) seated[s.year].add(m.handling.at); }
    long[s.year] += 1 / 60;
    if (s.year === "1913" && s.ride.settled && c) { bare = s.f.men.some((m) => m.handling?.carId === c.id || (m.action === "work" && Math.abs(m.x - c.x) < 2.4 && Math.abs(m.z - c.z) < 1.3)) ? 0 : bare + 1 / 60; barest = Math.max(barest, bare); }
    if (s.year === "1913" && s.rate < 1.01 && s.f.men.filter((m) => m.handling?.part === "car" && m.handling.carId === c?.id && m.action === "push_truck").length === 2) pushed += 1 / 60;
    last = { at: s.at, year: s.year, plant: s.plant, car: c ? { ...c } : null, scene: s.ride.scene, f: s.f, eye };
  });
  it("numbers", () => { console.log({ change, crept, set, jump, turn, rode, glide, barest, driven, driverless, walked, dash, motor, long, end: r.end }); });
  it("is fixed to the floor in 1913 once it has settled", () => { expect(still.size).toBe(1); });
  it("goes exactly with the car in 1914", () => {
    expect(lost).toBe(0);
    expect(off.length).toBeGreaterThan(3000);
    expect(Math.max(...off)).toBeLessThan(0.001);
    expect(rode).toBeGreaterThan(11); expect(Math.max(...glide)).toBeGreaterThan(10); // through the hall, on the chain: in all its scenes, and in one without a cut
  });
  it("never moves on the car", () => { expect(went).toBeLessThan(1e-3); });
  it("never jumps but across a dissolve that is announced, and the year changes at one and the same viewpoint", () => {
    expect(jump).toBeLessThan(0.08); expect(turn).toBeLessThan(0.02);
    expect(change).toBeGreaterThanOrEqual(0); expect(change).toBeLessThan(0.03);
    expect(cuts).toEqual({ "1913": RIDE["1913"].scenes.length - 1, "1914": RIDE["1914"].scenes.length - 1 });
    expect(unsaid).toBe(0); expect(backwards).toBe(0);
  });
  it("cuts from two men who push the car to one nobody touches, and there the chain is seen to set it off", () => { expect(hands).toBe(2); expect(none).toBe(0); expect(crept).toBeLessThan(0.05); expect(set).toBeGreaterThan(0.6); });
  it("runs equally fast in both years, and says so whenever time is not real", () => {
    expect(LAPSE).toBeLessThanOrEqual(20);
    for (const y of ["1913", "1914"] as const) expect(top[y]).toBeCloseTo(LAPSE, 6);
    expect(wrong).toEqual([]);
  });
  it("shows motor, dash and front wheels of both years, in the men's hands, at the speed of life", () => { for (const y of ["1913", "1914"] as const) { expect(motor[y]).toBeGreaterThan(4); expect(dash[y]).toBeGreaterThan(1.5); expect([...seated[y]].sort()).toEqual(["fl", "fr"]); } });
  it("shows the driver walk up to his car, and has him on it from when he sits to the last picture", () => { expect(walked).toBeGreaterThan(1); expect(driven).toBeGreaterThan(300); expect(driverless).toBe(0); });
  it("never leaves the car of 1913 alone for more than three seconds", () => { expect(barest).toBeLessThanOrEqual(3); });
  it("is no longer in 1914 than in 1913", () => { expect(long["1914"]).toBeLessThanOrEqual(long["1913"]); });
  it("ends 1913 with the car pushed out, and 1914 outside the door", () => { expect(r.finished).toBe(true); expect(pushed).toBeGreaterThan(3); expect(out).toBe(true); expect(r.end).toBeLessThanOrEqual(120); });
}, 180_000);

describe("its clock", () => {
  it("reaches a scene only when the plant is set up for it, however the pictures fall", () => {
    let last = 0, year = "", early = 0;
    ridden((s) => { if (s.year === year && !s.skipped && s.plant - last > (LAPSE + 0.1) / 30) early++; last = s.plant; year = s.year; }, 30);
    expect(early).toBe(0);
  }, 120_000);
  it("goes on without a jump inside a scene, in time and in speed, and hits every moment", () => {
    for (const y of ["1913", "1914"] as const) {
      const W = new Warp(RIDE[y].scenes);
      for (let w = 0, a = W.at(0); w < W.end; w += 1 / 60) {
        const b = W.at(w);
        if (b.scene === a.scene) { expect(b.p).toBeGreaterThanOrEqual(a.p); expect(Math.abs(Math.log(b.rate / a.rate))).toBeLessThan(0.15); expect(b.p - a.p).toBeLessThan((Math.max(a.rate, b.rate) + 0.1) / 60 + 1e-6); }
        a = b;
      }
      RIDE[y].scenes.forEach((s, i) => {
        expect(W.at(W.starts[i] + 1e-6).p).toBeCloseTo(s.from, 3);
        s.to.slice(0, -1).forEach((p) => expect(W.at(W.when(p)).p).toBeCloseTo(p, 3));
      });
    }
  });
});
