// What the page says of the visitor's car, held against the hands in the picture (F125), and a visitor without a browser who follows one car of each year to its end with the one key (F126 to F128).
import { toLocal } from "../plan";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Year } from "../../contract";
import { placed, type Rect } from "../follow";
import { reached, same, spoken, stepOf, tell, type Need } from "../need";
import { opNumber } from "../ops";
import { Plant } from "./helpers";
import { Guest } from "./own";

const HALL = JSON.parse(readFileSync("assets/stage/hall/layout.json", "utf8")) as { blockers: Record<Year, number[][]> };
const blockers = (y: Year) => HALL.blockers[y].map(([minX, maxX, minZ, maxZ]) => ({ minX, maxX, minZ, maxZ }));

for (const year of ["1913", "1914"] as const) describe(`${year}: text against hands`, () => {
  const p = new Plant(year), cars = new Set<number>(), bare: string[] = [], still: string[] = [], idle: string[] = [], came: Record<string, { n: number; hands: number }> = {}, had = new Set<string>(), signs: string[] = [], last = new Map<number, { n: Need; x: number; z: number }>(); let said = 0;
  p.seek(400);
  for (const end = p.t + 1200; p.t < end;) {
    const f = p.step(0.5);
    for (const c of f.cars) {
      const n = p.director.about(c.id); if (!n) continue; const t = tell(n), was = last.get(c.id); last.set(c.id, { n, x: c.x, z: c.z }); cars.add(c.id);
      const by = f.men.filter((m) => Math.hypot(m.x - c.x, m.z - c.z) < 4.5), k = `${c.id} ${n.part}`;
      if (n.going && n.part !== "out" && !n.finish) {
        said++; had.add(k); if (n.part !== "wheels" && !by.some((m) => (m.handling && m.handling.carId === c.id && m.handling.phase !== "reach") || (m.carrying !== null && m.carrying === n.part) || (year === "1914" && m.action === "work" && opNumber(m.op ?? undefined) === n.op))) bare.push(`${k} at ${p.t}`);
      }
      if (year === "1914" && n.op && n.part !== "out" && !n.going && !by.some((m) => (m.action === "work" || m.handling) && opNumber(m.op ?? undefined) === n.op)) idle.push(`${c.id} op ${n.op}`);
      if (/drives out|push it out/.test(t.now) && !/come to/.test(t.now) && was?.n.out === "rolls" && n.out === "rolls" && Math.hypot(c.x - was.x, c.z - was.z) < 0.001) still.push(k);
      if (was && was.n.part !== n.part && ["muffler", "tank", "radiator", "dash", "motor"].includes(was.n.part)) { const q = (came[was.n.part] ??= { n: 0, hands: 0 }); q.n++; if (had.has(`${c.id} ${was.n.part}`)) q.hands++; }
      const waits = /waits/.test(t.car), so = n.part === "out" ? n.out === "waits" || !!n.halts : year === "1913" && !n.going && !n.finish && (!!n.missing || n.crew === "none" || n.crew === "coming"); if (waits !== so || /ready/.test(t.part) && (year === "1913" || n.busy)) signs.push(`${k}: ${t.car}, ${t.part}`);
      if (!t.until && n.out !== "parked") signs.push(`${k}: no way on`); if (t.goal && reached(t.goal, n, n) && !n.going && t.goal !== "outside") signs.push(`${k}: ${t.until} is so already`);
    }
  }
  it("what is said to go on is in somebody's hands", () => { console.log(`${year}: ${cars.size} cars, ${said} looks at a part that goes on, ${bare.length} without a hand; ${idle.length} operations told without a man at them; put on with hands: ${JSON.stringify(came)}`); expect(cars.size).toBeGreaterThanOrEqual(60); expect(said).toBeGreaterThan(500); expect(bare).toEqual([]); expect(idle).toEqual([]); });
  it("no muffler, dash or motor comes on by itself", () => { for (const k of ["muffler", "dash", "motor"]) { const q = came[k]; expect(q.n, k).toBeGreaterThan(15); expect(q.hands, k).toBe(q.n); } });
  it("a car that is said to go out moves", () => expect(still).toEqual([]));
  it("the marks say truly who waits, and there is always a way on that is not there yet", () => expect(signs).toEqual([]));
});

for (const year of ["1913", "1914"] as const) describe(`${year}: one car from its first part to its end with the one key`, () => {
  const g = new Guest(year, year === "1913" ? 300 : 2000, blockers(year)); (g.follow as unknown as { anew(): void }).anew(); const own = g.follow.own[year]!, none: string[] = [], other: string[] = [], hidden: string[] = [], steps: string[] = []; let since = 0, over = false, empty = 0, cuts = 0, seen = 0, quiet = 0, longest = 0, words = "", face = 0, faces = 0, leaps = 0, top = 0, jumps = 0, rushed = 0, held = 0, told = 0, false_ = 0, lag = 0, plant = 0, rate = 1, lied = "", was: [number, number] = [0, 0];
  for (let i = 0; i < 6000 && !over; i++) {
    const l = g.step(1 / 15), n = l.need; over = !n || g.follow.ended[year]; if (over) break;
    if (!l.words.run) none.push(`${l.t.toFixed(1)} ${l.words.now}`);
    if (l.own !== own || l.offer) other.push(`${l.t.toFixed(1)} ${l.offer?.do}`);
    if (g.follow.step !== stepOf(spoken(n!)) || !(l.words.now + l.words.next).length) steps.push(l.words.now);
    seen++; if (l.mode !== "with the car" || l.sight!.off > 0.5 || l.sight!.far > 3.6) hidden.push(`${l.t.toFixed(1)} ${n!.part} ${l.mode} ${JSON.stringify(l.sight)}`); if (l.sight!.head < 0.4) { face += 1 / 15; faces = Math.max(faces, face); } else face = 0;
    // he goes only with his car: his place on it changes only by the short shift to another place on it
    { const at = toLocal(n!.x, n!.z, n!.heading, g.v.x, g.v.z); if (i && Math.hypot(at[0] - was[0], at[1] - was[1]) > 0.25) leaps++; was = at; }
    if (l.words.now + l.words.next !== words || l.rate > 1) { quiet = 0; words = l.words.now + l.words.next; } else longest = Math.max(longest, (quiet += 1 / 15));
    // F165: one unbroken run. The plant goes on by what the rate says and no more, the rate changes gently, and while a part is in hands at his car it is slow
    { if (i && l.plant - plant > (1 / 15) * Math.max(1, l.rate) + 1e-3) { if (year === "1913" && n!.out === "rolls" && g.sign === "later") cuts++; else jumps++; } if (l.rate / rate > 1.2) jumps++; plant = l.plant; rate = l.rate; if (year === "1914" && (n!.part === "water" || n!.out === "line")) empty = Math.max(empty, l.rate); else top = Math.max(top, l.rate); if (n!.going && n!.place === "hands" && n!.part !== "out") { held += 1 / 15; if (held > 0.6 && held < 5 && l.rate > 2.5) rushed++; } else held = 0;
      // F168: what is said of a part is done with that part, by a man who has hold of it; a sentence may stand on for as long as it takes to read it
      const k = /^(A man|Men) (takes?|picks? up|brings?|puts? on|lays?|sets? down|fastens?|lowers?|sets?) (?:the |a )?(dash|gasoline tank|motor|muffler|radiator|wheels?|frame|front axle|rear axle)/.exec(l.words.now), PART: Record<string, RegExp> = { "gasoline tank": /tank/, wheels: /wheel/, wheel: /wheel/, motor: /motor/, "front axle": /front_axle/, "rear axle": /rear_axle/ };
      if (k) { told++; const is = PART[k[3]] ?? new RegExp(k[3]), by = l.frame.men.filter((m) => (m.handling ? m.handling.carId === own && is.test(m.handling.part) && m.handling.phase !== "reach" : is.test(m.carrying ?? "")) && Math.hypot(m.x - n!.x, m.z - n!.z) < 6); lag = by.length ? 0 : lag + 1 / 15; if (lag > 1.6) { false_++; lied ||= `${l.t.toFixed(1)} ${l.words.now}`; } } else lag = 0; }
    if (i % 23 === 0) g.key("C"); // whatever the key says: never another car
    since = g.follow.running ? 0 : since + 1 / 15; if (since > 2) g.key("N");
  }
  it("his car stays his, whatever he presses", () => { expect(other).toEqual([]); expect(g.follow.own[year]).toBe(own); });
  it("there is a way on at every moment, and it leads to the end", () => { console.log(`${year}: car ${own} to its end in ${g.t.toFixed(0)} s, ${seen} looks, somebody's head before his eyes for at most ${faces.toFixed(1)} s, ${leaps} leaps against his car, longest quiet ${longest.toFixed(1)} s`); expect(none).toEqual([]); expect(over).toBe(true); });
  it("he is with his car in every picture, it is near and in the middle, and he moves only with it (D292)", () => { expect(hidden).toEqual([]); expect(faces).toBeLessThan(1); expect(leaps).toBe(0); });
  it("time runs in one unbroken stretch, and slowly while a part is in hands at his car (F165, D302)", () => { console.log(`${year}: at most ${top.toFixed(0)}x, ${jumps} jumps, ${rushed} pictures too fast; ${told} of a part in hands, ${false_} of them untrue ${lied}; ${cuts} parts of the way out left out, at most ${empty.toFixed(0)}x when all is on`); expect(cuts).toBeLessThanOrEqual(1); expect(empty).toBeLessThanOrEqual(50); if (year === "1914") expect(cuts).toBe(0); expect(jumps).toBe(0); expect(top).toBeGreaterThan(8); expect(top).toBeLessThanOrEqual(20); expect(rushed).toBe(0); });
  it("what is said of a part, hands do (F168)", () => { expect(told).toBeGreaterThan(100); expect(false_).toBe(0); });
  it("the step the other year keeps is the part that is named", () => expect(steps).toEqual([]));
  it("his car does not go out of the picture in front of his eyes", () => { const far = () => { const n = g.follow.need, c = (g.follow as unknown as { h: { visitor: { x: number; z: number } } }).h.visitor; return n ? Math.hypot(n.x - c.x, n.z - c.z) : -1; }; let d = far(), last = d; for (let i = 0; i < 15 * 70 && last >= 0; i++) { d = last; g.step(1 / 15); last = far(); } console.log(`${year}: his car ${last < 0 ? `left the picture ${d.toFixed(0)} m from him` : `still stands ${last.toFixed(1)} m from him`}`); if (last < 0) expect(d).toBeGreaterThan(30); });
  it("when his car is gone the key brings a new one at its beginning", () => { for (let i = 0; i < 40; i++) g.step(1 / 15); expect(g.follow.offer?.do).toBe("new"); g.key("C"); expect(g.follow.own[year]).not.toBe(own); expect(["axles", "wheels", "tank", "motor"]).toContain(g.follow.step); });
});

describe("words and marks", () => {
  it("the same step is said only of the same part", () => { expect(same("muffler", "motor")).toBe(false); expect(same("frame", "axles")).toBe(false); expect(same("small_parts", "radiator")).toBe(false); expect(same("front_axle", "axles")).toBe(true); expect(same("fluids", "water")).toBe(true); });
  it("no mark lies on the words or on the other mark", () => {
    const words: Rect[] = [{ left: 50, top: 560, right: 560, bottom: 800 }, { left: 50, top: 30, right: 760, bottom: 240 }];
    for (let x = 34; x < 1560; x += 37) for (let y = 70; y < 860; y += 23) for (const other of [null, [x + 20, y + 6]] as const) {
      const [X, Y] = placed(x, y, "water, gasoline: awaited", "", words, other, 1600), r = { left: X - 14, right: X - 14 + 34 + 24 * 8.4, top: Y - 16, bottom: Y + 16 };
      for (const w of words) expect(r.left < w.right && r.right > w.left && r.top < w.bottom && r.bottom > w.top, `${x},${y}`).toBe(false); expect(r.right).toBeLessThanOrEqual(1601); if (other) expect(Math.abs(other[1] - Y) >= 31 || Math.abs(other[0] - X) >= 190).toBe(true);
    }
  });
});
