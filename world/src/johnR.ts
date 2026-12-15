/**
 * Slice 2 (environment, branch env-slice2): the ground storey of the John R building around the
 * FINAL ASSEMBLY room, State B (April 1914). Expands plant.json `structure["bldg.johnR"].finalAssembly`
 * and the line parameters of sim/params/chassis_B.json into
 *  - instance transforms of the instanced John R assets (interior columns, east-facade wall bays,
 *    sash), in the same Instance form and plant frame as instances.ts, and
 *  - the derived numbers the unique geometry needs (line axes, column rows and grid lines, door
 *    bay), so the Blender build (world/blender/build_johnr.py) never recomputes them.
 * One truth: the Blender build, the packer (world/tools/pack_johnr.ts) and a future runtime loader
 * all call this function (through world/tools/expand_johnr.ts for the Python side).
 *
 * Kept apart from expandEnvInstances() on purpose: the slice 1 runtime (envBuild.ts) and its bake
 * input must not change; the John R area is a separate streaming area (plant.json
 * finalAssembly.area), wired into the runtime by the frontend.
 */
import { lengthToFeet, type Length } from './frame';
import type { Instance, InstanceSet } from './instances';
import type { PlantLayout } from './layout';

export const JOHNR_ASSETS = {
  column: 'env.johnR.column',
  bay: 'env.johnR.bay.east',
  bayDoor: 'env.johnR.bay.east_door',
  bayClosed: 'env.johnR.bay.east_closed',
  /** slice 1's upper-storey unit (15 x 5 = 75 panes, glass_window), reused unchanged */
  sash: 'env.wall.sash.16x8_5',
  sashVent: 'env.johnR.sash.16x8_5_vent',
} as const;
/** Unique assets in plant coordinates (one instance at the plant origin). */
export const JOHNR_UNIQUE = {
  shell: 'env.bldg.johnR_fa.shell',
  exterior: 'env.bldg.johnR.exterior',
  platforms: 'env.johnR.platforms_B',
  /** D128: the two west-wall shafts inside the room (plant.json finalAssembly.westShafts). */
  shafts: 'env.bldg.johnR_fa.shafts',
} as const;

/** Bay module of the facade (ft): the column spacing along the lines. */
export const JOHNR_BAY_FT = 20;

export interface ParamTable {
  params: { id: string; value: unknown; unit?: string }[];
}

/** Length parameter in feet (ft or in units only). */
export function paramFeet(tables: ParamTable[], id: string): number {
  for (const t of tables) {
    const p = t.params.find((q) => q.id === id);
    if (!p) continue;
    if (typeof p.value !== 'number') throw new Error(`${id}: not a number`);
    if (p.unit === 'ft') return p.value;
    if (p.unit === 'in') return p.value / 12;
    throw new Error(`${id}: unit ${p.unit} is not a length in ft or in`);
  }
  throw new Error(`parameter ${id} not found`);
}

/** Small deterministic hash in [0, 1) (same mixing as instances.ts hash01). */
function hash01(...k: number[]): number {
  let h = 2166136261;
  for (const v of k) {
    h ^= Math.round(v * 1000) | 0;
    h = Math.imul(h, 16777619);
    h ^= h >>> 13;
  }
  return ((h >>> 0) % 100000) / 100000;
}

export interface JohnRDerived {
  /** Line centres X (ft): No.1 (east), No.2, No.3 (west). */
  lineX: [number, number, number];
  /** Rail-top heights (ft) of lines 1, 2, 3. */
  railTop: [number, number, number];
  /** Y of the rails' south end (s = 0), ft. */
  southEndY: number;
  /** Interior column rows X (ft), and their Y lines inside the built extent. */
  rowsX: number[];
  rowsY: number[];
  /** Facade bay boundaries along the whole building (ft). */
  facadeY: number[];
  builtExtent: { X: [number, number]; Y: [number, number] };
  eastWallInner: number;
  eastWallThickness: number;
  westWallInner: number;
  westWallThickness: number;
  doorBay: [number, number];
  door: { Y: [number, number]; height: number };
  clearHeight: number;
  floorToFloor: number;
  storeys: number[];
  parapet: number;
  /**
   * D128: plan rectangles (ft) of the west-wall shafts inside the room (plant.json
   * finalAssembly.westShafts), the door of each on its east face (Y span, height) and the wall thickness.
   */
  westShafts: { id: string; X: [number, number]; Y: [number, number]; doorY: [number, number]; doorHeight: number; doorSetBack: number; wall: number }[];
}

const L = (v: unknown) => lengthToFeet(v as Length);

export function johnRDerived(plant: PlantLayout, tables: ParamTable[]): JohnRDerived {
  const st = plant.structure['bldg.johnR'];
  const fa = st.finalAssembly;
  const g = fa.columnGrid;
  const along = paramFeet(tables, g.along.param);
  const eastLine = g.eastWallLine.X as number;
  const l1 = eastLine - paramFeet(tables, 'chassis.B.line1.offset_east_wall');
  const l2 = l1 - paramFeet(tables, 'chassis.B.line_spacing.1_2');
  const l3 = l2 - paramFeet(tables, 'chassis.B.line_spacing.2_3');
  const h13 = paramFeet(tables, 'chassis.B.line1_3.rail_height');
  const h2 = paramFeet(tables, 'chassis.B.line2.rail_height');
  const pos = tables.flatMap((t) => t.params).find((p) => p.id === 'chassis.B.lines.plant_position')?.value as { rails_south_end_y_ft: number } | undefined;
  if (!pos) throw new Error('chassis.B.lines.plant_position not found');
  const rowsX = [eastLine - L(g.firstBay), eastLine - L(g.firstBay) - paramFeet(tables, g.bay.param)];
  const ext = fa.builtExtent as { X: [number, number]; Y: [number, number] };
  const phase = L(g.phaseY);
  const fp = plant.buildings.find((b) => b.id === 'bldg.johnR')!.footprint;
  // grid lines: phase + k * along, inside the built extent (rows) and over the building length (facade);
  // the facade runs from the first grid line at or south of the footprint's south wall +-5 ft
  const k0 = Math.ceil((fp.Y[0] - 5 - phase) / along - 1e-9);
  const k1 = Math.floor((fp.Y[1] + 5 - phase) / along + 1e-9);
  const facadeY: number[] = [];
  for (let k = k0; k <= k1; k++) facadeY.push(+(phase + k * along).toFixed(3));
  const rowsY = facadeY.filter((y) => y >= ext.Y[0] - 1e-6 && y <= ext.Y[1] + 1e-6);
  const door = fa.doorD as { Y: [number, number]; height: Length };
  const dc = (door.Y[0] + door.Y[1]) / 2;
  const bi = facadeY.findIndex((y, i) => i + 1 < facadeY.length && y <= dc && dc < facadeY[i + 1]);
  if (bi < 0) throw new Error('door D lies outside the facade bays');
  const ew = fa.eastWall;
  const sh = st.storeyHeights as { ft: number[]; parapet: number };
  const ws = fa.westShafts as {
    shafts: { id: string; Y: [number, number] }[]; depthFromWestWallInner: Length; wall: { thickness: Length };
    door: { width: Length; height: Length; leafSetBack: Length };
  } | undefined;
  const xw = fa.westWall.innerFace.X as number;
  const westShafts = (ws?.shafts ?? []).map((q) => {
    const dw = L(ws!.door.width);
    const yc = q.Y[0] + (q.Y[1] - q.Y[0]) / 4; // centre of the south cell (plant.json westShafts.door.at)
    return {
      id: q.id, X: [xw, +(xw + L(ws!.depthFromWestWallInner)).toFixed(3)] as [number, number], Y: q.Y,
      doorY: [+(yc - dw / 2).toFixed(3), +(yc + dw / 2).toFixed(3)] as [number, number],
      doorHeight: L(ws!.door.height), doorSetBack: L(ws!.door.leafSetBack), wall: L(ws!.wall.thickness),
    };
  });
  return {
    lineX: [l1, l2, l3].map((x) => +x.toFixed(3)) as [number, number, number],
    railTop: [h13, h2, h13],
    southEndY: pos.rails_south_end_y_ft,
    rowsX: rowsX.map((x) => +x.toFixed(3)),
    rowsY,
    facadeY,
    builtExtent: ext,
    eastWallInner: eastLine,
    eastWallThickness: L(ew.thickness),
    westWallInner: fa.westWall.innerFace.X as number,
    westWallThickness: L(fa.westWall.innerFace.thickness),
    doorBay: [facadeY[bi], facadeY[bi + 1]],
    door: { Y: door.Y, height: L(door.height) },
    clearHeight: L(fa.groundStorey.clearHeight),
    floorToFloor: L(fa.groundStorey.floorToFloor),
    storeys: sh.ft,
    parapet: sh.parapet,
    westShafts,
  };
}

/**
 * Instances of the John R assets. Wall bays: local X [0, 20] along the wall, facade plane at local
 * Y = 0 facing local +Y; on the east facade rotZ -90 (local +Y -> plant +X, local +X -> plant -Y),
 * origin at the bay's north end on the facade plane (X = east wall inner face + thickness).
 * Sash: as slice 1's wall bays (bottom-left corner of the opening, same transform as the bay,
 * offset inside the bay's local frame).
 */
export type JohnRInstanceSet = InstanceSet & { derived: JohnRDerived };

export function expandJohnRInstances(plant: PlantLayout, tables: ParamTable[]): JohnRInstanceSet {
  const d = johnRDerived(plant, tables);
  const fa = plant.structure['bldg.johnR'].finalAssembly;
  const A: Record<string, Instance[]> = {};
  const push = (id: string, i: Instance) => (A[id] ??= []).push(i);
  const inst = (X: number, Y: number, rotZ = 0, Z = 0): Instance => ({ X: +X.toFixed(4), Y: +Y.toFixed(4), Z: +Z.toFixed(4), rotZ, sx: 1, sy: 1, sz: 1 });

  // interior columns on both rows, every grid line of the built extent
  for (const x of d.rowsX) for (const y of d.rowsY) push(JOHNR_ASSETS.column, inst(x, y));

  // east facade, whole building length
  const facadeX = d.eastWallInner + d.eastWallThickness;
  const ew = fa.eastWall;
  const sashW = L(ew.pierWidth.sashWidth);
  const sill = L(ew.pierWidth.sill);
  const vent = ew.ventShare.value as number;
  const [ey0, ey1] = d.builtExtent.Y;
  for (let i = 0; i + 1 < d.facadeY.length; i++) {
    const ya = d.facadeY[i];
    const yb = d.facadeY[i + 1];
    const scale = (yb - ya) / JOHNR_BAY_FT;
    if (Math.abs(scale - 1) > 1e-6) throw new Error(`facade bay ${ya}-${yb} is not ${JOHNR_BAY_FT} ft`);
    const inside = ya >= ey0 - 1e-6 && yb <= ey1 + 1e-6;
    const isDoor = ya === d.doorBay[0];
    const id = isDoor ? JOHNR_ASSETS.bayDoor : inside ? JOHNR_ASSETS.bay : JOHNR_ASSETS.bayClosed;
    const w = inst(facadeX, yb, -90);
    push(id, w);
    let z = 0;
    d.storeys.forEach((h, s) => {
      if (!(isDoor && s === 0)) {
        // local (lx, 0, lz) of the opening's bottom-left corner -> plant (rotZ -90: lx runs south)
        const lx = (JOHNR_BAY_FT - sashW) / 2;
        const sid = hash01(i, s, 7) < vent ? JOHNR_ASSETS.sashVent : JOHNR_ASSETS.sash;
        push(sid, inst(facadeX, yb - lx, -90, z + sill));
      }
      z += h;
    });
  }
  // unique pieces, one each, at the plant origin (State B platforms carry state)
  push(JOHNR_UNIQUE.shell, inst(0, 0));
  push(JOHNR_UNIQUE.exterior, inst(0, 0));
  push(JOHNR_UNIQUE.platforms, { ...inst(0, 0), state: 'B' });
  if (d.westShafts.length) push(JOHNR_UNIQUE.shafts, inst(0, 0));
  return { schema: 'instances/0.1', generatedFrom: 'world/layout/plant.json (bldg.johnR.finalAssembly) + sim/params/chassis_B.json', assets: A, derived: d };
}

/** Line coordinate (world_layout chassis_B.json lineCoordinate) to plant feet. */
export function lineToPlant(d: JohnRDerived, line: 1 | 2 | 3, sM: number, lM = 0, hM = 0): { X: number; Y: number; Z: number } {
  const ft = 0.3048;
  return { X: d.lineX[line - 1] - lM / ft, Y: d.southEndY + sM / ft, Z: d.railTop[line - 1] + hM / ft };
}
