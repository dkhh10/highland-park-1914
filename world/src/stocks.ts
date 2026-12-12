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
/**
 * Fill below which the mound-only level is drawn. Pass 6 had 0.3 (strewn parts flattened badly in the
 * deep trough, seen from the side). Pass 7: the heaps stand on a false bottom 1.7 in (A) and 4.5 in (B)
 * under the rim and are seen from above, where a part squashed along the vertical keeps its outline;
 * the sim's line-side stocks run at about 0.05 to 0.45 of capacity after the first hour (seed 1), so
 * at 0.3 the troughs would show the bare mound most of the shift. 0.1: pieces stay drawn down to a
 * tenth of the stock (estimate, judged on renders/dev/mach-pass7/).
 */
export const FILL_MOUND_ONLY = 0.1;

// Machinery pass 7 (D042 item 6, D043 item 5): the trough display mapping (0.8 + 0.2 x fill) is
// gone; the heap drawn is the sim's heap. The trough assets carry their heaps on a raised false
// bottom whose depth is computed from the sim's full station stock (capacity in sets x pieces per
// set x bulk volume per piece; world/blender/build_magneto.py trough_design, manifest
// extras.fill.volumes), and the '/fill' child is scaled by the sim's fill about that false bottom,
// so the drawn volume is proportional to the stock and the bare false bottom shows at 0.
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

  /** One placement: `fill` 0..1 (scale, about the fill child's pivot) or shown when > 0 (toggle); level from the camera distance. */
  push(instance: THREE.Matrix4, fill: number, camera: THREE.Camera, bands: LodBands): void {
    if (!(fill > 0)) return;
    camPos.setFromMatrixPosition(camera.matrixWorld);
    const d = p3.setFromMatrixPosition(instance).distanceTo(camPos);
    if (d > bands.maxM) return;
    let lvl = Math.max(bands.minLevel, d < bands.lod1M ? 0 : d < bands.lod2M ? 1 : 2);
    if (this.mode === "scale" && fill < FILL_MOUND_ONLY) lvl = 2;
    const L = this.levels[lvl];
    if (L.n >= this.cap || !L.pieces.length) return;
    const i = L.n++;
    const f = Math.min(1, fill);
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
