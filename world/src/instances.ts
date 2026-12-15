/**
 * Expands the structural data of plant.json into instance transforms for the instanced
 * environment assets (columns, roof tiles, girders, craneway bays, wall bays, sash, lamps,
 * tarpaulins, column marks) and the line shafting (mach.shafting.*), which is structural to
 * the look of the room. One truth: the Blender preview, the glTF packer and the runtime all
 * use this function.
 *
 * Instance transforms are in the plant frame (feet): position of the asset origin, rotation
 * about plant +Z in degrees (counter-clockwise from above), scale along the asset's local
 * X, Y, Z axes (assets are authored with local +X east, +Y north, +Z up before rotation).
 * Rotation r maps local (lx, ly) to plant (lx cos r − ly sin r, lx sin r + ly cos r).
 */
import { lengthToFeet, type Length } from './frame';
import { building, type PlantLayout } from './layout';

export interface Instance {
  X: number;
  Y: number;
  Z: number;
  rotZ: number;
  sx: number;
  sy: number;
  sz: number;
  /** optional per-instance text, e.g. the sectional mark painted on a column */
  label?: string;
  /** Pendant lamps only (envBuild.ts lampPlacement; light_pass.py add_lamps): false = burnt out or switched off. */
  lit?: boolean;
  /** Pendant lamps only: drop change in ft (+ up), moves the whole pendant and its bulb. */
  dZ?: number;
  /** Pendant lamps only: swing from vertical about the hanger (degrees) and its plan direction (degrees, local frame). */
  tiltDeg?: number;
  tiltAzDeg?: number;
  /**
   * Tarpaulins only (plant.json tarpaulins.extents): the one state this instance stands in;
   * absent = both states. The runtime (envBuild.ts) draws it with that state only.
   */
  state?: 'A' | 'B';
}

export interface InstanceSet {
  schema: 'instances/0.1';
  generatedFrom: string;
  assets: Record<string, Instance[]>;
}

/** Asset ids (docs/interfaces/world_scene.md §5). */
export const ENV_ASSETS = {
  column: 'env.shop.column',
  mark: 'env.shop.column_mark',
  tile: 'env.shop.sawtooth_tile',
  girder: 'env.shop.girder.20ft',
  lamp: 'env.shop.lamp_pendant',
  tarp: 'env.shop.tarpaulin',
  /** a state's band of shallow sheets (plant.json tarpaulins.extents.<state>.band; R001, environment pass 11) */
  tarpBand: 'env.shop.tarpaulin_band',
  craneBay: 'env.craneway.bay',
  wall2: 'env.wall.bay_2storey',
  wall4: 'env.wall.bay_4storey',
  sash14x10: 'env.wall.sash.14x10',
  sash16x11: 'env.wall.sash.16x11_5',
  sash16x8: 'env.wall.sash.16x8_5',
} as const;

/** Line shafting, class mach (world_scene.md §5: line shafts belong under `mach`). */
export const SHAFT_ASSETS = {
  shaft: 'mach.shafting.line_shaft.20ft',
  pulley24: 'mach.shafting.pulley.d24',
  pulley36: 'mach.shafting.pulley.d36',
  belt: 'mach.shafting.belt_drop',
} as const;

/**
 * Env instances that expandEnvInstances() keeps (its order and output are the bake's instance
 * contract and the input of the dressing and background clearances) but that the runtime does not
 * draw. Each is one explicit, cited exclusion matched by asset and exact plan position (a match
 * tolerance of 1e-3 ft); world/test/envDrawExclusion.test.ts requires exactly one match each, so a
 * layout change that moves the slot fails the test instead of silently skipping another instance.
 * The pulley hash and seed are unchanged, so no other pulley, shaft or belt moves.
 * `layer` says which laid-out set the instance belongs to: "env" (expandEnvInstances, drawn by
 * envBuild.ts buildEnv) or "dressing" (expandDressing over dressing_se.json, drawn by buildDressing;
 * `placement` then names the dressing_se.json placement id the match must equal).
 */
export const ENV_DRAW_EXCLUSIONS: readonly { layer: 'env' | 'dressing'; asset: string; X: number; Y: number; placement?: string; why: string }[] = [
  {
    // south-east block, girder row Y 141.5 (j 5), segment X 582.23-602.08 (i 5), first pulley slot (k 0, 8 ft x scale)
    layer: 'env',
    asset: SHAFT_ASSETS.pulley24,
    X: 590.169231,
    Y: 141.5,
    why: 'Machinery pass 28, D144 ruling 3: a procedural 24-in shaft pulley from the slot hash (instances.ts), no source; R004\'s plate (S001 p.110 lower, leaf 133) shows straight members and no disc where it projects (upper left, centre about (16-51, 41-54) of the 678 x 358 crop): docs/research/r004_camera_resolve.md section 5, corner pulleys.',
  },
  {
    // the far hall's line-bay hung shaft on frame line Y 149.556 (make_background.ts section 10): an undriven 24-in
    // filler pulley from the seeded slot order (no belt, no machine hangs on it)
    layer: 'dressing',
    asset: SHAFT_ASSETS.pulley24,
    X: 583.731,
    Y: 149.556,
    placement: 'far.far_line_bay_shafting.05',
    why: 'Machinery pass 28, D145 ruling 3: a procedural 24-in pulley (seeded slot order, make_background.ts section 10), no source, whose rim the sourced member bg.r112_member.01 passes through (0.002 ft from its axis). The member is read from two plates; R112\'s plate (S001 p.107 lower, leaf 130) shows its band ending cleanly on top of the post with no disc there (docs/research/r112_camera_resolve.md section 4), so the sourced object wins.',
  },
];

/** True when `i` of asset `id` in `layer` is one of ENV_DRAW_EXCLUSIONS (laid out, not drawn). */
export function isEnvDrawExcluded(id: string, i: { X: number; Y: number }, layer: 'env' | 'dressing' = 'env'): boolean {
  return ENV_DRAW_EXCLUSIONS.some((e) => e.layer === layer && e.asset === id && Math.abs(e.X - i.X) < 1e-3 && Math.abs(e.Y - i.Y) < 1e-3);
}

/** Ids retired by the second pass (removed from the manifest by the packer). */
// bake 17: env.shop.tarpaulin_deep (the State A deep sheet of environment pass 10, replaced by the
// band in pass 11, D070/D071) is no longer built, packed or baked.
export const RETIRED_ASSETS = ['env.shop.valley_truss.20ft', 'env.shop.screen_dark.20ft', 'env.shop.tarpaulin_deep'];

/** Nominal module of the instanced roof tile, girder, craneway bay and wall bay (ft). */
export const MODULE_FT = 20;
/** Nominal width of the craneway bay asset (ft), equal to Craneway No. 1 (X 427-483). */
export const CRANEWAY_WIDTH_FT = 56;
/** Interface rule (world_scene.md §12): instance scale within ±10 % of 1. */
export const MAX_SCALE_DEV = 0.1;

/** Wall-bay geometry needed to place the sash in its openings (ft, asset-local). */
export const WALL2 = { pier: 3, sill: 3.5, storeys: [16, 14], parapet: 3, sash: { w: 14, h: 10 } };
export const WALL4 = { pier: 2, sill: 3, storeys: [16, 13, 13, 13], parapet: 4, sashGround: { w: 16, h: 11.5 }, sashUpper: { w: 16, h: 8.5 } };

/** Departments of the south-east block whose line shafting drives machines (belt drops). */
export const MACHINING_DEPTS = [
  'bldg.shop.cylinder_machining', 'bldg.shop.cylinder_head', 'bldg.shop.piston', 'bldg.shop.brake_band',
  'bldg.shop.piston_ring', 'bldg.shop.differential_case', 'bldg.shop.differential_gear',
  'bldg.shop.differential_gears', 'bldg.shop.pressed_steel', 'bldg.shop.tool_room',
];

export interface ShopBlock {
  id: string;
  X: [number, number];
  Y: [number, number];
  ridgeDirection: 'E-W' | 'N-S';
  /** Plant direction the steep glazed face of every tooth looks to (plant.json; read by tileTransform). */
  glazingFaces: 'N' | 'E' | 'S' | 'W';
}

/**
 * Transform of one sawtooth tile covering the plan cell [x, x + lx] x [y, y + ly] (ft) of a block,
 * from the block's ridge direction and glazing side (plant.json `glazingFaces`); ex and ey are the
 * cell's scales along plant X and Y (lx = ex * MODULE_FT, ly = ey * MODULE_FT). The tile asset
 * (build_env.py sawtooth_tile) is one tooth: local X along the ridge (20 ft), local +Y the way its
 * glazing faces, origin at the local (0, 0) corner. sx scales along the ridge, sy across it.
 * Ridges E-W take glazing N or S; ridges N-S take E or W; any other pairing is refused.
 *   N: rotZ 0, origin at the cell's south-west corner (local +Y -> plant +Y);
 *   S: rotZ 180, origin at the north-east corner (local +Y -> plant -Y);
 *   E: rotZ -90, origin at the north-west corner (local +Y -> plant +X, local +X -> plant -Y);
 *   W: rotZ 90, origin at the south-east corner (local +Y -> plant -X, local +X -> plant +Y).
 */
export function tileTransform(
  b: Pick<ShopBlock, 'id' | 'ridgeDirection' | 'glazingFaces'>, x: number, y: number, ex: number, ey: number,
): { X: number; Y: number; rotZ: number; sx: number; sy: number } {
  const g = b.glazingFaces;
  const ok = b.ridgeDirection === 'E-W' ? g === 'N' || g === 'S' : b.ridgeDirection === 'N-S' ? g === 'E' || g === 'W' : false;
  if (!ok) throw new Error(`block ${b.id}: glazingFaces "${g}" does not fit ridgeDirection "${b.ridgeDirection}" (E-W ridges glaze N or S, N-S ridges E or W)`);
  const lx = ex * MODULE_FT;
  const ly = ey * MODULE_FT;
  switch (g) {
    case 'N': return { X: x, Y: y, rotZ: 0, sx: ex, sy: ey };
    case 'S': return { X: x + lx, Y: y + ly, rotZ: 180, sx: ex, sy: ey };
    case 'E': return { X: x, Y: y + ly, rotZ: -90, sx: ey, sy: ex };
    default: return { X: x + lx, Y: y, rotZ: 90, sx: ey, sy: ex };
  }
}

const r6 = (v: number) => Math.round(v * 1e6) / 1e6;
const inst = (X: number, Y: number, rotZ = 0, sx = 1, sy = 1, sz = 1, Z = 0, label?: string): Instance => {
  const i: Instance = { X: r6(X), Y: r6(Y), Z: r6(Z), rotZ, sx: r6(sx), sy: r6(sy), sz: r6(sz) };
  if (label !== undefined) i.label = label;
  return i;
};

/** Splits [a, b] into n modules of about `mod` ft; returns start positions and the common scale. */
export function divide(a: number, b: number, mod = MODULE_FT): { starts: number[]; scale: number } {
  const span = b - a;
  if (!(span > 0)) throw new Error(`empty span ${a}..${b}`);
  const n = Math.max(1, Math.round(span / mod));
  const len = span / n;
  return { starts: Array.from({ length: n }, (_, i) => a + i * len), scale: len / mod };
}

/** Deterministic hash in [0, 1) of integers (stable pulley layout across runs). */
export function hash01(...k: number[]): number {
  let h = 2166136261;
  for (const v of k) {
    h ^= v + 0x9e3779b9 + (h << 6) + (h >>> 2);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return (h >>> 0) / 4294967296;
}

export function shopBlocks(plant: PlantLayout): ShopBlock[] {
  const b = plant.structure['bldg.shop'].blocks as ShopBlock[];
  if (!Array.isArray(b) || b.length === 0) throw new Error('structure.bldg.shop.blocks missing');
  return b;
}

/**
 * Tarpaulin sheets from plant.json `structure.bldg.shop.tarpaulins.extents`: per state an X
 * extent (ft) on the girder row north of the line, divided into girder-bay modules. A sheet with
 * the same start and width in both states stands in both (no state tag); any other sheet carries
 * the one state it belongs to. Sorted by X, then state; one-state sheets after shared ones at
 * the same X. A per-state lower edge (extents.<state>.bottomHeight, environment pass 10's deep
 * sheet env.shop.tarpaulin_deep) is retired since bake 17 (no asset is built for it) and is
 * refused; instance scale stays within MAX_SCALE_DEV (world_scene.md §12).
 * A state with a band (extents.<state>.band, environment pass 11: R001's shallow pale band) hangs
 * one ENV_ASSETS.tarpBand at X[0], unscaled: the band asset carries its sheets' own extents and
 * heights (build_env.py tarpaulin_band). Only one state may have a band (one band asset).
 */
export function tarpaulinSheets(plant: PlantLayout): { X: number; sx: number; asset: string; state?: 'A' | 'B' }[] {
  const tp = plant.structure['bldg.shop'].tarpaulins as { extents?: unknown } | undefined;
  const ext = tp?.extents as Record<'A' | 'B', { X: [number, number]; bottomHeight?: Length; band?: unknown }> | undefined;
  if (!ext?.A?.X || !ext?.B?.X) throw new Error('structure.bldg.shop.tarpaulins.extents.A/B.X missing');
  if (ext.A.bottomHeight || ext.B.bottomHeight) throw new Error('tarpaulins.extents.<state>.bottomHeight: the deep sheet asset env.shop.tarpaulin_deep is retired (bake 17); use a band');
  if (ext.A.band && ext.B.band) throw new Error('tarpaulins.extents: only one state may hang a band (one band asset)');
  const per = (s: 'A' | 'B') => {
    if (ext[s].band) return [{ X: r6(ext[s].X[0]), sx: 1, asset: ENV_ASSETS.tarpBand as string }];
    const d = divide(ext[s].X[0], ext[s].X[1]);
    return d.starts.map((x) => ({ X: r6(x), sx: r6(d.scale), asset: ENV_ASSETS.tarp as string }));
  };
  const a = per('A');
  const b = per('B');
  const same = (p: { X: number; sx: number; asset: string }, q: { X: number; sx: number; asset: string }) => Math.abs(p.X - q.X) < 1e-6 && Math.abs(p.sx - q.sx) < 1e-6 && p.asset === q.asset;
  const out: { X: number; sx: number; asset: string; state?: 'A' | 'B' }[] = [];
  for (const p of a) out.push(b.some((q) => same(p, q)) ? { ...p } : { ...p, state: 'A' });
  for (const q of b) if (!a.some((p) => same(p, q))) out.push({ ...q, state: 'B' });
  return out.sort((p, q) => p.X - q.X || (p.state ? 1 : 0) - (q.state ? 1 : 0) || (p.state ?? '').localeCompare(q.state ?? ''));
}

const inside = (x: number, y: number, fp: { X: number[]; Y: number[] }) => x >= fp.X[0] && x <= fp.X[1] && y >= fp.Y[0] && y <= fp.Y[1];

export function expandEnvInstances(plant: PlantLayout): InstanceSet {
  const shop = plant.structure['bldg.shop'];
  const pitch = lengthToFeet(shop.roof.toothPitch);
  if (Math.abs(pitch - MODULE_FT) > 1e-9) throw new Error(`tooth pitch ${pitch} ft differs from the tile module ${MODULE_FT} ft; regenerate the tile asset`);
  const blocks = shopBlocks(plant);
  const cw1 = building(plant, 'bldg.craneway1').footprint;
  const cw2 = building(plant, 'bldg.craneway2').footprint;
  const johnR = building(plant, 'bldg.johnR').footprint;
  const se = blocks.find((b) => b.id === 'se')!;
  const west = blocks.find((b) => b.id === 'west')!;
  const ne = blocks.find((b) => b.id === 'ne')!;
  const rowStart = shop.columnGrid.se.rowStart as number;
  const rowPitch = shop.columnGrid.se.rowPitch as number;
  const lineBay = shop.floor.lineFinish.area as { X: [number, number]; Y: [number, number] };
  const depts = plant.departments.filter((d) => MACHINING_DEPTS.includes(d.id));

  const A: Record<string, Instance[]> = {};
  const push = (id: string, i: Instance) => (A[id] ??= []).push(i);

  const tile = (b: ShopBlock, x: number, y: number, ex: number, ey: number) => {
    const t = tileTransform(b, x, y, ex, ey);
    push(ENV_ASSETS.tile, inst(t.X, t.Y, t.rotZ, t.sx, t.sy));
  };
  for (const b of blocks) {
    const letter = b.id === 'west' ? 'W' : b.id === 'se' ? 'S' : 'N';
    if (b.ridgeDirection === 'E-W') {
      // teeth across Y (valleys E-W), tiles along X; glazing side from plant.json (tileTransform)
      const dx = divide(b.X[0], b.X[1]);
      const dy = divide(b.Y[0], b.Y[1]);
      const lx = dx.scale * MODULE_FT;
      const ly = dy.scale * MODULE_FT;
      for (const x of dx.starts) for (const y of dy.starts) tile(b, x, y, dx.scale, dy.scale);
      // girder rows run N-S on the interior X lines, one segment per tooth (rotZ 90: local +X -> plant +Y)
      const xLines = dx.starts.slice(1);
      const yValleys = dy.starts.slice(1);
      xLines.forEach((x, i) => {
        for (const y of dy.starts) push(ENV_ASSETS.girder, inst(x, y, 90, dy.scale));
        yValleys.forEach((y, j) => {
          push(ENV_ASSETS.column, inst(x, y, 90));
          push(ENV_ASSETS.mark, inst(x, y, 90, 1, 1, 1, 0, `${letter}${j + 1}-${i + 1}`));
        });
      });
      // one lamp per bay centre
      for (const x of dx.starts) for (const y of dy.starts) push(ENV_ASSETS.lamp, inst(x + lx / 2, y + ly / 2));
    } else {
      // teeth across X (valleys N-S), tiles along Y; glazing side from plant.json (tileTransform:
      // E = rotZ −90, origin at the north end of the tile; W = rotZ 90, origin at the south end)
      const dx = divide(b.X[0], b.X[1]);
      const dy = divide(b.Y[0], b.Y[1]);
      const lx = dx.scale * MODULE_FT;
      const ly = dy.scale * MODULE_FT;
      for (const x of dx.starts) for (const y of dy.starts) tile(b, x, y, dx.scale, dy.scale);
      const rows: number[] = [];
      for (let y = rowStart; y < b.Y[1] - 1e-9; y += rowPitch) if (y > b.Y[0]) rows.push(y);
      const xValleys = dx.starts.slice(1);
      rows.forEach((y, j) => {
        for (const x of dx.starts) push(ENV_ASSETS.girder, inst(x, y, 0, dx.scale));
        xValleys.forEach((x, i) => {
          push(ENV_ASSETS.column, inst(x, y, 0));
          push(ENV_ASSETS.mark, inst(x, y, 0, 1, 1, 1, 0, `${letter}${j + 1}-${i + 1}`));
        });
      });
      // lamps: one per bay centre between girder rows (and the walls), except along the
      // transmission-assembly bay, which gets a row every 10 ft on its centre line instead
      const yEdges = [b.Y[0], ...rows, b.Y[1]];
      const lineY = (lineBay.Y[0] + lineBay.Y[1]) / 2;
      for (let k = 0; k + 1 < yEdges.length; k++) {
        const yc = (yEdges[k] + yEdges[k + 1]) / 2;
        for (const x of dx.starts) {
          const xc = x + lx / 2;
          if (b === se && inside(xc, yc, lineBay)) continue;
          push(ENV_ASSETS.lamp, inst(xc, yc));
        }
      }
      if (b === se) {
        for (let x = lineBay.X[0] + 5; x < lineBay.X[1]; x += 10) push(ENV_ASSETS.lamp, inst(x, lineY));
        // line shafting under every girder row of the south-east block
        rows.forEach((y, j) => {
          dx.starts.forEach((x, i) => {
            push(SHAFT_ASSETS.shaft, inst(x, y, 0, dx.scale));
            // pulleys: 1-3 per segment on slots clear of the two drop hangers (at 5 and 15 ft)
            const slots = [2.5, 8, 11, 12.5, 17.5];
            const n = 1 + Math.floor(hash01(j, i, 1) * 3);
            const start = Math.floor(hash01(j, i, 2) * slots.length);
            for (let k = 0; k < n; k++) {
              const s = slots[(start + k * 2) % slots.length] * dx.scale;
              const px = x + s;
              const big = hash01(j, i, k, 3) < 0.3;
              push(big ? SHAFT_ASSETS.pulley36 : SHAFT_ASSETS.pulley24, inst(px, y));
              if (!big && depts.some((d) => inside(px, y, d.footprint))) {
                push(SHAFT_ASSETS.belt, inst(px, y, hash01(j, i, k, 4) < 0.5 ? 0 : 180));
              }
            }
          });
        });
        // tarpaulins hung from the girder row north of the line, over the X extent of each state
        const tRow = rows.find((y) => y > lineY)!;
        for (const t of tarpaulinSheets(plant)) {
          const i = inst(t.X, tRow, 0, t.sx);
          if (t.state) i.state = t.state;
          push(t.asset, i);
        }
      }
    }
  }

  // Craneway No. 1: bays along Y, centred on the craneway axis, one module south of the shop,
  // as far north as the west half of the shop.
  const ySouth = Math.min(...blocks.map((b) => b.Y[0]));
  const yNorthMax = Math.max(...blocks.map((b) => b.Y[1]));
  const cw1Axis = (cw1.X[0] + cw1.X[1]) / 2;
  const cw1Across = (cw1.X[1] - cw1.X[0]) / CRANEWAY_WIDTH_FT;
  const cw1y0 = ySouth - MODULE_FT;
  const cw1y1 = Math.min(cw1.Y[1], yNorthMax);
  const d1 = divide(cw1y0, cw1y1);
  for (const y of d1.starts) push(ENV_ASSETS.craneBay, inst(cw1Axis, y, 0, cw1Across, d1.scale));
  // Craneway No. 2 at its plan position: bays along X (rotZ −90: local +Y -> plant +X,
  // local +X -> plant −Y), from the Craneway No. 1 column line to its plan east end.
  const cw2Axis = (cw2.Y[0] + cw2.Y[1]) / 2;
  const cw2Across = (cw2.Y[1] - cw2.Y[0]) / CRANEWAY_WIDTH_FT;
  const d2 = divide(cw1.X[1], cw2.X[1]);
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
  // Manchester wing north face along the south edge of the west half and the south-east block (faces +Y).
  for (const b of [west, se]) wallRun(b.X[0], b.X[1], (s, sc) => inst(s, b.Y[0], 0, sc), ENV_ASSETS.wall2, sash2);
  // North walls of the west half and the north-east block (face −Y, rotZ 180: local X runs west).
  for (const b of [west, ne]) wallRun(b.X[0], b.X[1], (s, sc) => inst(s + sc * MODULE_FT, b.Y[1], 180, sc), ENV_ASSETS.wall2, sash2);
  // John R building west face (faces −X, rotZ 90: local X runs north), along the east blocks.
  wallRun(se.Y[0], ne.Y[1], (s, sc) => inst(johnR.X[0], s, 90, sc), ENV_ASSETS.wall4, sash4);
  // Building A east strip, east face (faces +X, rotZ −90: local X runs south), along the west half.
  wallRun(west.Y[0], west.Y[1], (s, sc) => inst(west.X[0], s + sc * MODULE_FT, -90, sc), ENV_ASSETS.wall4, sash4);

  return { schema: 'instances/0.1', generatedFrom: 'world/layout/plant.json', assets: A };
}
