// Where the trace module and the pipeline meet: light that is drawn after the temporal upscaling, at
// full output size, in a hall that goes dim for it. Values in this scene are after exposure (1 = white).
import * as THREE from "three/webgpu";
import * as TSL from "three/tsl";
const { uniform } = TSL as any;

export const overlay = {
  scene: new THREE.Scene(),
  /** Wanted by the visitor. */
  on: false,
  /** 0..1, follows `on` within about a second: the hall dims and the light comes up. */
  shown: 0,
  /** Seconds of simulated time that the trace of this year covers, up to its window. */
  drawn: 0,
  window: 600,
  uShown: uniform(0),
  /** How far the hall is dimmed: less from above, where one looks for what the lines belong to. */
  uDusk: uniform(1),
  /** Depth of the scene, render size, for hiding light behind things; null when there is no pipeline (WebGL2). */
  depth: null as any,
  uDepthSize: uniform(new THREE.Vector2(1, 1)),
  uOut: uniform(new THREE.Vector2(1, 1)),
  ease(dt: number): void {
    const k = dt / (this.on ? 1.4 : 0.7);
    this.shown = Math.max(0, Math.min(1, this.shown + (this.on ? k : -k)));
    this.uShown.value = this.shown * this.shown * (3 - 2 * this.shown);
  },
};
