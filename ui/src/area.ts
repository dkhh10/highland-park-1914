// Areas (slice 2, State B): the magneto line (slice 1, the default load) and the John R Final
// Assembly room with its own simulation (sim/scenarios/slice2/chassis_B), in a second worker that
// is created only when the room streams in (plant.json finalAssembly.area: camera within 120 ft of
// the area box, or a teleport there; hidden and paused again beyond 180 ft).
//
// Both simulations keep running while the room is loaded; the panels (time bar, KPI, inspector,
// what-if) follow the area the camera is in. Each area is a channel: its driver's listener writes
// the store only while the channel is active; otherwise its latest calls are held and replayed on
// the switch, after the store values the channel had when it was left are restored. On the default
// load (camera in the shop) nothing of this runs: no worker, no fetch, the store is the magneto
// line's exactly as before.

import { signal } from "@preact/signals";
import type { Command, Layout, ViewState } from "../../sim/src/index";
import type { DriverListener } from "./simdriver";
import { SimDriver } from "./simdriver";
import { S, live, notify } from "./store";
import type { Actions } from "./actions";
import { createActions, type WorldPort } from "./actions";
import { spawnSimWorker } from "../../sim/worker/spawn";
import { PARAM_TABLES, SCENARIOS } from "./data/scenarios";
import type { World } from "../../world/src/world";
import { ChassisArea } from "../../world/src/chassisArea";
import { johnRDerived, type ParamTable } from "../../world/src/johnR";
import { loadPlant } from "../../world/src/layout";
import plantRaw from "../../world/layout/plant.json";
import { FT } from "../../world/src/chassisLayout";
import { johnRWalkArea, type WalkArea } from "../../world/src/walkArea";
import { bottleneckId } from "./kpidefs";

export type AreaId = "magneto" | "johnR";
export const AREA_LABEL: Record<AreaId, string> = {
  magneto: "Flywheel-magneto line (slice 1)",
  johnR: "John R Final Assembly, State B (slice 2)",
};
export const CHASSIS_SCENARIO = "chassis_B";
/** Shown when State A is asked for inside the room (D107 ruling 8: State A's location is a reading at about even odds). */
export const STATE_A_NOTICE = "This room shows State B only, because where the stationary chassis assembly of September 1913 (State A) stood is not settled from the sources, so it is not built.";

/** Store values a channel owns (restored when it becomes active again). */
interface Saved {
  scenario: typeof S.scenario.value;
  time: typeof S.time.value;
  kpi: typeof S.kpi.value;
  whatIf: typeof S.whatIf.value;
  layout: Layout | null;
  view: ViewState | null;
  segmentLog: typeof live.segmentLog.value;
}

type Call = { k: keyof DriverListener; args: unknown[] };
const COLLAPSE = new Set<keyof DriverListener>(["onView", "onTime", "onWarmup", "onCommands"]);

class Channel {
  saved: Saved | null = null;
  held: Call[] = [];
  constructor(readonly id: AreaId) {}
}

export const activeArea = signal<AreaId>("magneto");
export const areaLoaded = signal(false);

export class AreaController {
  private readonly ch: Record<AreaId, Channel> = { magneto: new Channel("magneto"), johnR: new Channel("johnR") };
  /** The magneto line's latest view and when it arrived (the world draws the line from it whatever the active area). */
  magView: ViewState | null = null;
  magViewWall = 0;
  private chView: ViewState | null = null;
  private chViewWall = 0;
  chDriver: SimDriver | null = null;
  chActions: Actions | null = null;
  area: ChassisArea | null = null;
  private loading: Promise<void> | null = null;
  private shopBounds: World["rig"]["bounds"] = null;
  private hiddenWestFace = 0;
  private hiddenWestSash = 0;
  private westHidden = false;
  /** Hide slice 1's west-face sash with its bays (see WEST_FACE_SASH); a test hook may switch it to compare. */
  hideWestSash = true;
  private sashDirty = false;
  setHideWestSash(on: boolean): void {
    this.hideWestSash = on;
    this.sashDirty = true;
  }
  readonly router: Actions;
  magDriver: SimDriver | null = null;
  private magActions: Actions | null = null;
  private worldPort: WorldPort | null = null;

  constructor(private readonly world: World) {
    this.router = this.makeRouter();
  }

  /** The magneto line's driver and actions (main.tsx); returns the routing actions for ctx.actions. */
  setMag(driver: SimDriver, actions: Actions, port: WorldPort): Actions {
    this.magDriver = driver;
    this.magActions = actions;
    this.worldPort = port;
    return this.router;
  }

  get active(): AreaId {
    return activeArea.value;
  }
  get chassisView(): ViewState | null {
    return this.chView;
  }

  /** The listener a driver gets: writes the store only while its channel is active. */
  gate(id: AreaId, L: DriverListener): DriverListener {
    const c = this.ch[id];
    const out = {} as DriverListener;
    for (const k of Object.keys(L) as (keyof DriverListener)[]) {
      const f = L[k] as ((...a: unknown[]) => void) | undefined;
      if (!f) continue;
      (out as unknown as Record<string, (...a: unknown[]) => void>)[k] = (...args: unknown[]) => {
        if (id === "magneto" && k === "onView") {
          this.magView = args[0] as ViewState;
          this.magViewWall = performance.now();
        }
        if (id === "johnR" && k === "onView") {
          this.chView = args[0] as ViewState;
          this.chViewWall = performance.now();
        }
        if (activeArea.value === id) return f.apply(L, args);
        if (COLLAPSE.has(k) && c.held.length && c.held[c.held.length - 1].k === k) c.held[c.held.length - 1] = { k, args };
        else c.held.push({ k, args });
        if (c.held.length > 400) c.held.splice(0, c.held.length - 400);
      };
    }
    return out;
  }

  private save(): Saved {
    return { scenario: S.scenario.value, time: S.time.value, kpi: S.kpi.value, whatIf: S.whatIf.value, layout: live.layout.value, view: live.view.value, segmentLog: live.segmentLog.value };
  }

  private restore(s: Saved): void {
    S.scenario.value = s.scenario;
    S.time.value = s.time;
    S.kpi.value = { ...s.kpi, windowMin: S.kpi.value.windowMin };
    S.whatIf.value = s.whatIf;
    live.layout.value = s.layout;
    live.view.value = s.view;
    live.segmentLog.value = s.segmentLog;
  }

  /** Makes `id` the area the panels show (store swap, held calls replayed). */
  activate(id: AreaId): void {
    const from = activeArea.value;
    if (from === id) return;
    this.ch[from].saved = this.save();
    const to = this.ch[id];
    S.selection.value = null;
    if (to.saved) this.restore(to.saved);
    else if (id === "johnR") {
      const d = this.chDriver;
      this.restore({
        scenario: { state: "B", slice: "chassis", scenarioIds: [CHASSIS_SCENARIO], seed: S.scenario.value.seed, scenarioId: CHASSIS_SCENARIO },
        time: { ...S.time.value, simMs: d?.now ?? 0, running: d?.running ?? false, speed: d?.speed ?? 1, clock: "", scrub: { minMs: 0, maxMs: d?.furthest ?? 0 } },
        kpi: { ...S.kpi.value, report: null, window: null, history: [] },
        whatIf: { commands: [], dirty: false, lastError: null },
        layout: d?.layout ?? null, view: null, segmentLog: [],
      });
    }
    activeArea.value = id;
    const held = to.held;
    to.held = [];
    const L = id === "johnR" ? this.chListener : this.magListener;
    for (const c of held) (L?.[c.k] as ((...a: unknown[]) => void) | undefined)?.apply(L, c.args);
    if (id === "johnR" && this.chDriver) {
      const w = this.chDriver.warmup;
      S.time.value = { ...S.time.value, start: { mode: w.mode, originMs: w.originMs, warmMs: w.warmMs, warmWallMs: w.wallMs } };
    }
  }

  private magListener: DriverListener | null = null;
  private chListener: DriverListener | null = null;
  /** The magneto listener as written in main.tsx (for replays). */
  setMagListener(L: DriverListener): DriverListener {
    this.magListener = L;
    return this.gate("magneto", L);
  }

  private makeRouter(): Actions {
    const ROUTED = new Set<keyof Actions>(["play", "pause", "togglePlay", "setSpeed", "scrubTo", "stepBy", "reset", "resetToStart", "setWorkers", "setOpTimeFactor", "setLineSpeed", "setBufferCapacity", "setSupply", "addSegment", "removeSegment", "undoWhatIf", "clearWhatIf"]);
    const refuse = async () => {
      notify(STATE_A_NOTICE, "info", 10000);
    };
    return new Proxy({} as Actions, {
      get: (_t, k: string) => {
        const key = k as keyof Actions;
        if (activeArea.value === "johnR" && this.chActions) {
          if (key === "setState" || key === "setScenario") return refuse;
          if (ROUTED.has(key)) return this.chActions[key];
        }
        return this.magActions![key];
      },
    });
  }

  /** Builds the room and starts the chassis simulation (once). */
  ensureLoaded(): Promise<void> {
    this.loading ??= this.doLoad();
    return this.loading;
  }

  private async doLoad(): Promise<void> {
    const plant = loadPlant(plantRaw);
    const tables = [PARAM_TABLES["chassis_B.json"]].filter(Boolean) as unknown as ParamTable[];
    const derived = johnRDerived(plant, tables);
    const area = new ChassisArea(this.world.roots.env, plant, tables, derived, this.world.lit);
    this.area = area;
    this.world.areas.push(area);
    area.visible = true;
    const sc = SCENARIOS[CHASSIS_SCENARIO] as unknown as { milestones?: { id: string }[] };
    const client = spawnSimWorker("sim-chassis");
    const self = this;
    const chL: DriverListener = {
      onLoaded(layout) {
        live.layout.value = layout;
        live.segmentLog.value = [];
        area.setLayout(layout);
      },
      onGeometry(layout) {
        live.layout.value = layout;
        area.setLayout(layout);
      },
      onView(view, now) {
        live.view.value = view;
        S.time.value = { ...S.time.value, simMs: now, clock: clock(now, live.layout.value) };
      },
      onTime(now, furthest, minMs) {
        S.time.value = { ...S.time.value, simMs: now, clock: clock(now, live.layout.value), scrub: { minMs, maxMs: furthest } };
      },
      onKpis(report, window) {
        const k = S.kpi.value;
        const src = window ?? report;
        if (!src) {
          S.kpi.value = { ...k, report: null, window: null, history: [] };
          return;
        }
        const last = k.history[k.history.length - 1];
        const history = !last || src.windowMs[1] - last.t >= 60000 || src.windowMs[1] < last.t
          ? [...(src.windowMs[1] < (last?.t ?? 0) ? [] : k.history), { t: src.windowMs[1], perHour: src.throughput.perHour, wip: src.wip.mean, labourMinPerUnit: src.labourMinPerUnit, bottleneck: bottleneckId(src.bottleneck) }].slice(-240)
          : k.history;
        S.kpi.value = { ...k, report, window, history };
      },
      onCommands(commands) {
        S.whatIf.value = { ...S.whatIf.value, commands: [...commands], dirty: commands.length > 0 };
      },
      onError(where, message) {
        notify(`John R simulation, ${where}: ${message}`, "error");
      },
    };
    this.chListener = chL;
    const drv = new SimDriver(client, this.gate("johnR", chL));
    drv.windowMin = S.kpi.value.windowMin;
    this.chDriver = drv;
    // Its own actions object (time, what-if) on the chassis driver; camera and view options stay shared.
    this.chActions = createActions(drv, this.worldPort!, { start: "warm" });
    void area.load(sc.milestones ?? []);
    await drv.load(CHASSIS_SCENARIO, S.scenario.value.seed, { start: "warm" });
    area.setLayout(drv.layout!);
    if (activeArea.value === "johnR") {
      const w = drv.warmup;
      S.time.value = { ...S.time.value, start: { mode: w.mode, originMs: w.originMs, warmMs: w.warmMs, warmWallMs: w.wallMs } };
    }
    drv.setRunning(true);
    if (activeArea.value === "johnR") S.time.value = { ...S.time.value, running: true };
    areaLoaded.value = true;
  }

  /** Plant feet of the camera. */
  private camPlant(): { X: number; Y: number } {
    const p = this.world.rig.position;
    return { X: p.x / FT, Y: -p.z / FT };
  }

  /** Distance (ft, plan) from the camera to the area box of plant.json finalAssembly.area. */
  private distToBox(): number {
    const { X, Y } = this.camPlant();
    const b = AREA_BOX;
    const dx = Math.max(b.X[0] - X, 0, X - b.X[1]);
    const dy = Math.max(b.Y[0] - Y, 0, Y - b.Y[1]);
    return Math.hypot(dx, dy);
  }

  /** Per frame: streaming, active area, west-face hiding, walk bounds, chassis driver tick and area frame. */
  frame(dtWall: number, now: number): void {
    const dist = this.distToBox();
    if (!this.loading && dist <= LOAD_RADIUS_FT) void this.ensureLoaded();
    const area = this.area;
    if (area) {
      const show = area.visible ? dist <= UNLOAD_RADIUS_FT : dist <= LOAD_RADIUS_FT;
      area.visible = show;
    }
    const { X, Y } = this.camPlant();
    const inside = X >= ROOM_X0 && X <= AREA_BOX.X[1] && Y >= AREA_BOX.Y[0] && Y <= AREA_BOX.Y[1];
    const want: AreaId = inside && area?.visible ? "johnR" : "magneto";
    if (want !== activeArea.value && (want === "magneto" || this.chDriver)) this.activate(want);
    // Slice 1's John R west face (env.wall.bay_4storey at X 741, facing west, 40 ft deep, 59 ft):
    // hidden while the camera is east of it, so the room and its street front are not cut.
    const hide = !!area?.visible && X > WEST_FACE_X + 1;
    if (hide !== this.westHidden || this.sashDirty) {
      this.westHidden = hide;
      this.sashDirty = false;
      this.hiddenWestFace = this.world.setEnvHidden("env.wall.bay_4storey", hide ? isJohnRWestFace : null);
      // the face's sash (slice 1, same transform as its bays: origin on the facade plane X 741)
      this.hiddenWestSash = 0;
      for (const id of WEST_FACE_SASH) this.hiddenWestSash += this.world.setEnvHidden(id, hide && this.hideWestSash ? isJohnRWestFace : null);
    }
    this.walkBounds(inside);
    const d = this.chDriver;
    if (d && area?.visible) {
      d.tick(dtWall);
      const v = this.chView;
      const vt = v ? v.t : 0;
      const T = d.running ? Math.min(Math.max(d.target, vt), vt + (now - this.chViewWall) * d.speed) : vt;
      area.setFrame(v, T);
    }
  }

  /**
   * Walking inside the room: the room's walk area (world/src/walkArea.ts johnRWalkArea: the floor,
   * door D with a short apron on John R Street, the columns as circles) replaces the shop's bounds
   * rectangle; outside the room the shop's bounds apply again.
   */
  private walkBounds(inside: boolean): void {
    const rig = this.world.rig;
    if (inside && !rig.walkArea) {
      if (rig.bounds) this.shopBounds = rig.bounds;
      this.walk ??= roomWalkArea();
      rig.walkArea = this.walk;
    } else if (!inside && rig.walkArea) {
      rig.walkArea = null;
      if (this.shopBounds) rig.bounds = this.shopBounds;
    }
  }
  private walk: WalkArea | null = null;

  /** Teleport to a place (the "Go to" menu); loads the room first when needed. */
  async goTo(id: AreaId): Promise<void> {
    if (id === "magneto") {
      const p = this.world.defaultPose();
      this.world.rig.walkArea = null;
      if (this.world.rig.bounds && this.shopBounds) this.world.rig.bounds = this.shopBounds;
      this.router.teleport(p.position, p.yaw, p.pitch);
      return;
    }
    const pose = JOHNR_POSE;
    this.walkBounds(true);
    this.router.teleport(pose.position, pose.yaw, pose.pitch);
    await this.ensureLoaded();
  }

  stats(): Record<string, unknown> {
    return {
      active: activeArea.value,
      loaded: !!this.area?.loaded,
      westFaceHidden: this.westHidden ? this.hiddenWestFace : 0,
      westSashHidden: this.westHidden ? this.hiddenWestSash : 0,
      chassisSimMs: this.chDriver?.now ?? null,
      area: this.area?.stats() ?? null,
      draw: this.area?.drawCounts() ?? null,
    };
  }

  /** Commands for test scripts on the chassis line (same as the what-if panel uses). */
  apply(cmd: Command): Promise<unknown> {
    return this.chDriver ? this.chDriver.apply(cmd) : Promise.resolve({ ok: false, error: "not loaded" });
  }
}

function clock(t: number, layout: Layout | null): string {
  const shiftMs = layout?.shiftMs ?? 0;
  if (!(shiftMs > 0)) return "";
  const shift = Math.floor(t / shiftMs) + 1;
  const into = t - (shift - 1) * shiftMs;
  const s = Math.floor(into / 1000);
  const start = layout?.shiftStartClockMs ?? null;
  const hms = (sec: number) => `${String(Math.floor(sec / 3600) % 24).padStart(2, "0")}:${String(Math.floor((sec % 3600) / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;
  return start !== null && Number.isFinite(start) ? `shift ${shift}, ${hms(Math.floor(start / 1000) + s)}` : `shift ${shift}, ${hms(s)} worked`;
}

const FA = (plantRaw as unknown as { structure: Record<string, { finalAssembly: { area: { box: { X: [number, number]; Y: [number, number] }; loadRadius: { ft: number }; unloadRadius: { ft: number } }; builtExtent: { X: [number, number]; Y: [number, number] } } }> }).structure["bldg.johnR"].finalAssembly;
export const AREA_BOX = FA.area.box;
export const LOAD_RADIUS_FT = FA.area.loadRadius.ft;
export const UNLOAD_RADIUS_FT = FA.area.unloadRadius.ft;
/** The room's interior ("inside" from the inner face of the west lining, 742.5, to the area box's east end, the street included). */
const ROOM_X0 = 742.5;

/** The room's walk area (world/src/walkArea.ts) from plant.json and the chassis parameters (no fetch). */
function roomWalkArea(): WalkArea {
  const plant = loadPlant(plantRaw);
  const tables = [PARAM_TABLES["chassis_B.json"]].filter(Boolean) as unknown as ParamTable[];
  const col = (plantRaw as unknown as { structure: Record<string, { finalAssembly: { column: { shaft: { in: number; chamfer: { in: number } } } } }> }).structure["bldg.johnR"].finalAssembly.column.shaft;
  return johnRWalkArea(johnRDerived(plant, tables), col.in, col.chamfer.in);
}
/** Slice 1 places the John R west face at X 741 (instances.ts, johnR.X[0]) turned 90 deg (facing west). */
const WEST_FACE_X = 741;
/** Slice 1's sash in that face (instances.ts: ground storey and upper storeys of the 4-storey bays). */
const WEST_FACE_SASH = ["env.wall.sash.16x11_5", "env.wall.sash.16x8_5"];
function isJohnRWestFace(m: import("three/webgpu").Matrix4): boolean {
  const e = m.elements;
  // world x of the instance origin = X * 0.3048; the Building A strip (also bay_4storey) lies far west.
  return Math.abs(e[12] / FT - WEST_FACE_X) < 0.5;
}
/** "Go to" pose: south end of the room between Lines 2 and 1, 5 ft eye height... at walk height, looking north along the lines. */
const JOHNR_POSE = { position: [806 * FT, 1.65, -215 * FT] as [number, number, number], yaw: 0, pitch: -0.12 };
