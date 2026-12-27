// From where the hands, the part, the men and his car are plain to see while a part is put on: tried place by place with the drawn triangles (view.ts), written to core/worksite.data.ts.
//   npx tsx world/stage/core/test/worksite.cli.ts [--cars 2]
// The page needs it before the men have come, to put the visitor where he will see them at work (F136). One year alone: --year 1914 (then the other is kept from the file as it is). To be run again when places, clips or racks change.
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import * as THREE from "three/webgpu";
import type { StageFrame, Year } from "../../contract";
import { contact, type Picture } from "../../cars/test/contact";
import type { Need } from "../need";
import { towards, type P3 } from "../journey";
import { B, HALL, local, START, toLocal } from "../plan";
import { WORK, type Work } from "../worksite.data";
import { Scene, seeing, things } from "./view";
import { OPENING } from "../tour";
import { Plant } from "./helpers";
import { floor } from "./stock";

/** 1914: half the way a car goes during this work (m). */
const WAY: Partial<Record<string, number>> = { muffler: 0.6, pans: 0.5, wheels: 0.35, water: 0.35 };
const CARS = 2, SHOTS = 4, r2 = (v: number): number => Math.round(v * 100) / 100;
const NEAR = 4 /* rings; the two outer ones only where nobody sees the hands from the nearer ones */, RING = [2.3, 2.8, 3.3, 3.9, 4.7, 5.6], AROUND = 30, K = 0.55, hall = await things(), stock = { "1913": await floor("1913"), "1914": await floor("1914") };
/** Of one moment: hands and what each place of the grid shows, keyed by ring and angle about the aim. */
interface Snap { m: number; hands: number[][]; at: Map<number, number[]> }
const only = process.argv.indexOf("--year") > 0 ? process.argv[process.argv.indexOf("--year") + 1] : "", out: Record<string, Work> = Object.fromEntries(Object.entries(WORK).filter(([k]) => only && !k.startsWith(only)));
for (const year of (["1914", "1913"] as Year[]).filter((y) => !only || y === only)) {
  // first the plant alone: which cars get which part when
  type Act = { unit: number; key: string; at: number[]; pose: { x: number; z: number; heading: number } }; const aims = new Map<string, number[]>(), snaps = new Map<string, Snap[]>(), acts: Act[] = [], open = new Map<string, Act>(), count = new Map<string, number>(), key = (n: Need): string => `${year}.${n.part}.${year === "1914" ? B.lineX.findIndex((x) => Math.abs(x - n.x) < 0.5) + 1 : n.heading > 0 ? 1 : 2}`;
  const P = new Plant(year); P.seek(OPENING[year] + 60); const T0 = P.t, seen0 = new Set<string>(); let first = true;
  for (; P.t < T0 + 700;) { const f = P.step(0.5); const now = new Set<string>(); for (const c of f.cars) { const n = P.director.about(c.id); if (!n?.going || n.part === "out" || n.finish) continue; const k = `${c.id} ${n.part}`; now.add(k); if (first) seen0.add(k); if (seen0.has(k)) continue; let a = open.get(k); if (!a) { open.set(k, (a = { unit: c.id, key: key(n), at: [], pose: { x: n.x, z: n.z, heading: n.heading } })); } a.at.push(P.t); }
    for (const [k, a] of open) if (!now.has(k)) { open.delete(k); const i = count.get(a.key) ?? 0; if (i < CARS && a.at.length > 1) { count.set(a.key, i + 1); acts.push(a); } } first = false; }
  // then the same again, drawn at a few moments of each of them
  const shots = acts.flatMap((a) => Array.from({ length: SHOTS }, (_, i) => ({ a, t: a.at[Math.min(a.at.length - 1, Math.floor(((i + 0.5) / SHOTS) * a.at.length))] }))).sort((p, q) => p.t - q.t); let now: (typeof shots)[number] = shots[0], need: Need | null = null;
  console.error(year, [...count].map(([k, n]) => `${k} ${n}`).join(", "));
  await contact({ play: (each) => {
    const Q = new Plant(year); Q.seek(OPENING[year] + 60); let f: StageFrame = Q.step(0.01), last = Q.t, t = 0;
    for (const s of shots) { while (Q.t < s.t - 1e-3) f = Q.step(Math.min(0.5, s.t - Q.t)); now = s; need = Q.director.about(s.a.unit); if (!need) continue; each({ t: ++t, shot: 0, year, at: [need.x + 3, 1.6, need.z + 0.5, Math.PI / 2, 0], f: { ...f, dt: Math.max(1 / 30, Q.t - last), speed: 1 }, clock: 1, lines: false, plant: Q.t }); last = Q.t; }
  }, look: (S: Picture) => {
    const { a } = now, n = need!, who = new Set(n.bring.length ? n.bring : n.fit), pose = a.pose, m = Math.hypot(n.x - pose.x, n.z - pose.z);
    const hands = S.hands.filter((h) => who.has(h.man.id) && Math.hypot(h.p.x - n.x, h.p.z - n.z) < 4).map((h) => [...toLocal(pose.x, pose.z, pose.heading, h.p.x, h.p.z), h.p.y].map(r2)); if (!hands.length) return;
    // looked at from all sides about a point between the work and the middle of the car's way; of 1913 only what belongs to this stand counts, the rest is found out on the page
    const l = snaps.get(a.key) ?? []; snaps.set(a.key, l); let aim = aims.get(a.key); if (!aim) { const mean = (i: number): number => hands.reduce((s, h) => s + h[i], 0) / hands.length, half = year === "1914" ? WAY[n.part] ?? 0.15 : 0; aims.set(a.key, (aim = [half + (Math.max(-1.6, Math.min(1.6, mean(0))) - half) * K, Math.max(-1.2, Math.min(1.2, mean(1))) * K].map(r2))); }
    const [ax, az] = local(pose.x, pose.z, pose.heading, aim[0], aim[1]), eyeAt = new THREE.Vector3(ax, 1, az), scene = new Scene(S, hall, eyeAt, 6.5), s: Snap = { m: r2(m), hands, at: new Map() }; if (year === "1913") scene.solids.splice(0, Infinity, ...scene.solids.filter((q) => Math.hypot(q.c.x - n.x, q.c.z - n.z) < 2.4 && !/column|post/.test(q.name)));
    stock[year].see(S.f, az); const way = stock[year].list;
    for (let r = 0; r < RING.length; r++) for (let i = 0; i < AROUND; i++) { const h = (i / AROUND) * 2 * Math.PI, [x, z] = local(pose.x, pose.z, pose.heading, aim[0] + Math.cos(h) * RING[r], aim[1] + Math.sin(h) * RING[r]);
      if (x < HALL.minX + 0.6 || x > HALL.maxX - 0.6 || z < HALL.northZ + 1 || z > HALL.southZ - 1 || (year === "1914" && (B.lineX.some((X) => Math.abs(X - x) < 1.15) || way.some((b) => x > b.minX - 0.34 && x < b.maxX + 0.34 && z > b.minZ - 0.34 && z < b.maxZ + 0.34))) || S.f.men.some((q) => (year === "1914" || who.has(q.id)) && q.action !== "walk" && Math.hypot(q.x - x, q.z - z) < 0.75)) { s.at.set(r * AROUND + i, []); continue; }
      const eye: P3 = [x, START.eye, z], [yaw, pitch] = towards(x, eye[1], z, [ax, 0.8, az]), q = seeing(scene, n, new THREE.Vector3(...eye), yaw, pitch, 16 / 9, 58, [8, 8, 3]); s.at.set(r * AROUND + i, [q.hands, q.part, q.man, q.car, q.clutter]); }
    l.push(s); console.error(year, a.key, l.length);
  } });
  for (const [k, l] of snaps) { const aim = aims.get(k)!, places: number[][] = []; for (let r = 0; r < RING.length; r++) for (let i = 0; i < AROUND; i++) { const g = r * AROUND + i, q = l.map((s) => s.at.get(g)!); if (r === NEAR && i === 0 && places.some((p) => p[2] >= 0.4)) { r = RING.length; break; } if (q.some((v) => !v.length)) continue; const h = (i / AROUND) * 2 * Math.PI, mean = [0, 1, 2, 3, 4].map((j) => { const v = q.map((w) => w[j]).filter((w) => w >= 0); return v.length ? r2(v.reduce((x, y) => x + y, 0) / v.length) : -1; }); places.push([r2(aim[0] + Math.cos(h) * RING[r]), r2(aim[1] + Math.sin(h) * RING[r]), ...mean]); }
    out[k] = { aim, way: Math.max(...l.map((s) => s.m)), hands: l.slice(0, SHOTS).map((s) => [0, 1, 2].map((i) => r2(s.hands.reduce((a, h) => a + h[i], 0) / s.hands.length))), places }; }
}
writeFileSync(resolve(import.meta.dirname, "../worksite.data.ts"), `// Written by core/test/worksite.cli.ts from the drawn picture; not to be changed by hand. All of it follows from the choreography and the models, no source of its own.
/** All [ahead, left] of the car as it stands when hands are first on the part (m). */
export interface Work { /** Where he looks. */ aim: readonly number[]; /** So far the car goes meanwhile. */ way: number; /** The middle of the hands at a few moments, and its height. */ hands: readonly (readonly number[])[]; /** Places on the floor: ahead, left, and the shares of hands, part, men and car that are free to see from there over the whole action, and of the picture that has something right before the lens. */ places: readonly (readonly number[])[] }
/** By year, part and line (1914) or row (1913). */
export const WORK: Readonly<Record<string, Work>> = {\n${Object.keys(out).sort().map((k) => `  ${JSON.stringify(k)}: ${JSON.stringify(out[k]).replace(/"(aim|way|hands|places)":/g, "$1: ")},`).join("\n")}\n};
`); console.error(`${Object.keys(out).length} kinds of work`); process.exit(0);
