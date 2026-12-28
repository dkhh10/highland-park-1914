import { describe, expect, it } from "vitest";
import type { ClipName } from "../clipdata";
import { faceOf } from "../face";
import { eyes, gaze, glance, strain } from "../gaze";
import { NECK } from "../palm";

const me = { id: "w1", x: 0, y: 0, z: 0, heading: 0 }, pal = { id: "w2", x: 1.2, y: 0, z: 1.6 }, car = { x: -2.5, z: 2 };
describe("where a man looks", () => {
  it("glances up from his work now and then, never for long, and sees something that is there", () => {
    for (const n of [3, 38, 66, 131]) {
      let up = 0, run = 0, longest = 0, times = 0; const dt = 0.05;
      for (let t = 0; t < 300; t += dt) { const g = glance(n, t, me, [me, pal], [car], { x: 0, z: -3 }); if (g) { if (!run) times++; run += dt; up += dt; longest = Math.max(longest, run); expect([pal.x, car.x]).toContain(g[0]); } else run = 0; }
      expect(times).toBeGreaterThan(12); expect(times).toBeLessThan(45); expect(longest).toBeLessThan(1.8); expect(up / 300).toBeLessThan(0.2);
    }
  });
  it("never looks up towards the visitor", () => {
    const eye = { x: 2.4, z: 3.2 }; for (let t = 0; t < 300; t += 0.05) { const g = glance(7, t, me, [me, pal], [], eye); expect(g).toBeNull(); }
  });
  it("drops the eyes where they would meet the visitor's, and blinks when he looks somewhere else", () => {
    const f = new Float32Array(12), clip = "stand_rest" as ClipName; let least = 9, shut = 0;
    for (let t = 0; t < 60; t += 0.02) { faceOf(11, t, clip, f, { eye: 0, dip: 0, to: 0, far: 1.5, since: 9 }); if (Math.abs(f[1] * 0.35) < 0.12) least = Math.min(least, f[2]); }
    expect(least).toBeGreaterThan(0.5);
    for (let s = 0; s < 0.4; s += 0.02) shut = Math.max(shut, faceOf(11, 1, clip, f, { eye: 0.4, dip: 0, to: 3, far: 9, since: s })[0]);
    expect(shut).toBeGreaterThan(0.6);
  });
  it("points the eyes at the thing itself, however the head is turned", () => {
    const D = new Float32Array(57 * 12), a = 0.5, c = Math.cos(a), s = Math.sin(a), g = gaze(), J = NECK.A[2], o = 7 * 12; D.set([c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0], o);
    const q = [J[0], J[1] + 0.095, J[2] + 0.075], e = [c * q[0] + s * q[2], q[1], c * q[2] - s * q[0]];
    eyes(D, 0, "A", g, { x: 5, y: 0, z: 7 }, [5 + e[0] + 2 * Math.sin(a + 0.3), e[1] - 0.4, 7 + e[2] + 2 * Math.cos(a + 0.3)], 0.016, true);
    expect(g.sees).toBe(1); expect(g.sx).toBeCloseTo(0.3, 3); expect(g.sy).toBeCloseTo(Math.atan2(0.4, 2), 3);
  });
  it("shows a load in the face, lets go after it, and keeps every weight in bounds", () => {
    const g = gaze(), f = new Float32Array(12), top = new Float32Array(12); strain(g, 9, 0, 0, true);
    const run = (load: number, secs: number, t0: number): void => { for (let t = 0; t < secs; t += 0.02) { strain(g, 9, load, 0.02, false); faceOf(9, t0 + t, "wheel_lift_l" as ClipName, f, g); f.forEach((x, i) => { top[i] = Math.max(top[i], x); expect(x).toBeGreaterThanOrEqual(-0.6001); expect(x).toBeLessThanOrEqual(1.45); }); } };
    run(0, 3, 0); top.fill(0); run(1, 1.3, 3); expect(top[3]).toBeGreaterThan(0.9); expect(top[7] + top[9]).toBeGreaterThan(0.9); top.fill(0); run(0, 1, 4.3); expect(top[6]).toBeGreaterThan(0.1); expect(top[6]).toBeLessThan(0.5); expect(f[9]).toBeLessThan(0.1);   // a short breath out, no gaping mouth
  });
});
