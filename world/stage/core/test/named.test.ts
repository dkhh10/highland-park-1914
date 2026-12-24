// Every hand has something to do (F57, 24 December): each work point of both years lies on a drawn surface of the part that its operation names, 5 cm at the most.
// Before, a man of operation 38 worked in the air 21 cm beside the radiator and no test saw it: the bodies were clear, and there was nothing at his hands.
// Two questions: is the point on the named part of the finished car, and is there any part at all at his point while he works?
import * as THREE from "three/webgpu";
import { expect, it } from "vitest";
import type { CarPose, Year } from "../../contract";
import { contact, type Picture } from "../../cars/test/contact";
import { parts } from "../../cars/test/parts";
import { GANG_PLACES, LINE_OPS, opNumber, PLACES } from "../ops";
import { PLACES_1913 } from "../places";
import { B, HALL, wx } from "../plan";
import { OPENING } from "../tour";
import { Plant } from "./helpers";

/** Farthest a work point may lie from the surface (m): the palm on it and the thickness of a tool (lead, 24 December; estimate). */
const AT = 0.05;
/** The parts that carry what S001 pp.142-150 names in the operation, one entry for each man if they differ. The names are those of the drawn groups (cars/car.ts): "front_guards" holds the
 * fender irons, lamp brackets, truss rods, rock shaft and brake rods, "tank_fit" the feed pipe, "motor" the transmission, pedals and carburetor. Bolt holes of the frame count as the frame. */
const NAMED: Readonly<Record<number, readonly (readonly string[])[]>> = {
  3: [["springs"], ["springs"], ["front_axle"]], 4: [["front_axle", "front_guards"]], 5: [["front_guards"]], 6: [["springs"]], 7: [["front_guards"]], 8: [["tank", "tank_fit"]], 9: [["rear_axle"]],
  10: [["frame", "motor"], ["motor", "rear_axle"]], 11: [["springs"]], 12: [["motor"]], 13: [["frame", "motor"]], 14: [["motor", "rear_axle"]], 15: [["motor", "rear_axle"]], 16: [["frame", "motor"]], 17: [["rear_axle"]], 18: [["dash"]],
  19: [["muffler"]], 20: [["dash"]], 21: [["motor"]], 22: [["dash", "steering", "frame"]], 23: [["motor"]], 24: [["frame"]], 25: [["front_guards"], ["dash"]], 26: [["dash", "motor"]], 27: [["frame", "radiator"]], 28: [["muffler"]],
  29: [["tank_fit"]], 30: [["pans"]], 31: [["pans"]], 32: [["dash", "steering", "frame"]], 33: [["nut"]], 34: [["motor"]], 35: [["frame"]], 36: [["front_axle"]], 37: [["motor", "pans", "frame"]], 38: [["radiator"]], 39: [["hoses"]],
  40: [["frame", "radiator"]], 41: [["front_axle"]], 42: [["frame"]], 43: [["dash", "motor", "frame"]], 44: [["radiator"], ["rear_axle"]], 45: [["dash", "steering"]],
};

/** Distance from p to a part as drawn (second level of detail), at most `least`. */
const I = new THREE.Matrix4(), q = new THREE.Vector3(), c = new THREE.Vector3(), T = new THREE.Triangle();
function away(part: string, m: THREE.Matrix4, p: THREE.Vector3, least: number): number {
  const l = parts.get(part)!.lods, g = l[Math.min(1, l.length - 1)], a = g.getAttribute("position") as THREE.BufferAttribute, ix = g.index, n = ix ? ix.count : a.count; if (!g.boundingBox) g.computeBoundingBox();
  q.copy(p).applyMatrix4(I.copy(m).invert()); if (g.boundingBox!.distanceToPoint(q) > least) return least;
  for (let i = 0; i < n; i += 3) { T.a.fromBufferAttribute(a, ix ? ix.getX(i) : i); T.b.fromBufferAttribute(a, ix ? ix.getX(i + 1) : i + 1); T.c.fromBufferAttribute(a, ix ? ix.getX(i + 2) : i + 2); T.closestPointToPoint(q, c); least = Math.min(least, c.distanceTo(q)); }
  return least;
}
/** One finished car as drawn: its parts, and where a point of the car lies in the hall. */
async function finished(): Promise<{ car: CarPose; drawn: { part: string; m: THREE.Matrix4 }[] }> {
  const P = new Plant("1914"); P.seek(OPENING["1914"]); const f = P.step(1), car = f.cars.find((e) => e.fitted?.includes("radiator") && Math.abs(e.x - B.lineX[0]) < 1)!; let drawn: { part: string; m: THREE.Matrix4 }[] = [];
  await contact({ play: (each) => each({ t: 1, shot: 0, year: "1914", at: [car.x - 4, 1.6, car.z + 0.5, -Math.PI / 2, 0], f: { ...f, dt: 1 / 30 }, clock: 1, lines: false, plant: P.t }), look: (S: Picture) => {
    drawn = [...S.now.values()].filter((s) => Number(s.key) === car.id || (/^(wheel_|nut)/.test(s.part) && Math.floor(Number(s.key) / 4) === car.id)).map((s) => ({ part: s.part, m: s.m.clone() }));
  } });
  return { car, drawn };
}

it("every work point lies on the part that its operation names", async () => {
  const { car, drawn } = await finished(), S = Math.sin(car.heading), K = Math.cos(car.heading), bad: string[] = [];
  const at = (a: number, l: number, h: number): THREE.Vector3 => new THREE.Vector3(car.x + a * S + l * K, car.y + h, car.z + a * K - l * S);
  const look = (what: string, p: THREE.Vector3, names: readonly string[]): void => { const d = Math.min(...drawn.filter((s) => names.includes(s.part)).map((s) => away(s.part, s.m, p, 1)), 1); if (d > AT) bad.push(`${what}: ${(d * 100).toFixed(0)} cm from ${names.join(" or ")}`); };
  for (const [op, l] of Object.entries(LINE_OPS)) l.forEach((w, i) => { const n = NAMED[+op], names = n[i] ?? n[0]; for (const side of w.side ? [w.side] : [1, -1]) look(`1914 op ${op} man ${i + 1} ${side > 0 ? "left" : "right"}`, at(w.a, w.l * side, w.h), names); });
  // 1913: S001 gives a gang one text for the whole step, so a place counts by the parts that can be worked on from there; a man's own point of the table counts instead of the point of the place
  const BY: Record<string, string[]> = { S: ["frame", "motor", "tank_fit", "muffler", "brackets", "front_guards", "pans", "dash", "tank"], F: ["front_axle", "springs", "frame", "radiator", "motor"], R: ["rear_axle", "springs", "frame"], W: ["nut", "front_axle", "rear_axle", "front_guards"] };
  for (const [step, rows] of Object.entries(GANG_PLACES)) rows.forEach((row, ph) => row.forEach((id, i) => { const p = PLACES_1913[`${step}.${ph}.${i}`]?.at ?? PLACES[id].at; look(`1913 step ${step}.${ph} man ${i + 1} at ${id}`, at(p[0], p[1], PLACES[id].at[2]), BY[id[0]]); }));
  expect(bad).toEqual([]);
}, 300_000);

it.each(["1913", "1914"] as const)("no man of %s works at nothing", async (year: Year) => {
  const bad = new Map<string, number>(), done = new Set<string>(), p = new THREE.Vector3(); let seen = 0;
  await contact({ play: (each) => {
    const P = new Plant(year); P.seek(OPENING[year]); let n = 0;
    for (let t = 0; t < 240; t += 8) { P.step(7); let f = P.step(0.1); for (let i = 0; i < 9; i++) f = P.step(0.1); for (let z = HALL.southZ - 4; z > HALL.northZ; z -= 12) for (const yaw of [0, Math.PI]) each({ t: ++n, shot: 0, year, at: [wx(790), 1.6, z, yaw, 0], f: { ...f, dt: z === HALL.southZ - 4 && yaw === 0 ? 8 : 1 / 30 }, clock: 1, lines: false, plant: P.t }); }
  }, look: (S) => {
    for (const m of S.f.men) {
      // operations of S001 only; what a man carries is in his hands (contact.test.ts)
      if (m.action !== "work" || !m.target || m.handling || m.carrying || !opNumber(m.op) || m.speed > 0.1 || Math.hypot(m.x - S.eye.x, m.z - S.eye.z) > 11 || (m.z - S.eye.z) * S.look.z < 0) continue;
      const id = `${m.id} ${S.f.t}`; if (done.has(id)) continue; done.add(id); seen++; p.set(...m.target); let d = 0.5;
      for (const s of S.now.values()) if (d > AT && !/^(links|chain|dog|side_rail|rail_)/.test(s.part) && Math.hypot(s.c.x - p.x, s.c.z - p.z) < parts.get(s.part)!.radius + d) d = Math.min(d, away(s.part, s.m, p, d));
      if (d > AT) { const k = `op ${opNumber(m.op)} ${m.id}`; bad.set(k, Math.max(bad.get(k) ?? 0, d)); }
    }
  } });
  expect(seen).toBeGreaterThan(200);
  expect([...bad].sort((a, b) => b[1] - a[1]).map(([k, d]) => `${k}: nothing within ${(d * 100).toFixed(0)} cm of his work point`)).toEqual([]);
}, 600_000);
