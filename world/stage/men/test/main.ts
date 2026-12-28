// Neutral scene: grey floor and wall, one hard key light, soft fill. ?who=new|old, driven by tools/men_shot.ts.
import * as THREE from "three/webgpu";
addEventListener("unhandledrejection", () => ((window as any).__menError = true));
import { castOf } from "../cast";
import { CLIPS, type ClipName } from "../clipdata";
import { lodAt } from "../crowd";
import { faceOf } from "../face";
import { loadCrowd, TOOLS, wardrobeOf } from "../index";
import { wheelScene } from "./wheel";

const q = new URLSearchParams(location.search), W = Number(q.get("w") ?? 1600), H = Number(q.get("h") ?? 1000);
const renderer = new THREE.WebGPURenderer({ antialias: q.get("aa") !== "0", alpha: false, trackTimestamp: q.get("ts") !== "0", forceWebGL: q.get("gl") === "1" }); renderer.setPixelRatio(Number(q.get("ss") ?? 1)); renderer.setSize(W, H); renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = Number(q.get("exp") ?? 1.15); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; document.body.appendChild(renderer.domElement); await renderer.init();
const scene = new THREE.Scene(); scene.background = new THREE.Color(.20, .205, .21); const cam = new THREE.PerspectiveCamera(30, W / H, .05, 200);
// fill: a dim room with one large bright window side
const room = new THREE.Scene(); const box = (s: number[], p: number[], c: number[], i = 1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...(s as [number, number, number])), new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide })); (m.material as THREE.MeshBasicNodeMaterial).color.setRGB(c[0] * i, c[1] * i, c[2] * i); m.position.set(...(p as [number, number, number])); room.add(m); };
box([20, 10, 20], [0, 4, 0], [.20, .195, .185]); box([.1, 5, 10], [-9.5, 5, 1], [1, 1.02, 1.06], 3.2); box([8, .1, 8], [0, 8.8, 0], [1, 1, 1], .9); box([19, .1, 19], [0, -.9, 0], [.14, .125, .11]);
const pm = new THREE.PMREMGenerator(renderer); scene.environment = (await (pm as any).fromSceneAsync(room, .02)).texture; scene.environmentIntensity = Number(q.get("fill") ?? .5);
const key = new THREE.DirectionalLight(new THREE.Color(1, .95, .87), Number(q.get("key") ?? 5.6)); key.position.set(-3.2, 5.2, 4.0); key.castShadow = q.get("shadow") !== "0"; key.shadow.mapSize.set(4096, 4096); const sr = 7; Object.assign(key.shadow.camera, { left: -sr, right: sr, top: sr, bottom: -sr, near: .5, far: 60 }); key.shadow.camera.updateProjectionMatrix(); key.shadow.normalBias = .006; key.shadow.bias = -.0002; key.shadow.radius = 2; scene.add(key, key.target);
const std = (c: number, r = .9, m = 0) => new THREE.MeshStandardNodeMaterial({ color: c, roughness: r, metalness: m }); const add = (g: THREE.BufferGeometry, mt: THREE.Material, p: number[], ry = 0, rx = 0, rz = 0, to: THREE.Object3D = scene) => { const m = new THREE.Mesh(g, mt); m.position.set(p[0], p[1], p[2]); m.rotation.set(rx, ry, rz); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
add(new THREE.PlaneGeometry(60, 60), std(0x6d675f), [0, 0, 0], 0, -Math.PI / 2);
// ?row=<list of number:clip:heading, or names outfit/head/clip>; one man per entry, 1.15 m apart. ?lod=n forces a level.
const crowd = await loadCrowd((p) => `/@fs${q.get("root")}/assets/${p}`, 1, q.get("gl") === "1"), w = wardrobeOf(crowd), outs = crowd.parts.map((p, i) => [p, i] as const).filter(([p]) => p.kind === "outfit"), heads = crowd.parts.map((p, i) => [p, i] as const).filter(([p]) => p.kind === "head"); scene.add(crowd.group);
crowd.group.children[1].layers.set(0); (crowd.group.children[1] as any).material.colorWrite = false; (crowd.group.children[1] as any).material.depthWrite = false;
const api: any = { ready: false, THREE, scene, renderer, key, crowd };
interface One { n: number; o: number; h: number; clip: ClipName; heading: number; x: number; z: number; slot: number; tints: any; scale: number }
const list: One[] = []; const gap = Number(q.get("gap") ?? 1.15), force = q.get("lod");
const spec = (q.get("row") ?? "0,1,2,3,4,5,6,7,8,9").split(",");
spec.forEach((s, i) => {
  const [who, clip = "stand_rest", head = ".3"] = s.split(":"), [a, b] = who.split("/"), n = Number.isNaN(Number(a)) ? i * 5 + 3 : Number(a), c = castOf(n, w); let o = c.outfit, h = c.head;
  if (Number.isNaN(Number(a))) { o = outs.findIndex(([p]) => p.name === a); h = heads.findIndex(([p]) => p.name === "head_" + b); let m = n; const same = (x: any) => x.outfit === o; for (let k = 0; k < 400; k++) { const y = castOf(k * 7 + i, w); if (same(y)) { m = k * 7 + i; c.tints = y.tints; break; } } void m; const t = w.heads[h].tone; c.tints[3] = [...t.map((x, j) => x / [.45, .275, .195][j]), 1]; }
  list.push({ n, o, h, clip: clip as ClipName, heading: Number(head), x: (i - (spec.length - 1) / 2) * gap, z: 0, slot: -1, tints: c.tints, scale: Number.isNaN(Number(a)) ? 1 : c.scale });
});
const face = new Float32Array(12);
api.face = null; api.tris = () => crowd.triangles;
const frame = async (t: number, _dt: number) => { crowd.begin(); for (const m of list) { const p = outs[m.o][0], d = Math.hypot(m.x - cam.position.x, 1.2 - cam.position.y, m.z - cam.position.z), l = force ? Number(force) : lodAt(d), ph = t / CLIPS[m.clip].seconds + m.n * .137, slot = crowd.put(p.body, outs[m.o][1], { x: m.x, y: 0, z: m.z, heading: m.heading, scale: m.scale, lx: 0, lz: 0 }, [{ clip: m.clip, phase: ph, w: 1 }], api.face ?? faceOf(m.n, t, m.clip, face), m.tints, l < 3); for (const k of [outs[m.o][1], heads[m.h][1]]) { crowd.draw(k, l, slot, m.slot < 0 ? slot : m.slot); crowd.draw(k, 1, slot, slot, true); } const tl = TOOLS[m.clip] ? crowd.parts.findIndex((q) => q.name === (TOOLS[m.clip] === "rag" ? `rag_${p.body}` : TOOLS[m.clip])) : -1; if (tl >= 0) crowd.draw(tl, l, slot, slot); m.slot = slot; } crowd.end(); };
let last = 0;
api.shot = async (t: number, eye: number[], at: number[], fov: number) => { cam.fov = fov; cam.position.set(...(eye as [number, number, number])); cam.lookAt(...(at as [number, number, number])); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); for (let i = 0; i < 1; i++) await frame(t, t - last); last = t; await (renderer as any).renderAsync(scene, cam); };
// GPU cost by throughput: frames back to back keep the GPU at full clock; the best of several bursts is the least disturbed
api.thru = async (n: number, bursts = 6) => { const dev = (renderer as any).backend.device as GPUDevice, o: number[] = [], cpu: number[] = []; for (let b = 0; b < bursts; b++) { await dev.queue.onSubmittedWorkDone(); const t0 = performance.now(); for (let i = 0; i < n; i++) renderer.render(scene, cam); const t1 = performance.now(); await dev.queue.onSubmittedWorkDone(); o.push((performance.now() - t0) / n); cpu.push((t1 - t0) / n); } let up = performance.now(); for (let i = 0; i < 60; i++) await frame(i / 60, 1 / 60); up = (performance.now() - up) / 60; o.sort((a, b) => a - b); return { best: +o[0].toFixed(2), mid: +o[o.length >> 1].toFixed(2), encodeCpu: +Math.min(...cpu).toFixed(2), poseCpu: +up.toFixed(2), menTris: api.tris?.() }; };
api.gpu = async (n: number) => { const o: number[] = []; for (let i = 0; i < n; i++) { await frame(i / 60, 1 / 60); await (renderer as any).renderAsync(scene, cam); const v = await renderer.resolveTimestampsAsync(THREE.TimestampQuery.RENDER); if (v) o.push(v as number); } o.sort((a, b) => a - b); return { p25: +o[o.length >> 2].toFixed(2), menTris: api.tris?.(), median: o[o.length >> 1], min: o[0], n: o.length, info: { tris: renderer.info.render.triangles, calls: renderer.info.render.drawCalls } }; };
if (q.has("wheel")) {   // one man and one wheel instead of the row
  crowd.group.visible = false; const job = await wheelScene(scene, cam, renderer, (p) => `/@fs${q.get("root")}/assets/${p}`, q.get("wheel")!, q.get("at") ?? "fr"); api.job = job;
  api.shot = async (t: number, eye: number[], at: number[], fov: number) => { cam.fov = fov; cam.position.set(...(eye as [number, number, number])); cam.lookAt(...(at as [number, number, number])); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); api.now = job.frame(t); await (renderer as any).renderAsync(scene, cam); };
}
await api.shot(0, [0, 1.4, 6], [0, .95, 0], 30); api.ready = true; (window as any).__men = api;
