// What goes through what in the pictures of the story (F223): cars, trucks and men whose bodies lie in one another where the eye sees it, how deep, for how long and how large in the picture.
// Men are measured as they are drawn (bones of the men module, cars/test/clash.ts), cars by frame and wheels, trucks by deck and load. Clothes are not counted, and what a column or a nearer man hides is left out.
import * as THREE from "three/webgpu";
import type { ManPose } from "../../contract";
import { DECK, LOADED, into, type R } from "../../core/clean";
import { COLUMN_HALF, COLUMN_X, COLUMN_Z, HALL } from "../../core/plan";
import { carRects } from "../../core/way";
import { contact, type Picture } from "../../cars/test/contact";
import { between, limbs, limbsIn, type Limb } from "../../cars/test/clash";
import type { Look } from "../../core/test/led";
import { film, type Shot } from "./film";

/** So deep (m) bodies must lie in one another: as deep as clothes give way (estimate; bodies.ts has the same). */
export const DEEP = 0.03;
/** Height of the picture for which sizes are given (px), and the farthest that is looked at (m). */
export const TALL = 900, FAR = 45;
export interface Row { scene: string; kind: "cars" | "truck" | "men" | "man-car" | "man-truck" | "held" | /** two cars under their own power, one before the other for the eye (px: so wide) */ "before"; a: string; b: string; from: number; to: number; pictures: number; /** Seconds it is seen. */ secs: number; /** Deepest (m), and deepest as seen (px). */ deep: number; px: number; /** Sum over time of the depth in the picture (px s): how much of it a viewer sees. */ much: number; far: number; at: string; plant: number }
export interface Asked { fps?: number; only?: ReadonlySet<string>; scenes?: Parameters<typeof film>[2]; /** Seconds a gap may last inside one case. */ gap?: number }
/** Working at a car or a truck is touching it: only from this depth on (m) is a man's trunk, head or thigh inside it. */
const TOUCH = 0.07, BODY = /^(trunk|head|neck|thigh)$/;

export async function solid(o: Asked = {}): Promise<Row[]> {
  const fps = o.fps ?? 10, rows: Row[] = [], open = new Map<string, Row>(), every = Math.round(30 / fps); let shot: Shot | null = null, n = 0; const cam = new THREE.PerspectiveCamera(50, 16 / 9, 0.05, 400), v = new THREE.Vector3(), I = new THREE.Matrix4();
  const play = (each: (l: Look) => void): void => film((q) => { if (n++ % every) return; shot = q; each({ t: q.t, shot: 0, year: q.year, at: q.at, f: { ...q.f, dt: q.f.dt * every }, clock: 1, lines: false, plant: q.plant }); }, 30, o.scenes, o.only);
  await contact({ play, wide: FAR, look: (P: Picture) => {
    const q = shot!; if (q.covered) return; cam.fov = q.fov; cam.updateProjectionMatrix(); cam.position.copy(P.eye); cam.lookAt(v.copy(P.eye).add(P.look)); cam.updateMatrixWorld(); const e = P.eye, f = P.f, size = TALL / 2 / Math.tan((q.fov * Math.PI) / 360);
    /** Is this point in the picture, and nothing before it? */
    const seen = (x: number, y: number, z: number, not: readonly string[]): number => {
      const d = Math.hypot(x - e.x, y - e.y, z - e.z); if (d > FAR) return 0; v.set(x, y, z).project(cam); if (Math.abs(v.x) > 1 || Math.abs(v.y) > 1 || v.z > 1) return 0; const dx = x - e.x, dz = z - e.z, L = dx * dx + dz * dz;
      if (x > HALL.maxX !== e.x > HALL.maxX) { const k = (HALL.maxX - e.x) / dx; if (Math.abs(e.z + dz * k - HALL.door.z) > HALL.door.halfW) return 0; }
      const before = (cx: number, cz: number, r: number, top: number): boolean => { const k = ((cx - e.x) * dx + (cz - e.z) * dz) / L; return k > 0.02 && k < 1 - 0.5 / Math.sqrt(L) && Math.abs((cx - e.x) * dz - (cz - e.z) * dx) / Math.sqrt(L) < r && e.y + (y - e.y) * k < top; };
      for (const cx of COLUMN_X) for (const cz of COLUMN_Z) if (before(cx, cz, COLUMN_HALF, 9)) return 0; for (const m of f.men) if (!not.includes(m.id) && before(m.x, m.z, 0.2, m.y + 1.7)) return 0; return size / d;
    };
    const note = (kind: Row["kind"], a: string, b: string, deep: number, x: number, y: number, z: number, not: string[] = []): void => {
      const px = seen(x, y, z, not) * deep; if (px <= 0) return; const k = `${q.scene}|${kind}|${a}|${b}`; let r = open.get(k); if (r && q.t - r.to > (o.gap ?? 0.35)) { rows.push(r); r = undefined; }
      if (!r) open.set(k, (r = { scene: q.scene, kind, a, b, from: q.t, to: q.t, pictures: 0, secs: 0, deep: 0, px: 0, much: 0, far: 0, at: "", plant: q.plant })); r.to = q.t; r.pictures++; r.secs += 1 / fps; r.much += px / fps; if (px > r.px) { r.px = px; r.far = Math.hypot(x - e.x, z - e.z); r.at = `${x.toFixed(1)} ${z.toFixed(1)}`; } r.deep = Math.max(r.deep, deep);
    };
    const cars = f.cars.filter((c) => Math.hypot(c.x - e.x, c.z - e.z) < FAR).map((c) => ({ c, r: carRects(c.x, c.z, c.heading) })), trucks = f.trucks.filter((c) => Math.hypot(c.x - e.x, c.z - e.z) < FAR).map((c) => ({ c, r: { x: c.x, z: c.z, h: c.heading, ...(c.load ? LOADED : DECK) } as R }));
    const most = (A: readonly R[], B: readonly R[]): [number, number, number] => { let d = -1, x = 0, z = 0; for (const a of A) for (const b of B) { const w = into(a, b); if (w > d) { d = w; x = (a.x + b.x) / 2; z = (a.z + b.z) / 2; } } return [d, x, z]; };
    cars.forEach(({ c, r }, i) => { for (const p of cars.slice(i + 1)) { if (Math.hypot(p.c.x - c.x, p.c.z - c.z) > 5) continue; const [d, x, z] = most(r, p.r); if (d > DEEP) note("cars", `car ${c.id}`, `car ${p.c.id}`, d, x, (c.y + p.c.y) / 2 + 0.5, z); } for (const p of trucks) { if (Math.hypot(p.c.x - c.x, p.c.z - c.z) > 4) continue; const [d, x, z] = most(r, [p.r]); if (d > DEEP) note("truck", p.c.id, `car ${c.id}`, d, x, 0.5, z); } });
    // finished cars that drive do not touch, but where one goes behind the other in the picture it looks as if they went through each other (the end of the story until 29 December)
    const wide = cars.filter(({ c }) => c.stage === "driven_off" && (c.x < HALL.maxX || Math.abs(c.z - HALL.door.z) < 9)).flatMap(({ c }) => { let lo = 1, hi = -1; for (const a of [1.9, -1.6]) for (const l of [0.75, -0.75]) { v.set(c.x + a * Math.sin(c.heading) + l * Math.cos(c.heading), c.y + 0.5, c.z + a * Math.cos(c.heading) - l * Math.sin(c.heading)); if ((v.x - e.x) * P.look.x + (v.z - e.z) * P.look.z < 0.5) return []; v.project(cam); lo = Math.min(lo, v.x); hi = Math.max(hi, v.x); } return [{ c, lo: Math.max(-1, lo), hi: Math.min(1, hi) }]; });
    wide.forEach((p, i) => { for (const w of wide.slice(i + 1)) { const o = Math.min(p.hi, w.hi) - Math.max(p.lo, w.lo), x = (p.c.x + w.c.x) / 2, z = (p.c.z + w.c.z) / 2, d = Math.hypot(x - e.x, z - e.z); if (o > 0 && (p.c.rolled || w.c.rolled)) { const k = `${q.scene}|before|${p.c.id}|${w.c.id}`, W = (o * TALL * 8) / 9; let r = open.get(k); if (!r) open.set(k, (r = { scene: q.scene, kind: "before", a: `car ${p.c.id}`, b: `car ${w.c.id}`, from: q.t, to: q.t, pictures: 0, secs: 0, deep: 0, px: 0, much: 0, far: d, at: "", plant: q.plant })); r.to = q.t; r.pictures++; r.secs += 1 / fps; r.much += W / fps; r.px = Math.max(r.px, W); } } });
    trucks.forEach((p, i) => { for (const w of trucks.slice(i + 1)) { if (Math.hypot(p.c.x - w.c.x, p.c.z - w.c.z) > 3) continue; const [d, x, z] = most([p.r], [w.r]); if (d > DEEP) note("truck", p.c.id, w.c.id, d, x, 0.5, z); } });
    cam.updateMatrixWorld(); const near: { m: ManPose; l: Limb[] }[] = []; for (const m of f.men) { v.set(m.x, m.y + 1, m.z); if (v.distanceTo(e) > FAR - 1) continue; v.project(cam); if (Math.abs(v.x) > 1.15 || v.z > 1) continue; const l = limbs(P, m.id); if (l?.length) near.push({ m, l }); }
    near.forEach(({ m, l }, i) => { for (const w of near.slice(i + 1)) { if (Math.hypot(m.x - w.m.x, m.z - w.m.z) > 1.3) continue; let d = 0, at: Limb | null = null; for (const a of l) for (const b of w.l) { const g = a.r + b.r - between(a, b); if (g > d) { d = g; at = a; } } if (d > DEEP && at) note("men", m.id, w.m.id, d, (m.x + w.m.x) / 2, (at.a.y + at.b.y) / 2, (m.z + w.m.z) / 2, [m.id, w.m.id]); } });
    /** Wheels in somebody's hands, by part and key: who has it. */
    const inHands = new Map<string, string>(f.men.flatMap((m) => { const q = m.handling; return q && q.carId !== null && /^wheel_[fr]$/.test(q.part) && /^(grip|regrip|lift|move|seat)$/.test(q.phase) ? [[`${q.part}|${q.carId * 4 + ["fl", "fr", "rl", "rr"].indexOf(q.at)}`, m.id] as const] : []; }));
    const things = [...P.now.values()].filter((s) => /^(truck|frame|wheel_[fr]|dash|motor|radiator|tank|rear_axle|front_axle)$/.test(s.part) && (s.part === "truck" || /^\d+(\/|$)/.test(s.key)) && !inHands.has(`${s.part}|${s.key}`)); 
    for (const { m, l } of near) for (const s of things) { if (Math.hypot(s.c.x - m.x, s.c.z - m.z) > 2.6 || (m.y > 0.3 && s.part !== "truck")) continue; I.copy(s.m).invert(); let d = 0; for (const [limb, w] of limbsIn(l, s, I)) if (BODY.test(limb)) d = Math.max(d, w); if (d > TOUCH) note(s.part === "truck" ? "man-truck" : "man-car", m.id, s.part === "truck" ? s.key : `car ${s.part.startsWith("wheel") ? Math.floor(Number(s.key.split("/")[0]) / 4) : s.key.split("/")[0]}`, d, m.x, m.y + 0.8, m.z, [m.id]); }
    // what others carry goes through nobody, whatever he does himself. A wheel in his hands has the number of its place on the car, not a key of its own: until 29 December it was counted as a part of the car, and who was in it as a man at his car (F223, D509)
    for (const s of P.now.values()) {
      if (!/^(wheel_[fr]|radiator|tank|dash|motor|frame)$/.test(s.part)) continue; const by = inHands.get(`${s.part}|${s.key}`); if (!by && !s.key.startsWith("h/")) continue; const mine = s.key.split("/")[2];
      for (const { m, l } of near) { if (by === m.id || mine === m.id || (!by && (m.handling || m.carrying || m.heft)) || Math.hypot(s.c.x - m.x, s.c.z - m.z) > 1.6) continue; I.copy(s.m).invert(); let d = 0; for (const [limb, w] of limbsIn(l, s, I)) if (BODY.test(limb)) d = Math.max(d, w); if (d > DEEP) note("held", m.id, `${s.part} ${by ? `of ${by}` : s.key.split("/")[1]}`, d, s.c.x, s.c.y, s.c.z, [m.id, ...(by ? [by] : f.men.filter((q) => q.handling || q.carrying).map((q) => q.id))]); }
    }
  } });
  return [...rows, ...open.values()].sort((a, b) => b.much - a.much);
}
export const line = (r: Row): string => `${r.scene.padEnd(7)} ${r.from.toFixed(1).padStart(5)}-${r.to.toFixed(1).padStart(5)} s  ${r.kind.padEnd(9)} ${`${r.a} / ${r.b}`.padEnd(26)} deep ${(r.deep * 100).toFixed(0).padStart(3)} cm  ${r.px.toFixed(0).padStart(4)} px  ${r.secs.toFixed(1)} s  much ${r.much.toFixed(0).padStart(4)}  ${r.far.toFixed(0)} m off  at ${r.at}  plant ${r.plant.toFixed(0)}`;
