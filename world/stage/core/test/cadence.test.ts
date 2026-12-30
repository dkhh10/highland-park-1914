import { describe, expect, it } from "vitest";
import { Cadence } from "../cadence";
/** A screen of `hz`; each picture needs `ms(t)` and holds up the refreshes meanwhile. */
const play = (s: number, ms: (t: number) => number, hz = 60) => { const c = new Cadence(), r = 1 / hz, shown: { t: number; dt: number }[] = []; let turns = 0, last = 1; for (let t = 0, dt = r; t < s; ) { const d = c.due(dt); if (d !== null) shown.push({ t, dt: d }); if (c.steps !== last) { turns++; last = c.steps; } dt = d === null ? r : Math.max(1, Math.ceil(ms(t) / 1000 / r - 1e-9)) * r; t += dt; } return { c, shown, turns }; };
const uneven = (l: { dt: number }[]) => l.filter((x, i) => i && Math.abs(x.dt - l[i - 1].dt) > 0.008).length / l.length;
describe("cadence", () => {
  it("leaves a quiet machine at the full rate, also with a late picture now and then", () => { const { c, shown, turns } = play(60, (t) => (Math.floor(t * 60) % 40 === 0 ? 25 : 9)); expect(turns).toBe(0); expect(c.steps).toBe(1); expect(shown.length).toBeGreaterThan(3300); });
  it("goes evenly at thirty where pictures take one, two refreshes by turns", () => { let k = 0; const { shown } = play(60, () => (k++ % 2 ? 24 : 12)); const l = shown.filter((x) => x.t > 2 && x.t < 4.4); expect(uneven(l)).toBeLessThan(0.02); expect(l[0].dt).toBeCloseTo(1 / 30, 3); });
  it("goes evenly at twenty where not even thirty is kept", () => { let k = 0; const l = play(60, () => (k++ % 2 ? 48 : 30)).shown.filter((x) => x.t > 3.5 && x.t < 6); expect(uneven(l)).toBeLessThan(0.02); expect(l[0].dt).toBeCloseTo(1 / 20, 3); });
  it("comes back when the machine is quiet again, and tries ever more rarely while it is not", () => { let k = 0; expect(play(60, (t) => (t < 20 && k++ % 2 ? 24 : 9)).c.steps).toBe(1); k = 0; expect(play(300, () => (k++ % 2 ? 24 : 12)).turns).toBeLessThan(60); });
  it("is at the full rate again a few seconds after a busy minute, and a machine that never keeps up stays even nearly all the time", () => { let k = 0; const l = play(90, (t) => (t < 60 ? (k++ % 2 ? 48 : 30) : 9)).shown.filter((x) => x.t > 85); expect(l.length).toBeGreaterThan(280); k = 0; expect(uneven(play(300, () => (k++ % 2 ? 24 : 12)).shown)).toBeLessThan(0.1); });
  it("loses no time, and leaves a faster screen its rate", () => { let k = 0; const { shown } = play(30, () => (k++ % 3 ? 5 : 24), 120); expect(shown.reduce((a, x) => a + x.dt, 0)).toBeCloseTo(30, 0); expect(play(10, () => 4, 120).shown.length).toBeGreaterThan(1150); });
});
