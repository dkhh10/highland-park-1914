// Where the trace module and the pipeline meet: lines that are drawn after the temporal upscaling, at full output size,
// over a hall that goes a little dim for them; and the order in which they appear.
import * as THREE from "three/webgpu";
import * as TSL from "three/tsl";
import type { Year } from "../contract";
const { uniform } = TSL as any;

/** Who the drawing begins with: one man in 1913, one car in 1914 (core/director.ts picks them from the live state). */
export interface Focus { one: string | number; gang: string[] }
/**
 * Seconds after the beginning at which the gang and then the whole hall join in, when the drawing has said its part, and how
 * fast the plant's clock runs meanwhile (seconds, times). Both years cover the same length of plant time (test): a line
 * must not be longer only because it was given longer.
 */
export const STORY: Record<Year, { gang: number; hall: number; end: number; clock: [number, number][] }> = {
  "1913": { gang: 4.2, hall: 6.4, end: 9, clock: [[0, 2], [1, 3.5], [4.2, 5.5], [6.4, 22], [7.5, 60], [9, 60]] },
  "1914": { gang: 0.7, hall: 3.2, end: 7, clock: [[0, 8], [1, 24], [3.2, 30], [7, 30]] },
};
export function clockAt(y: Year, t: number): number {
  const K = STORY[y].clock;
  if (t >= K[K.length - 1][0]) return 1;
  const i = Math.max(0, K.findIndex((k, j) => t < K[j + 1][0])), [a, v] = K[i], [b, w] = K[i + 1];
  return v + ((w - v) * Math.max(0, t - a)) / (b - a);
}

export interface Pane { move: { value: THREE.Vector2 }; from: { value: THREE.Vector2 }; to: { value: THREE.Vector2 }; till: { value: number }; /** Its depth is that of the kept picture. */ kept: { value: number } }
const pane = (): Pane => ({ move: uniform(new THREE.Vector2()), from: uniform(new THREE.Vector2(-1, -1)), to: uniform(new THREE.Vector2(2, 2)), till: uniform(1e9), kept: uniform(0) } as never);

export const overlay = {
  scene: new THREE.Scene(),
  /** Wanted by the visitor. */
  on: false,
  /** 0..1, follows `on` within about a second. */
  shown: 0,
  /** Seconds of simulated time after which a line has gone again. */
  window: 600,
  /** Counts the beginnings: the drawing starts anew with each. */
  runs: 0,
  focus: null as Focus | null,
  /** Seconds since the beginning; past the end of STORY the clock is the visitor's again. */
  t: 0,
  /** Seconds of simulated time drawn since the beginning. */
  drawn: 0,
  uShown: uniform(0),
  /** How far the hall goes dim for them; as much as they are shown, unless the story says otherwise. */
  uDusk: uniform(0) as { value: number },
  /** The story: so bright is the whole picture (1: as the eye has it), the lines excepted: they are light themselves (scene.ts, `light`). */
  uLight: uniform(1) as { value: number },
  /** The story: where the visitor himself walks, for his own line; null: he draws none. */
  you: null as { x: number; z: number } | null,
  /** Draw everything once, whether there is anything to see or not: before the visitor walks in, so that nothing is built when the first line appears. */
  rehearse: false,
  /** What is shown of the one, of his gang, of all others. */
  uPart: [uniform(1), uniform(0), uniform(0)] as { value: number }[],
  /** The story (story/): no lines of cars; the lines of this year stay as they are while the other one is shown; how much paler, and so brighter, than the others the line of the one is. */
  cars: true, /** Only the men who build the cars: not the crew that only brings stock, which 1914 does not have in the simulation (D368). */ builders: false, kept: null as Year | null, uOne: uniform(0) as { value: number }, /** So many times as wide are all lines. */ uBold: uniform(1) as { value: number },
  /** Depth of the scene, render size, for hiding lines behind things; null when there is no pipeline (WebGL2). */
  depth: null as any,
  uDepthSize: uniform(new THREE.Vector2(1, 1)),
  uOut: uniform(new THREE.Vector2(1, 1)),
  /** Seconds since the first line of each year up to which its lines are shown, whatever the plant does meanwhile; null: as they are walked, with whoever walks them. */
  till: null as number | null,
  /** The way of the one through his whole shift, scored into the floor (D641): a piece for every step he made, [x0, z0, t0, x1, z1, t1, ...] in m and seconds of the plant; how far it is scored (that second), and how bright. Null: none. */
  knot: null as Float32Array | null, uKnot: uniform(0) as { value: number }, uKnotOn: uniform(0) as { value: number },
  /** So many times as bright are the lines: from a high eye they are far away and would be paler than from near (D670). */ uGlow: uniform(1) as { value: number },
  /** Ways taken down beforehand (D670): pieces [x0, z0, t, x1, z1, one]; drawn up to `uWays` seconds (below nought: none). While they are shown no others are. */
  ways: null as Float32Array | null, uWays: uniform(-1) as { value: number },
  /** Two years side by side (pipeline.ts, `pair`): how far the picture of each year is moved, and the part of the window it has (shares of the window, from its upper left corner). */
  panes: { "1913": pane(), "1914": pane() } as Record<Year, Pane>, paired: false,
  /** The kept picture of the floor of 1913: light, and in the fourth number how far away it is (m); how much more the window shows now than then, across and down; its size. */
  still: null as any, uStill: uniform(new THREE.Vector2(1, 1)), uStillSize: uniform(new THREE.Vector2(1, 1)),
  begin(focus: Focus | null): void { this.on = true; this.runs++; this.focus = focus; this.t = this.drawn = 0; this.uPart[1].value = this.uPart[2].value = focus ? 0 : 1; },
  /** The visitor has touched the clock: show everything, and leave the clock to him. */
  skip(): void { this.t = 1e6; },
  ease(dt: number, y: Year, paused = false): void {
    const k = dt / (this.on ? 0.8 : 0.7);
    this.shown = Math.max(0, Math.min(1, this.shown + (this.on ? k : -k)));
    this.uDusk.value = this.uShown.value = this.shown * this.shown * (3 - 2 * this.shown);
    if (this.on && !paused) this.t += dt;
    [STORY[y].gang, STORY[y].hall].forEach((from, i) => { if (this.t >= from) this.uPart[i + 1].value = Math.min(1, this.uPart[i + 1].value + dt / 0.8); });
  },
};
