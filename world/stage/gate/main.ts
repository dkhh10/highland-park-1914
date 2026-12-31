// The scene at the gate alone, through the page's own pipeline: for tools/gate/shot.ts and for looking at it (?view=among, ?still=1).
import * as THREE from "three/webgpu";
import { makeSun, Pipeline } from "../core/pipeline";
import { openGate, SECONDS } from "./index";
import type { View } from "./place";
const q = new URLSearchParams(location.search), url = (p: string): string => `/files/${p}`, camera = new THREE.PerspectiveCamera(40, 1, 0.08, 420), t0 = performance.now(), gate = await openGate(url, (q.get("view") ?? "rail") as View), loaded = performance.now() - t0;
const hall = new THREE.Scene(); // stands for the hall: the page enters the scene from there
const pipe = new Pipeline(hall, camera, makeSun("1914"), { tier: (q.get("tier") ?? "high") as never, post: q.get("post") !== "0" }, q.get("renderer") === "webgl2"); await pipe.init(); document.body.appendChild(pipe.renderer.domElement);
const size = (): void => { const w = Number(q.get("w") ?? innerWidth), h = Number(q.get("h") ?? innerHeight); (pipe as any).resize(w, h, Number(q.get("dpr") ?? 1)); camera.aspect = w / h; camera.updateProjectionMatrix(); }; size(); pipe.render(1 / 60); await gate.ready(pipe); if (pipe.full) pipe.setQuality(1, 1, 1, 1); pipe.enter(gate.scene); pipe.cut();
const picture = (s: number, dt: number): void => { const v = gate.show(s, camera.aspect); camera.position.set(v.at[0], v.at[1], v.at[2]); camera.rotation.set(v.at[4], v.at[3], 0, "YXZ"); camera.fov = v.fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); pipe.render(dt); };
const done = (): Promise<unknown> => (pipe.renderer.backend as any).device?.queue.onSubmittedWorkDone();
(window as any).__gate = { gate, pipe, camera, picture, done, SECONDS, loaded, ready: true };
if (!q.has("still")) { let was = performance.now(); pipe.renderer.setAnimationLoop(() => { const now = performance.now(); picture(((now - t0) / 1000) % (SECONDS + 1), (now - was) / 1000); was = now; }); addEventListener("resize", size); }
