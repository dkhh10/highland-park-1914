// Superseded for stationary_gang by sim v0.6 (docs/interfaces/sim_api.md, Proposed v0.6); the
// carrier transport kind is still design only. Original Phase-1 note follows.
// Slice-2 transport kinds: designed, NOT implemented in v0.1. The loader rejects them with a
// clear error. Design note: docs/interfaces/notes_slice2_model.md. These declarations fix the
// scenario shape so the historian and the scenario author can prepare data now.

/** Units stand still at fixed locations; gangs of assemblers walk from location to location. */
export interface StationaryGangSpec {
  id: string;
  kind: "stationary_gang";
  entry: { buffer: string } | { source: "unlimited" };
  /** Number of fixed assembly locations (param, count). */
  locations: { param: string };
  /** Distance between neighbouring locations (param, length): walking time of gangs and carriers. */
  locationSpacing: { param: string };
  /** Walking speed of men between locations (param, speed). */
  walkSpeed: { param: string };
  /** Gangs: each does an ordered set of operations on every unit, visiting locations in turn. */
  gangs: { id: string; ops: string[]; workers: { param: string }; route: "sequential_locations" }[];
  /** How a finished unit leaves its location and when a new frame is laid down. */
  release: "on_completion";
}

/** Men bringing parts from stock to points of use; a resource that work stations wait on. */
export interface CarrierSpec {
  id: string;
  kind: "carrier";
  workers: { param: string };
  /** Load carried per trip (param, count) and walking speed (param, speed). */
  loadPerTrip: { param: string };
  walkSpeed: { param: string };
  /** Pick-up point and the parts buffers it serves, with distances (param, length) each. */
  from: string;
  serves: { buffer: string; distance: { param: string } }[];
  /** Trip trigger: a buffer at or below its reorder point (param, count) calls a carrier. */
  reorderPoint: { param: string };
}

export const SLICE2_KINDS = ["stationary_gang", "carrier"] as const;
