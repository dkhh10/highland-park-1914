// The free walk with one car (core/need.ts, core/follow.ts): what is said about a car is checked against what is then seen on it.
import { describe, expect, it } from "vitest";
import type { Year } from "../../contract";
import type { WorkerLike } from "../../../../sim/worker/client";
import { PlantHost } from "../away";
import { aims, covered, lies, looked, nearest } from "../follow";
import { beside, Mount, type P3 } from "../mount";
import { FITS, LINE_DOES, price, says, stepOf, sunny, tell, truths, WHEELS, type Need, type PartId, type StepKey } from "../need";
import { Seen, type Deed } from "../seen";
import { Supply } from "../../cars/supply";
import { B, HALL, local, START, START_LOOK, toLocal, ZONES } from "../plan";
import { opNumber } from "../ops";
import { YearSim } from "../simhost";
import { Plant } from "./helpers";
import { Guest } from "./own";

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
  it("no numbers in what is said, and of men elsewhere, stocks and trucks only why a car of 1913 waits (D303, D305)", () => { const WHY = /^(No men have been sent to it yet|Its next men are on their way|No truck has been sent for (it|them) yet|A truck will bring (it|them)|(It is|They are) still on a truck)\.$/;
    for (const all of r.told) for (const s of Object.values(JSON.parse(all) as Record<string, string | null>).flatMap((v) => (typeof v === "string" ? v.split(/(?<=\.) (?=[A-Z])/) : []))) { expect(s).not.toMatch(/\d|undefined/); if (year === "1913" && WHY.test(s)) { expect((JSON.parse(all) as { now: string }).now).toMatch(/\bwaits?\b/ /* his car, or the men (D340) */); continue; } expect(s).not.toMatch(/crew|sent|stock|truck|ready|another car|yet|up the line/); } });
  if (year === "1913") it("what is said to be on a truck lies beside the car when it is said to lie there", () => { console.log(`1913: ${r.trucks} deliveries followed; at ${r.late} of them the truck is still more than 6 m away when the simulation puts the part down (core/choreoA.ts, older than this walk)`); expect(r.trucks).toBeGreaterThan(20); expect(r.wrongPlace).toEqual([]); });
});

/** The worker without a browser, as in away.test.ts. */
function worker(): WorkerLike {
  const to: ((e: { data: unknown }) => void)[] = [], host = new PlantHost((m) => { const data = structuredClone(m); setTimeout(() => to.forEach((l) => l({ data })), 0); });
  return { postMessage(m) { const c = structuredClone(m); setTimeout(() => host.handle(c as never), 0); }, addEventListener(_, l) { to.push(l); } };
}
describe("the same step in the other year", () => {
  const steps = (y: Year): StepKey[] => ["motor", "wheels", "tank", "dash", "muffler", "radiator", ...(y === "1913" ? ["small" as const] : []), "axles", "water"];
  it.each(["1913", "1914"] as const)("%s: a car at which it is done now or in a few seconds, and it is then done", async (year) => {
    const sim = new YearSim(year, 1, worker()); await sim.load(() => undefined);
    for (const step of steps(year)) {
      const from = sim.t, t0 = performance.now(), unit = await sim.findAway({ step, ahead: 5, limit: 420, own: null, x: 245, z: -84 }), ms = performance.now() - t0, n = unit === null ? null : sim.director.about(unit);
      console.log(`${year} ${step}: car ${unit}, ${((sim.t - from) / 1000).toFixed(0)} s of the plant on, ${ms.toFixed(0)} ms, ${n?.part} ${n?.going ? "going on" : `in ${n?.soon?.toFixed(1)} s`}`);
      expect(n, step).not.toBeNull(); expect(stepOf(n!.part), step).toBe(step); expect(sunny(year, n!.x), `${step}: on the window side (D301)`).toBe(true); expect(n!.going || (n!.soon !== null && n!.soon < 9.1), step).toBe(true);
      let going = n!.going; for (let i = 0; i < 48 && !going; i++) { await sim.stepTo(sim.t + 250); const q = sim.director.about(unit!); going = !!q && (q.going || stepOf(q.part) !== step); /* small parts go in without being named in anybody's hands: then the next one is named */ } expect(going, `${step} is done`).toBe(true);
    }
  }, 240_000);
});

describe("where he stands on his car (D292)", () => {
  const p = new Plant("1913"), f = p.seek(300), need = (year: Year, part: PartId, going: boolean, z = -100): Need => ({ unit: 1, year, x: year === "1914" ? B.lineX[1] : 244, y: 0, z, heading: Math.PI, crew: "works", size: 1, op: 0, part, missing: null, at: [244, 0.8, z], place: "floor", bring: [], fit: [], going, soon: 0 });
  it("at the same place of it with the same look in both years, for every part", () => {
    for (const part of ["axles", "tank", "motor", "dash", "muffler", "wheels", "radiator", "out"] as PartId[]) { const [a, b] = (["1913", "1914"] as const).map((y) => { const n = { ...need(y, part, true, -90), out: part === "out" ? "rolls" as const : undefined }, q = new Mount().pose(n, 0, 1, { ...f, year: y }); return [...toLocal(n.x, n.z, n.heading, q[0], q[2]), q[1], q[3], q[4]]; }); a.forEach((v, i) => expect(v, part).toBeCloseTo(b[i], 6)); }
  });
  it("never in the timber of a platform or in the hood over the starter, nor does he bend for them in a jump, however fast time runs", () => {
    const over = Supply.fixed().filter(([id]) => /^bridge(_w|_e)?$/.test(id)).map(([, m]) => m.elements[14]), hood = B.southZ - ZONES[44].mid + 0.35; expect(new Set(over.map((z) => z.toFixed(1))).size).toBe(3); let low = 9, steep = 0;
    for (const part of ["tank", "motor", "dash", "muffler", "wheels", "radiator", "water"] as PartId[]) { let was: number | null = null; for (let z = -66; z > -165; z -= 0.02) { const q = new Mount().pose(need("1914", part, true, z), 0, 1, { ...f, year: "1914" });
      for (const m of over) if (Math.abs(q[2] - m) < 0.39 * 2.54 + 0.05) { expect(q[1], `${part} under the platform`).toBeLessThan(73.5 * 0.0254 - 0.12); low = Math.min(low, q[1]); } if (Math.abs(q[2] - hood) < 0.75) expect(q[1], "under the hood").toBeLessThan(80 * 0.0254 - 0.12); if (was !== null) steep = Math.max(steep, Math.abs(q[1] - was) / 0.02); was = q[1]; } }
    expect(low).toBeGreaterThan(1.6); expect(steep).toBeLessThan(2.5);
  });
  it("sets him down on free floor beside it", () => { for (const c of f.cars) { const n = { ...need("1913", "motor", true), x: c.x, z: c.z, heading: c.heading }, q = new Mount().pose(n, 0, 1, f), wall = [{ minX: c.x - 0.9, maxX: c.x + 0.9, minZ: c.z - 0.9, maxZ: c.z + 0.9 }], [x, z] = beside(n, q, f.men, wall); expect(x).toBeGreaterThan(HALL.minX); expect(x).toBeLessThan(HALL.maxX); expect(Math.hypot(x - q[0], z - q[2])).toBeLessThan(3); expect(Math.min(...f.men.map((m) => Math.hypot(m.x - x, m.z - z)))).toBeGreaterThan(0.45); } });
  it("a mark points only at what lies there and is not hidden by a man (F156)", () => {
    const n = need("1914", "wheels", false); expect(lies({ ...n, place: "line" })).toBe(false); expect(lies({ ...n, place: "table" })).toBe(true); expect(lies({ ...n, year: "1913", place: "floor" }), "not drawn before hands reach for it (D304)").toBe(false); expect(lies({ ...n, going: true })).toBe(false); expect(lies({ ...n, part: "small_parts" })).toBe(false);
    const [x, z] = local(0, 0, 0, 2, 0), man = { ...f.men[0], x, y: 0, z, posture: undefined }; expect(covered([0, 1.7, 0], [0, 0.4, 4], [man])).toBe(true); expect(covered([0, 1.7, 0], [2, 0.4, 4], [man])).toBe(false); expect(covered([0, 3, 0], [0, 2.8, 4], [man])).toBe(false);
  });
  it("he picks the car he looks at", () => { for (const c of f.cars.slice(3, 9)) { const eye: P3 = [c.x + 2.5, 1.66, c.z], l = Math.hypot(2.5, 1.1), s = looked(f.cars, eye, [-2.5 / l, -1.1 / l, 0]); expect(s?.id).toBe(c.id); } });
});
describe.each(["1913", "1914"] as const)("%s: the car that is offered lies on the window side (D301)", (year) => {
  const p = new Plant(year), f = p.seek(300);
  it("whoever asks for any gets one there, wherever he stands", () => { for (const x of [237, 242, 246]) for (const z of [-70, -87.5, -110, -150]) { const best = f.cars.map((c) => ({ c, cost: ((n) => n && price(n, x, z))(p.director.about(c.id)) })).filter((q) => q.cost !== null).sort((a, b) => a.cost! - b.cost!)[0]; expect(sunny(year, best.c.x), `${x}, ${z}`).toBe(true); } });
  it("at the start, before he has moved or turned, the first look is no choice", () => {
    const v = { x: START.x, z: START.z, ...START_LOOK }, d: P3 = [-Math.sin(v.yaw), 0, -Math.cos(v.yaw)]; expect(aims(v)).toBe(false); expect(aims({ ...v, yaw: v.yaw + 0.05 })).toBe(true); expect(aims({ ...v, z: v.z - 1 })).toBe(true); expect(sunny(year, nearest(year, f.cars, [v.x, START.eye, v.z], d)!.x)).toBe(true);
  });
  it("whoever looks at nothing gets one there when it is near; whoever looks at another one gets that", () => {
    const dark = f.cars.find((c) => !sunny(year, c.x) && f.cars.some((q) => sunny(year, q.x) && Math.abs(q.z - c.z) < 3))!, light = f.cars.filter((q) => sunny(year, q.x)).sort((a, b) => Math.abs(a.z - dark.z) - Math.abs(b.z - dark.z))[0];
    const mid: P3 = [(dark.x + light.x) / 2, 1.66, dark.z + 5]; expect(sunny(year, nearest(year, f.cars, mid, [0, 0, -1])!.x)).toBe(true);
    const eye: P3 = [dark.x, 1.66, dark.z + 2.5], l = Math.hypot(2.5, 1.1); expect(sunny(year, looked(f.cars, eye, [0, -1.1 / l, -2.5 / l])!.x)).toBe(false);
  });
});
it("a sentence follows the hands in the picture, not the plan (F163, F168, D303)", () => {
  const n = { year: "1914", part: "dash", op: 18, going: true } as Need, hand = (part: PartId, does: Deed["does"], hoist = false): Deed => ({ man: "", part, does, op: 18, hoist, at: [0, 0, 0], seen: true, clear: true }), work = (op: number): Deed => ({ ...hand("dash", "work"), part: null, op });
  expect(says(n, [])).toBeNull(); expect(says(n, [hand("dash", "take")])).toBe("A man takes the dash with the steering wheel from the rack."); expect(says(n, [hand("dash", "bring")])).toBe("A man brings the dash with the steering wheel."); expect(says(n, [hand("dash", "set")])).toBe("A man puts on the dash with the steering wheel."); expect(says(n, [{ ...hand("dash", "set"), seen: false, clear: false }]), "out of the picture or his head under the words").toBeNull();
  expect(says(n, [hand("wheels", "set"), hand("wheels", "bring")])).toBe(WHEELS); expect(says(n, [hand("wheels", "fix")]), "one sentence for the whole job (D305)").toBe(WHEELS); expect(truths(n, [hand("dash", "set"), hand("dash", "set")]), "one man is not told of where two do it").not.toContain("A man puts on the dash with the steering wheel.");
  expect(says(n, [hand("motor", "bring")]), "nobody carries it alone").toBe("A man works on your car."); expect(says(n, [hand("motor", "bring"), hand("motor", "bring")])).toBe("Men bring the motor."); expect(says(n, [hand("motor", "bring", true)])).toBe("A man brings the motor on a hoist."); expect(says(n, [hand("motor", "set", true), hand("motor", "bring", true)])).toBe("Men bring the motor on a hoist."); expect(says(n, [hand("motor", "set", true), hand("motor", "set", true)])).toBe("Men lower the motor into the frame.");
  const on = { ...n, part: "muffler" } as Need; expect(says(n, [work(18)]), "nobody bolts on what is not on yet").toBe("A man works on your car."); expect(says(on, [work(18)])).toBe("A man bolts on the dash."); expect(says(on, [work(18), work(18)])).toBe("Men bolt on the dash."); expect(says(on, [work(17)]), "grease cups are too small to be told").toBe("A man works on your car."); expect(says({ ...n, year: "1913" }, [work(4)])).toBe("A man works on your car.");
  expect(says(on, [work(12)])).toBe("A man puts in the spark plugs."); expect(says(on, [{ ...work(12), clear: false }]), "too small behind something").toBe("A man works on your car.");
  for (const [op, [one, more, rest]] of Object.entries(LINE_DOES)) { expect(one, op).toMatch(/^\w+s( in| on)?$/); expect(more, op).not.toBe(one); expect(rest, op).not.toMatch(/\d|\.$/); }
});
describe("after the change of year (found in the film of 690f22dd)", () => {
  it("no sentence of the other car stands on", () => {
    const g = new Guest("1913", 600); g.follow.adopt(2124); g.key("C"); for (let i = 0; i < 90; i++) g.step(1 / 30); expect(g.follow.words().now).toMatch(/^(A man|Men) work/);
    g.follow.need = { ...g.follow.need!, year: "1914", unit: 713, part: "tank", going: false }; expect(g.follow.words().now).toBe("The chain carries your car on.");
  });
  it("who has the part in his arms already does not pick it up", () => {
    const p = new Plant("1913"), g = new Guest("1913", 600), n = (): Need => p.director.about(2124)!; let f = p.seek(1280), looks = 0; for (; p.t < 1293;) { f = p.step(0.25); const m = f.men.find((q) => q.carrying === "tank" && n().bring.includes(q.id)); if (!m) continue; looks++; g.camera.position.set(m.x - 3, 2, m.z); g.camera.lookAt(m.x, 1.1, m.z); g.camera.updateMatrixWorld();
      const d = new Seen(g.camera).at(n(), f).find((q) => q.man === m.id); expect(d?.does ?? "bring", `second ${p.t}`).not.toBe("take"); } expect(looks).toBeGreaterThan(10);
  });
});
