// Machinery pass "mach-stacks" (QA round 18 N10, machinery item 2: the pale, perfectly regular stacks of finished
// flywheels on the two static racks of section 4, a tell at R004, W06 and W08). Seeded per-stack and per-wheel variety
// of those stacks. Pure, no three.js: the layer generator (world/tools/make_background.ts) places the loose wheels
// through it and the runtime (background.ts) draws their tilt and tone through it, so both agree.
//
// What stays fixed: the racks themselves (prop.bg.rack_flywheel, its file is in the background bake) with the six lowest
// wheels of every stack in its mesh; their positions and footprints. (Machinery pass mach-wheels re-tessellated the
// wheels, 16 sides shaded smooth where drawn, and re-baked: the stacks' positions here are unchanged.)
// What varies (all inside each rack's footprint):
//  - per stack: how many loose wheels (prop.bg.flywheel_stock, one wheel per placement) lie on the six baked ones,
//    and a lean that the loose wheels follow;
//  - per loose wheel: its turn about the vertical (its facets and texture no longer line up), a small sideways
//    offset, a few set well out of line, a few tilted on the wheel below;
//  - per wheel, baked or loose: a tone (albedo multiplier), drawn as a vertex colour on the rack's wheel mesh
//    (computed at load from the vertex positions; the file is not changed) and as an instance colour on the loose ones.
//
// Every figure below is an estimate (docs/sources.md "mach-stacks"; docs/research/mach_stacks.md); the rack's
// own sizes are those of build_background.py rack_flywheel (estimates there), the wheel diameter is S311 (D023).

/** prop.bg.rack_flywheel, plant feet in the asset frame (build_background.py rack_flywheel; keep in step). */
export const RACK = {
  /** Half length along local X. */
  L: 3.5,
  /** Half depth along local Y. */
  D: 0.875,
  /** Shelf board bottoms (ft); each board is BOARD thick. */
  shelves: [0.9, 3.0, 5.0] as const,
  BOARD: 0.1,
  /** Stacks per shelf and their local X: -L + 0.85 + k * 1.75. */
  stacks: 4,
  stackX0: -3.5 + 0.85,
  stackPitch: 1.75,
  /** Wheels per stack in the rack's own mesh. */
  baked: 6,
  /**
   * Wheel pitch in a stack and wheel height (ft). Machinery pass mach-detail: a finished wheel rests on the three
   * triple-gear pins of the one below, the unit's highest point at 2.20 in (0.183 ft, build_background.py FWI PIN_TOP);
   * pitch 0.185 ft (build_background.py FW_PITCH, keep in step). Were 0.21 and 0.19 (estimate, "2.5 in per wheel"),
   * which left the detailed wheels floating 0.7 in above the clamps of the one below.
   */
  pitch: 0.185,
  wheelH: 0.183,
  /** Flywheel radius, 14.63 in / 2 (S311, D023). */
  r: 14.63 / 24,
  /** Local X offset of baked wheel j: j odd +0.03, even -0.02 (rack_flywheel). */
  bakedDx: (j: number) => (j % 2 ? 0.03 : -0.02),
} as const;

/**
 * The variety (all estimate; reasons in docs/research/mach_stacks.md). Plate: R004 (S001 p.110 lower) shows the stacks
 * "six to seven parts high, packed edge to edge into an almost solid wall, irregular in height and lean"
 * (docs/research/check4_target_plate.md W3).
 */
export const STACK_VARY = {
  /** Most loose wheels on a stack (the slots of idOf). */
  maxExtra: 3,
  /** Loose wheels on the six baked ones, weights of 0, 1, 2, 3 (lower shelves and the top shelf). */
  extraWeights: { lower: [0.2, 0.3, 0.3, 0.2], top: [0.3, 0.3, 0.25, 0.15] },
  /** Stack lean: sideways drift per loose wheel (ft), uniform +-. */
  leanPerWheelFt: 0.02,
  /** Sideways offset of a wheel set squarely: up to 0.3 in. */
  jitterFt: 0.025,
  /** Share of loose wheels set well out of line, and that offset (0.8 to 1.8 in). */
  outShare: 0.12,
  outFt: [0.07, 0.15] as [number, number],
  /** Share of loose wheels resting tilted on the one below, and the tilt (deg). */
  tiltShare: 0.3,
  tiltDeg: [0.3, 1.2] as [number, number],
  /** Tone (albedo multiplier): most wheels clean-turned to oiled, a few oil-blackened or sooty. */
  tone: [0.7, 1.0] as [number, number],
  darkShare: 0.15,
  darkTone: [0.45, 0.65] as [number, number],
  /** Warm (oxide bloom) shift: R x (1 + w), B x (1 - w), w up to this. */
  warmMax: 0.04,
  /** Room left under the next shelf board (ft). */
  clearFt: 0.01,
} as const;

function hash01(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  // one more avalanche round, so that keys differing only in the last character spread
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Key of a stack: rack placement id, shelf 0-2, stack 0-3. */
export const stackKey = (rackId: string, shelf: number, stack: number) => `${rackId}/s${shelf}/k${stack}`;

/** Tone (linear rgb multiplier) of a wheel, keyed by any stable string. */
export function wheelTone(key: string): [number, number, number] {
  const V = STACK_VARY;
  const u = hash01(`${key}#tone`);
  const v = hash01(`${key}#toneV`);
  const t = u < V.darkShare ? lerp(V.darkTone[0], V.darkTone[1], v) : lerp(V.tone[0], V.tone[1], v);
  const w = V.warmMax * hash01(`${key}#warm`);
  const r4 = (x: number) => Math.round(x * 1e4) / 1e4;
  return [r4(t * (1 + w)), r4(t), r4(t * (1 - w))];
}

/**
 * Tone of a wheel in the rack's own mesh (the six baked ones). The mesh is shared by every rack placement, so the key
 * cannot hold the rack id: both racks show the same pattern on their baked wheels (their loose wheels differ).
 */
export function bakedWheelTone(shelf: number, stack: number, j: number): [number, number, number] {
  return wheelTone(`prop.bg.rack_flywheel/s${shelf}/k${stack}/j${j}`);
}

/**
 * Which baked wheel a vertex of the rack's wheel mesh belongs to, from its asset-frame position (plant feet, local
 * X along the rack, Z up). Null outside the stacks. Wheel j spans base + j * pitch to + wheelH (the top wheel's pins
 * reach + wheelH; mach-detail).
 */
export function bakedWheelAt(x: number, z: number): { shelf: number; stack: number; j: number } | null {
  const R = RACK;
  const shelf = z < 2.6 ? 0 : z < 4.7 ? 1 : 2;
  const base = R.shelves[shelf] + R.BOARD;
  if (z < base - 0.05) return null;
  const j = Math.min(R.baked - 1, Math.max(0, Math.round((z - base - R.wheelH / 2) / R.pitch)));
  const stack = Math.min(R.stacks - 1, Math.max(0, Math.round((x - R.stackX0) / R.stackPitch)));
  return { shelf, stack, j };
}

/** Number of loose wheels on a stack (0-3). */
export function extraWheels(rackId: string, shelf: number, stack: number): number {
  const w = shelf === RACK.shelves.length - 1 ? STACK_VARY.extraWeights.top : STACK_VARY.extraWeights.lower;
  let u = hash01(`${stackKey(rackId, shelf, stack)}#n`);
  for (let i = 0; i < w.length; i++) {
    if (u < w[i]) return i;
    u -= w[i];
  }
  return w.length - 1;
}

/** Tilt of a loose wheel, keyed by its placement id: degrees and the azimuth of the tilt axis (deg, local frame). */
export function wheelTilt(id: string): { deg: number; azDeg: number } {
  const V = STACK_VARY;
  if (hash01(`${id}#tilt`) >= V.tiltShare) return { deg: 0, azDeg: 0 };
  const r2 = (x: number) => Math.round(x * 100) / 100;
  return { deg: r2(lerp(V.tiltDeg[0], V.tiltDeg[1], hash01(`${id}#tiltDeg`))), azDeg: r2(360 * hash01(`${id}#tiltAz`)) };
}

export interface LooseWheel {
  /** Placement id of the wheel (the generator's id, which keys its tilt and tone). */
  id: string;
  shelf: number;
  stack: number;
  /** Wheel number in the stack (6 = first loose one). */
  j: number;
  /** Rack-local base centre (plant feet, asset frame of the rack), its turn about Z (deg). */
  x: number;
  y: number;
  z: number;
  yawDeg: number;
}

/**
 * The loose wheels of one rack placement. `idOf(shelf, stack, e)` gives the placement id of loose wheel e (0-2) of a
 * stack: one fixed id per slot, so a stack's wheels keep their look when another stack changes. Deterministic in the
 * rack id.
 * A tilted wheel's base is raised by r sin(tilt) (its low edge rests on the wheel below) and lifts the wheels above it
 * by 2 r sin(tilt); a wheel that would reach into the next shelf board is not placed.
 */
export function looseWheels(rackId: string, idOf: (shelf: number, stack: number, e: number) => string): LooseWheel[] {
  const R = RACK;
  const V = STACK_VARY;
  const out: LooseWheel[] = [];
  for (let shelf = 0; shelf < R.shelves.length; shelf++) {
    const ceiling = shelf + 1 < R.shelves.length ? R.shelves[shelf + 1] - V.clearFt : Infinity;
    for (let stack = 0; stack < R.stacks; stack++) {
      const key = stackKey(rackId, shelf, stack);
      const extra = extraWheels(rackId, shelf, stack);
      const lean = (2 * hash01(`${key}#lean`) - 1) * V.leanPerWheelFt;
      const leanAz = 2 * Math.PI * hash01(`${key}#leanAz`);
      const x0 = R.stackX0 + stack * R.stackPitch + R.bakedDx(R.baked - 1);
      let z = R.shelves[shelf] + R.BOARD + R.baked * R.pitch;
      for (let e = 0; e < extra; e++) {
        const id = idOf(shelf, stack, e);
        const j = R.baked + e;
        const tilt = wheelTilt(id);
        const lift = R.r * Math.sin((tilt.deg * Math.PI) / 180);
        if (z + 2 * lift + R.wheelH > ceiling) break;
        const out1 = hash01(`${id}#out`) < V.outShare;
        const m = out1 ? lerp(V.outFt[0], V.outFt[1], hash01(`${id}#outM`)) : V.jitterFt * Math.sqrt(hash01(`${id}#jitM`));
        const a = 2 * Math.PI * hash01(`${id}#dir`);
        const drift = lean * (e + 1);
        let x = x0 + drift * Math.cos(leanAz) + m * Math.cos(a);
        let y = drift * Math.sin(leanAz) + m * Math.sin(a);
        // inside the stack's place and the shelf's depth (the neighbour stacks stand 1.75 ft apart, wheels 1.22 ft)
        x = Math.min(x0 + 0.2, Math.max(x0 - 0.2, x));
        y = Math.min(R.D - R.r - 0.02, Math.max(-(R.D - R.r - 0.02), y));
        const r3 = (v: number) => Math.round(v * 1000) / 1000;
        out.push({ id, shelf, stack, j, x: r3(x), y: r3(y), z: r3(z + lift), yawDeg: Math.round(360 * hash01(`${id}#yaw`) * 10) / 10 });
        z += R.pitch + 2 * lift;
      }
    }
  }
  return out;
}
