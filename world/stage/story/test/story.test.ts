import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Plant } from "../../core/test/helpers";
import { LOOKS_OF, castOf } from "../../men/cast";
import { wardrobeOf } from "../../men/index";
import { numberOf } from "../../men/timing";
import { overlay } from "../../core/overlay";
import { along } from "../scene";
import { Beats } from "../../core/beat";
import { BEATS, HERO, SCENES, SPAN, STANDS } from "../scenes";
import { DAY, hourOf, line, ROUND, SHIFT, sweep } from "../day";
import { wayFrom } from "../knot";
import { Story, clocksOf, stays } from "../story";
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
  it("leaves nothing out within a year of the hall", () => { for (let i = 1; i < SCENES.length; i++) if (SCENES[i].year === SCENES[i - 1].year && SCENES[i].id !== "scored" /* between two takes of photographs (D641) */) expect(C[i].at(0).plant).toBeCloseTo(C[i - 1].at(SCENES[i - 1].seconds).plant, 9); });
  it("runs at the pace of life in everything that shows work; only from above, in 1913, and in the photographs of his day (D620) does it run faster, and there the clock is seen and the eye rests (D535)", () => {
    SCENES.forEach((q, i) => { for (let t = (q.unseen ?? 0) + 0.01; t < q.seconds; t += 0.05) { if (q.jolt !== undefined && t < q.jolt + 0.05) continue; const r = C[i].at(t).rate; if (q.aside) return; if (q.id === "tangle" || q.plant.shots) expect(q.clock).toBe(true); else if (q.beside) expect(q.fill!.at).toBeGreaterThan(q.seconds); /* nobody is in the picture, only their ways grow */ else expect(r === 0 || Math.abs(r - 1) < 1e-6, `${q.id} ${t}`).toBe(true); } });
    const n = no("tangle"), q = SCENES[n]; expect(C[n].at(q.empty!.at - 1.1).rate, "life goes at its own pace again before the men go (D601)").toBe(1); for (let t = 0; t < q.seconds - 0.1; t += 0.05) if (C[n].at(t).rate > 6) along(q.camera as never, t + 0.05).forEach((v, k) => expect(Math.abs(v - along(q.camera as never, t)[k])).toBeLessThan(0.02));
  });
  it("the turn (D611, D612): from the rope to the bright floor with the lines of 1913, from there in one cut to 1914 at rest in the same view; never dark, nobody seen through anybody; then near, still at rest, and from the jolt on at the pace of life and never above it; from the rope to the jolt four seconds at most", () => {
    const n = no("jolt"), q = SCENES[n], w = scene("rest"), l = scene("floor"); expect(SCENES.slice(n - 3, n + 1).map((x) => x.id)).toEqual(["rope", "floor", "rest", "jolt"]); expect(C[n].at(q.jolt!).plant).toBe(w.plant.from); expect([w.empty, w.fill, w.dissolve, l.linesFade, w.linesFade, l.dissolve, q.fill, q.dissolve, scene("rope").light]).toEqual(Array(9).fill(undefined));
    for (let s = 0; s < q.seconds; s += 0.01) expect(C[n].at(s).rate).toBeLessThanOrEqual(1); expect(l.seconds + w.seconds + q.jolt!).toBeLessThanOrEqual(4); expect(q.seconds).toBeLessThanOrEqual(3.5);
    const s = story(), f = { men: [1], cars: [1] } as never; s.start(no("walk")); const lit: [string, number, number, number][] = []; for (let i = 0; i < 9999 && s.scene.id !== "jolt"; i++) { s.advance(1 / 60); if (!/rope|floor|rest/.test(s.scene.id)) { calls.length = 0; continue; } lit.push([s.scene.id, overlay.uLight.value, s.view(f).men.length, overlay.uShown.value]); } s.stop(); expect(overlay.uLight.value).toBe(1);
    for (const x of lit) { expect(x[1], x[0]).toBeGreaterThan(0.9); if (x[0] === "floor") expect([x[2], x[3]]).toEqual([0, 1]); if (x[0] === "rest") expect([x[2], x[3]]).toEqual([1, 0]); } expect(calls.filter((c) => c === "hold").length, "no picture is held over another").toBe(0); s.start(no("rest")); expect(s.slack).toBeCloseTo(w.seconds + q.jolt!, 6); s.stop();
    const top = ends("tangle", scene("tangle").seconds); for (const id of ["rope", "floor", "rest", "both"]) expect(ends(id, 0)).toEqual(top);
  });
  it("a cut is a cut (D610): where a scene is not meant to melt into the next, the picture is the old one or the new one and never a mixture, and the old one stands for two pictures at most", () => {
    const s = story(); let much: number | null = null, n = 0; const hand = (s as unknown as { hand: { reveal(a: number): void; hold(): void; release(): void } }).hand; hand.reveal = (a) => { much = a; }; hand.hold = () => { much = 0; }; hand.release = () => { much = null; };
    s.start(no("rope")); for (let i = 0; i < 9999 && s.running; i++) { s.advance(1 / 60); if (!s.running) break; if (much === null || (s.scene.id === "scored" && s.s >= s.scene.empty!.at) /* the men go as in 1913 (D641) */) { n = 0; continue; } expect([0, 1], `${s.scene.id} ${s.s.toFixed(3)}`).toContain(much); n = much === 0 ? n + 1 : 0; expect(n, s.scene.id).toBeLessThanOrEqual(s.scene.id.startsWith("day") ? 2 : 3); }
  });
});
describe("the story", () => {
  it("draws a year's ways only over that year", () => { const s = story(), lit = new Set<string>(); s.start(); for (let i = 0; i < 9999 && s.running; i++) { s.advance(1 / 60); if (s.running && overlay.on && overlay.uShown.value > 0.1) lit.add(s.scene.id); } expect([...lit]).toEqual(["walk", "tangle", "rope", "floor", "both"]); });
  it("a window higher than wide sees as much of the floor across", () => { const s = story(), f = { men: [], cars: [] } as never; s.start(no("both")); s.advance(1); const a = s.pose(f)!.fov; s.aspect = 0.46; const b = s.pose(f)!.fov, w = (v: number, r: number) => Math.tan((v * Math.PI) / 360) * r; expect(a).toBeCloseTo(54, 6); expect(w(b, 0.46)).toBeCloseTo(w(54, 0.77), 6); s.stop(); });
  it("plays through, is dark only where the table is still missing, shows an empty hall between the years, and leaves nothing switched on", () => {
    const s = story(), f = { men: [1], cars: [1], trucks: [1], piles: [1], events: [1] } as never; s.start(); let empty = 0, t = 0;
    for (let i = 0; i < 9999 && s.running; i++) { s.advance(1 / 60); t += 1 / 60; if (!s.running) break; if (s.view(f).men.length === 0) { empty++; expect(["tangle", "rope", "floor", "both", "scored"]).toContain(s.scene.id); } expect(night, s.scene.id).toBe(/^(table|gate|cold|source)$/.test(s.scene.id) ? 1 : 0); }
    for (const q of SCENES) for (const w of q.words ?? []) expect(/^[\u201c]|\u201d$/.test(w.small), w.small).toBe(w.as === "quote"); // her words, and only hers, are set apart
    expect(calls.at(-1)).toBe("over true"); expect(t).toBeGreaterThan(120); expect(t).toBeLessThanOrEqual(148) /* 145 until 31 Dec: row 9 was given 2.5 s after its last figure, for the music to swell (D547) */; expect(night).toBe(0); expect(empty / 60).toBeGreaterThan(8);
    expect([overlay.on, overlay.kept, overlay.cars, overlay.shown, overlay.window, overlay.you, overlay.uDusk.value, overlay.builders]).toEqual([false, null, true, 0, 600, null, 0, false]);
  });
  it("writes no number but five dollars, the years, the date of the letter and the four figures of D564 with their years and their meaning, no rate and not that one year was faster", () => { const may = ["$5 a day", "23 January 1914", "January 1914"], history = ["12½ hours", "August 1913", "1½ hours", "April 1914", "work per chassis, all men added together"]; for (const q of SCENES) { const b = q.beside; if (b) expect([b.same.text, ...b.says.flatMap((s) => [s.text, s.under])].sort()).toEqual([...history].sort()); } expect(SCENES.flatMap((q) => (q.words ?? []).filter((w) => w.as === "figures").map((w) => `${w.big} ${w.small}, ${w.under!.join("|")}${w.also ? `, ${w.also[1]}` : ""}`))).toEqual(["168,220|248,307 cars a year, 1912\u201313|1913\u201314, with about as many men", "$550|$490 touring car, list price, August 1913|August 1914"]); for (const q of SCENES) if (q.clock) for (const w of q.words ?? []) expect(`${w.big}${w.small}`).not.toMatch(/\d/); for (const q of SCENES) for (const w of (q.words ?? []).filter((w) => w.as !== "figures")) for (const t of [w.small, w.big.replace(/^191[34]$/, "")]) { let left = t.replace(/\u00a0/g, " "); for (const m of may) left = left.replace(m, ""); expect(left).not.toMatch(/\d|because|thanks|so that|faster|quicker than|per hour|minutes|twice|thousand|cars a/i); } });
});
describe("the man below the floor (D429)", () => {
  it("is there whenever the hall is empty and never otherwise, under the floor and in the middle of the picture", () => {
    const s = story(), f = { men: [{ id: "w1", x: 0, z: 0 }], cars: [], trucks: [], piles: [], events: [], dt: 0, t: 0 } as never; s.start(); let there = 0;
    for (let i = 0; i < 9000 && s.running; i++) {
      s.advance(1 / 60); if (!s.running) break; const p = s.pose(f, { at: [0, 1.6, 0, 0, 0], fov: 50 }), m = s.below(f), bare = s.view(f).men.length === 0;
      expect(m !== null).toBe(bare); if (!m || !p) continue; there++; expect(m.y).toBeLessThan(-3); const [x, y, z, yaw, pitch] = p.at, d = Math.hypot(m.x - x, m.z - z);
      expect(Math.atan2(m.y - y, d)).toBeCloseTo(pitch, 6); expect((-(m.x - x) * Math.sin(yaw) - (m.z - z) * Math.cos(yaw)) / d).toBeCloseTo(1, 6);
    }
    expect(there / 60).toBeGreaterThan(8); expect(s.below(f)).toBeNull();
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
    for (let i = first; i <= Math.max(...ids.map(no)); i++) for (let s = 1 / 30; s < SCENES[i].seconds; s += 1 / 30) { const t = C[i].at(s).plant; if (SCENES[i].plant.shots) while (t - p.t > 0.5) p.to(p.t + (t - p.t > 10 ? 2 : 0.5)); /* as takesOf has it */ const f = year === "1913" && t < BEATS.at(-1)!.to ? p.toBeat(t) : p.to(t); if (ids.includes(SCENES[i].id) && s > (SCENES[i].unseen ?? 0)) each(SCENES[i].id, s, f, f.men.find((q) => q.id === HERO[year])!); }
  };
  it("rows 3 and 8 (D542, D569): the eye locked in both; in 1913 he crosses the picture with the wheel and the car stands, in 1914 he stands and the car closes on him, until its axle is before the wheel that he sets on", () => {
    const eye = (id: string) => { const c = scene(id).camera as unknown as number[][]; expect(c.length).toBe(1); return c[0].slice(1); }, at0 = (id: string) => scene(id).first?.secs ?? 0; eye("carry"); eye("stands");
    const went: Record<string, number[]> = {}, car: Record<string, number[]> = {}, far: Record<string, number[]> = {}; const axle: (Seen & { gap: number })[] = []; let hid = 0, n = 0;
    for (const [y, id] of [["1913", "carry"], ["1914", "stands"]] as const) film(y, [id], (_i, s, f, m) => {
      if (s < at0(id) + (scene(id).unseen ?? 0)) return; const e = ends(id, s), p = inPicture(e, m.x, 1.1, m.z); for (const o of f.men) expect(Math.hypot(o.x - e[0], o.z - e[2]), `${o.id} walks through the eye at ${s.toFixed(1)} s of ${id}`).toBeGreaterThan(0.6); if (Math.abs(p.x) < 1.6) { (went[id] ??= []).push(p.x); n++; if (hidden(e, m, f.men)) hid++; } const h = m.handling; if (!h) return;
      const c = f.cars.find((q) => q.id === h.carId)!; if (id === "stands") axle.push({ ...inPicture(e, 247.05, 0.65, c.z - 1.27), gap: c.z - 1.27 - m.z }); (car[id] ??= []).push(inPicture(e, c.x, 0.8, c.z).x); if (h.phase === "seat") { (far[id] ??= []).push(p.far); expect(Math.hypot(m.x - STANDS[y][0], m.z - STANDS[y][1])).toBeLessThan(0.1); }
    });
    const span = (v: number[]) => Math.max(...v) - Math.min(...v); console.log("shot X: man", span(went.carry).toFixed(2), span(went.stands).toFixed(2), "car", span(car.carry).toFixed(3), span(car.stands).toFixed(3), "hidden", (hid / n).toFixed(3));
    expect(far.stands[0]).toBeLessThan(far.carry[0]); expect(span(went.carry)).toBeGreaterThan(2); expect(span(went.stands)).toBeLessThan(0.7); expect(span(car.carry)).toBeLessThan(0.01); // from the front the car comes towards the eye and hardly across: so its axle is measured, always in the picture, nearer to him and nearer to us
    const a = axle[0], b = axle.at(-1)!; console.log("axle", a, b); for (const q of axle) { expect(Math.abs(q.x)).toBeLessThan(16 / 9); expect(Math.abs(q.y)).toBeLessThan(1); } expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeGreaterThan(0.1); expect(a.gap - b.gap).toBeGreaterThan(0.12); expect(b.far).toBeLessThan(a.far); expect(hid / n).toBeLessThan(0.05);
  }, 600000);
  it("the push of the table goes on for as long as its scene (D563)", () => { expect(FIRST).toBe(scene("table").seconds); });
  it("row 8 begins near (D548): the same car and the same moment, the axle's end crosses a twelfth of the picture towards his wheel, and only the eye is another after the cut", () => {
    const q = scene("stands"), n = q.first!, e = n.eye.slice(1); expect(n.secs).toBeGreaterThanOrEqual(1.5); expect(n.secs, "the still hand (D612)").toBeLessThanOrEqual(2); expect(q.seconds).toBeLessThanOrEqual(12.3); const at: number[] = [], hand: number[] = [], cars = new Set<string>();
    film("1914", ["stands"], (_i, s, f, m) => { if (!m.handling) return; cars.add(String(m.handling.carId)); if (s > n.secs) return; const c = f.cars.find((k) => k.id === m.handling!.carId)!; at.push(inPicture(e, 247.05, 0.65, c.z - 1.27).x); hand.push(m.x, m.z); });
    expect(cars.size).toBe(1); expect(Math.abs(at[0])).toBeLessThan(1.7); expect((at[0] - at.at(-1)!) / (32 / 9)).toBeGreaterThan(1 / 12); expect(Math.max(...hand.filter((_, i) => i % 2)) - Math.min(...hand.filter((_, i) => i % 2))).toBeLessThan(0.02);
    const C9 = C[no("stands")]; expect(C9.at(n.secs + 0.001).plant - C9.at(n.secs - 0.001).plant).toBeLessThan(0.003);
  }, 600000);
  it("row 9 (D605): a cut, and one move along the lines against the run of the cars, never at rest before the end; every column stays below the eye", () => {
    const q = scene("wide"), b = scene("both"); expect(q.dissolve).toBeLessThan(0.05); expect(b.fill!.at).toBeGreaterThan(b.seconds); expect(b.beside!.open.at, "the empty floor never opens over the window").toBeGreaterThan(b.seconds); expect(ends("wide", 0)).not.toEqual(ends("both", b.seconds));
    let z = ends("wide", 0)[2]; for (let s = 0.1; s < q.seconds; s += 0.1) { const e = ends("wide", s); expect((e[2] - z) / 0.1, `at ${s.toFixed(1)} s`).toBeGreaterThan(1.2); expect(e[1]).toBeGreaterThan(5.8); expect(e[1]).toBeLessThan(7.5); expect(e[2]).toBeLessThan(-85); z = e[2]; } expect(q.unseen).toBeUndefined();
  });
  it("row 11 (D640, D641): one locked eye above all heads, then one beside his way, which lies large in the picture to the end (D642); one shift by the clock. The line goes on evenly through all photographs, each is at its own place and later than the one before; he waits in the first take nearly as large a share as in the shift and is at his wheels while the wife speaks; his way from dusk to the end of the shift is all there, and nobody else's", () => {
    const ids = ["day1", "day2", "scored"], q = scene("day2"), k = scene("scored"), P = [...q.plant.shots!.at, ...k.plant.shots!.at], n1 = q.plant.shots!.at.length; expect(no("day1") - no("caught")).toBe(1); expect(SCENES[no("scored") + 1].id).toBe("cold"); for (const id of ids) { const d = scene(id); expect([d.clock, d.hour !== undefined, d.unseen, d.dissolve]).toEqual([true, true, undefined, undefined]); }
    expect(q.camera).toEqual(scene("day1").camera); expect(ends("day2", 0)[1], "above the heads").toBeGreaterThan(4); { const e = ends("scored", k.seconds), W = wayFrom(P[n1]), X: number[] = [], Y: number[] = []; for (let i = 0; i < W.length; i += 6) { const q = inPicture(e, W[i], 0, W[i + 1]); X.push(q.x); Y.push(q.y); } const a = Math.min(...X), b = Math.max(...X); expect((b - a) / (32 / 9), "his way: a quarter of the picture at least (D642)").toBeGreaterThan(0.25); expect(Math.abs(a + b) / 2, "near the middle").toBeLessThan(0.45); expect(Math.max(...Y.map(Math.abs))).toBeLessThan(0.6); expect(ends("scored", 0)[1]).toBeGreaterThan(4); }
    expect(n1).toBe(Math.round(q.seconds / DAY.each)); expect(P.length - n1).toBe(Math.round(k.seconds / DAY.each)); expect(P[0]).toBeCloseTo(C[no("day1")].at(scene("day1").seconds).plant, 6);
    let leaps = 0; P.forEach((p, i) => { const c = (p - P[0] - line(i * DAY.each)) / ROUND, was = i ? (P[i - 1] - P[0] - line((i - 1) * DAY.each)) / ROUND : 0; expect(Math.abs(c - Math.round(c)) * ROUND, `place of the line in ${i}`).toBeLessThan(0.02); if (i) { expect(p).toBeGreaterThan(P[i - 1]); if (Math.round(c) !== Math.round(was)) leaps++; } if (i * DAY.each < DAY.open) expect(Math.abs(Math.round(c))).toBe(0); if (i < n1 || i < n1 + DAY.scored / DAY.each) expect(Math.abs(p - sweep(i * DAY.each)) / 60, "minutes from the clock").toBeLessThan(i < n1 ? 10 : 30); });
    expect(leaps).toBeGreaterThan(12); expect(hourOf(SHIFT.from)).toBe(15.5); expect(P.at(-1)!).toBeLessThanOrEqual(SHIFT.from + (SHIFT.ends - SHIFT.starts) * 3600); let h = 0; for (const id of ids) for (let s = 0; s <= scene(id).seconds; s += 0.1) { const x = scene(id).hour!(s); expect(x).toBeGreaterThanOrEqual(h - 1e-9); h = x; } expect(SHIFT.ends - h).toBeLessThan(0.05);
    const long = ids.reduce((a, id) => a + scene(id).seconds, 0); expect(long).toBeGreaterThanOrEqual(18); expect(long).toBeLessThanOrEqual(22);
    let shot = -1, was = NaN, hid = 0, n = 0, waits = 0, said = 0, idle = 0, by = 0, low = 0; const fitted = new Set<number>();
    film("1914", ["day1", "day2"], (id, s, f, m) => { if (id !== "day2") return; const e = ends(id, s), i = Math.min(n1 - 1, Math.floor(s / DAY.each + 1e-6)); if (i === shot) return; shot = i; n++; for (const o of f.men) if (Math.hypot(o.x - e[0], o.z - e[2], e[1] - 1.8) < 2) low++; if (hidden(e, m, f.men)) hid++; const w = m.action === "wait" && !m.handling; if (w) waits++; if (s >= DAY.says[0] && s <= DAY.says[1]) { said++; if (w) idle++; }
      const z = Math.min(...f.cars.filter((c) => Math.abs(c.x - 247.79) < 0.5 && c.z > STANDS["1914"][1]).map((c) => c.z)); if (z > was + 1) by++; else if (n > 1) expect(was - z, `the line in ${i}`).toBeLessThan(0.1); was = z; if (m.handling && /regrip|lift|seat/.test(m.handling.phase)) fitted.add(m.handling.carId!); });
    console.log(`row 11: ${leaps} leaps, ${by} cars went by, wheels on ${fitted.size}, he waits in ${((100 * waits) / n).toFixed(0)} % of ${n}, while she speaks in ${((100 * idle) / said).toFixed(0)} %, hidden ${hid}`);
    expect(n, "photographs looked at").toBeGreaterThan(n1 - 5); expect(by).toBeGreaterThanOrEqual(4); expect(waits / n).toBeGreaterThan(0.38); expect(waits / n).toBeLessThan(0.72); expect(idle / said).toBeLessThan(0.1); expect(hid / n).toBeLessThan(0.05); expect(low, "nobody near the eye").toBe(0);
    { let n = 0, covered = 0, near = 0; film("1914", ["day1", "day2", "scored"], (id, s, f, m) => { if (id !== "scored" || s > k.empty!.at) return; n++; if (hidden(ends(id, s), m, f.men)) covered++; if (m.x > 244.9 && m.x < 247 && m.z > -134 && m.z < -129) near++; }); console.log(`scored: ${n} pictures with men, he on his way in ${near}, covered in ${covered}`); expect(near / n, "he is on his way while it is drawn").toBeGreaterThan(0.95); expect((n - covered) / 30, "and seen there, s").toBeGreaterThan(2); expect(k.seconds - k.empty!.at - k.empty!.over, "then it is there alone").toBeGreaterThan(2.2); }
    const W = wayFrom(P[n1]); let far = 0; for (let i = 0; i < W.length; i += 6) { expect(W[i]).toBeGreaterThan(245); expect(W[i]).toBeLessThan(247); far += Math.hypot(W[i + 3] - W[i], W[i + 4] - W[i + 1]); if (i) expect(Math.hypot(W[i] - W[i - 3], W[i + 1] - W[i - 2]), "no gap").toBeLessThan(0.03); } expect(far / (((DAY.late - DAY.up) * 3600) / ROUND), "metres for every car").toBeGreaterThan(8);
  }, 900000);
  it("who is watched in row 11 (D573): nobody on the lines works more than about half the time; the man with the wheel a fifth to a third. A fact of the model, told nowhere", () => {
    const p = new Plant("1914"), T: Record<string, { work: number; wait: number; n: number }> = {}; p.seek(999, 30, 0.1); for (let t = 1000; t < 1500; t += 1) for (const m of p.to(t).men) { const r = (T[m.id] ??= { work: 0, wait: 0, n: 0 }); r.n++; if (m.action === "work") r.work++; else if (m.action === "wait" || m.action === "rest") r.wait++; }
    expect(Math.max(...Object.values(T).map((r) => r.work / r.n))).toBeLessThan(0.62); expect(Math.max(...Object.values(T).map((r) => 1 - r.wait / r.n))).toBeLessThan(0.7); const h = T[HERO["1914"]]; expect(h.work / h.n).toBeGreaterThan(0.15); expect(h.work / h.n).toBeLessThan(0.36);
  }, 600000);
  it("row 8b (D545): the ways of both years are taken down for the same length of the plant's time, and those of 1914 are there before they are drawn", () => {
    const b = scene("both"), k = no("both"), from = scene("jolt").lines!.record!; expect(b.beside!.span).toBe(SPAN); expect(from).toBeLessThanOrEqual(C[no("jolt")].at(scene("jolt").seconds).plant); expect(SPAN).toBeGreaterThan(200);
    for (let s = b.beside!.grow[0]; s <= b.beside!.grow[0] + b.beside!.grow[1]; s += 0.1) { const x = (s - b.beside!.grow[0]) / b.beside!.grow[1]; expect(C[k].at(s).plant - from).toBeGreaterThanOrEqual(SPAN * x * (0.35 + 0.65 * x)); }
  });
  it("rows 4 and 5 (D601, D602): the finished floor without men stands two seconds at most, and no column between the eye and the aisle he walks; then the door, where one finished car of 1913 goes out while we look, by itself; not two, or the model's pace would look like history (D533, D564)", () => {
    const q = scene("tangle"), e = ends("tangle", q.seconds); expect(q.seconds - q.empty!.at).toBeLessThanOrEqual(2); expect(SCENES[no("tangle") + 1].id).toBe("door"); expect([scene("door").clock, scene("door").words]).toEqual([undefined, undefined]);
    for (let z = -121; z > -150; z -= 1) for (const x of COLUMN_X) for (const c of COLUMN_Z) { const dx = 240.9 - e[0], dz = z - e[2], u = ((x - e[0]) * dx + (c - e[2]) * dz) / (dx * dx + dz * dz); if (u > 0 && u < 1 && e[1] * (1 - u) < 4.2) expect(Math.hypot(x - e[0] - u * dx, c - e[2] - u * dz), `column ${c.toFixed(0)} before ${z}`).toBeGreaterThan(0.45); }
    const out = new Set<number>(), seen = new Map<number, number>(); film("1913", ["door"], (_i, s, f) => { const d = ends("door", s); for (const m of f.men) expect(Math.hypot(m.x - d[0], m.z - d[2]), `${m.id} at the eye`).toBeGreaterThan(0.5); for (const c of f.cars) if (c.stage === "driven_off") { const w = seen.get(c.id); if (w !== undefined && w < HALL.maxX && c.x >= HALL.maxX && Math.abs(c.z - HALL.door.z) < HALL.door.halfW) out.add(c.id); seen.set(c.id, c.x); } }); expect(out.size).toBe(1);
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
