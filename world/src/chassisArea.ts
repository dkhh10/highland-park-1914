// Slice 2, State B: the John R Final Assembly room as a view of the chassis simulation (frontend,
// first end-to-end pass, unbaked lighting). A streaming area (plant.json finalAssembly.area): it is
// built only when the UI asks for it (camera within the load radius, or a teleport), lives under
// one group in the env root (setGeometry of the magneto line never touches it) and draws:
//  - the room fabric of world/src/johnR.ts expandJohnRInstances (shell, exterior, columns, east
//    facade bays, sash, State B platforms) as culled instanced sets;
//  - the line hardware and supply equipment of chassisLayout.ts roomHardware (instanced, culled);
//  - the chain's two strands per line as instanced 8-ft segments in a group that the sim's chain
//    odometer slides by (odometer mod pitch): one transform per strand per frame, no per-link work;
//  - every chassis unit of view() at its sim place (chassisLayout.unitPlace), drawn with the stage
//    asset of its latest milestone, one instanced set per stage and LOD level;
//  - line-side stocks from view().buffers levels: wheels in the racks, motors on the trucks, tanks
//    and dashes on the platform decks, radiators on the radiator platform.
// Nothing moves without a sim state behind it: units and chain move only between view frames by the
// chain's speed while it runs (sim_api section 6).

import * as THREE from "three/webgpu";
import type { Layout, UnitView, ViewState } from "../../sim/src/index";
import { loadAsset, piecesAt, type LoadedAsset } from "./assets";
import { AssetInstances, CulledInstances, type InstanceOpts, type LodBands } from "./instancing";
import type { Lighting, RoomLight } from "./lit/lit";
import { JOHNR_LIGHT, checkRoomBake, roomLightmapST, roomMaterialAs } from "./lit/roomLight";
import type { Piece } from "./assets";
import { instanceMatrix } from "./envPlace";
import { FRAME_PICK_FALLBACK, nearestUnit, unitMatrix, unitPoint, type PickBox, type PickableUnit, type V3 } from "./unitPick";
import { plantToWorld } from "./frame";
import { expandJohnRInstances, type JohnRDerived, type ParamTable } from "./johnR";
import type { PlantLayout } from "./layout";
import {
  CHAIN_PITCH_M, CHASSIS_LAYOUT, FT, ROT_NORTH, chainCentresFt, chainOffsetM, lineOf, lineVariant, roomHardware, stageAssetId, stageAssetIds, stationBoxes, supplyS, unitPlace,
  type HardwarePlace, type StationBox,
} from "./chassisLayout";

export type AreaPickKind = "station" | "unit" | "buffer" | "transport";

/** What the world asks of an extra area each frame (world.ts `areas`). */
export interface AreaUpdate {
  camera: THREE.Camera;
  frustum: THREE.Frustum;
  lod: LodBands;
}

/** Return strand below the top strand (build_chassis.py: top 0.75 in, return 11 in below the rail top). */
const RETURN_DROP_M = (11 - 0.75) * 0.0254;
/** Estimates of stock display placement (not sourced; see stockDisplays). */
const TANK_DECK_TOP_FT = 7.0; // plant.json platforms.tank underside 6.5 ft + deck 0.5 ft
const DASH_DECK_TOP_FT = 7.5; // plant.json platforms.dash underside 7 ft + deck 0.5 ft
const DECK_ITEM_PITCH_FT = 2.0;

const pickMat = new THREE.MeshBasicNodeMaterial({ color: 0xff00ff });
pickMat.visible = false;

const tmpM = new THREE.Matrix4();
const tmpM2 = new THREE.Matrix4();
const tmpV = new THREE.Vector3();
const camPos = new THREE.Vector3();
const sph = new THREE.Sphere();

interface StockDisplay {
  buffer: string;
  /** One asset per slot (alternating wheels), and the slot's world matrix. */
  slots: { asset: string; m: THREE.Matrix4 }[];
}

export interface ChassisAreaStats {
  loaded: boolean;
  visible: boolean;
  envInstances: number;
  hardwareInstances: number;
  chainInstances: number;
  units: number;
  unitsByStage: Record<string, number>;
  unitsUnplaced: number;
  stockItems: number;
  assetsLoaded: number;
  assetBytes: number;
  gaps: string[];
}

export class ChassisArea {
  readonly root = new THREE.Group();
  private readonly envG = new THREE.Group();
  private readonly machG = new THREE.Group();
  private readonly flowG = new THREE.Group();
  private readonly pickG = new THREE.Group();
  private readonly sets: CulledInstances[] = [];
  private readonly chainStrands: { group: THREE.Group; set: CulledInstances; dir: THREE.Vector3; transport: string; sign: 1 | -1 }[] = [];
  private readonly stageAssets: Record<string, LoadedAsset> = {};
  /** Instanced sets per stage asset and LOD level, made on first use. */
  private readonly stageSets: Record<string, (AssetInstances | null)[]> = {};
  private readonly stockAssets: Record<string, LoadedAsset> = {};
  private readonly stockSets: Record<string, AssetInstances> = {};
  private stocks: StockDisplay[] = [];
  private stationPick: THREE.InstancedMesh | null = null;
  private stationIds: string[] = [];
  private boxes: StationBox[] = [];
  private bufferPicks: THREE.Mesh[] = [];
  readonly unitPos = new Map<number, THREE.Vector3>();
  /** Units drawn this frame with their world matrix and the pick box of the stage asset drawn (unitPick.ts). */
  private readonly unitPicks = new Map<number, PickableUnit & { asset: string }>();
  private seatY: Record<string, number> = {};
  private view: ViewState | null = null;
  private layout: Layout | null = null;
  private T = 0;
  loaded = false;
  private loading: Promise<void> | null = null;
  private stat = { env: 0, hw: 0, chain: 0, units: 0, unplaced: 0, byStage: {} as Record<string, number>, stock: 0 };
  readonly gaps: string[] = [];
  readonly errors: string[] = [];
  private assetIds = new Set<string>();

  constructor(
    parent: THREE.Object3D,
    private readonly plant: PlantLayout,
    private readonly tables: ParamTable[],
    readonly derived: JohnRDerived,
    /** light-johnr: the world's lighting; with it the room is lit by its own bake (lit/roomLight.ts). */
    private readonly lit: Lighting | null = null,
  ) {
    this.root.name = "area.johnR";
    this.envG.name = "area.johnR.env";
    this.machG.name = "area.johnR.mach";
    this.flowG.name = "area.johnR.flow";
    this.pickG.name = "area.johnR.pick";
    this.root.add(this.envG, this.machG, this.flowG, this.pickG);
    this.root.visible = false;
    parent.add(this.root);
  }

  get visible(): boolean {
    return this.root.visible;
  }
  set visible(v: boolean) {
    this.root.visible = v;
  }

  private async asset(id: string): Promise<LoadedAsset | null> {
    this.assetIds.add(id);
    return loadAsset(id, this.errors);
  }

  /** Loads and places everything static (fabric, hardware, chain); stage and stock assets stream after. */
  load(milestones: { id: string }[]): Promise<void> {
    this.loading ??= this.doLoad(milestones);
    return this.loading;
  }

  /** The room's light set (null without lighting). */
  room: RoomLight | null = null;

  /** Runtime material of a piece in a lighting mode of the room's light set (the piece's own without lighting). */
  /** John R materials pass: `assetId` selects the room's own slots (roomLight.ts roomMaterialAs). */
  private roomOpts(mode: "probe" | "inst" | "floor", extra: InstanceOpts = {}, assetId?: string): InstanceOpts {
    const lit = this.lit, room = this.room;
    if (!lit || !room) return extra;
    const spec = room.data.spec;
    return { ...extra, materialFor: (p: Piece) => lit.bind(p.material, mode, room, assetId ? roomMaterialAs(spec, assetId, p.material.name || "") : undefined) };
  }

  private async doLoad(milestones: { id: string }[]): Promise<void> {
    // light-johnr: the room's probe grid is fetched while the assets load.
    if (this.lit) this.room = this.lit.addRoom(JOHNR_LIGHT);
    const fabric = expandJohnRInstances(this.plant, this.tables);
    const hw = roomHardware(this.derived);
    const byHw: Record<string, HardwarePlace[]> = {};
    for (const h of hw) (byHw[h.asset] ??= []).push(h);
    const chainId = "mach.chassis.chain.segment";
    const ids = [...new Set([...Object.keys(fabric.assets), ...Object.keys(byHw), chainId])];
    const loaded = await Promise.all(ids.map(async (id) => [id, await this.asset(id)] as const));
    const A: Record<string, LoadedAsset> = {};
    for (const [id, a] of loaded) if (a) A[id] = a;
    for (const id of ids) if (!A[id]) this.gaps.push(`johnR: asset ${id} missing, not drawn`);
    const m = new THREE.Matrix4();
    // light-johnr: the bake is used when it belongs to the loaded fabric (SHA-256 per asset).
    const room = this.room;
    if (this.lit && room) {
      const hashes: Record<string, string | null> = {};
      for (const id of Object.keys(JOHNR_LIGHT.meta.assets ?? {})) hashes[id] = A[id]?.sha256 ?? null;
      // light pass 46: the room's floor mask is a bake input (fetched and hashed by addRoom)
      const chk = checkRoomBake(JOHNR_LIGHT.meta, hashes, Object.keys(fabric.assets), await room.floorMaskSha);
      room.baked = chk.ok;
      if (!chk.ok) this.gaps.push(`johnR lighting: room lightmaps not used, probes only: ${chk.reasons.join("; ")}`);
      this.lit.loadRoomLightmaps(room);
    }
    for (const [id, list] of Object.entries(fabric.assets)) {
      const a = A[id];
      if (!a) continue;
      let st: Float32Array | null = null;
      if (room?.baked && JOHNR_LIGHT.meta.instances[id]) {
        try {
          st = roomLightmapST(JOHNR_LIGHT.meta, id, list.length);
        } catch (e) {
          this.gaps.push(`johnR lighting: ${(e as Error).message}; ${id} lit by the probes`);
        }
      }
      const shell = id === JOHNR_LIGHT.meta.atlases.shell?.asset;
      const opts = shell && room?.baked ? this.roomOpts("floor", {}, id) : st ? this.roomOpts("inst", { attr4: "lightmapST" }, id) : this.roomOpts("probe", {}, id);
      const set = new CulledInstances(a, this.envG, `area.johnR.env.${id}`, opts);
      list.forEach((i, j) => set.add(instanceMatrix(i, m), undefined, st ? st.subarray(j * 4, j * 4 + 4) : undefined));
      this.sets.push(set);
      this.stat.env += list.length;
    }
    for (const [id, list] of Object.entries(byHw)) {
      const a = A[id];
      if (!a) continue;
      const set = new CulledInstances(a, this.machG, `area.johnR.mach.${id}`, this.roomOpts("probe", {}, id));
      for (const h of list) set.add(instanceMatrix({ X: h.X, Y: h.Y, Z: h.Z, rotZ: h.rotZ, sx: h.sx ?? 1, sy: 1, sz: 1 }, m));
      this.sets.push(set);
      this.stat.hw += list.length;
    }
    // Chain: per line a top strand moving with travel and a return strand moving against it.
    const chain = A[chainId];
    if (chain) {
      for (const line of [1, 2, 3] as const) {
        const bay = A[`mach.chassis.rail_bay.${lineVariant(line)}`];
        const chainY = bay?.sockets.chain ? tmpV.setFromMatrixPosition(bay.sockets.chain).y : (line === 2 ? 0.642 : 0.585);
        if (!bay?.sockets.chain) this.gaps.push(`johnR: rail bay socket 'chain' missing for line ${line}; chain height estimated`);
        const s0 = plantToWorld({ X: this.derived.lineX[line - 1], Y: this.derived.southEndY });
        const s1 = plantToWorld({ X: this.derived.lineX[line - 1], Y: this.derived.southEndY + 1 });
        const dir = new THREE.Vector3(s1.x - s0.x, 0, s1.z - s0.z).normalize();
        for (const sign of [1, -1] as const) {
          const g = new THREE.Group();
          g.name = `area.johnR.chain.L${line}.${sign > 0 ? "top" : "return"}`;
          this.machG.add(g);
          const set = new CulledInstances(chain, g, g.name, this.roomOpts("probe", { castShadow: false }));
          for (const sFt of chainCentresFt()) {
            const p = plantToWorld({ X: this.derived.lineX[line - 1], Y: this.derived.southEndY + sFt });
            m.makeRotationY(Math.PI / 2);
            if (sign < 0) m.multiply(tmpM.makeRotationX(Math.PI));
            m.setPosition(p.x, sign > 0 ? chainY : chainY - RETURN_DROP_M, p.z);
            set.add(m);
          }
          this.chainStrands.push({ group: g, set, dir, transport: `chassis.B.line${line}`, sign });
          this.stat.chain += set.size;
        }
      }
    }
    this.loaded = true;
    // Stage assets (12 of State B) and stock component assets stream after the room.
    void Promise.all(stageAssetIds(milestones).map(async (id) => {
      const a = await this.asset(id);
      if (a) {
        this.stageAssets[id] = a;
        const fs = a.sockets.frame_seat;
        this.seatY[id] = fs ? tmpV.setFromMatrixPosition(fs).y : 0.19;
      } else this.gaps.push(`johnR: stage asset ${id} missing; units at that stage drawn as the nearest loaded stage`);
    }));
    void this.buildStocks(A);
  }

  /** Line-side stock displays: slot matrices from the props' sockets (placement estimates, see chassisLayout.supplyEquipment). */
  private async buildStocks(A: Record<string, LoadedAsset>): Promise<void> {
    const ids = ["part.model_t.wheel_front", "part.model_t.wheel_rear", "part.model_t.motor", "part.model_t.tank", "part.model_t.dash", "part.model_t.radiator"];
    const got = await Promise.all(ids.map(async (id) => [id, await this.asset(id)] as const));
    for (const [id, a] of got) if (a) this.stockAssets[id] = a;
    const hw = roomHardware(this.derived);
    const placed = (h: HardwarePlace) => instanceMatrix({ X: h.X, Y: h.Y, Z: h.Z, rotZ: h.rotZ, sx: h.sx ?? 1, sy: 1, sz: 1 }, new THREE.Matrix4());
    const out: StockDisplay[] = [];
    // wheels: both racks, slots in order, front and rear wheels alternating
    const rack = A["prop.chassis.wheel_rack"];
    if (rack) {
      const slots: StockDisplay["slots"] = [];
      for (const h of hw.filter((x) => x.asset === "prop.chassis.wheel_rack")) {
        const pm = placed(h);
        for (let k = 0; k < 10; k++) {
          const s = rack.sockets[`wheel_${String(k).padStart(2, "0")}`];
          if (s) slots.push({ asset: k % 2 ? "part.model_t.wheel_rear" : "part.model_t.wheel_front", m: new THREE.Matrix4().multiplyMatrices(pm, s) });
        }
      }
      out.push({ buffer: "chassis.B.stock.wheels", slots });
    }
    // motors: one truck per line, crosswise on the motor_N sockets (engine's 'truck' socket on the slot)
    const truck = A["prop.truck.motor"];
    const motor = this.stockAssets["part.model_t.motor"];
    if (truck) {
      const inv = motor?.sockets.truck ? new THREE.Matrix4().copy(motor.sockets.truck).invert() : new THREE.Matrix4();
      const turn = new THREE.Matrix4().makeRotationY(Math.PI / 2);
      for (const h of hw.filter((x) => x.asset === "prop.truck.motor")) {
        const pm = placed(h);
        const slots: StockDisplay["slots"] = [];
        for (let k = 0; k < 5; k++) {
          const s = truck.sockets[`motor_${k}`];
          if (s) slots.push({ asset: "part.model_t.motor", m: new THREE.Matrix4().multiplyMatrices(pm, s).multiply(turn).multiply(inv) });
        }
        out.push({ buffer: `chassis.B.L${h.line}.stock.motors`, slots });
      }
    }
    // tanks standing on end and dashes upright on the platform decks, every 2 ft across the room
    const deckRow = (sId: string, topFt: number, asset: string, lift: number, rot: THREE.Matrix4): StockDisplay["slots"] => {
      const s = supplyS(sId);
      if (!s) return [];
      const Y = this.derived.southEndY + (s[0] + s[1]) / 2;
      const slots: StockDisplay["slots"] = [];
      for (let X = this.derived.rowsX[1] + 3; X < this.derived.eastWallInner - 1; X += DECK_ITEM_PITCH_FT) {
        const p = plantToWorld({ X, Y, Z: topFt });
        slots.push({ asset, m: new THREE.Matrix4().makeTranslation(p.x, p.y + lift, p.z).multiply(rot) });
      }
      return slots;
    };
    out.push({ buffer: "chassis.B.stock.tanks", slots: deckRow("supply.tank_platform", TANK_DECK_TOP_FT, "part.model_t.tank", 0.3302, new THREE.Matrix4().makeRotationX(Math.PI / 2)) });
    out.push({ buffer: "chassis.B.stock.dashes", slots: deckRow("supply.dash_platform", DASH_DECK_TOP_FT, "part.model_t.dash", 0.0635, new THREE.Matrix4().makeRotationY(Math.PI / 2)) });
    // radiators on the radiator platform's eight slots
    // and then on the narrow landing's six slots (between Lines 1 and 2)
    const radSlots: StockDisplay["slots"] = [];
    for (const [pid, k] of [["mach.chassis.radiator_platform", 8], ["mach.chassis.radiator_platform.narrow", 6]] as const) {
      const rp = A[pid];
      if (!rp) continue;
      for (const h of hw.filter((x) => x.asset === pid)) {
        const pm = placed(h);
        for (let i = 0; i < k; i++) {
          const s = rp.sockets[`slot_${String(i).padStart(2, "0")}`];
          if (s) radSlots.push({ asset: "part.model_t.radiator", m: new THREE.Matrix4().multiplyMatrices(pm, s) });
        }
      }
    }
    if (radSlots.length) out.push({ buffer: "chassis.B.stock.radiators", slots: radSlots });
    this.stocks = out;
    for (const id of ids) {
      const a = this.stockAssets[id];
      if (a) this.stockSets[id] = new AssetInstances(a, 1, this.flowG, `area.johnR.stock.${id}`, 32, this.roomOpts("probe", { castShadow: false }));
      else this.gaps.push(`johnR: stock asset ${id} missing; that stock not drawn`);
    }
    // buffer pick volumes: around each display's slots
    for (const d of out) {
      if (!d.slots.length) continue;
      const box = new THREE.Box3();
      for (const s of d.slots) box.expandByPoint(tmpV.setFromMatrixPosition(s.m));
      box.expandByScalar(0.35);
      this.addBufferPick(d.buffer, box);
    }
    const xf = CHASSIS_LAYOUT.buffers.find((b) => b.role === "transfer");
    if (xf) {
      const p = plantToWorld(xf.at);
      this.addBufferPick(xf.id, new THREE.Box3(new THREE.Vector3(p.x - 1.9, 0, p.z - 0.6), new THREE.Vector3(p.x + 1.9, 1.6, p.z + 0.6)).applyMatrix4(tmpM.identity()));
    }
  }

  private addBufferPick(id: string, box: THREE.Box3): void {
    const size = box.getSize(new THREE.Vector3());
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(Math.max(size.x, 0.3), Math.max(size.y, 0.3), Math.max(size.z, 0.3)), pickMat);
    box.getCenter(mesh.position);
    mesh.name = `${id}_pick`;
    mesh.userData = { pick: "buffer", id };
    this.pickG.add(mesh);
    this.bufferPicks.push(mesh);
  }

  /** The sim's static layout (stations, zones): station pick volumes beside the line axes. */
  setLayout(layout: Layout): void {
    if (this.layout === layout) return;
    this.layout = layout;
    this.boxes = stationBoxes(this.derived, layout);
    if (this.stationPick) {
      this.pickG.remove(this.stationPick);
      this.stationPick.dispose();
    }
    // Two flat floor strips per station, one each side of the axis, 0.9 to 1.6 m off it (the aisles where
    // its men stand; sides are not stated, chassis_B.json sides). Flat, so a nearer zone never hides a farther one.
    const g = new THREE.BoxGeometry(1, 0.06, 0.7);
    g.translate(0, 0.03, 0);
    const n = this.boxes.length * 2;
    const im = new THREE.InstancedMesh(g, pickMat, Math.max(1, n));
    im.name = "area.johnR.stations_pick";
    im.userData.pick = "station";
    this.stationIds = [];
    const m = new THREE.Matrix4();
    let i = 0;
    for (const b of this.boxes) {
      for (const side of [-1, 1]) {
        const lateral = side * 1.25;
        const p = plantToWorld({ X: b.X - lateral / FT, Y: b.Y });
        m.compose(tmpV.set(p.x, 0, p.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2), new THREE.Vector3(Math.max(0.4, b.lengthFt * FT * 0.98), 1, 1));
        im.setMatrixAt(i++, m);
        this.stationIds.push(b.station);
      }
    }
    im.count = i;
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    this.pickG.add(im);
    this.stationPick = im;
  }

  setFrame(view: ViewState | null, T: number): void {
    this.view = view;
    this.T = view ? Math.max(view.t, T) : T;
  }

  /** The stage asset drawn for a stage id: itself once streamed, else the frame (or any loaded stage); null before any. */
  private drawnStage(id: string): string | null {
    if (this.stageAssets[id]) return id;
    const k = Object.keys(this.stageAssets);
    if (!k.length) return null;
    return this.stageAssets["part.chassis.frame"] ? "part.chassis.frame" : k[0];
  }

  private stageSet(id: string, lvl: number): AssetInstances | null {
    const use = this.drawnStage(id);
    if (!use) return null;
    const a = this.stageAssets[use];
    const arr = (this.stageSets[use] ??= [null, null, null]);
    return (arr[lvl] ??= new AssetInstances(a, lvl, this.flowG, `area.johnR.units.${use}@lod${lvl}`, 32, this.roomOpts("probe", { castShadow: false, pick: "unit" })));
  }

  update(u: AreaUpdate): void {
    if (!this.loaded || !this.root.visible) return;
    const cam = u.camera;
    for (const s of this.sets) s.update(cam, u.frustum, u.lod);
    for (const c of this.chainStrands) c.set.update(cam, u.frustum, u.lod);
    camPos.setFromMatrixPosition(cam.matrixWorld);
    const v = this.view;
    const L = this.layout;
    // chain strands: odometer (extrapolated while running) mod pitch
    for (const c of this.chainStrands) {
      const tv = v?.transports.find((t) => t.id === c.transport);
      let off = 0;
      if (v && tv && tv.odometerM !== null) {
        const ahead = tv.running && tv.speedMps ? (tv.speedMps * Math.max(0, this.T - v.t)) / 1000 : 0;
        off = chainOffsetM(tv.odometerM + ahead) * c.sign;
      }
      c.group.position.copy(c.dir).multiplyScalar(off);
    }
    for (const arr of Object.values(this.stageSets)) for (const s of arr) s?.begin();
    this.unitPos.clear();
    this.unitPicks.clear();
    this.stat.units = 0;
    this.stat.unplaced = 0;
    this.stat.byStage = {};
    if (v && L) {
      const lod = u.lod;
      const runAhead: Record<string, number> = {};
      for (const tv of v.transports) runAhead[tv.id] = tv.running && tv.speedMps ? (tv.speedMps * Math.max(0, this.T - v.t)) / 1000 : 0;
      const levels: Record<string, number> = {};
      for (const b of v.buffers) levels[b.id] = b.level;
      const m = new THREE.Matrix4();
      for (const unit of v.units as UnitView[]) {
        const pl = unitPlace(this.derived, unit as never, L, this.T, unit.place.kind === "transport" ? runAhead[unit.place.transport] ?? 0 : 0, unit.place.kind === "buffer" ? levels[unit.place.buffer] ?? 1 : 1);
        if (!pl) {
          this.stat.unplaced++;
          continue;
        }
        const id = stageAssetId(unit.stage);
        this.stat.byStage[id] = (this.stat.byStage[id] ?? 0) + 1;
        this.stat.units++;
        const seat = pl.seat === "frame_seat" ? this.seatY[id] ?? 0.19 : 0;
        unitMatrix(pl, seat, m.elements);
        const pos = new THREE.Vector3(m.elements[12], m.elements[13], m.elements[14]);
        this.unitPos.set(unit.id, pos);
        sph.center.copy(pos);
        sph.radius = 2.6;
        if (!u.frustum.intersectsSphere(sph)) continue;
        const dc = pos.distanceTo(camPos);
        if (dc - 2.6 > lod.maxM) continue;
        const lvl = Math.max(lod.minLevel, dc < lod.lod1M ? 0 : dc < lod.lod2M ? 1 : 2);
        const set = this.stageSet(id, lvl);
        if (!set) continue;
        set.push(m, unit.id);
        // pickable as drawn: the pick box of the stage asset drawn (a bare frame included)
        const use = this.drawnStage(id)!;
        this.unitPicks.set(unit.id, { id: unit.id, m: Float64Array.from(m.elements), box: this.pickBoxOf(use), asset: use });
      }
      // stocks from the buffer levels
      for (const s of Object.values(this.stockSets)) s.begin();
      let items = 0;
      for (const d of this.stocks) {
        const n = Math.min(levels[d.buffer] ?? 0, d.slots.length);
        for (let k = 0; k < n; k++) {
          const set = this.stockSets[d.slots[k].asset];
          if (!set) continue;
          set.push(d.slots[k].m);
          items++;
        }
      }
      for (const s of Object.values(this.stockSets)) s.end();
      this.stat.stock = items;
    }
    for (const arr of Object.values(this.stageSets)) for (const s of arr) s?.end();
  }

  /** Pick box of a stage asset: its own proxy (assets.ts pickBox), else the frame stage's box. */
  private pickBoxOf(assetId: string): PickBox {
    return this.stageAssets[assetId]?.pickBox ?? FRAME_PICK_FALLBACK;
  }

  /**
   * Nearest pick hit in the area (units, station aisles, stocks), with its distance. Units are tested
   * against the pick boxes of the stage assets drawn (unitPick.ts), not the drawn triangles: a bare
   * frame is as pickable as a finished chassis, and a unit wins over an aisle strip or stock behind it.
   */
  pick(ray: THREE.Raycaster): { kind: AreaPickKind; id: string; distance: number } | null {
    if (!this.loaded || !this.root.visible) return null;
    const objs: THREE.Object3D[] = [...this.bufferPicks];
    if (this.stationPick) objs.push(this.stationPick);
    let best: { kind: AreaPickKind; id: string; distance: number } | null = null;
    for (const h of ray.intersectObjects(objs, false)) {
      if (h.object === this.stationPick && h.instanceId !== undefined) best = { kind: "station", id: this.stationIds[h.instanceId], distance: h.distance };
      else if (h.object.userData.pick === "buffer") best = { kind: "buffer", id: String(h.object.userData.id), distance: h.distance };
      if (best) break;
    }
    const o = ray.ray.origin;
    const d = ray.ray.direction;
    const u = nearestUnit([o.x, o.y, o.z], [d.x, d.y, d.z], this.unitPicks.values(), Math.min(ray.far, best?.distance ?? Infinity));
    if (u) return { kind: "unit", id: String(u.id), distance: u.distance };
    return best;
  }

  /** Floor point under a selected area entity (selection ring), else null. */
  selectionPoint(kind: string, id: string): THREE.Vector3 | null {
    if (!this.loaded || !this.root.visible) return null;
    if (kind === "unit") {
      const p = this.unitPos.get(Number(id));
      return p ? p.clone().setY(0.03) : null;
    }
    if (kind === "station") {
      const b = this.boxes.find((x) => x.station === id);
      if (!b) return null;
      const p = plantToWorld({ X: b.X, Y: b.Y });
      return new THREE.Vector3(p.x, 0.03, p.z);
    }
    if (kind === "buffer") {
      const m = this.bufferPicks.find((x) => x.userData.id === id);
      return m ? m.position.clone().setY(0.03) : null;
    }
    return null;
  }

  /** Screen point of a station or unit (test scripts click real pixels). */
  screenOf(kind: string, id: string, camera: THREE.Camera, w: number, h: number): [number, number] | null {
    let p: THREE.Vector3 | null = null;
    if (kind === "unit") {
      // the drawn stage asset's 'pick' socket: on solid geometry at every stage (manifest note)
      const u = this.unitPicks.get(Number(id));
      if (u) {
        const s = this.stageAssets[u.asset]?.sockets.pick;
        const b = u.box;
        const local: V3 = s ? (tmpV.setFromMatrixPosition(s).toArray() as V3) : [(b.min[0] + b.max[0]) / 2, b.max[1], (b.min[2] + b.max[2]) / 2];
        p = new THREE.Vector3(...unitPoint(u.m, local));
      }
    }
    else if (kind === "station") {
      const b = this.boxes.find((x) => x.station === id);
      if (b) {
        // the aisle strip on the camera's side (the other one is behind the chassis)
        const cx = tmpV.setFromMatrixPosition(camera.matrixWorld).x / FT;
        const side = cx >= b.X ? -1 : 1;
        const q = plantToWorld({ X: b.X - (side * 1.25) / FT, Y: b.Y });
        p = new THREE.Vector3(q.x, 0.05, q.z);
      }
    }
    if (!p) return null;
    p.project(camera);
    if (p.z > 1) return null;
    return [((p.x + 1) / 2) * w, ((1 - p.y) / 2) * h];
  }

  /** Main line of a station (for the panels), null for side-line stations. */
  static lineOfStation(layout: Layout, id: string): 1 | 2 | 3 | null {
    const s = layout.stations.find((x) => x.id === id);
    return s ? lineOf(s.transport) : null;
  }

  stats(): ChassisAreaStats {
    let bytes = 0;
    let n = 0;
    for (const id of this.assetIds) {
      const a = [...this.sets, ...this.chainStrands.map((c) => c.set)].find((s) => s.asset.id === id)?.asset ?? this.stageAssets[id] ?? this.stockAssets[id];
      if (a) {
        bytes += a.bytes;
        n++;
      }
    }
    return {
      loaded: this.loaded, visible: this.root.visible, envInstances: this.stat.env, hardwareInstances: this.stat.hw, chainInstances: this.stat.chain,
      units: this.stat.units, unitsByStage: { ...this.stat.byStage }, unitsUnplaced: this.stat.unplaced, stockItems: this.stat.stock,
      assetsLoaded: n, assetBytes: bytes, gaps: [...this.gaps, ...this.errors],
    };
  }

  /** Triangles and draw calls of the area's visible instanced meshes (camera pass, frustum-culled sets as drawn). */
  drawCounts(): { drawCalls: number; triangles: number; instancedMeshes: number } {
    let calls = 0;
    let tris = 0;
    let meshes = 0;
    this.root.traverse((o) => {
      const im = o as THREE.InstancedMesh;
      if (!im.isMesh || !im.visible || (im.material as THREE.Material).visible === false) return;
      let vis = true;
      for (let p: THREE.Object3D | null = im; p; p = p.parent) if (!p.visible) vis = false;
      if (!vis) return;
      const g = im.geometry;
      const per = (g.index ? g.index.count : g.attributes.position.count) / 3;
      const k = im.isInstancedMesh ? im.count : 1;
      if (k <= 0) return;
      calls++;
      meshes += im.isInstancedMesh ? 1 : 0;
      tris += per * k;
    });
    return { drawCalls: calls, triangles: Math.round(tris), instancedMeshes: meshes };
  }

  /** Every piece count of the loaded stage assets (diagnosis). */
  stagePieces(): Record<string, number> {
    return Object.fromEntries(Object.entries(this.stageAssets).map(([id, a]) => [id, piecesAt(a, 0).length]));
  }
}

export { ROT_NORTH, CHAIN_PITCH_M };
