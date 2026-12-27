// Does the mark of the part hang over the part (F134)? For every part a car waits for: how far the middle of the nearest drawn one is from the point the mark goes by, by place, in the car's own directions (ahead, left, up).
//   npx tsx world/stage/core/test/marks.cli.ts
import * as THREE from "three/webgpu";
import type { Year } from "../../contract";
import { contact, type Picture } from "../../cars/test/contact";
import { pointOf } from "../follow";
import { spoken, type Need, type PartId } from "../need";
import { toLocal } from "../plan";
import { OPENING } from "../tour";
import { Plant } from "./helpers";

/** Drawn parts by the name of the part in need.ts. */
const DRAWN: Partial<Record<PartId, RegExp>> = { front_axle: /^front_axle$/, rear_axle: /^rear_axle$/, axles: /_axle$|^springs$/, frame: /^frame$/, wheels: /^wheel_/, motor: /^motor$/, dash: /^dash$/, tank: /^tank$/, muffler: /^muffler$/, radiator: /^radiator$/, small_parts: /^(crate|pans|irons)$/, fluids: /^can$/ };

for (const year of ["1913", "1914"] as Year[]) {
  let needs: Need[] = []; const by = new Map<string, number[][]>(), all = new Map<string, number>();
  await contact({ play: (each) => { const P = new Plant(year); P.seek(OPENING[year] + 30); let last = P.t; for (let i = 0; i < 40; i++) { let f = P.step(0.5); for (let k = 0; k < 24; k++) f = P.step(0.5); needs = f.cars.map((c) => P.director.about(c.id)).filter((n): n is Need => !!n && n.part !== "out" && !n.finish && !n.going); each({ t: i, shot: 0, year, at: [245, 1.6, -90, 0, 0], f: { ...f, dt: 0.5, speed: 1 }, clock: 1, lines: false, plant: P.t }); last = P.t; } void last; },
    look: (S: Picture) => { for (const n of needs) { const re = DRAWN[n.part], at = pointOf(n); if (!re) continue; const k = `${year} ${spoken(n)} ${n.place}`, l = [...S.now.values()].filter((s) => re.test(s.part) && s.c.distanceTo(new THREE.Vector3(...at)) < 2.5 && !(s.key === String(n.unit) && n.part !== "frame")).sort((a, b) => a.c.distanceTo(new THREE.Vector3(...at)) - b.c.distanceTo(new THREE.Vector3(...at))); all.set(k, (all.get(k) ?? 0) + 1); if (!l.length) continue; const c = l[0].c, a = toLocal(at[0], at[2], n.heading, c.x, c.z); (by.get(k) ?? by.set(k, []).get(k)!).push([a[0], a[1], c.y - at[1]]); } } });
  for (const [k, N] of [...all].sort()) { const l = by.get(k) ?? [], m = [0, 1, 2].map((i) => l.reduce((s, v) => s + v[i], 0) / Math.max(1, l.length)), off = l.map((v) => Math.hypot(v[0], v[1])); console.log(`${k.padEnd(26)} ${String(l.length).padStart(4)} of ${String(N).padStart(4)} found, off by ${m.map((v) => v.toFixed(2)).join(" ")}, on the floor mean ${(off.reduce((a, b) => a + b, 0) / Math.max(1, off.length)).toFixed(2)} most ${Math.max(0, ...off).toFixed(2)}`); }
}
process.exit(0);
