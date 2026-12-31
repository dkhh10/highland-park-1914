// "The next morning, ten thousand men stood at the gate." A scene in a place of its own: Manchester Avenue before dawn, 6 January 1914. What is known of it and what is estimated: place.ts; D513 to D517.
//
// How the story calls it: `open(assetUrl)` gives an Aside (story/aside.ts, D530): ready(pipe) some time before, behind a title or at a cut; picture(pipe, camera, s, dt) for every picture from s = 0 on;
// leave(pipe) when it is over. It is a function of s alone; no clock, no plant, no men of the hall are touched. It moves on to SECONDS; after that the eye stands and the men go on.
// A chunk of its own, 0.8 MB, and it uses head maps the page has already.
import * as THREE from "three/webgpu";
import type { Pipeline } from "../core/pipeline";
import { fitted } from "../magneto/wheel";
import { along, towards, type Pose } from "../story/scene";
import { breath } from "./air";
import { uBefore, uMist, uTime, veil } from "./light";
import { Men } from "./men";
import { EYES, FAR_EAST, LIFT, MIST, SECONDS, type View } from "./place";
import { street } from "./street";

export { SECONDS };
export class Gate {
  readonly scene = new THREE.Scene(); private last = -1;
  constructor(readonly men: Men, readonly view: View) {
    this.scene.name = "gate"; this.scene.background = new THREE.Color(0.1, 0.13, 0.18); this.scene.add(street(true), men.group, breath(men.mouths));
  }
  /** Makes the shaders. */
  async ready(pipe: Pipeline): Promise<void> {
    if (pipe.full) this.scene.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m?.transparent) veil(m); });
    await pipe.prepare(this.scene, () => () => undefined);
  }
  /** The picture at second s: everything is set to it; gives place and look of the eye, and the height of the picture (degrees). */
  show(s: number, aspect = 1.6): { at: Pose; fov: number } {
    uBefore.value = this.last >= 0 && Math.abs(s - this.last) < 0.25 ? this.last + START : s + START; uTime.value = s + START; this.last = s; const q = THREE.MathUtils.smoothstep(s, LIFT.from, LIFT.by); uMist.value = MIST[0] * (MIST[1] / MIST[0]) ** q; const e = along(EYES[this.view], s), v = [e[0] + FAR_EAST, e[1], e[2]], to = [e[3] + FAR_EAST, e[4], e[5]]; return { at: towards(v, to), fov: fitted(e[6], aspect) };
  }
  hide(): void { this.last = -1; }
  dispose(): void { const seen = new Set<{ dispose(): void }>(); this.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) seen.add(m.geometry); if (m.material) seen.add(m.material as THREE.Material); }); this.men.skin?.dispose(); for (const t of this.men.maps) t.dispose(); for (const q of seen) q.dispose(); this.scene.clear(); }
}
/** The men have stood here since three o'clock: their movements are under way at second 0. */
const START = 40;
export async function openGate(url: (p: string) => string, view: View = "rail"): Promise<Gate> { return new Gate(await Men.load(url, view), view); }

/** Written out here as story/aside.ts has it, so that this folder needs nothing of the story but its marks. */
export interface Aside { ready(pipe: Pipeline): Promise<void>; picture(pipe: Pipeline, camera: THREE.PerspectiveCamera, s: number, dt: number): void; leave(pipe: Pipeline): void }
export const open = async (url: (p: string) => string, view: View = "rail"): Promise<Aside> => {
  let gate: Gate | null = null, going: Promise<void> | null = null, was: THREE.Scene | null = null, fov = 0, fine: [number, number, number, number] | null = null;
  const load = async (): Promise<Gate> => (gate ??= await openGate(url, view)); await load();
  const look = (camera: THREE.PerspectiveCamera, v: { at: Pose; fov: number }): void => { camera.position.set(v.at[0], v.at[1], v.at[2]); camera.rotation.set(v.at[4], v.at[3], 0, "YXZ"); camera.fov = v.fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); };
  /** One picture of it at the first second, and at once the place before it again, so that nobody sees it. */
  const once = (g: Gate, pipe: Pipeline): Promise<unknown> => {
    if (pipe.scene === g.scene) return Promise.resolve(); const c = pipe.camera, back = pipe.scene, at = c.position.clone(), turn = c.rotation.clone(), f = c.fov;
    look(c, g.show(0, c.aspect)); pipe.enter(g.scene); pipe.render(0, true); g.hide();
    c.position.copy(at); c.rotation.copy(turn); c.fov = f; c.updateProjectionMatrix(); c.updateMatrixWorld(true); pipe.enter(back); pipe.render(0, true);
    return (pipe.renderer.backend as unknown as { device?: GPUDevice }).device?.queue.onSubmittedWorkDone() ?? Promise.resolve();
  };
  /** Ten thousand small heads want every point of the picture; the men are dear by their number, not by their points, so it costs little (D555). The hall gets its own back. */
  const sharp = (pipe: Pipeline): void => { if (fine || !pipe.full) return; const q = pipe as unknown as { share: { haze: number; ssr: number } }; fine = [pipe.scale, pipe.settled, q.share.haze, q.share.ssr]; pipe.setQuality(Math.min(1, pipe.scale / pipe.base), 1, fine[2], fine[3]); };
  const blunt = (pipe: Pipeline): void => { if (fine) pipe.setQuality(...fine); fine = null; };
  return {
    ready: (pipe) => (going ??= load().then(async (g) => { await g.ready(pipe); await once(g, pipe); }).catch((e) => { going = null; throw e; })),
    picture(pipe, camera, s, dt) {
      if (!gate) return; if (pipe.scene !== gate.scene) { was = pipe.scene; fov = camera.fov; gate.hide(); sharp(pipe); pipe.enter(gate.scene); pipe.cut(); }
      look(camera, gate.show(s, camera.aspect)); pipe.render(dt);
    },
    leave(pipe) { blunt(pipe); if (was) { pipe.enter(was); pipe.camera.fov = fov; pipe.camera.updateProjectionMatrix(); was = null; } gate?.dispose(); gate = going = null; },
  };
};
