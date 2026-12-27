// Every sentence about his car, held against the picture in which it stands (D303). One car of each year goes from its first part to the door, once with the clock let run and once with long looks at the pace of life in between. The judge below knows nothing of
// core/need.ts, core/seen.ts and core/follow.ts: it reads the words as the visitor does, and the men, parts and cars of the frame that is drawn. A sentence it does not know is a fault as well.
import { readFileSync } from "node:fs";
import * as THREE from "three/webgpu";
import { describe, expect, it } from "vitest";
import type { ManPose, StageFrame, Year } from "../../contract";
import { groupsOf } from "../../cars/car";
import { holding } from "../../handling";
import { CLIPS } from "../../men/clipdata";
import { playOf } from "../../men/timing";
import { headOf } from "../near";
import { opNumber } from "../ops";
import { Guest } from "./own";

const HALL = JSON.parse(readFileSync("assets/stage/hall/layout.json", "utf8")) as { blockers: Record<Year, number[][]> };
/** The parts by the names the visitor reads, as the frame names them: in hands, in heaps and on trucks, on the car. */
const PART: readonly [RegExp, RegExp, string][] = [[/axle|frame on the axles/, /axle|frame/, "front_axle"], [/frame/, /^frame/, "frame"], [/wheels?/, /^wheel/, "wheels"], [/dash/, /dash/, "dash"], [/tank/, /tank/, "tank"], [/muffler/, /muffler/, "muffler"], [/radiator/, /radiator/, "radiator"], [/drive shaft|motor/, /motor/, "motor"], [/small parts/, /small/, "none"], [/front spring/, /spring/, "springs"]];
/** The one that is named first. */
const partIn = (s: string) => PART.map((p) => ({ p, i: s.search(p[0]) })).filter((q) => q.i >= 0).sort((a, b) => a.i - b.i)[0]?.p;
/** What hands must be doing for these words. */
const VERBS: readonly [RegExp, RegExp][] = [[/takes?|picks? up/, /^(grip|lift)$/], [/brings?/, /^(lift|roll|regrip|move|seat)$/], [/puts? on|lays?|sets?( down)?|lowers?/, /^(lift|move|seat)$/], [/fastens?/, /^(start|rundown|tighten)$/]];
/** 1914: at which operations hands are at that thing (S001 pp.142-150). */
const AT: readonly [RegExp, readonly number[]][] = [[/front axle/, [4]], [/axles/, [3]], [/front spring/, [6]], [/rear spring/, [11]], [/gasoline tank/, [8]], [/drive shaft/, [14]], [/motor to the frame/, [16]], [/front of the motor/, [13]], [/motor/, [10, 13, 16]], [/spark plugs/, [12]], [/dash/, [18]], [/muffler/, [19, 28]], [/wheels/, [33]], [/radiator/, [38, 39, 40]]];
/** A sentence may stand so long after its hands (s of his own time): as long as it takes to read, at the pace of life; while time runs fast it goes with them. */
const READING = 1.9, AFTER = 0.65, FAST = 2.3;
/** Inside the picture, not at its rim, and not under the words about his car. */
const inPicture = (p: readonly number[], c: THREE.Camera): boolean => { const q = new THREE.Vector3(p[0], p[1], p[2]).project(c); return q.z < 1 && Math.abs(q.x) < 1 && Math.abs(q.y) < 1 && !(q.x < -0.34 && q.y < -0.3); };

interface Fault { at: string; words: string; why: string }
class Judge {
  readonly faults: Fault[] = []; readonly kinds = new Set<string>(); jobs = 0; shown = 0; private last = ""; private bad = new Set<string>(); private readonly was = new Map<string, number>(); private readonly bare = new Map<string, boolean>(); private z = 0; private x = 0; private moved = 0;
  constructor(private readonly year: Year, private readonly unit: number, private readonly camera: THREE.PerspectiveCamera) {}
  private hands(m: ManPose, f: StageFrame): { part: string; phase: string; op: number } | null {
    const car = f.cars.find((c) => c.id === this.unit)!, h = m.handling; if (Math.hypot(m.x - car.x, m.z - car.z) > 6 || !inPicture(headOf(m, f.year, f.t, f.speed), this.camera)) return null;
    if (h) { if (h.carId !== this.unit || /^(reach|release)$/.test(h.phase)) return null; const p = holding(h, m, car); return inPicture([p.x, p.y, p.z], this.camera) || inPicture([p.x, p.y + 0.3, p.z], this.camera) /* its upper part */ ? { part: h.part.replace("hoist_", ""), phase: h.phase, op: 0 } : null; }
    if (m.carrying) return !f.cars.some((c) => c !== car && Math.hypot(m.x - c.x, m.z - c.z) < Math.hypot(m.x - car.x, m.z - car.z)) /* else it is for that one */ && [1.05, 1.35].some((y) => inPicture([m.x + 0.45 * Math.sin(m.heading), m.y + y, m.z + 0.45 * Math.cos(m.heading)], this.camera)) ? { part: m.carrying, phase: "any", op: 0 } : null;
    if (m.action !== "work" || !m.target || m.speed > 0.22 || Math.hypot(m.target[0] - car.x, m.target[2] - car.z) > 2 || Math.hypot(m.target[0] - m.x, m.target[2] - m.z) > 1.3 || !CLIPS[playOf(m, f.year, f.t, f.speed).clip].hand || !inPicture(m.target, this.camera)) return null; return { part: "", phase: "work", op: opNumber(m.op) };
  }
  look(t: number, plant: number, rate: number, words: { now: string; next: string; run: string }, f: StageFrame, dt: number): void {
    const car = f.cars.find((c) => c.id === this.unit); if (!car) return; const seen = f.men.map((m) => this.hands(m, f)).filter((h) => h !== null), on = groupsOf(this.year, car.stage, car.fitted), lag = rate > FAST ? AFTER : READING;
    this.moved = Math.hypot(car.x - this.x, car.z - this.z) > 1e-4 ? 0 : this.moved + dt; this.x = car.x; this.z = car.z; const within = (k: string, yes: boolean, s: number): boolean => { if (yes) this.was.set(k, t); return t - (this.was.get(k) ?? -9) <= s; };
    // what comes to lie beside his car while he looks at the place is drawn only when hands reach for it (cars/plant.ts)
    for (const p of f.piles) if (!this.bare.has(p.id)) this.bare.set(p.id, inPicture([p.x, 0.2, p.z], this.camera)); for (const m of f.men) if (m.handling?.carId === this.unit) for (const p of f.piles) if (Math.hypot(p.x - car.x, p.z - car.z) < 4.5 && p.id.endsWith(m.handling.part.slice(0, 4))) this.bare.set(p.id, false);
    const lies = (part: RegExp, drawn = false): boolean => f.piles.some((p) => /^kit\./.test(p.id) && part.test(p.id.split(".").pop()!) && Math.hypot(p.x - car.x, p.z - car.z) < 4.5 && !(drawn && this.bare.get(p.id))), handled = (part: RegExp): boolean => seen.some((h) => part.test(h.part));
    const why = (s: string): string => {
      const men = /^(Two m|M)en/.test(s) ? 2 : 1, p = partIn(s);
      if (/works? on your car/.test(s)) return within(`w${men}`, seen.length >= men, lag) ? "" : "no hands at it are to be seen";
      if (/hangs on a hoist/.test(s)) return handled(/motor/) ? "" : "no motor on a hoist";
      if (/^(A man|Men|One man|Two men) /.test(s) && !/Finished|on a truck/.test(s)) {
        const verb = VERBS.find(([v]) => new RegExp(`^(A man|Men) (${v.source})\\b`).test(s)), bolts = /^(A man|Men) (fix|bolt|tighten|fasten|free|put|start|connect|set|screw|fill|hang|adjust|drive|oil|grease|fit)/.test(s), a = AT.find(([n]) => n.test(s));
        const n = p && verb ? seen.filter((h) => p[1].test(h.part) && (h.phase === "any" || verb[1].test(h.phase))).length : 0, w = bolts && a ? seen.filter((h) => a[1].includes(h.op)).length : 0;
        return within(s, n >= men || w >= men, lag) ? "" : "no such hands at that part are to be seen";
      }
      if (/chain carries (your car|it)/.test(s)) return this.year === "1913" ? "no chain" : this.moved > 0.5 ? "it stands" : /next men/.test(s) && seen.length ? "men have their hands on it" : /All its parts/.test(s) && !on.has("radiator") ? "parts are missing" : "";
      if (/None has been sent|crew is on its way/.test(s) || /^Your car waits\.$/.test(s)) return this.year === "1914" ? "it is on the chain" : within("idle", !seen.length, 0.65) ? "" : "hands are on it";
      if (/stands in its place/.test(s)) return this.moved > 0.05 || t < 1 ? "" : "it moves";
      if (/crew (is|has|have) (here|at your|come)/.test(s)) return within("crew", f.men.filter((m) => Math.hypot(m.x - car.x, m.z - car.z) < 2.8 && m.action !== "walk" && inPicture(headOf(m, f.year, f.t, f.speed), this.camera)).length > 1, lag) ? (/not here yet/.test(s) && p && lies(p[1]) ? "it is there" : "") : "nobody is at it";
      if (/waits for (the|parts)/.test(s) && !/crew|driver/.test(s)) return !p ? "" : lies(p[1]) ? "it is there" : handled(p[1]) ? "it is in hands" : on.has(p[2]) ? "it is on" : "";
      if (/not here yet|still at the stock|will put (it|them) on a truck|being put on a truck|on the way here|Nobody has fetched/.test(s)) { const q = partIn(words.next) ?? partIn(words.now) ?? partIn(words.run); return !q ? "" : lies(q[1]) ? "it is there" : f.trucks.some((k) => k.load && k.component && q[1].test(k.component) && Math.hypot(k.x - car.x, k.z - car.z) < 4) ? "its truck stands there" : ""; }
      if (/lies? ready/.test(s)) { const q = partIn(words.next)!; return lies(q[1], true) ? "" : "the floor is bare there"; }
      if (/^Next: the finishing crew/.test(s)) return ""; if (/^Next: /.test(s)) return !p ? "names nothing" : on.has(p[2]) ? "it is on" : p[2] !== "wheels" && handled(p[1]) ? "it is in hands" : "";
      if (/^All its parts are on\.( It waits\.)?$/.test(s)) return !["motor", "dash", "tank", "muffler", "radiator"].every((g) => on.has(g as never)) ? "parts are missing" : /waits/.test(s) && !within("idle", !seen.length, 0.65) ? "hands are on it" : "";
      if (/^(Finished\. )?Its driver gets on/.test(s)) return within("driver", f.men.some((m) => m.handling?.part === "driver" && m.handling.carId === this.unit), lag) ? "" : "nobody gets on";
      if (/hold of (it|your car)/.test(s)) return within(`h${men}`, seen.filter((h) => h.part === "car").length >= men, lag) ? "" : "nobody has";
      if (/waits (at the end of the line )?(for its driver|to be pushed out)|come to push|driver (comes|is on)|waits? (with it )?until the way is clear/.test(s)) return this.moved > 0 ? "" : "it moves"; if (/drives out|push it out|is pushed out/.test(s)) return this.moved < 1.2 ? "" : "it stands";
      if (/^The body goes on later/.test(s)) return this.year === "1914" ? "" : "no source for 1913"; if (/is outside, finished|is finished|^It stood in one place|^The men and the parts kept|^In 1913/.test(s)) return "";
      if (/wait up the line|still at another car|were here before|has reached the next men|They also fill it up/.test(s)) return ""; // of men elsewhere: the frame alone cannot tell
      return "unknown words";
    };
    const now = [words.now, words.next].filter(Boolean).flatMap((s) => (/Finished\. /.test(s) ? [s] : /^All its parts are on\./.test(s) ? [s] : s.split(/(?<=\.) (?=[A-Z])/))); if (words.now !== this.last) { this.last = words.now; this.shown++; if (/^(A man|Men) (?!works? on)/.test(words.now)) this.jobs++; this.kinds.add(words.now); }
    const wrong = new Set<string>(); for (const s of now) { const y = why(s); if (y) { const k = `${s}|${y}`; wrong.add(k); if (!this.bad.has(k)) this.faults.push({ at: `${t.toFixed(1)} s, plant ${plant.toFixed(0)}, ${rate.toFixed(1)}x`, words: s, why: y }); } } this.bad = wrong;
  }
}
/** `looks`: he lets the clock run for 5 s and looks on for 9 s at the pace of life, by turns; else he presses the key whenever it is offered. */
function ride(year: Year, looks: boolean): Judge & { own: number; over: boolean; t: number } {
  const g = new Guest(year, year === "1913" ? 300 : 2000, HALL.blockers[year].map(([minX, maxX, minZ, maxZ]) => ({ minX, maxX, minZ, maxZ }))); (g.follow as unknown as { anew(): void }).anew(); const own = g.follow.own[year]!, j = new Judge(year, own, g.camera), dt = 1 / 20; let free = 0, over = false;
  for (let i = 0; i < 20 * 900 && !over; i++) {
    const l = g.step(dt); over = !l.need || g.follow.ended[year]; if (over) break; if (l.t > 0.5) j.look(l.t, l.plant, l.rate, l.words, l.frame, dt);
    if (looks && l.t % 14 > 5) { if (g.follow.running) g.key("N"); free = 0; } else { free = g.follow.running ? 0 : free + dt; if (free > 0.4) { g.key("N"); free = 0; } }
  }
  return Object.assign(j, { own, over, t: g.t });
}
for (const year of ["1913", "1914"] as const) describe(year, () => {
  for (const looks of [false, true]) it(`every sentence is true in the picture in which it stands, ${looks ? "with long looks at the pace of life" : "while time runs"}`, () => {
    const j = ride(year, looks); console.log(`${year}, car ${j.own}, ${looks ? "looking on" : "in one go"}, ${j.t.toFixed(0)} s: ${j.shown} sentences (${j.kinds.size} different), ${j.jobs} of a job; ${j.faults.length} untrue\n${j.faults.map((f) => `  ${f.at}: "${f.words}": ${f.why}`).join("\n")}`);
    expect(j.over).toBe(true); expect(j.jobs).toBeGreaterThanOrEqual(8); expect(j.faults).toEqual([]);
  }, 240_000);
});
