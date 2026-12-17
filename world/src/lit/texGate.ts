// Tiling textures that wait for the first view (fe-first-view-5mb, D120 ruling 3). No three import:
// unit tests read the policy directly.
//
// The first view (building, line) needs the albedo of its materials: the floor's blocks, the
// machines' paint. Their normal and ORM maps add relief and the roughness and cavity pattern, which
// a visitor sees a second later without loss; the materials of the background layer and the
// dressing, which themselves follow the first view (World.FIRST_VIEW_GATE "bg", "dress"), need none
// of their maps before it. Such a texture is drawn meanwhile with a 4 x 4 image of the file's mean
// colour (world/materials/tex_means.json, world/tools/tex_means.ts): the value its mip chain
// converges to, so the surface keeps its tone and loses only its detail. Its download starts when
// the gate opens (World "tex"). The texture object is the same before and after (only its image is
// swapped, textureSwap.ts), so no node material is built again.

/** Mean colour of each shipped texture `<id>.<kind>` (0-255 RGBA); the runtime imports only this table. */
import { means as TEX_MEANS } from "../../materials/tex_means.json";

export interface TexGate {
  /** True once the first view has been shown (World "tex"): every texture loads at once from then on. */
  open: boolean;
  /** True while background and dressing stand-ins bind their materials: every map they create waits. */
  deferAll: boolean;
  /** Downloads waiting for the gate, in the order they were asked for. */
  readonly queue: (() => void)[];
}

export const texGate: TexGate = { open: false, deferAll: false, queue: [] };

/** Whether a tiling texture `<id>.<kind>` asked for now waits for the gate. */
export function texWaits(kind: string, gate: Pick<TexGate, "open" | "deferAll"> = texGate): boolean {
  if (gate.open) return false;
  return gate.deferAll || kind !== "albedo";
}

/** Starts every waiting download (World, gate "tex"); later requests load at once. */
export function openTexGate(gate: TexGate = texGate): number {
  if (gate.open) return 0;
  gate.open = true;
  const q = gate.queue.splice(0);
  for (const f of q) f();
  return q.length;
}

/** Stand-in colour of `<id>.<kind>`: its mean, else a neutral value for the kind. */
export function texStandInColour(key: string, kind: string): [number, number, number, number] {
  const m = (TEX_MEANS as unknown as Record<string, [number, number, number, number]>)[key];
  if (m) return m;
  if (kind === "normal") return [128, 128, 255, 255];
  if (kind === "orm") return [255, 128, 0, 255];
  return [128, 128, 128, 255];
}
