// Stale-reference guard of the fixed-point comparison (scorer/ui/fixed_points.ts).
//
// A fixed point is a world position picked for one matched camera. When that camera is
// re-derived (world/cameras/<id>.json changes) the points may be hidden, off-frame or on another
// surface, and the Blender reference renders may belong to the old view; the ratio of such a point
// compares two unrelated pixels and looks like a lighting error. fixed_points.json therefore
// records, per camera, the sha256 of the camera file's bytes at the time the points were picked
// (`cameraSha256`). A camera whose file hashes differently, or whose entry has no hash, is a
// "stale reference": the comparison does not measure it, reports it as such and fails.
//
// The hash is of the raw file bytes, so any edit (also a notes-only edit) makes the points stale
// until someone re-attests them: re-pick with `fixed_points.ts --probe` / `--pick` against the
// current camera, update `world` and `cameraSha256` in fixed_points.json together.

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

export const STALE_MESSAGE = "stale reference";

export function sha256Hex(bytes: Uint8Array | string): string {
  return createHash("sha256").update(bytes).digest("hex");
}

/** sha256 of the camera file's bytes (hex). */
export function cameraFileSha256(repo: string, id: string): string {
  return sha256Hex(readFileSync(resolve(repo, "world", "cameras", `${id}.json`)));
}

export interface StaleVerdict {
  stale: boolean;
  recorded: string | null;
  current: string;
  /** One line for the table; empty when the reference is current. */
  message: string;
}

/** Compares the hash recorded with a camera's fixed points against the camera file's current hash. */
export function checkCameraStamp(id: string, recorded: string | null | undefined, current: string): StaleVerdict {
  const rec = recorded ?? null;
  if (rec === current) return { stale: false, recorded: rec, current, message: "" };
  const how = rec === null ? "no camera hash recorded with the points" : `camera file hash ${current.slice(0, 12)} differs from ${rec.slice(0, 12)} recorded when the points were picked`;
  return {
    stale: true, recorded: rec, current,
    message: `${STALE_MESSAGE}: ${id}: ${how}; the fixed points and the Blender reference (renders/dev/light/${id}_baked_color.png) belong to an older view. Re-pick the points for the current camera and update cameraSha256 in scorer/ui/fixed_points.json`,
  };
}
