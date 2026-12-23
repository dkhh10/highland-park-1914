import { describe, expect, it } from "vitest";
import { Plant } from "../../core/test/helpers";
import type { Year } from "../../contract";
import { standing, type Standing } from "./footprint";

const FT = 0.3048;
/** Tyres of a car as boxes in its own frame (m): x across, z along, both ways from the wheel's middle; hub caps included. */
const TYRE = { x: 0.711, z: 1.27, w: 0.07, l: 0.36, top: 0.76 }, TRUCK = { w: 0.45, l: 0.85, top: 0.9 }, MAN = 0.2;
interface Hit { s: number; prop: Standing; by: string; n: number; first: number }

/** Every thing on the floor that a rolling car, a rolling truck or a walking man goes through within `seconds`. */
async function through(year: Year, seconds: number, dt: number): Promise<Hit[]> {
  const props = await standing(year, 0.06, 1.8, (n, c) => c === "object" || /^column/.test(n)), cells = new Map<string, number[]>(), G = 0.5; // cells of half a metre to find them quickly
  props.forEach((p, i) => { for (let k = 0; k < p.cells.length; k += 4) { const q = `${Math.floor(p.cells[k] / G)},${Math.floor(p.cells[k + 1] / G)}`; (cells.get(q) ?? cells.set(q, []).get(q)!).push(i, k); } });
  const hits = new Map<string, Hit>(), P = new Plant(year);
  const box = (t: number, by: string, x: number, z: number, h: number, w: number, l: number, lo: number, hi: number) => {
    const co = Math.cos(h), si = Math.sin(h), r = Math.hypot(w, l);
    for (let a = Math.floor((x - r) / G); a <= Math.floor((x + r) / G); a++) for (let b = Math.floor((z - r) / G); b <= Math.floor((z + r) / G); b++) {
      const c = cells.get(`${a},${b}`); if (!c) continue;
      for (let i = 0; i < c.length; i += 2) {
        const p = props[c[i]], k = c[i + 1], dx = p.cells[k] - x, dz = p.cells[k + 1] - z, u = co * dx - si * dz, v = si * dx + co * dz;
        if (Math.abs(u) > w || Math.abs(v) > l || p.cells[k + 3] < lo || p.cells[k + 2] > hi) continue;
        const id = `${p.part}#${p.row} ${by}`, o = hits.get(id), deep = Math.min(w - Math.abs(u), l - Math.abs(v));
        if (o) { o.n++; o.s = Math.max(o.s, deep); } else hits.set(id, { s: deep, prop: p, by, n: 1, first: t });
      }
    }
  };
  for (let t = 0; t < seconds; t += dt) {
    const f = P.step(dt);
    for (const c of f.cars) if (c.rolled !== 0) for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const x = c.x + Math.cos(c.heading) * sx * TYRE.x + Math.sin(c.heading) * sz * TYRE.z, z = c.z - Math.sin(c.heading) * sx * TYRE.x + Math.cos(c.heading) * sz * TYRE.z;
      box(t, "car", x, z, c.heading, TYRE.w, TYRE.l, c.y, c.y + TYRE.top);
    }
    for (const c of f.trucks) if (c.rolled !== 0) box(t, "truck", c.x, c.z, c.heading, TRUCK.w, TRUCK.l, 0, TRUCK.top);
    for (const m of f.men) if (m.speed > 0.05 && m.y < 0.05) box(t, "man", m.x, m.z, 0, MAN, MAN, 0.25, 1.7);
  }
  return [...hits.values()].sort((a, b) => a.by.localeCompare(b.by) || a.prop.at[1] - b.prop.at[1]);
}

import { writeFileSync } from "node:fs";
describe("what moves", () => {
  for (const y of ["1913", "1914"] as const) it(`goes through nothing that stands in the hall, ${y}`, async () => {
    const h = await through(y, Number(process.env.CLEAR_S ?? 600), Number(process.env.CLEAR_DT ?? 0.2));
    if (process.env.CLEAR_OUT) writeFileSync(`${process.env.CLEAR_OUT}_${y}.txt`, h.map((q) => `${q.by} ${q.prop.part} ${(q.prop.at[0] / FT).toFixed(1)} ${(q.prop.at[1] / FT).toFixed(1)} ${(q.s * 100).toFixed(0)} ${q.n} ${q.first.toFixed(1)}`).join("\n") + "\n");
    expect(h.map((q) => `${q.by} through ${q.prop.part} at X ${(q.prop.at[0] / FT).toFixed(1)} Y ${(q.prop.at[1] / FT).toFixed(1)}, ${(q.s * 100).toFixed(0)} cm deep, ${q.n} times, first at ${q.first.toFixed(1)} s`)).toEqual([]);
  }, 400_000);
});
