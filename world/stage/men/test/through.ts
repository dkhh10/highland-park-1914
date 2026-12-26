// What goes through a man as he is drawn, cloth and all (F96, F97): how much of an arm has disappeared in his own coat, and what thing stands in his body and how deep.
// The list of clashes (cars/test/clash.ts) measures the bare limbs, and never a man's arm against himself; so a sleeve that ended in the jacket was in no list.
import * as THREE from "three/webgpu";
import { wound } from "../../cars/test/clash";
import { Skin, type Drawn, type Picture, type Seen } from "../../cars/test/contact";
import { parts } from "../../cars/test/parts";
import { ARM_BONES } from "../palm";

const isArm = (b: number): boolean => (b >= 9 && b <= 12) || (b >= 17 && b <= 31) || (b >= 33 && b <= 36) || (b >= 41 && b <= 55), v = new THREE.Vector3(), V0 = new THREE.Vector3();
const LEG: Record<number, string> = { 13: "thigh", 14: "shin", 15: "foot", 16: "foot", 37: "thigh", 38: "shin", 39: "foot", 40: "foot" };
function flat(d: Drawn, keep: (bone: number) => boolean): Float32Array { const o: number[] = []; for (let i = 0; i < d.tris.length; i += 3) { const t = [d.tris[i], d.tris[i + 1], d.tris[i + 2]]; if (t.every((k) => keep(d.bones[k]))) for (const k of t) o.push(...d.points[k].toArray()); } return new Float32Array(o); }
/** Share (0..1) of the lower arm, from the elbow to the wrist, that lies inside his own trunk and coat. */
export function hidden(d: Drawn): { L: number; R: number } {
  const T = flat(d, (b) => !isArm(b)), out = { L: 0, R: 0 };
  for (const s of ["L", "R"] as const) { const B = ARM_BONES[s], at = d.points.filter((_, i) => d.bones[i] === B.fore || d.bones[i] === B.foreb); out[s] = at.filter((p) => wound(T, p)).length / Math.max(1, at.length); }
  return out;
}
const dense = new Map<string, THREE.Vector3[]>();
function points(name: string): THREE.Vector3[] {
  let q = dense.get(name); if (q) return q; q = []; const l = parts.get(name)!.lods, g = l[Math.min(1, l.length - 1)], a = g.getAttribute("position"), ix = g.index, n = ix ? ix.count : a.count, t = [0, 1, 2].map(() => new THREE.Vector3());
  // long thin parts have corners only at their ends: points every 3 cm along the edges
  for (let i = 0; i < n; i += 3) { t.forEach((p, k) => p.fromBufferAttribute(a as THREE.BufferAttribute, ix ? ix.getX(i + k) : i + k)); for (let k = 0; k < 3; k++) { const p = t[k], w = t[(k + 1) % 3], m = Math.max(1, Math.ceil(p.distanceTo(w) / 0.03)); for (let j = 0; j < m; j++) q.push(p.clone().lerp(w, j / m)); } }
  const seen = new Set<string>(); q = q.filter((p) => { const k = `${Math.round(p.x * 100)} ${Math.round(p.y * 100)} ${Math.round(p.z * 100)}`; return !seen.has(k) && seen.add(k); }); dense.set(name, q); return q;
}
/** The things that stand in his body: which, in which limb, and how deep under his cloth (m). Arms are left out: they hold. */
export function pierced(d: Drawn, near: Iterable<Seen>, least = 0.015): { key: string; part: string; limb: string; deep: number; at: THREE.Vector3 }[] {
  const T = flat(d, (b) => !isArm(b)), box = new THREE.Box3().setFromArray(T).expandByScalar(-0.01), g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(T, 3)); const skin = new Skin(g), out: { key: string; part: string; limb: string; deep: number; at: THREE.Vector3 }[] = [], mid = box.getCenter(V0).clone();
  for (const s of near) {
    const P = parts.get(s.part); if (!P || s.c.distanceTo(mid) > P.radius + 1.2) continue; const most = new Map<string, { deep: number; at: THREE.Vector3 }>();
    for (const p of points(s.part)) {
      v.copy(p).applyMatrix4(s.m); if (!box.containsPoint(v) || !wound(T, v, 0.7)) continue; const e = skin.gap(v); if (e < least) continue;
      let n = Infinity, bone = 0; d.points.forEach((w, i) => { if (isArm(d.bones[i])) return; const f = w.distanceToSquared(v); if (f < n) { n = f; bone = d.bones[i]; } }); const limb = LEG[bone] ?? "trunk"; if (e > (most.get(limb)?.deep ?? 0)) most.set(limb, { deep: e, at: v.clone() });
    }
    for (const [limb, m] of most) out.push({ key: s.key, part: s.part, limb, ...m });
  }
  return out;
}
