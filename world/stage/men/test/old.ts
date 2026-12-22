// The current workers (assets/char, world/src/crowd.ts) in the same scene, for the old-against-new
// comparison: their own material and rigs, nearest matching dress and action.
import * as THREE from "three/webgpu";
import type { Crowd, CrowdWorker } from "../../../src/crowd";
export async function oldMen(scene: THREE.Object3D, c: Crowd, cam: THREE.PerspectiveCamera, X: Record<string, number>, HEAD: Record<string, number>, crowd: number): Promise<(t: number, dt: number) => Promise<void>> {
  c.nearDistM = 12; c.maxNear = 24; (c as any).fadeMs = 0;
  const pick = (want: string[], not: string[], body: string): string => { for (let i = 0; i < 20000; i++) { const id = `bench.${i}`, l = c.lookOf(id) as any; if (l.body === body && want.every((p) => l.pieces.includes(p)) && not.every((p) => !l.pieces.includes(p))) return id; } for (let i = 0; i < 20000; i++) { const id = `bench.${i}`, l = c.lookOf(id) as any; if (want.every((p) => l.pieces.includes(p)) && not.every((p) => !l.pieces.includes(p))) return id; } console.log("no match", want.join()); return "bench.0"; };
  const hats = ["cap_flat", "cap_knit", "hat_felt", "cap_flat_low", "cap_flat_back", "hat_bowler"];
  const men: [string, string, string][] = [["A", pick(["cap_flat", "shirt_rolled", "braces"], ["apron_long", "waistcoat", "apron_half", "overalls"], "b1"), "fasten.wrench.h27"], ["B", pick(["cap_flat", "waistcoat", "moustache"], ["jacket", "apron_long"], "b2"), "walk.loop"], ["C", pick(["apron_long"], hats, "b3"), "push.slide.h27"]];
  const list: CrowdWorker[] = crowd ? Array.from({ length: crowd }, (_, i) => { const u = Math.sin(i * 12.9898) * 43758.5453, v = u - Math.floor(u); return { w: { id: `bench.${i}`, state: "idle", op: null, transport: null }, pos: [((i % 12) - 5.5) * 1.15 + (v - .5) * .5, 0, -1 - Math.floor(i / 12) * 1.6 - v * .4], yaw: v * 6.28, flow: [1, 0], fixed: { clip: men[i % 3][2], phaseS: v * 3, body: c.lookOf(`bench.${i}`).body } } as CrowdWorker; }) : men.map(([m, id, clip], i) => ({ w: { id, state: "idle", op: null, transport: null }, pos: [X[m], 0, 0], yaw: HEAD[m], flow: [1, 0], fixed: { clip, phaseS: i * .4 + .2, body: c.lookOf(id).body } }) as CrowdWorker);
  await c.load(list.map((x) => x.w.id)); (c as any).fadeMs = 0; for (const w of (c as any).warmList) if (w.holder) w.holder.held = false; // the app releases each body after its warm-up
  for (let i = 0; i < 60; i++) { c.update(list, 0, "clip", 0, cam); await new Promise((r) => setTimeout(r, 30)); }
  const tex = Date.now(); while (Date.now() - tex < 4000) await new Promise((r) => setTimeout(r, 100));
  console.log("old men", JSON.stringify(list.slice(0, 3).map((x) => [x.w.id, (c.lookOf(x.w.id) as any).pieces, x.fixed!.body])), JSON.stringify({ near: c.stats.near, far: c.stats.far, bg: c.stats.background, pending: c.stats.backgroundPending, failed: c.stats.bodiesFailed, tris: c.stats.nearTriangles }));
  // their skin writes alpha 0 for the app's post pass (no ambient occlusion on skin); without that pass the colour would be lost
  const opaque = () => scene.traverse((o) => { const m = (o as THREE.Mesh).material as any; if (m && !Array.isArray(m) && m.outputNode) { m.outputNode = null; m.needsUpdate = true; } });
  return async (t) => { c.update(list, t * 1000, "clip", t, cam); opaque(); };
}
