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

let night = 0;
const calls: string[] = [], C = clocksOf(SCENES), no = (id: string) => SCENES.findIndex((q) => q.id === id), scene = (id: string) => SCENES[no(id)], ends = (id: string, s: number) => along(scene(id).camera as never, s);
const story = (room = true) => { calls.length = 0; const s = new Story(SCENES, { hold: () => calls.push("hold"), reveal: () => undefined, release: () => undefined, cut: () => undefined, place: (q, t) => calls.push(`${q.id} ${t.toFixed(0)}`), words: (b, w, _s, own) => calls.push(`${b ? `${b}: ` : ""}${w}${own ? ` ${own}` : ""}`), fast: () => undefined, dark: (a) => { night = a; }, over: (f) => calls.push(`over ${f}`), ready: () => room, room: (q) => calls.push(`room ${q ? q.id : "left"}`) }); s.heroes = { "1913": HERO["1913"], "1914": HERO["1914"] }; return s; };

describe("the clock of a scene", () => {
  it("never runs back, has no jump, and is the integral of its pace", () => {
    SCENES.forEach((q, n) => {
      const c = C[n]; let sum = c.at(0).plant, was = c.at(0);
      for (let i = 1; i <= q.seconds * 1000; i++) { const now = c.at(i / 1000); expect(now.plant).toBeGreaterThanOrEqual(was.plant); sum += (now.rate + was.rate) / 2000; was = now; }
      expect(was.plant).toBeCloseTo(sum, 1); if (q.id !== "hall") expect(was.rate).toBeCloseTo(q.id === "chain" ? 10 : 1, 5);
    });
  });
  it("leaves nothing out within a year of the hall", () => { const H = SCENES.map((_, i) => i).filter((i) => !SCENES[i].room); for (let k = 1; k < H.length; k++) { const i = H[k], j = H[k - 1]; if (SCENES[i].year === SCENES[j].year) expect(C[i].at(0).plant).toBeCloseTo(C[j].at(SCENES[j].seconds).plant, 9); } });
  it("1914 rests until the jolt, and the eye rests while time runs fast", () => {
    const n = no("floor"), q = SCENES[n]; expect(C[n].at(q.jolt!).plant).toBe(scene("hall").plant.from); const s = story(); s.start(no("hall")); expect(s.slack).toBeCloseTo(scene("hall").seconds + q.jolt!, 6); expect(C[n].at(q.jolt! + 0.1).rate).toBeGreaterThan(1);
    SCENES.forEach((s, i) => { if (!Array.isArray(s.camera)) return; for (let t = 0; t < s.seconds - 0.1; t += 0.05) if (C[i].at(t).rate > 1.6 && !(s.jolt && t < s.jolt + 0.3) && t >= (s.unseen ?? 0)) { expect(t).toBeGreaterThanOrEqual(s.join ?? 0); along(s.camera, t + 0.05).forEach((v, k) => expect(Math.abs(v - along(s.camera as never, t)[k])).toBeLessThan(0.02)); } });
  });
  it("the ways of both years are seen from the same place and taken down for the same length of time", () => {
    const top = ends("tangle", scene("tangle").seconds); expect(ends("hall", 0)).toEqual(top); expect(ends("answer", 10)).toEqual(top);
    const w = scene("walk").lines!.record!, t = C[no("tangle")].at(scene("tangle").empty!.at).plant, a = scene("pace").lines!.record!, b = C[no("answer")].at(scene("answer").empty!.at).plant;
    expect(w).toBeGreaterThan(C[no("walk")].at(0).plant); expect(w).toBeLessThanOrEqual(C[no("walk")].at(scene("walk").lines!.show![0]).plant + 1e-6); expect(t - w).toBeCloseTo(SPAN, 6); expect(b - a).toBeCloseTo(SPAN, 6); expect(a).toBeGreaterThan(C[no("pace")].at(0).plant); expect(a).toBeLessThan(C[no("pace")].at(scene("pace").seconds).plant); expect(scene("hall").lines).toBeUndefined();
  });
});
describe("the story", () => {
  it("goes dark at the end, and only there", () => { const s = story(); night = 0; let most = 0; s.start(); for (let i = 0; i < 9000 && s.running; i++) { s.advance(1 / 60); if (!s.running) break; if (s.scene.id !== "out") expect(night).toBe(0); most = Math.max(most, night); } expect(most).toBeGreaterThan(0.99); expect(night).toBe(0); });
  it("draws and names the visitor's own way only when he has walked", () => { const said = (own: boolean) => { const s = story(); s.start(); for (let i = 0; i < 9000 && s.running; i++) { if (own && s.walks) s.own = true; s.advance(1 / 60); } return calls.filter((c) => /your own way/.test(c)).length; }; expect(said(false)).toBe(0); expect(said(true)).toBe(1); });
  it("brings the ways of 1913 back only over an empty hall", () => { const s = story(), f = { men: [1], cars: [1], trucks: [1], piles: [1], events: [1] } as never; s.start(); let most = 0; for (let i = 0; i < 9000 && s.running; i++) { s.advance(1 / 60); if (!s.running) break; if (overlay.back > 0) expect([s.scene.id, s.view(f).men.length]).toEqual(["answer", 0]); most = Math.max(most, overlay.back); } expect(most).toBe(1); expect(overlay.back).toBe(0); });
  it("plays through, shows an empty hall between the years, and leaves nothing switched on", () => {
    const s = story(), f = { men: [1], cars: [1], trucks: [1], piles: [1], events: [1] } as never; s.start(); let empty = 0, t = 0; const lit = new Set<string>();
    for (let i = 0; i < 9000 && s.running; i++) { s.advance(1 / 60); t += 1 / 60; if (s.running && s.view(f).men.length === 0) empty++; if (s.running && overlay.shown > 0.5) lit.add(`${s.scene.id} ${overlay.focus?.one}`); }
    expect(calls).toEqual(["man 708", "1913: Ford factory, Highland Park, Michigan", "hold", "hold", "He walks to the next car.", "hold", "The cars stand, the men walk. Every line is a man who builds the cars.", "What if the work came to the men?", "hold", "hold", "room row", "1913: They try it first with one small part: the wheel that makes the engine’s spark.", "hold", "room push", "hold", "room chain", "1914: A chain moves it. The men stay.", "hold", "room left", "hall 255", "1914: The whole car, too: after months of trying, a chain pulls it.", "hold", "hold", "1914: The same man. Now he stays, and the car comes to him.", "hold", "hold", "The car goes on. The next one comes.", "hold", "Now the chain sets the pace. It hurries the slow men and holds back the quick ones.", "hold", "1914: The same floor, over the same length of time. Every line is a man who builds the cars.", "hold", "1913: The men go to the cars.", "1914: The cars come to the men.", "hold", "hold", "August 1913: the car costs $550.: ", "August 1914: $490.: ", "over true"]);
    expect([...lit]).toEqual(["walk w38", "tangle w38", "answer w66"]); expect(t).toBeGreaterThan(85); expect(t).toBeLessThan(100.5); expect(night).toBe(0);
    expect(empty / 60).toBeGreaterThan(6.5); expect(empty / 60).toBeLessThan(12);
    expect([overlay.on, overlay.kept, overlay.cars, overlay.shown, overlay.window, overlay.you, overlay.uDusk.value, overlay.builders]).toEqual([false, null, true, 0, 600, null, 0, false]);
  });
});
describe("the room of the magnet wheels (D449, D450)", () => {
  const f = { men: [1], cars: [1], trucks: [1], piles: [1], events: [1] } as never;
  it("comes between the empty hall of 1913 and the same hall of 1914; the ways of 1913 wait there and do not lie over the rails of 1914 (D455)", () => {
    const s = story(), order: string[] = []; s.start(no("tangle")); s.heroes = { "1913": HERO["1913"], "1914": HERO["1914"] }; overlay.begin({ one: "w38", gang: [] }); let back = 0;
    for (let i = 0; i < 4000 && s.running && s.scene.id !== "floor"; i++) { s.advance(1 / 60); if (!s.running) break; if (order[order.length - 1] !== s.scene.id) order.push(s.scene.id); if (s.inRoom) { expect([overlay.shown, overlay.uShown.value, overlay.on]).toEqual([0, 0, true]); } if (s.scene.id === "hall" && s.s > 1.3 && s.s < 1.6) { back++; expect([overlay.kept, overlay.on, overlay.shown, overlay.uShown.value]).toEqual([null, false, 0, 0]); } }
    expect(order).toEqual(["tangle", "row", "push", "chain", "hall", "floor"]); expect(back).toBeGreaterThan(10); s.stop();
  });
  it("is passed over when it is not ready: nobody waits, and the words fit without it", () => { const s = story(false); s.start(no("tangle")); for (let i = 0; i < 9000 && s.running; i++) s.advance(1 / 60); expect(calls.some((c) => /^room/.test(c))).toBe(false); expect(calls).toContain("1914: After months of trying, a chain pulls the cars."); expect(calls.some((c) => /whole car/.test(c))).toBe(false); });
  it("says that it ends in the room when he leaves there, and only then", () => { for (const [id, inside] of [["push", true], ["hall", false]] as const) { let said: boolean | null = null; const s = story(); (s as unknown as { hand: { over(f: boolean, i: boolean): void } }).hand.over = (_f, i) => { said = i; }; s.start(no(id)); s.advance(0.5); s.stop(); expect(said).toBe(inside); } });
  it("says no number but the two prices, no rate and not that one year was faster", () => { for (const q of SCENES) for (const w of q.words ?? []) for (const t of [w.small, w.alone ?? "", w.big.replace(/^191[34]$/, "")]) { if (q.id === "out" && t) expect(["August 1913: the car costs $550.", "August 1914: $490."]).toContain(t); expect(q.id === "out" ? t.replace(/^August 191[34]: /, "").replace(/\$\d+/, "") : t).not.toMatch(/\d|because|thanks|so that|faster|quicker than|per hour|minutes|twice/i); } });
});
describe("the man below the floor (D429)", () => {
  it("is there whenever the hall is empty and never otherwise, under the floor and in the middle of the picture", () => {
    const s = story(), f = { men: [{ id: "w1", x: 0, z: 0 }], cars: [], trucks: [], piles: [], events: [], dt: 0, t: 0 } as never; s.start(); let there = 0;
    for (let i = 0; i < 9000 && s.running; i++) {
      s.advance(1 / 60); if (!s.running) break; const p = s.pose(f, { at: [0, 1.6, 0, 0, 0], fov: 50 }), m = s.below(f), bare = s.view(f).men.length === 0;
      expect(m !== null).toBe(bare); if (!m || !p) continue; there++; expect(m.y).toBeLessThan(-3); const [x, y, z, yaw, pitch] = p.at, d = Math.hypot(m.x - x, m.z - z);
      expect(Math.atan2(m.y - y, d)).toBeCloseTo(pitch, 6); expect((-(m.x - x) * Math.sin(yaw) - (m.z - z) * Math.cos(yaw)) / d).toBeCloseTo(1, 6);
    }
    expect(there / 60).toBeGreaterThan(6.5); expect(s.below(f)).toBeNull();
  });
});
describe("the walk with the man", () => {
  it("shows the same men at the same places at every picture rate", () => {
    const end = (fps: number) => { const p = new Plant("1913"); const from = SCENES[0].plant.from!; p.seekPage(from, 30, 0.1); p.beats(new Beats(BEATS, p.origin)); let f = p.toBeat(from + 0.01); const w = no("walk"); for (let i = 0; i <= w; i++) for (let s = 1 / fps; s < (i === w ? 4 : SCENES[i].seconds); s += 1 / fps) f = p.toBeat(C[i].at(s).plant); return p.toBeat(C[w].at(4.2).plant).men; };
    const a = end(60), b = end(17); expect(Math.max(...a.map((m, i) => Math.hypot(m.x - b[i].x, m.z - b[i].z)))).toBeLessThan(0.05);
  }, 600000);
  const PLAN = Array.from({ length: 33 }, (_, i) => [i * 0.6 + 1.2, -1, -Math.max(0, i * 0.6 + 0.2) * 1.9 + 1] as const);
  const run = (keys: (t: number) => boolean) => { const w = new Walk(1.62, [], PLAN), me = { x: 4, z: 1.5, yaw: 0, pitch: 0 }; let led = 0; for (let t = 0; t < 20; t += 1 / 60) { const man = { x: 0, z: -Math.max(0, t - 1) * 1.9 }, p = w.step(1 / 60, me, man, keys(t)); if (p) { led++; [me.x, , me.z, me.yaw] = p; } } return { me, led }; };
  it("takes along whoever does nothing, a little behind the man and to his left", () => { const { me } = run(() => false); expect(me.z).toBeGreaterThan(-36.1); expect(me.z).toBeLessThan(-33); expect(me.x).toBeLessThan(-0.6); expect(me.x).toBeGreaterThan(-1.3); });
  it("has a way chosen beforehand that lasts as long as the scene and keeps clear of the columns", () => {
    expect(WAY[0][0]).toBeCloseTo(scene("walk").unseen!, 6); expect(WAY[WAY.length - 1][0]).toBeCloseTo(scene("walk").seconds, 6);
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
describe("time that runs very fast (D453)", () => {
  it("shows men and cars as single clear pictures that stand a quarter of a second, and moves nothing in between", () => {
    const s = story(); s.start(no("tangle")); let n = 0; const seen: number[] = [], at: number[] = [];
    for (let i = 0; i < 2000 && s.scene.id === "tangle"; i++) { s.advance(1 / 60); const f = { men: [], cars: [], speed: Math.max(1, s.rate), t: s.plant, dt: s.rate / 60 } as never; const p = s.still(f); if (!p) { if (s.s > 6.5 && s.s < 11.5) throw new Error(`no picture at ${s.s}`); continue; } expect(s.rate).toBeGreaterThanOrEqual(14); n++; const t = (p.f as unknown as { t: number }).t; if (seen[seen.length - 1] !== t) { seen.push(t); at.push(s.t); expect(p.done).toBe(false); } }
    expect(n).toBeGreaterThan(200); const gaps = at.slice(1).map((t, i) => t - at[i]); expect(Math.min(...gaps)).toBeGreaterThan(0.2); expect(Math.max(...gaps)).toBeLessThan(0.3); s.stop();
  });
  it("never in the scenes with the man of 1914: there they go evenly", () => { for (const id of ["floor", "fit", "next", "pace"]) for (let t = scene(id).unseen ?? 0; t < scene(id).seconds; t += 0.02) expect(C[no(id)].at(t).rate, id).toBeLessThan(14); });
});
describe("the heart, 1914 (D454)", () => {
  it("he stands while the car comes, fits his wheel, stands again and the next car is there; his face is towards the eye and no other man is before him", () => {
    const p = new Plant("1914"); p.seek(250); const x0: number[] = [], waits: Record<string, number> = {}, cars = new Set<number>(); let hid = 0, all = 0;
    for (let t = 255; t <= C[no("next")].at(scene("next").seconds).plant; t += 0.5) {
      const f = p.to(t), i = ["next", "fit", "floor"].map(no).find((k) => t >= C[k].at(scene(SCENES[k].id).unseen ?? 0).plant - 1e-6); if (i === undefined || t > C[i].at(SCENES[i].seconds).plant) continue; const id = SCENES[i].id, m = f.men.find((q) => q.id === HERO["1914"])!; let s = 0; while (C[i].at(s).plant < t && s < SCENES[i].seconds) s += 0.05;
      const e = ends(id, s), dx = m.x - e[0], dz = m.z - e[2], d = Math.hypot(dx, dz), a = Math.atan2(e[3] - e[0], e[5] - e[2]) - Math.atan2(dx, dz); all++; x0.push(m.z); expect(Math.abs(a), `${id} ${t}`).toBeLessThan(0.45);
      if (m.action === "wait") waits[id] = (waits[id] ?? 0) + 0.5; for (const c of f.cars) if (Math.abs(c.x - 247.8) < 0.1 && Math.abs(c.z + 2.6 - m.z) < 1.2) cars.add(c.id);
      if (f.men.some((o) => { if (o.id === m.id) return false; const u = ((o.x - e[0]) * dx + (o.z - e[2]) * dz) / (d * d); return u > 0.1 && u < 0.95 && Math.hypot(o.x - e[0] - u * dx, o.z - e[2] - u * dz) < 0.25; })) hid++;
    }
    expect(waits.floor).toBeGreaterThan(55); expect(waits.next).toBeGreaterThan(70); expect(cars.size).toBeGreaterThanOrEqual(2); expect(hid / all).toBeLessThan(0.05); expect(Math.max(...x0) - Math.min(...x0)).toBeLessThan(3);
  }, 300000);
  it("pace: one works on a car that takes him along by two metres while another waits beside him; then he goes back", () => {
    const p = new Plant("1914"); const i = no("pace"), from = C[i].at(scene("pace").unseen!).plant; p.seek(from - 5); const z: number[] = []; let both = 0, back = false;
    for (let t = from; t <= C[i].at(scene("pace").seconds).plant; t += 1) { const f = p.to(t), m = f.men.find((q) => q.id === "w74")!, o = f.men.find((q) => q.id === "w75")!; if (m.action === "work") { z.push(m.z); if (o.action === "wait") both++; } else if (z.length > 30 && m.z > z[0] + 0.5) back = true; }
    expect(z.length).toBeGreaterThan(50); expect(z[0] - z[z.length - 1]).toBeGreaterThan(2); expect(both).toBeGreaterThan(40); expect(back).toBe(true);
  }, 300000);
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
