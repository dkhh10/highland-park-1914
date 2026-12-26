// A plant that was brought to a scene in its worker is the same, man for man, as one that the page itself brought there, and goes on in the same way.
import { describe, expect, it } from "vitest";
import type { WorkerLike } from "../../../../sim/worker/client";
import type { StageFrame, Year } from "../../contract";
import { Ahead } from "../ahead";
import { PlantHost } from "../away";
import { RIDE } from "../ride";
import { YearSim } from "../simhost";

/** The worker without a browser: messages are copied, as postMessage does it. */
function worker(): WorkerLike {
  const to: ((e: { data: unknown }) => void)[] = [], host = new PlantHost((m) => { const data = structuredClone(m); setTimeout(() => to.forEach((l) => l({ data })), 0); });
  return { postMessage(m) { const c = structuredClone(m); setTimeout(() => host.handle(c as never), 0); }, addEventListener(_, l) { to.push(l); } };
}
const seen = (f: StageFrame): string => JSON.stringify([f.t, f.men, f.cars, f.trucks, f.piles, f.chains]);
async function plant(y: Year): Promise<YearSim> { const s = new YearSim(y, 1, worker()); await s.load(() => undefined); return s; }

describe.each(["1913", "1914"] as Year[])("a plant of %s from its worker", (y) => {
  it("shows the same as one brought there by the page, in the scenes of the ride and after them", async () => {
    for (const s of RIDE[y].scenes.filter((q) => (q.lead?.[0] ?? 0) < 60).slice(1, 4)) {
      const [here, away] = [await plant(y), await plant(y)], lead = s.lead ?? [8, 0.1] as const;
      const a = seen(await here.seek(s.from, ...lead)), b = seen(await away.seekAway(s.from, ...lead)); expect(b === a, `${s.from}`).toBe(true);
      for (let i = 1; i <= 100; i++) { const t = here.t + 100, p = seen(await here.stepTo(t)), q = seen(await away.stepTo(t)); expect(q === p, `${s.from} + ${i / 10} s`).toBe(true); }
    }
  }, 240_000);
});
it("a scene that is asked for before it is ready is waited for, not begun again", async () => {
  const next = new Ahead((y) => new YearSim(y, 1, worker())), now = await plant("1914"), s = { from: 90, lead: [8, 0.1] as [number, number] };
  next.load(); for (let i = 0; i < 2000 && !next.log.some((l) => /begun/.test(l)); i++) { next.prepare("1914", s, 0.1); await new Promise((ok) => setTimeout(ok, 5)); }
  const there = next.take("1914", 90, now); expect(there).toBeInstanceOf(Promise);
  const got = (await there)!; expect(got).not.toBe(now); expect(got.t - got.origin).toBeCloseTo(90_000, 3); expect(next.take("1914", 90, got)).toBeNull();
}, 120_000);
