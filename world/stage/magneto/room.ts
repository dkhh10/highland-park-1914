// Daylight and what stands round the line: its own rails, floor, wall with windows, columns. The bay's wall and its distance are estimates (facts_magneto.md).
import * as THREE from "three/webgpu";
import { Many, material, pieces } from "./assets";
import type { Shop } from "./jobs";
import { UPPER, type State } from "./plan";

export async function room(scene: THREE.Scene, renderer: THREE.WebGPURenderer, url: (p: string) => string, state: State, shop: Shop): Promise<void> {
  const mid = shop.x[3], add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx = 0): THREE.Mesh => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.x = rx; o.receiveShadow = true; o.castShadow = rx === 0; scene.add(o); return o; };
  const put = async (path: string, at: [number, number, number, number][], skip?: RegExp): Promise<void> => { const m = new Many(scene, await pieces(url, path, skip), at.length); m.begin(); for (const a of at) m.add(...a); m.end(); };
  const plane = (w: number, h: number): THREE.PlaneGeometry => { const g = new THREE.PlaneGeometry(w, h), u = g.getAttribute("uv"); for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * w, u.getY(i) * h); return g; };
  scene.background = new THREE.Color(0.55, 0.56, 0.56); scene.fog = new THREE.Fog(new THREE.Color(0.42, 0.42, 0.41), 9, 34);
  add(plane(40, 24), await material(url, "mat.env.wood_plank"), mid, 0, 0, -Math.PI / 2);
  const span = 6.096, back = -5.2, xs = [-2, -1, 0, 1].map((i) => mid + i * span + 0.9);
  // wall: brick to the sill, sash above
  for (const x of xs) { add(new THREE.BoxGeometry(span, 1.05, 0.35), await wall(url, span, 1.05), x + span / 2, 0.525, back - 0.1); add(new THREE.BoxGeometry(span, 1.4, 0.35), await wall(url, span, 1.4), x + span / 2, 4.4, back - 0.1); add(new THREE.BoxGeometry(1.15, 2.7, 0.4), await wall(url, 1.15, 2.7), x, 2.4, back - 0.1); }
  await put("env/env.wall.sash.16x8_5.glb", xs.map((x) => [x + 0.61, 1.06, back - 0.1, 0]), /glass/);
  const sky = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(1.5, 1.55, 1.6), fog: false }); const s = new THREE.Mesh(new THREE.PlaneGeometry(40, 5), sky); s.position.set(mid, 2.4, back - 1.2); scene.add(s);
  await put("env/env.shop.column.glb", [-1, 0, 1].map((i) => [mid + i * span + 0.9, 0, -2.9, 0])); await put("mach/mach.shafting.line_shaft.20ft.glb", [-2, -1, 0, 1].map((i) => [mid + i * span, 0.7, -3.2, 0]));
  await put("prop/prop.bench.work.glb", [-1.6, 0.5, 2.6, 4.7].map((d) => [mid + d - 1.2, 0, -2.5, 0]));
  if (state === "A") { const bay = 1.115; await put("mach/mach.magneto.slide_a.bay.glb", Array.from({ length: 11 }, (_, i) => [mid + (i - 5) * bay, 0, 0, Math.PI])); }
  else { const from = Math.floor((mid - 7) / 1.524); await put("mach/mach.magneto.line_b.bay.glb", Array.from({ length: 11 }, (_, i) => [(from + i) * 1.524, 0, 0, 0])); await put("mach/mach.magneto.line_b.ledge.glb", shop.x.map((x, k) => [x, UPPER, 0, shop.facing(k) > 0 ? 0 : Math.PI])); }
  // light: high windows on the visitor's left and overhead (north light of the saw-tooth roof), a low share of sun
  const box = new THREE.Scene(), slab = (sx: number, sy: number, sz: number, x: number, y: number, z: number, c: [number, number, number]): void => { const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); m.color.setRGB(...c); const o = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); o.position.set(x, y, z); box.add(o); };
  slab(24, 9, 16, 0, 3.6, 0, [0.16, 0.155, 0.145]); slab(23, 0.1, 15, 0, -0.85, 0, [0.12, 0.1, 0.08]); for (const z of [-5, -1, 3]) slab(20, 0.1, 1.3, 0, 7.6, z, [6, 6.2, 6.5]); slab(20, 2.4, 0.1, 0, 2, -7.6, [2.6, 2.75, 2.95]); slab(0.1, 3, 10, -11.6, 3, 0, [2.2, 2.3, 2.4]);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = (await (pm as any).fromSceneAsync(box, 0.015)).texture; scene.environmentIntensity = 0.7;
  const sun = new THREE.DirectionalLight(new THREE.Color(1, 0.96, 0.86), 6.5); sun.position.set(mid - 3.4, 5.6, 1.2); sun.target.position.set(mid, 0.8, 0); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -4.2, right: 4.2, top: 2.6, bottom: -2.6, near: 1, far: 14 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = 0.004; sun.shadow.bias = -0.0002; sun.shadow.radius = 3; scene.add(sun, sun.target);
}
const walls = new Map<string, Promise<THREE.Material>>();
function wall(url: (p: string) => string, w: number, h: number): Promise<THREE.Material> { const id = `${w} ${h}`; let m = walls.get(id); if (!m) walls.set(id, (m = material(url, "mat.env.brick").then((b) => { const c = (b as THREE.MeshStandardNodeMaterial).clone(); c.color.setRGB(0.62, 0.66, 0.68); for (const k of ["map", "normalMap", "roughnessMap", "metalnessMap"] as const) { const t = c[k]!.clone(); t.repeat.set(w / 1.6, h / 1.6); t.needsUpdate = true; c[k] = t; } return c; }))); return m; }
