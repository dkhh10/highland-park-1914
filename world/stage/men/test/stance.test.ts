import { describe, expect, it } from "vitest";
import type { Year } from "../../contract";
import { run } from "../../core/test/helpers";
import { APART_MAX, BAR, bound, climb, LIFT, pivotOf, stance, stand, stepping, TURN, type Stance } from "../stance";
import { CLIPS } from "../clipdata";
import { numberOf, playOf, sizeOf, widthOf } from "../timing";

const pose = (o: object = {}) => ({ x: 10, y: 0, z: 5, heading: 0.3, action: "wait" as const, target: null, carrying: null, ...o }) as Parameters<typeof stand>[1];
const DT = 1 / 60;
/** Fastest that a man's feet carry him while he takes hold of a part (m/s): the limit of core/test/wheels.test.ts. */
const STEP = 2.3;
describe("stance", () => {
  it("brings the hands to the height of the work, by the arms or by the back", () => {
    for (const [clip, y] of [["rail_fit", .90], ["rail_fit", 1.03], ["low_fit", .68], ["line_fit", 1.22], ["frame_low", .68], ["bend_low", .5]] as const) {
      const s = stance(), p = pose({ action: "work", target: [10.1, y, 5.6] }); for (let i = 0; i < 240; i++) stand(s, p, clip, 7, 1 / 60, 1);
      expect(Math.abs(s.hand[1] - y)).toBeLessThan(0.02); expect(Math.abs(s.lift)).toBeLessThanOrEqual(LIFT);
      const x = s.x + Math.cos(s.h) * s.hand[0] + Math.sin(s.h) * s.hand[2] + s.lx * s.hand[1], z = s.z + Math.cos(s.h) * s.hand[2] - Math.sin(s.h) * s.hand[0] + s.lz * s.hand[1]; expect(Math.hypot(x - 10.1, z - 5.6)).toBeLessThan(0.12);
    }
  });
  it("keeps the feet still for a man who waits, and puts neighbours apart in place and facing", () => {
    const a = stance(), b = stance(); stand(a, pose(), "stand_rest", 7, DT, 1); stand(b, pose(), "stand_rest", 8, DT, 1);
    const [x, z, h] = [a.x, a.z, a.h]; for (let i = 0; i < 300; i++) stand(a, pose(), "stand_rest", 7, DT, 1);
    expect([a.x, a.z, a.h]).toEqual([x, z, h]); expect(Math.hypot(a.x - b.x, a.z - b.z) + Math.abs(a.h - b.h)).toBeGreaterThan(0.1);
  });
  it("follows a drifting car with the hands and moves the feet in steps only, one after the other", () => {
    // until 24 December the body stood still, leaned and stepped after the car, by up to 11 cm and when it fell due; now it goes with the work and the feet have their fixed places on the floor
    const s = stance(), n = 5, was = { L: [0, 0], R: [0, 0] }, held = { L: 0, R: 0 }; let frames = 0, steps = 0, air = 0, worst = 0, far = 0; const up = { L: false, R: false };
    for (let i = 0; i < 60 * 40; i++) {
      const z = 10 - 0.03 * i * DT, p = pose({ z, action: "work", target: [10.72, 0.95, z], heading: Math.PI / 2, speed: 0.03 }); stand(s, p, "line_wrench", n, DT, 1);
      if (i >= 60) { frames++; for (const k of ["L", "R"] as const) { const f = s.print[k], at = [s.x + f.x, s.z + f.z]; if (Math.hypot(at[0] - was[k][0], at[1] - was[k][1]) < 1e-9) held[k]++; else if (f.up === 0 && !up[k]) throw new Error(`${k} slides at ${i}`); if (f.up > 0 && !up[k]) steps++; up[k] = f.up > 0; far = Math.max(far, Math.hypot(f.x, f.z)); } if (up.L && up.R) air++; }
      for (const k of ["L", "R"] as const) was[k] = [s.x + s.print[k].x, s.z + s.print[k].z];
      if (i < 60) continue; const [a, , b] = s.hand, c = Math.cos(s.h), q = Math.sin(s.h); worst = Math.max(worst, Math.hypot(s.x + c * a + q * b - p.target![0], s.z + c * b - q * a - p.target![2]));
    }
    expect(held.L / frames).toBeGreaterThan(0.85); expect(held.R / frames).toBeGreaterThan(0.85); expect(air).toBe(0); expect(steps).toBeGreaterThan(8); expect(steps).toBeLessThan(13); expect(worst).toBeLessThan(0.005); expect(far).toBeLessThan(0.115);
  });
  it("stands after half a second where the man, the work and the clock put him, at any picture rate and by whatever way he came", () => {
    const end = (dt: number, from: number): number[] => { const s = stance(); for (let t = 0; t < 1.2 - 1e-9; t += dt) { const k = Math.max(0, 0.6 - t), z = 5 - 0.03 * t; stand(s, pose({ x: 10 + 1.4 * k * Math.cos(from), z: z + 1.4 * k * Math.sin(from), heading: 0.3 + from * k, speed: k > 0 ? 1.4 : 0.03, action: k > 0 ? "walk" : "work", target: k > 0 ? null : [10.2, 0.95, z + 0.7] }), k > 0 ? "walk" : "line_wrench", 5, dt, 1); }
      return [s.x, s.z, s.h, s.lift, s.print.L.x, s.print.L.z, s.print.R.x, s.print.R.z, s.left]; };
    const a = end(1 / 60, 1); for (const [dt, from] of [[1 / 30, 1], [0.1, 1], [1 / 60, 2.5], [0.1, -1]]) end(dt, from).forEach((v, i) => expect(Math.abs(v - a[i]), `${dt} ${from} ${i}`).toBeLessThan(0.004));
  });
  it("makes a turn on the spot with the feet, not faster than a man turns", () => {
    const s = stance(); stand(s, pose(), "stand_rest", 4, DT, 1); let most = 0, stepped = 0, h = s.h; for (let i = 0; i < 240; i++) { stand(s, pose({ heading: 0.3 + Math.PI * 0.9 }), "stand_rest", 4, DT, 1); most = Math.max(most, Math.abs(s.h - h) / DT); h = s.h; if (stepping(s)) stepped++; }
    expect(most).toBeLessThan(TURN * 1.2); expect(stepped).toBeGreaterThan(30); expect(s.step).toBe(-1); expect(Math.abs(s.h - 0.3 - Math.PI * 0.9)).toBeLessThan(0.5);
  });
  it("keeps every man of both years near his place, on it within half a second when he carries or pushes, and never jumps", () => {
    const DT = 0.033;   // seconds between two pictures of `run`; counted as 1/60 every pace came out twice as high (1.55 m/s read 3.04)
    for (const year of ["1913", "1914"] as Year[]) {
      const men = new Map<string, Stance>(), since = new Map<string, { t: number; off: number }>(), bad: string[] = []; let far = 0;
      run(year, 90, (f, i) => { for (const p of f.men) {
        let s = men.get(p.id); const fresh = !s; if (!s) men.set(p.id, (s = stance())); const n = numberOf(p.id), { clip } = playOf(p, year, f.t), [x, z, px, pz, h] = [s.x, s.z, s.px, s.pz, s.h];
        stand(s, p, clip, n, DT, sizeOf(n), widthOf(n)); const off = Math.hypot(s.x - p.x, s.z - p.z), own = Math.hypot(p.x - px, p.z - pz), moved = Math.hypot(s.x - x, s.z - z);
        if (!bound(p)) since.delete(p.id); else { // he comes from his own place in his first steps: the way left only shrinks, and is gone in half a second (a snap would be a jump)
          // Until 23 December he had to be exactly there in the very picture in which he takes hold: that demanded the snap we fight. It stays bounded: the way left only shrinks, no faster
          // than a man steps, and after half a second he is exactly there. That his palms are on the part from the grip on, within 3 cm, is cars/test/contact.test.ts.
          const q = since.get(p.id) ?? { t: 0, off: APART_MAX + 0.05 + own }; if (off > q.off + 1e-9 || q.t > 0.5 && off > 0.005) bad.push(`${year} ${p.id} bound for ${q.t.toFixed(2)} s, still ${off.toFixed(3)} off`);
          if (!fresh && i > 0 && p.op !== "stage.drive" && moved > Math.max(own, STEP * DT) + 0.001) bad.push(`${year} ${p.id} ${p.action} ${p.handling?.part ?? ""} ${p.handling?.phase ?? ""} takes his place at ${(moved / DT).toFixed(2)} m/s`); since.set(p.id, { t: q.t + DT, off }); } if (off > 0.75) far++;
        if (!fresh && i > 0 && !bound(p) && own < 0.2 && moved > own + 0.08) bad.push(`${year} ${p.id} ${p.action} ${clip} jumps ${moved.toFixed(3)} at ${i}`); void h;
      } });
      expect(bad.slice(0, 6)).toEqual([]); expect(far).toBeLessThan(200);
    }
    expect(APART_MAX).toBeLessThan(0.3);
  }, 240_000);
  it("sits the driver in the car he drives, at the wheel and without steps", () => {
    let seated = 0; const bad: string[] = [], s = new Map<string, Stance>();
    run("1914", 900, (f) => { for (const p of f.men) {
      if (p.op !== "stage.drive" || p.action !== "rest" || p.y < 0.5) continue; seated++; let q = s.get(p.id); if (!q) s.set(p.id, (q = stance())); const { clip } = playOf(p, "1914", f.t); stand(q, p, clip, numberOf(p.id), DT, 1);
      if (clip !== "sit" || q.x !== p.x || q.z !== p.z || Math.abs(Math.sin((q.h - p.heading) / 2)) > 1e-9 || stepping(q)) bad.push(`${p.id} ${clip}`);
    } });
    expect(seated).toBeGreaterThan(60); expect(bad.slice(0, 4)).toEqual([]);
  }, 240_000);
  it("carries a man from the floor to the seat and back without a jump, the short way round", () => {
    const from = { x: 1, y: 0, z: 2, heading: 3 }, to = { x: 2, y: 0.98, z: 2, heading: -3 }, out = { ...to };
    climb(from, to, 1, out); expect(out.y).toBeCloseTo(0); expect(out.x).toBeCloseTo(1); expect(Math.cos(out.heading - 3)).toBeCloseTo(1);
    climb(from, to, 0, out); expect(out).toEqual(to);
    const at = { ...to }; climb(from, at, 0.5, at); expect(at.y).toBeCloseTo(0.49); expect(Math.abs(Math.cos(at.heading))).toBeGreaterThan(0.99); // written over its own target, as the module does
  });
  it("keeps a man who works low down there when he shifts his feet", () => {
    const s = stance(); s.step = 0.5; expect(stepping(s, "line_low")!.w).toBeLessThan(0.2); expect(stepping(s, "line_wrench")!.w).toBeLessThan(0.4); expect(stepping(s, "stand_look")!.w).toBeGreaterThan(0.6);
  });
  it("draws a man who walks when the clock jumps at his place, and his pace goes on from there", () => {
    const s = stance(); for (const x0 of [240, 12]) for (let i = 0; i < 20; i++) { const x = x0 + i * 0.05, was = s.x; stand(s, pose({ action: "walk", x, heading: Math.PI / 2, speed: 1.5 }), "walk", 3, 1 / 30, 1); expect(Math.abs(s.x - x)).toBeLessThan(0.02); if (i) expect(Math.abs(s.x - was - 0.05)).toBeLessThan(0.01); }
  });
  it("lays the hands of a man who pushes on the bar of the truck, whatever his height", () => {
    for (const size of [0.93, 1, 1.05]) for (const clip of ["push", "push_stand"] as const) {
      const s = stance(); for (let i = 0; i < 90; i++) stand(s, pose({ action: "push_truck", z: 5 + i * 0.03 }), clip, 3, 1 / 30, size);
      const [sy, sz] = pivotOf(clip), r = Math.hypot(1.05 - sy, 0.71 - sz), at = Math.atan2(1.05 - sy, 0.71 - sz) + s.lift;
      expect(Math.abs((sy + r * Math.sin(at)) * size - BAR)).toBeLessThan(0.025); // the tallest man standing reaches the limit of LIFT 2.3 cm above the bar
    }
  });
});
