import { describe, expect, it } from "vitest";
import type { CarPose, StageFrame, Year } from "../../contract";
import { HALL } from "../plan";
import { ABOARD, carOf, EYE, LAPSE, MOUNT, RIDE, Warp, type Pose } from "../ride";
import { ridden } from "./ridden";

/** The eye as seen from a car: ahead, to the left, up (m). */
const onCar = (at: Pose, c: { x: number; y: number; z: number; heading: number }) => { const s = Math.sin(c.heading), k = Math.cos(c.heading), dx = at[0] - c.x, dz = at[2] - c.z; return [dx * s + dz * k, dx * k - dz * s, at[1] - c.y]; };
const apart = (a: Pose, b: Pose) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const turned = (a: Pose, b: Pose) => Math.max(Math.abs(Math.atan2(Math.sin(a[3] - b[3]), Math.cos(a[3] - b[3]))), Math.abs(a[4] - b[4]));

/** How far a point of the room is from the middle of the picture, in half widths and half heights: up to 1 it is in it; Infinity behind the lens. */
const inPicture = (at: Pose, x: number, y: number, z: number): number => {
  const dx = x - at[0], dy = y - at[1], dz = z - at[2], s = Math.sin(at[3]), c = Math.cos(at[3]), right = dx * c - dz * s, ahead = -dx * s - dz * c, S = Math.sin(at[4]), C = Math.cos(at[4]), deep = ahead * C + dy * S, up = dy * C - ahead * S, h = Math.tan((29 * Math.PI) / 180);
  return deep <= 0 ? Infinity : Math.max(Math.abs(right / deep) / ((h * 16) / 9), Math.abs(up / deep) / h);
};

/** Where a point of the room is in the picture: right and up in half widths and half heights; null behind the lens. */
const spot = (at: Pose, x: number, y: number, z: number): [number, number] | null => {
  const dx = x - at[0], dy = y - at[1], dz = z - at[2], s = Math.sin(at[3]), c = Math.cos(at[3]), ahead = -dx * s - dz * c, S = Math.sin(at[4]), C = Math.cos(at[4]), deep = ahead * C + dy * S, h = Math.tan((29 * Math.PI) / 180);
  return deep <= 0.05 ? null : [(dx * c - dz * s) / deep / ((h * 16) / 9), (dy * C - ahead * S) / deep / h];
};
/** How much of the picture's width a chassis takes up, 0..1, and how far its middle is from the picture's middle (half widths): the box of its frame and wheels, as far as it is in the picture. */
const inView = (at: Pose, c: { x: number; y: number; z: number; heading: number }): { wide: number; off: number } => {
  const s = Math.sin(c.heading), k = Math.cos(c.heading), h = (Math.tan((29 * Math.PI) / 180) * 16) / 9, side = (a: number, l: number, u: number): number | null => {
    const dx = c.x + a * s + l * k - at[0], dy = c.y + u - at[1], dz = c.z + a * k - l * s - at[2], S = Math.sin(at[3]), C = Math.cos(at[3]), deep = (-dx * S - dz * C) * Math.cos(at[4]) + dy * Math.sin(at[4]); return deep > 0.05 ? (dx * C - dz * S) / deep / h : null;
  };
  const x: number[] = []; for (const a of [-1.65, -0.8, 0, 0.8, 1.65]) for (const l of [-0.7, 0.7]) for (const u of [0.1, 0.7]) { const q = side(a, l, u); if (q !== null) x.push(Math.max(-1, Math.min(1, q))); }
  return { wide: x.length ? (Math.max(...x) - Math.min(...x)) / 2 : 0, off: Math.abs(side(0, 0, 0.5) ?? 9) };
};

describe("the ride with one car", () => {
  /** 1913, the car of the ride: its least width in the picture until it is pushed away, and while it is; farthest from the middle; farthest the viewpoint has gone or turned in one picture where time was left out. */
  const seen = { stands: 9, rolls: 9, off: 0, frames: 0, step: 0, twist: 0, cuts: 0 };
  /** 1913 on foot: height of the eye, speed (m/s), how fast that changes (m/s2), turn (degrees a second), nearest man at the speed of life and in fast time (m), pictures with a hand on a part, and those of them in which the man's head or his hands are not in the picture; metres walked. */
  const foot = { low: 9, high: 0, fastest: 0, jerk: 0, turn: 0, near: 99, nearFast: 99, hands: 0, unseen: [] as string[], way: 0, fastWalk: 0 }; let speed = 0, gait: [number, number] | null = null;
  /** 1914 from the floor and from above the line. Least width of his car in the picture and farthest from its middle; way of the car (m) while the eye stands quite still, by scene; in the first ten seconds of the year: way of the car, way of the eye once the line is there, way of the car's front axle and tank up the picture (half heights); fastest eye; nearest man at the speed of life and in fast time; pictures with a hand on a part, and those without man or hands in them; other cars that go out by the door in the picture. */
  const by = { wide: 9, off: 0, frames: 0, still: [0, 0, 0, 0], car10: 0, eye10: 0, up10: 0, fastest: 0, near: 99, nearFast: 99, hands: 0, unseen: [] as string[], leave: new Set<string>() }; const outside = new Map<number, boolean>();
  /** 1914 on the car: farthest the eye is from its place on it (m), pictures, metres on the chain in all and in each scene without a cut; at the dissolves: farthest the eye moves as seen from the car. The end: for how long (s) the eye has stood still, by how much the car has gone away in that time (m), whether a wall was between them. */
  const aboard = { off: 0, frames: 0, rode: 0, glide: [0, 0, 0, 0], kept: 0 }, end = { still: 0, away: 0, near: 0, inside: false }; let began = 0;
  const cuts: Record<Year, number> = { "1913": 0, "1914": 0 }, top: Record<Year, number> = { "1913": 0, "1914": 0 }, wrong: string[] = [];
  let jump = 0, turn = 0, lost = 0, out = false, pushed = 0, change = -1, hands = 0, took = 0, crept = 0, set = 0, unsaid = 0, backwards = 0;
  let from: CarPose | null = null, turned14 = 0; const paces = new Set<number>();
  let last: { at: Pose; year: Year; plant: number; car: CarPose | null; scene: number; f: StageFrame } | null = null;
  const motor = { "1913": 0, "1914": 0 }, dash = { "1913": 0, "1914": 0 }, brought: Record<Year, Set<string>> = { "1913": new Set(), "1914": new Set() }, seated: Record<Year, Set<string>> = { "1913": new Set(), "1914": new Set() }, long: Record<Year, number> = { "1913": 0, "1914": 0 };
  /** 1913: longest time (s) for which the car stands there and nobody has a hand on it. Frames of the last scene since the driver sits, and those of them without him; seconds for which he is seen, in the picture, to walk it down with his hand on it. */
  let bare = 0, barest = 0, driven = 0, driverless = 0, walked = 0;
  const r = ridden((s) => {
    const c = s.f.cars.find((q) => q.id === carOf(s.year, s.ride.scene));
    if (s.skipped) outside.clear();
    if (s.year === "1913") {
      if (!s.changing) {
        const v = c ? inView(s.at, c) : { wide: 0, off: 9 }, rolls = c?.stage === "driven_off"; seen.frames++;
        if (rolls) seen.rolls = Math.min(seen.rolls, v.wide); else seen.stands = Math.min(seen.stands, v.wide); seen.off = Math.max(seen.off, v.off);
        if (last && s.skipped) { seen.cuts++; seen.step = Math.max(seen.step, apart(s.at, last.at)); seen.twist = Math.max(seen.twist, turned(s.at, last.at)); }
        foot.low = Math.min(foot.low, s.at[1]); foot.high = Math.max(foot.high, s.at[1]);
        for (const m of s.f.men) { const d = Math.hypot(m.x - s.at[0], m.z - s.at[2]); if (s.rate === 1) foot.near = Math.min(foot.near, d); else foot.nearFast = Math.min(foot.nearFast, d); }
        if (s.rate === 1 && !s.ride.dissolving) for (const m of s.f.men) if (m.handling?.carId === c?.id && m.handling!.phase !== "reach" && m.handling!.part !== "car" && m.target) { foot.hands++; const far = Math.max(inPicture(s.at, ...m.target), inPicture(s.at, m.x, 1.6, m.z)); if (far > 1) foot.unseen.push(`${s.t.toFixed(1)} ${m.id} ${m.handling!.part} ${m.handling!.phase} ${far.toFixed(2)}`); }
      }
      if (last && !s.skipped && !s.changing) {
        const v = Math.hypot(s.at[0] - last.at[0], s.at[2] - last.at[2]) * 60; foot.fastest = Math.max(foot.fastest, v); foot.way += v / 60; if (s.rate > 1) foot.fastWalk = Math.max(foot.fastWalk, v);
        foot.turn = Math.max(foot.turn, (turned(s.at, last.at) * 60 * 180) / Math.PI);
        if (gait) foot.jerk = Math.max(foot.jerk, Math.abs(v - speed) * 60); speed = v; gait = [v, 0];
      } else gait = null;
    }
    else if (!c) lost++;
    else {
      const last14 = s.ride.scene === RIDE["1914"].scenes.length - 1;
      const v = inView(s.at, c), t = s.t - turned14, same = last && last.year === "1914" && !s.skipped ? last : null, d = same?.car ? Math.hypot(c.x - same.car.x, c.z - same.car.z) : 0, e = same ? apart(s.at, same.at) : 0;
      by.frames++; by.wide = Math.min(by.wide, v.wide); by.off = Math.max(by.off, v.off); by.fastest = Math.max(by.fastest, e * 60);
      if (e < 1e-4 && (!same || turned(s.at, same.at) < 1e-4)) by.still[s.ride.scene] += d;
      if (t < 10 && same) { by.car10 += d; by.eye10 += e; for (const a of [1.27]) { const p = spot(s.at, c.x, c.y + 0.4, c.z - a), q = spot(same.at, same.car!.x, same.car!.y + 0.4, same.car!.z - a); if (p && q && Math.abs(q[0]) < 1 && Math.abs(q[1]) < 1) by.up10 += p[1] - q[1]; } }
      if (!same) began = s.t; { // his place on the car, and at the end of the way
        const [a, b] = ABOARD[s.ride.scene], sec = s.t - began, eye = onCar(s.at, c);
        if (sec >= a && sec <= b) { aboard.frames++; aboard.off = Math.max(aboard.off, Math.abs(eye[0] - MOUNT.ahead), Math.abs(eye[1]), Math.abs(s.at[1] - MOUNT.up)); aboard.rode += d; aboard.glide[s.ride.scene] += d; }
        if (s.skipped && last?.car) { const was = onCar(last.at, last.car); aboard.kept = Math.max(aboard.kept, ...eye.map((v, i) => Math.abs(v - was[i]))); }
        const gone = Math.hypot(c.x - s.at[0], c.z - s.at[2]); if (e < 0.05 / 60) end.still += 1 / 60; else { end.still = 0; end.near = gone; } end.away = gone - end.near; end.inside = s.at[0] < HALL.maxX;
      }
      for (const m of s.f.men) { if (m.op === "stage.drive" && m.action === "rest") continue; const n = Math.hypot(m.x - s.at[0], m.z - s.at[2], Math.max(0, s.at[1] - m.y - 1.78)); if (s.rate === 1) by.near = Math.min(by.near, n); else by.nearFast = Math.min(by.nearFast, n); }
      if (s.rate === 1 && !s.ride.dissolving) for (const m of s.f.men) if (m.handling?.carId === c.id && m.handling.phase !== "reach" && m.handling.part !== "driver" && m.target) { by.hands++; const far = Math.max(inPicture(s.at, ...m.target), inPicture(s.at, m.x, m.y + 1.5, m.z)); if (far > 1) by.unseen.push(`${s.t.toFixed(1)} ${m.id} ${m.handling.part} ${m.handling.phase} ${far.toFixed(2)}`); }
      for (const q of s.f.cars) if (q.id !== c.id) { const o = q.x > HALL.maxX, was = outside.get(q.id); if (o && was === false && Math.hypot(q.x - s.at[0], q.z - s.at[2]) < 40 && inPicture(s.at, q.x, 0.8, q.z) < 1) by.leave.add(`${q.id} at ${s.t.toFixed(1)}`); outside.set(q.id, o); }
      if (last14) { const on = s.f.men.some((m) => m.op === "stage.drive" && m.action === "rest" && Math.hypot(m.x - c.x, m.z - c.z) < 1.2); if (on || driven) driven++; if (driven && !on) driverless++; }
      if (!driven && s.rate === 1 && !s.ride.dissolving && s.f.men.some((m) => m.op === "stage.drive" && m.speed > 0.3 && m.y < 0.05 && m.handling?.part === "car" && m.handling.carId === c.id && Math.hypot(m.x - c.x, m.z - c.z) < 1.5 && inPicture(s.at, m.x, 1.6, m.z) < 1)) walked += 1 / 60;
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
      }
      if (s.plant < last.plant) backwards++;
    } else if (last) {
      change = Math.max(apart(s.at, last.at), turned(s.at, last.at));
      hands = last.f.men.filter((m) => m.handling?.part === "car" && m.handling.carId === carOf("1913", last!.scene) && m.action === "push_truck").length;
      from = c!; turned14 = s.t;
    }
    if (s.changing) paces.add(s.rate);
    if (s.year === "1914" && c && s.ride.scene === 0) { const d = Math.hypot(c.x - from!.x, c.z - from!.z); if (s.ride.slack) { crept = d; took = s.t; } else if (s.t < took + 2) set = d; }
    const hand = (p: string) => s.rate === 1 && s.f.men.some((m) => m.handling?.part === p && m.handling.carId === RIDE[s.year].car);
    if (hand("motor")) motor["1913"] += 1 / 60;
    if (hand("hoist_motor")) motor["1914"] += 1 / 60;
    if (s.rate === 1 && c && s.f.men.some((m) => (m.handling?.part === "dash" || m.carrying === "dash") && Math.hypot(m.x - c.x, m.z - c.z) < 4)) dash[s.year] += 1 / 60;
    // a wheel that a man rolls (1914) or carries (1913) here, and lifts on to its axle, all at the speed of life
    if (s.rate === 1 && !s.ride.dissolving) for (const m of s.f.men) if (m.handling?.part === "wheel_f" && m.handling.carId === RIDE[s.year].car) { if (m.handling.phase === (s.year === "1914" ? "roll" : "move")) brought[s.year].add(m.handling.at); if (m.handling.phase === "seat" && brought[s.year].has(m.handling.at)) seated[s.year].add(m.handling.at); }
    long[s.year] += 1 / 60;
    if (s.year === "1913" && s.t > 8.3 && s.ride.scene < RIDE["1913"].scenes.length - 1 && c) { bare = s.f.men.some((m) => m.handling?.carId === c.id || (m.action === "work" && Math.abs(m.x - c.x) < 2.4 && Math.abs(m.z - c.z) < 1.3)) ? 0 : bare + 1 / 60; barest = Math.max(barest, bare); }
    if (s.year === "1913" && s.rate < 1.01 && s.f.men.filter((m) => m.handling?.part === "car" && m.handling.carId === c?.id && m.action === "push_truck").length === 2) pushed += 1 / 60;
    last = { at: s.at, year: s.year, plant: s.plant, car: c ? { ...c } : null, scene: s.ride.scene, f: s.f };
  });
  it("numbers", () => { console.log({ seen, foot, change, crept, set, jump, turn, by, aboard, ending: end, barest, driven, driverless, walked, dash, motor, long, end: r.end }); });
  it("goes on foot in 1913: at the height of a man's eyes, at the pace of one who watches, without a jerk", () => {
    expect(foot.low).toBeGreaterThan(EYE - 0.02); expect(foot.high).toBeLessThan(EYE + 0.02); expect(EYE).toBeGreaterThan(1.55); expect(EYE).toBeLessThan(1.7);
    expect(foot.fastest).toBeLessThan(1.25); expect(foot.fastWalk).toBeLessThan(0.7); expect(foot.jerk).toBeLessThan(2); expect(foot.turn).toBeLessThan(30);
    expect(foot.way).toBeGreaterThan(12);
  });
  it("never loses the car of 1913: it is in the picture from the first to the last, near its middle, never small; and where time is left out the viewpoint stays where it is", () => {
    expect(seen.frames).toBeGreaterThan(3000); expect(seen.stands).toBeGreaterThan(0.15); expect(seen.rolls).toBeGreaterThan(0.12); expect(seen.off).toBeLessThan(0.6);
    expect(seen.cuts).toBe(RIDE["1913"].scenes.length - 1); expect(seen.step).toBeLessThan(0.02); expect(seen.twist).toBeLessThan(0.005);
  });
  it("lets nobody through the lens in 1913", () => { expect(foot.near).toBeGreaterThan(0.75); expect(foot.nearFast).toBeGreaterThan(0.5); });
  it("has the man and his hands in the picture whenever somebody has hold of a part for the car of 1913", () => { expect(foot.hands).toBeGreaterThan(1500); expect(foot.unseen).toEqual([]); });
  it("lets the car of 1914 come: in the first ten seconds of the year he stands, and it moves through his picture", () => {
    expect(by.car10).toBeGreaterThan(2.8); expect(by.up10).toBeGreaterThan(0.6); expect(by.eye10).toBeLessThan(0.3);
  });
  it("never loses the car of 1914: it is in the picture from the first to the last, and never small", () => {
    expect(lost).toBe(0); expect(by.frames).toBeGreaterThan(3000); expect(by.wide).toBeGreaterThan(0.12); expect(by.off).toBeLessThan(0.9);
    expect(by.still[0]).toBeGreaterThan(0.8); expect(by.fastest).toBeLessThan(1.25);
  });
  it("then carries him: he goes exactly with this one car, never moves on it, and past the men without a cut", () => {
    expect(aboard.frames).toBeGreaterThan(800); expect(aboard.off).toBeLessThan(0.001); expect(aboard.rode).toBeGreaterThan(4.2); expect(Math.max(...aboard.glide)).toBeGreaterThan(4);
  });
  it("keeps his place to the car of 1914 whenever time is left out", () => { expect(aboard.kept).toBeLessThan(0.1); });
  it("ends on the car as it drives away from him, seen from the door, while he stands", () => { expect(end.still).toBeGreaterThan(2); expect(end.away).toBeGreaterThan(3); expect(end.inside).toBe(false); });
  it("has the man and his hands in the picture whenever somebody has hold of a part for the car of 1914", () => { expect(by.hands).toBeGreaterThan(1500); expect(by.unseen).toEqual([]); });
  it("lets nobody through the lens in 1914", () => { expect(by.near).toBeGreaterThan(0.75); expect(by.nearFast).toBeGreaterThan(0.5); });
  it("does not show one car after the other leave", () => { expect([...by.leave]).toEqual([]); });
  it("never jumps but across a dissolve that is announced, and the year changes at one and the same viewpoint", () => {
    expect(jump).toBeLessThan(0.08); expect(turn).toBeLessThan(0.02);
    expect(change).toBeGreaterThanOrEqual(0); expect(change).toBeLessThan(0.02);
    expect(cuts).toEqual({ "1913": RIDE["1913"].scenes.length - 1, "1914": RIDE["1914"].scenes.length - 1 });
    expect(unsaid).toBe(0); expect(backwards).toBe(0);
  });
  it("changes the year while two men push the car on and the clock runs as in life; then the chain is seen to set the car of 1914 off", () => { expect(hands).toBe(2); expect([...paces]).toEqual([1]); expect(crept).toBeLessThan(0.1); expect(set).toBeGreaterThan(0.6); });
  it("runs equally fast in both years, and says so whenever time is not real", () => {
    expect(LAPSE).toBeLessThanOrEqual(20);
    for (const y of ["1913", "1914"] as const) expect(top[y]).toBeCloseTo(LAPSE, 6);
    expect(wrong).toEqual([]);
  });
  it("shows motor, dash and front wheels of both years, in the men's hands, at the speed of life", () => { for (const y of ["1913", "1914"] as const) { expect(motor[y]).toBeGreaterThan(4); expect(dash[y]).toBeGreaterThan(1.5); expect([...seated[y]].sort()).toEqual(["fl", "fr"]); } });
  it("shows the driver on foot beside his car, his hand on it as it rolls down to the floor (D372, D382), and has him on it from when he sits to the last picture", () => { expect(walked).toBeGreaterThan(1); expect(driven).toBeGreaterThan(300); expect(driverless).toBe(0); });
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
