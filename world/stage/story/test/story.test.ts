import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Plant } from "../../core/test/helpers";
import { LOOKS_OF, castOf } from "../../men/cast";
import { wardrobeOf } from "../../men/index";
import { numberOf } from "../../men/timing";
import { overlay } from "../../core/overlay";
import { along } from "../scene";
import { Beats } from "../../core/beat";
import { BEATS, HERO, SCENES, STANDS } from "../scenes";
import { Story, clocksOf, stays } from "../story";
import { Walk } from "../walk";
import { HALL } from "../../core/plan";

let night = 0;
const calls: string[] = [], C = clocksOf(SCENES), no = (id: string) => SCENES.findIndex((q) => q.id === id), scene = (id: string) => SCENES[no(id)], ends = (id: string, s: number) => along(scene(id).camera as never, s);
const story = () => { calls.length = 0; const s = new Story(SCENES, { keep: () => undefined, kept: () => false, beside: () => undefined, hold: () => calls.push("hold"), reveal: () => undefined, release: () => undefined, cut: () => undefined, place: (q, t) => calls.push(`${q.id} ${t.toFixed(0)}`), words: (b, w, _s, own) => calls.push(`${b ? `${b}: ` : ""}${w}${own ? ` ${own}` : ""}`), fast: () => undefined, dark: (a) => { night = a; }, over: (f) => calls.push(`over ${f}`), ready: () => false, room: (q) => calls.push(`room ${q ? q.id : "left"}`) }); s.heroes = { "1913": HERO["1913"], "1914": HERO["1914"] }; return s; };

describe("the clock of a scene", () => {
  it("never runs back, has no jump, and is the integral of its pace", () => {
    SCENES.forEach((q, n) => {
      const c = C[n]; let sum = c.at(0).plant, was = c.at(0);
      for (let i = 1; i <= q.seconds * 1000; i++) { const now = c.at(i / 1000); expect(now.plant).toBeGreaterThanOrEqual(was.plant); sum += (now.rate + was.rate) / 2000; was = now; }
      expect(was.plant).toBeCloseTo(sum, 1); expect(was.rate, q.id).toBeCloseTo(/^(table|question|rest|gate|cold)$/.test(q.id) ? 0 : 1, 5);
    });
  });
  it("leaves nothing out within a year of the hall", () => { for (let i = 1; i < SCENES.length; i++) if (SCENES[i].year === SCENES[i - 1].year) expect(C[i].at(0).plant).toBeCloseTo(C[i - 1].at(SCENES[i - 1].seconds).plant, 9); });
  it("runs at the pace of life in everything that shows work or a door; only from above, in 1913, does it run faster, and there the clock is seen (D535)", () => {
    SCENES.forEach((q, i) => { for (let t = (q.unseen ?? 0) + 0.01; t < q.seconds; t += 0.05) { if (q.jolt !== undefined && t < q.jolt + 0.55) continue; const r = C[i].at(t).rate; if (q.id === "tangle") expect(q.clock).toBe(true); else expect(r === 0 || Math.abs(r - 1) < 1e-6, `${q.id} ${t}`).toBe(true); } });
    const n = no("tangle"), q = SCENES[n]; for (let t = 0; t < q.seconds - 0.1; t += 0.05) if (C[n].at(t).rate > 6) along(q.camera as never, t + 0.05).forEach((v, k) => expect(Math.abs(v - along(q.camera as never, t)[k])).toBeLessThan(0.02));
  });
  it("1914 rests until the jolt, and the jolt is the cut into the full hall, from the same eye as the empty floors of both years (D532)", () => {
    const n = no("jolt"), q = SCENES[n]; expect(C[n].at(q.jolt!).plant).toBe(scene("rest").plant.from); expect(q.dissolve).toBeUndefined(); const s = story(); s.start(no("rest")); expect(s.slack).toBeCloseTo(scene("rest").seconds + q.jolt!, 6); s.stop();
    const top = ends("tangle", scene("tangle").seconds); for (const id of ["question", "rest", "jolt"]) expect(ends(id, 0)).toEqual(top);
  });
});
describe("the story", () => {
  it("draws a year's ways only over that year", () => { const s = story(), lit = new Set<string>(); s.start(); for (let i = 0; i < 9999 && s.running; i++) { s.advance(1 / 60); if (s.running && overlay.on && overlay.uShown.value > 0.1) lit.add(s.scene.id); } expect([...lit]).toEqual(["tangle", "question"]); });
  it("a window higher than wide sees as much of the floor across", () => { const s = story(), f = { men: [], cars: [] } as never; s.start(no("rest")); s.advance(1); const a = s.pose(f)!.fov; s.aspect = 0.46; const b = s.pose(f)!.fov, w = (v: number, r: number) => Math.tan((v * Math.PI) / 360) * r; expect(a).toBeCloseTo(60, 6); expect(w(b, 0.46)).toBeCloseTo(w(60, 0.77), 6); s.stop(); });
  it("plays through, is dark only where the table is still missing, shows an empty hall between the years, and leaves nothing switched on", () => {
    const s = story(), f = { men: [1], cars: [1], trucks: [1], piles: [1], events: [1] } as never; s.start(); let empty = 0, t = 0;
    for (let i = 0; i < 9999 && s.running; i++) { s.advance(1 / 60); t += 1 / 60; if (!s.running) break; if (s.view(f).men.length === 0) { empty++; expect(["question", "rest"]).toContain(s.scene.id); } expect(night, s.scene.id).toBe(/^(table|gate|cold|source)$/.test(s.scene.id) ? 1 : 0); }
    for (const q of SCENES) for (const w of q.words ?? []) expect(/^[\u201c]|\u201d$/.test(w.small), w.small).toBe(w.as === "quote"); // her words, and only hers, are set apart
    expect(calls.at(-1)).toBe("over true"); expect(t).toBeGreaterThan(120); expect(t).toBeLessThanOrEqual(145); expect(night).toBe(0); expect(empty / 60).toBeGreaterThan(8);
    expect([overlay.on, overlay.kept, overlay.cars, overlay.shown, overlay.window, overlay.you, overlay.uDusk.value, overlay.builders]).toEqual([false, null, true, 0, 600, null, 0, false]);
  });
  it("writes no number but five dollars, the years and the dates of the letter, no rate and not that one year was faster", () => { const may = ["$5 a day", "23 January 1914", "January 1914"]; for (const q of SCENES) for (const w of q.words ?? []) for (const t of [w.small, w.big.replace(/^191[34]$/, "")]) { let left = t.replace(/\u00a0/g, " "); for (const m of may) left = left.replace(m, ""); expect(left).not.toMatch(/\d|because|thanks|so that|faster|quicker than|per hour|minutes|twice|thousand|cars a/i); } });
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
  const hidden = (e: readonly number[], m: { id: string; x: number; z: number }, men: readonly { id: string; x: number; z: number }[]) => { const dx = m.x - e[0], dz = m.z - e[2], d = Math.hypot(dx, dz); return men.some((o) => { if (o.id === m.id) return false; const u = ((o.x - e[0]) * dx + (o.z - e[2]) * dz) / (d * d); return u > 0.1 && u < 0.9 && Math.hypot(o.x - e[0] - u * dx, o.z - e[2] - u * dz) < 0.22; }); };
  const film = (year: "1913" | "1914", ids: string[], each: (id: string, s: number, f: ReturnType<Plant["to"]>, m: ReturnType<Plant["to"]>["men"][number]) => void) => {
    const p = new Plant(year), first = SCENES.findIndex((q) => q.year === year), from = SCENES[first].plant.from!; if (year === "1913") { p.seekPage(from, 30, 0.1); p.beats(new Beats(BEATS, p.origin)); } else p.seek(from, 30, 0.1);
    for (let i = first; i <= Math.max(...ids.map(no)); i++) for (let s = 1 / 30; s < SCENES[i].seconds; s += 1 / 30) { const t = C[i].at(s).plant, f = year === "1913" && t < BEATS.at(-1)!.to ? p.toBeat(t) : p.to(t); if (ids.includes(SCENES[i].id) && s > (SCENES[i].unseen ?? 0)) each(SCENES[i].id, s, f, f.men.find((q) => q.id === HERO[year])!); }
  };
  it("row 3 and row 8: he stands at the same place in the picture, as large; in 1913 he has walked there with the wheel, in 1914 he and the eye have not gone a step and the car has come", () => {
    const at: Record<string, Seen[]> = {}, way: Record<string, number> = {}, did: Record<string, string[]> = {}; let was: { x: number; z: number } | null = null, hid = 0, n = 0;
    for (const [y, id] of [["1913", "carry"], ["1914", "stands"]] as const) { was = null; film(y, [id], (_i, s, f, m) => { const e = ends(id, s), d = (did[id] ??= []); way[id] = (way[id] ?? 0) + (was ? Math.hypot(m.x - was.x, m.z - was.z) : 0); was = m; const h = m.handling?.phase ?? "none"; if (d.at(-1) !== h) d.push(h); if (h === "seat" || h === "release") { (at[id] ??= []).push(inPicture(e, m.x, 1.3, m.z)); n++; if (hidden(e, m, f.men)) hid++; expect(Math.hypot(m.x - STANDS[y][0][0], m.z - STANDS[y][0][1])).toBeLessThan(0.1); } }); }
    const mid = (q: Seen[], k: keyof Seen) => q.reduce((a, v) => a + v[k], 0) / q.length; for (const k of ["x", "y"] as const) expect(Math.abs(mid(at.carry, k) - mid(at.stands, k)), k).toBeLessThan(0.06); expect(mid(at.carry, "far") / mid(at.stands, "far")).toBeCloseTo(1, 1);
    expect(way.carry).toBeGreaterThan(5); expect(way.stands).toBeLessThan(1.2); expect(did.carry.join(" ")).toMatch(/move seat release/); expect(did.stands.join(" ")).toMatch(/lift seat release/); expect(hid / n).toBeLessThan(0.1);
    expect(ends("stands", 0)).toEqual(ends("stands", scene("stands").seconds)); expect(ends("wide", 0)).toEqual(ends("stands", 0)); expect(ends("carry", scene("carry").seconds)[6]).toBe(ends("stands", 0)[6]);
  }, 600000);
  it("row 9: one move, always upwards and back, never a cut; row 10: the eye is locked, nobody stands before him, he works to the end of the nut, and the next car has come nearer all the while", () => {
    let y = 0, z = 1e9; for (let s = 0; s <= scene("wide").seconds; s += 0.1) { const e = ends("wide", s); expect(e[1]).toBeGreaterThanOrEqual(y - 1e-9); expect(e[2]).toBeLessThanOrEqual(z + 1e-9); [, y, z] = e; } expect(scene("wide").unseen).toBeUndefined(); expect(scene("wide").dissolve).toBeUndefined();
    expect((scene("caught").camera as unknown[]).length).toBe(1); const next: number[] = [], did: string[] = []; let hid = 0, n = 0;
    film("1914", ["caught"], (_i, s, f, m) => { n++; if (hidden(ends("caught", s), m, f.men)) hid++; const h = m.handling?.phase ?? "none"; if (did.at(-1) !== h) did.push(h); const c = f.cars.filter((q) => Math.abs(q.x - 247.8) < 0.4 && q.z > m.z + 1.5).sort((a, b) => a.z - b.z)[0]; next.push(c.z - 1.27 - m.z); });
    expect(did.join(" ")).toMatch(/seat release start rundown tighten none$/); expect(hid / n).toBeLessThan(0.05); expect(next.at(-1)!).toBeLessThan(2.4); expect(next.at(-1)!).toBeGreaterThan(0);
  }, 600000);
  it("row 5: a finished car of 1913 goes out by this door while we look, by itself (D533)", () => {
    const out = new Set<number>(), seen = new Map<number, number>(); film("1913", ["door"], (_i, _s, f) => { for (const c of f.cars) if (c.stage === "driven_off") { const w = seen.get(c.id); if (w !== undefined && w < HALL.maxX && c.x >= HALL.maxX && Math.abs(c.z - HALL.door.z) < HALL.door.halfW) out.add(c.id); seen.set(c.id, c.x); } }); expect(out.size).toBe(1);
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
