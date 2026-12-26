// Half a second after his arrival, or after his hands have begun something else, a working man is the same man at any picture rate and after a jump of the clock.
import { describe, expect, it } from "vitest";
import type { Year } from "../../contract";
import { apart, at, type Man } from "./same";

const CM = 0.01, RAD = 0.02;
/** The same moment of a lift: hips rise at up to 1.3 m/s (quick.test), so 1 cm is 0.008 s; with 0.067 a man one picture later in his lift counted as drawn wrongly. SHIFT: so much sooner or later may a crew lift (s; found: 0.27 at 10 pictures a second). Who is in the middle of a lift at another moment of it is not drawn wrongly (26 December). */
const SAME = 0.008, SHIFT = 0.4;
describe.each(["1914", "1913"] as Year[])("the same second of %s", (year) => {
  // two moments, for at one of them only some twenty men of 1914 are half a second and more at the same work
  const MOMENTS = [60, 83], refs = new Map<number, Map<string, Man>>(), first = async (s: number) => { if (!refs.has(s)) refs.set(s, await at(year, s, 1 / 30)); return refs.get(s)!; };
  it.each([["60 pictures a second", 1 / 60], ["10 pictures a second", 0.1], ["a jump of the clock", 0]] as const)("shows every working man where 30 pictures a second show him: %s", async (_, dt) => {
    const l = []; for (const s of MOMENTS) l.push(...apart(await first(s), await at(year, s, dt))); expect(l.length).toBeGreaterThan(35);
    expect(l.filter((e) => e.other || e.place > CM || e.turn > RAD).map((e) => `${e.id} ${e.op} ${e.place.toFixed(3)} m ${e.turn.toFixed(2)} rad`), "place given by the choreography").toEqual([]);
    expect(l.filter((e) => e.shift > SHIFT).map((e) => `${e.id} ${e.op} ${e.shift.toFixed(2)} s`), "earlier or later in what he does").toEqual([]);
    const same = l.filter((e) => e.shift <= SAME); expect(same.length).toBeGreaterThan(35);
    expect(same.filter((e) => e.feet > CM || e.hips > CM || e.head > CM).map((e) => `${e.id} ${e.op}: feet ${(e.feet * 100).toFixed(1)}, hips ${(e.hips * 100).toFixed(1)}, head ${(e.head * 100).toFixed(1)} cm`), "drawn man").toEqual([]);
  }, 600_000);
});
