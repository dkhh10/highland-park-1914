import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Plant } from "../../core/test/helpers";
import { LOOKS_OF, castOf } from "../../men/cast";
import { wardrobeOf } from "../../men/index";
import { numberOf } from "../../men/timing";
import { overlay } from "../../core/overlay";
import { along } from "../scene";
import { Beats } from "../../core/beat";
import { BEATS, CHAIN, HERO, SCENES, STANDS } from "../scenes";
import { onward, DAY, hourOf, line, ROUND, SHIFT, sweep } from "../day";
import { wayFrom } from "../knot";
import { Story, clocksOf, stays } from "../story";
import { film as reel } from "./film";
import { Walk } from "../walk";
import { FIRST } from "../aside";
import { COLUMN_X, COLUMN_Z, HALL } from "../../core/plan";

let night = 0;
const calls: string[] = [], C = clocksOf(SCENES), no = (id: string) => SCENES.findIndex((q) => q.id === id), scene = (id: string) => SCENES[no(id)], ends = (id: string, s: number) => along(scene(id).camera as never, s);
const story = () => { calls.length = 0; const s = new Story(SCENES, { keep: () => undefined, kept: () => false, beside: () => undefined, hold: () => calls.push("hold"), reveal: () => undefined, release: () => undefined, cut: () => undefined, place: (q, t) => calls.push(`${q.id} ${t.toFixed(0)}`), words: (b, w, _s, own) => calls.push(`${b ? `${b}: ` : ""}${w}${own ? ` ${own}` : ""}`), fast: () => undefined, dark: (a) => { night = a; }, over: (f) => calls.push(`over ${f}`), ready: () => false, room: (q) => calls.push(`room ${q ? q.id : "left"}`) }); s.heroes = { "1913": HERO["1913"], "1914": HERO["1914"] }; return s; };

describe("the clock of a scene", () => {
  it("never runs back, has no jump, and is the integral of its pace", () => {
    SCENES.forEach((q, n) => {
      if (q.plant.shots) return; /* photographs: it stands in each (D620) */ const c = C[n]; let sum = c.at(0).plant, was = c.at(0);
      for (let i = 1; i <= q.seconds * 1000; i++) { const now = c.at(i / 1000); expect(now.plant).toBeGreaterThanOrEqual(was.plant); sum += (now.rate + was.rate) / 2000; was = now; }
      expect(was.plant).toBeCloseTo(sum, 1); expect(was.rate, q.id).toBeCloseTo(/^(table|rope|floor|rest|cold)$/.test(q.id) ? 0 : 1, 5);
    });
  });
  it("leaves nothing out within a year of the hall", () => { for (let i = 1; i < SCENES.length; i++) if (SCENES[i].plant.from === undefined && !/^(nears|gate|caught|sets|still|scored)$/.test(SCENES[i].id) /* between two takes of photographs (D641), and where a cut leaves time out (D681) */) { let k = i - 1; while (SCENES[k].year !== SCENES[i].year) k--; /* the years take turns in the figures (D652) */ expect(C[i].at(0).plant).toBeCloseTo(C[k].at(SCENES[k].seconds).plant, 9); } });
  it("runs at the pace of life in everything that shows work; only from above, in 1913, and in the photographs of his day (D620) does it run faster, and there the clock is seen and the eye rests (D535)", () => {
    SCENES.forEach((q, i) => { for (let t = (q.unseen ?? 0) + 0.01; t < q.seconds; t += 0.05) { if (q.jolt !== undefined && t < q.jolt + 0.05) continue; const r = C[i].at(t).rate; if (q.aside) return; if (q.id === "tangle" || q.plant.shots) expect(q.clock || q.watch /* it comes by itself with the pace (D661) */, q.id).toBe(true); else expect(r === 0 || Math.abs(r - 1) < 1e-6, `${q.id} ${t}`).toBe(true); } });
    const n = no("tangle"), q = SCENES[n]; expect(C[n].at(q.seconds - 0.8).rate, "life goes at its own pace again before the cut (D601, D673)").toBe(1); expect(q.empty!.at, "the men stay").toBeGreaterThan(q.seconds); for (let t = 0; t < q.seconds - 0.1; t += 0.05) if (C[n].at(t).rate > 6) along(q.camera as never, t + 0.05).forEach((v, k) => expect(Math.abs(v - along(q.camera as never, t)[k])).toBeLessThan(0.02));
  });
  it("the turn (D611, D612): from the rope to the bright floor with the lines of 1913, from there in one cut to 1914 at rest in the same view; never dark, nobody seen through anybody; then near, still at rest, and from the jolt on at the pace of life and never above it; the turn is held for seven to eight seconds from one eye, and over 1914 the ways of its men are drawn as those of 1913 were (D670)", () => {
    const n = no("jolt"), q = SCENES[n], w = scene("rest"), l = scene("floor"); expect(SCENES.slice(n - 3, n + 1).map((x) => x.id)).toEqual(["rope", "floor", "rest", "jolt"]); expect(C[n].at(q.jolt!).plant).toBe(w.plant.from); expect([w.empty, w.fill, w.dissolve, l.linesFade, w.linesFade, l.dissolve, q.fill, q.dissolve]).toEqual(Array(8).fill(undefined));
    for (let s = 0; s < q.seconds; s += 0.01) expect(C[n].at(s).rate).toBeLessThanOrEqual(1); expect(l.seconds + w.seconds).toBeGreaterThanOrEqual(7); expect(l.seconds + w.seconds).toBeLessThanOrEqual(8); expect(q.seconds).toBeLessThanOrEqual(4.5); expect(w.walked![0], "first 1914 is seen without its ways").toBeGreaterThanOrEqual(1); expect([w.lines!.bold, w.lines!.glow, w.lines!.dusk], "drawn alike").toEqual([l.lines!.bold, l.lines!.glow, l.lines!.dusk]); expect([w.clock, w.words!.every((x) => x.big === "1914")]).toEqual([undefined, true]);
    const s = story(), f = { men: [1], cars: [1] } as never; s.start(no("walk")); const lit: [string, number, number, number][] = []; for (let i = 0; i < 9999 && s.scene.id !== "jolt"; i++) { s.advance(1 / 60); if (!/rope|floor|rest/.test(s.scene.id)) { calls.length = 0; continue; } lit.push([s.scene.id, overlay.uLight.value, s.view(f).men.length, overlay.uShown.value]); } s.stop(); expect(overlay.uLight.value).toBe(1);
    for (const x of lit) { expect(x[1], x[0]).toBeGreaterThan(0.89); if (x[0] === "floor") expect([x[2], x[3]]).toEqual([0, 1]); if (x[0] === "rest") expect(x[2]).toBe(1); } expect(calls.filter((c) => c === "hold").length, "no picture is held over another").toBe(0); s.start(no("rest")); expect(s.slack).toBeCloseTo(w.seconds + q.jolt!, 6); s.stop();
    const top = ends("tangle", scene("tangle").seconds); for (const id of ["rope", "floor", "rest"]) expect(ends(id, 0)).toEqual(top);
  });
  it("a cut is a cut (D610): where a scene is not meant to melt into the next, the picture is the old one or the new one and never a mixture, and the old one stands for two pictures at most", () => {
    const s = story(); let much: number | null = null, n = 0; const hand = (s as unknown as { hand: { reveal(a: number): void; hold(): void; release(): void } }).hand; hand.reveal = (a) => { much = a; }; hand.hold = () => { much = 0; }; hand.release = () => { much = null; };
    s.start(no("rope")); for (let i = 0; i < 9999 && s.running; i++) { s.advance(1 / 60); if (!s.running) break; if (much === null || (s.scene.id === "scored" && s.s >= s.scene.empty!.at) /* the men go as in 1913 (D641) */) { n = 0; continue; } expect([0, 1], `${s.scene.id} ${s.s.toFixed(3)}`).toContain(much); n = much === 0 ? n + 1 : 0; expect(n, s.scene.id).toBeLessThanOrEqual(/^(nears|shift|scored)$/.test(s.scene.id) ? 2 : 3); }
  });
});
describe("the story", () => {
  it("draws a year's ways only over that year", () => { const s = story(), lit = new Set<string>(); s.start(); for (let i = 0; i < 9999 && s.running; i++) { s.advance(1 / 60); if (s.running && (overlay.on || overlay.uWays.value >= 0) && overlay.uShown.value > 0.1) lit.add(s.scene.id); expect(overlay.uWays.value >= 0 && s.scene.id !== "rest").toBe(false); } expect([...lit]).toEqual(["walk", "tangle", "late", "rope", "floor", "rest" /* its own, of 1914 (D670) */]); });
  it("a window higher than wide sees as much of the floor across", () => { const s = story(), f = { men: [], cars: [] } as never; s.start(no("rest")); s.advance(1); const a = s.pose(f)!.fov; s.aspect = 0.46; const b = s.pose(f)!.fov, w = (v: number, r: number) => Math.tan((v * Math.PI) / 360) * r; expect(a).toBeCloseTo(48, 6); expect(w(b, 0.46)).toBeCloseTo(w(48, 0.77), 6); s.stop(); });
  it("plays through, is dark only where the table is still missing, shows an empty hall between the years, and leaves nothing switched on", () => {
    const s = story(), f = { men: [1], cars: [1], trucks: [1], piles: [1], events: [1] } as never; s.start(); let empty = 0, t = 0;
    for (let i = 0; i < 9999 && s.running; i++) { s.advance(1 / 60); t += 1 / 60; if (!s.running) break; if (s.view(f).men.length === 0) { empty++; expect(["rope", "floor", "scored"]).toContain(s.scene.id); } expect(night, s.scene.id).toBe(/^(table|gate|cold|source)$/.test(s.scene.id) ? 1 : 0); }
    for (const q of SCENES) for (const w of q.words ?? []) expect(/^[\u201c]|\u201d$/.test(w.small), w.small).toBe(w.as === "quote"); // her words, and only hers, are set apart
    expect(calls.at(-1)).toBe("over true"); expect(t).toBeGreaterThan(120); expect(t).toBeLessThanOrEqual(148) /* 145 until 31 Dec: row 9 was given 2.5 s after its last figure, for the music to swell (D547) */; expect(night).toBe(0); expect(empty / 60).toBeGreaterThan(1);
    expect([overlay.on, overlay.kept, overlay.cars, overlay.shown, overlay.window, overlay.you, overlay.uDusk.value, overlay.builders]).toEqual([false, null, true, 0, 600, null, 0, false]);
  });
  it("writes no number but five dollars, the years, the date of the letter and the figures of D564 with their years and their meaning, no rate and not that one year was faster", () => { const may = ["$5 a day", "23 January 1914", "January 1914"]; expect(SCENES.flatMap((q) => (q.words ?? []).filter((w) => w.as === "figures").map((w) => `${w.big.split("|").map((x, k) => `${x} (${w.under![k]})`).join(" to ")} ${w.small}${w.also ? `, ${w.also[1]}` : ""}`))).toEqual(["12½ (August 1913) to 1½ (April 1914) hours of work per chassis, all men added together", "168,220 (1912\u201313) to 248,307 (1913\u201314) cars a year, with about as many men", "$550 (August 1913) to $490 (August 1914) touring car, list price"]); expect(SCENES.some((q) => q.beside || q.words?.some((w) => w.foot || w.as === "figure")), "three pairs and no single figures (D690)").toBe(false); for (const q of SCENES) if (q.clock) for (const w of q.words ?? []) expect(`${w.big}${w.small}`).not.toMatch(/\d/); for (const q of SCENES) for (const w of (q.words ?? []).filter((w) => w.as !== "figures")) for (const t of [w.small, w.big.replace(/^191[34]$/, "")]) { let left = t.replace(/\u00a0/g, " "); for (const m of may) left = left.replace(m, ""); expect(left).not.toMatch(/\d|because|thanks|so that|faster|quicker than|per hour|minutes|twice|thousand|cars a/i); } });
});
describe("the man below the floor (D429)", () => {
  it("is there whenever the hall is empty and never otherwise, under the floor and in the middle of the picture", () => {
    const s = story(), f = { men: [{ id: "w1", x: 0, z: 0 }], cars: [], trucks: [], piles: [], events: [], dt: 0, t: 0 } as never; s.start(); let there = 0;
    for (let i = 0; i < 9000 && s.running; i++) {
      s.advance(1 / 60); if (!s.running) break; const p = s.pose(f, { at: [0, 1.6, 0, 0, 0], fov: 50 }), m = s.below(f), bare = s.view(f).men.length === 0;
      expect(m !== null).toBe(bare); if (!m || !p) continue; there++; expect(m.y).toBeLessThan(-3); const [x, y, z, yaw, pitch] = p.at, d = Math.hypot(m.x - x, m.z - z);
      expect(Math.atan2(m.y - y, d)).toBeCloseTo(pitch, 6); expect((-(m.x - x) * Math.sin(yaw) - (m.z - z) * Math.cos(yaw)) / d).toBeCloseTo(1, 6);
    }
    expect(there / 60).toBeGreaterThan(1); expect(s.below(f)).toBeNull();
  });
});
describe("a walk with a man (walk.ts)", () => {
  it("shows the same men at the same places at every picture rate", () => {
    const end = (fps: number) => { const p = new Plant("1913"); const from = SCENES[0].plant.from!; p.seekPage(from, 30, 0.1); p.beats(new Beats(BEATS, p.origin)); let f = p.toBeat(from + 0.01); const w = no("walk"); for (let i = 0; i <= w; i++) for (let s = 1 / fps; s < (i === w ? 1.8 : SCENES[i].seconds); s += 1 / fps) f = p.toBeat(C[i].at(s).plant); return p.toBeat(C[w].at(2).plant).men; };
    const a = end(60), b = end(17); expect(Math.max(...a.map((m, i) => Math.hypot(m.x - b[i].x, m.z - b[i].z)))).toBeLessThan(0.05);
  }, 600000);
  const PLAN = Array.from({ length: 33 }, (_, i) => [i * 0.6 + 1.2, -1, -Math.max(0, i * 0.6 + 0.2) * 1.9 + 1] as const);
  const run = (keys: (t: number) => boolean) => { const w = new Walk(1.62, [], PLAN), me = { x: 4, z: 1.5, yaw: 0, pitch: 0 }; let led = 0; for (let t = 0; t < 20; t += 1 / 60) { const man = { x: 0, z: -Math.max(0, t - 1) * 1.9 }, p = w.step(1 / 60, me, man, keys(t)); if (p) { led++; [me.x, , me.z, me.yaw] = p; } } return { me, led }; };
  it("takes along whoever does nothing, a little behind the man and to his left", () => { const { me } = run(() => false); expect(me.z).toBeGreaterThan(-36.1); expect(me.z).toBeLessThan(-33); expect(me.x).toBeLessThan(-0.6); expect(me.x).toBeGreaterThan(-1.3); });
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
    for (let i = 0; i < 2000 && s.scene.id === "tangle"; i++) { s.advance(1 / 60); const f = { men: [], cars: [], trucks: [], piles: [], speed: Math.max(1, s.rate), t: s.plant, dt: s.rate / 60 } as never; const p = s.still(f); if (!p) { if (s.s > 4.6 && s.s < 6.9) throw new Error(`no picture at ${s.s}`); continue; } if (s.s < 6.9) expect(s.rate).toBeGreaterThanOrEqual(14); n++; const t = (p.f as unknown as { t: number }).t; if (seen[seen.length - 1] !== t) { seen.push(t); at.push(s.t); expect(p.done).toBe(false); } }
    expect(n).toBeGreaterThan(130); const gaps = at.slice(1).map((t, i) => t - at[i]); expect(Math.min(...gaps)).toBeGreaterThan(0.45); expect(gaps[0]).toBeLessThan(1.05); /* the first stands until the next is known: twice as long */ expect(Math.max(...gaps.slice(1))).toBeLessThan(0.55); s.stop();
  });
  it("and nobody stands in one of them alone: who only walks through is left to his line (F222)", () => {
    // one stays, one goes round his car, one walks through, one comes and stays: photographs half a minute apart
    const P = [0, 1, 2].map((k) => ({ men: [{ id: "stays", x: 0, z: 0, speed: 0 }, { id: "works", x: k % 2 ? 1.5 : 0, z: 5, speed: 1 }, { id: "walks", x: 0, z: 9 * k, speed: 1 }, { id: "comes", x: k ? 8 : 0, z: 3, speed: k ? 0 : 1 }], cars: [{ id: 1, x: 0, z: 0, rolled: 0 }], trucks: [{ id: "t", x: 4 * k, z: 0, rolled: 0.1 }] })) as never[];
    const ids = (k: number, n = 3) => { const f = stays(P.slice(0, n), k) as unknown as { men: { id: string }[]; cars: unknown[]; trucks: unknown[] }; return [f.men.map((m) => m.id).join(" "), f.cars.length, f.trucks.length]; };
    expect(ids(1)).toEqual(["stays works comes", 1, 0]); expect(ids(0, 1)).toEqual(["stays", 1, 0]);
  });
});
describe("the heart: the same frame of the same man (D531, D534)", () => {
  type Seen = { x: number; y: number; far: number };
  /** Where a point stands in the picture (halves of its height from the middle) and how far away it is. */
  const inPicture = (e: readonly number[], x: number, y: number, z: number): Seen => { const f = [e[3] - e[0], e[4] - e[1], e[5] - e[2]], n = Math.hypot(...f), a = f.map((v) => v / n), h = Math.hypot(a[0], a[2]), r = [-a[2] / h, 0, a[0] / h], u = [r[1] * a[2] - r[2] * a[1], r[2] * a[0] - r[0] * a[2], r[0] * a[1] - r[1] * a[0]], d = [x - e[0], y - e[1], z - e[2]], dot = (p: number[]) => p[0] * d[0] + p[1] * d[1] + p[2] * d[2], w = dot(a), k = 1 / Math.tan((e[6] * Math.PI) / 360) / w; return { x: dot(r) * k, y: dot(u) * k, far: w }; };
  const hidden = (e: readonly number[], m: { id: string; x: number; z: number }, men: readonly { id: string; x: number; z: number }[]) => { const dx = m.x - e[0], dz = m.z - e[2], d = Math.hypot(dx, dz); return men.some((o) => { if (o.id === m.id) return false; const u = ((o.x - e[0]) * dx + (o.z - e[2]) * dz) / (d * d); return u > 0.1 && u < 0.9 && e[1] + (1.1 - e[1]) * u < 1.85 /* else one looks over his head, down to the belt of our man */ && Math.hypot(o.x - e[0] - u * dx, o.z - e[2] - u * dz) < 0.22; }); };
  const film = (year: "1913" | "1914", ids: string[], each: (id: string, s: number, f: ReturnType<Plant["to"]>, m: ReturnType<Plant["to"]>["men"][number]) => void) => {
    const p = new Plant(year), first = SCENES.findIndex((q) => q.year === year), from = SCENES[first].plant.from!; if (year === "1913") { p.seekPage(from, 30, 0.1); p.beats(new Beats(BEATS, p.origin)); } else p.seek(from, 30, 0.1);
    for (let i = first; i <= Math.max(...ids.map(no)); i++) if (SCENES[i].year === year) for (let s = 1 / 30; s < SCENES[i].seconds; s += 1 / 30) { const t = C[i].at(s).plant; if (SCENES[i].plant.shots) while (t - p.t > 0.5) p.to(p.t + (t - p.t > 10 ? 2 : 0.5)); else if (year === "1914") while (t - p.t > 2.05) p.to(p.t + 2); /* as takesOf has it */ const f = year === "1913" && t < BEATS.at(-1)!.to ? p.toBeat(t) : p.to(t); if (ids.includes(SCENES[i].id) && s > (SCENES[i].unseen ?? 0)) each(SCENES[i].id, s, f, f.men.find((q) => q.id === HERO[year])!); }
  };
  it("rows 3 and 8 (D542, D569): the eye locked in both; in 1913 he crosses the picture with the wheel and the car stands, in 1914 he stands and the car closes on him, until its axle is before the wheel that he sets on", () => {
    const eye = (id: string) => { const c = scene(id).camera as unknown as number[][]; expect(c.length).toBe(1); return c[0].slice(1); }, at0 = (id: string) => scene(id).first?.secs ?? 0; eye("carry"); eye("stands");
    const went: Record<string, number[]> = {}, car: Record<string, number[]> = {}, far: Record<string, number[]> = {}; const axle: (Seen & { gap: number })[] = []; let hid = 0, n = 0;
    for (const [y, id] of [["1913", "carry"], ["1914", "stands"]] as const) film(y, [id], (_i, s, f, m) => {
      if (s < at0(id) + (scene(id).unseen ?? 0)) return; const e = ends(id, s), p = inPicture(e, m.x, 1.1, m.z); for (const o of f.men) expect(Math.hypot(o.x - e[0], o.z - e[2]), `${o.id} walks through the eye at ${s.toFixed(1)} s of ${id}`).toBeGreaterThan(0.6); if (Math.abs(p.x) < 1.6) { (went[id] ??= []).push(p.x); n++; if (hidden(e, m, f.men)) hid++; } const h = m.handling; if (!h) return;
      const c = f.cars.find((q) => q.id === h.carId)!; if (id === "stands") axle.push({ ...inPicture(e, 247.05, 0.65, c.z - 1.27), gap: c.z - 1.27 - m.z }); (car[id] ??= []).push(inPicture(e, c.x, 0.8, c.z).x); if (h.phase === "seat") { (far[id] ??= []).push(p.far); expect(Math.hypot(m.x - STANDS[y][0], m.z - STANDS[y][1])).toBeLessThan(0.1); }
    });
    const span = (v: number[]) => Math.max(...v) - Math.min(...v); console.log("shot X: man", span(went.carry).toFixed(2), span(went.stands).toFixed(2), "car", span(car.carry).toFixed(3), span(car.stands).toFixed(3), "hidden", (hid / n).toFixed(3));
    expect(Math.abs(far.stands[0] - far.carry[0]), "as near as then (D680)").toBeLessThan(0.15); expect(span(went.carry)).toBeGreaterThan(2); expect(span(went.stands)).toBeLessThan(0.7); expect(span(car.carry)).toBeLessThan(0.01); // from the front the car comes towards the eye and hardly across: so its axle is measured, always in the picture, nearer to him and nearer to us
    const a = axle[0], b = axle.at(-1)!; console.log("axle", a, b); for (const q of axle) { expect(Math.abs(q.x)).toBeLessThan(16 / 9); expect(Math.abs(q.y)).toBeLessThan(1); } expect(Math.hypot(b.x - a.x, b.y - a.y), "less than from the side, the eye looks along the line (D680)").toBeGreaterThan(0.06); expect(a.gap - b.gap).toBeGreaterThan(0.12); expect(b.far).toBeLessThan(a.far); expect(hid / n).toBeLessThan(0.05);
  }, 600000);
  it("the push of the table goes on for as long as its scene (D563)", () => { expect(FIRST).toBe(scene("table").seconds); });
  it("row 7 (D651): the eye begins on the chain and goes along with it until the car it pushes is in the picture; he is seen bending at once after it, and no still hand stands between", () => {
    expect(CHAIN.at(-1)![0]).toBeLessThanOrEqual(scene("jolt").seconds); const q = scene("stands"); expect(q.first).toBeUndefined();
    const axle = (e: readonly number[], z: number) => inPicture(e, 247.05, 0.65, z - 1.27 + 2.54); let first: Seen | null = null, last: Seen | null = null; film("1914", ["jolt"], (_i, s, f) => { const e = along(CHAIN, s), c = f.cars.filter((k) => Math.abs(k.x - 247.8) < 0.1).sort((m, n) => Math.abs(m.z + 137.7) - Math.abs(n.z + 137.7))[0]; last = axle(e, c.z); first ??= last; });
    expect(first!.y, "not yet in the picture").toBeGreaterThan(1); expect(Math.abs(last!.y)).toBeLessThan(0.9);
    const y: number[] = []; film("1914", ["stands"], (_i, s, _f, m) => { if (s < 1.2) y.push(m.handling ? 1 : 0); }); expect(y.some((v) => v === 1)).toBe(true);
  }, 600000);
  it("rows 8b and 9 (D652): three pairs of figures (D690), at the pace of life, the second of a pair coming with the cut into its year, never with a clock; the floor and the line from the same place at the windows, the eye going on; then the door from the yard, where one car at most is let go for each figure", () => {
    const F = ["then13", "now14", "out13", "out14", "price"], i = no("then13"); expect(SCENES.slice(i, i + 6).map((q) => q.id)).toEqual([...F, "gate"]); expect(F.map((id) => scene(id).year)).toEqual(["1913", "1914", "1913", "1914", "1914"]);
    for (const id of F) expect(scene(id).clock).toBeUndefined(); for (const [a, b] of [["then13", "now14"], ["out13", "out14"]]) { const w = scene(a).words![0]; expect(scene(b).words).toBeUndefined(); expect(w.as).toBe("figures"); expect(w.at + w.come![1]).toBeGreaterThanOrEqual(scene(a).seconds); expect(w.at + w.come![1] - scene(a).seconds).toBeLessThan(0.1); expect(w.at + w.secs).toBeGreaterThan(scene(a).seconds + scene(b).seconds); } expect(scene("price").words!.length).toBe(1); expect(scene("price").words![0].at + scene("price").words![0].secs, "nothing over the gate").toBeLessThanOrEqual(scene("price").seconds); for (const id of ["then13", "now14"]) { const a = ends(id, 0), b = ends(id, scene(id).seconds); expect([a[0], a[1]]).toEqual(ends("then13", 0).slice(0, 2)); expect(a[2] - b[2]).toBeGreaterThan(0.5); } for (const id of ["out14", "price"]) expect(ends(id, 0)).toEqual(ends("out13", 0));
    const out: Record<string, Set<number>> = { out13: new Set(), out14: new Set(), price: new Set() }, seen = new Map<number, number>(); let near = 99; reel((q) => { if (!/then13|now14|out|price/.test(q.scene)) return; const e = q.at; for (const m of q.f.men) near = Math.min(near, Math.hypot(m.x - e[0], m.z - e[2]) + (e[1] > 2.4 ? 1 : 0)); if (!out[q.scene]) return; for (const c of q.f.cars) { const w = seen.get(c.id); if (c.stage === "driven_off" && c.x > HALL.maxX && c.x < 256 && Math.abs(c.z - HALL.door.z) < HALL.door.halfW) out[q.scene].add(c.id); if (w === undefined) seen.set(c.id, c.x); } }, 30, SCENES, new Set(F));
    console.log("cars at the door", Object.entries(out).map(([k, v]) => `${k}: ${[...v].join(" ")}`).join(", "), "nearest man", near.toFixed(2)); for (const k of Object.keys(out)) { expect(out[k].size, k).toBeGreaterThanOrEqual(1); expect(out[k].size, k).toBeLessThanOrEqual(2); } expect(near).toBeGreaterThan(0.6);
  }, 900000);
  it("row 8 and row 10 are the picture of `carry` again (D680): as high, as near, the same lens; he stands at the same place in it and as large, the axle low in the middle", () => {
    const a = ends("carry", 0), b = ends("stands", 0), d = (e: readonly number[], y: "1913" | "1914") => Math.hypot(e[0] - STANDS[y][0], e[2] - STANDS[y][1]); for (const id of ["nears", "sets", "shift", "still"]) expect([ends(id, 0), ends(id, scene(id).seconds)], id).toEqual([b, b]);
    expect(b[6]).toBeCloseTo(a[6], 6); expect(Math.abs(d(a, "1913") - d(b, "1914"))).toBeLessThan(0.15); expect(Math.abs(a[1] - b[1])).toBeLessThan(0.25); for (const h of [0.2, 1.7]) { const p = inPicture(a, STANDS["1913"][0], h, STANDS["1913"][1]), q = inPicture(b, STANDS["1914"][0], h, STANDS["1914"][1]); expect(Math.hypot(p.x - q.x, p.y - q.y), `he stands where he stood, at ${h} m; the eye looks a little higher, as the line carries the axle higher than the floor did`).toBeLessThan(0.3); }
  });
  it("row 10, his shift in one picture (D681): a wheel as in life, then the hours as photographs under the clock, the line at the same place at every leap, each leap while he only stands; she speaks while he bends", () => {
    const ids = ["sets", "shift", "still"]; expect(SCENES.slice(no("caught"), no("cold")).map((q) => q.id)).toEqual(["caught", ...ids, "scored"]); const long = ids.reduce((a, id) => a + scene(id).seconds, 0); expect(long).toBeGreaterThanOrEqual(13); expect(long).toBeLessThanOrEqual(15.5);
    const q = scene("shift"), P = q.plant.shots!.at; expect([q.watch || q.clock, P.length]).toEqual([true, Math.round(q.seconds / DAY.each)]); let leaps = 0; P.forEach((p, i) => { const c = (p - P[0] - (onward(i * DAY.each) - onward(0))) / ROUND; expect(Math.abs(c - Math.round(c)) * ROUND, `place of the line in ${i}`).toBeLessThan(0.05); if (i) { expect(p).toBeGreaterThan(P[i - 1]); if (p - P[i - 1] > ROUND / 2) leaps++; } }); expect(leaps).toBeGreaterThan(4);
    const quote = scene("still").words![0]; let n = 0, hid = 0, far = 0, out = 0, bends = NaN, was: { x: number; z: number } | null = null; const did = new Set<string>(), waits = { n: 0, w: 0 };
    film("1914", ids, (id, s, f, m) => { const e = ends(id, s), p = inPicture(e, m.x, 1.1, m.z); n++; if (Math.abs(p.x) > 1.6) out++; if (hidden(e, m, f.men)) hid++; if (id === "shift") { waits.n++; if (m.action === "wait" && !m.handling) waits.w++; if (was && waits.w) far = Math.max(far, Math.hypot(m.x - was.x, m.z - was.z)); was = { x: m.x, z: m.z }; } if (m.handling) did.add(`${id} ${m.handling.phase}`); if (id === "still" && Number.isNaN(bends) && m.handling?.phase === "regrip") bends = s; });
    console.log(`shift: ${long.toFixed(1)} s, ${leaps} leaps, hidden ${hid} of ${n}, out of the picture ${out}, waits ${(waits.w / waits.n).toFixed(2)}, farthest from one picture to the next ${far.toFixed(2)} m, he bends at ${bends.toFixed(2)}, she speaks at ${quote.at}; ${[...did].join(", ")}`);
    expect(hid / n).toBeLessThan(0.05); expect(out / n).toBeLessThan(0.1); expect(waits.w / waits.n).toBeGreaterThan(0.4); expect(far).toBeLessThan(1.7); for (const x of ["sets lift", "shift seat", "still lift"]) expect(did).toContain(x); expect(Math.abs(quote.at - bends)).toBeLessThan(1);
  }, 900000);
  it("and the end of his day (D641, D663): first his feet draw the line, near the eye and behind nobody; then the hours run to the night, the line of cars evenly; his way from there to the end of the shift is all there, and nobody else's; then the men fade and it is there alone", () => {
    const k = scene("scored"), P = k.plant.shots!.at; expect([k.clock, k.unseen, k.dissolve, k.watch]).toEqual([true, undefined, undefined, undefined]); { const e = ends("scored", k.seconds), W = wayFrom(P[0]), X: number[] = [], Y: number[] = []; for (let i = 0; i < W.length; i += 6) { const q = inPicture(e, W[i], 0, W[i + 1]); X.push(q.x); Y.push(q.y); } const a = Math.min(...X), b = Math.max(...X); expect((b - a) / (32 / 9), "his way: a quarter of the picture at least (D642)").toBeGreaterThan(0.25); expect(Math.abs(a + b) / 2, "near the middle").toBeLessThan(0.45); expect(Math.max(...Y.map(Math.abs))).toBeLessThan(0.6); expect(ends("scored", 0)[1]).toBeGreaterThan(4); }
    expect(P.length).toBe(Math.round(k.seconds / DAY.each)); expect(P[0]).toBe(DAY.from);
    let leaps = 0; P.forEach((p, i) => { const c = (p - P[0] - line(i * DAY.each)) / ROUND, was = i ? (P[i - 1] - P[0] - line((i - 1) * DAY.each)) / ROUND : 0; expect(Math.abs(c - Math.round(c)) * ROUND, `place of the line in ${i}`).toBeLessThan(0.02); if (i) { expect(p).toBeGreaterThan(P[i - 1]); if (Math.round(c) !== Math.round(was)) leaps++; } if (i * DAY.each < DAY.feet) expect(Math.abs(Math.round(c))).toBe(0); if (i < DAY.men / DAY.each) expect(Math.abs(p - sweep(i * DAY.each)) / 60, "minutes from the clock").toBeLessThan(30); });
    expect(leaps).toBeGreaterThan(6); expect(hourOf(SHIFT.from)).toBe(15.5); expect(P.at(-1)!).toBeLessThanOrEqual(SHIFT.from + (SHIFT.ends - SHIFT.starts) * 3600); let h = 0; for (let s = 0; s <= k.seconds; s += 0.1) { const x = k.hour!(s); expect(x).toBeGreaterThanOrEqual(h - 1e-9); h = x; } expect(SHIFT.ends - h).toBeLessThan(0.05);
    expect(k.empty!.over, "nobody vanishes at a stroke (F248)").toBeGreaterThanOrEqual(0.5); const C4 = k.camera as readonly (readonly number[])[]; ends("scored", k.empty!.at).forEach((v, i) => expect(v, "the eye rests while they fade").toBeCloseTo(C4.at(-1)![i + 1], 9));
    { let n = 0, covered = 0, near = 0, went = 0, was: { x: number; z: number } | null = null; film("1914", ["scored"], (_id, s, f, m) => { if (s > k.empty!.at) return; n++; if (hidden(ends("scored", s), m, f.men)) covered++; if (m.x > 244.9 && m.x < 247 && m.z > -134 && m.z < -129) near++; if (s <= DAY.feet) { expect(hidden(ends("scored", s), m, f.men), `seen while he draws it, ${s.toFixed(2)}`).toBe(false); if (was) went += Math.hypot(m.x - was.x, m.z - was.z); was = { x: m.x, z: m.z }; } }); console.log(`scored: ${leaps} leaps, ${n} pictures with men, he on his way in ${near}, covered in ${covered}; ${went.toFixed(1)} m while his feet are followed`); expect(near / n, "he is on his way while it is drawn").toBeGreaterThan(0.95); expect((n - covered) / 30, "and seen there, s").toBeGreaterThan(3); expect(went).toBeGreaterThan(3.5); expect(k.seconds - k.empty!.at - k.empty!.over, "then it is there alone").toBeGreaterThan(1.8); }
    const W = wayFrom(P[0]); let far = 0; for (let i = 0; i < W.length; i += 6) { expect(W[i]).toBeGreaterThan(245); expect(W[i]).toBeLessThan(247); far += Math.hypot(W[i + 3] - W[i], W[i + 4] - W[i + 1]); if (i) expect(Math.hypot(W[i] - W[i - 3], W[i + 1] - W[i - 2]), "no gap").toBeLessThan(0.03); } expect(far / (((DAY.late - hourOf(DAY.from)) * 3600) / ROUND), "metres for every car").toBeGreaterThan(8);
  }, 900000);
  it("who is watched in row 11 (D573): nobody on the lines works more than about half the time; the man with the wheel a fifth to a third. A fact of the model, told nowhere", () => {
    const p = new Plant("1914"), T: Record<string, { work: number; wait: number; n: number }> = {}; p.seek(999, 30, 0.1); for (let t = 1000; t < 1500; t += 1) for (const m of p.to(t).men) { const r = (T[m.id] ??= { work: 0, wait: 0, n: 0 }); r.n++; if (m.action === "work") r.work++; else if (m.action === "wait" || m.action === "rest") r.wait++; }
    expect(Math.max(...Object.values(T).map((r) => r.work / r.n))).toBeLessThan(0.62); expect(Math.max(...Object.values(T).map((r) => 1 - r.wait / r.n))).toBeLessThan(0.7); const h = T[HERO["1914"]]; expect(h.work / h.n).toBeGreaterThan(0.15); expect(h.work / h.n).toBeLessThan(0.36);
  }, 600000);
  it("rows 4 and 5 (D601, D650): no column between the eye and the aisle he walks; then, without a cut and with everybody in it, from above the same picture held over the half-finished cars, without a clock (D673)", () => {
    const q = scene("tangle"), e = ends("tangle", q.seconds), l = scene("late"); expect(ends("late", l.seconds), "the eye rests (D673)").toEqual(e); expect(no("late") - no("tangle")).toBe(1); expect(ends("late", 0)).toEqual(e); expect([l.clock, l.empty, l.fill, l.unseen, l.dissolve]).toEqual(Array(5).fill(undefined)); { const w = [...q.words!, ...(l.words ?? [])]; expect(w.length, "the letter to the dealers, in its own words (D685)").toBeGreaterThan(0); for (const x of w) { expect([x.as, x.place, x.big]).toEqual(["quote", "foot", ""]); expect("Under no circumstances will we accept any more orders for Touring Cars or Runabouts").toContain(x.small.replace(/[\u201c\u201d\u2026]/g, "").trim()); } } for (let s = 0; s <= l.seconds; s += 0.1) expect(ends("late", s)[1]).toBeGreaterThan(5);
    for (let z = -121; z > -150; z -= 1) for (const x of COLUMN_X) for (const c of COLUMN_Z) { const dx = 240.9 - e[0], dz = z - e[2], u = ((x - e[0]) * dx + (c - e[2]) * dz) / (dx * dx + dz * dz); if (u > 0 && u < 1 && e[1] * (1 - u) < 4.2) expect(Math.hypot(x - e[0] - u * dx, c - e[2] - u * dz), `column ${c.toFixed(0)} before ${z}`).toBeGreaterThan(0.45); }
    let n = 0, half = 99; film("1913", ["late"], (_i, s, f) => { if (s < l.seconds - 0.1) return; const e = ends("late", s), c = f.cars.filter((k) => { const p = inPicture(e, k.x, 0.6, k.z); return k.stage !== "driven_off" && p.far > 0 && p.far < 60 && Math.abs(p.x) < 16 / 9 && Math.abs(p.y) < 1; }); n = Math.max(n, c.length); half = Math.min(half, c.length); }); console.log("half-finished cars in the last picture", n); expect(half, "fewer than before, the eye looks down and not along (D671)").toBeGreaterThan(3);
  }, 600000);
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
