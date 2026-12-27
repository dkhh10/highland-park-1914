import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Plant } from "../../core/test/helpers";
import { LOOKS_OF, castOf } from "../../men/cast";
import { wardrobeOf } from "../../men/index";
import { numberOf } from "../../men/timing";
import { overlay } from "../../core/overlay";
import { Clock, along } from "../scene";
import { HERO, SCENES } from "../scenes";
import { Story } from "../story";

const calls: string[] = [];
const story = () => { calls.length = 0; return new Story(SCENES, { hold: () => calls.push("hold"), reveal: () => undefined, release: () => undefined, place: (s) => calls.push(s.id), words: (b) => calls.push(b), time: () => undefined, over: (f) => calls.push(`over ${f}`) }); };

describe("the clock of a scene", () => {
  it("never runs back, has no jump, and is the integral of its pace", () => {
    for (const q of SCENES) {
      const c = new Clock(q.plant.from, q.plant.pace); let sum = q.plant.from, was = c.at(0);
      for (let i = 1; i <= q.seconds * 1000; i++) { const now = c.at(i / 1000); expect(now.plant).toBeGreaterThanOrEqual(was.plant); sum += (now.rate + was.rate) / 2000; was = now; }
      expect(was.plant).toBeCloseTo(sum, 1);
    }
  });
  it("1914 rests until the jolt and ends at the pace of life", () => {
    const q = SCENES.find((s) => s.year === "1914")!, c = new Clock(q.plant.from, q.plant.pace);
    expect(c.at(q.jolt!).plant).toBe(q.plant.from); expect(c.at(q.jolt! + 0.1).rate).toBeGreaterThan(1);
    for (let s = q.seconds - 5; s <= q.seconds; s += 0.1) expect(c.at(s).rate).toBeCloseTo(1, 5);
  });
  it("the eye does not move once the chain has taken hold", () => {
    const q = SCENES.find((s) => s.year === "1914")!, at = along(q.camera as never, q.jolt!);
    for (let s = q.jolt!; s <= q.seconds; s += 0.25) along(q.camera as never, s).forEach((v, i) => expect(v).toBeCloseTo(at[i], 9));
  });
  it("one scene goes over into the next from the same place", () => {
    const [a, b] = SCENES, end = along(a.camera as never, a.seconds), start = along(b.camera as never, 0); end.forEach((v, i) => expect(start[i]).toBeCloseTo(v, 9));
  });
});
describe("the story", () => {
  it("plays through, shows an empty hall between the years, and leaves nothing switched on", () => {
    const s = story(), f = { men: [1], cars: [1], trucks: [1], piles: [1], events: [1] } as never; s.start(); let empty = 0;
    for (let i = 0; i < 6000 && s.running; i++) { s.advance(1 / 60); if (s.running && s.view(f).men.length === 0) empty++; }
    expect(calls).toEqual(["tangle", "1913", "hold", "hold", "floor", "hold", "1914", "over true"]);
    expect(empty / 60).toBeGreaterThan(3); expect(empty / 60).toBeLessThan(7);
    expect([overlay.on, overlay.kept, overlay.cars, overlay.shown, overlay.window]).toEqual([false, null, true, 0, 600]);
  });
});
describe("one man in both years", () => {
  const b = readFileSync("assets/stage/men/crowd.bin"), w = wardrobeOf({ parts: JSON.parse(b.subarray(4, 4 + b.readUInt32LE(0)).toString()).parts } as never);
  it("has the same clothes, head and colours, and nobody else is changed", () => {
    const others = [castOf(5, w, "1913"), castOf(5, w, "1914")];
    for (const y of ["1913", "1914"] as const) LOOKS_OF[y] = { [numberOf(HERO[y])]: HERO.looks };
    const [a, c] = (["1913", "1914"] as const).map((y) => castOf(numberOf(HERO[y]), w, y));
    expect([a.outfit, a.head, a.tints]).toEqual([c.outfit, c.head, c.tints]); expect(Math.abs(a.scale - c.scale)).toBeLessThan(0.04);
    expect([castOf(5, w, "1913"), castOf(5, w, "1914")]).toEqual(others); delete LOOKS_OF["1913"]; delete LOOKS_OF["1914"];
  });
  it("puts wheels on in both, near the same spot, where the eye looks", () => {
    const at = (year: "1913" | "1914", from: number, to: number) => { const p = new Plant(year); p.seek(from - 5); const out: { x: number; z: number; op?: string | null }[] = []; for (let t = from; t <= to; t += 1) { const m = p.to(t).men.find((q) => q.id === HERO[year])!; if (m.action === "work") out.push({ x: m.x, z: m.z, op: m.op }); } return out; };
    const a = at("1913", 809, 830), c = at("1914", 209, 219); expect(a.length).toBeGreaterThan(3); expect(c.length).toBeGreaterThan(5);
    expect(Math.hypot(a[0].x - c[0].x, a[0].z - c[0].z)).toBeLessThan(4);
  }, 120000);
});
