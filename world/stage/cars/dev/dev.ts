// Bench for the cars module: one bay with a window wall, a low sun, a floor. Not part of the viewer.
//   /cars/dev/index.html?...   window.__bench: { show(frame), look(...), step(n) }
import * as THREE from "three/webgpu";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import type { StageContext, StageFrame, Year } from "../../contract";
import { createModule } from "../index";

const q = new URLSearchParams(location.search);
const renderer = new THREE.WebGPURenderer({ antialias: true, forceWebGL: q.get("renderer") === "webgl2" });
await renderer.init();
document.body.append(renderer.domElement);
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = Number(q.get("ev") ?? 1.05);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.03, 200);

// the room as a reflection: tall sash to the east, pale soffit, dark west side, floor with a sun patch
const room = new THREE.Scene(); room.background = new THREE.Color(0.012, 0.011, 0.01);
const card = (w: number, h: number, c: [number, number, number], x: number, y: number, z: number, ry = 0, rx = 0) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(...c), side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); room.add(m);
};
card(60, 60, [0.16, 0.13, 0.1], 0, -1.2, 0, 0, Math.PI / 2); card(60, 60, [0.34, 0.33, 0.31], 0, 3.0, 0, 0, Math.PI / 2);
for (let b = -4; b <= 4; b++) for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) card(0.78, 0.62, [6.2, 7.0, 8.2], 7, 0.0 + j * 0.68, b * 6.1 + (i - 2.5) * 0.85, Math.PI / 2);
card(60, 3.4, [0.1, 0.095, 0.09], -14, 0.6, 0, Math.PI / 2);
for (let b = -4; b <= 4; b++) card(0.6, 4, [0.28, 0.27, 0.25], -6, 0.8, b * 6.1, Math.PI / 2);
card(2.2, 1.3, [2.6, 2.1, 1.6], 2.6, -1.19, -1, 0, Math.PI / 2);
const pm = new THREE.PMREMGenerator(renderer); await pm.compileEquirectangularShader?.();
scene.environment = pm.fromScene(room, 0, 0.1, 60).texture; scene.environmentIntensity = Number(q.get("env") ?? 1);
scene.background = new THREE.Color(0.1, 0.098, 0.095);
const sun = new THREE.DirectionalLight(new THREE.Color(1, 0.86, 0.68), Number(q.get("sun") ?? 7));
const dir = new THREE.Vector3(Number(q.get("sx") ?? 0.72), Number(q.get("sy") ?? 0.52), Number(q.get("sz") ?? 0.46)).normalize();
sun.position.copy(dir).multiplyScalar(20); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 40 }); sun.shadow.bias = -0.0002; sun.shadow.normalBias = 0.006;
scene.add(sun, sun.target);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2), new THREE.MeshStandardNodeMaterial({ color: new THREE.Color(0.17, 0.16, 0.145), roughness: 0.75 })); floor.receiveShadow = true; scene.add(floor);

const url = (p: string) => new URL(`/files/${p.replace(/^\/?(assets\/)?/, "")}`, location.origin).href;
const gltf = new GLTFLoader(); gltf.setMeshoptDecoder(MeshoptDecoder); gltf.setKTX2Loader(new KTX2Loader().setTranscoderPath(url("basis/")).detectSupport(renderer as never));
const gaps: string[] = [];
const ctx: StageContext = { renderer, scene, camera, tier: (q.get("tier") ?? "high") as never, sun: { direction: dir, colour: sun.color, intensity: sun.intensity, hour: 8.5 }, assetUrl: url, loadGlb: async (p) => (await gltf.loadAsync(url(p))).scene as unknown as THREE.Group, gap: (m) => void gaps.push(m) };
const mod = createModule(); await mod.init(ctx);
let year: Year = "1914"; mod.setYear(year);
const base: StageFrame = { year, t: 0, speed: 1, paused: false, dt: 1 / 60, men: [], cars: [], trucks: [], piles: [], chains: [], events: [], finished: 0 };
let frame = base;
(window as unknown as Record<string, unknown>).__bench = {
  gaps, THREE, scene, mod, renderer,
  show(f: Partial<StageFrame>) { frame = { ...base, ...f }; if (frame.year !== year) mod.setYear((year = frame.year)); },
  look(e: number[], t: number[], fov = 40) { camera.position.set(e[0], e[1], e[2]); camera.lookAt(t[0], t[1], t[2]); camera.fov = fov; camera.updateProjectionMatrix(); sun.target.position.set(t[0], 0, t[2]); sun.target.updateMatrixWorld(); sun.position.copy(dir).multiplyScalar(20).add(sun.target.position); },
  async step(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) { camera.updateMatrixWorld(); frame = { ...frame, t: frame.t + dt * 1000, dt }; mod.update(frame); renderer.render(scene, camera); } await (renderer.backend as unknown as { device?: GPUDevice }).device?.queue.onSubmittedWorkDone(); return { draws: renderer.info.render.drawCalls, tris: renderer.info.render.triangles, gaps }; },
};
