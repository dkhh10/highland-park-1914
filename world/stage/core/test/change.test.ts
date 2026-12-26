// The change of year as the ride has it (core/change.ts): who is in the picture at which moment.
import { describe, expect, it } from "vitest";
import type { StageFrame, Year } from "../../contract";
import { Change } from "../change";

const at = (z: number) => ({ id: `${z}`, x: 0, y: 0, z });
const FAR = [-1, 1, 5, 12, 30, 70, 140], F = { men: FAR.map((d) => at(-d)), cars: FAR.map((d) => at(-d)), trucks: [], piles: [], events: [] } as unknown as StageFrame;

describe("the change of year on the ride", () => {
  it("never lets a body go over half seen, stops nobody, empties the hall before it turns, and has everybody there afterwards", () => {
    let year = "1913" as Year, held = false, men = FAR.length, most = 0; const seen: { t: number; year: Year; men: number; cars: number }[] = [];
    const c = new Change({ hold: () => { held = true; expect(men, "bodies in the held picture").toBe(0); }, reveal: () => undefined, release: () => { held = false; }, turn: (y) => { year = y; } });
    c.start("1914", false, true);
    for (let t = 0; c.running; t += 1 / 60) {
      c.advance(1 / 60); if (!c.running) break;
      const f = c.view(F, 0), n = f.men.length + f.cars.length;
      expect(c.pace).toBe(1);
      if (year === "1914" && f.men.length) most = Math.max(most, f.men.length - f.cars.length); // the cars first
      men = n; seen.push({ t, year, men: f.men.length, cars: f.cars.length });
    }
    expect(held).toBe(false); expect(most).toBe(0);
    const old = seen.filter((s) => s.year === "1913").map((s) => s.men), now = seen.filter((s) => s.year === "1914").map((s) => s.men);
    old.forEach((n, i) => { if (i) expect(n).toBeLessThanOrEqual(old[i - 1]); }); now.forEach((n, i) => { if (i) expect(n).toBeGreaterThanOrEqual(now[i - 1]); });
    expect(old[old.length - 1]).toBe(0); expect(now[0]).toBe(0);
    expect(c.view(F, 0)).toBe(F);
  });
  it("shows the men of 1914 on the ride at their places from the first moment they are seen: nobody walks up, nobody is seen half there while the line is still empty", () => {
    let year = "1913" as Year, held = 0; const G = { men: [{ id: "w32", x: -1, y: 0, z: -2, heading: 1, action: "wait", speed: 0, handling: null }], cars: [], trucks: [], piles: [], events: [] } as unknown as StageFrame, c = new Change({ hold: () => { held++; }, reveal: () => undefined, release: () => undefined, turn: (y) => { year = y; } });
    c.start("1914", false, true); let bare = 0, there = 0;
    for (; c.running; ) { c.advance(1 / 60); if (year === "1913" || !c.running) continue; const f = c.view(G, 0, 0); if (!f.men.length) { bare++; expect(there).toBe(0); } else { there++; expect(f.men[0]).toBe(G.men[0]); } }
    expect(bare).toBeGreaterThan(60); expect(there).toBeGreaterThan(30); expect(held).toBe(2); // each of the two dissolves begins on a hall without bodies
  });
  it("with a car of his own, lets the men beside the visitor walk up to their places: nobody jumps, nobody is quicker than a brisk walk, all stand where they belong before it is over", () => {
    let year = "1913" as Year; const c = new Change({ hold: () => undefined, reveal: () => undefined, release: () => undefined, turn: (y) => { year = y; } }), man = (id: string, x: number, z: number) => ({ id, x, y: 0, z, heading: 1, action: "wait", speed: 0, handling: null }), G = { men: [man("w32", -1, -2), man("w33", 1.2, -2.1), man("w34", -1, -2.7), man("w9", -4, -2)], cars: [], trucks: [], piles: [], events: [] } as unknown as StageFrame;
    c.keep("1914"); c.gate = false; const was = new Map<string, number>(), first = new Map<string, number>(); let most = 0, walked = 0;
    for (; c.running; ) {
      c.advance(1 / 60); if (year === "1913" || !c.running) continue;
      const f = c.view(G, 0, 0), at = (id: string) => f.men.find((m) => m.id === id)?.z; if (f.men.some((m) => m.action === "walk")) walked++;
      for (const m of f.men) { const z = was.get(m.id); if (z === undefined) first.set(m.id, m.z); else most = Math.max(most, Math.abs(m.z - z) * 60); was.set(m.id, m.z); if (m.action === "walk") expect(m.speed).toBeGreaterThan(0); }
      if (at("w32") !== undefined && at("w34") !== undefined) expect(at("w32")! - at("w34")!).toBeGreaterThan(0.45);
    }
    expect(walked).toBeGreaterThan(60); expect(most).toBeGreaterThan(1); expect(most).toBeLessThan(1.8); // m/s: the fastest walk of the choreography
    expect(first.get("w32")).toBeLessThan(-3.5); expect(first.get("w9")).toBe(-2); // who is not beside him is simply there
    for (const m of G.men) expect(was.get(m.id)).toBeCloseTo(m.z, 2); expect(c.view(G, 0, 0)).toBe(G);
  });
  it("leaves the key's change as it was: in full the first time, then short", () => {
    const c = new Change({ hold: () => undefined, reveal: () => undefined, release: () => undefined, turn: () => undefined }), long = () => { let t = 0; for (; c.running; t += 1 / 60) c.advance(1 / 60); return t; };
    c.start("1914"); expect(long()).toBeCloseTo(6.95, 1); c.start("1914"); expect(long()).toBeCloseTo(1.1, 1); expect(c.view(F, 0)).toBe(F);
  });
});
