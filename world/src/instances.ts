/**
 * Expands the structural data of plant.json into instance transforms for the instanced
 * environment assets (columns, roof tiles, trusses, craneway bays, wall bays, sash).
 * One truth: the Blender preview, the glTF packer and the runtime all use this function.
 *
 * Instance transforms are in the plant frame (feet): position of the asset origin, rotation
 * about plant +Z in degrees (counter-clockwise from above), scale along plant X, Y, Z of the
 * asset's local axes (assets are authored with local +X east, +Y north, +Z up before rotation).
 */
import { lengthToFeet } from './frame';
import { building, type PlantLayout } from './layout';

export interface Instance {
  X: number;
  Y: number;
  Z: number;
  rotZ: number;
  sx: number;
  sy: number;
  sz: number;
}

export interface InstanceSet {
  schema: 'instances/0.1';
  generatedFrom: string;
  assets: Record<string, Instance[]>;
}

/** Asset ids (docs/interfaces/world_scene.md §5). */
export const ENV_ASSETS = {
  column: 'env.shop.column',
  tile: 'env.shop.sawtooth_tile',
  truss: 'env.shop.valley_truss.20ft',
  craneBay: 'env.craneway.bay',
  wall2: 'env.wall.bay_2storey',
  wall4: 'env.wall.bay_4storey',
  sash14x10: 'env.wall.sash.14x10',
  sash16x11: 'env.wall.sash.16x11_5',
  sash16x8: 'env.wall.sash.16x8_5',
} as const;

/** Nominal module of the instanced roof tile, truss segment, craneway bay and wall bay (ft). */
export const MODULE_FT = 20;
/** Nominal width of the craneway bay asset (ft), equal to Craneway No. 1 (X 427-483). */
export const CRANEWAY_WIDTH_FT = 56;

/** Wall-bay geometry needed to place the sash in its openings (ft, asset-local). */
export const WALL2 = { pier: 3, sill: 3.5, storeys: [16, 14], parapet: 3, sash: { w: 14, h: 10 } };
export const WALL4 = { pier: 2, sill: 3, storeys: [16, 13, 13, 13], parapet: 4, sashGround: { w: 16, h: 11.5 }, sashUpper: { w: 16, h: 8.5 } };

const r6 = (v: number) => Math.round(v * 1e6) / 1e6;
const inst = (X: number, Y: number, rotZ = 0, sx = 1, sy = 1, sz = 1, Z = 0): Instance => ({
  X: r6(X), Y: r6(Y), Z: r6(Z), rotZ, sx: r6(sx), sy: r6(sy), sz: r6(sz),
});

/** Splits [a, b] into n modules of about `mod` ft; returns start positions and the common scale. */
export function divide(a: number, b: number, mod = MODULE_FT): { starts: number[]; scale: number } {
  const span = b - a;
  if (!(span > 0)) throw new Error(`empty span ${a}..${b}`);
  const n = Math.max(1, Math.round(span / mod));
  const len = span / n;
  return { starts: Array.from({ length: n }, (_, i) => a + i * len), scale: len / mod };
}

function overlaps(a0: number, a1: number, b0: number, b1: number): boolean {
  return a0 < b1 - 1e-6 && b0 < a1 - 1e-6;
}

export function expandEnvInstances(plant: PlantLayout): InstanceSet {
  const shop = plant.structure['bldg.shop'];
  const grid = shop.columnGrid;
  const pitch = lengthToFeet(shop.roof.toothPitch);
  if (Math.abs(pitch - MODULE_FT) > 1e-9) throw new Error(`tooth pitch ${pitch} ft differs from the tile module ${MODULE_FT} ft; regenerate the tile asset`);
  const cw1 = building(plant, 'bldg.craneway1').footprint;
  const cw2 = building(plant, 'bldg.craneway2').footprint;
  const johnR = building(plant, 'bldg.johnR').footprint;

  // Y lines (valleys) from the south wall to the last full tooth before yEnd.
  const yLines: number[] = [];
  for (let y = grid.yStart; y <= grid.yEnd + 1e-9; y += grid.yPitch) yLines.push(y);
  const ySouth = yLines[0];
  const yNorth = yLines[yLines.length - 1];

  // Craneway No. 2 occupies whole teeth: snap its footprint to the nearest Y lines
  // (568-621 on the plan -> 570-630; the 9-ft shift at the north side exceeds the ±5 ft scaling error, see report).
  const nearest = (v: number) => yLines.reduce((b, y) => (Math.abs(y - v) < Math.abs(b - v) ? y : b), yLines[0]);
  const c2y0 = nearest(cw2.Y[0]);
  const c2y1 = nearest(cw2.Y[1]);
  const c2x0 = cw1.X[1];
  const c2x1 = johnR.X[0];

  // X lines of the two shop halves.
  const east = [...grid.xLines_east].sort((a: number, b: number) => a - b).concat([grid.xEnd_east]);
  const west = [grid.xEnd_west, ...[...grid.xLines_west].sort((a: number, b: number) => a - b)];
  const halves = [east, west];

  const A: Record<string, Instance[]> = {};
  const push = (id: string, i: Instance) => (A[id] ??= []).push(i);

  const inCw2 = (x0: number, x1: number, y0: number, y1: number) => overlaps(x0, x1, c2x0, c2x1) && overlaps(y0, y1, c2y0, c2y1);

  for (const lines of halves) {
    // roof tiles and truss segments per span between X lines
    for (let s = 0; s + 1 < lines.length; s++) {
      const { starts, scale } = divide(lines[s], lines[s + 1]);
      for (const x0 of starts) {
        const x1 = x0 + scale * MODULE_FT;
        for (let k = 0; k + 1 < yLines.length; k++) {
          const y0 = yLines[k];
          if (inCw2(x0, x1, y0, y0 + pitch)) continue;
          push(ENV_ASSETS.tile, inst(x0, y0, 0, scale));
        }
        for (const y of yLines) {
          // trusses strictly inside craneway No. 2 are omitted; its edge lines keep theirs
          if (inCw2(x0, x1, y, y) && y > c2y0 && y < c2y1) continue;
          push(ENV_ASSETS.truss, inst(x0, y, 0, scale));
        }
      }
    }
    // interior columns: X lines that are not craneway lines or end walls, Y lines that are not walls
    const interiorX = lines.filter((x) => x !== grid.xEnd_east && x !== grid.xEnd_west && x !== cw1.X[0] && x !== cw1.X[1]);
    for (const x of interiorX) {
      for (const y of yLines) {
        if (y === ySouth || y === yNorth) continue;
        if (x > c2x0 && x < c2x1 && y > c2y0 && y < c2y1) continue;
        push(ENV_ASSETS.column, inst(x, y));
      }
    }
  }

  // Craneway No. 1: bays along Y, centred on the craneway axis, one module south of the shop.
  const cw1Axis = (cw1.X[0] + cw1.X[1]) / 2;
  const cw1Across = (cw1.X[1] - cw1.X[0]) / CRANEWAY_WIDTH_FT;
  const cw1y0 = ySouth - MODULE_FT;
  // modelled only as far as the shop's north wall (end wall in the shell asset); beyond it is out of view
  const cw1y1 = Math.min(cw1.Y[1], yNorth);
  const d1 = divide(cw1y0, cw1y1);
  for (const y of d1.starts) push(ENV_ASSETS.craneBay, inst(cw1Axis, y, 0, cw1Across, d1.scale));
  // Craneway No. 2: bays along X (rotated −90°: local +Y -> plant +X, local +X -> plant −Y).
  const cw2Axis = (c2y0 + c2y1) / 2;
  const cw2Across = (c2y1 - c2y0) / CRANEWAY_WIDTH_FT;
  const d2 = divide(c2x0, c2x1);
  for (const x of d2.starts) push(ENV_ASSETS.craneBay, inst(x, cw2Axis, -90, cw2Across, d2.scale));

  // Wall bays. Local frame of a wall bay: X [0, 20] along the wall, facade plane at Y = 0 facing +Y.
  const wallRun = (a: number, b: number, place: (s: number, scale: number) => Instance, id: string, sashes: (w: Instance) => void) => {
    const d = divide(a, b);
    for (const s of d.starts) {
      const w = place(s, d.scale);
      push(id, w);
      sashes(w);
    }
  };
  // Sash placement inside a wall bay, in asset-local coordinates, transformed by the bay's instance.
  const local = (w: Instance, lx: number, ly: number, lz: number): Instance => {
    const t = (w.rotZ * Math.PI) / 180;
    const ax = lx * w.sx;
    const ay = ly * w.sy;
    return inst(w.X + ax * Math.cos(t) - ay * Math.sin(t), w.Y + ax * Math.sin(t) + ay * Math.cos(t), w.rotZ, w.sx, 1, 1, w.Z + lz);
  };
  // Sash asset origin: bottom-left corner of the opening on the facade plane; scaled with its bay.
  const sash2 = (w: Instance) => {
    let z = 0;
    for (const h of WALL2.storeys) {
      push(ENV_ASSETS.sash14x10, local(w, (MODULE_FT - WALL2.sash.w) / 2, 0, z + WALL2.sill));
      z += h;
    }
  };
  const sash4 = (w: Instance) => {
    let z = 0;
    WALL4.storeys.forEach((h, i) => {
      const s = i === 0 ? WALL4.sashGround : WALL4.sashUpper;
      push(i === 0 ? ENV_ASSETS.sash16x11 : ENV_ASSETS.sash16x8, local(w, (MODULE_FT - s.w) / 2, 0, z + WALL4.sill));
      z += h;
    });
  };
  // Manchester wing north face, both shop halves (faces +Y, rotZ 0).
  for (const [a, b] of [[west[0], cw1.X[0]], [cw1.X[1], east[east.length - 1]]]) {
    wallRun(a, b, (s, sc) => inst(s, ySouth, 0, sc), ENV_ASSETS.wall2, sash2);
  }
  // North end wall of the shop (faces −Y, rotZ 180: local X runs west, so start at the east end).
  for (const [a, b] of [[west[0], cw1.X[0]], [cw1.X[1], east[east.length - 1]]]) {
    wallRun(a, b, (s, sc) => inst(s + sc * MODULE_FT, yNorth, 180, sc), ENV_ASSETS.wall2, sash2);
  }
  // John R building west face (faces −X, rotZ 90: local X runs north).
  wallRun(ySouth, yNorth, (s, sc) => inst(johnR.X[0], s, 90, sc), ENV_ASSETS.wall4, sash4);
  // Building A east strip, east face (faces +X, rotZ −90: local X runs south).
  wallRun(ySouth, yNorth, (s, sc) => inst(west[0], s + sc * MODULE_FT, -90, sc), ENV_ASSETS.wall4, sash4);

  return { schema: 'instances/0.1', generatedFrom: 'world/layout/plant.json', assets: A };
}
