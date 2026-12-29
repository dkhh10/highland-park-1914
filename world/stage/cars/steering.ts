// The steering wheel turns on its column, so it is drawn as a part of its own. In the asset it belongs to the dash board; here every piece of that
// mesh that reaches above the gear case is taken out into the part "steering" (rim, spider, hub, and the inspection envelope tied to it).
import { hyp } from "../core/hyp";
import * as THREE from "three/webgpu";
import { AXIS, HUB, KING } from "../steer";
import type { Part } from "./batch";

const TOP = -1 * 0.0254, NEAR = 0.25;
function pick(g: THREE.BufferGeometry, keep: (t: number) => boolean): THREE.BufferGeometry {
  const ix = g.index!, at = new Map<number, number>(), order: number[] = [], index: number[] = [];
  for (let t = 0; t < ix.count / 3; t++) if (keep(t)) for (let k = 0; k < 3; k++) { const i = ix.getX(t * 3 + k); let n = at.get(i); if (n === undefined) { at.set(i, (n = order.length)); order.push(i); } index.push(n); }
  const out = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes) as [string, THREE.BufferAttribute][]) { const src = a.array, n = a.itemSize, dst = new (src.constructor as { new (n: number): typeof src })(order.length * n); order.forEach((i, j) => { for (let k = 0; k < n; k++) dst[j * n + k] = src[i * n + k]; }); out.setAttribute(name, new THREE.BufferAttribute(dst, n, a.normalized)); }
  out.setIndex(new THREE.BufferAttribute(new Uint32Array(index), 1)); out.computeBoundingSphere(); return out;
}
/** Pieces of a mesh: for every vertex the number of the piece it belongs to. Vertices at the same place belong together. */
function pieces(g: THREE.BufferGeometry): (i: number) => number {
  const a = g.getAttribute("position"), ix = g.index!, root = new Int32Array(a.count).map((_, i) => i), at = new Map<string, number>(), find = (i: number): number => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
  for (let i = 0; i < a.count; i++) { const k = `${Math.round(a.getX(i) * 2e4)},${Math.round(a.getY(i) * 2e4)},${Math.round(a.getZ(i) * 2e4)}`, o = at.get(k); if (o === undefined) at.set(k, i); else root[find(i)] = find(o); }
  for (let t = 0; t < ix.count; t += 3) { const r = find(ix.getX(t)); root[find(ix.getX(t + 1))] = r; root[find(ix.getX(t + 2))] = find(r); } return find;
}
/** Nut on the end of the axle: 36 mm over the corners, 16 mm thick (estimate). Its middle in the frame of a wheel: on the thread, standing 14 mm out of the mouth of the hub, where a wrench can take hold of it (estimate). */
export const AXLE_NUT = { over: 0.036, thick: 0.016, x: 0.086 } as const;
/** The wheels of the asset have a nut deep in the hub, also those that stand in the row: it is taken out (every piece, with its cotter, within 22 mm of the axis and past the floor of the mouth, 67 mm out). */
function openHubs(parts: Map<string, Part>): void {
  for (const w of ["wheel_f", "wheel_r"]) parts.get(w)?.lods.forEach((g, l, all) => {
    const a = g.getAttribute("position"), find = pieces(g), rest = new Set<number>(); for (let i = 0; i < a.count; i++) if (a.getX(i) < 0.0672 || hyp(a.getY(i), a.getZ(i)) > 0.022) rest.add(find(i));
    all[l] = pick(g, (t) => rest.has(find(g.index!.getX(t * 3))));
  });
}
/** The nut is one the asset has already: the castle nut under the king bolt of the front axle, laid with its axis along x and made as large. */
export function makeNut(parts: Map<string, Part>): void {
  const axle = parts.get("front_axle"); if (!axle || parts.has("nut")) return; openHubs(parts); const nut: Part = { name: "nut", lods: [], centre: new THREE.Vector3(), radius: 0 }, box = new THREE.Box3(new THREE.Vector3(KING - 0.021, 0.27, 1.27 - 0.021), new THREE.Vector3(KING + 0.021, 0.3175, 1.27 + 0.021)), v = new THREE.Vector3();
  axle.lods.forEach((g, l) => {
    const a = g.getAttribute("position") as THREE.BufferAttribute, find = pieces(g), out = new Set<number>(); for (let i = 0; i < a.count; i++) if (!box.containsPoint(v.fromBufferAttribute(a, i))) out.add(find(i));
    const n = pick(g, (t) => !out.has(find(g.index!.getX(t * 3)))); if (!n.index!.count) { nut.lods[l] = nut.lods[l - 1]; return; }
    n.computeBoundingBox(); const b = n.boundingBox!, c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()), k = AXLE_NUT.over / Math.max(s.x, s.z);
    nut.lods[l] = n.applyMatrix4(new THREE.Matrix4().makeRotationZ(Math.PI / 2).multiply(new THREE.Matrix4().makeScale(k, AXLE_NUT.thick / s.y, k)).multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z))); n.computeBoundingSphere();
  });
  nut.centre.copy(nut.lods[0].boundingSphere!.center); nut.radius = nut.lods[0].boundingSphere!.radius; parts.set("nut", nut);
}
/** Takes the steering wheel out of the dash. Does nothing when that is done already. */
export function splitSteering(parts: Map<string, Part>): void {
  const dash = parts.get("dash"); if (!dash || parts.has("steering")) return; const wheel: Part = { name: "steering", lods: [], centre: new THREE.Vector3(), radius: 0 }, h = new THREE.Vector3(...HUB), u = new THREE.Vector3(...AXIS), v = new THREE.Vector3();
  dash.lods.forEach((g, l) => {
    const a = g.getAttribute("position"), ix = g.index!, find = pieces(g), top = new Float32Array(a.count).fill(-Infinity);
    for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a as THREE.BufferAttribute, i).sub(h); const z = v.dot(u), r = find(i); if (Math.sqrt(Math.max(0, v.lengthSq() - z * z)) < NEAR) top[r] = Math.max(top[r], z); }
    const mine = (t: number): boolean => top[find(ix.getX(t * 3))] > TOP; wheel.lods[l] = pick(g, mine); dash.lods[l] = pick(g, (t) => !mine(t));
  });
  for (const p of [dash, wheel]) { p.centre.copy(p.lods[0].boundingSphere!.center); p.radius = p.lods[0].boundingSphere!.radius; } parts.set("steering", wheel);
}
