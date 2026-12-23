// Shared numbers of the hall (metres, world frame). Sizes come from layout.json, written by
// world/blender/stage/hall/layout.py from the sourced plan data; nothing is typed in twice.

export const HALL_DIR = "assets/stage/hall";
/** Sun inside the hall as used for the bake (docs/showpiece/hall_light.md section 3). */
export const SUN_REF = 7.0;

export interface HallLayout {
  clear: number;
  /** Inner faces of the west and east wall (world x). */
  x: [number, number];
  /** South and north end, plant Y in metres (world z = -Y). */
  y: [number, number];
  bay: number;
  sets: Record<"1913" | "1914", Record<string, number[][]>>;
  /** Chassis along the far kerb: plant X, Y (m), height, turn, lean (rad). */
  parked?: number[][];
  /** Painted marks, signs, chalk: rectangles of tex/decals.webp by name (px). */
  decals: { px: number; rects: Record<string, [number, number, number, number]> };
  blockers: Record<"1913" | "1914", [number, number, number, number][]>;
  lm: Record<"1913" | "1914", { px: number; rects: [number, number, number, number][] }>;
  sun: Record<"1913" | "1914", { directionWorld: [number, number, number]; altitudeDeg: number }>;
}
export interface LayerInfo { id: string; size: number; mean: [number, number, number]; meanY: number; rough: number }
