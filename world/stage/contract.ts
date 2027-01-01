// Contract of the showpiece viewer (docs/showpiece/brief.md, D247). Owner: the lead. Builders
// implement StageModule in their own folder and import only this file, three, and world/src
// helpers; no module imports another module. Change requests go to the lead.
//
// World frame: metres, +Y up, as world/src/frame.ts plantToWorld() (x = X_ft * 0.3048,
// z = -Y_ft * 0.3048). Heading: radians about +Y, 0 = facing world +Z, positive turns to +X.
// Every moving thing comes from the simulation through StageFrame. Nothing here is a KPI target.

import type * as THREE from "three/webgpu";

import type { Hefted } from "./heft";

export type Year = "1913" | "1914";
export type StageTier = "high" | "medium" | "low";

/** What a man is visibly doing. Modules choose clips from this; `op` allows a finer choice. */
export type ManAction = "work" | "walk" | "push_truck" | "carry" | "wait" | "rest";
/** Where the hands are, for the clip family. */
export type WorkReach = "floor" | "low" | "waist" | "over_frame" | "overhead" | "pit";

/** One part in hand (D259). Which of these an operation has, and in which order, is in the handling table (cars): a wheel is rolled first and lifted afterwards. */
export type HandlingPhase = "reach" | "grip" | "roll" | "regrip" | "lift" | "move" | "seat" | "release" | "start" | "rundown" | "tighten";
/**
 * What a man does with a part now. The part's pose follows from ONE pure function of this, the grip table (cars), the place of the
 * man or men and the car: the picture of the part, the hands and the test all read that function, and there is no second path.
 * The phases divide the operation's simulated time and never change it; how they divide it is an estimate of the choreography.
 */
export interface Handling {
  /** Part in the grip table, for example wheel_f, and which of its places on the car, for example fl; "" when there is only one. */
  part: string; at: string;
  /** His hold on the part in the grip table, and how many men have hold of it: they share one phase, one `u` and one pose. */
  slot: number; crew: number;
  phase: HandlingPhase;
  /** 0..1 inside the phase, and the length of the phase in simulated ms. */
  u: number; ms: number;
  /** Car it goes on; null when that is not known yet. */
  carId: number | null;
  /** A wheel that is rolled forward along the car to its hub, not back along it: his other hand is then at it. */
  fore?: true;
  /** 1913, a wheel: he lifts it where it stands and brings it in both hands (`move`), instead of rolling it to the hub. */
  both?: true;
  /** 1913, a truck gang: this unit of a component goes from here to there (deliver.ts); `slot` is then his place in the gang's table, and `carId` is null. */
  load?: Carried;
}
/** Where a unit lies on a hand truck or in a stock: the surface (m) and the way the load lies on it, the gang's side to its left; `nose`: the truck's front is ahead (1) or behind (-1). */
export interface Deck { x: number; y: number; z: number; heading: number; nose: 1 | -1 }
/** Unit `unit` of a component on its way: from a deck to the floor beside stand `to`, or to place `to2` on another deck, by way of `over`. `down`: it is being set down, not taken up. */
export interface Carried { comp: string; unit: number; from: Deck; to: number | Deck; to2?: number; over?: [number, number][]; down?: true }

/** Standing with the hands high, at the rail, low before the knees, at the frame, on one knee, bent down. */
export type Posture = "high" | "line" | "low" | "frame" | "kneel" | "bend_low";
export interface ManPose {
  /** Of the crew that only brings stock to the cars (1913: the simulation's carriers with their hand trucks). 1914 has no such men in the simulation. */
  brings?: true;
  /** Stable simulation worker id: appearance is a hash of it, the same in every run. */
  id: string;
  x: number; y: number; z: number;
  heading: number;
  action: ManAction;
  reach: WorkReach;
  /** Posture in which he works, for his whole operation; absent: chosen from the height of his work. From the table of places (core/places.ts). */
  posture?: Posture;
  /** Key of his place in that table, set exactly when `posture` is: 1914 operation.man.line ("41.0.3"), 1913 step.stretch.man ("4.5.1"). */
  place?: string;
  /** Simulation operation id, null when none. */
  op: string | null;
  /** 0..1 through the current operation or walk; -1 if not applicable. */
  progress: number;
  /** Ground speed (m of world per second of simulated time), for foot-locked gait. */
  speed: number;
  /** Points (world x, z) of the way he still has before him, while he walks freely and faces where he goes, or while he carries a part with others and keeps facing as he does: his feet are set down on it (men/stride.ts). Absent: nobody knows where he goes next. */
  way?: readonly (readonly [number, number])[];
  /** So much shorter and quicker are his steps in this picture (men/stride.ts; 1 on a straight way). Written by the men module; the sound of his steps reads it. */
  quick?: number;
  /** World point the hands work at, if any. */
  target: [number, number, number] | null;
  /** Part in the hands or on the truck. */
  carrying: string | null;
  /** 1913, a radiator or a tank from the floor by one man: below 0 he goes down to it and takes hold, 0..1 he comes up with it (heft.ts). Absent otherwise. */
  heft?: { part: Hefted; u: number; /** Phase of the clip `crew_lift`. */ phase: number };
  /** The part he is handling, phase by phase; absent or null for all other work. */
  handling?: Handling | null;
}

export interface CarPose {
  id: number;
  /** Origin: middle of the wheelbase, at the height of the tyre contact plane. */
  x: number; y: number; z: number;
  heading: number;
  /** Last build stage reached (scenario milestone id); null = first parts only. */
  stage: string | null;
  /** Metres rolled since the previous frame (wheel and chain phase); 0 when standing, below 0 when it is shifted back. */
  rolled: number;
  /** Angle of the front wheels (rad, to the left above 0); absent: straight ahead. Only cars on their own wheels. The rear axle follows the way, so nothing skids. */
  steer?: number;
  /**
   * Component ids on the car beyond `stage` (1913 op04: motor, dash, tank, ...). The kit leaves the
   * piles when a man lifts it (ManPose.carrying) and its id appears here once it sits on the car; in
   * between it is in his hands. The simulation does not time the parts inside one operation, so
   * their order and moment are an estimate of the choreography.
   */
  fitted?: readonly string[];
  /** Operation running on the car now and its 0..1; null or absent when nobody works on it. */
  work?: { op: string; progress: number } | null;
}

export interface TruckPose {
  id: string;
  x: number; y: number; z: number;
  heading: number;
  component: string;
  /** Units still on the truck. */
  load: number;
  rolled: number;
  /** 1913 (deliver.ts): the places on the deck on which units lie; the first `rest` of them were loaded by nobody whom the visitor sees. */
  units?: number[]; rest?: number;
  /** 1913: which way its load lies (Deck): the gang takes it off to the left of the truck (1) or to its right (-1). */
  nose?: 1 | -1;
  /** It has the rack for wheels, whatever it carries now. */
  rack?: boolean;
}

/** Parts lying beside a stand (1913) or at a line-side stock (1914). */
export interface PilePose { id: string; x: number; y: number; z: number; heading: number; part: string; count: number; capacity: number; /** 1913, stock at the docks: units that somebody has just taken; wheels of a kit: those not set down yet. */ gone?: number[] }

export interface ChainState { transport: string; running: boolean; speed: number; odometer: number }

/** A simulation event made spatial, for sound and small effects. */
export interface StageEvent { t: number; type: string; op: string | null; part: string | null; x: number; y: number; z: number }

export interface StageFrame {
  year: Year;
  /** Simulated time (ms) and simulated ms per wall ms. */
  t: number; speed: number; paused: boolean;
  /** Wall-clock seconds since the previous frame. */
  dt: number;
  men: readonly ManPose[];
  cars: readonly CarPose[];
  trucks: readonly TruckPose[];
  piles: readonly PilePose[];
  chains: readonly ChainState[];
  /** Events since the last frame; dropped when speed > 20. */
  events: readonly StageEvent[];
  /** After a cut from one year to the next (core/ride.ts): seconds until the chain is heard and seen to take hold, then 0 while the car sets off; absent at all other times. */
  slack?: number;
  /** The hall is shown without its work (story/): nothing that belongs to a car stays, no stands and no tools either. */
  bare?: true;
  /** The guided story runs: which scene, how many seconds into it, how fast the plant's clock goes there, and who its man is. For the sound only (audio/story.ts). */
  told?: { scene: string; s: number; rate: number; hero: string; /** What his hands do with the wheel (Handling.phase). */ hand?: string };
  /** The first picture of another photograph of the plant: nobody comes from where he was before (story.ts, D620). */
  anew?: boolean;
  /** The clock of those who wait (ms), where it is another than the plant's (story.ts, D620). */
  idle?: number;
  /** Cars finished since the visitor started watching this year. */
  finished: number;
}

export interface StageSun {
  /** Unit vector from the scene towards the sun, world frame. */
  direction: THREE.Vector3;
  /** Linear Rec.709 radiometric colour x intensity as used by the DirectionalLight. */
  colour: THREE.Color; intensity: number;
  /** Clock hour, for example 8.5. */
  hour: number;
}

export interface StageContext {
  renderer: THREE.WebGPURenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  tier: StageTier;
  sun: StageSun;
  /** Resolve a repo path under assets/ to a URL (works in dev and in the build). */
  assetUrl(path: string): string;
  /** Loads a .glb with Meshopt and KTX2 set up; cached. */
  loadGlb(path: string): Promise<THREE.Group>;
  /** Report a missing asset or an estimate shown on screen; listed in the dev panel. */
  gap(message: string): void;
}

export interface WalkBlocker { minX: number; maxX: number; minZ: number; maxZ: number }

export interface StageModule {
  readonly id: "hall" | "men" | "cars" | "audio" | "trace";
  init(ctx: StageContext): Promise<void>;
  /** Switch instantly; the core hides the change behind its transition. */
  setYear(year: Year): void;
  update(frame: StageFrame): void;
  /** Things the visitor cannot walk through (hall and cars). */
  blockers?(): readonly WalkBlocker[];
  dispose(): void;
}
