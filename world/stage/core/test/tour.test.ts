import { describe, expect, it } from "vitest";
import type { CarPose, StageFrame, Year } from "../../contract";
import { clockAt, STORY } from "../overlay";
import { B, HALL, ZONES } from "../plan";
import { untilDrop } from "../tour";
import { led, type Look } from "./led";
import { Plant } from "./helpers";

const FT = 0.3048, TAN = Math.tan((29 * Math.PI) / 180);
/** Where a point is in a picture 16:9 at 58 degrees: -1..1 each way, null when behind. */
function inPicture(l: Look, x: number, y: number, z: number): [number, number] | null {
  const [cx, cy, cz, yaw, pitch] = l.at, dx = x - cx, dy = y - cy, dz = z - cz, fw = -Math.sin(yaw) * dx - Math.cos(yaw) * dz, sd = Math.cos(yaw) * dx - Math.sin(yaw) * dz;
  const f = fw * Math.cos(pitch) + dy * Math.sin(pitch), u = dy * Math.cos(pitch) - fw * Math.sin(pitch);
  return f < 0.1 ? null : [sd / f / TAN / (16 / 9), u / f / TAN];
}

describe("guided walk", () => {
  const near: number[] = [], seen = { carried: 0, set: false, work10: 0, growing: [0, 0], wheel: new Set<string>(), out: { "1913": false, "1914": false }, last: null as Look | null }, said: string[] = [];
  const r = led((l) => {
    near[l.shot] ??= 9;
    for (const m of l.f.men) { const p = inPicture(l, m.x, 1.62, m.z); if (p && Math.abs(p[0]) < 1 && Math.abs(p[1]) < 1) near[l.shot] = Math.min(near[l.shot], Math.hypot(m.x - l.at[0], 1.62 - l.at[1], m.z - l.at[2])); }
    const mid = (x: number, y: number, z: number) => { const p = inPicture(l, x, y, z); return !!p && Math.abs(p[0]) < 0.7 && Math.abs(p[1]) < 0.8; };
    if (l.shot === 0) {
      if (l.f.men.filter((m) => m.handling?.part === "motor" && mid(m.x, 1, m.z)).length >= 3) seen.carried += 1 / 30;
      else if (seen.carried > 2 && l.f.cars.some((c) => c.fitted?.includes("motor") && mid(c.x, 0.8, c.z))) seen.set = true;
    }
    if (l.shot === 3 && l.f.cars.some((c) => /op10\b/.test(c.work?.op ?? "") && mid(c.x, 1.2, c.z - 0.6))) seen.work10 += 1 / 30;
    if (l.shot === 5) for (const m of l.f.men) if (m.handling?.at === "fl" && m.target && mid(...m.target)) seen.wheel.add(m.handling.phase);
    for (const [i, op] of [[5, 33], [6, 38]] as const) if (l.shot === i && l.f.cars.some((c) => c.work?.op.endsWith(`op${op}.work`) && mid(c.x, 0.6, c.z))) seen.growing[i - 5] += 1 / 30;
    if ((l.shot === 1 || l.shot === 7) && l.f.cars.some((c) => c.stage === "driven_off" && c.x > HALL.maxX + 2 && mid(c.x, 0.8, c.z))) seen.out[l.year] = true;
    seen.last = l;
  }, (w) => said.push(w));
  it("shows the motor carried by men and set into the frame, to the end", () => {
    expect(seen.carried).toBeGreaterThan(4); // it lies beside its place: raised, two steps, held over the frame, set down
    expect(seen.set).toBe(true);
  });
  it("shows the same work under the hoist, then wheels and radiator going on", () => {
    expect(seen.work10).toBeGreaterThan(8);
    for (const p of ["grip", "roll", "regrip", "lift", "seat", "release", "start"]) expect(seen.wheel, p).toContain(p); // from the row to the hub in a man's hands (D259)
    expect(seen.growing[1]).toBeGreaterThan(5);
  });
  it("shows a finished car leaving in both years", () => { expect(seen.out).toEqual({ "1913": true, "1914": true }); });
  it("finds each moment by letting the plant run on, never for long", () => { for (const s of r.skips) { expect(s.found).toBe(true); expect(s.seconds).toBeLessThan(200); } });
  it("is over within 110 s", () => { expect(r.finished).toBe(true); expect(r.end).toBeLessThan(110); });
  it("comes no nearer to a face than 2.4 m, but for heads that pass under the raised place the lines are seen from", () => {
    [2, 3, 4].forEach((i) => expect(near[i]).toBeGreaterThan(1.7));
    [0, 1, 5, 6, 7].forEach((i) => expect(near[i]).toBeGreaterThan(2.4));
  });
}, 120_000);

describe("the traffic of 1913, finished cars", () => {
  it("never stand in one another, and never wait for one another for ever", () => {
    const p = new Plant("1913");
    let still = 0, worst = 0;
    for (let i = 0; i < 2400; i++) {
      const c = p.step(0.5).cars.filter((q) => q.stage === "driven_off" && q.x < HALL.maxX);
      for (let a = 0; a < c.length; a++) for (let b = 0; b < a; b++) expect(Math.hypot(c[a].x - c[b].x, c[a].z - c[b].z)).toBeGreaterThan(2);
      still = c.length && c.every((q) => q.rolled === 0) ? still + 0.5 : 0; worst = Math.max(worst, still);
    }
    expect(worst).toBeLessThan(60);
  });
  it("nor do the trucks", () => {
    const p = new Plant("1913");
    let rolled = 0, all = 0;
    for (let i = 0; i < 2400; i++) { const f = p.step(0.5); if (i > 1600) for (const t of f.trucks) { all++; if (t.rolled > 0) rolled++; } }
    expect(rolled / all).toBeGreaterThan(0.4);
  });
}, 150_000); // 2400 half seconds of the plant: over a minute when the machine is busy

describe("the drawn lines", () => {
  it("cover the same length of the plant's time in both years", () => {
    const span = (y: Year) => { let s = 0; for (let t = 0; t < STORY[y].end; t += 0.01) s += clockAt(y, t) * 0.01; return s; };
    expect(span("1914") / span("1913")).toBeGreaterThan(0.93);
    expect(span("1914") / span("1913")).toBeLessThan(1.07);
  });
});

describe("the next motor", () => {
  const car = (id: number, x: number, s: number, stage: string | null = null): CarPose => ({ id, x: x * FT, y: 0, z: B.southZ - s, heading: Math.PI, stage, rolled: 0 });
  const at = (cars: CarPose[]) => ({ cars }) as unknown as StageFrame;
  it("is found from the way the cars go, on the lines beside the visitor", () => {
    const S = ZONES[10].startM, a = at([car(1, 813, S - 1.03), car(2, 813, S - 5.04), car(3, 789.2, S - 0.53), car(4, 813, S + 1)]), b = at([car(1, 813, S - 1), car(2, 813, S - 5), car(3, 789.2, S - 0.5), car(4, 813, S + 1.03)]);
    expect(untilDrop(a, b, 1, 5)).toMatchObject({ car: 1 });
    expect(untilDrop(a, b, 1, 5)!.seconds).toBeCloseTo(33.3, 0);
    expect(untilDrop(a, b, 1, 40)).toMatchObject({ car: 2 });
    expect(untilDrop(b, b, 1, 5)).toBe(null); // the chain stands
  });
});
