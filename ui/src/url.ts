// URL state (ui_state.md §8): ?state=B&slice=magneto&seed=1&t=3600&cam=fly&tier=medium
// (t in simulated seconds from the empty line). Extra dev keys: renderer=webgl2, scenario=<id>.
// View key: ui=0 (interface hidden; kept in the address by layout.ts while hidden). Start key:
// t0=cold (open on the empty line; default: after the warm-up shift, D021). paused=1: open paused
// (default: the warm open runs at 1x once the first view is up, D037 item 5).

import type { CameraMode, StateId, Tier } from "./store";

export interface UrlState {
  state: StateId;
  slice: string;
  seed: number;
  t: number | null;
  cam: CameraMode | null;
  tier: Tier | null;
  forceWebGL: boolean;
  scenario: string | null;
  /** Render entry keys (scorer/ui/render.ts): matched camera id, 1914 photo mode, render mode (no UI, frozen grain). */
  matched: string | null;
  photo: boolean;
  render: boolean;
  /** Background layer (D014) on unless ?bg=0. */
  background: boolean;
  /** ?ui=0: start with the interface hidden (only the restore button; ui/src/layout.ts). */
  uiHidden: boolean;
  /**
   * ?t0=cold: open on the empty line at the start of the first shift (t = 0); default (or
   * ?t0=warm): open after the warm-up shift (D021). A `t` earlier than the end of the warm-up
   * also opens cold, because `t` is absolute simulated time from the empty line.
   */
  start: "warm" | "cold";
  /** ?paused=1: open paused instead of running (D037 item 5; reduced motion also opens paused). */
  paused: boolean;
}

export function readUrl(search = location.search): UrlState {
  const q = new URLSearchParams(search);
  const st = q.get("state");
  const cam = q.get("cam");
  const tier = q.get("tier");
  const seed = Number(q.get("seed"));
  const t = q.get("t");
  return {
    state: st === "A" ? "A" : "B",
    slice: q.get("slice") ?? "magneto",
    seed: Number.isInteger(seed) && seed > 0 ? seed : 1,
    t: t !== null && Number.isFinite(Number(t)) ? Number(t) : null,
    cam: cam === "walk" || cam === "fly" || cam === "tour" || cam === "matched" ? cam : null,
    tier: tier === "high" || tier === "medium" || tier === "low" ? tier : null,
    matched: q.get("matched"),
    photo: q.get("photo") === "1",
    render: q.get("render") === "1",
    background: q.get("bg") !== "0",
    uiHidden: q.get("ui") === "0",
    start: q.get("t0") === "cold" ? "cold" : "warm",
    paused: q.get("paused") === "1",
    forceWebGL: q.get("renderer") === "webgl2",
    scenario: q.get("scenario"),
  };
}

export function writeUrl(s: { state: StateId; slice: string; seed: number; tSec: number; cam: CameraMode; tier: Tier; background?: boolean; start?: "warm" | "cold" }): void {
  const q = new URLSearchParams(location.search);
  if (s.start === "cold") q.set("t0", "cold");
  else if (s.start === "warm") q.delete("t0");
  q.set("state", s.state);
  q.set("slice", s.slice);
  q.set("seed", String(s.seed));
  q.set("t", String(Math.floor(s.tSec)));
  q.set("cam", s.cam);
  q.set("tier", s.tier);
  if (s.background === false) q.set("bg", "0");
  else q.delete("bg");
  const url = `${location.pathname}?${q.toString()}`;
  if (url !== `${location.pathname}${location.search}`) history.replaceState(null, "", url);
}
