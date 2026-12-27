// To the other year and back (F135): he comes back to the car he left, at a moment it really has; and a car that is taken out has its counterpart in the other year.
import { describe, expect, it } from "vitest";
import type { WorkerLike } from "../../../../sim/worker/client";
import type { Year } from "../../contract";
import { later, PlantHost, takenSoon } from "../away";
import { spoken, stepOf, type StepKey } from "../need";
import { YearSim } from "../simhost";
import { OPENING } from "../tour";

/** The worker without a browser, as in away.test.ts. */
function worker(): WorkerLike {
  const to: ((e: { data: unknown }) => void)[] = [], host = new PlantHost((m) => { const data = structuredClone(m); setTimeout(() => to.forEach((l) => l({ data })), 0); });
  return { postMessage(m) { const c = structuredClone(m); setTimeout(() => host.handle(c as never), 0); }, addEventListener(_, l) { to.push(l); } };
}
const open = async (y: Year): Promise<YearSim> => { const s = new YearSim(y, 1, worker()); await s.load(() => undefined); await s.seekAway(OPENING[y]); return s; };
const NEXT: Record<Year, readonly StepKey[]> = { "1913": ["wheels", "motor", "dash", "muffler", "radiator", "water"], "1914": ["tank", "motor", "dash", "muffler", "wheels", "radiator"] };

describe.each(["1913", "1914"] as const)("%s", (year) => {
  it("his own car, at the step he comes back with", async () => {
    const s = await open(year), out: string[] = []; let n = 0, there = 0, id = 0; const seen = new Set<number>();
    for (let i = 0; i < 10; i++) {
      const cars = s.director.choreo.cars.map((c) => c.id).filter((c) => { const q = s.director.about(c); return !!q && !seen.has(c) && later(year, "radiator", stepOf(q.part)); }), own = cars[(i * 37) % cars.length], q = s.director.about(own)!, now = stepOf(spoken(q)); seen.add(own);
      const step = NEXT[year].find((k) => !later(year, now, k)) ?? "radiator", from = s.t, t0 = performance.now(), u = await s.findAway({ step, ahead: 5, limit: 900, own, x: q.x, z: q.z, only: true }), w = u === null ? null : s.director.about(u); n++;
      out.push(`${year} car ${own} at ${now}, crew ${q.crew}, asked for ${step}: car ${u} at ${w && spoken(w)}, ${w?.going ? "going on" : `in ${w?.soon?.toFixed(1)} s`}; ${((s.t - from) / 1000).toFixed(0)} s of the plant, ${(performance.now() - t0).toFixed(0)} ms`);
      expect(u, "his own car").toBe(own); expect(w).not.toBeNull(); if (stepOf(w!.part) === step) there++; id = own;
    }
    console.log(`${out.join("\n")}\nat the step ${there} of ${n}`); expect(there).toBeGreaterThanOrEqual(n - 2); void id;
  }, 300_000);
  it("his own car at its last work, and as a finished one: never another one (F135)", async () => {
    const s = await open(year), out: string[] = []; let n = 0; const seen = new Set<number>();
    for (let i = 0; i < 260 && n < 8; i++) {
      await s.stepTo(s.t + 5000); const own = s.director.choreo.cars.map((c) => c.id).find((c) => { const q = s.director.about(c); return c > 0 && !!q && !seen.has(c) && (stepOf(q.part) === "water" && !q.finish || (year === "1914" ? stepOf(q.part) === "radiator" : stepOf(q.part) === "small")); }); if (own === undefined) continue; seen.add(own); n++;
      const q = s.director.about(own)!, u = await s.findAway({ step: "water", ahead: 5, limit: 1800, own, x: q.x, z: q.z, only: true }), w = u === null ? null : s.director.about(u); out.push(`${year} car ${own} at ${q.part}: car ${u} at ${w?.part} ${w?.out ?? ""} ${w?.finish ? "finishing" : ""}`); expect(u, out.join("\n")).toBe(own); expect(w).not.toBeNull();
    } console.log(out.join("\n")); expect(n).toBeGreaterThan(4);
  }, 300_000);
  it("a finished car that is taken out just now", async () => {
    const s = await open(year); for (let i = 0; i < 3; i++) { const t0 = performance.now(), from = s.t, u = await s.findAway({ step: "out", ahead: 5, limit: 420, own: null, x: 245, z: -84 }), q = u === null ? null : s.director.about(u);
      console.log(`${year} out: car ${u} ${q?.out}, ${((s.t - from) / 1000).toFixed(0)} s of the plant, ${(performance.now() - t0).toFixed(0)} ms`); expect(q?.part).toBe("out"); expect(takenSoon(q!, s.director), q!.out).toBe(true); expect(["comes", "hands"]).toContain(q!.out);
      let rolls = false; for (let k = 0; k < 400 && !rolls; k++) { await s.stepTo(s.t + 100); rolls = s.director.about(u!)?.out === "rolls"; } expect(rolls, "it is then taken out").toBe(true); }
  }, 300_000);
});
it("1914: from a finished car on the chain straight to its driver", async () => {
  const s = await open("1914"); let own: number | undefined; for (let i = 0; i < 600 && own === undefined; i++) { await s.stepTo(s.t + 1000); own = s.director.choreo.cars.map((c) => c.id).find((c) => { const q = s.director.about(c); return c > 0 && q?.out === "line" && (q.soon ?? 0) > 60; }); }
  const q = s.director.about(own!)!, t0 = performance.now(), from = s.t; console.log(`car ${own}, ${q.soon?.toFixed(0)} s to the end`); expect(await s.onAway(own!, 900)).toBe(true); const w = s.director.about(own!)!; console.log(`${w.out} after ${((s.t - from) / 1000).toFixed(0)} s of the plant, ${(performance.now() - t0).toFixed(0)} ms`); expect(["comes", "hands"]).toContain(w.out);
}, 300_000);
