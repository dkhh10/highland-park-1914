// Local stand-in for plantToWorld() of world/src/frame.ts (world_scene.md §2), which the
// environment agent owns on its branch. MERGE NOTE: when frame.ts lands, replace the body of
// this module with `export { plantToWorld } from "../frame";` so there is one converter.

export const FT = 0.3048;
export const IN = 0.0254;

/** Plant frame (feet; X east, Y north, Z up) to world frame (metres, +Y up, right-handed). */
export function plantToWorld(X_ft: number, Y_ft: number, Z_ft = 0): [number, number, number] {
  return [X_ft * FT, Z_ft * FT, -Y_ft * FT];
}

/** A layout length written as {"ft", "in"} or decimal feet, in metres. */
export function layoutLengthM(v: unknown): number | null {
  if (typeof v === "number") return v * FT;
  if (v && typeof v === "object") {
    const o = v as { ft?: number; in?: number };
    if (typeof o.ft === "number" || typeof o.in === "number") return (o.ft ?? 0) * FT + (o.in ?? 0) * IN;
  }
  return null;
}
