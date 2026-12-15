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

/** Overlap (ft) of the west-bay floor strips with the floor east of the shafts: more than a body's width. */
export const SHAFT_STRIP_OVERLAP_FT = 4;

/**
 * The John R Final Assembly room as a walk area:
 * - the floor between the west lining's inner face and the east wall's inner face, over the built
 *   extent (johnR.ts derived numbers; plant.json finalAssembly);
 * - door D (plant.json doorD: its Y span) through the east wall, and outside it a short apron on the
 *   John R Street surface (env.bldg.johnR.exterior), DOOR_D_APRON_FT deep, as wide as the door's
 *   facade bay. The plan shows the door and the street; nothing walkable joins that street to the
 *   machine shop yet, and no opening between the shop and the room is known (plant.json westWall,
 *   gap G3), so this is no route from the shop: the room is still reached by "Go to";
 * - D128: not inside the two west-wall shafts (closed enclosures; johnR.ts derived westShafts);
 * - every interior column as a circle around its chamfered square shaft (radius to the chamfer's
 *   ends: hypot(shaft/2, shaft/2 - chamfer); plant.json finalAssembly.column.shaft, an estimate).
 */
export function johnRWalkArea(
  d: {
    rowsX: number[]; rowsY: number[]; builtExtent: { Y: [number, number] }; eastWallInner: number; eastWallThickness: number; westWallInner: number;
    door: { Y: [number, number] }; doorBay: [number, number]; westShafts?: { X: [number, number]; Y: [number, number] }[];
  },
  shaftIn: number,
  chamferIn: number,
): WalkArea {
  const facade = d.eastWallInner + d.eastWallThickness;
  // D128: the west-wall shafts are closed; the floor is the strip east of them over the whole room, plus the
  // west bay between them (each strip overlapping the east one by SHAFT_STRIP_OVERLAP_FT, more than a body)
  const sh = [...(d.westShafts ?? [])].sort((a, b) => a.Y[0] - b.Y[0]);
  const floor: Rect[] = [];
  if (!sh.length) floor.push(rectFt([d.westWallInner, d.eastWallInner], d.builtExtent.Y));
  else {
    const xs = Math.max(...sh.map((q) => q.X[1]));
    floor.push(rectFt([xs, d.eastWallInner], d.builtExtent.Y));
    let y = d.builtExtent.Y[0];
    for (const q of [...sh, { X: [0, 0] as [number, number], Y: [d.builtExtent.Y[1], d.builtExtent.Y[1]] as [number, number] }]) {
      if (q.Y[0] > y) floor.push(rectFt([d.westWallInner, xs + SHAFT_STRIP_OVERLAP_FT], [y, q.Y[0]]));
      y = Math.max(y, q.Y[1]);
    }
  }
  const rects: Rect[] = [
    ...floor,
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
