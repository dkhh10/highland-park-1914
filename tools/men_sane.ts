// Limbs out of shape on the guided walk, measured on the bones as they are drawn: a leg longer than it is, a man who leans more than any clip of his.
//   npx tsx tools/men_sane.ts [from s] [until s] [metres, default 14] [man, to print him picture by picture]
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as THREE from "three/webgpu";
import type { StageContext } from "../world/stage/contract";
import { led } from "../world/stage/core/test/led";
import { Crowd } from "../world/stage/men/crowd";
import { createModule } from "../world/stage/men/index";
import { looksFor } from "../world/stage/men/looks";
const [from = 0, until = 1e9, FAR = 14] = process.argv.slice(2, 5).map(Number), who = process.argv[5];
const file = readFileSync(resolve(import.meta.dirname, "../assets/stage/men/crowd.bin")); globalThis.fetch = (async () => new Response(file)) as typeof fetch;
const t0 = () => new THREE.DataArrayTexture(new Uint8Array(4), 1, 1, 1), load = async () => Crowd.load("crowd.bin", { head: t0(), headN: t0(), arm: t0(), armN: t0(), mac: t0(), mac2: t0(), fabrics: t0() } as never, looksFor, 620, 1);
const men = createModule(load), camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.05, 400);
await men.init({ camera, scene: new THREE.Scene(), sun: { direction: new THREE.Vector3(0.5, 0.6, -0.6).normalize() }, renderer: { backend: { isWebGPUBackend: true } }, assetUrl: (p: string) => p } as unknown as StageContext);
const P = (await import("../world/stage/men/palm")) as unknown as { JOINTS?: unknown }; void P;
/** Joints in the rest pose of figure A (m): hip, knee and ankle of both legs, neck; bones by number as in crowd.bin. */
const J = { L: { thigh: 13, foot: 15 }, R: { thigh: 37, foot: 39 } } as const, C = men.dev.crowd, bones = C.h.bones;
const at = (o: number, b: number, r: readonly number[]): THREE.Vector3 => { const D = C.data, q = o + b * 12; return new THREE.Vector3(...([0, 4, 8].map((k) => D[q + k] * r[0] + D[q + k + 1] * r[1] + D[q + k + 2] * r[2] + D[q + k + 3]) as [number, number, number])); };
const REST = { hip: [0.11, 0.93, 0], ankle: [0.17, 0.072, 0], head: [0, 1.55, 0], pelvis: [0, 0.95, 0] } as const, STOP = new Error("until"), bad = new Map<string, { from: number; to: number; n: number; most: number; clip: string; near: number }>(); let year = "";
try { led((l) => {
  if (l.t > until) throw STOP; if (l.t < from - 1.5) return; if (l.f.year !== year) men.setYear((year = l.f.year) as never);
  const [ex, ey, ez, h, pitch] = l.at, eye = new THREE.Vector3(ex, ey, ez), look = new THREE.Vector3(-Math.sin(h) * Math.cos(pitch), Math.sin(pitch), -Math.cos(h) * Math.cos(pitch)); camera.position.copy(eye); camera.lookAt(eye.clone().add(look)); camera.updateMatrixWorld(); men.update(l.f);
  if (l.t < from) return;
  for (const m of l.f.men) {
    const dx = m.x - ex, dz = m.z - ez, d = Math.hypot(dx, dz); if (d > FAR || (dx * look.x + dz * look.z) / d < 0.68) continue; const s = men.dev.slotOf(m.id); if (!s) continue; const o = s.slot * C.stride * 4;
    const pel = at(o, 0, REST.pelvis), head = at(o, 6, REST.head), tilt = Math.atan2(Math.hypot(head.x - pel.x, head.z - pel.z), head.y - pel.y) * 57.3;
    const leg = (["L", "R"] as const).map((k) => { const g = k === "L" ? 1 : -1, a = at(o, 0, [REST.hip[0] * g, REST.hip[1], 0]), b = at(o, J[k].foot, [REST.ankle[0] * g, REST.ankle[1], 0]); return { len: a.distanceTo(b), y: b.y }; });
    if (who === m.id) console.log(l.t.toFixed(2), s.clip, "tilt", tilt.toFixed(0), "legs", leg.map((q) => q.len.toFixed(2)).join(" "), "ankles", leg.map((q) => q.y.toFixed(2)).join(" "), m.x.toFixed(2), m.z.toFixed(2));
    const note = (k: string, v: number) => { const q = `${year} ${m.id} ${k}`, e = bad.get(q) ?? { from: l.t, to: l.t, n: 0, most: 0, clip: s.clip, near: d }; e.to = l.t; e.n++; if (v > e.most) { e.most = v; e.clip = s.clip; } e.near = Math.min(e.near, d); bad.set(q, e); };
    const long = Math.max(leg[0].len, leg[1].len); if (long > 0.98) note("leg stretched, m", long); if (tilt > 38 && /walk|stand|push_car_side|carry/.test(s.clip)) note("leans, degrees", tilt);
  }
}); } catch (e) { if (e !== STOP) throw e; }
for (const [k, e] of [...bad].sort((a, b) => a[1].from - b[1].from)) console.log(`${k.padEnd(34)} ${e.most.toFixed(2)}  ${e.from.toFixed(2)}-${e.to.toFixed(2)} s, ${e.n} pictures  ${e.clip}  nearest ${e.near.toFixed(1)} m`);
