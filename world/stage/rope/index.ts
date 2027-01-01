// "That summer they tied a car to a rope and pulled it slowly across the floor." The trial of summer 1913 as a picture of its own, in the hall of 1913: a staged picture like the gate and the table, not the simulation (docs/showpiece/script.md, row 6; D550 to D553).
//
// How the story calls it: `open(assetUrl)` gives an Aside (story/aside.ts): ready(pipe) some time before; picture(pipe, camera, s, dt) for every picture from s = 0 on; leave(pipe) when it is over.
// It is a function of s alone: where everything is stands in place.ts. The men's bodies follow from picture to picture; when s jumps they are worked out anew from WARM seconds before.
import * as THREE from "three/webgpu";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { createModule as makeCars } from "../cars/index";
import type { StageContext, StageModule } from "../contract";
import type { Pipeline } from "../core/pipeline";
import { createHall } from "../hall/index";
import { fitted } from "../magneto/wheel";
import { SHADOW_LAYER } from "../core/pool";
import { Crowd } from "../men/crowd";
import type { CrowdTextures } from "../men/crowdMaterial";
import { createModule as makeMen } from "../men/index";
import { looksFor } from "../men/looks";
import { loadCrowdTextures } from "../men/textures";
import { gear, type Gear } from "./gear";
import { hands } from "./hands";
import { carZ, crankTurn, drumTurn, frameAt, REST, SECONDS, WARM } from "./place";
import { eyeAt, type View } from "./view";

export { SECONDS };
/** Longest step in which the men are led (s). */
const STEP = 1 / 30;
/** Places in the crowd's lists; seven men are here. */
const MOST = 24;
type Look = { at: [number, number, number]; yaw: number; pitch: number; fov: number };
export class Rope {
  readonly scene = new THREE.Scene(); private hall!: ReturnType<typeof createHall>; private maps: CrowdTextures | null = null;
  /** The crowd of the men module, loaded as it does it, but its maps are ours to give back: 130 MB or so that the hall's own crowd has a second time. */
  readonly men = makeMen(async (c) => { const file = c.assetUrl("stage/men/crowd.bin"), h = await Crowd.header(file), names = (k: string): string[] => h.parts.filter((p) => p.kind === k).map((p) => p.name.replace(/^head_/, "")); this.maps = await loadCrowdTextures((n) => c.assetUrl(`stage/men/${n}`), names("outfit"), names("head"), ["neutral"]); return Crowd.load(file, this.maps, looksFor, MOST, SHADOW_LAYER, !(c.renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend); }); private readonly cars = makeCars(); private gear!: Gear; private last = NaN;
  /** What the pipeline knows of the men of a place, for their outlines (pipeline.ts, meet): ours while we are shown. */
  private marks: { men: unknown; mask: THREE.Object3D | null } | null = null; private theirs: { men: unknown; mask: THREE.Object3D | null } | null = null;
  private constructor(readonly view: View) { this.scene.name = "rope"; }
  static async open(url: (p: string) => string, pipe: Pipeline, view: View): Promise<Rope> {
    const r = new Rope(view), s = r.scene; s.background = new THREE.Color(0.5, 0.56, 0.62); for (const o of [pipe.sunLight, pipe.sunLight.target]) s.children.push(o); // not add(): the sun stays the child of its own scene (magneto/index.ts)
    const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), ktx = new KTX2Loader().setTranscoderPath(url("basis/")).detectSupport(pipe.renderer as never), cache = new Map<string, Promise<THREE.Group>>(); gltf.setKTX2Loader(ktx);
    const ctx: StageContext = { renderer: pipe.renderer, scene: s, camera: pipe.camera, tier: pipe.o.tier, sun: pipe.sun, assetUrl: url, gap: (m) => console.warn(m), loadGlb: (p) => { let g = cache.get(p); if (!g) cache.set(p, (g = gltf.loadAsync(url(p)).then((x) => x.scene as unknown as THREE.Group))); return g; } };
    r.hall = createHall(); await r.hall.init(ctx); await Promise.all([r.men.init(ctx), r.cars.init(ctx), gear(url).then((g) => { r.gear = g; s.add(g.group); })]); ktx.dispose();
    for (const m of [r.hall, r.men, r.cars] as StageModule[]) m.setYear("1913"); r.scene.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m && !Array.isArray(m)) m.shadowSide = THREE.DoubleSide; }); return r;
  }
  look(s: number, aspect: number): Look { const e = eyeAt(this.view, s); return { ...e, fov: fitted(e.fov, aspect) }; }
  /** Everything at second s, the camera set to its place already. */
  show(s: number): void {
    if (!(s >= this.last - 1e-6 && s - this.last < 0.5)) { this.men.setYear("1913"); this.cars.setYear("1913"); this.last = s - WARM; this.lead(this.last, 0); }
    if (s > this.last) { const n = Math.ceil((s - this.last) / STEP - 1e-6), a = this.last, d = (s - a) / n; for (let i = 1; i <= n; i++) this.lead(a + d * i, d); } else this.lead(s, 0);
    this.last = s; this.gear.set(carZ(s), drumTurn(s), crankTurn(s)); this.hall.update({ year: "1913" } as never);
  }
  private lead(s: number, dt: number): void { const f = frameAt(s, dt); this.men.update(f); hands(this.men.dev, f, s); this.cars.update(f); }
  hide(): void { this.last = NaN; }
  /** The pipeline draws the outlines of our men instead of those of the hall, and back again. */
  mark(pipe: Pipeline, on: boolean): void {
    const p = pipe as unknown as { men: unknown; mask: THREE.Object3D | null; scene: THREE.Scene; meet(): void };
    if (on) { if (this.theirs || p.men === undefined && !this.marks) { if (this.theirs) return; } this.theirs = { men: p.men, mask: p.mask }; if (p.mask) p.mask.visible = false; if (this.marks) { p.men = this.marks.men; p.mask = this.marks.mask; } else { const was = p.scene; p.scene = this.scene; p.mask = null; p.meet(); p.scene = was; this.marks = { men: p.men, mask: p.mask }; } }
    else if (this.theirs) { if (p.mask) p.mask.visible = false; p.men = this.theirs.men; p.mask = this.theirs.mask; this.theirs = null; }
  }
  readonly all = (): (() => void) => { const was: [THREE.Object3D, boolean, boolean][] = []; this.scene.traverse((o) => { if ((o as THREE.DirectionalLight).isLight || /1914/.test(o.name)) return; was.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; }); return () => { for (const [o, v, f] of was) { o.visible = v; o.frustumCulled = f; } }; };
  dispose(): void { const mask = this.marks?.mask; mask?.removeFromParent(); this.hall.dispose(); this.men.dispose(); for (const m of Object.values(this.maps ?? {})) m.dispose(); (this.men.dev.crowd as unknown as { palTex: THREE.Texture | null }).palTex?.dispose(); this.cars.dispose(); this.gear.group.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose(); }); this.scene.children.length = 0; }
}

/** Written out here as story/aside.ts has it, so that this folder needs nothing of the story. */
export interface Aside { ready(pipe: Pipeline): Promise<void>; picture(pipe: Pipeline, camera: THREE.PerspectiveCamera, s: number, dt: number): void; leave(pipe: Pipeline): void }
export interface RopeAside extends Aside { readonly rope: Rope | null }
export const open = async (url: (p: string) => string, view: View = "along"): Promise<RopeAside> => {
  let rope: Rope | null = null, going: Promise<void> | null = null, was: THREE.Scene | null = null, fov = 0, haze = true;
  const look = (camera: THREE.PerspectiveCamera, v: Look): void => { camera.position.set(...v.at); camera.rotation.set(v.pitch, v.yaw, 0, "YXZ"); camera.fov = v.fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); };
  /** One picture of it at the first second, and at once the place before it again, so that nobody sees it. */
  const once = (r: Rope, pipe: Pipeline): Promise<unknown> => {
    if (pipe.scene === r.scene) return Promise.resolve(); const c = pipe.camera, back = pipe.scene, at = c.position.clone(), turn = c.rotation.clone(), f = c.fov;
    look(c, r.look(0, c.aspect)); r.show(0); r.mark(pipe, true); pipe.enter(r.scene); pipe.render(0, true); r.hide(); r.mark(pipe, false);
    c.position.copy(at); c.rotation.copy(turn); c.fov = f; c.updateProjectionMatrix(); c.updateMatrixWorld(true); pipe.enter(back); pipe.render(0, true);
    return (pipe.renderer.backend as unknown as { device?: GPUDevice }).device?.queue.onSubmittedWorkDone() ?? Promise.resolve();
  };
  return {
    get rope() { return rope; },
    ready: (pipe) => (going ??= Rope.open(url, pipe, view).then(async (r) => { r.mark(pipe, true); r.mark(pipe, false); await pipe.prepare(r.scene, r.all); await once(r, pipe); rope = r; }).catch((e) => { going = null; throw e; })),
    picture(pipe, camera, s, dt) {
      if (!rope) return; const q = Math.min(s, SECONDS + REST), first = pipe.scene !== rope.scene; if (first) { was = pipe.scene; fov = camera.fov; rope.hide(); rope.mark(pipe, true); pipe.enter(rope.scene); haze = pipe.on.shafts; pipe.on.shafts = false; /* looked at along the sunbeams the haze paled the men and gave them a second edge (F247, D672): this staged picture goes without it (D683) */ }
      look(camera, rope.look(q, camera.aspect)); rope.show(q); if (first) pipe.cut(); pipe.render(dt);
    },
    leave(pipe) { rope?.mark(pipe, false); if (was) { pipe.on.shafts = haze; pipe.enter(was); pipe.camera.fov = fov; pipe.camera.updateProjectionMatrix(); was = null; } rope?.dispose(); rope = going = null; },
  };
};
