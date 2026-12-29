// "The next morning, ten thousand men stood at the gate." A scene in a place of its own: Manchester Avenue before dawn, 6 January 1914. What is known of it and what is estimated: place.ts; D513 to D517.
//
// How the story calls it, with the page's own Pipeline `pipe` and camera, as with the magneto room:
//   1. some time before (it is a chunk of its own, 0.9 MB, and uses head maps the page has already):   const gate = await openGate(assetUrl); await gate.ready(pipe, draw);
//   2. at the cut:                 pipe.enter(gate.scene); pipe.cut();
//   3. for every picture:          const v = gate.show(s, camera.aspect); visitor.led(v.at); camera.fov = v.fov; camera.updateProjectionMatrix(); pipe.render(dt);      s from 0 to SECONDS; later it stays a living picture
//   4. when it is over:            pipe.enter(scene of the hall); gate.hide();      gate.dispose() gives the memory back
// It is a function of s alone; no clock, no plant, no men of the hall are touched. For a dissolve use pipe.hold()/reveal() as for the room.
import * as THREE from "three/webgpu";
import type { Pipeline } from "../core/pipeline";
import { fitted } from "../magneto/wheel";
import { along, towards, type Pose } from "../story/scene";
import { breath } from "./air";
import { uBefore, uTime, veil } from "./light";
import { Men } from "./men";
import { EYES, FAR_EAST, SECONDS, type View } from "./place";
import { street } from "./street";

export { SECONDS };
export class Gate {
  readonly scene = new THREE.Scene(); private last = -1;
  constructor(readonly men: Men, readonly view: View) {
    this.scene.name = "gate"; this.scene.background = new THREE.Color(0.1, 0.13, 0.18); this.scene.add(street(view === "faces"), men.group, breath(men.mouths));
  }
  /** Makes the shaders, and lets `draw` (one picture, unseen) send everything to the graphics chip. */
  async ready(pipe: Pipeline, draw?: () => Promise<unknown> | void): Promise<void> {
    if (pipe.full) this.scene.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m?.transparent) veil(m); });
    await pipe.prepare(this.scene, () => () => undefined); if (!draw) return; const was = pipe.scene; this.show(0); pipe.enter(this.scene); try { await draw(); } finally { pipe.enter(was); } }
  /** The picture at second s: everything is set to it; gives place and look of the eye, and the height of the picture (degrees). */
  show(s: number, aspect = 1.6): { at: Pose; fov: number } {
    uBefore.value = this.last >= 0 && Math.abs(s - this.last) < 0.25 ? this.last + START : s + START; uTime.value = s + START; this.last = s; const e = along(EYES[this.view], s), v = [e[0] + FAR_EAST, e[1], e[2]], to = [e[3] + FAR_EAST, e[4], e[5]]; return { at: towards(v, to), fov: fitted(e[6], aspect) };
  }
  hide(): void { this.last = -1; }
  dispose(): void { const seen = new Set<{ dispose(): void }>(); this.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) seen.add(m.geometry); if (m.material) seen.add(m.material as THREE.Material); }); for (const q of seen) q.dispose(); this.scene.clear(); }
}
/** The men have stood here since three o'clock: their movements are under way at second 0. */
const START = 40;
export async function openGate(url: (p: string) => string, view: View = "faces"): Promise<Gate> { return new Gate(await Men.load(url, view), view); }
