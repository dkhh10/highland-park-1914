// window.__hp: the read-only test API of ui_state.md §7. It never bypasses the store: pick and
// teleport call the same actions as the controls. Extra read-only helpers (screenOf, render,
// timing) exist for the check 5 and check 6 scripts.

import type { KpiReport } from "../../sim/src/index";
import type { Actions } from "./actions";
import type { SimDriver } from "./simdriver";
import { S, live, getState, type UiState } from "./store";
import { prof, type FrameStats } from "../../world/src/perf";

export interface Health {
  consoleErrors: string[];
  /** Frames over 100 ms outside the 500 ms quiet window after a load or rebuild (ui_state.md §7). */
  longFrames: number;
  /** Frames over 100 ms over the whole page life, loads included (scorer v0.3 request). */
  longFramesAll: number;
  /** Largest frame time over the whole page life, ms. */
  maxFrameMsAll: number;
  frames: number;
}

export interface HpApi {
  getState(): UiState;
  whenIdle(timeoutMs?: number): Promise<void>;
  simNow(): number;
  kpis(): { report: KpiReport | null; window: KpiReport | null };
  pick(kind: "station" | "worker" | "unit" | "transport" | "buffer" | "background", id: string): void;
  teleport(position: [number, number, number], yaw: number, pitch: number): void;
  frameTimes(): number[];
  /** CPU ms of the last 600 frame callbacks (not part of ui_state §7; for check 6). */
  frameWork(): number[];
  /** Per-frame breakdown of the last up to 4096 frames (world/src/perf.ts FrameProfiler; check 6 diagnosis). */
  frameProfile(last?: number): { cols: string[]; at: number[]; rows: number[][] };
  stateHash(): Promise<string>;
  health(): Health;
  screenOf(kind: "station" | "worker", id: string): [number, number] | null;
  render(): { drawCalls: number; triangles: number; backend: string; tier: string };
  timing(): { navToReadyMs: number | null; navToFirstFrameMs: number | null; navToWorldBuiltMs: number | null };
  scene(): unknown;
  /** Camera-pass draw calls and triangles grouped by set name (World.drawList; budget diagnosis). */
  drawList(): Record<string, { calls: number; triangles: number }>;
  pointerLocked(): boolean;
  /** The rig's live pose (not the 150 ms store copy) and, for a matched camera, the pose its file prescribes. */
  cameraPose(): CameraPoseInfo;
  /** A fixed pose with a horizontal field of view (render CLI waypoints); not a user control. */
  setPoseFov(position: [number, number, number], yaw: number, pitch: number, hfovDeg: number): void;
  /** Exposure, key, flash and lightmap state of the lighting pass (render sidecars, tests). */
  lighting(): unknown;
  /** Test hook for scorer/ui/check_photo.ts: fixed exposure, grain on or off. */
  photoTest(o: { exposure: number; grain: boolean; field?: [number, number, number] | null }): void;
  /** Test hook (check:photo fixed points): the Blender baked-preview configuration on or off. */
  lightTest(o: { bakedOnly: boolean; white?: boolean; rectIds?: boolean; bakedL?: boolean; atlasUV?: boolean; preview?: boolean; bakedAO?: boolean; texUV?: boolean; albedo?: boolean }): void;
  /** Test hook (scorer/ui/rect_debug.ts): instance-atlas rects at a grid of screen fractions, as held by the runtime and as baked. */
  rectProbe(o: { grid: [number, number] }): unknown[];
  /** Test hook: screen position and visibility of world points, or ray picks at screen fractions. */
  lightPoints(o: { points?: [number, number, number][]; pick?: [number, number][] }): { screen?: [number, number]; visible?: boolean; point?: [number, number, number]; material: string | null; distance: number | null; instAtlasUV?: [number, number] | null }[];
}

export interface CameraPoseInfo {
  mode: string;
  position: [number, number, number];
  yaw: number;
  pitch: number;
  hfovDeg: number | null;
  matched: { id: string; position: [number, number, number]; yaw: number; pitch: number; hfovDeg: number } | null;
}

export function installHooks(deps: {
  driver: SimDriver;
  actions: Actions;
  frames: FrameStats;
  screenOf: (kind: "station" | "worker", id: string) => [number, number] | null;
  renderInfo: () => { drawCalls: number; triangles: number };
  timing: { readyMs: number | null; firstFrameMs: number | null; builtMs: number | null };
  scene: () => unknown;
  /** Sim time of the view the world last drew (World.lastViewTime). */
  drawnViewT: () => number;
  drawList: () => Record<string, { calls: number; triangles: number }>;
  cameraPose: () => CameraPoseInfo;
  setPoseFov: (position: [number, number, number], yaw: number, pitch: number, hfovDeg: number) => void;
  lighting: () => unknown;
  photoTest: (o: { exposure: number; grain: boolean; field?: [number, number, number] | null }) => void;
  lightTest: (o: { bakedOnly: boolean; white?: boolean; rectIds?: boolean; bakedL?: boolean; atlasUV?: boolean; preview?: boolean; bakedAO?: boolean; texUV?: boolean; albedo?: boolean }) => void;
  rectProbe: (o: { grid: [number, number] }) => unknown[];
  lightPoints: (o: { points?: [number, number, number][]; pick?: [number, number][] }) => { screen?: [number, number]; visible?: boolean; point?: [number, number, number]; material: string | null; distance: number | null; instAtlasUV?: [number, number] | null }[];
}): void {
  // Bounded: the first 200 messages are kept (a repeating error must not grow the heap).
  const consoleErrors: string[] = [];
  const keep = (m: string) => {
    if (consoleErrors.length < 200) consoleErrors.push(m);
  };
  const origError = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    keep(args.map((a) => (a instanceof Error ? a.message : String(a))).join(" "));
    origError(...args);
  };
  window.addEventListener("error", (e) => keep(`uncaught: ${e.message}`));
  window.addEventListener("unhandledrejection", (e) => keep(`unhandled rejection: ${String((e as PromiseRejectionEvent).reason)}`));

  const api: HpApi = {
    getState: () => JSON.parse(JSON.stringify(getState())) as UiState,
    whenIdle(timeoutMs = 30000) {
      const t0 = performance.now();
      let idleAt: number | null = null;
      return new Promise<void>((resolve, reject) => {
        const poll = () => {
          // Idle = the driver queue is empty AND the world has drawn the view of the driver's tick
          // AND the KPI report is of that same tick (C1a: scene() and the report compared on one
          // tick). The sync wait is capped at 3 s after idle (no frames in a hidden tab).
          if (S.load.value.phase === "ready" && deps.driver.idle) {
            const vt = live.view.value?.t;
            const rep = S.kpi.value.report;
            const synced = vt === undefined || (deps.drawnViewT() === vt && (!rep || rep.windowMs[1] === vt));
            if (synced) return resolve();
            idleAt ??= performance.now();
            if (performance.now() - idleAt > 3000) return resolve();
          } else idleAt = null;
          if (performance.now() - t0 > timeoutMs) return reject(new Error(`whenIdle: timeout after ${timeoutMs} ms (queue ${deps.driver.queueLength})`));
          setTimeout(poll, 10);
        };
        poll();
      });
    },
    simNow: () => deps.driver.now,
    kpis: () => ({ report: S.kpi.value.report, window: S.kpi.value.window }),
    pick: (kind, id) => deps.actions.select(kind, id),
    teleport: (p, yaw, pitch) => deps.actions.teleport(p, yaw, pitch),
    frameTimes: () => deps.frames.times(),
    frameWork: () => deps.frames.workTimes(),
    frameProfile: (last) => prof.dump(last),
    stateHash: async () => (await deps.driver.stateHash()).hash,
    health: () => ({ consoleErrors: [...consoleErrors], longFrames: deps.frames.longFrames, longFramesAll: deps.frames.longFramesAll, maxFrameMsAll: deps.frames.maxFrameMsAll, frames: deps.frames.frames }),
    screenOf: deps.screenOf,
    render: () => ({ ...deps.renderInfo(), backend: S.quality.value.renderer, tier: S.quality.value.tier }),
    timing: () => ({ navToReadyMs: deps.timing.readyMs, navToFirstFrameMs: deps.timing.firstFrameMs, navToWorldBuiltMs: deps.timing.builtMs }),
    scene: () => JSON.parse(JSON.stringify(deps.scene())) as unknown,
    drawList: () => deps.drawList(),
    pointerLocked: () => document.pointerLockElement !== null,
    cameraPose: () => JSON.parse(JSON.stringify(deps.cameraPose())) as CameraPoseInfo,
    setPoseFov: deps.setPoseFov,
    lighting: () => JSON.parse(JSON.stringify(deps.lighting())) as unknown,
    photoTest: deps.photoTest,
    lightTest: deps.lightTest,
    rectProbe: (o) => JSON.parse(JSON.stringify(deps.rectProbe(o))) as unknown[],
    lightPoints: (o) => JSON.parse(JSON.stringify(deps.lightPoints(o))) as ReturnType<HpApi["lightPoints"]>,
  };
  (window as unknown as { __hp: HpApi }).__hp = api;
}
