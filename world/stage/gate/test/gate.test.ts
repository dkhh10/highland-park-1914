import { describe, expect, it } from "vitest";
import { crowd } from "../men";
import { COUNT, CROWD, EYES, SECONDS } from "../place";

describe("the men at the gate", () => {
  const men = crowd("faces", 10);
  it("are as many as the narrator says, behind the gate and between the wall and the houses", () => {
    expect(men.length).toBe(COUNT);
    for (const m of men) { expect(m.x).toBeGreaterThan(CROWD.x0 - 0.3); expect(m.x).toBeLessThan(CROWD.x1 + 40); expect(m.z).toBeGreaterThan(CROWD.z0 - 0.3); expect(m.z).toBeLessThan(CROWD.z1 + 0.6); }
  });
  it("do not stand in one another where a viewer can tell", () => {
    const near = men.filter((m) => m.far < 24); let least = 9;
    for (let i = 0; i < near.length; i++) for (let k = 0; k < i; k++) least = Math.min(least, Math.hypot(near[i].x - near[k].x, near[i].z - near[k].z));
    console.log("nearest pair (m)", least.toFixed(2)); expect(least).toBeGreaterThan(0.2);
  });
  it("are seen by an eye slow enough for the smoothing over time: 2 mm a picture", () => {
    for (const e of Object.values(EYES)) for (let i = 1; i < e.length; i++) expect(Math.hypot(e[i][1] - e[i - 1][1], e[i][2] - e[i - 1][2], e[i][3] - e[i - 1][3]) / (e[i][0] - e[i - 1][0]) / 30).toBeLessThan(0.00201);
    expect(SECONDS).toBeGreaterThan(5);
  });
});
