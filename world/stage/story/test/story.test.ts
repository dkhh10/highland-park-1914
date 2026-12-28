import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Plant } from "../../core/test/helpers";
import { LOOKS_OF, castOf } from "../../men/cast";
import { wardrobeOf } from "../../men/index";
import { numberOf } from "../../men/timing";
import { overlay } from "../../core/overlay";
import { along } from "../scene";
import { Beats } from "../../core/beat";
import { BEATS, HERO, SCENES, SPAN } from "../scenes";
import { Story, clocksOf } from "../story";
import { Walk } from "../walk";
import { WAY } from "../way";
import { COLUMN_X, COLUMN_Z, columnBox } from "../../core/plan";

const calls: string[] = [], C = clocksOf(SCENES), no = (id: string) => SCENES.findIndex((q) => q.id === id), scene = (id: string) => SCENES[no(id)], ends = (id: string, s: number) => along(scene(id).camera as never, s);
const story = () => { calls.length = 0; const s = new Story(SCENES, { hold: () => calls.push("hold"), reveal: () => undefined, release: () => undefined, place: (q, t) => calls.push(`${q.id} ${t.toFixed(0)}`), words: (b, w) => calls.push(b || w), fast: () => undefined, over: (f) => calls.push(`over ${f}`) }); s.heroes = { "1913": HERO["1913"], "1914": HERO["1914"] }; return s; };

describe("the clock of a scene", () => {
  it("never runs back, has no jump, and is the integral of its pace", () => {
    SCENES.forEach((q, n) => {
      const c = C[n]; let sum = c.at(0).plant, was = c.at(0);
      for (let i = 1; i <= q.seconds * 1000; i++) { const now = c.at(i / 1000); expect(now.plant).toBeGreaterThanOrEqual(was.plant); sum += (now.rate + was.rate) / 2000; was = now; }
      expect(was.plant).toBeCloseTo(sum, 1); expect(was.rate).toBeCloseTo(1, 5);
    });
  });
  it("leaves nothing out within a year", () => { for (let i = 1; i < SCENES.length; i++) if (SCENES[i].year === SCENES[i - 1].year) expect(C[i].at(0).plant).toBeCloseTo(C[i - 1].at(SCENES[i - 1].seconds).plant, 9); });
  it("1914 rests until the jolt, and the eye rests while time runs fast", () => {
    const n = no("floor"), q = SCENES[n]; expect(C[n].at(q.jolt!).plant).toBe(q.plant.from); expect(C[n].at(q.jolt! + 0.1).rate).toBeGreaterThan(1);
    SCENES.forEach((s, i) => { if (!Array.isArray(s.camera)) return; for (let t = 0; t < s.seconds - 0.1; t += 0.05) if (C[i].at(t).rate > 1.6 && !(s.jolt && t < s.jolt + 0.3)) { expect(t).toBeGreaterThanOrEqual(s.join ?? 0); along(s.camera, t + 0.05).forEach((v, k) => expect(Math.abs(v - along(s.camera as never, t)[k])).toBeLessThan(0.02)); } });
  });
  it("the ways of both years are seen from the same place and taken down for the same length of time", () => {
    const top = ends("tangle", 17); expect(ends("floor", 0)).toEqual(top); expect(ends("answer", 8)).toEqual(top);
    const w = scene("walk").lines!.record!, t = C[no("tangle")].at(scene("tangle").empty!.at).plant, a = scene("floor").lines!.record!, b = C[no("answer")].at(scene("answer").linesFade!.at).plant;
    expect(w).toBeCloseTo(C[no("walk")].at(0).plant, 6); expect(t - w).toBeCloseTo(SPAN, 6); expect(b - a).toBeCloseTo(SPAN, 6); expect(a).toBeGreaterThan(scene("floor").plant.from!);
  });
});
describe("the story", () => {
  it("plays through, shows an empty hall between the years, and leaves nothing switched on", () => {
    const s = story(), f = { men: [1], cars: [1], trucks: [1], piles: [1], events: [1] } as never; s.start(); let empty = 0, t = 0; const lit = new Set<string>();
    for (let i = 0; i < 9000 && s.running; i++) { s.advance(1 / 60); t += 1 / 60; if (s.running && s.view(f).men.length === 0) empty++; if (s.running && overlay.shown > 0.5) lit.add(`${s.scene.id} ${overlay.focus?.one}`); }
    expect(calls).toEqual(["man 706", "1913", "Walk with him to the next car.", "The cars stand. These are the paths of the men who build them.", "hold", "hold", "floor 176", "hold", "1914", "The same floor, the same length of time. The cars come to the men.", "over true"]);
    expect([...lit]).toEqual(["walk w38", "tangle w38", "floor w38", "answer w66"]); expect(t).toBeGreaterThan(90); expect(t).toBeLessThan(110);
    expect(empty / 60).toBeGreaterThan(3); expect(empty / 60).toBeLessThan(7);
    expect([overlay.on, overlay.kept, overlay.cars, overlay.shown, overlay.window, overlay.you, overlay.uDusk.value, overlay.builders]).toEqual([false, null, true, 0, 600, null, 0, false]);
  });
});
describe("the walk with the man", () => {
  it("shows the same men at the same places at every picture rate", () => {
    const end = (fps: number) => { const p = new Plant("1913"); p.seek(676.4, 0, 0.1); p.seek(706.4, 30, 0.1); p.beats(new Beats(BEATS, p.origin)); let f = p.toBeat(706.41); for (let i = 0; i < 2; i++) for (let s = 1 / fps; s < SCENES[i].seconds; s += 1 / fps) f = p.toBeat(C[i].at(s).plant); return p.toBeat(774.9).men; };
    const a = end(60), b = end(17); expect(Math.max(...a.map((m, i) => Math.hypot(m.x - b[i].x, m.z - b[i].z)))).toBeLessThan(0.05);
  }, 120000);
  const PLAN = Array.from({ length: 33 }, (_, i) => [i * 0.6 + 1.2, -1, -Math.max(0, i * 0.6 + 0.2) * 1.9 + 1] as const);
  const run = (keys: (t: number) => boolean) => { const w = new Walk(1.62, [], PLAN), me = { x: 4, z: 1.5, yaw: 0, pitch: 0 }; let led = 0; for (let t = 0; t < 20; t += 1 / 60) { const man = { x: 0, z: -Math.max(0, t - 1) * 1.9 }, p = w.step(1 / 60, me, man, keys(t)); if (p) { led++; [me.x, , me.z, me.yaw] = p; } } return { me, led }; };
  it("takes along whoever does nothing, a little behind the man and to his left", () => { const { me } = run(() => false); expect(me.z).toBeGreaterThan(-36.1); expect(me.z).toBeLessThan(-33); expect(me.x).toBeLessThan(-0.6); expect(me.x).toBeGreaterThan(-1.3); });
  it("has a way chosen beforehand that begins where the scene does and keeps clear of the columns", () => {
    const from = ends("man", 17.4); expect(Math.hypot(WAY[0][1] - from[0], WAY[0][2] - from[2])).toBeLessThan(0.1);
    for (const [s, x, z] of WAY) for (const [i] of COLUMN_X.entries()) for (const c of COLUMN_Z) { const b = columnBox(i, c).bare!; expect(x > b.x0 - 0.3 && x < b.x1 + 0.3 && z > b.z0 - 0.3 && z < b.z1 + 0.3, `${s}`).toBe(false); }
  });
  it("leaves alone whoever walks, and takes him along again when he stops", () => { expect(run(() => true).led).toBe(0); expect(run((t) => t < 8).me.z).toBeLessThan(-30); });
  it("goes round a column and gives way to whoever comes", () => {
    const col = { x0: -1.2, x1: -0.6, z0: -20.3, z1: -19.7 }, w = new Walk(1.62, [col], PLAN), me = { x: -1, z: 1.5, yaw: 0, pitch: 0 }; let head = 9;
    for (let t = 0; t < 20; t += 1 / 60) { const o = { id: "o/head", x: -0.9, z: -40 + t * 1.5 }, p = w.step(1 / 60, me, { x: 0, z: -Math.max(0, t - 1) * 1.9 }, false, [o]); if (p) [me.x, , me.z, me.yaw] = p; expect(me.x > col.x0 && me.x < col.x1 && me.z > col.z0 && me.z < col.z1).toBe(false); head = Math.min(head, Math.hypot(me.x - o.x, me.z - o.z)); }
    expect(head).toBeGreaterThan(0.4); expect(me.z).toBeLessThan(-33);
  });
});
describe("the pictures from above", () => {
  it("leave out the crew that only brings stock, which 1914 does not have", () => { const n = (y: "1913" | "1914") => { const p = new Plant(y); p.seek(720); return p.to(721).men.filter((m) => m.brings).length; }; expect(n("1913")).toBe(100); expect(n("1914")).toBe(0); });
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
  it("puts wheels on in both, once within four metres of the same spot", () => {
    const at = (year: "1913" | "1914", from: number, to: number) => { const p = new Plant(year); p.seek(from - 5); const out: { x: number; z: number; op?: string | null }[] = []; for (let t = from; t <= to; t += 1) { const m = p.to(t).men.find((q) => q.id === HERO[year])!; if (m.action === "work") out.push({ x: m.x, z: m.z, op: m.op }); } return out; };
    const a = at("1913", 712, 726), later = at("1913", 809, 830), c = at("1914", 209, 219); expect(a.length).toBeGreaterThan(3); expect(c.length).toBeGreaterThan(5); expect(Math.hypot(later[0].x - c[0].x, later[0].z - c[0].z)).toBeLessThan(4);
    
  }, 120000);
});
