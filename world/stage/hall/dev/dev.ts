// The hall alone, with a stand-in for the core's sun and tone mapping. Query:
// year, pose=x,y,z,yaw,pitch (metres, degrees), fov, ev (stops), ao=0|1, sun=0|1, only=ambient
import * as THREE from "three/webgpu";
import * as TSL from "three/tsl";
import { ao } from "three/examples/jsm/tsl/display/GTAONode.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { createHall } from "../index";
import type { StageContext, Year } from "../../contract";
import { sunDirectionWorld, sunPosition, dayOfYear } from "../../../src/lighting/sun";

const { pass, mrt, output, normalView, renderOutput } = TSL as any;
const q = new URLSearchParams(location.search);
const year = (q.get("year") ?? "1914") as Year;
const W = Number(q.get("w") ?? 1600), H = Number(q.get("h") ?? 900);
const renderer = new THREE.WebGPURenderer({ antialias: false, forceWebGL: q.get("gl") === "1", trackTimestamp: q.get("time") === "1" });
renderer.setSize(W, H); renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 2 ** Number(q.get("ev") ?? 1.6);
document.body.append(renderer.domElement);
await renderer.init();
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(Number(q.get("fov") ?? 65), W / H, 0.05, 1200);
const [x, y, z, yaw, pitch] = (q.get("pose") ?? "234.06,1.66,-101.6,-90,0").split(",").map(Number);
camera.position.set(x, y, z); camera.rotation.order = "YXZ"; camera.rotation.set((pitch * Math.PI) / 180, (yaw * Math.PI) / 180, 0);
camera.updateMatrixWorld(true);
const dir = new THREE.Vector3(...sunDirectionWorld(sunPosition({ dayOfYear: dayOfYear(year === "1913" ? "1913-09-15" : "1914-04-15"), solarHour: 8.5 })));
const sun = new THREE.DirectionalLight(new THREE.Color(1.17, 0.97, 0.72), 7.0);
const f = new THREE.Vector3(-Math.sin(camera.rotation.y), 0, -Math.cos(camera.rotation.y));
const c = camera.position.clone().addScaledVector(f, 9); c.y = 1.5; c.x = Math.max(c.x, 240);
sun.position.copy(c).addScaledVector(dir, 60); sun.target.position.copy(c);
sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); const s = Number(q.get("sbox") ?? 15);
Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 120 }); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.012;
if (q.get("sun") !== "0") scene.add(sun, sun.target);
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const gaps: string[] = [];
const ctx: StageContext = {
  renderer, scene, camera, tier: (q.get("tier") ?? "high") as "high", sun: { direction: dir, colour: sun.color, intensity: 7, hour: 8.5 },
  assetUrl: (p) => `/files/${p}`, loadGlb: async (p) => (await loader.loadAsync(`/files/${p}`)).scene as unknown as THREE.Group, gap: (m) => { gaps.push(m); console.log("gap", m); },
};
const hall = createHall();
const w = window as any;
try {
  const t0 = performance.now(); await hall.init(ctx); hall.setYear(year); console.log("init ms", Math.round(performance.now() - t0));
  let render = () => { renderer.render(scene, camera); };
  if (q.get("ao") !== "0") {
    const sp = pass(scene, camera, { samples: 4 }); sp.setMRT(mrt({ output, normal: normalView }));
    const a = ao(sp.getTextureNode("depth"), sp.getTextureNode("normal"), camera) as any; a.resolutionScale = 0.5; a.radius.value = 0.5; a.thickness.value = 0.6;
    const pipe = new (THREE as any).RenderPipeline(renderer); pipe.outputColorTransform = false;
    pipe.outputNode = renderOutput(sp.getTextureNode("output").mul(a.getTextureNode().r.mul(0.7).add(0.3)));
    render = () => pipe.render();
  }
  const frames = Number(q.get("frames") ?? 4);
  await renderer.compileAsync(scene, camera);
  for (let i = 0; i < frames; i++) { render(); await new Promise((r) => requestAnimationFrame(r)); }
  if (q.get("time") === "1") {
    const dt: number[] = [];
    for (let i = 0; i < 90; i++) { render(); const g = await renderer.resolveTimestampsAsync(THREE.TimestampQuery.RENDER); if (i > 20 && g) dt.push(g); await new Promise((r) => requestAnimationFrame(r)); }
    dt.sort((p, r) => p - r); w.__gpu = dt[dt.length >> 1];
  }
  w.__info = { ...hall.stats(), calls: renderer.info.render.drawCalls, triangles: renderer.info.render.triangles, mem: (renderer.info as any).memory, gpu: w.__gpu, gaps, backend: (renderer.backend as any).isWebGPUBackend ? "webgpu" : "webgl2" };
} catch (e) { w.__error = String((e as Error).stack ?? e); console.error(e); }
w.__ready = true;
