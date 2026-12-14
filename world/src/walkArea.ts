/**
 * Walk area of a room (pure, no three.js): a union of floor rectangles the walker may stand in and
 * circles he may not enter, in world metres on the XZ plane. Slice 2: the John R room, door D and a
 * short apron on John R Street outside it (ui/src/area.ts), with the room's columns as circles.
 * The camera rig applies it in place of its single bounds rectangle while it is set.
 */

export interface Rect {
  min: [number, number];
  max: [number, number];
}
export interface Circle {
  x: number;
  z: number;
  r: number;
}
export interface WalkArea {
  rects: Rect[];
  circles: Circle[];
}

/**
 * Keeps a body of radius `r` inside the union of the rectangles: a point inside any rectangle
 * (shrunk by r) stays; otherwise it moves to the nearest point of a shrunk rectangle. With `prev`
 * (where the body stood before this step) only the rectangles that held it are candidates, so a
 * step never jumps through a wall into a neighbouring rectangle; without it (a teleport), any.
 * Neighbouring rectangles must overlap by more than 2r (a doorway wider than the body).
 */
export function clampToRects(x: number, z: number, rects: Rect[], r: number, prev?: [number, number]): [number, number] {
  const shrunk = rects
    .map((q) => ({ x0: q.min[0] + r, x1: q.max[0] - r, z0: q.min[1] + r, z1: q.max[1] - r }))
    .filter((q) => q.x0 <= q.x1 && q.z0 <= q.z1);
  const holds = (q: (typeof shrunk)[number], px: number, pz: number) => px >= q.x0 - 1e-9 && px <= q.x1 + 1e-9 && pz >= q.z0 - 1e-9 && pz <= q.z1 + 1e-9;
  if (shrunk.some((q) => holds(q, x, z))) return [x, z];
  const held = prev ? shrunk.filter((q) => holds(q, prev[0], prev[1])) : [];
  let best: [number, number] = [x, z];
  let bestD = Infinity;
  for (const q of held.length ? held : shrunk) {
    const cx = Math.max(q.x0, Math.min(q.x1, x));
    const cz = Math.max(q.z0, Math.min(q.z1, z));
    const d = Math.hypot(cx - x, cz - z);
    if (d < bestD) {
      bestD = d;
      best = [cx, cz];
    }
  }
  return best;
}

/** Pushes a body of radius `r` out of every circle it overlaps (radially; a centre exactly on a circle's centre goes +x). */
export function pushOutOfCircles(x: number, z: number, circles: Circle[], r: number): [number, number] {
  let px = x;
  let pz = z;
  for (const c of circles) {
    const R = c.r + r;
    const dx = px - c.x;
    const dz = pz - c.z;
    const d = Math.hypot(dx, dz);
    if (d >= R) continue;
    if (d < 1e-9) {
      px = c.x + R;
      continue;
    }
    px = c.x + (dx / d) * R;
    pz = c.z + (dz / d) * R;
  }
  return [px, pz];
}

/** Plant feet to world metres (frame.ts: x = X, z = -Y). */
const FT_M = 0.3048;
const rectFt = (X: [number, number], Y: [number, number]): Rect => ({ min: [X[0] * FT_M, -Y[1] * FT_M], max: [X[1] * FT_M, -Y[0] * FT_M] });

/** Depth of the walkable apron on John R Street outside door D (ft): an estimate, a short step out of the door. */
export const DOOR_D_APRON_FT = 20;

/**
 * The John R Final Assembly room as a walk area:
 * - the floor between the west lining's inner face and the east wall's inner face, over the built
 *   extent (johnR.ts derived numbers; plant.json finalAssembly);
 * - door D (plant.json doorD: its Y span) through the east wall, and outside it a short apron on the
 *   John R Street surface (env.bldg.johnR.exterior), DOOR_D_APRON_FT deep, as wide as the door's
 *   facade bay. The plan shows the door and the street; nothing walkable joins that street to the
 *   machine shop yet, and no opening between the shop and the room is known (plant.json westWall,
 *   gap G3), so this is no route from the shop: the room is still reached by "Go to";
 * - every interior column as a circle around its chamfered square shaft (radius to the chamfer's
 *   ends: hypot(shaft/2, shaft/2 - chamfer); plant.json finalAssembly.column.shaft, an estimate).
 */
export function johnRWalkArea(
  d: { rowsX: number[]; rowsY: number[]; builtExtent: { Y: [number, number] }; eastWallInner: number; eastWallThickness: number; westWallInner: number; door: { Y: [number, number] }; doorBay: [number, number] },
  shaftIn: number,
  chamferIn: number,
): WalkArea {
  const facade = d.eastWallInner + d.eastWallThickness;
  const rects: Rect[] = [
    rectFt([d.westWallInner, d.eastWallInner], d.builtExtent.Y),
    // the doorway: 2 ft into the room to 2 ft onto the street, so it overlaps both by more than a body
    rectFt([d.eastWallInner - 2, facade + 2], d.door.Y),
    rectFt([facade, facade + DOOR_D_APRON_FT], d.doorBay),
  ];
  const r = (Math.hypot(shaftIn / 2, shaftIn / 2 - chamferIn) / 12) * FT_M;
  const circles: Circle[] = [];
  for (const X of d.rowsX) for (const Y of d.rowsY) circles.push({ x: X * FT_M, z: -Y * FT_M, r });
  return { rects, circles };
}

/** Both, columns first, then the floor (a push into a wall is taken back by the clamp); `prev` as clampToRects. */
export function resolveWalk(x: number, z: number, a: WalkArea, r: number, prev?: [number, number]): [number, number] {
  const [px, pz] = pushOutOfCircles(x, z, a.circles, r);
  return clampToRects(px, pz, a.rects, r, prev);
}
