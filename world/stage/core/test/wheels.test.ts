// Operation 33 of 1914: every wheel goes from its row to its hub in a man's hands, inside the operation the simulation gives him (D259).
import { describe, expect, it } from "vitest";
import { footing, holding, STEPS } from "../../handling";
import type { ManPose } from "../../contract";
import type { ChoreoB } from "../choreoB";
import { timetable, type WheelCrew } from "../wheels";
import { Plant } from "./helpers";

const crewOf = (p: Plant): WheelCrew => (Object.values(p.director as unknown as Record<string, unknown>).find((q) => q && typeof q === "object" && "wheels" in q) as ChoreoB).wheels;

describe("timetable", () => {
  it("fills the operation exactly and asks for no more than a man can do, down to 22 s", () => {
    for (const D of [22.1, 24, 30, 38.8, 56.6]) for (const late of [0, 3, -3]) {
      const { pieces, short } = timetable(D, 1.7, 2.3, false, late);
      expect(pieces[0].t0).toBe(0); expect(pieces[pieces.length - 1].t1).toBeCloseTo(D, 6);
      pieces.forEach((p, i) => { if (i) expect(p.t0).toBeCloseTo(pieces[i - 1].t1, 9); });
      if (short === 0) for (const p of pieces) { const s = STEPS.wheel.find((q) => q.phase === p.phase); if (s && p.phase !== "roll") expect(p.t1 - p.t0, `${p.phase} in ${D} s`).toBeGreaterThan(s.min - 1e-6); }
      expect(short).toBeLessThan(0.7);
    }
  });
});

describe("wheels of 1914", () => {
  it("are carried without a jump, by men who stand where the table wants them, and none is lost", () => {
    const p = new Plant("1914"); p.seek(455); const crew = crewOf(p), dt = 1 / 30, old = new Map<string, { m: Pick<ManPose, "x" | "z">; at: string; q: number[] }>(), order = new Map<string, string[]>();
    let far = 0, fast = 0, apart = 0;
    for (let t = 0; t < 280; t += dt) {
      const f = p.step(dt), now = new Set<string>();
      // on the car from the moment he lets go, and never both there and in his hands
      for (const m of f.men) if (m.handling?.part.startsWith("wheel")) { const on = f.cars.find((c) => c.id === m.handling!.carId)!.fitted!.includes(`wheel_${m.handling.at}`); expect(on, `${m.handling.at} ${m.handling.phase}`).toBe(["release", "start", "rundown", "tighten"].includes(m.handling.phase)); }
      for (const m of f.men) {
        const h = m.handling; if (!h?.part.startsWith("wheel")) continue; now.add(m.id);
        const car = f.cars.find((c) => c.id === h.carId)!, q = holding(h, m, car), pos = [q.x, q.y, q.z], o = old.get(m.id), plan = crew.plans.get(m.id)!, foot = footing(crew.jobNow(plan, h.at[0] === "f" ? 0 : 1, f.t), h.phase, h.u);
        apart = Math.max(apart, Math.hypot(foot.x - m.x, foot.z - m.z));
        if (o) { fast = Math.max(fast, Math.hypot(m.x - o.m.x, m.z - o.m.z) / dt); if (o.at === h.at) far = Math.max(far, Math.hypot(...pos.map((v, i) => v - o.q[i])) / dt); }
        old.set(m.id, { m: { x: m.x, z: m.z }, at: h.at, q: pos });
        const l = order.get(`${m.id}/${h.carId}`) ?? order.set(`${m.id}/${h.carId}`, []).get(`${m.id}/${h.carId}`)!; if (l[l.length - 1] !== `${h.at}.${h.phase}`) l.push(`${h.at}.${h.phase}`);
      }
      for (const id of old.keys()) if (!now.has(id)) old.delete(id);
      for (const n of crew.count) expect(n).toBeGreaterThanOrEqual(0);
      const stock = f.piles.filter((q) => q.id.includes("stock.wheels")); expect(stock.reduce((a, q) => a + q.count, 0)).toBe(crew.count.reduce((a, b) => a + b, 0));
    }
    expect(apart).toBeLessThan(0.001); // his feet are where the wheel's table has them
    expect(fast).toBeLessThan(2.3); expect(far).toBeLessThan(2.3); // m/s
    const full = [...order.values()].filter((l) => l.length > 14 && l[l.length - 1].endsWith("tighten") && l[0].endsWith("reach")), phases = STEPS.wheel.map((s) => s.phase);
    expect(full.length).toBeGreaterThan(3);
    for (const l of full) { const side = l[0][1]; expect(l).toEqual(["f", "r"].flatMap((e) => phases.map((s) => `${e}${side}.${s}`))); } // front wheel first (S143)
    expect(crew.tooShort.size).toBe(0);
  }, 200_000); // over a minute when the machine is busy
});
