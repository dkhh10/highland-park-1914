import { describe, expect, it } from "vitest";
import { crowd } from "../men";
import { along } from "../../story/scene";
import { COUNT, CROWD, EYES, FIRST, GATE, SECONDS } from "../place";

describe("the men at the gate", () => {
  const men = crowd("rail", 10);
  it("are as many as the narrator says, behind the gate and between the wall and the houses", () => {
    expect(men.length).toBe(COUNT);
    for (const m of men) { expect(m.x).toBeGreaterThan(CROWD.x0 - 0.3); expect(m.x).toBeLessThan(CROWD.x1 + 40); expect(m.z).toBeGreaterThan(CROWD.z0 - 0.3); expect(m.z).toBeLessThan(CROWD.z1 + 0.6); }
  });
  it("do not stand in one another where a viewer can tell", () => {
    const near = men.filter((m) => m.far < 24); let least = 9;
    for (let i = 0; i < near.length; i++) for (let k = 0; k < i; k++) least = Math.min(least, Math.hypot(near[i].x - near[k].x, near[i].z - near[k].z));
    console.log("nearest pair (m)", least.toFixed(2)); expect(least).toBeGreaterThan(0.2);
  });
  it("are met face to face first: the eye begins at the height of a man's eyes, no bar stands before a face, and one calm move shows the mass", () => {
    const e = EYES.rail, chin = 1.42; expect(e[0][2]).toBeGreaterThan(1.5); expect(e[0][2]).toBeLessThan(1.7); expect(GATE.high + 0.03).toBeLessThan(chin);
    for (const m of men.filter((q) => q.first >= 0 && q.x < 0.5)) expect(e[0][2] + ((chin - e[0][2]) * (0 - e[0][1])) / (m.x - e[0][1])).toBeGreaterThan(GATE.high + 0.03); // the line from the eye to his chin goes over the rail
    let least = 0; for (let s = 0; s < SECONDS; s += 0.1) { const a = along(e, s), b = along(e, s + 0.1); expect(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 0.1).toBeLessThan(1.5); expect(b[1]).toBeGreaterThan(a[1] - 1e-6); least = Math.max(least, b[1]); } expect(least).toBeGreaterThan(3.4); expect(e[e.length - 1][0]).toBe(SECONDS);
  });
  it("hold the rail with hands that reach it, and no two of the same face stand side by side", () => {
    const first = men.filter((m) => m.first >= 0); expect(first.length).toBe(FIRST.length);
    for (const m of first) if ([0, 2, 5, 11].includes(m.first)) { expect(m.x).toBeCloseTo(0.36, 5); expect(m.size).toBe(1); expect(Math.abs(m.turn + Math.PI / 2)).toBeLessThan(0.06); }
    for (const a of first) for (const b of first) if (a !== b && a.first === b.first) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(1.2);
  });
});
