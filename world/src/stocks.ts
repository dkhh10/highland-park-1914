// Line-side stocks drawn from the simulation (sim v0.5, sim_api.md "line-side stocks"): the trough
// heaps, the magnet trays and the finished-goods racks follow view().buffers[].fill / level, so
// troughs and trays visibly empty and refill and racks fill and are cleared.
//
// - Troughs (assets with a tagged `fill` child, prop.bin.trough*): the fill child is scaled along
//   its pivot's glTF Y (pivot = trough floor; manifest extras.fill.scaleAxis_gltf) by the mean fill
//   of the sim buffers bound to that trough; hidden at 0. Below FILL_MOUND_ONLY the mound-only
//   level (lod2) is drawn, as the asset's note advises (strewn parts flatten badly).
// - Magnet trays: the boards' `/magnets` child (prop.board.magnets16) is shown on the first
//   ceil(fill x boards) boards (the manifest: "can be hidden when the board is empty").
// - Finished racks: the sim's line-exit buffer level fills the racks' unit seats (sockets
//   slot_00..) with the finished stage, nearest rack to the line end first.
//
// Binding rule (bindStocks): a station-stock buffer goes to the trough the layout gives its station
// (`station` on the prop), else to the trough nearest the station's place on the line. Troughs
// and boards without a sim buffer keep the authored picture and are listed as unbound.

import { instanceCap } from "./instancing";
import * as THREE from "three/webgpu";
import type { Layout, ViewState } from "../../sim/src/index";
import { gltfName, piecesAt, type LoadedAsset, type Piece } from "./assets";
import { pointAlong, type LineGeometry, type PropGeom } from "./lineLayout";
import type { LodBands } from "./instancing";

/** Asset id -> child part shown or hidden by a stock (not scaled). */
export const STOCK_TOGGLE_PARTS: Record<string, string> = { "prop.board.magnets16": "magnets" };
export const RACK_ASSET = "prop.rack.magneto_finished";
/** Fill below which the mound-only level is drawn (asset note: strewn parts flatten badly below about 0.3). */
export const FILL_MOUND_ONLY = 0.3;

/**
 * Display height of a trough heap for a sim fill (machinery pass 6, QA round 07 N9 item 7: "troughs
 * print black or empty"). The hook is unchanged: the heap follows the sim's level, empties at 0 and
 * is full at capacity. Only the drawn height changes: the heap's surface moves within the upper
 * part of the trough, from TROUGH_VISIBLE_FLOOR of the authored (full) height just above empty to
 * the full height at capacity, instead of from the trough floor.
 *
 * Why (estimate, the reasoning is the source): the matched cameras look down into the troughs at
 * about 15 to 25 degrees over the near rim (R001, R108: lens 4.1 to 4.3 ft, troughs 2 to 3 ft
 * ahead), so a surface is seen only within W tan(depression) of the rim, about 3 to 4 in of the
 * 9.1 in deep, 11.0 in wide 1913 trough (prop.bin.trough, build_magneto.py A_TROUGH): below about
 * 0.56 of the depth the heap is hidden by the near wall and the trough prints as an empty black
 * box, and just above it only a thin strip shows. Under the sim's replenishment rule
 * (magneto.both.stock.replenish.reorder_point_sets: refill at one lot of three) the level runs
 * between about 1/3 and full, i.e. mostly in that hidden band when drawn from the floor. The plates
 * (R001, R108) show the troughs heaped to the rim or just under it. 0.8: over the sim's usual levels
 * the drawn surface stays between 0.87 and 1.0 of the full heap, within about 1.2 in of the authored
 * full surface, where the plates have it, and still falls visibly (about 1.8 in from full to just
 * above empty) as the stock is drawn down; at 0 the heap is hidden. A first try at 0.6 (just inside
 * the seen band) left the heaps as narrow strips under the near rim (renders/dev/mach-pass6/).
 * Conflict, recorded, not resolved here: the sim's compartment capacity (150 sets, an estimate) is a
 * parts count whose loose volume (4 per set at a station: about 600 bolts and 600 washers, roughly
 * 320 cubic in) fills about a quarter of a 13.6 x 11 x 9.1 in compartment, while the plates show
 * them nearly full; the display therefore shows the level as a share of the trough, not as a volume.
 */
export const TROUGH_VISIBLE_FLOOR = 0.8;

/** Drawn heap height (share of the authored full heap) for a sim fill 0..1; 0 stays 0 (hidden). */
export function troughDisplayFill(fill: number): number {
  if (!(fill > 0)) return 0;
  return TROUGH_VISIBLE_FLOOR + (1 - TROUGH_VISIBLE_FLOOR) * Math.min(1, fill);
}

const tmp = new THREE.Matrix4();
const tmpS = new THREE.Matrix4();
const camPos = new THREE.Vector3();
const p3 = new THREE.Vector3();

/** The stock parts (fill or toggled child) of an asset, or [] if it has none. */
export function stockPartsOf(a: LoadedAsset): { parts: string[]; mode: "scale" | "toggle" } {
  if (a.fillParts.length) return { parts: [...a.fillParts], mode: "scale" };
  const t = STOCK_TOGGLE_PARTS[a.id];
  if (t) return { parts: [gltfName(`${a.id}/${t}`)], mode: "toggle" };
  return { parts: [], mode: "scale" };
}

/** The asset without its stock parts (drawn by the static prop set). */
export function withoutParts(a: LoadedAsset, parts: string[]): LoadedAsset {
  if (!parts.length) return a;
  return { ...a, lods: a.lods.map((l) => l.filter((p) => !parts.includes(p.part))) };
}

/**
 * The stock child parts of one asset at every prop placement: one InstancedMesh per piece and
 * level, the level chosen per instance by the tier's distance bands; per-instance scale of the
 * fill child about its pivot.
 */
export class StockParts {
  private readonly levels: { pieces: Piece[]; meshes: THREE.InstancedMesh[]; n: number }[] = [];
  private readonly cap: number;
  constructor(readonly asset: LoadedAsset, private readonly parts: string[], readonly mode: "scale" | "toggle", parent: THREE.Object3D, readonly name: string, cap: number) {
    this.cap = instanceCap(cap);
    for (let l = 0; l < 3; l++) {
      const pieces = piecesAt(asset, l).filter((p) => parts.includes(p.part));
      const meshes = pieces.map((p) => {
        const m = new THREE.InstancedMesh(p.geometry, p.material, this.cap);
        m.name = `${name}@lod${l}|${p.name}`;
        m.frustumCulled = false;
        m.castShadow = false; // small heaps inside a trough: no key-light shadow pass
        m.receiveShadow = true;
        m.count = 0;
        m.visible = false;
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        parent.add(m);
        return m;
      });
      this.levels.push({ pieces, meshes, n: 0 });
    }
  }

  /** Every mesh (for the load-time warm-up and disposal). */
  get meshes(): THREE.InstancedMesh[] {
    return this.levels.flatMap((l) => l.meshes);
  }

  begin(): void {
    for (const l of this.levels) l.n = 0;
  }

  /**
   * One placement: `fill` 0..1 (scale) or shown when > 0 (toggle); level from the camera distance.
   * `drawn` (scale mode): the height the fill child is scaled to, default `fill` (troughs pass
   * troughDisplayFill(fill)); the mound-only rule still reads the sim's `fill`.
   */
  push(instance: THREE.Matrix4, fill: number, camera: THREE.Camera, bands: LodBands, drawn = fill): void {
    if (!(fill > 0)) return;
    camPos.setFromMatrixPosition(camera.matrixWorld);
    const d = p3.setFromMatrixPosition(instance).distanceTo(camPos);
    if (d > bands.maxM) return;
    let lvl = Math.max(bands.minLevel, d < bands.lod1M ? 0 : d < bands.lod2M ? 1 : 2);
    if (this.mode === "scale" && fill < FILL_MOUND_ONLY) lvl = 2;
    const L = this.levels[lvl];
    if (L.n >= this.cap || !L.pieces.length) return;
    const i = L.n++;
    const f = Math.min(1, drawn);
    for (let k = 0; k < L.pieces.length; k++) {
      const p = L.pieces[k];
      if (this.mode === "scale" && p.pivot && p.inPivot) {
        tmp.multiplyMatrices(instance, p.pivot).multiply(tmpS.makeScale(1, f, 1)).multiply(p.inPivot);
      } else tmp.multiplyMatrices(instance, p.local);
      L.meshes[k].setMatrixAt(i, tmp);
    }
  }

  end(): void {
    for (const L of this.levels) {
      for (const m of L.meshes) {
        m.count = L.n;
        m.visible = L.n > 0;
        m.instanceMatrix.needsUpdate = true;
      }
    }
  }

  /** Instances drawn this frame, all levels. */
  get drawn(): number {
    return this.levels.reduce((a, l) => a + l.n, 0);
  }

  triangles(): number {
    let t = 0;
    for (const L of this.levels) for (const p of L.pieces) t += ((p.geometry.index ? p.geometry.index.count : p.geometry.attributes.position.count) / 3) * L.n;
    return t;
  }

  dispose(): void {
    for (const m of this.meshes) {
      m.removeFromParent();
      m.dispose();
    }
  }
}

export interface StockBinding {
  /** Trough placements with their sim buffers (empty list = unbound, drawn full as authored). */
  troughs: { prop: string; asset: string; buffers: string[] }[];
  /** Boards showing the magnet-tray stock, and its buffer (null = unbound, drawn full). */
  boards: { props: string[]; buffer: string | null; asset: string | null };
  /** Finished racks: seat props in fill order, and the line-exit buffer. */
  racks: { props: string[]; buffer: string | null };
  /** Station stocks with no trough to show them on. */
  unplaced: string[];
}

const isTray = (b: { id: string; part: string }) => /\.tray\./.test(b.id) || /tray/i.test(b.part);

/** Binds the sim's stock buffers (layout().buffers, sim v0.5 roles) to the layout's props. */
export function bindStocks(geom: LineGeometry, layout: Layout, fillAssets: Set<string>): StockBinding {
  const troughProps = geom.props.filter((p) => fillAssets.has(p.asset));
  const boardProps = geom.props.filter((p) => p.asset in STOCK_TOGGLE_PARTS);
  const rackProps = geom.props.filter((p) => p.asset === RACK_ASSET);
  const troughs = new Map<string, { prop: string; asset: string; buffers: string[] }>(troughProps.map((p) => [p.id, { prop: p.id, asset: p.asset, buffers: [] }]));
  const unplaced: string[] = [];
  let tray: string | null = null;
  let exit: string | null = null;
  const placeOf = (stationId: string): THREE.Vector3 | null => {
    const s = geom.stations[stationId];
    const t = s ? geom.transports[s.transport] : undefined;
    if (!s || !t) return null;
    const p = pointAlong(t, s.along, 0, 0);
    return new THREE.Vector3(p[0], 0, p[2]);
  };
  const dist = (p: PropGeom, q: THREE.Vector3) => Math.hypot(p.position[0] - q.x, p.position[2] - q.z);
  for (const b of layout.buffers) {
    if (b.role === "line_exit") {
      exit ??= b.id;
      continue;
    }
    if (b.role !== "station_stock") continue;
    if (isTray(b)) {
      tray ??= b.id;
      continue;
    }
    const st = b.stations[0];
    let target = troughProps.find((p) => p.station === st);
    if (!target) {
      const q = st ? placeOf(st) : null;
      if (q) target = troughProps.slice().sort((x, y) => dist(x, q) - dist(y, q))[0];
    }
    if (target) troughs.get(target.id)!.buffers.push(b.id);
    else unplaced.push(b.id);
  }
  // Racks: the one nearest the line end first.
  const t0 = Object.values(geom.transports)[0];
  const end = t0 ? pointAlong(t0, t0.lengthM, 0, 0) : [0, 0, 0];
  const racks = rackProps.slice().sort((x, y) => Math.hypot(x.position[0] - end[0], x.position[2] - end[2]) - Math.hypot(y.position[0] - end[0], y.position[2] - end[2]));
  return {
    troughs: [...troughs.values()],
    boards: { props: boardProps.map((p) => p.id), buffer: tray, asset: boardProps[0]?.asset ?? null },
    racks: { props: racks.map((p) => p.id), buffer: exit },
    unplaced,
  };
}

/** Fill of each buffer in a view (0..1), by id. */
export function fillsOf(v: ViewState | null): Map<string, { fill: number; level: number; capacity: number }> {
  const m = new Map<string, { fill: number; level: number; capacity: number }>();
  for (const b of v?.buffers ?? []) m.set(b.id, { fill: b.fill ?? (b.capacity > 0 ? b.level / b.capacity : 0), level: b.level, capacity: b.capacity });
  return m;
}
