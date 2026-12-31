import { existsSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import chassis from "../../../../sim/params/chassis_B.json";
import table from "../../../../assets/stage/music/music.json";
import type { Scene } from "../../story/scene";
import { SCENES } from "../../story/scenes";
import { BAR, BEAT, CHAIN_SPEED, MUSIC, chosen, plan, type Plan } from "../beat";
import { CHAIN_PITCH } from "../score";
import { noise } from "../rooms";

const film = (...q: [string, number][]): Scene[] => [["question", 6], ...q, ["gate", 11]].map(([id, seconds]) => ({ id, seconds, year: id === "question" ? "1913" : "1914", ...(id === "gate" ? { aside: "gate" } : {}), ...(id === "jolt" ? { jolt: 0.02 } : {}), plant: { pace: [[0, 1]] } }) as unknown as Scene);
const near = (x: number, step: number) => Math.abs(x / step - Math.round(x / step));
/** What has to be true of the music in any cut. */
function holds(p: Plan, wide: number[], whole = 2): void {
  const last = (p.cut - p.from) / BAR; expect(near(p.from, BEAT)).toBeLessThan(1e-6); expect(last - Math.floor(last), "cut in the middle of a bar").toBeGreaterThan(0.24); expect(last - Math.floor(last)).toBeLessThan(0.76);
  expect(p.layers.length).toBe(4); p.layers.forEach((t, i) => { expect(near(t - p.from, BAR)).toBeLessThan(1e-6); if (i) expect(t).toBeGreaterThan(p.layers[i - 1]); });
  expect((p.cut - p.layers[3]) / BAR, "the last layer stands whole").toBeGreaterThan(whole); expect(p.bar).toBeGreaterThanOrEqual(0); expect(p.bar + Math.floor(last)).toBe(table.bars - 1);
  for (const w of wide) expect(Math.min(...p.layers.map((t) => Math.abs(t - w)))).toBeLessThan(BAR * 1.1);
}
describe("the tick of the chain", () => {
  it("is a link of the chain at its sourced speed, on one of three lines, and the music is written to it", () => {
    const v = chassis.params.find((q) => q.id === "chassis.B.chain.speed")!; expect(v.unit).toBe("in/min"); expect(CHAIN_SPEED).toBeCloseTo(((v.value as number) * 0.0254) / 60, 9);
    expect(BEAT).toBeCloseTo(CHAIN_PITCH / CHAIN_SPEED / 3, 9); expect(BAR).toBeCloseTo(2 * BEAT, 6);
  });
  it("runs from the jolt to the gate, not at the gate, and after it to the end of the day on the same grid; the music ends with the gate (D594), in the present cut", () => {
    const p = plan()!, sum = (from: string, to: string) => { const a = SCENES.findIndex((q) => q.id === from), b = SCENES.findIndex((q) => q.id === to); return SCENES.slice(a, b).reduce((s, q) => s + q.seconds, 0); }, end = SCENES[SCENES.findIndex((q, i) => q.aside && i > SCENES.findIndex((w) => w.id === "jolt"))].id;
    const at = SCENES.find((q) => q.id === "jolt")!.jolt!; expect(end).toBe("gate"); expect(p.cut).toBeCloseTo(sum("jolt", "gate") - at, 6); expect(p.scenes.has("gate")).toBe(false); expect(p.scenes.get("caught")).toBeCloseTo(sum("jolt", "caught") - at, 6); expect(p.end).toBeCloseTo(sum("jolt", "cold") - at, 6); holds(p, []);
  });
});
describe("the music", () => {
  it("fits a cut of any length: on the tick, a layer with each widening, whole at the end, cut inside a bar", () => {
    for (let a = 6; a < 13; a += 0.37) for (let b = 5; b < 10; b += 0.61) for (let c = 7; c < 13; c += 0.53) { const p = plan(film(["jolt", 4.4], ["stands", a], ["both", b], ["wide", c], ["caught", 5]))!; holds(p, [4.38 + a]); expect(p.cut).toBeCloseTo(4.38 + a + b + c, 6); }
  });
  it("is cut at row 10 even when row 10 is several scenes, and a scene nobody has written down sounds on", () => {
    const p = plan(film(["jolt", 4.4], ["stands", 9], ["split", 8], ["wide", 9], ["caught", 5], ["caught2", 3], ["caught3", 2]))!; expect(p.cut).toBeCloseTo(30.38, 6); expect(p.end).toBeCloseTo(40.38, 6); expect(p.scenes.has("caught3")).toBe(true);
    const q = plan(film(["jolt", 4.4], ["stands", 9], ["another", 8], ["wide", 9], ["caught", 5]))!; expect(q.cut).toBeCloseTo(30.38, 6); holds(q, []);
  });
  it("answers the last word of its first scene and does not begin under it, unless that leaves too little of it", () => {
    for (let a = 8; a < 13; a += 0.37) for (let c = 9; c < 13; c += 0.53) for (let till = 2; till < 5; till += 0.31) { const f = film(["jolt", 4.4], ["stands", a], ["wide", c], ["caught", 5]), end = 4.38 + till, p = plan(f, "caught", [{ scene: "stands", from: 5.9 + 4.4, till: 6.02 + end }, { scene: "wide", from: 11.5 + a, till: 17 + a }])!; holds(p, [], 1); expect(p.swell).toBeCloseTo(Math.min(p.cut, 10.98 + a), 6); expect(Math.min(p.cut - p.layers[3], p.layers[3] - p.swell), "the last layer after the last word, if there is a bar left").toBeGreaterThan(p.cut - p.swell > 2.5 * BAR ? -0.16 * BAR : -9); expect(p.from).toBeGreaterThan(end); expect(p.from - end).toBeLessThan(2 * BEAT + 0.13); }
    const p = plan(film(["jolt", 4.4], ["stands", 11], ["wide", 6], ["caught", 5]), "caught", [{ scene: "stands", from: 11, till: 20 }])!; holds(p, []); expect(p.from).toBeLessThan(4.4 + 2 * BEAT);
  });
  it("begins later, not longer than there is of it", () => { const p = plan(film(["jolt", 4.4], ["stands", 20], ["split", 20], ["wide", 20], ["caught", 5]))!; expect(p.cut - p.from).toBeLessThan(table.bars * BAR); expect(p.bar).toBeGreaterThanOrEqual(0); });
  it("is one of three or none, by one constant or the address", () => {
    expect(MUSIC).toBe(1); expect(chosen("")).toBe(MUSIC); expect(chosen("?story=1&music=2")).toBe(2); expect(chosen("?music=0")).toBe(0); expect(chosen("?music=9")).toBe(MUSIC); expect(chosen("?music=x")).toBe(MUSIC);
    for (const k of [1, 2, 3]) { const p = (table.pieces as Record<string, { file: string; layers: { from: number; at: number; len: number }[] }>)[k], f = resolve(import.meta.dirname, "../../../../assets/stage/music", p.file); expect(existsSync(f)).toBe(true); expect(statSync(f).size).toBeLessThan(2.2e6); for (const l of p.layers) expect(l.len).toBeCloseTo((table.bars - l.from) * BAR + table.early, 2); const b = (table.pieces as unknown as Record<string, { bare: { len: number; home: number }; whole: number[] }>)[k]; expect(b.bare.home).toBeLessThan(b.bare.len); expect(b.whole.length).toBe(4); expect(b.whole[0], "there at once").toBeGreaterThanOrEqual(-20); }
  });
});
it("a room's noise runs into itself without a click", () => { const x = noise(8000, 2, 3); let most = 0; for (let i = 1; i < x.length; i++) most = Math.max(most, Math.abs(x[i] - x[i - 1])); expect(Math.abs(x[0] - x[x.length - 1])).toBeLessThan(most); });
