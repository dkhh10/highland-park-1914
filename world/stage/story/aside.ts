// A scene of the story in a place of its own (D530): the supper table (stage-table) and the gate of 6 January 1914 (stage-gate). It makes its whole picture itself, instead of the hall's, and
// is a function of the scene's second alone: no plant, no men and no clock of the hall is touched. Words, voice, sound and the dark at the end stay with the story. The room of the magnet
// wheels keeps its own way (`room`), for it has a plant.
import type * as THREE from "three/webgpu";
import type { Pipeline } from "../core/pipeline";

/** table: row 1; rope: row 6; gate: row 11; table_end: row 12. */
export type AsideId = "table" | "rope" | "gate" | "table_end";
export interface Aside {
  /** Loads everything and has the graphics chip draw it once, behind another picture. Called a scene or more before it is shown; again costs nothing. */
  ready(pipe: Pipeline): Promise<void>;
  /** Makes the picture of second `s` (0 up to the seconds of its scene; it must go on living if asked for more). `dt`: since the picture before; the first has s = 0. `camera` is the page's: aspect and size of the window are its own. */
  picture(pipe: Pipeline, camera: THREE.PerspectiveCamera, s: number, dt: number): void;
  /** Its scene is over: the pipeline is given back as it was found, and what it held on the graphics chip is freed. */
  leave(pipe: Pipeline): void;
}
/** Each as a chunk of its own. As long as one is missing its scene shows what the scene itself says: the dark, or for the rope the empty hall. */
type Module = { open(url: (path: string) => string): Promise<Aside> };
/** The rope is built beside this (world/stage/rope/, open() as in gate/). A glob, so that it is there as soon as its folder is, and nothing is missing until then. */
// @ts-ignore: import.meta.glob is Vite's
const ROPE = Object.values(import.meta.glob("../rope/index.ts") as Record<string, () => Promise<Module>>)[0];
export const ASIDES: Partial<Record<AsideId, (url: (path: string) => string) => Promise<Aside>>> = {
  table: async (url) => (await import("../table/index")).open("opening")(url),
  table_end: async (url) => (await import("../table/index")).open("end")(url),
  ...(ROPE ? { rope: async (url: (path: string) => string) => (await ROPE()).open(url) } : {}),
  gate: async (url) => (await import("../gate/index")).open(url),
};

/** Who shows them: main.ts asks before every picture. */
export class Places {
  private readonly made = new Map<AsideId, Aside>(); private shown: AsideId | null = null;
  constructor(private readonly pipe: Pipeline, private readonly url: (path: string) => string, private readonly missing: (what: string) => void) {}
  /** Behind the title, one after the other. One that cannot be had is left out, and the story goes on without it. */
  async ready(ids: readonly AsideId[]): Promise<void> {
    for (const id of ids) { const open = ASIDES[id]; if (!open || this.made.has(id)) continue; try { const a = await open(this.url); await a.ready(this.pipe); this.made.set(id, a); } catch (e) { this.missing(`${id}: ${(e as Error).message}`); } }
  }
  has(id: AsideId | undefined): boolean { return id !== undefined && this.made.has(id); }
  /** The picture of this scene is made here; false: it is the hall's. */
  picture(id: AsideId | undefined, camera: THREE.PerspectiveCamera, s: number, dt: number): boolean {
    const first = id !== this.shown; if (first) this.leave(); if (id === undefined || !this.made.has(id)) return false;
    this.shown = id; this.made.get(id)!.picture(this.pipe, camera, first ? 0 : s, first ? 0 : dt); return true;
  }
  /** Back to the hall. What was shown is freed; it is made ready again before the story is told again. */
  leave(): void { if (!this.shown) return; this.made.get(this.shown)!.leave(this.pipe); this.made.delete(this.shown); this.shown = null; this.pipe.cut(); }
}
