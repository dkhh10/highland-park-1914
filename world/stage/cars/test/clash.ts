// The opposite question of contact.ts (D260, F36 to F39): what goes through something else in the guided walk? And do the cars that are pushed or driven
// roll as wheels do? It only lists. Looked at: what is in view within 15 m, ten times a second.
//   prop   a wheel of a car, a moving part or a man inside a barrel, crate, bin, column, pier or wall of the hall
//   part   a wheel of a car or a moving wheel (core of its tyre) inside a part that does not belong to its own car
//   held   a part in the hands of men or on the hoist inside another part
//   man    a man's trunk, neck, head, arm, thigh, shin or foot inside a wheel or part, whether they stand or move (one row for a man and a part, with every limb)
//   men    two men inside one another
//   skid   a rear axle that moves sideways, a front wheel that would have to be steered beyond what a car can, a tyre that turns too little or too much
//   turn   a man's hips turn faster than a man can, or from one picture to the next (every picture is looked at for this)
//   leap   a man is somewhere else in the next picture
//   frozen a step held still: a walking clip that does not go on, or a man without work who stands in a stride or on one foot
//   empty  a working man with nothing at his palms, no tool and no part, or with a tool and nothing to use it on
// Limits: see below. Sizes of the body as measured by the men module on its four naked bodies; times and speeds are estimates. Not looked at: hands and the last third of the forearm
// (contact.ts), the time lapse, what is outside the picture. What a rule leaves out is counted and comes back with its reason (Found.left): until 24 December
// a man who stood in a wheel of the line of 1914 (3 cm/s) was left out as "nothing moves", without a word.
import { MeshoptDecoder } from "meshoptimizer";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as THREE from "three/webgpu";
import type { Year } from "../../contract";
import { CAR } from "../../core/plan";
import { CIRCLE } from "../../core/way";
import { isHoisted } from "../../hoist";
import { CLIPS } from "../../men/clipdata";
import { TOOLS } from "../../men/index";
import { ARMS, ARM_BONES, LEGS, LEG_BONES } from "../../men/palm";
import type { Look } from "../../core/test/led";
import { AXLE_Z, HUB_Y } from "../car";
import { FAR, Skin, contact, type Drawn, type Picture, type Seen } from "./contact";
import { parts } from "./parts";

export const DEEP = 0.03, SKIN = 0.01;
/** Turning of the hips (rad/s) above which it is too fast, and turning in a single picture (rad) that is a jump: 360 degrees in a second, 20 in 1/30 s (estimate: a brisk turn about takes a man 1 to 1.5 s). */
export const TURN = 2 * Math.PI, SNAP = Math.PI / 9;
/** Hips that move so far (m) between two pictures 1/30 s apart have leapt: 3 m/s (estimate; the men walk at 1.0 to 1.6). */
export const LEAP = 0.1;
/** A step held still for so long (s) is frozen; still means knees and ankles move less than this (m/s) (estimate). */
export const HELD = 0.5, STILL = 0.03;
/** Without work nobody stands longer than POSE s with his feet STRIDE m apart one before the other, or one ankle LIFTED m above the other (estimate). */
export const POSE = 1, STRIDE = 0.35, LIFTED = 0.08;
/** Palms farther than this (m) from every part, thing of the hall and tool are empty; so long (s) (estimate: a man may reach over between two grips). A tool may be so far (m) from what it works on, measured from the palm. */
export const REACH = 0.05, IDLE = 0.8, TOOL = 0.1;
/** Sideways speed (m/s) of a rear axle that is still none; most a front wheel can be steered (rad): the Model T turns in a circle of 28 ft (estimate until the historian has the source); share by which a tyre's turning may miss its way. */
/** Front wheels: no farther round than the circle of D260 asks for (CIRCLE in core/way.ts, an estimate; no second one here), and half a degree for the steps the way is made of. */
export const SKID = 0.03, STEER = Math.atan((2 * CAR.axle) / CIRCLE) + 0.01, ROLL = 0.08;
/**
 * Who sits is measured by the body he is drawn in, not by the simple one of limbs(), whose hips and boots are thicker than his (lead, 23 December): cloth in the part or the part in the cloth, whichever is deeper.
 * He may sink so deep (m) into what he sits on, the tank and its fittings: flesh and cloth give way (estimate). Everything else keeps DEEP. His arms, neck and head are measured as before: a rim or a rod is thinner than an arm.
 */
export const SEATED = 0.02, SEAT = /^tank(_fit)?$/;
const SITS = (clip: string | null): boolean => clip === "sit", SOFT = /^(trunk|thigh|shin|foot)$/;
/** Bones of a man's arms and hands (men/palm.ts), and what the others are called here. */
const ARM = (b: number): boolean => (b >= 9 && b <= 12) || (b >= 17 && b <= 31) || (b >= 33 && b <= 36) || (b >= 41 && b <= 55), LIMB: Record<number, string> = { 13: "thigh", 14: "shin", 15: "foot", 16: "foot", 37: "thigh", 38: "shin", 39: "foot", 40: "foot" };
export interface Clash { /** Of a man who sits: found by the rule for who sits ("with"), or only by the simple body, as it was before the rule ("without"). */ rule?: "with" | "without"; kind: "prop" | "part" | "held" | "man" | "men" | "skid" | "turn" | "leap" | "frozen" | "empty"; year: Year; a: string; b: string; from: number; to: number; pictures: number; /** Metres deep; for skid the worst value in its own unit. */ most: number; nearest: number; at: string; /** Man in a part: how deep each limb was at most (m). */ limbs?: Record<string, number>; /** He walked, the part moved, in at least one picture. */ walks?: true; moves?: true }
/** The finish line of D260: within NEAR metres of the visitor and in view, LONG seconds or longer; turns, leaps and empty hands all. Rows that only the simple body of a man who sits gives do not count. */
export const NEAR = 8, LONG = 0.3;
export const counts = (e: Clash): boolean => e.rule !== "without" && e.nearest <= NEAR && (/turn|leap|empty/.test(e.kind) || e.to - e.from >= LONG - 1e-6);
/** What a rule leaves out: how many cases (a picture of one man, one part or a pair), who, and how deep the deepest was (m), when that was measured. */
export interface Left { why: string; cases: number; who: Set<string>; most: number }
export interface Found { rows: Clash[]; left: Left[] }

/** Solid things of the hall on a grid of 3 cm: from where to where each cell is filled. Open crates and tubs count as full. */
export interface Solid { name: string; inv: THREE.Matrix4; m: THREE.Matrix4; r: number; c: THREE.Vector3; g: Grid }
export interface Grid { x0: number; z0: number; nx: number; nz: number; lo: Float32Array; hi: Float32Array }
const CELL = 0.03, SOLID = /^(barrels?\d*|crates\d|scrap_bin|tin_box|sill_junk\d|hoist_plank|rack_\w+|shelf\d|bench\d|bench_vice\d|trestle|column_[ab]|(east|west)_(pier|bay\w*)|door_leaf|end_wall|pail|buckets?|crib_\w+|stool|oil_can|jug|tank_pile\d|wheel_row\d|wash_trough|wall_bench\d|hydrant|pole)$/, UNDER = /^(rack|shelf|bench|wall_bench|trestle|crib|stool|wash)/;
/** Things of the hall that stand in the plan but are not looked at, by year. */
export function unasked(): Record<Year, string[]> { const l = JSON.parse(readFileSync(resolve(import.meta.dirname, "../../../../assets/stage/hall/layout.json"), "utf8")) as { sets: Record<Year, Record<string, unknown>> }; const y = (k: Year): string[] => Object.keys(l.sets[k]).filter((n) => !SOLID.test(n)).sort(); return { "1913": y("1913"), "1914": y("1914") }; }
export async function hall(): Promise<Record<Year, Solid[]>> {
  const dir = resolve(import.meta.dirname, "../../../../assets/stage/hall"), layout = JSON.parse(readFileSync(resolve(dir, "layout.json"), "utf8")) as { sets: Record<Year, Record<string, number[][]>> };
  await MeshoptDecoder.ready; const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder }).read(resolve(dir, "kit.glb"));
  const grids = new Map<string, Grid>(), v = [0, 1, 2].map(() => new THREE.Vector3()), p = new THREE.Vector3();
  for (const n of doc.getRoot().listNodes()) {
    const name = /^(\w+)\.L0$/.exec(n.getName())?.[1], prim = n.getMesh()?.listPrimitives()[0]; if (!name || !prim || !SOLID.test(name)) continue;
    const a = prim.getAttribute("POSITION")!, M = new THREE.Matrix4().fromArray(n.getWorldMatrix()), e: number[] = [], ix = prim.getIndices()?.getArray(), all: THREE.Vector3[] = []; for (let i = 0; i < a.getCount(); i++) all.push(new THREE.Vector3().fromArray(a.getElement(i, e)).applyMatrix4(M));
    const box = new THREE.Box3().setFromPoints(all), nx = Math.ceil((box.max.x - box.min.x) / CELL) + 1, nz = Math.ceil((box.max.z - box.min.z) / CELL) + 1, g: Grid = { x0: box.min.x, z0: box.min.z, nx, nz, lo: new Float32Array(nx * nz).fill(Infinity), hi: new Float32Array(nx * nz).fill(-Infinity) };
    for (let i = 0; i < (ix?.length ?? all.length); i += 3) {
      for (let k = 0; k < 3; k++) v[k].copy(all[ix ? ix[i + k] : i + k]); const s = Math.max(1, Math.ceil(Math.max(v[0].distanceTo(v[1]), v[1].distanceTo(v[2]), v[2].distanceTo(v[0])) / (CELL * 0.7)));
      for (let q = 0; q <= s; q++) for (let w = 0; w <= s - q; w++) { p.copy(v[0]).multiplyScalar((s - q - w) / s).addScaledVector(v[1], q / s).addScaledVector(v[2], w / s); const c = Math.floor((p.x - g.x0) / CELL) + nx * Math.floor((p.z - g.z0) / CELL); g.lo[c] = Math.min(g.lo[c], p.y); g.hi[c] = Math.max(g.hi[c], p.y); }
    }
    if (/^(barrel|crate|scrap|pail|bucket|tin)/.test(name)) { // full up to the rim: a cell is as high as walls within 30 cm on all four sides
      const h = g.hi.slice(), R = 10, up = (x: number, z: number, dx: number, dz: number): number => { let m = -Infinity; for (let k = 1; k <= R; k++) { const i = x + dx * k, j = z + dz * k; if (i < 0 || j < 0 || i >= nx || j >= nz) break; m = Math.max(m, h[i + nx * j]); } return m; };
      for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) { const m = Math.min(up(x, z, 1, 0), up(x, z, -1, 0), up(x, z, 0, 1), up(x, z, 0, -1)); if (m > g.hi[x + nx * z]) { g.hi[x + nx * z] = m; g.lo[x + nx * z] = Math.min(g.lo[x + nx * z], 0); } }
    }
    grids.set(name, g);
  }
  const out = { "1913": [], "1914": [] } as Record<Year, Solid[]>, Q = new THREE.Quaternion(), U = new THREE.Vector3(0, 1, 0);
  for (const y of ["1913", "1914"] as const) for (const [name, rows] of Object.entries(layout.sets[y])) { const g = grids.get(name); if (!g) continue; for (const r of rows) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(r[0], r[2], -r[1]), Q.setFromAxisAngle(U, (r[3] * Math.PI) / 180), new THREE.Vector3(r[4], r[5], r[4])), w = g.nx * CELL, d = g.nz * CELL;
    out[y].push({ name, m, inv: m.clone().invert(), g, r: Math.hypot(w, d) / 2, c: new THREE.Vector3(g.x0 + w / 2, 0, g.z0 + d / 2).applyMatrix4(m) });
  } }
  return out;
}
const L = new THREE.Vector3();
/** How deep a point is inside a solid thing (m): the least way out through a side or the top; 0 outside. */
export function inside(s: Solid, p: THREE.Vector3): number {
  L.copy(p).applyMatrix4(s.inv); const g = s.g, x = Math.floor((L.x - g.x0) / CELL), z = Math.floor((L.z - g.z0) / CELL), at = (i: number, j: number): boolean => i >= 0 && j >= 0 && i < g.nx && j < g.nz && L.y > g.lo[i + g.nx * j] && L.y < g.hi[i + g.nx * j];
  if (!at(x, z)) return 0; let k = 1; while (k < 12 && at(x + k, z) && at(x - k, z) && at(x, z + k) && at(x, z - k)) k++;
  return Math.min((k - 0.5) * CELL, g.hi[x + g.nx * z] - L.y);
}

type V = THREE.Vector3;
/** Clips in which a man takes steps. */
const STEPS = (c: string): boolean => (CLIPS[c as keyof typeof CLIPS]?.speed ?? 0) > 0;
/** Heights (m) of the foot of the neck, the joint of the head and the middle of the head in the rest pose. */
const HEAD: Record<string, [number, number, number]> = { A: [1.493, 1.589, 1.62], B: [1.466, 1.555, 1.59], C: [1.45, 1.535, 1.57], D: [1.528, 1.625, 1.66] };
export interface Limb { a: V; b: V; r: number; name: string }
/** Trunk and legs of a man as they are drawn; thinner than his clothes. */
export function limbs(P: Picture, id: string): Limb[] | null {
  const body = P.body(id); if (!body || !LEGS[body]) return null; const at = (b: number, p: readonly number[]): V | null => P.bone(id, b, p, new THREE.Vector3()), out: Limb[] = [], mid = (a: V, b: V): V => a.clone().add(b).multiplyScalar(0.5), hips: V[] = [], tops: V[] = [];
  for (const s of ["L", "R"] as const) {
    const J = LEGS[body][s], B = LEG_BONES[s], hip = at(B.thigh, J.hip), knee = at(B.shin, J.knee), ankle = at(B.foot, J.ankle), heel = at(B.foot, J.heel), ball = at(B.toe, J.ball), top = at(ARM_BONES[s].clav, ARMS[body][s].shoulder); if (!hip || !knee || !ankle || !heel || !ball || !top) return null;
    const el = at(ARM_BONES[s].fore, ARMS[body][s].elbow), wr = at(ARM_BONES[s].foreb, ARMS[body][s].wrist); if (!el || !wr) return null;
    out.push({ a: top, b: el, r: 0.045, name: "upper arm" }, { a: el, b: el.clone().lerp(wr, 0.67), r: 0.035, name: "forearm" }); heel.y += 0.04; ball.y += 0.04; out.push({ a: hip, b: knee, r: 0.085, name: "thigh" }, { a: knee, b: ankle, r: 0.055, name: "shin" }, { a: heel, b: ball, r: 0.04, name: "foot" }); hips.push(hip); tops.push(top);
  }
  const low = mid(hips[0], hips[1]), high = mid(tops[0], tops[1]); high.lerp(low, 0.15); out.push({ a: low, b: high, r: 0.11, name: "trunk" });
  // neck and head: bones 5 and 7 of the men module, rest places measured there; the neck with its collar (6 cm bare, 1.5 cm of cloth: estimate)
  const [y0, y1, y2] = HEAD[body], n0 = at(5, [0, y0, 0.015]), n1 = at(7, [0, y1, 0.045]), h0 = at(7, [0, y2 - 0.03, 0.055]), h1 = at(7, [0, y2 + 0.03, 0.055]); if (n0 && n1 && h0 && h1) out.push({ a: n0, b: n1, r: 0.075, name: "neck" }, { a: h0, b: h1, r: 0.095, name: "head" });
  return out;
}
const seg = new THREE.Line3(), d1 = new THREE.Vector3(), d2 = new THREE.Vector3(), r0 = new THREE.Vector3(), c1 = new THREE.Vector3(), c2 = new THREE.Vector3();
/** Shortest way between two limbs (m). */
export function between(p: Limb, q: Limb): number {
  d1.subVectors(p.b, p.a); d2.subVectors(q.b, q.a); r0.subVectors(p.a, q.a); const a = d1.dot(d1), e = d2.dot(d2), f = d2.dot(r0), c = d1.dot(r0), b = d1.dot(d2), n = a * e - b * b, cl = (x: number): number => Math.min(1, Math.max(0, x));
  let s = n > 1e-9 ? cl((b * f - c * e) / n) : 0, t = (b * s + f) / e; if (t < 0) { t = 0; s = cl(-c / a); } else if (t > 1) { t = 1; s = cl((b - c) / a); }
  return c1.copy(p.a).addScaledVector(d1, s).distanceTo(c2.copy(q.a).addScaledVector(d2, t));
}

interface Body { t: number; yaw: number; hips: V; q: V[]; clip: string; held: number; idle: number; pose: number; turns: number[][] }
const ROUND = [[0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]];
/** Pieces that are carried as one (frame with springs, radiator with hoses): h/<part>/<who>/... */
const mates = (a: string, b: string): boolean => a.startsWith("h/") && a.split("/").slice(0, 3).join() === b.split("/").slice(0, 3).join();
/** Parts that belong together: the car a part is on or, for what is carried or lies about, the thing itself. */
const carOf = (s: Seen): number | null => { if (!/^\d+$/.test(s.key)) return null; const n = Number(s.key), id = /^wheel_[fr]$/.test(s.part) ? Math.floor(n / 4) : n, c = carsNow.get(id); return c && Math.hypot(c.x - s.c.x, c.z - s.c.z) < 3 ? id : null; };
/** Cars of this picture: posts and rails of the hall have numbers as keys too. */
let carsNow = new Map<number, { x: number; z: number }>();
const owner = (s: Seen): string => { const id = carOf(s); return id !== null ? `car ${id}` : /^\d+$/.test(s.key) ? `the hall, no ${s.key}` : s.key.startsWith("h/") ? s.key : s.key.split("/").slice(0, 2).join("/"); };

/** The clothes of a man as a surface, the points without those of his arms. */
interface Cloth { skin: Skin; tris: Float32Array; all: Drawn; points: V[]; bones: number[]; box: THREE.Box3 }
function clothOf(d: Drawn | null): Cloth | null {
  if (!d) return null; const pos: number[] = [], points: V[] = [], bones: number[] = [];
  for (let i = 0; i < d.tris.length; i += 3) { for (const k of [d.tris[i], d.tris[i + 1], d.tris[i + 2]]) pos.push(...d.points[k].toArray()); }
  d.points.forEach((p, i) => { if (!ARM(d.bones[i])) { points.push(p); bones.push(d.bones[i]); } });
  const g = new THREE.BufferGeometry(); const tris = new Float32Array(pos); g.setAttribute("position", new THREE.BufferAttribute(tris, 3)); return { skin: new Skin(g), tris, all: d, points, bones, box: new THREE.Box3().setFromPoints(points) };
}
const dense = new Map<string, V[]>(), Q = new THREE.Vector3(), M1 = new THREE.Matrix4(), B1 = new THREE.Box3();
/** Measured on a man who sits (w82): 0.97 and more on the axis of thigh and shin, 0.57 between his knees, where cloth hangs over nothing. */
const FLESH = 0.8;
/** Is the point inside the clothes? How often they go round it, by the angle under which each triangle is seen: open cuffs, a collar and double cloth do not mislead it as the nearest triangle alone does. */
export function wound(T: Float32Array, p: V, least = 0.5): boolean {
  let sum = 0;
  for (let i = 0; i < T.length; i += 9) {
    const ax = T[i] - p.x, ay = T[i + 1] - p.y, az = T[i + 2] - p.z, bx = T[i + 3] - p.x, by = T[i + 4] - p.y, bz = T[i + 5] - p.z, cx = T[i + 6] - p.x, cy = T[i + 7] - p.y, cz = T[i + 8] - p.z, a = Math.hypot(ax, ay, az), b = Math.hypot(bx, by, bz), c = Math.hypot(cx, cy, cz);
    sum += 2 * Math.atan2(ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx), a * b * c + (ax * bx + ay * by + az * bz) * c + (bx * cx + by * cy + bz * cz) * a + (cx * ax + cy * ay + cz * az) * b);
  }
  return sum / (4 * Math.PI) > least;
}
/** How deep clothes and part are in one another (m), and which limb it is. */
function inCloth(c: Cloth, s: Seen): { d: number; limb: string } {
  let d = 0, limb = ""; const name = (b: number): string => LIMB[b] ?? "trunk", l = parts.get(s.part)!.lods, g = l[Math.min(2, l.length - 1)]; M1.copy(s.m).invert(); g.boundingBox ?? g.computeBoundingBox();
  let k = solid.get(s.part); if (!k) solid.set(s.part, (k = new Skin(g)));
  c.points.forEach((p, i) => { Q.copy(p).applyMatrix4(M1); if (!g.boundingBox!.containsPoint(Q)) return; const e = k!.depth(Q); if (e > d) { d = e; limb = name(c.bones[i]); } });
  let q = dense.get(s.part); if (!q) { const a = g.getAttribute("position"), n = Math.max(1, Math.floor(a.count / 1500)); q = []; for (let i = 0; i < a.count; i += n) q.push(new THREE.Vector3().fromBufferAttribute(a as THREE.BufferAttribute, i)); dense.set(s.part, q); }
  B1.copy(c.box).expandByScalar(-0.01);
  for (const p of q) { Q.copy(p).applyMatrix4(s.m); if (!B1.containsPoint(Q)) continue; const e = c.skin.depth(Q); if (e <= d || !wound(c.tris, Q, FLESH)) continue; let n = Infinity, bone = 0; c.all.points.forEach((w, i) => { const f = w.distanceToSquared(Q); if (f < n) { n = f; bone = c.all.bones[i]; } }); if (!ARM(bone)) { d = e; limb = name(bone); } }
  return { d, limb };
}
const solid = new Map<string, Skin>();
/** Machines that carry cars and parts or run under them. */
const CARRIES = /^(links|sling|hook|hoist|saddle|chain|sprocket|dog|skid|slide)$/;
/** The surface of a part, a coarse one, as triangles and with its box. */
const shells = new Map<string, { skin: Skin; tris: Float32Array; box: THREE.Box3 }>();
function shell(n: string): { skin: Skin; tris: Float32Array; box: THREE.Box3 } {
  let s = shells.get(n); if (s) return s; const l = parts.get(n)!.lods, g = l[Math.min(2, l.length - 1)], a = g.getAttribute("position"), ix = g.index, c = ix ? ix.count : a.count, tris = new Float32Array(c * 3);
  for (let i = 0; i < c; i++) { const k = ix ? ix.getX(i) : i; tris.set([a.getX(k), a.getY(k), a.getZ(k)], i * 3); }
  shells.set(n, (s = { skin: new Skin(g), tris, box: new THREE.Box3().setFromArray(tris) })); return s;
}
const K1 = new THREE.Vector3();
/** How deep each limb is in a part (m). A wheel is a full disc. In any other part a point behind its surface counts from there on, or a man right inside a motor would be 'far from its surface'. */
export function limbsIn(l: readonly Limb[], s: Seen, inv: THREE.Matrix4): Map<string, number> {
  const out = new Map<string, number>(), wheel = s.part === "wheel_f" || s.part === "wheel_r", g = wheel ? null : shell(s.part);
  for (const q of l) { const n = Math.max(1, Math.ceil(q.a.distanceTo(q.b) / 0.06)); for (let k = 0; k <= n; k++) {
    K1.lerpVectors(q.a, q.b, k / n).applyMatrix4(inv); let gap: number;
    if (!g) gap = Math.hypot(Math.max(0, Math.hypot(K1.y, K1.z) - 0.38), Math.max(0, Math.abs(K1.x) - 0.035));
    else { if (g.box.distanceToPoint(K1) > q.r) continue; gap = g.skin.gap(K1); if (g.skin.depth(K1) > 0 && wound(g.tris, K1)) gap = -gap; }
    if (q.r - gap > (out.get(q.name) ?? 0)) out.set(q.name, q.r - gap);
  } }
  return out;
}
export async function clash(o: { from?: number; until?: number; each?: (t: number) => void; /** Something else than the guided walk, as in contact(). */ play?: (each: (l: Look) => void) => void; /** Run-up, as in contact(). */ lead?: number } = {}): Promise<Found> {
  const solids = await hall(), done: Clash[] = [], open = new Map<string, Clash>(), v = new THREE.Vector3(), w = new THREE.Vector3(), I = new THREE.Matrix4();
  const skins = new Map<string, Skin>(), skin = (n: string): Skin => { let s = skins.get(n); if (!s) { const l = parts.get(n)!.lods; skins.set(n, (s = new Skin(l[Math.min(2, l.length - 1)]))); } return s; };
  const some = new Map<string, V[]>(), points = (n: string): V[] => { let l = some.get(n); if (!l) { const g = parts.get(n)!.lods, a = g[Math.min(3, g.length - 1)].getAttribute("position"), k = Math.max(1, Math.floor(a.count / 120)); l = []; for (let i = 0; i < a.count; i += k) l.push(new THREE.Vector3().fromBufferAttribute(a as THREE.BufferAttribute, i)); some.set(n, l); } return l; };
  const RIM = Array.from({ length: 24 }, (_, i) => new THREE.Vector3(0, 0.345 * Math.cos((i * Math.PI) / 12), 0.345 * Math.sin((i * Math.PI) / 12))); // the middle of the tyre's section
  const was = new Map<number, { x: number; z: number; h: number }>(), men0 = new Map<string, { x: number; z: number }>(), turn0 = new Map<string, THREE.Matrix4>(); let t0 = -1, year: Year | null = null, body0 = new Map<string, Body>();
  const lost = new Map<string, Left>(), left = (why: string, who: string, deep = 0): void => { let e = lost.get(why); if (!e) lost.set(why, (e = { why, cases: 0, who: new Set(), most: 0 })); e.cases++; e.who.add(who); e.most = Math.max(e.most, deep); };
  const end = (k: string): void => { done.push(open.get(k)!); open.delete(k); };
  await contact({ ...o, look: (P) => {
    if (P.lapse || (P.dt > 0.05 && !P.jump)) { left(P.lapse ? "time lapse of the walk (pictures)" : "more than 0.05 s between two pictures (pictures)", P.year); t0 = -1; was.clear(); men0.clear(); turn0.clear(); body0 = new Map(); return; } // time lapse: men rush there on purpose
    carsNow = new Map(P.f.cars.map((c) => [c.id, c]));
    if (P.jump || P.year !== year) { year = P.year; was.clear(); men0.clear(); turn0.clear(); t0 = -1; }
    const e0 = new THREE.Vector3(), sees = (p: V): boolean => { const d = e0.copy(p).sub(P.eye).length(); return d < FAR && e0.dot(P.look) / d > 0.68; };
    /** Boots, hips or head of a man in the picture: near the visitor his middle may be below its edge. */
    const inView = (m: { x: number; y: number; z: number }): boolean => [0.9, 0.1, 1.6].some((h) => sees(v.set(m.x, m.y + h, m.z)));
    const note = (kind: Clash["kind"], a: string, b: string, most: number, p: V, rule?: Clash["rule"]): Clash => { const k = `${kind}|${a}|${b}|${rule ?? ""}`; let e = open.get(k); if (!e) open.set(k, (e = { ...(rule && { rule }), kind, year: P.year, a, b, from: P.t, to: P.t, pictures: 0, most: 0, nearest: Infinity, at: `${p.x.toFixed(1)} ${p.y.toFixed(2)} ${p.z.toFixed(1)}` })); e.to = P.t; e.pictures++; e.most = Math.max(e.most, most); e.nearest = Math.min(e.nearest, p.distanceTo(P.eye)); return e; };
    if (P.jump) body0.clear(); const here0 = new Map<string, Body>();
    for (const m of P.f.men) {
      if (!inView(m)) continue; const b = P.body(m.id), clip = P.clip(m.id); if (!b || !clip || !LEGS[b]) { left("man in view, but not drawn with a body", m.id); continue; } const J = LEGS[b], q = (["L", "R"] as const).flatMap((s) => [P.bone(m.id, LEG_BONES[s].thigh, J[s].hip, new THREE.Vector3())!, P.bone(m.id, LEG_BONES[s].shin, J[s].knee, new THREE.Vector3())!, P.bone(m.id, LEG_BONES[s].foot, J[s].ankle, new THREE.Vector3())!]);
      const yaw = Math.atan2(-(q[0].z - q[3].z), q[0].x - q[3].x), hips = q[0].clone().lerp(q[3], 0.5), o0 = body0.get(m.id), old = o0 && P.t - o0.t < 0.05 ? o0 : null; let held = 0, idle = 0, pose = 0, turns = [[P.t, 0]];
      if (old && P.dt > 1e-3) {
        const d = Math.atan2(Math.sin(yaw - old.yaw), Math.cos(yaw - old.yaw)), way = Math.hypot(hips.x - old.hips.x, hips.z - old.hips.z); turns = [...old.turns.filter(([t]) => P.t - t < 0.2), [P.t, d]]; const rate = Math.abs(turns.reduce((a, [, e]) => a + e, 0)) / 0.2;
        const from = clip === old.clip ? clip : `${old.clip} to ${clip}`;
        if (Math.abs(d) > SNAP) note("turn", m.id, `in one picture, degrees; ${from}`, (Math.abs(d) * 180) / Math.PI, hips); else if (rate > TURN) note("turn", m.id, "degrees a second", (rate * 180) / Math.PI, hips);
        if (way > LEAP) note("leap", m.id, `metres in one picture; ${from}`, way, hips);
        const go = Math.max(...q.map((p, i) => p.distanceTo(old.q[i]))) / P.dt; held = STEPS(clip) && go < STILL ? old.held + P.dt : 0; if (held > HELD) note("frozen", m.id, `s in ${clip}${m.handling ? ` with ${m.handling.part}, ${m.handling.phase}` : ""}`, held, hips);
        const u = q[2].clone().sub(q[5]), ahead = Math.abs(u.x * Math.sin(yaw) + u.z * Math.cos(yaw)), still = way / P.dt < 0.05 && go < 0.1 && m.y < 0.05; if (still && m.action !== "work" && (ahead > STRIDE || Math.abs(u.y) > LIFTED)) { pose = old.pose + P.dt; if (pose > POSE && !(held > HELD)) note("frozen", m.id, `s ${Math.abs(u.y) > LIFTED ? "on one foot" : "in a stride"}, ${clip}${m.handling ? ` with ${m.handling.part}, ${m.handling.phase}` : ""}`, pose, hips); }
        if (m.action === "work") { idle = old.idle; if (Math.round(P.t * 30) % 3 === 0) { // ten times a second is enough
          const tool = TOOLS[clip as keyof typeof TOOLS], far = tool && tool !== "rag" ? TOOL : REACH; let g = Infinity;
          for (const k of P.hands) if (k.man.id === m.id) { for (const s of P.now.values()) if (s.c.distanceTo(k.p) < parts.get(s.part)!.radius + far) g = Math.min(g, skin(s.part).gap(w.copy(k.p).applyMatrix4(I.copy(s.m).invert()))); if (g > far) for (const h of solids[P.year]) if (Math.hypot(h.c.x - k.p.x, h.c.z - k.p.z) < h.r + far) for (const [x, y, z] of ROUND) if (inside(h, w.set(k.p.x + x * far, k.p.y + y * far, k.p.z + z * far)) > 0) g = far; }
          if (isHoisted(m.handling?.part) && m.handling!.slot) g = 0; // the hand chain runs through his hands; contact.ts measures how near
          idle = g > far ? old.idle + 0.1 : 0; if (idle > IDLE) note("empty", m.id, `s in ${clip}; ${tool && tool !== "rag" ? `${tool} in hand, nothing within 10 cm` : `no tool, ${g > 1 ? "nothing near" : `next thing ${(g * 100).toFixed(0)} cm away`.replace(/\d+ cm/, (e) => (parseInt(e) < 15 ? "under 15 cm" : parseInt(e) < 40 ? "15 to 40 cm" : "over 40 cm"))}`}`, idle, hips);
        } }
      }
      here0.set(m.id, { t: P.t, yaw, hips, q, clip, held, idle, pose, turns });
    }
    body0 = here0;
    if (t0 >= 0 && P.t - t0 < 0.099) return; const dt = t0 >= 0 ? P.t - t0 : 0, first = t0 < 0; t0 = P.t;
    // the middle of a car may lie outside the picture while the man in it is seen: only what is asked about must be in view, not what it may be in
    const about = [...P.now.values()].filter((s) => s.c.distanceTo(P.eye) < FAR + 3), all = about.filter((s) => !CARRIES.test(s.part)), carries = about.filter((s) => CARRIES.test(s.part)), seen = all.filter((s) => sees(s.c)), S = solids[P.year].filter((s) => Math.hypot(s.c.x - P.eye.x, s.c.z - P.eye.z) < FAR + s.r);
    const holds = new Set(P.f.men.flatMap((m) => (m.handling?.part.startsWith("wheel_") && m.handling.carId !== null ? [`${m.handling.part}|${m.handling.carId * 4 + ["fl", "fr", "rl", "rr"].indexOf(m.handling.at)}`] : [])));
    // 1 cm/s, as in contact.ts; the line of 1914 goes at 3 cm/s. Wheels of cars are asked about also when they stand
    const moves = new Set<Seen>(); for (const s of all) { const q = P.old.get(`${s.part}|${s.key}`); if (P.jump || !q) continue; const way = q.c.distanceTo(s.c); if (way >= 0.3) left("part that is 0.3 m or more from where it was a picture ago: not taken as moving", `${s.part} of ${owner(s)}`); else if (way / Math.max(P.dt, 1e-3) > 0.01) moves.add(s); }
    for (const s of seen) {
      if (!moves.has(s) && !(/^wheel_[fr]$/.test(s.part) && carOf(s) !== null)) continue;
      const wheel = s.part === "wheel_f" || s.part === "wheel_r", R = parts.get(s.part)!.radius, pts = wheel ? RIM : points(s.part);
      for (const h of S) { if (Math.hypot(h.c.x - s.c.x, h.c.z - s.c.z) > h.r + R) continue; let d = 0; for (const p of pts) { w.copy(p).applyMatrix4(s.m); if (w.y > 0.02) d = Math.max(d, inside(h, w)); } if (d > DEEP) note("prop", `${s.part} of ${owner(s)}`, h.name, d, s.c); }
      if (wheel) for (const q of all) { if (owner(q) === owner(s) || q.c.distanceTo(s.c) > parts.get(q.part)!.radius + R) continue; I.copy(q.m).invert(); let g = Infinity; for (const p of RIM) g = Math.min(g, skin(q.part).gap(w.copy(p).applyMatrix4(s.m).applyMatrix4(I))); if (g < 0.04 - DEEP) note("part", `${s.part} of ${owner(s)}`, `${q.part} of ${owner(q)}`, 0.04 - g, s.c); }
    }
    for (const s of seen) {
      if (!/^(h|op)\//.test(s.key) && !holds.has(`${s.part}|${s.key}`)) continue; const pts = points(s.part), R = parts.get(s.part)!.radius;
      for (const q of all) { if (q === s || owner(q) === owner(s) && s.key.startsWith("h/") || mates(s.key, q.key) || q.c.distanceTo(s.c) > parts.get(q.part)!.radius + R) continue; I.copy(q.m).invert().multiply(s.m); let d = 0; for (const p of pts) d = Math.max(d, skin(q.part).depth(w.copy(p).applyMatrix4(I))); if (d > DEEP) note("held", `${s.part} of ${owner(s)}`, `${q.part} of ${owner(q)}`, d, s.c); }
    }
    const near: { id: string; l: Limb[]; c: V; go: boolean; cloth: Cloth | null }[] = [];
    for (const m of P.f.men) { if (!inView(m)) continue; const l = limbs(P, m.id); if (!l) continue; const q = men0.get(m.id); near.push({ id: m.id, l, c: new THREE.Vector3(m.x, m.y + 0.9, m.z), go: !!q && dt > 0 && Math.hypot(q.x - m.x, q.z - m.z) / dt > 0.15, cloth: SITS(P.clip(m.id)) ? clothOf(P.drawn(m.id)) : null }); }
    near.forEach((m, i) => {
      for (const n of near.slice(i + 1)) { if (Math.hypot(m.c.x - n.c.x, m.c.z - n.c.z) > 1) continue; let d = 0; for (const p of m.l) for (const q of n.l) d = Math.max(d, p.r + q.r - between(p, q)); if (d > DEEP) note("men", m.go ? `${m.id} walks` : m.id, n.go ? `${n.id} walks` : n.id, d, m.c); }
      for (const h of S) { const open = UNDER.test(h.name); if (Math.hypot(h.c.x - m.c.x, h.c.z - m.c.z) > h.r + 0.6) continue; let d = 0, arm = 0; for (const l of m.l) for (const k of [0, 0.25, 0.5, 0.75, 1]) { const e = inside(h, w.lerpVectors(l.a, l.b, k)); if (open && /arm/.test(l.name)) arm = Math.max(arm, e); else d = Math.max(d, e); } if (d > DEEP) { const e = note("prop", m.id, h.name, d, m.c); if (m.go) e.walks = true; } else if (d > 0.01) left("man 1 to 3 cm in a thing of the hall", m.id, d); if (arm > DEEP) left("arm in a rack, shelf, bench, trestle or stool: he reaches into it", `${m.id} in ${h.name}`, arm); }
      for (const s of all) {
        if (s.c.distanceTo(m.c) > parts.get(s.part)!.radius + 1.1) continue; const deep = limbsIn(m.l, s, I.copy(s.m).invert()), what = `${s.part} of ${owner(s)}`;
        const tell = (limb: string, d: number, rule?: Clash["rule"]): void => { const e = note("man", rule === "with" ? `${m.id} sits` : rule ? `${m.id} sits, simple body` : m.id, what, d, m.c, rule); (e.limbs ??= {})[limb] = Math.max(e.limbs[limb] ?? 0, d); if (m.go) e.walks = true; if (moves.has(s)) e.moves = true; };
        if (m.cloth) { const c = inCloth(m.cloth, s), most = SEAT.test(s.part) ? SEATED : DEEP; if (c.d > most) tell(c.limb, c.d, "with"); else if (c.d > 0.01) left("who sits, 1 cm to his limit in a part (2 cm in the tank, 3 cm in others)", `${m.id} in ${what}`, c.d); }
        for (const [limb, d] of deep) {
          const most = limb === "head" || limb === "neck" ? SKIN : DEEP; if (d > most) tell(limb, d, m.cloth && SOFT.test(limb) ? "without" : undefined); else if (d > 0.01) left("man 1 to 3 cm in a part", `${m.id} in ${what}`, d);
        }
      }
      for (const s of carries) { if (s.c.distanceTo(m.c) > parts.get(s.part)!.radius + 1.1) continue; for (const [limb, d] of limbsIn(m.l, s, I.copy(s.m).invert())) if (d > DEEP) left("man in a machine that carries (chain, saddle, sling, hoist, slide)", `${m.id}: ${limb} in ${s.part}`, d);
      }
    });
    // cars on their own wheels: a rear wheel goes only where it points, and a tyre turns as far as it goes
    for (const c of P.f.cars) {
      const q = was.get(c.id); was.set(c.id, { x: c.x, z: c.z, h: c.heading }); v.set(c.x, 0.5, c.z); const s = Math.sin(c.heading), k = Math.cos(c.heading), here = v.clone(); if (!sees(here) || c.y > 0.05) { for (const i of [2, 3]) turn0.delete(`${c.id * 4 + i}`); continue; }
      if (q && dt > 0 && !first) {
        const axle = (a: number, r = { x: c.x, z: c.z, h: c.heading }): [number, number] => [r.x + a * Math.sin(r.h), r.z + a * Math.cos(r.h)], rear = axle(-AXLE_Z), rear0 = axle(-AXLE_Z, q), front = axle(AXLE_Z), front0 = axle(AXLE_Z, q), h = (c.heading + q.h) / 2, S2 = Math.sin(h), K = Math.cos(h);
        const dx = rear[0] - rear0[0], dz = rear[1] - rear0[1], side = dx * K - dz * S2, on = dx * S2 + dz * K, fx = front[0] - front0[0], fz = front[1] - front0[1], steer = Math.abs(Math.atan2(fx * K - fz * S2, Math.abs(fx * S2 + fz * K)));
        if (Math.abs(side) / dt > SKID) note("skid", `car ${c.id}`, "rear axle sideways (m/s)", Math.abs(side) / dt, here);
        if (Math.hypot(fx, fz) / dt > 0.05 && steer > STEER) note("skid", `car ${c.id}`, "front wheels would have to be steered (degrees)", (steer * 180) / Math.PI, here);
        for (const i of [2, 3]) { const r = [...P.now.values()].find((e) => e.part === "wheel_r" && e.key === String(c.id * 4 + i)), o0 = turn0.get(`${c.id * 4 + i}`); if (!r) continue; I.makeRotationY(-c.heading).multiply(r.m); if (o0 && Math.abs(on) > 0.02) { const a = Math.atan2(I.elements[6], I.elements[5]), b = Math.atan2(o0.elements[6], o0.elements[5]), y = (r.c.x - (o0 as never as { hub: V }).hub.x) * S2 + (r.c.z - (o0 as never as { hub: V }).hub.z) * K, d = Math.atan2(Math.sin(a - b), Math.cos(a - b)); const e = Math.abs(d * HUB_Y - y) / Math.abs(y); if (e > ROLL && Math.abs(y / HUB_Y) < 2.5) note("skid", `car ${c.id}`, "tyre turns other than it goes (share)", e, here); } }
      }
      for (const i of [2, 3]) { const r = P.now.get(`wheel_r|${c.id * 4 + i}`); if (r) turn0.set(`${c.id * 4 + i}`, Object.assign(new THREE.Matrix4().makeRotationY(-c.heading).multiply(r.m), { hub: r.c.clone() })); }
      void s; void k;
    }
    men0.clear(); for (const m of P.f.men) men0.set(m.id, { x: m.x, z: m.z });
    for (const [k, e] of open) if (P.t - e.to > 0.35) end(k);
  } });
  for (const k of [...open.keys()]) end(k); void seg;
  return { rows: done.sort((a, b) => a.from - b.from), left: [...lost.values()].sort((a, b) => b.cases - a.cases) };
}
