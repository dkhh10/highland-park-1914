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
import { Story, clocksOf, stays } from "../story";
import { Walk } from "../walk";
import { WAY } from "../way";
import { PACE } from "../../magneto/wheel";
import { COLUMN_X, COLUMN_Z, columnBox } from "../../core/plan";

let night = 0;
const calls: string[] = [], C = clocksOf(SCENES), no = (id: string) => SCENES.findIndex((q) => q.id === id), scene = (id: string) => SCENES[no(id)], ends = (id: string, s: number) => along(scene(id).camera as never, s);
type Both = Parameters<ConstructorParameters<typeof Story>[1]["beside"]>[0]; let both: Both = null;
const story = (room = true, still = true) => { calls.length = 0; both = null; let kept = false; const s = new Story(SCENES, { keep: () => { kept = still; calls.push("keep"); }, kept: () => kept, beside: (b) => { both = b; }, hold: () => calls.push("hold"), reveal: () => undefined, release: () => undefined, cut: () => undefined, place: (q, t) => calls.push(`${q.id} ${t.toFixed(0)}`), words: (b, w, _s, own) => calls.push(`${b ? `${b}: ` : ""}${w}${own ? ` ${own}` : ""}`), fast: () => undefined, dark: (a) => { night = a; }, over: (f) => calls.push(`over ${f}`), ready: () => room, room: (q) => calls.push(`room ${q ? q.id : "left"}`) }); s.heroes = { "1913": HERO["1913"], "1914": HERO["1914"] }; return s; };

describe("the clock of a scene", () => {
  it("never runs back, has no jump, and is the integral of its pace", () => {
    SCENES.forEach((q, n) => {
      const c = C[n]; let sum = c.at(0).plant, was = c.at(0);
      for (let i = 1; i <= q.seconds * 1000; i++) { const now = c.at(i / 1000); expect(now.plant).toBeGreaterThanOrEqual(was.plant); sum += (now.rate + was.rate) / 2000; was = now; }
      expect(was.plant).toBeCloseTo(sum, 1); if (q.id !== "hall") expect(was.rate).toBeCloseTo(q.id === "chain" ? PACE : 1, 5);
    });
  });
  it("leaves nothing out within a year of the hall", () => { const H = SCENES.map((_, i) => i).filter((i) => !SCENES[i].room); for (let k = 1; k < H.length; k++) { const i = H[k], j = H[k - 1]; if (SCENES[i].year === SCENES[j].year) expect(C[i].at(0).plant).toBeCloseTo(C[j].at(SCENES[j].seconds).plant, 9); } });
  it("1914 rests until the jolt, and the eye rests while time runs fast", () => {
    const n = no("floor"), q = SCENES[n]; expect(C[n].at(q.jolt!).plant).toBe(scene("hall").plant.from); const s = story(); s.start(no("hall")); expect(s.slack).toBeCloseTo(scene("hall").seconds + q.jolt!, 6); expect(C[n].at(q.jolt! + 0.1).rate).toBeGreaterThan(1);
    SCENES.forEach((s, i) => { if (!Array.isArray(s.camera)) return; for (let t = 0; t < s.seconds - 0.1; t += 0.05) if (C[i].at(t).rate > 1.6 && !(s.jolt && t < s.jolt + 0.3) && t >= (s.unseen ?? 0)) { expect(t).toBeGreaterThanOrEqual(s.join ?? 0); along(s.camera, t + 0.05).forEach((v, k) => expect(Math.abs(v - along(s.camera as never, t)[k])).toBeLessThan(0.02)); } });
  });
  it("the ways of both years are seen from the same place and taken down for the same length of time", () => {
    const top = ends("tangle", scene("tangle").seconds); expect(ends("hall", 0)).toEqual(top); expect(ends("answer", 10)).toEqual(top);
    const w = scene("walk").lines!.record!, t = C[no("tangle")].at(scene("tangle").empty!.at).plant, a = scene("floor").lines!.record!;
    expect(w).toBeGreaterThan(C[no("walk")].at(0).plant); expect(w).toBeLessThanOrEqual(C[no("walk")].at(scene("walk").lines!.show![0]).plant + 1e-6); expect(t - w).toBeCloseTo(SPAN, 6); expect(scene("answer").beside!.span).toBeCloseTo(SPAN, 9); expect(a).toBe(scene("hall").plant.from); expect(scene("hall").lines).toBeUndefined();
  });
});
describe("the story", () => {
  it("begins in the dark, goes dark at the end, and only there", () => { const s = story(); night = 0; let most = 0; s.start(); for (let i = 0; i < 9000 && s.running; i++) { s.advance(1 / 60); if (!s.running) break; const d = scene("man").dawn!; if (s.scene.id === "man" && s.s < d.at) expect(night).toBe(1); else if (s.scene.id !== "last" && !(s.scene.id === "man" && s.s < d.at + d.over)) expect(night, s.scene.id).toBe(0); if (s.scene.id === "last") most = Math.max(most, night); } expect(most).toBeGreaterThan(0.99); expect(night).toBe(0); });
  it("draws and names the visitor's own way only when he has walked", () => { const said = (own: boolean) => { const s = story(); s.start(); for (let i = 0; i < 9000 && s.running; i++) { if (own && s.walks) s.own = true; s.advance(1 / 60); } return calls.filter((c) => /your own way/.test(c)).length; }; expect(said(false)).toBe(0); expect(said(true)).toBe(1); });
  it("answers with both years in one picture: their ways grow at one clock over the same length of time, with nobody in the hall, and 1914 stays (D476)", () => {
    const s = story(), f = { men: [1], cars: [1], trucks: [1], piles: [1], events: [1] } as never, a = scene("answer"), n = no("answer"); s.start(); let was = 0, whole = 0, read = 0;
    for (let i = 0; i < 9000 && s.running; i++) {
      s.advance(1 / 60); if (!s.running) break; if (s.scene !== a) { expect(both).toBeNull(); expect(overlay.till).toBeNull(); continue; }
      const b = both!, t = overlay.till!; expect(b).not.toBeNull(); expect(t).toBeGreaterThanOrEqual(was - 1e-9); was = t; if (t > 0) expect(C[n].at(s.s).plant - scene("floor").lines!.record!, `${s.s}`).toBeGreaterThan(t); // never more than has been walked
      if (s.view(f).men.length) { expect(b.open).toBe(1); expect(overlay.uShown.value).toBeLessThan(0.9); } if (t >= SPAN - 1e-6 && b.open === 0) { whole++; if (b.says > 0.99 && b.years > 0.99) read++; }
    }
    expect(was).toBeCloseTo(SPAN, 6); expect(whole / 60).toBeGreaterThan(2.5); expect(read / 60).toBeGreaterThan(1.8); expect(calls.filter((c) => c === "keep").length).toBe(1); expect(both).toBeNull(); expect(overlay.till).toBeNull();
  });
  it("without the kept picture it shows this year alone, with its words", () => { const s = story(true, false); s.start(); for (let i = 0; i < 9000 && s.running; i++) { s.advance(1 / 60); expect(both).toBeNull(); } expect(calls).toContain("1914: The cars come to the men."); });
  it("a window higher than wide sees as much of the floor across", () => { const s = story(), f = { men: [], cars: [] } as never; s.start(no("hall")); s.advance(1); const a = s.pose(f)!.fov; s.aspect = 0.46; const b = s.pose(f)!.fov, w = (v: number, r: number) => Math.tan((v * Math.PI) / 360) * r; expect(a).toBeCloseTo(60, 6); expect(w(b, 0.46)).toBeCloseTo(w(60, 0.77), 6); s.stop(); });
  it("plays through, shows an empty hall between the years, and leaves nothing switched on", () => {
    const s = story(), f = { men: [1], cars: [1], trucks: [1], piles: [1], events: [1] } as never; s.start(); let empty = 0, t = 0; const lit = new Set<string>();
    for (let i = 0; i < 9000 && s.running; i++) { s.advance(1 / 60); t += 1 / 60; if (s.running && s.view(f).men.length === 0) empty++; if (s.running && overlay.shown > 0.5) lit.add(`${s.scene.id} ${overlay.focus?.one}`); }
    const wife = ["“My husband has come home, and thrown himself down, and won’t eat his supper.”", "“The chain system you have is a slave driver.”", "“That $5 a day is a blessing, a bigger one than you know.", "But oh, they earn it.”"];
    expect(calls).toEqual(["man 708", wife[0], "hold", "A wife to Henry\u00a0Ford, January\u00a01914", "hold", "1913: The car stands still.", "hold", "hold", "hold", "hold", "Every line is a man, walking.", "hold", "What if the work came to the men?", "keep", "hold", "room row", "1913: First, one small part.", "hold", "room push", "hold", "room chain", "1914: A chain moves it.", "hold", "room left", "hall 255", "1914: Then, with the whole car.", "hold", "hold", "Now the car comes to him.", "hold", "hold", "hold", "So why won’t he eat his supper?", "hold", "hold", "hold", "hold", "Now the chain sets the pace.", wife[1], "hold", "$5 a day: More than double the lowest pay. January 1914.", "Next morning: ten thousand men at the gate.", "hold", wife[2], wife[3], "From a letter to Henry Ford by the wife of a final assembler, 23 January 1914. The Henry Ford.", "over true"]);
    for (const q of SCENES) for (const w of q.words ?? []) expect(w.as === "quote", w.small).toBe(wife.includes(w.small)); // her words, and only hers, are set apart
    expect([...lit]).toEqual(["walk w38", "tangle w38", "answer w66"]); expect(t).toBeGreaterThan(100); expect(t).toBeLessThanOrEqual(120); expect(night).toBe(0);
    expect(empty / 60).toBeGreaterThan(6.5); expect(empty / 60).toBeLessThan(14);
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
  it("is passed over when it is not ready: nobody waits, and the words fit without it", () => { const s = story(false); s.start(no("tangle")); for (let i = 0; i < 9000 && s.running; i++) s.advance(1 / 60); expect(calls.some((c) => /^room/.test(c))).toBe(false); expect(calls).toContain("1914: Then a chain pulls the cars."); expect(calls.some((c) => /whole car/.test(c))).toBe(false); });
  it("says that it ends in the room when he leaves there, and only then", () => { for (const [id, inside] of [["push", true], ["hall", false]] as const) { let said: boolean | null = null; const s = story(); (s as unknown as { hand: { over(f: boolean, i: boolean): void } }).hand.over = (_f, i) => { said = i; }; s.start(no(id)); s.advance(0.5); s.stop(); expect(said).toBe(inside); } });
  it("says no number but five dollars, the men at the gate and the date of the letter, no rate and not that one year was faster", () => { const may = ["$5 a day", "23 January 1914", "January 1914", "ten thousand men at the gate"]; for (const q of SCENES) for (const w of q.words ?? []) for (const t of [w.small, w.alone ?? "", w.big.replace(/^191[34]$/, "")]) { let left = t.replace(/\u00a0/g, " "); for (const m of may) left = left.replace(m, ""); expect(left).not.toMatch(/\d|because|thanks|so that|faster|quicker than|per hour|minutes|twice|thousand|cars a/i); } });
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
    const end = (fps: number) => { const p = new Plant("1913"); const from = SCENES[0].plant.from!; p.seekPage(from, 30, 0.1); p.beats(new Beats(BEATS, p.origin)); let f = p.toBeat(from + 0.01); const w = no("walk"); for (let i = 0; i <= w; i++) for (let s = 1 / fps; s < (i === w ? 1.8 : SCENES[i].seconds); s += 1 / fps) f = p.toBeat(C[i].at(s).plant); return p.toBeat(C[w].at(2).plant).men; };
    const a = end(60), b = end(17); expect(Math.max(...a.map((m, i) => Math.hypot(m.x - b[i].x, m.z - b[i].z)))).toBeLessThan(0.05);
  }, 600000);
  const PLAN = Array.from({ length: 33 }, (_, i) => [i * 0.6 + 1.2, -1, -Math.max(0, i * 0.6 + 0.2) * 1.9 + 1] as const);
  const run = (keys: (t: number) => boolean) => { const w = new Walk(1.62, [], PLAN), me = { x: 4, z: 1.5, yaw: 0, pitch: 0 }; let led = 0; for (let t = 0; t < 20; t += 1 / 60) { const man = { x: 0, z: -Math.max(0, t - 1) * 1.9 }, p = w.step(1 / 60, me, man, keys(t)); if (p) { led++; [me.x, , me.z, me.yaw] = p; } } return { me, led }; };
  it("takes along whoever does nothing, a little behind the man and to his left", () => { const { me } = run(() => false); expect(me.z).toBeGreaterThan(-36.1); expect(me.z).toBeLessThan(-33); expect(me.x).toBeLessThan(-0.6); expect(me.x).toBeGreaterThan(-1.3); });
  it("has a way chosen beforehand that lasts as long as the scene and keeps clear of the columns", () => {
    expect(WAY[0][0]).toBeCloseTo(scene("walk").unseen!, 6); expect(WAY[WAY.length - 1][0]).toBeCloseTo(scene("walk").seconds, 6);
    for (const [s, x, z] of WAY) for (const [i] of COLUMN_X.entries()) for (const c of COLUMN_Z) { const b = columnBox(i, c).bare!; expect(x > b.x0 - 0.3 && x < b.x1 + 0.3 && z > b.z0 - 0.3 && z < b.z1 + 0.3, `${s}`).toBe(false); }
  });
  it("keeps him in view: no column within seven degrees of him, and never farther than 3.6 m (F210)", () => {
    const p = new Plant("1913"), from = SCENES[0].plant.from!, w = no("walk"), at = (s: number) => { const k = Math.max(1, WAY.findIndex((q) => q[0] >= s)), a = WAY[k - 1], b = WAY[k], u = (s - a[0]) / (b[0] - a[0]); return [a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]; }; p.seekPage(from, 30, 0.1); p.beats(new Beats(BEATS, p.origin)); for (let i = 0; i < w; i++) for (let s = 0; s < SCENES[i].seconds; s += 1 / 30) p.toBeat(C[i].at(s).plant);
    for (let s = 0; s < scene("walk").seconds; s += 1 / 30) { const m = p.toBeat(C[w].at(s).plant).men.find((q) => q.id === HERO["1913"])!; if (s < 0.3) continue; const [x, z] = at(s), D = Math.hypot(m.x - x, m.z - z); expect(D, `${s}`).toBeLessThan(3.6); for (const [i] of COLUMN_X.entries()) for (const c of COLUMN_Z) { const b = columnBox(i, c).bare!; for (const X of [b.x0, b.x1]) for (const Z of [b.z0, b.z1]) if (Math.hypot(X - x, Z - z) < D) { const a = Math.atan2((X - x) * (m.z - z) - (Z - z) * (m.x - x), (X - x) * (m.x - x) + (Z - z) * (m.z - z)); expect(Math.abs(a), `${s}`).toBeGreaterThan(0.12); } } }
  }, 600000);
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
  it("shows men and cars as single clear pictures that stand half a second, and moves nothing in between", () => {
    const s = story(); s.start(no("tangle")); let n = 0; const seen: number[] = [], at: number[] = [];
    for (let i = 0; i < 2000 && s.scene.id === "tangle"; i++) { s.advance(1 / 60); const f = { men: [], cars: [], trucks: [], piles: [], speed: Math.max(1, s.rate), t: s.plant, dt: s.rate / 60 } as never; const p = s.still(f); if (!p) { if (s.s > 4.6 && s.s < 7.3) throw new Error(`no picture at ${s.s}`); continue; } if (s.s < 7.3) expect(s.rate).toBeGreaterThanOrEqual(14); n++; const t = (p.f as unknown as { t: number }).t; if (seen[seen.length - 1] !== t) { seen.push(t); at.push(s.t); expect(p.done).toBe(false); } }
    expect(n).toBeGreaterThan(160); const gaps = at.slice(1).map((t, i) => t - at[i]); expect(Math.min(...gaps)).toBeGreaterThan(0.45); expect(gaps[0]).toBeLessThan(1.05); /* the first stands until the next is known: twice as long */ expect(Math.max(...gaps.slice(1))).toBeLessThan(0.55); s.stop();
  });
  it("and nobody stands in one of them alone: who only walks through is left to his line (F222)", () => {
    // one stays, one goes round his car, one walks through, one comes and stays: photographs half a minute apart
    const P = [0, 1, 2].map((k) => ({ men: [{ id: "stays", x: 0, z: 0, speed: 0 }, { id: "works", x: k % 2 ? 1.5 : 0, z: 5, speed: 1 }, { id: "walks", x: 0, z: 9 * k, speed: 1 }, { id: "comes", x: k ? 8 : 0, z: 3, speed: k ? 0 : 1 }], cars: [{ id: 1, x: 0, z: 0, rolled: 0 }], trucks: [{ id: "t", x: 4 * k, z: 0, rolled: 0.1 }] })) as never[];
    const ids = (k: number, n = 3) => { const f = stays(P.slice(0, n), k) as unknown as { men: { id: string }[]; cars: unknown[]; trucks: unknown[] }; return [f.men.map((m) => m.id).join(" "), f.cars.length, f.trucks.length]; };
    expect(ids(1)).toEqual(["stays works comes", 1, 0]); expect(ids(0, 1)).toEqual(["stays", 1, 0]);
  });
  it("never in the scenes with the man of 1914: there they go evenly, and at most 26 times as fast as life", () => { for (const id of ["floor", "fit", "ride", "away", "next", "more", "pace"]) { const s = story(); s.start(no(id)); for (let i = 0; i < 1000 && s.scene.id === id; i++) { s.advance(1 / 60); if (!s.running || s.scene.id !== id) break; if (!s.unseen) expect(s.rate, id).toBeLessThan(26); expect(s.still({ men: [], cars: [], speed: 20, t: 0, dt: 0.01 } as never), id).toBeNull(); } s.stop(); } });
});
describe("the heart, 1914 (D454, D464)", () => {
  /** Whether another man stands on the line from the eye to him. */
  const hidden = (e: readonly number[], m: { id: string; x: number; z: number }, men: readonly { id: string; x: number; z: number }[]) => { const dx = m.x - e[0], dz = m.z - e[2], d = Math.hypot(dx, dz); return men.some((o) => { if (o.id === m.id) return false; const u = ((o.x - e[0]) * dx + (o.z - e[2]) * dz) / (d * d); return u > 0.1 && u < 0.95 && Math.hypot(o.x - e[0] - u * dx, o.z - e[2] - u * dz) < 0.25; }); };
  /** For the first 1.5 s of the ride this man works at the visitor's car. His feet, all that is known here, are on the line to the man; but he bends over the car, and in the pictures the man stands clear beside him (film of D464, looked at 5 pictures a second). */
  const BENT = "w65";
  it("the car comes to him, the next one carries the visitor to him, then come three more; he puts wheels on all and stays; nobody stands before him", () => {
    const p = new Plant("1914"); p.seek(250); const ids = ["floor", "fit", "ride", "away", "next", "more"], z: number[] = [], hid: Record<string, number> = {}, all: Record<string, number> = {}, on = new Set<number>(), way: number[] = [], did: string[] = []; let turn = 0;
    for (let t = 255; t <= C[no("more")].at(scene("more").seconds).plant; t += 0.25) {
      const f = p.to(t), i = ids.map(no).find((k) => t >= C[k].at(SCENES[k].unseen ?? 0).plant - 1e-6 && t <= C[k].at(SCENES[k].seconds).plant); if (i === undefined) continue;
      const q = SCENES[i], m = f.men.find((k) => k.id === HERO["1914"])!; let s = 0; while (C[i].at(s).plant < t && s < q.seconds) s += 0.05;
      const cam = q.camera!, v = typeof cam === "function" ? cam(s, f) : null, e = v ? v.at : ends(q.id, s), yaw = v ? v.at[3] : Math.atan2(-(e[3] - e[0]), -(e[5] - e[2])); turn = Math.max(turn, Math.abs(((Math.atan2(-(m.x - e[0]), -(m.z - e[2])) - yaw + 3 * Math.PI) % (2 * Math.PI)) - Math.PI));
      all[q.id] = (all[q.id] ?? 0) + 1; if (hidden(e, m, q.id === "ride" ? f.men.filter((k) => k.id !== BENT) : f.men)) hid[q.id] = (hid[q.id] ?? 0) + 1; z.push(m.z); if (q.id === "ride") { way.push(e[2]); const h = m.handling, d = h?.phase ?? "none"; if (did[did.length - 1] !== d) did.push(d); } if (m.handling?.phase === "seat") on.add(m.handling.carId!);
    }
    expect(on.size).toBe(5); expect(Math.max(...z) - Math.min(...z)).toBeLessThan(3.5); expect(turn).toBeLessThan(0.6); for (const id of ids) expect((hid[id] ?? 0) / all[id], id).toBeLessThan(0.1);
    expect(way[0] - way[way.length - 1]).toBeGreaterThan(1.8); expect(did.join(" ")).toMatch(/lift seat .*rundown tighten none$/); /* the whole job, to its end (D478); from which side it is seen is a choice of the eye (D482) */
  }, 300000);
  it("the eye on the car stays where it is on it, to a hair", () => { const p = new Plant("1914"); p.seek(600); const cam = scene("ride").camera as (s: number, f: never) => { at: number[] }, d = (f: { cars: readonly { id: number; z: number }[] }) => cam(1, f as never).at[2] - f.cars.find((c) => c.id === 657)!.z, a = d(p.to(601)); for (let t = 602; t < 640; t += 3) expect(d(p.to(t))).toBeCloseTo(a, 9); }, 300000);
  it("away, next, more: the same man lifts the same wheel at the same moment of three pictures of the same length, seen by one eye, each time on another car (D502)", () => {
    const p = new Plant("1914"), B = ["away", "next", "more"].map(no), at: number[] = [], z: number[] = [], car = new Set<number>();
    for (const i of B) { expect(SCENES[i].seconds).toBe(SCENES[B[0]].seconds); expect(SCENES[i].camera).toEqual(SCENES[B[0]].camera); expect(SCENES[i].words).toBeUndefined(); const from = C[i].at(0.25).plant; p.seek(from); let done = false; for (let s = 0.25; s < SCENES[i].seconds && !done; s += 1 / 30) { const m = p.to(C[i].at(s).plant).men.find((q) => q.id === HERO["1914"])!; if (m.handling?.phase === "lift") { done = true; at.push(s); z.push(m.z); car.add(m.handling.carId!); } } expect(done).toBe(true); }
    expect(car.size).toBe(3); expect(Math.max(...at) - Math.min(...at)).toBeLessThan(0.35); expect(Math.max(...z) - Math.min(...z)).toBeLessThan(0.2);
  }, 300000);
  it("pace: one works on a car that takes him along while another waits beside him; then he goes back", () => {
    const p = new Plant("1914"); const i = no("pace"), from = C[i].at(scene("pace").unseen!).plant; p.seek(from - 5); const z: number[] = []; let both = 0, back = false;
    for (let t = from; t <= C[i].at(scene("pace").seconds).plant; t += 1) { const f = p.to(t), m = f.men.find((q) => q.id === "w74")!, o = f.men.find((q) => q.id === "w75")!; if (m.action === "work") { z.push(m.z); if (o.action === "wait") both++; } else if (z.length > 20 && m.z > z[z.length - 1] + 0.5) back = true; }
    expect(z.length).toBeGreaterThan(35); expect(z[0] - z[z.length - 1]).toBeGreaterThan(1.1); expect(both).toBeGreaterThan(20); expect(back).toBe(true);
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
