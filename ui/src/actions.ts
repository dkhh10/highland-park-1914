// Actions (ui_state.md §4). Every visitor change goes through here: the store is updated and
// model changes are sent to the simulation as Commands. Panels, keyboard shortcuts and the
// __hp test hooks all call these same functions.

import type { AddSegmentCommand, Command } from "../../sim/src/index";
import type { SimDriver, StartMode } from "./simdriver";
import { S, notify, type CameraMode, type Heatmap, type SelectionKind, type StateId, type Tier } from "./store";
import { SLICES, scenarioFor } from "./data/scenarios";

export const SPEED_PRESETS = [1, 10, 60, 200, 1000];
export const SPEEDS = [1, 2, 5, 10, 20, 50, 60, 100, 200, 500, 1000];

export interface WorldPort {
  setCameraMode(mode: CameraMode, matchedId?: string): void;
  setCameraPose(position: [number, number, number], yaw: number, pitch: number): void;
  setTier(tier: Tier): void;
  setPhoto(on: boolean): void;
  setPhotoFlash(on: boolean): boolean;
  setBackground(on: boolean): void;
  /** First load only: resolves when the first view's materials are built (loading screen stays up meanwhile). */
  firstViewReady?(): Promise<void>;
}

export type WhatIfResult = { ok: true } | { ok: false; error: string };

export interface Actions {
  setState(s: StateId): Promise<void>;
  setScenario(id: string): Promise<void>;
  play(): void;
  pause(): void;
  togglePlay(): void;
  setSpeed(x: number): void;
  scrubTo(ms: number): Promise<void>;
  stepBy(ms: number): Promise<void>;
  reset(): Promise<void>;
  /**
   * D021: make "cold" (the empty line at the start of the first shift) or "warm" (the line after
   * the warm-up shift) the reset target and the start of later state switches, and reset to it.
   */
  resetToStart(mode: StartMode): Promise<void>;
  setCamera(mode: CameraMode, id?: string): void;
  teleport(position: [number, number, number], yaw: number, pitch: number): void;
  select(kind: SelectionKind, id: string): void;
  clearSelection(): void;
  setWorkers(stationId: string, n: number): Promise<WhatIfResult>;
  setOpTimeFactor(opId: string, f: number): Promise<WhatIfResult>;
  setLineSpeed(transportId: string, v: number, unit?: string): Promise<WhatIfResult>;
  setBufferCapacity(bufferId: string, n: number): Promise<WhatIfResult>;
  /** Periodic and removal supplies: intervalS, batch; reorder supplies (sim v0.5): batch (the lot), reorderPoint, deliveryDelayS. */
  setSupply(supplyId: string, spec: { intervalS?: number; batch?: number; reorderPoint?: number; deliveryDelayS?: number }): Promise<WhatIfResult>;
  /** sim_api v0.4 §3a: the command without its type (transport, after, length + unit or places, stations, id). */
  addSegment(spec: Omit<AddSegmentCommand, "type">): Promise<WhatIfResult>;
  removeSegment(id: string, takeOver?: string): Promise<WhatIfResult>;
  undoWhatIf(): Promise<void>;
  clearWhatIf(): Promise<void>;
  setOverlay(key: "heatmap" | "labels" | "photo1914" | "background", value: Heatmap | boolean): void;
  /**
   * Camera flash in the 1914 photo mode (world view option, not UI-store state: shop_se.json
   * flash.photoMode gives the default and strength). Returns the new state.
   */
  setPhotoFlash(on: boolean): boolean;
  setTier(t: Tier): void;
}

export function createActions(driver: SimDriver, world: WorldPort, opts: { start?: StartMode; firstUntilMs?: number | null } = {}): Actions {
  // The start of every load (D021): warm unless the visitor (or ?t0=cold) chose the empty line.
  let startMode: StartMode = opts.start ?? "warm";
  // The URL's t applies to the first load only (absolute simulated ms from the empty line).
  let untilMs: number | null = opts.firstUntilMs ?? null;
  let firstView = true;
  const publishStart = () => {
    const w = driver.warmup;
    S.time.value = { ...S.time.value, start: { mode: w.mode, originMs: w.originMs, warmMs: w.warmMs, warmWallMs: w.wallMs } };
  };
  const whatIf = async (cmd: Command): Promise<WhatIfResult> => {
    const r = await driver.apply(cmd);
    if (r.ok) {
      S.whatIf.value = { ...S.whatIf.value, dirty: true, lastError: null };
    } else {
      S.whatIf.value = { ...S.whatIf.value, lastError: `${cmd.type}: ${r.error}` };
      notify(`The simulation refused ${cmd.type}: ${r.error}`, "error", 12000);
    }
    return r;
  };

  const loadScenario = async (id: string, state: StateId) => {
    const sc = S.scenario.value;
    S.load.value = { ...S.load.value, phase: `loading ${id}`, progress: 0.5 };
    S.selection.value = null;
    await driver.load(id, sc.seed, { start: startMode, untilMs });
    untilMs = null;
    publishStart();
    S.scenario.value = { ...sc, state, scenarioId: id, scenarioIds: [id] };
    S.whatIf.value = { commands: [], dirty: false, lastError: null };
    S.kpi.value = { ...S.kpi.value, report: null, window: null, history: [] };
    if (firstView && world.firstViewReady) {
      // fe-first-draws: the first view's shaders are built behind the loading screen.
      firstView = false;
      S.load.value = { ...S.load.value, phase: "preparing the first view", progress: 0.9 };
      await world.firstViewReady();
    }
    firstView = false;
    S.load.value = { ...S.load.value, phase: "ready", progress: 1 };
  };

  const a: Actions = {
    async setState(s) {
      const id = scenarioFor(S.scenario.value.slice, s);
      if (S.whatIf.value.commands.length > 0) notify(`Switching to State ${s} clears ${S.whatIf.value.commands.length} what-if change(s).`, "info");
      await loadScenario(id, s);
    },
    async setScenario(id) {
      const sl = SLICES[S.scenario.value.slice];
      const state: StateId = id === sl.A ? "A" : "B";
      if (S.whatIf.value.commands.length > 0) notify(`Loading ${id} clears the what-if changes.`, "info");
      await loadScenario(id, state);
    },
    play() {
      driver.setRunning(true);
      S.time.value = { ...S.time.value, running: true };
    },
    pause() {
      driver.setRunning(false);
      S.time.value = { ...S.time.value, running: false };
    },
    togglePlay() {
      if (S.time.value.running) a.pause();
      else a.play();
    },
    setSpeed(x) {
      const v = Math.max(1, Math.min(1000, Math.round(x)));
      driver.speed = v;
      S.time.value = { ...S.time.value, speed: v };
    },
    scrubTo(ms) {
      return driver.scrubTo(ms);
    },
    stepBy(ms) {
      return driver.stepBy(ms);
    },
    reset() {
      return driver.reset();
    },
    async resetToStart(mode) {
      startMode = mode;
      S.kpi.value = { ...S.kpi.value, report: null, window: null, history: [] };
      await driver.resetTo(mode);
      publishStart();
    },
    setCamera(mode, id) {
      world.setCameraMode(mode, id);
      S.camera.value = { ...S.camera.value, mode, matchedId: id };
    },
    teleport(position, yaw, pitch) {
      world.setCameraPose(position, yaw, pitch);
      S.camera.value = { ...S.camera.value, position, yaw, pitch };
    },
    select(kind, id) {
      S.selection.value = { kind, id };
    },
    clearSelection() {
      S.selection.value = null;
    },
    setWorkers: (stationId, n) => whatIf({ type: "setWorkers", stationId, n }),
    setOpTimeFactor: (opId, factor) => whatIf({ type: "setOpTimeFactor", opId, factor }),
    setLineSpeed: (transportId, value, unit = "in/min") => whatIf({ type: "setSpeed", transportId, value, unit }),
    setBufferCapacity: (bufferId, n) => whatIf({ type: "setBufferCapacity", bufferId, n }),
    setSupply: (supplyId, spec) => whatIf({ type: "setSupply", supplyId, ...spec }),
    addSegment: (spec) => whatIf({ type: "addSegment", ...spec }),
    removeSegment: (id, takeOver) => whatIf(takeOver ? { type: "removeSegment", id, takeOver } : { type: "removeSegment", id }),
    async undoWhatIf() {
      const n = driver.commands.length;
      if (n === 0) return;
      await driver.rewindWithout(n - 1);
      S.whatIf.value = { ...S.whatIf.value, dirty: driver.commands.length > 0 };
    },
    async clearWhatIf() {
      if (driver.commands.length === 0) return;
      await driver.rewindWithout(0);
      S.whatIf.value = { commands: [], dirty: false, lastError: null };
    },
    setOverlay(key, value) {
      S.overlays.value = { ...S.overlays.value, [key]: value };
      if (key === "photo1914") world.setPhoto(value as boolean);
      if (key === "background") {
        world.setBackground(value as boolean);
        const sel = S.selection.value;
        if (!value && sel?.kind === "background") S.selection.value = null;
      }
    },
    setPhotoFlash(on) {
      return world.setPhotoFlash(on);
    },
    setTier(t) {
      world.setTier(t);
      S.quality.value = { ...S.quality.value, tier: t };
    },
  };
  return a;
}
