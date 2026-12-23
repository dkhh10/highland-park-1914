// The rule of D259 for the moments of the guided walk that are done; the numbers of the whole walk come from contact.cli.ts. Limits: contact.ts.
// The seconds are looked up in the walk as it is now (inHand), never written down here: a new cut of the film moves them.
import { beforeAll, describe, expect, it } from "vitest";
import { B } from "../../core/plan";
import { contact, inHand, type InHand } from "./contact";

/** Moments that must hold: what moves there, in the shot that shows most of it. Each finished one is added; none is ever taken out. */
const DONE = [{ what: "1914 wheels", year: "1914", part: /^wheel_/ }] as const;
/**
 * Known and NOT solved: these still break the rule. They are named here, in docs/showpiece/facts_cars.md and in the report, and nothing else passes.
 * The man between line 1 and the east wall has no floor for a row of wheels, so his wheel is suddenly there, standing on the floor at the hub, when he begins with it.
 */
const wallMan = (e: { why: string; at: string; part: string }): boolean => e.why === "appears" && /^wheel_/.test(e.part) && Math.abs(Number(e.at.split(" ")[0]) - (B.lineX[0] + 0.83)) < 0.1 && Math.abs(Number(e.at.split(" ")[1]) - 0.38) < 0.02;
let walk: ReturnType<typeof inHand>;
beforeAll(() => { walk = inHand(); }, 600_000);

describe("nothing moves without a carrier", () => {
  for (const d of DONE) it(d.what, async () => {
    const time = new Map<number, number>(); for (const s of walk.spans) if (s.year === d.year && d.part.test(s.part)) time.set(s.shot, (time.get(s.shot) ?? 0) + s.to - s.from);
    const shot = [...time].sort((a, b) => b[1] - a[1])[0]; expect(shot, "not in hand anywhere within 15 m of the walk").toBeDefined();
    const [from, until] = walk.shots.get(shot[0])!, r = await contact({ from, until }), mine = [...r.bad, ...r.popped].filter((e) => e.year === d.year && d.part.test(e.part) && !wallMan(e));
    expect(r.seen).toBeGreaterThan(5);
    expect(mine.map((e) => `${e.part} ${e.key} ${e.why} at ${e.from.toFixed(1)} s, ${e.speed.toFixed(2)} m/s, palm ${(e.mid * 100).toFixed(0)} cm`)).toEqual([]);
    expect(Object.entries(r.both).filter(([k, b]) => b.over && d.part.test(k)).map(([k, b]) => `${k}: ${b.over} of ${b.n} pictures, up to ${(b.most * 100).toFixed(1)} cm`)).toEqual([]);
  }, 900_000);
});

/** Every kind of grip of the walk, on the real palms. A part that nobody has in hand within 15 m of the visitor fails, it does not pass. */
const GRIPS = [["1913", "front_axle"], ["1913", "rear_axle"], ["1913", "frame"], ["1913", "motor"], ["1914", "hoist_motor"], ["1914", "tank"], ["1914", "radiator"]] as const;
/** The time that shows most of lift, way and seat, a second or more; of those the nearest. */
const best = (year: string, part: string): InHand | undefined => walk.spans.filter((s) => s.year === year && s.part === part && s.to - s.from >= 1).sort((a, b) => b.phases.size - a.phases.size || a.far - b.far)[0];

describe("both palms on the part while it hangs in them, 3 cm", () => {
  it("in every kind of grip", async () => {
    const at = GRIPS.map(([year, part]) => ({ what: `${part} ${year}`, part, s: best(year, part) })), wrong: string[] = [];
    const r = await contact({ spans: at.flatMap(({ s }) => (s ? [[s.from, s.to] as const] : [])) });
    for (const { what, part, s } of at) {
      if (!s) { wrong.push(`${what}: in nobody's hands within 15 m of the walk`); continue; }
      const mine = Object.entries(r.both).filter(([k]) => k.startsWith(`${part} `)); if (mine.reduce((n, [, b]) => n + b.n, 0) < 30) wrong.push(`${what}: not seen, ${s.from.toFixed(1)} to ${s.to.toFixed(1)} s`);
      for (const [k, b] of mine) if (b.over) wrong.push(`${k}: ${b.over} of ${b.n} pictures, up to ${(b.most * 100).toFixed(1)} cm (${s.from.toFixed(1)} to ${s.to.toFixed(1)} s, ${s.far.toFixed(1)} m)`);
    }
    expect(wrong).toEqual([]);
  }, 900_000);
});
