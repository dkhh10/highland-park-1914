// Nothing that rolls or walks may go through what stands in the hall (F36). The ways of the finished cars are followed to the end from every stand and
// every line; the trucks and the men are watched while the plant runs. What lies flat (rags, waste, spills, sweepings) may be rolled over.
import { writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Year } from "../../contract";
import { B, CAR } from "../../core/plan";
import { Plant } from "../../core/test/helpers";
import { wayOut, wayToKerb, type Way } from "../../core/way";
import { standing, type Standing } from "./footprint";

const FT = 0.3048, FLAT = /^(rag|waste|spill|sweep|litter|sawdust|decal)/;
/** A wheel with its hub cap (half width, half length, metres) at 0.71 m left and right; a truck; the trunk and legs of a man. */
const WHEEL = { x: 0.71, w: 0.12, l: CAR.wheelR }, TRUCK = { w: 0.375, l: 0.95, top: 0.9 }, MAN = 0.15;

/** A sleeve may brush a coat: the trunk above is an estimate and a cell is 5 cm. */
const BRUSH = 0.03;
/** Still open in the trucks' turn (core): its nose touches the door of the lift shaft for a quarter of a second. Delete when that is mended. */
const KNOWN = ["truck through shaft_door at X 762.5 Y 391.3"];

class Floor {
  readonly hits = new Map<string, { by: string; prop: Standing; deep: number; where: string }>();
  private readonly cells = new Map<string, number[]>();
  constructor(private readonly props: Standing[]) { props.forEach((p, i) => { for (let k = 0; k < p.cells.length; k += 4) { const q = `${Math.floor(p.cells[k] * 2)},${Math.floor(p.cells[k + 1] * 2)}`; (this.cells.get(q) ?? this.cells.set(q, []).get(q)!).push(i, k); } }); }
  /** A box on the floor, turned by h, between two heights. */
  box(by: string, when: string, x: number, z: number, h: number, w: number, l: number, lo: number, hi: number): void {
    const co = Math.cos(h), si = Math.sin(h), r = Math.hypot(w, l);
    for (let a = Math.floor((x - r) * 2); a <= Math.floor((x + r) * 2); a++) for (let b = Math.floor((z - r) * 2); b <= Math.floor((z + r) * 2); b++) {
      const c = this.cells.get(`${a},${b}`) ?? [];
      for (let i = 0; i < c.length; i += 2) {
        const prop = this.props[c[i]], q = prop.cells, k = c[i + 1], dx = q[k] - x, dz = q[k + 1] - z, deep = Math.min(w - Math.abs(co * dx - si * dz), l - Math.abs(si * dx + co * dz));
        if (deep < 0 || q[k + 3] < lo || q[k + 2] > hi) continue;
        const id = `${by} ${prop.part} ${prop.row}`, o = this.hits.get(id);
        if (!o) this.hits.set(id, { by, prop, deep, where: when }); else if (deep > o.deep) { o.deep = deep; o.where = when; }
      }
    }
  }
  car(by: string, when: string, x: number, z: number, h: number): void {
    const s = Math.sin(h), c = Math.cos(h);
    for (const u of [-WHEEL.x, WHEEL.x]) for (const v of [-CAR.axle, CAR.axle]) this.box(by, when, x + c * u + s * v, z - s * u + c * v, h, WHEEL.w, WHEEL.l, 0, 2 * WHEEL.l);
  }
  list(name: string): string[] {
    const l = [...this.hits.values()].filter((q) => q.by === "car" || q.deep > BRUSH).map((q) => `${q.by} through ${q.prop.part} at X ${(q.prop.at[0] / FT).toFixed(1)} Y ${(q.prop.at[1] / FT).toFixed(1)}, ${(q.deep * 100).toFixed(0)} cm, ${q.where}`).filter((s) => !KNOWN.some((k) => s.startsWith(k))).sort();
    if (process.env.CLEAR_OUT) writeFileSync(`${process.env.CLEAR_OUT}_${name}.txt`, l.join("\n") + "\n");
    return l;
  }
}
const props = (year: Year) => standing(year, 0.02, 1.8, (n, c) => c === "object" && !FLAT.test(n));

describe("what stands in the hall", () => {
  it("is in the way of no finished car, from any stand of 1913 and any line of 1914", async () => {
    for (const y of ["1913", "1914"] as const) {
      const F = new Floor(await props(y));
      const go = (from: string, w: Way) => { for (let s = 0; s <= w.total; s += 0.15) { const p = w.at(s); if (p.x > 820 * FT) break; F.car("car", `from ${from} after ${s.toFixed(1)} m`, p.x, p.z, p.heading); } };
      if (y === "1913") for (let i = 0; i < 100; i++) go(`stand ${i}`, wayOut(i));
      else for (const l of [1, 2, 3] as const) go(`line ${l}`, wayToKerb(l, B.starterM, 0));
      expect(F.list(`cars_${y}`)).toEqual([]);
    }
  }, 300_000);
  for (const y of ["1913", "1914"] as const) it(`is in the way of no truck and no man, ${y}`, async () => {
    const F = new Floor(await props(y)), P = new Plant(y);
    for (let t = 0; t < Number(process.env.CLEAR_S ?? 120); t += 0.25) {
      const f = P.step(0.25), when = `at ${t.toFixed(1)} s`;
      for (const c of f.trucks) if (c.rolled) F.box("truck", `${when} ${c.id}`, c.x, c.z, c.heading, TRUCK.w, TRUCK.l, 0, TRUCK.top);
      for (const m of f.men) if (m.speed > 0.05 && m.y < 0.05) F.box("man", `${when} ${m.id} ${m.action} X ${(m.x / FT).toFixed(1)} Y ${(-m.z / FT).toFixed(1)} ${m.op ?? ""}`, m.x, m.z, 0, MAN, MAN, 0.12, 1.7);
    }
    expect(F.list(`moving_${y}`)).toEqual([]);
  }, 400_000);
});
