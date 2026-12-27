// The free walk with one car (core/need.ts, core/follow.ts): what is said about a car is checked against what is then seen on it.
import { describe, expect, it } from "vitest";
import type { Year } from "../../contract";
import type { WorkerLike } from "../../../../sim/worker/client";
import { PlantHost } from "../away";
import { looked } from "../follow";
import { Along, Journey, placeFor, towards, type P3 } from "../journey";
import { FITS, LINE_SAYS, stepOf, tell, type Need, type PartId, type StepKey } from "../need";
import { COLUMN_HALF, COLUMN_X, COLUMN_Z, HALL } from "../plan";
import { opNumber } from "../ops";
import { YearSim } from "../simhost";
import { Plant } from "./helpers";

/** The part in a man's hands (grip table) by the name the visitor reads. */
const HELD: Record<string, PartId> = { front_axle: "axles", rear_axle: "axles", frame: "frame", wheel_f: "wheels", wheel_r: "wheels", motor: "motor", hoist_motor: "motor", dash: "dash", tank: "tank", radiator: "radiator", muffler: "muffler" };
interface Arrival { unit: number; part: PartId; men: string[]; said: Need; before: number }
/** Runs a year and notes for every car each part that comes: the hands on it and the operation begun, read off the picture alone, with what was said about the car last before that. */
function arrivals(year: Year, seconds: number): { all: Arrival[]; wrongPlace: string[]; told: Set<string>; trucks: number; late: number } {
  const p = new Plant(year), said = new Map<number, { n: Need; t: number }>(), seen = new Set<string>(), all: Arrival[] = [], wrongPlace: string[] = [], told = new Set<string>(); let trucks = 0, late = 0;
  p.seek(400);
  for (const end = p.t + seconds; p.t < end;) {
    const f = p.step(0.25), held = new Map<string, string[]>();
    for (const m of f.men) { const h = m.handling, part = h && HELD[h.part]; if (part && h.carId !== null) held.set(`${h.carId}:${part}`, [...(held.get(`${h.carId}:${part}`) ?? []), m.id]); }
    if (year === "1914") for (const c of f.cars) { const q = FITS.find((k) => k.op === opNumber(c.work?.op ?? undefined)); if (q && !held.has(`${c.id}:${q.part}`) && !HELD[q.part]) held.set(`${c.id}:${q.part}`, []); }
    for (const [k, men] of held) if (!seen.has(k)) { seen.add(k); const [u, part] = k.split(":"), s = said.get(+u); if (s) all.push({ unit: +u, part: part as PartId, men, said: s.n, before: p.t - s.t }); }
    for (const c of f.cars) {
      const n = p.director.about(c.id); if (!n) continue; const was = said.get(c.id)?.n; told.add(JSON.stringify(tell(n)));
      if (was?.place === "truck" && n.place === "floor" && (was.missing ?? was.part) === (n.missing ?? n.part)) { trucks++; if (Math.min(...f.trucks.filter((q) => q.component === n.part || q.component === (n.missing ?? n.part)).map((q) => Math.hypot(q.x - c.x, q.z - c.z))) > 6) late++; if (!f.piles.some((q) => q.id.startsWith("kit.") && Math.hypot(q.x - c.x, q.z - c.z) < 4.5)) wrongPlace.push(`${c.id} ${n.part}`); }
      said.set(c.id, { n, t: p.t });
    }
  }
  return { all, wrongPlace, told, trucks, late };
}
for (const year of ["1913", "1914"] as const) describe(year, () => {
  const r = arrivals(year, 900);
  it("the part named as the next is the one that comes, at twenty cars and more", () => {
    const cars = new Set(r.all.map((a) => a.unit)), wrong = r.all.filter((a) => a.part !== a.said.part).map((a) => `car ${a.unit}: said ${a.said.part}, came ${a.part}`);
    console.log(`${year}: ${r.all.length} parts at ${cars.size} cars, ${wrong.length} wrong; by part ${JSON.stringify(r.all.reduce((o, a) => ({ ...o, [a.part]: (o[a.part] ?? 0) + 1 }), {} as Record<string, number>))}`);
    expect(wrong).toEqual([]); expect(cars.size).toBeGreaterThanOrEqual(20);
  });
  it("whoever is named for it has it in his hands", () => {
    const named = r.all.filter((a) => a.said.fit.length && a.men.length), wrong = named.filter((a) => !a.men.some((m) => a.said.fit.includes(m))).map((a) => `car ${a.unit} ${a.part}: said ${a.said.fit}, was ${a.men}`);
    console.log(`${year}: men named before ${named.length} parts, ${wrong.length} wrong`);
    expect(wrong).toEqual([]); expect(new Set(named.map((a) => a.unit)).size).toBeGreaterThanOrEqual(20);
  });
  it("no numbers in what is said, and every operation has its words", () => {
    for (const s of r.told) expect(s).not.toMatch(/\d|undefined/);
    for (let op = 3; op <= 45; op++) expect(LINE_SAYS[op], `operation ${op}`).toBeTruthy();
  });
  if (year === "1913") it("what is said to be on a truck lies beside the car when it is said to lie there", () => { console.log(`1913: ${r.trucks} deliveries followed; at ${r.late} of them the truck is still more than 6 m away when the simulation puts the part down (core/choreoA.ts, older than this walk)`); expect(r.trucks).toBeGreaterThan(20); expect(r.wrongPlace).toEqual([]); });
});

/** The worker without a browser, as in away.test.ts. */
function worker(): WorkerLike {
  const to: ((e: { data: unknown }) => void)[] = [], host = new PlantHost((m) => { const data = structuredClone(m); setTimeout(() => to.forEach((l) => l({ data })), 0); });
  return { postMessage(m) { const c = structuredClone(m); setTimeout(() => host.handle(c as never), 0); }, addEventListener(_, l) { to.push(l); } };
}
describe("the same step in the other year", () => {
  const steps: StepKey[] = ["motor", "wheels", "tank", "dash", "muffler", "radiator", "pans", "axles", "water"];
  it.each(["1913", "1914"] as const)("%s: a car at which it is done now or in a few seconds, and it is then done", async (year) => {
    const sim = new YearSim(year, 1, worker()); await sim.load(() => undefined);
    for (const step of steps) {
      const from = sim.t, t0 = performance.now(), unit = await sim.findAway({ step, ahead: 5, limit: 420, own: null, x: 245, z: -84 }), ms = performance.now() - t0, n = unit === null ? null : sim.director.about(unit);
      console.log(`${year} ${step}: car ${unit}, ${((sim.t - from) / 1000).toFixed(0)} s of the plant on, ${ms.toFixed(0)} ms, ${n?.part} ${n?.going ? "going on" : `in ${n?.soon?.toFixed(1)} s`}`);
      expect(n, step).not.toBeNull(); expect(stepOf(n!.part), step).toBe(step); expect(n!.going || (n!.soon !== null && n!.soon < 9.1), step).toBe(true);
      let going = n!.going; for (let i = 0; i < 48 && !going; i++) { await sim.stepTo(sim.t + 250); const q = sim.director.about(unit!); going = !!q && (q.going || stepOf(q.part) !== step); /* small parts go in without being named in anybody's hands: then the next one is named */ } expect(going, `${step} is done`).toBe(true);
    }
  }, 240_000);
});

describe("where the camera goes", () => {
  const p = new Plant("1913"), f = p.seek(300);
  it("not through columns, and over the men on a longer way", () => {
    let near = Infinity; for (const a of f.cars.slice(0, 12)) for (const b of f.cars.slice(20, 32)) { const j = new Journey([a.x, 1.66, a.z + 2.2, 0, 0], [b.x + 2, 1.66, b.z], [b.x, 0.6, b.z]); while (!j.done) { const q = j.advance(1 / 60); for (const X of COLUMN_X) for (const Z of COLUMN_Z) near = Math.min(near, Math.max(Math.abs(q[0] - X), Math.abs(q[2] - Z)) - COLUMN_HALF); expect(q[1]).toBeLessThan(2.8); } }
    console.log(`nearest to the face of a column: ${near.toFixed(2)} m`); expect(near).toBeGreaterThan(0.12);
  });
  it("round the car and not over it: never straight down, never nearer than an arm to its middle (F148)", () => {
    let deep = 0, near = Infinity, turn = 0; const c: P3 = [240, 0.6, -80];
    for (let i = 0; i < 12; i++) for (let k = 1; k < 12; k++) { const a = (i / 12) * 2 * Math.PI, b = a + (k / 12) * 2 * Math.PI, R = 3, eye = (h: number): P3 => [c[0] + Math.sin(h) * R, 1.66, c[2] + Math.cos(h) * R], p = eye(a), [y0, p0] = towards(p[0], p[1], p[2], c), j = new Journey([p[0], p[1], p[2], y0, p0], eye(b), c); let q = j.advance(0);
      while (!j.done) { const n = j.advance(1 / 60); deep = Math.max(deep, -n[4]); near = Math.min(near, Math.hypot(n[0] - c[0], n[2] - c[2])); turn = Math.max(turn, Math.abs(Math.atan2(Math.sin(n[3] - q[3]), Math.cos(n[3] - q[3]))) * 60); q = n; } }
    console.log(`round a car: looks down at most ${((deep * 180) / Math.PI).toFixed(0)} degrees, nearest ${near.toFixed(2)} m, turns at most ${((turn * 180) / Math.PI).toFixed(0)} degrees a second`); expect(deep).toBeLessThan((45 * Math.PI) / 180); expect(near).toBeGreaterThan(1.5);
  });
  it("nor on a longer way to the next men, along the line (F148)", () => {
    let deep = 0, turn = 0, worst = "", n = 0;
    for (const far of [10, 14, 20, 30]) for (const side of [-3.5, -1.5, 1.5, 3.5]) for (let i = 0; i < 12; i++) for (const c of [[243.94, 0.8, -100], [243.94, 0.8, -104], [247.8, 0.8, -110], [240.54, 0.8, -96]] as P3[]) {
      const b = (i / 12) * 2 * Math.PI, from: [number, number] = [Math.min(251, c[0] + side), c[2] + far], to: P3 = [c[0] + Math.sin(b) * 2.9, 1.66, c[2] + Math.cos(b) * 2.9]; if (to[0] > 251.5) continue; const [y0, p0] = towards(from[0], 1.66, from[1], [c[0], 0.8, from[1] + 2]), j = new Journey([from[0], 1.66, from[1], y0, p0], to, c); let q = j.advance(0); n++;
      while (!j.done) { const m = j.advance(1 / 60); if (-m[4] > deep) { deep = -m[4]; worst = `${far} m, ${side}, ${i}, line ${c[0]}`; } turn = Math.max(turn, Math.abs(Math.atan2(Math.sin(m[3] - q[3]), Math.cos(m[3] - q[3]))) * 60); q = m; } }
    console.log(`${n} longer ways: looks down at most ${((deep * 180) / Math.PI).toFixed(0)} degrees (${worst}), turns at most ${((turn * 180) / Math.PI).toFixed(0)} degrees a second`); expect(deep).toBeLessThan((45 * Math.PI) / 180); expect(turn).toBeLessThan((400 * Math.PI) / 180);
  });
  it("begins and ends where it should, without a jump", () => {
    const j = new Journey([245, 1.66, -80, 0.3, -0.1], [240, 1.66, -60, 0, 0] as unknown as P3, [238, 0.7, -60]); let q = j.advance(0), top = 0; expect(q[0]).toBeCloseTo(245, 3); expect(q[3]).toBeCloseTo(0.3, 3);
    while (!j.done) { const n = j.advance(1 / 60); top = Math.max(top, Math.hypot(n[0] - q[0], n[2] - q[2]) * 60); q = n; } expect(q[0]).toBeCloseTo(240, 3); expect(q[2]).toBeCloseTo(-60, 3); expect(top).toBeLessThan(26);
  });
  it("with a truck he keeps beside it and does not outrun it", () => { const a = new Along([247, 1.66, -40, 0, 0]); let far = 0; for (let t = 0; t < 30; t += 1 / 60) { const z = -41 - 1.4 * t, q = a.advance(1 / 60, [246, 0.8, z], [])!; if (t > 6) far = Math.max(far, Math.hypot(q[0] - 246, q[2] - z)); } expect(far).toBeLessThan(4.2); });
  it("a place for looking at a car is free floor in the hall", () => { for (const c of f.cars) { const [x, , z] = placeFor([c.x, 0.6, c.z], f, []); expect(x).toBeGreaterThan(HALL.minX); expect(x).toBeLessThan(HALL.maxX); expect(Math.min(...f.men.map((m) => Math.hypot(m.x - x, m.z - z)))).toBeGreaterThan(0.45); } });
  it("he picks the car he looks at", () => { for (const c of f.cars.slice(3, 9)) { const eye: P3 = [c.x + 2.5, 1.66, c.z], l = Math.hypot(2.5, 1.1), s = looked(f.cars, eye, [-2.5 / l, -1.1 / l, 0]); expect(s?.id).toBe(c.id); } });
});
