// The rope trial alone, through the page's own pipeline: for dev/shot.ts and for looking at it (?view=along|drum|under|wheel, ?still=1).
import * as THREE from "three/webgpu";
import { makeSun, Pipeline } from "../core/pipeline";
import { open, SECONDS } from "./index";
import type { View } from "./view";
const q = new URLSearchParams(location.search), url = (p: string): string => `/files/${p}`, camera = new THREE.PerspectiveCamera(40, 1, 0.08, 420);
const hall = new THREE.Scene(); // stands for the hall: the page enters the scene from there, and there the sun has thrown shadows before
const floor = new THREE.Mesh(new THREE.BoxGeometry(6, 0.1, 6), new THREE.MeshStandardNodeMaterial()); floor.position.set(247, 0, -100); floor.receiveShadow = floor.castShadow = true; hall.add(floor); camera.position.set(247, 3, -94); camera.lookAt(247, 0, -100);
const pipe = new Pipeline(hall, camera, makeSun("1913"), { tier: (q.get("tier") ?? "high") as never, post: q.get("post") !== "0" }, q.get("renderer") === "webgl2"); await pipe.init(); document.body.appendChild(pipe.renderer.domElement);
const size = (): void => { const w = Number(q.get("w") ?? innerWidth), h = Number(q.get("h") ?? innerHeight); (pipe as any).resize(w, h, Number(q.get("dpr") ?? 1)); camera.aspect = w / h; camera.updateProjectionMatrix(); }; size(); pipe.render(1 / 60);
const t0 = performance.now(), aside = await open(url, (q.get("view") ?? undefined) as View | undefined); await aside.ready(pipe); const loaded = performance.now() - t0;
const picture = (s: number, dt: number): void => aside.picture(pipe, camera, s, dt), done = (): Promise<unknown> => (pipe.renderer.backend as any).device?.queue.onSubmittedWorkDone(); picture(0, 0);
(window as any).__rope = { aside, pipe, camera, picture, done, SECONDS, loaded, ready: true };
if (!q.has("still")) { let was = performance.now(); const from = was; pipe.renderer.setAnimationLoop(() => { const now = performance.now(); picture(((now - from) / 1000) % (SECONDS + 1), (now - was) / 1000); was = now; }); addEventListener("resize", size); }
