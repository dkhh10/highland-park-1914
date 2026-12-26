// Nobody at the two heavy motor jobs is torn or pierced (F96, F97): asked of the men as they are drawn, cloth and all, at several cars.
import { describe, expect, it } from "vitest";
import { limbs, limbsIn } from "../../cars/test/clash";
import { contact, type Picture } from "../../cars/test/contact";
import { Plant } from "../../core/test/helpers";
import type { Look } from "../../core/test/led";
import { hidden, pierced } from "./through";

/** Share of a lower arm that may lie in his own cloth while he has hold, and on its way there or back for a moment: a sleeve that rests on a loose jacket does so to a tenth. */
const SLEEVE = 0.22, PASSING = 0.3;
/** What may stand in a man (m): cloth, and what gives under it. Bare limbs have 3 cm in the clash list, and 1 cm for the head; here his clothes count too, and a leg that steps over an iron. */
const TRUNK = 0.04, LEG = 0.06, HEAD = 0.01;
interface Seen { who: string; arm: number; way: number; deep: number; leg: number; what: string; head: number }
/** The men of a crew at a motor from the time `from` (s) for `secs`, six times a second. */
async function watch(year: "1913" | "1914", part: RegExp, runs: { from: number; secs: number; car: number }[]): Promise<Map<string, Seen>> {
  const all = new Map<string, Seen>();
  for (const { from, secs, car } of runs) {
    const p = new Plant(year), who = new Set<string>(); let n = 0; p.seek(from);
    await contact({ play: (each: (l: Look) => void) => { for (let t = 0; t < secs; t += 1 / 30) { const f = p.step(1 / 30), at = f.men.find((m) => m.handling?.carId === car && part.test(m.handling.part)); for (const m of f.men) if (m.handling?.carId === car && part.test(m.handling.part)) who.add(m.id); each({ t, shot: 0, year, at: at ? [at.x - 2.2, 1.7, at.z - 2, 0, 0] : [0, 1.7, 0, 0, 0], f, clock: 1, lines: false, plant: p.t }); } },
      look: (P: Picture) => {
        if (n++ % 5) return;
        for (const m of P.f.men) {
          if (!who.has(m.id) || m.handling?.carId !== car) continue; const d = P.drawn(m.id); if (!d) continue; const key = `${car} ${m.handling.part}.${m.handling.slot}`, s = all.get(key) ?? { who: m.id, arm: 0, way: 0, deep: 0, leg: 0, what: "", head: 0 }, h = hidden(d); all.set(key, s);
          const on = /lift|move|seat|start/.test(m.handling.phase) && m.handling.u > 0.05 ? "arm" : "way"; s[on] = Math.max(s[on], h.L, h.R); for (const q of pierced(d, P.now.values())) { const k = q.limb === "trunk" ? "deep" : "leg"; if (q.deep <= s[k]) continue; s[k] = q.deep; if (q.deep >= Math.max(s.deep, s.leg)) s.what = `${q.part} in ${q.limb}, ${m.handling.phase} ${m.handling.u.toFixed(2)}`; }
          const l = limbs(P, m.id)!.filter((x) => /head|neck/.test(x.name)); for (const q of P.now.values()) if (q.c.distanceTo(l[0].a) < 2.5) for (const [, e] of limbsIn(l, q, q.m.clone().invert())) s.head = Math.max(s.head, e);
        }
      } } as never);
  }
  for (const [k, s] of all) console.log(`${year} ${k} ${s.who}: arm in his cloth ${(s.arm * 100).toFixed(0)} %, on its way ${(s.way * 100).toFixed(0)} %, in his trunk ${(s.deep * 100).toFixed(1)} cm, in a leg ${(s.leg * 100).toFixed(1)} cm (${s.what}), head ${(s.head * 100).toFixed(1)} cm`);
  return all;
}
const wrong = (all: Map<string, Seen>): string[] => [...all].flatMap(([k, s]) => [...(s.arm > SLEEVE || s.way > PASSING ? [`${k}: ${(s.arm * 100).toFixed(0)} % of an arm gone, on its way ${(s.way * 100).toFixed(0)}`] : []), ...(s.deep > TRUNK || s.leg > LEG ? [`${k}: trunk ${(s.deep * 100).toFixed(1)}, leg ${(s.leg * 100).toFixed(1)} cm, ${s.what}`] : []), ...(s.head > HEAD ? [`${k}: head ${(s.head * 100).toFixed(1)} cm`] : [])]);

describe("the men at the motor", () => {
  it("carry it in 1913 with whole arms, and past wheel, bracket and frame", async () => {
    const all = await watch("1913", /^motor$/, [{ from: 2578, secs: 6.5, car: 2216 }, { from: 2697.5, secs: 7, car: 2219 }]); expect(all.size).toBe(8); expect(wrong(all)).toEqual([]);
  }, 1_500_000);
  it("let it down in 1914 clear of hoist, chain and guard iron", async () => {
    const all = await watch("1914", /^hoist_motor$/, [{ from: 1046, secs: 14, car: 700 }, { from: 921, secs: 14, car: 701 }]); expect(all.size).toBe(4); expect(wrong(all)).toEqual([]);
  }, 1_500_000);
});
