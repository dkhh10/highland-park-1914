// Carried part in the hands (D021 decision 4, men audit finding 1): during the load and unload
// operations (the first and last station of each magneto line: A01, A29, B01, B14) the unit is
// drawn in the man's hands from pick to place, attached to the clip's `prop` joint, and nowhere
// else at that moment. The phase comes from the clip the man plays (workerAnim.chooseClip) and
// that clip's propVisible window in assets/char/char.worker.anim.json:
//   load:   before the pick the unit is still on the stock skid, held in the window, then on the line;
//   unload: before the pick on the line, held in the window, then on the rack of finished units.
// Pure functions, no three.js.

import type { ClipCatalogue, ClipChoice } from "./workerAnim";

export type CarryKind = "load" | "unload";
export type CarryWhere = "stock" | "hands" | "line" | "rack";

export interface CarryPhase {
  kind: CarryKind;
  /** Where the unit is drawn at this moment. */
  where: CarryWhere;
  clip: string;
  /** Seconds into the clip. */
  t: number;
}

/** Load or unload clip of the catalogue (place.heavy_part.load.* / .unload.*, prop "unit"), else null. */
export function carryKind(clip: string, cat: ClipCatalogue): CarryKind | null {
  const c = cat.clips[clip];
  if (!c || c.prop !== "unit") return null;
  if (/\.load\./.test(clip)) return "load";
  if (/\.unload\./.test(clip)) return "unload";
  return null;
}

/**
 * Where the unit of a man playing `choice` is drawn. Only for the clip mode (up to 20x): above,
 * motion is pooled on the wall clock and no longer tied to the operation (world_scene §7), so
 * the unit stays where the sim puts it.
 */
export function carryPhase(choice: ClipChoice | null, cat: ClipCatalogue, mode: "clip" | "pooled" | "pose"): CarryPhase | null {
  if (!choice || mode !== "clip" || choice.prop !== "unit") return null;
  const kind = carryKind(choice.clip, cat);
  if (!kind) return null;
  const win = cat.clips[choice.clip].propVisible;
  if (!win.length) return null;
  const a = win[0][0];
  const b = win[win.length - 1][1];
  const t = choice.t;
  const where: CarryWhere = t < a ? (kind === "load" ? "stock" : "line") : t <= b ? "hands" : kind === "load" ? "line" : "rack";
  return { kind, where, clip: choice.clip, t };
}
