// Matched cameras (world_scene.md §10): world/cameras/R0xx.json, estimated from the reference
// photos in docs/reference/photo_index.md. Positions are plant-frame feet; converted here with
// frame.ts. A matched camera fixes the pose and the horizontal field of view.

import { plantToWorld } from "./frame";

export interface MatchedCameraFile {
  photo: string;
  state: "A" | "B";
  position: { X: number; Y: number; Z: number };
  target: { X: number; Y: number; Z: number };
  hfov_deg?: number;
  focalLength_mm_35eq?: number;
  sensorAspect?: number;
  timeOfDay?: string;
  confidence?: string;
  notes?: string;
  /** The photograph (docs/reference/photos/...): its source picks the 1914 mode's print medium. */
  photoFile?: string;
  /** The photograph's plate frame in the file [x, y, w, h] (file px): the reproduction's geometry. */
  photoCrop?: number[];
}

export interface MatchedCamera {
  id: string;
  state: "A" | "B";
  position: [number, number, number];
  yaw: number;
  pitch: number;
  hfovDeg: number;
  aspect: number;
  confidence: string;
  timeOfDay: string | null;
  photoFile: string | null;
  /** Light cleanse 50: width of the photograph's plate in the file (photoCrop[2], file px), or null. */
  photoFrameW_px: number | null;
}

const files = import.meta.glob("../cameras/R*.json", { eager: true, import: "default" }) as Record<string, MatchedCameraFile>;

/** Horizontal field of view from a 35 mm equivalent focal length (36 mm wide frame). */
export function hfovFromFocal(f35: number): number {
  return (2 * Math.atan(36 / (2 * f35)) * 180) / Math.PI;
}

export function toMatched(c: MatchedCameraFile): MatchedCamera {
  const p = plantToWorld(c.position);
  const t = plantToWorld(c.target);
  const dx = t.x - p.x;
  const dy = t.y - p.y;
  const dz = t.z - p.z;
  // Rig convention (camera.ts): yaw about +Y with forward = -Z at yaw 0; pitch positive up.
  const yaw = Math.atan2(-dx, -dz);
  const pitch = Math.atan2(dy, Math.hypot(dx, dz));
  const hfov = c.hfov_deg ?? (c.focalLength_mm_35eq ? hfovFromFocal(c.focalLength_mm_35eq) : 55);
  return { id: c.photo, state: c.state, position: [p.x, p.y, p.z], yaw, pitch, hfovDeg: hfov, aspect: c.sensorAspect ?? 1.5, confidence: c.confidence ?? "unknown", timeOfDay: c.timeOfDay ?? null, photoFile: c.photoFile ?? null, photoFrameW_px: c.photoCrop?.[2] ?? null };
}

export const MATCHED_CAMERAS: Record<string, MatchedCamera> = Object.fromEntries(
  Object.values(files)
    .filter((f) => f && typeof f.photo === "string")
    .map((f) => [f.photo, toMatched(f)]),
);
