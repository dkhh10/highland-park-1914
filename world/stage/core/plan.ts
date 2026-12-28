// The single table of drawn positions for both years (D247, D248). Plant feet in, world metres out.
// Every number not read from johnRDerived()/chassis_B.json is an ESTIMATE of placement; the list
// with reasons is docs/showpiece/facts_core.md. No figure here feeds the simulation.

import plantRaw from "../../layout/plant.json";
import chassisB from "../../../sim/params/chassis_B.json";
import chassisEst from "../../../sim/params/chassis_estimates.json";
import { johnRDerived, paramFeet, type JohnRDerived, type ParamTable } from "../../src/johnR";
import scenarioB from "../../../sim/scenarios/slice2/chassis_B.json";
import type { PlantLayout } from "../../src/layout";
import { CHASSIS_LAYOUT, polylineAt } from "../../src/chassisLayout";

export const FT = 0.3048;
export const wx = (Xft: number): number => Xft * FT;
export const wz = (Yft: number): number => -Yft * FT;

export const JOHN_R: JohnRDerived = johnRDerived(plantRaw as unknown as PlantLayout, [chassisB, chassisEst] as unknown as ParamTable[]);

/** Headings (contract: radians about +Y, 0 = world +Z = plant south, positive towards +X = east). */
export const SOUTH = 0;
export const EAST = Math.PI / 2;
export const NORTH = Math.PI;
export const WEST = -Math.PI / 2;

/** Chassis plan extents from its origin (mid wheelbase, m): 100 in wheelbase and 56 in gauge are sourced (S001 p.20), the overhangs estimates; frame 23.2 in wide outside, about +-0.5 in (scaled by the cars builder from S131, Page 1915, p.34 Fig. 5; docs/showpiece/facts_cars.md) plus 1.6 in for the motor arms. */
export const CAR = { front: 1.78, rear: 1.66, axle: 1.27, wheelR: 0.381, hub: 0.82, frameHalf: 0.33, wheelIn: 0.6 } as const;

/** Interior column half-size used for clearances (m); capital flare is above head height. Estimate. */
export const COLUMN_HALF = 0.31;
/** Coats, buckets and small boxes stand against the north and south faces of the columns, so deep (m, hall): men go round them. */
export const COLUMN_THINGS = 0.3;
/** What stands against the piers of the east wall (pails, hall) reaches out to here (x, m): behind the men of line 1. */
export const EAST_THINGS = 249.37;
export const COLUMN_X = JOHN_R.rowsX.map(wx); // [middle row, west row]
/** The switchboards on the west face of the west row's columns stand out so far (m, hall). */
export const COLUMN_BOARD = 0.21;
/** What men walk round at a column: the column with its things, and its switchboard. */
export function columnBox(i: number, z: number): ColumnBox {
  const x = COLUMN_X[i], bare = { x0: x - COLUMN_HALF, x1: x + COLUMN_HALF, z0: z - COLUMN_HALF, z1: z + COLUMN_HALF };
  return { x0: bare.x0 - (i === 1 ? COLUMN_BOARD : 0), x1: bare.x1, z0: bare.z0 - COLUMN_THINGS, z1: bare.z1 + COLUMN_THINGS, bare };
}
interface ColumnBox { x0: number; x1: number; z0: number; z1: number; bare?: ColumnBox }
/** Column lines over the whole hall (20-ft grid, phase of the built rows). */
export const COLUMN_Y_FT: number[] = JOHN_R.facadeY.filter((y) => y > 95 && y < 750);
export const COLUMN_Z = COLUMN_Y_FT.map(wz);

export const HALL = {
  minX: wx(JOHN_R.westWallInner), maxX: wx(JOHN_R.eastWallInner),
  southZ: wz(100), northZ: wz(740),
  door: { x: wx(JOHN_R.eastWallInner + JOHN_R.eastWallThickness / 2), z: wz((JOHN_R.door.Y[0] + JOHN_R.door.Y[1]) / 2), halfW: ((JOHN_R.door.Y[1] - JOHN_R.door.Y[0]) / 2) * FT },
} as const;
/** The plan's west shafts (D128) as built, plus the south one (Y 185 to 207) that stands in the opened hall of 1913 (D248). */
export const SHAFTS_FT = [{ X: [742.5, 762.5], Y: [185, 207] }, ...JOHN_R.westShafts.map((s) => ({ X: s.X, Y: s.Y }))];

/** Truck openings keep clear of this bay. */
export const VISITOR_Y_FT = 333.3;
/** Middles of the 20-ft bays on the west column line where returning trucks cross into the west bay (not at the visitor's bay, nor level with a shaft: the nose came into its door). */
export const TRUCK_OPENINGS_Z: number[] = COLUMN_Z.slice(0, -1).map((c, i) => (c + COLUMN_Z[i + 1]) / 2).filter((z) => Math.abs(z - wz(VISITOR_Y_FT)) > 2 && !SHAFTS_FT.some((q) => z < wz(q.Y[0] - 4) && z > wz(q.Y[1] + 4)));

// ------------------------------------------------------------------ 1913

export interface RowPlan {
  /** Mid-wheelbase line of the row (ft). */
  X: number;
  /** Which way the radiators point: +1 east, -1 west; always towards the row's own truck aisle. */
  dir: 1 | -1;
  /** Truck aisle lanes (ft): stopping place, running lane, return lane. */
  pocket: number; lane: number; back: number;
  /** Free strip between the noses of the cars and the trucks that stand there, for everybody who walks along the aisle (ft, estimate): 0.5 m from what lies ahead of a car, 0.33 m from a truck. At the wall and along the columns pails, brooms and coats stand in the way. */
  walk: number;
  /** Lane of a finished car being taken out (ft); the man who steers walks between it and the columns. */
  out: number;
}
export const A = {
  Y0: 120, pitchFt: 12, perRow: 50,
  rows: [
    { X: 801.25, dir: 1, pocket: 810.8, lane: 813.42, back: 816.1, walk: 808.75, out: 813.8 },
    { X: 782.5, dir: -1, pocket: 773.0, lane: 770.4, back: 764.4, walk: 775.05, out: 772.7 },
  ] as RowPlan[],
  /** Walking lanes (ft): between the two rows, window aisle, west aisle. */
  walk: { C: 790.2, E: 808.75, W: 775.05 },
  /** Loading docks at the south end: truck rows and the stock behind them (ft). */
  dockCols: 30, dockY: 112.5, dockStockY: 100.9, dockX: [745.5, 815] /* estimate; a hand's breadth less than to the lane at the window wall, for the men who swing out at the bar (D384) */ as [number, number], crossY: 119.7, crossBackY: 117.2,
  /** Finished cars of row 1 go round the north end of the rows (ft). */
  northY: 730,
  /** Gap line used for walking, measured from the car on the south side of the gap (m). */
  gapFromCar: 1.95,
} as const;

/** Kits beside a stand, chassis-local (a forward, l to the left, m) and turn relative to the chassis. */
export const KIT_AT: Record<string, [number, number, number]> = {
  // nothing lies farther ahead than 1.95 m: there the finished cars of the stands behind go by (F70; before, front axles, wheels, dashes and cans lay up to 2.8 m ahead and every car went over them)
  front_axle: [1.15, 1.15, 0], rear_axle: [-2.05, 1.15, 0], frame: [-0.15, 1.5, 0], wheels: [0.3, 1.34, 0],
  motor: [0.9, 1.42, 0], dash: [1.28, -1.24, 0], radiator: [0, -1.4, 0], tank: [-0.22, 1.5, 0],
  muffler: [-1.1, -1.5, 0], small_parts: [-2.0, 1.05, 0], fluids: [1.48, -1.15, 0],
};
/** What each kit takes up on the floor, from its KIT_AT: ahead from and to, left from and to, height (m). Measured on the parts as drawn (way.test.ts). */
export const KIT_BOX: Record<string, [number, number, number, number, number]> = {
  front_axle: [-0.36, 0.42, -0.73, 0.8, 0.17], rear_axle: [-0.8, 0.78, -0.69, 0.81, 0.29], frame: [-1.35, 1.35, -0.81, 0.8, 0.37], wheels: [-0.45, 0.45, -0.32, 0.32, 0.79],
  motor: [-0.57, 0.81, -0.33, 0.31, 0.79], dash: [-0.67, 0.66, -0.4, 0.4, 0.48], radiator: [-0.09, 0.05, -0.29, 0.29, 0.64], tank: [-0.39, 0.39, -0.2, 0.2, 0.37],
  muffler: [-0.97, 0.97, -0.1, 0.13, 0.31], small_parts: [-1.63, 0.34, -0.8, 0.74, 0.54], fluids: [-0.14, 0.46, -0.59, 0.34, 0.48],
};

/** Stand centre (m, world) of location i. Rows run south to north from Y0 (estimate). */
export function standAt(index: number): { x: number; z: number; row: number; dir: 1 | -1 } {
  const row = Math.floor(index / A.perRow), r = A.rows[row];
  return { x: wx(r.X), z: wz(A.Y0 + ((index % A.perRow) + 0.5) * A.pitchFt), row, dir: r.dir };
}
export const standHeading = (row: number): number => (A.rows[row].dir === 1 ? EAST : WEST);

/** Chassis-local (a forward, l left) to world offset for a heading. */
export function local(x: number, z: number, h: number, a: number, l: number): [number, number] {
  const s = Math.sin(h), c = Math.cos(h);
  // forward = (sin h, cos h) in (x, z); left of forward = (cos h, -sin h)
  return [x + a * s + l * c, z + a * c - l * s];
}
export function toLocal(x: number, z: number, h: number, px: number, pz: number): [number, number] {
  const s = Math.sin(h), c = Math.cos(h), dx = px - x, dz = pz - z;
  return [dx * s + dz * c, dx * c - dz * s];
}

/** Walkable gap south of stand k (k = 0..50), world z. */
export function gapZ(k: number): number {
  // gap k lies between stands k-1 and k; its walking line is gapFromCar north of stand k-1
  return wz(A.Y0 + (k - 0.5) * A.pitchFt) - A.gapFromCar;
}
export function nearestGap(z: number): number {
  const k = Math.round((-z - A.gapFromCar) / FT / A.pitchFt - A.Y0 / A.pitchFt + 0.5);
  return Math.max(0, Math.min(A.perRow, k));
}

/**
 * Where a waiting man stands on a column line: x (m), z (m). Clear of columns, gaps and truck openings. By turns on one side
 * and the other of the line, so that neighbours are 0.83 m apart: at 0.62 m in one row, arms folded, they stood in one another.
 */
export const WAIT_SPOTS: { x: number; z: number; line: 0 | 1 | 2 }[] = (() => {
  const out: { x: number; z: number; line: 0 | 1 | 2 }[] = [];
  const pitch = 0.62, aside = 0.28;
  let side = 1;
  for (const line of [0, 1, 2] as const) {
    for (let z = wz(122); z > wz(718); z -= line === 2 ? pitch : 0.1) {
      if (line === 2) {
        // third choice: along the stock of the west bay, clear of the shafts
        if (!SHAFTS_FT.some((s) => z > wz(s.Y[1] + 2) && z < wz(s.Y[0] - 2))) out.push({ x: wx(760.6) + (side = -side) * aside, z, line });
        continue;
      }
      if (COLUMN_Z.some((c) => Math.abs(c - z) < COLUMN_HALF + COLUMN_THINGS + 0.22)) continue; // clear of what stands against the columns
      if (Math.abs(z - wz(VISITOR_Y_FT)) < 1.6 && line === 1) continue;
      if (line === 0) {
        const g = columnDodge(gapZ(nearestGap(z)));
        if (Math.abs(g - z) < 0.5) continue;
      } else if (TRUCK_OPENINGS_Z.some((m) => Math.abs(m - z) < 0.95)) continue;
      // one row, no wider than the columns: men and trucks pass on both sides
      const last = out[out.length - 1]; if (last?.line !== line || last.z - z > 0.8) out.push({ x: COLUMN_X[line] - (line ? 0.03 : 0.12), z, line });
    }
  }
  return out;
})();

/** A crossing line z moved clear of the nearest column. */
export function columnDodge(z: number, clear = COLUMN_HALF + 0.32): number {
  for (const c of COLUMN_Z) {
    const d = z - c;
    if (Math.abs(d) < clear) return c + (d >= 0 ? clear : -clear);
  }
  return z;
}

// ------------------------------------------------------------------ 1914

export const B = {
  lineX: JOHN_R.lineX.map(wx),
  railTop: JOHN_R.railTop.map((h) => h * FT),
  southZ: wz(JOHN_R.southEndY),
  /** Chain run drawn to the plan's 327 ft (S106 p.672). */
  chainEndM: 327 * FT,
  /** Where a finished chassis waits for its driver: over the motor-starting drive (s 327 to 359.5 ft). */
  starterM: 351 * FT,
  /** Man's distance from the line axis (chassis_B.json standOff 0.9 m, plus hub clearance). */
  standOff: 1.02,
  /** Next frame of a line, ready south of its entry (m before s = 0). */
  headM: -3.9,
  /** John R street track centre (between the rails 11 and 16 ft from the wall, S106 p.672). */
  streetX: wx(832.7),
  streetEndZ: wz(330),
} as const;
/**
 * Work zone of every main-line operation (metres from the south end of the line), read from the
 * scenario and its parameters (D249): equipment that serves an operation stands at `mid`. Zones and
 * so all these positions are estimates, up to about 25 m from the supply points on the 1914 plan.
 */
export const ZONES: Readonly<Record<number, { startM: number; endM: number; mid: number; z: number }>> = (() => {
  const T = [chassisB, chassisEst] as unknown as ParamTable[];
  const chain = scenarioB.transport.find((t) => t.kind === "paced_chain") as unknown as { id: string; zones: { start: { param: string }; length: { param: string } } };
  const a = paramFeet(T, chain.zones.start.param) * FT, L = paramFeet(T, chain.zones.length.param) * FT;
  const out: Record<number, { startM: number; endM: number; mid: number; z: number }> = {};
  scenarioB.stations.filter((q) => (q.position as { line?: string }).line === chain.id).forEach((q, i) => {
    const op = Number(/op(\d+)/.exec(q.ops[0])![1]), startM = a + i * L;
    out[op] = { startM, endM: startM + L, mid: startM + L / 2, z: wz(JOHN_R.southEndY) - startM - L / 2 };
  });
  return out;
})();
/**
 * The two side lines of 1914 (operations 1 and 2): lengths of rail of 8 ft, `pitch` apart, from the presses to the south. The finished frames wait on them (F180), so they go on past the end of the sketch in
 * world/src/chassisLayout.ts, by one length and by three. Estimates: no source says how or where frames waited. x and z of the first length's north end; z: where the last one ends.
 */
export const SIDE_ENDS: readonly { id: string; x: number; from: number; pitch: number; count: number; z: number }[] = CHASSIS_LAYOUT.transports.filter((t) => /side\d$/.test(t.id)).map((t) => {
  const a = polylineAt(t.path, 0), b = polylineAt(t.path, 1), BAY = 96 * 0.0254, L = wz(b.Y) - wz(a.Y), n = Math.round(L / BAY), east = !CHASSIS_LAYOUT.transports.some((q) => /side\d$/.test(q.id) && polylineAt(q.path, 0).X > a.X), count = n + (east ? 1 : 3);
  return { id: t.id, x: wx(a.X), from: wz(a.Y), pitch: L / n, count, z: wz(a.Y) + (count - 1) * (L / n) + BAY };
});
/** From the radiator table beside the line back to the platform the slide comes from (m): length of the slide on the 1914 drawing plus half the platform (cars/plant.ts). */
export const SLIDE_FOOT = (118 + 39) * 0.0254;
export const ZONE_NOTE = "Positions along the 1914 lines are estimated, up to about 25 m from the plan of April 1914.";
/** Said wherever the viewer shows that men wait (D253). */
export const WAIT_NOTE = "Many men wait in this model, with estimated operation times.";
/** Axle seat on the rail: height of the tyre contact plane above the floor for a chassis on the rails. */
export const carYOnRail = (line: number): number => B.railTop[line] + 0.03 - CAR.wheelR;

/**
 * The visitor's first place, the same in both years: between the noses of two cars of the window row
 * in 1913, between lines 1 and 2 in 1914 just past the place where the motor goes in, 11 ft from the windows,
 * at the edge of the sun. Chosen by measurement: few men stand close in front of him in either year.
 */
export const START = { x: wx(806.5), z: wz(287), eye: 1.66 } as const;
/** Up the row or the line, windows on the right (rad). */
export const START_LOOK = { yaw: -0.24, pitch: -0.1 } as const;
