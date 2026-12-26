// The dash with its steering column in both years (F88, F90), at whatever cars it is next brought, not only at that of the ride: no picture in which it moves with no palm
// at it, and it goes through nobody. Asked of what is drawn, so it does not matter how the choreography says it (red on 9e940d52, where 1913 had no table of grips).
// A spare one may be laid on the slide where the visitor does not see it (D253, F116), as in contact, stock and ride tests; what moves without a palm counts everywhere.
import { describe, expect, it } from "vitest";
import type { ManPose, StageFrame, Year } from "../../contract";
import { Plant } from "../../core/test/helpers";
import type { Look } from "../../core/test/led";
import { clash, DEEP, type Clash } from "./clash";
import { contact } from "./contact";

const CARS = 4, AFTER = 2.5;
const brings = (m: ManPose): boolean => (m.carrying === "dash" || m.handling?.part === "dash") && !!m.op?.includes(".op");
/** The time in which one dash is on its way: who has it, for which car, and in the seconds of the looks from when to when. */
interface Way { man: string; car: number; from: number; to: number }
/** An eye 3 m from the man, at the first cars at which a dash is taken up after `from` s of the plant, until some seconds after it is on. */
function watch(year: Year, from: number, seen: string[], ways: Way[] = []): (each: (l: Look) => void) => void {
  return (each) => {
    const p = new Plant(year); let f: StageFrame = p.seek(from), t = 0; const busy = new Set(f.men.filter(brings).map((m) => m.id));
    for (const end = from + 900; seen.length < CARS && p.t < end;) {
      f = p.step(0.1); for (const id of busy) if (!f.men.some((m) => m.id === id && brings(m))) busy.delete(id);
      const m = f.men.find((q) => brings(q) && !busy.has(q.id)); if (!m) continue; if (ways.length < 3 && ways.some((w) => w.man === m.id)) { busy.add(m.id); continue; } // three different men first: in 1914 that is one on each line
      const x = m.x - 3 * Math.sin(m.heading + 0.9), z = m.z - 3 * Math.cos(m.heading + 0.9), yaw = Math.atan2(x - m.x, z - m.z); let last = p.t, from_ = p.t; const way: Way = { man: m.id, car: -1, from: t, to: t }; ways.push(way);
      while (p.t < last + AFTER && p.t < from_ + 30) { f = p.step(1 / 30); if (f.men.some((q) => q.id === m.id && brings(q))) { last = p.t; way.to = t + 1 / 30; const w = f.men.find((q) => q.id === m.id)!; way.car = f.cars.map((c) => [Math.hypot(c.x - w.x, c.z - w.z), c.id]).sort((a, b) => a[0] - b[0])[0][1]; } t += 1 / 30; each({ t, shot: seen.length, year, at: [x, 1.6, z, yaw, 0], f, clock: 1, lines: false, plant: p.t }); }
      seen.push(`${m.id} from ${from_.toFixed(1)} s`); busy.add(m.id);
    }
  };
}
const DASH = /^(dash|steering)$/;
describe.each([["1913", 2740], ["1914", 1440]] as const)("the dash of %s", (year, from) => {
  it("never moves without a palm at it", async () => {
    const seen: string[] = [], r = await contact({ play: watch(year, from, seen) }); console.log(year, seen.join(", ")); expect(seen.length).toBe(CARS);
    expect([...r.bad, ...r.popped.filter((e) => e.view && !e.behind)].filter((e) => DASH.test(e.part)).map((e) => `${e.part} ${e.key} ${e.why} ${e.from.toFixed(1)}-${e.to.toFixed(1)} s, ${e.way.toFixed(2)} m, palm ${(e.mid * 100).toFixed(0)} cm`)).toEqual([]);
  }, 900_000);
  // Deeper than 3 cm (clash.ts, DEEP), of a dash that is in hands, let down, or (1913, old state) settles by itself in the 2.5 s after it was let go. Not asked: his own arms, which hold it, and in 1914 his thigh under it (as on 9e940d52); who works at a dash that is on, or stands at a kit
  // that lies: these are only written down.
  it("goes through nobody on its way", async () => {
    const seen: string[] = [], ways: Way[] = [], r = await clash({ play: watch(year, from, seen, ways) }), after = year === "1913" ? AFTER : 0; expect(seen.length).toBe(CARS);
    const rows = r.rows.filter((e) => e.kind === "man" && e.most > DEEP && /dash|steering/.test(e.b)), row = (e: Clash): string => `${e.a} ${Object.entries(e.limbs ?? {}).map(([k, v]) => `${k} ${(v * 100).toFixed(0)}`).join(", ")} cm in ${e.b}, ${e.from.toFixed(1)}-${e.to.toFixed(1)} s`;
    const counts = (e: Clash): boolean => { const own = e.b.match(/h\/dash\/(\w+)/)?.[1], limbs = Object.entries(e.limbs ?? {}).filter(([k, v]) => v > DEEP && !(ways.some((w) => w.man === e.a) && (year === "1914" ? /arm|thigh/ : /arm/).test(k)));
      return limbs.length > 0 && (own !== undefined || ways.some((w) => e.b.endsWith(`car ${w.car}`) && e.from < w.to + after && e.to > w.from)); };
    console.log(`${year}, not asked:\n  ${rows.filter((e) => !counts(e)).map(row).join("\n  ")}`); expect(rows.filter(counts).map(row)).toEqual([]);
  }, 900_000);
});
