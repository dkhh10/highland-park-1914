// ?wheel=<name of a man>[&at=fl]: one man puts one wheel on, through the real module; feet, part and phases come from world/stage/handling.ts.
import * as THREE from "three/webgpu";
import type { Handling, ManPose, StageFrame } from "../../contract";
import { footing, holding, hubOf, ROLL, rollWay, STEPS, WHEEL, workPoint, type Job } from "../../handling";
import { createModule } from "../index";

export interface Moment { phase: Handling["phase"]; u: number; ms: number }
/** Phase at t seconds; the rolling takes as long as its way needs. */
export function moment(t: number, job: Job): Moment { const s = STEPS.wheel.map((q) => ({ phase: q.phase, s: q.phase === "roll" ? rollWay(job) / ROLL : q.s })); for (const q of s) { if (t < q.s) return { phase: q.phase, u: t / q.s, ms: q.s * 1000 }; t -= q.s; } const e = s[s.length - 1]; return { phase: e.phase, u: 1, ms: e.s * 1000 }; }

export async function wheelScene(scene: THREE.Scene, camera: THREE.PerspectiveCamera, renderer: THREE.WebGPURenderer, assetUrl: (p: string) => string, id: string, at: string) {
  const car = { x: 0, y: 0.3295, z: 0, heading: Math.PI }, hub = hubOf(car, at), out = Math.sign(hub[0]), job: Job = { at, heading: car.heading, hub: { x: hub[0], z: hub[2] }, nut: { x: hub[0], z: hub[2] }, row: { x: hub[0] + out * 1.3, z: hub[2] - 1.9 } };
  const men = createModule(), black = new THREE.MeshStandardNodeMaterial({ color: 0x1b1b1d, roughness: 0.55 }), white = new THREE.MeshStandardNodeMaterial({ color: 0xb9b2a2, roughness: 0.8 });
  await men.init({ scene, camera, renderer, assetUrl, tier: "high", sun: { direction: new THREE.Vector3(0.7, 0.5, 0.5).normalize() }, gap() {} } as any);
  const crowd = scene.children[scene.children.length - 1]; crowd.children[1].layers.set(0); Object.assign((crowd.children[1] as any).material, { colorWrite: false, depthWrite: false });
  const make = () => { const g = new THREE.Group(), put = (q: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(q, m); o.castShadow = o.receiveShadow = true; g.add(o); }; put(new THREE.TorusGeometry(WHEEL.r - WHEEL.tyre / 2, WHEEL.tyre / 2, 20, 72).rotateY(Math.PI / 2), white); put(new THREE.TorusGeometry(WHEEL.r - WHEEL.tyre, 0.016, 10, 60).rotateY(Math.PI / 2), black); for (let i = 0; i < 12; i++) put(new THREE.CylinderGeometry(0.013, 0.016, 0.27, 8).translate(0, 0.165, 0).rotateX((i * Math.PI) / 6), black); put(new THREE.CylinderGeometry(0.055, 0.055, 0.13, 20).rotateZ(Math.PI / 2), black); return g; };
  const wheel = make(), row = [1, 2].map(make); scene.add(wheel, ...row); row.forEach((g, i) => { g.position.set(job.row.x + out * 0.145 * (i + 1), WHEEL.r, job.row.z); });
  const beam = (l: number, x: number, y: number, z: number, r: number, turn: boolean) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 14), black); if (turn) o.rotation.z = Math.PI / 2; o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; scene.add(o); };
  beam(1.36, 0, hub[1], hub[2], 0.024, true); beam(hub[1] - 0.05, hub[0] * 0.55, (hub[1] - 0.05) / 2, hub[2], 0.035, false); beam(hub[1] - 0.05, -hub[0] * 0.55, (hub[1] - 0.05) / 2, hub[2], 0.035, false);
  let last = -1, px = 0, pz = 0;
  return { job, hub, frame(t: number) {
    const m = moment(t, job), s = footing(job, m.phase, m.u), h = holding({ phase: m.phase, u: m.u, at }, s, car), dt = last < 0 || t < last ? 1 / 30 : t - last; wheel.position.set(h.x, h.y, h.z); wheel.rotation.y = h.yaw;
    const speed = last < 0 ? 0 : Math.hypot(s.x - px, s.z - pz) / dt; px = s.x; pz = s.z; last = t;
    const p: ManPose = { id, x: s.x, y: 0, z: s.z, heading: s.heading, action: "work", reach: "low", op: "chassis.B.op33", progress: 0.5, speed: m.phase === "roll" ? speed : 0, target: workPoint(h, m.phase), carrying: null, handling: { part: `wheel_${at[0]}`, at, slot: 0, crew: 1, phase: m.phase, u: m.u, ms: m.ms, carId: 1 } };
    men.update({ year: "1914", t: t * 1000, speed: 1, paused: false, dt, men: [p], cars: [car as any], trucks: [], piles: [], chains: [], events: [], finished: 0 } as StageFrame); return m;
  } };
}
