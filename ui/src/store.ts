// The store (ui_state.md §3): the only place UI state lives. Panels and the world subscribe to
// these signals; neither talks to the worker directly. Actions are in actions.ts.

import { computed, signal } from "@preact/signals";
import type { Command, KpiReport, Layout, ViewState } from "../../sim/src/index";
import type { InspectorModel } from "./inspector";

export type StateId = "A" | "B";
export type CameraMode = "walk" | "fly" | "matched" | "tour";
export type Tier = "high" | "medium" | "low";
export type Heatmap = "off" | "utilisation" | "blocked" | "starved";
export type SelectionKind = "station" | "worker" | "unit" | "transport" | "buffer" | "background";

/** A what-if command with the simulated time it was applied at (needed for deterministic replay). */
export type TimedCommand = Command & { atMs: number };

/**
 * How the run opened (D021). mode "warm": after the warm-up shift; originMs is its end, where
 * KPIs "since start" begin (the warm-up is excluded, as in the scorer). "cold": the empty line
 * at t = 0. warmMs: the scenario's warm-up length; warmWallMs: wall ms it took in the worker.
 */
export interface StartInfo {
  mode: "warm" | "cold";
  originMs: number;
  warmMs: number;
  warmWallMs: number | null;
}

export interface KpiSample {
  t: number;
  perHour: number;
  wip: number;
  labourMinPerUnit: number | null;
  bottleneck: string | null;
}

export interface UiState {
  scenario: { state: StateId; slice: string; scenarioIds: string[]; seed: number; scenarioId: string };
  /** start: how the run opened (D021), see StartInfo. */
  time: { simMs: number; running: boolean; speed: number; clock: string; scrub: { minMs: number; maxMs: number }; start: StartInfo };
  camera: { mode: CameraMode; matchedId?: string; position: [number, number, number]; yaw: number; pitch: number };
  /** "background": an item of the background layer (D014, not simulated). */
  selection: null | { kind: SelectionKind; id: string };
  inspector: null | InspectorModel;
  whatIf: { commands: TimedCommand[]; dirty: boolean; lastError: string | null };
  kpi: { report: KpiReport | null; window: KpiReport | null; history: KpiSample[]; windowMin: number };
  /** background: the background layer of D014 ("Surrounding shop (not simulated)"), default on, URL ?bg=0 turns it off. */
  overlays: { heatmap: Heatmap; labels: boolean; photo1914: boolean; background: boolean };
  quality: { tier: Tier; renderer: "webgpu" | "webgl2" };
  load: { phase: string; progress: number; errors: string[] };
}

export const S = {
  scenario: signal<UiState["scenario"]>({ state: "B", slice: "magneto", scenarioIds: [], seed: 1, scenarioId: "" }),
  time: signal<UiState["time"]>({ simMs: 0, running: false, speed: 1, clock: "", scrub: { minMs: 0, maxMs: 0 }, start: { mode: "warm", originMs: 0, warmMs: 0, warmWallMs: null } }),
  camera: signal<UiState["camera"]>({ mode: "fly", position: [0, 6, 14], yaw: 0, pitch: -0.35 }),
  selection: signal<UiState["selection"]>(null),
  whatIf: signal<UiState["whatIf"]>({ commands: [], dirty: false, lastError: null }),
  kpi: signal<UiState["kpi"]>({ report: null, window: null, history: [], windowMin: 10 }),
  overlays: signal<UiState["overlays"]>({ heatmap: "off", labels: false, photo1914: false, background: true }),
  quality: signal<UiState["quality"]>({ tier: "high", renderer: "webgl2" }),
  load: signal<UiState["load"]>({ phase: "start", progress: 0, errors: [] }),
};

/** Live simulation data the world and inspector read (not part of the serialisable UI state). */
export const live = {
  layout: signal<Layout | null>(null),
  view: signal<ViewState | null>(null),
  /** Segment history of this run from the sim's segment.state events (sim_api v0.4), newest last. */
  segmentLog: signal<{ t: number; segment: string; status: string }[]>([]),
  notices: signal<{ id: number; text: string; level: "info" | "error" }[]>([]),
  devMenu: signal(false),
};

// The builder is a signal so the computed re-subscribes once it is installed.
const inspectorFn = signal<(() => InspectorModel | null) | null>(null);
export function setInspectorBuilder(fn: () => InspectorModel | null): void {
  inspectorFn.value = fn;
}
export const inspector = computed<InspectorModel | null>(() => {
  const f = inspectorFn.value;
  return f ? f() : null;
});

export function getState(): UiState {
  return {
    scenario: S.scenario.value,
    time: S.time.value,
    camera: S.camera.value,
    selection: S.selection.value,
    inspector: inspector.value,
    whatIf: S.whatIf.value,
    kpi: S.kpi.value,
    overlays: S.overlays.value,
    quality: S.quality.value,
    load: S.load.value,
  };
}

let noticeId = 1;
export function notify(text: string, level: "info" | "error" = "info", ttlMs = 8000): void {
  const id = noticeId++;
  live.notices.value = [...live.notices.value, { id, text, level }];
  if (ttlMs > 0) setTimeout(() => (live.notices.value = live.notices.value.filter((n) => n.id !== id)), ttlMs);
}

/**
 * Shift clock (ui_state §3 time.clock). With the scenario's shift.startClock (sim_api v0.4,
 * layout().shiftStartClockMs, a parameter) it is the wall-clock time of day; without it, the
 * time worked into the shift, labelled as such (the start time is not stated).
 */
export function shiftClock(t: number, shiftMs: number, startClockMs: number | null = null): string {
  if (!(shiftMs > 0)) return "";
  const shift = Math.floor(t / shiftMs) + 1;
  const into = t - (shift - 1) * shiftMs;
  const hms = (ms: number) => {
    const s = Math.floor(ms / 1000);
    return `${String(Math.floor(s / 3600) % 24).padStart(2, "0")}:${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  };
  if (startClockMs !== null && Number.isFinite(startClockMs)) return `shift ${shift}, ${hms(startClockMs + into)}`;
  return `shift ${shift}, ${hms(into)} worked`;
}
