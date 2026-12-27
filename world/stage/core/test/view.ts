// What does the visitor really see of the work (F136)? Drawn triangles, drawn men and the things of the hall stand between his eye and the hands, the part and his car:
// every line of sight is tried against all of them. The rule by which the page chooses his place (core/sight.ts) is held against this, not against itself.
import { MeshoptDecoder } from "meshoptimizer";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as THREE from "three/webgpu";
import type { Year } from "../../contract";
import { limbs, type Limb } from "../../cars/test/clash";
import type { Picture, Seen } from "../../cars/test/contact";
import { parts } from "../../cars/test/parts";
import type { Need, PartId } from "../need";
import { clothed } from "./bodies";

type V = THREE.Vector3;
/** Triangles of a mesh, nine numbers each. */
const flat = (g: THREE.BufferGeometry): Float32Array => { const a = g.getAttribute("position"), ix = g.index, n = ix ? ix.count : a.count, out = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const k = ix ? ix.getX(i) : i; out[i * 3] = a.getX(k); out[i * 3 + 1] = a.getY(k); out[i * 3 + 2] = a.getZ(k); } return out; };
const meshes = new Map<string, Float32Array>(), tris = (part: string): Float32Array => { let t = meshes.get(part); if (!t) { const l = parts.get(part)!.lods; meshes.set(part, (t = flat(l[Math.min(1, l.length - 1)]))); } return t; };
export interface Solid { name: string; key: string; t: Float32Array; inv: THREE.Matrix4; c: V; r: number }
/** Things of the hall that can stand before something; floor, ceiling, windows and litter cannot. */
const NOT = /^(floor|ceiling|backing|glass|sash|decal|litter|rag|waste|sweep|spill|sawdust|pipe|conduit|boxcar|yard|bumper|crossing|tie|dock|freight|pole|hydrant|street|body_chute|pit|lamp|east_bay|west_bay|end_wall|notice)/;
let kit: Record<Year, Solid[]> | null = null;
export async function things(): Promise<Record<Year, Solid[]>> {
  if (kit) return kit; const dir = resolve(import.meta.dirname, "../../../../assets/stage/hall"), layout = JSON.parse(readFileSync(resolve(dir, "layout.json"), "utf8")) as { sets: Record<Year, Record<string, number[][]>> };
  await MeshoptDecoder.ready; const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder }).read(resolve(dir, "kit.glb")), geo = new Map<string, Float32Array>();
  for (const n of doc.getRoot().listNodes()) { const m = /^(\w+)\.L([01])$/.exec(n.getName()), prim = n.getMesh()?.listPrimitives()[0]; if (!m || !prim || NOT.test(m[1]) || (m[2] === "0" && geo.has(m[1]))) continue;
    const a = prim.getAttribute("POSITION")!, M = new THREE.Matrix4().fromArray(n.getWorldMatrix()), ix = prim.getIndices()?.getArray(), N = ix?.length ?? a.getCount(), out = new Float32Array(N * 3), v = new THREE.Vector3(), e: number[] = []; for (let i = 0; i < N; i++) v.fromArray(a.getElement(ix ? ix[i] : i, e)).applyMatrix4(M).toArray(out, i * 3); geo.set(m[1], out); }
  const out = { "1913": [], "1914": [] } as Record<Year, Solid[]>, Q = new THREE.Quaternion(), U = new THREE.Vector3(0, 1, 0);
  for (const y of ["1913", "1914"] as const) for (const [name, rows] of Object.entries(layout.sets[y])) { const t = geo.get(name); if (!t) continue; const s = new THREE.Box3().setFromArray(t as unknown as number[]).getBoundingSphere(new THREE.Sphere());
    for (const r of rows) { const m = new THREE.Matrix4().compose(new THREE.Vector3(r[0], r[2], -r[1]), Q.setFromAxisAngle(U, (r[3] * Math.PI) / 180), new THREE.Vector3(r[4], r[5], r[4])); out[y].push({ name, key: "", t, inv: m.clone().invert(), c: s.center.clone().applyMatrix4(m), r: s.radius * Math.max(r[4], r[5]) }); } }
  return (kit = out);
}
const solid = (s: Seen): Solid => ({ name: s.part, key: s.key, t: tris(s.part), inv: s.m.clone().invert(), c: s.c, r: parts.get(s.part)!.radius });
const o = new THREE.Vector3(), d = new THREE.Vector3(), q = new THREE.Vector3();
/** Where a line from a to b meets the thing first (share of its length), 2 when it does not. */
function meets(s: Solid, a: V, b: V, most: number): number {
  o.copy(a).applyMatrix4(s.inv); d.copy(b).applyMatrix4(s.inv).sub(o); const T = s.t; let best = 2; const { x: ox, y: oy, z: oz } = o, { x: dx, y: dy, z: dz } = d;
  for (let i = 0; i < T.length; i += 9) {
    const ax = T[i], ay = T[i + 1], az = T[i + 2], e1x = T[i + 3] - ax, e1y = T[i + 4] - ay, e1z = T[i + 5] - az, e2x = T[i + 6] - ax, e2y = T[i + 7] - ay, e2z = T[i + 8] - az, px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-12) continue;
    const k = 1 / det, tx = ox - ax, ty = oy - ay, tz = oz - az, u = (tx * px + ty * py + tz * pz) * k; if (u < 0 || u > 1) continue; const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (dx * qx + dy * qy + dz * qz) * k; if (v < 0 || u + v > 1) continue;
    const t = (e2x * qx + e2y * qy + e2z * qz) * k; if (t > 0.001 && t < most && t < best) best = t;
  }
  return best;
}
interface Body { id: string; limbs: Limb[]; c: V }
/** Everything that can stand in the way in one picture. */
export class Scene {
  readonly solids: Solid[]; readonly men: Body[] = [];
  constructor(readonly p: Picture, hall: Record<Year, Solid[]>, at: V, reach = 8) {
    this.solids = [...hall[p.year].filter((s) => s.c.distanceTo(at) < reach + s.r), ...[...p.now.values()].filter((s) => s.c.distanceTo(at) < reach + 1).map(solid)];
    for (const m of p.f.men) if (Math.hypot(m.x - at.x, m.z - at.z) < reach) { const l = limbs(p, m.id); if (l?.length) this.men.push({ id: m.id, limbs: clothed(l), c: new THREE.Vector3(m.x, m.y + 0.9, m.z) }); }
  }
  /** What stands first between the eye and a point; null: nothing. `own`: solids that are the thing itself; `man`: whose hand it is (his arms do not count). */
  between(eye: V, to: V, own?: (s: Solid) => boolean, man?: string): { name: string; at: number } | null {
    const L = eye.distanceTo(to), most = 1 - 0.05 / L; let best: { name: string; at: number } | null = null; const dir = q.copy(to).sub(eye).divideScalar(L).clone(), near = (c: V, r: number): boolean => { const t = Math.max(0, Math.min(L, (c.x - eye.x) * dir.x + (c.y - eye.y) * dir.y + (c.z - eye.z) * dir.z)); return (eye.x + dir.x * t - c.x) ** 2 + (eye.y + dir.y * t - c.y) ** 2 + (eye.z + dir.z * t - c.z) ** 2 < r * r; };
    for (const s of this.solids) { if (own?.(s) || !near(s.c, s.r)) continue; const t = meets(s, eye, to, best ? best.at : most); if (t < (best ? best.at : most)) best = { name: s.name, at: t }; }
    const ray = new THREE.Ray(eye, dir), u = new THREE.Vector3(), w = new THREE.Vector3();
    for (const m of this.men) { if (!near(m.c, 1.3)) continue; for (const l of m.limbs) { if (m.id === man && /arm/.test(l.name)) continue; if (ray.distanceSqToSegment(l.a, l.b, u, w) < l.r * l.r) { const t = u.distanceTo(eye) / L; if (t < (best ? best.at : most)) best = { name: `man ${m.id}`, at: t }; } } }
    return best;
  }
}
/** Drawn groups of a part. */
export const DRAWN: Partial<Record<PartId, RegExp>> = { front_axle: /^front_axle$/, rear_axle: /^rear_axle$/, axles: /_axle$|^springs$/, frame: /^frame$/, wheels: /^wheel_/, motor: /^motor$/, dash: /^dash$/, tank: /^tank$/, muffler: /^muffler$/, radiator: /^radiator$/, pans: /^pans$/, small_parts: /^(crate|pans|irons)$/, fluids: /^can$/ };
export interface Seeing { /** Shares that are in the picture and free to see, 0 to 1; hands -1: nobody has any at it. */ hands: number; part: number; car: number; man: number; /** Share of the picture taken by things nearer than 1.1 m. */ clutter: number; /** What hides, most often first. */ by: string[]; far: number }
/** `n`: what stands in front of his car. The man is whoever has hands on it. */
export function seeing(S: Scene, n: Need, eye: V, yaw: number, pitch: number, aspect = 16 / 9, fov = 58, /** Points of part and car, and lines for what is right before the lens. */ fine: readonly [number, number, number] = [16, 16, 7]): Seeing {
  const cam = new THREE.PerspectiveCamera(fov, aspect, 0.08, 100); cam.position.copy(eye); cam.rotation.set(pitch, yaw, 0, "YXZ"); cam.updateMatrixWorld(); const by = new Map<string, number>(), p = new THREE.Vector3();
  const free = (to: V, own?: (s: Solid) => boolean, man?: string): boolean => { p.copy(to).project(cam); if (p.z > 1 || Math.abs(p.x) > 0.96 || p.y > 0.94 || p.y < -0.9 || (p.x < -0.42 && p.y < -0.38) /* the words lie there */) { by.set("edge", (by.get("edge") ?? 0) + 1); return false; } const h = S.between(eye, to, own, man); if (h) by.set(h.name, (by.get(h.name) ?? 0) + 1); return !h; };
  const share = (l: V[], own?: (s: Solid) => boolean): number => (l.length ? l.filter((v) => free(v, own)).length / l.length : -1), P = S.p, who = new Set(n.bring.length ? n.bring : n.fit), near = P.f.men.filter((m) => who.has(m.id) && Math.hypot(m.x - n.x, m.z - n.z) < 4);
  const hands = P.hands.filter((h) => near.some((m) => m.id === h.man.id)); let seen = 0; for (const h of hands) { const to = h.p.clone().addScaledVector(eye.clone().sub(h.p).normalize(), 0.06); if (free(to, undefined, h.man.id)) seen++; }
  const points = (s: Seen, k: number): V[] => { const t = tris(s.part), m = Math.max(3, Math.floor(t.length / 3 / k)), out: V[] = []; for (let i = 0; i < t.length / 3; i += m) out.push(new THREE.Vector3(t[i * 3], t[i * 3 + 1], t[i * 3 + 2]).applyMatrix4(s.m)); return out; };
  const at = new THREE.Vector3(...n.at), re = DRAWN[n.part], mine = re ? [...P.now.values()].filter((s) => re.test(s.part) && s.c.distanceTo(at) < 2.2).sort((a, b) => a.c.distanceTo(at) - b.c.distanceTo(at)).slice(0, 1) : [];
  const frame = P.now.get(`frame|${n.unit}`) ?? P.now.get(`rear_axle|${n.unit}`), wheel = (s: Solid): boolean => s.key === String(n.unit) && s.name === "frame";
  // half of what is drawn of a thing lies on its far side: a thing alone in the room is seen to about a half, so its own surface does not count as hiding it
  const part = mine.length ? share(points(mine[0], fine[0]), (s) => s.name === mine[0].part && s.key === mine[0].key) : -1, car = frame ? share(points(frame, fine[1]), wheel) : -1;
  const bodies: V[] = near.flatMap((m) => S.men.find((b) => b.id === m.id)?.limbs.filter((l) => /head|trunk/.test(l.name)).map((l) => l.a.clone().lerp(l.b, 0.5)) ?? []); let man = 0; for (const b of bodies) { const h = S.men.find((m) => m.limbs.some((l) => l.a.distanceTo(b) < 0.4))?.id; const to = b.clone().addScaledVector(eye.clone().sub(b).normalize(), 0.2); if (free(to, undefined, h)) man++; }
  let close = 0, all = 0; const far = new THREE.Vector3(); const F = fine[2], E = Math.round(F * 0.6); for (let i = -F; i <= F; i++) for (let j = -E; j <= E; j++) { all++; far.set(i / (F + 0.5), j / (E + 0.5), 0.5).unproject(cam).sub(eye).normalize().multiplyScalar(1.15).add(eye); if (S.between(eye, far)) close++; }
  return { hands: hands.length ? seen / hands.length : -1, part, car, man: bodies.length ? man / bodies.length : -1, clutter: close / all, by: [...by].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => `${k} ${v}`), far: Math.hypot(n.x - eye.x, n.z - eye.z) };
}
