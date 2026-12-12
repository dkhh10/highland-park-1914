// Worker clip choice (world_scene.md §7, §8): which clip a worker plays and where in it, from his
// sim state and current operation through world/layout/anim_map.json and the clip catalogue
// assets/char/char.worker.anim.json. Pure functions, no three.js, so the rules are unit-tested.
//
// Rules taken from the data files, not invented here:
// - stateClips: working -> by operation; blocked, starved, waiting_part -> wait.<line>;
//   resting, idle -> idle.stand; walking -> walk.loop; off -> not drawn.
// - A grouped station operation lists `segments` with weights; they share the sampled duration
//   D by weight (anim_map timeWarp.rule).
// - timeWarp.rule: n = max(1, round(D / nominal_s)); rate = n * nominal_s / D; if rate is outside
//   [1/max, 1/min] clamp it and loop (loop clips) or hold the last frame (one-shot clips).
// - An operation without a mapping falls back to work.generic.<line> and is reported as a gap.
// - Mirroring (anim_map `sides`): clips with flowDependent = true need the flow to the worker's
//   right; where it runs to his left the instance is mirrored.
// - Time scale (world_scene §7): above 20x pooled motion (the clip loops at its nominal rate on
//   the wall clock), above 200x a fixed pose.

export interface ClipInfo {
  set: string;
  duration_s: number;
  loop: boolean;
  nominal_s: number;
  line: string | null;
  prop: string | null;
  propVisible: [number, number][];
  flowDependent: boolean;
  events: [number, string][];
}

export interface OpSegment {
  op: string;
  set: string;
  clip: string;
  tool?: string;
  toolPart?: string;
  prop?: string;
  action?: string;
  weight: number;
}

export interface OpEntry {
  set: string;
  clip: string;
  tool?: string;
  toolPart?: string;
  prop?: string;
  hand?: string;
  line: string;
  state?: string;
  segments?: OpSegment[];
}

export interface AnimMap {
  stateClips: Record<string, string | null>;
  timeWarp: { min: number; max: number; rule: string };
  fallback: string;
  lines: Record<string, string>;
  ops: Record<string, OpEntry>;
}

export interface ClipCatalogue {
  fpsNear: number;
  fpsFar: number;
  joints: string[];
  regions: string[];
  pieces: string[];
  lineHeights: Record<string, { rail_m: number; standOff_m: number; param: string; standOffFrom: string }>;
  clips: Record<string, ClipInfo>;
  bodies: Record<string, { label: string; stature_m: number; near: string; far: string; bones: { file: string; width: number; height: number; fps: number; clips: Record<string, { row: number; frames: number }> } }>;
}

export interface WorkerLike {
  id: string;
  state: string;
  op: { id: string; startT: number; endT: number } | null;
  transport: string | null;
}

export interface ClipChoice {
  clip: string;
  /** Seconds into the clip. */
  t: number;
  /** Asset in the hand (tool, part, "unit"), or null. */
  prop: string | null;
  toolPart: string | null;
  /** The prop is in the hand at this moment (clip propVisible). */
  propShown: boolean;
  flowDependent: boolean;
  /** Playback rate relative to the clip's authored speed, and whether the warp was clamped. */
  rate: number;
  clamped: boolean;
  /** Operation the clip shows (segment op for a grouped station). */
  op: string | null;
  /** Set when the operation has no mapping (fallback clip). */
  gap: string | null;
}

/** Line key (h27, h35, ...) of a transport: the anim_map line whose height parameter shares the transport's prefix. */
export function lineKeyFor(transportId: string | null, map: AnimMap): string | null {
  if (!transportId) return null;
  const prefix = transportId.replace(/\.[^.]+$/, "") + ".";
  for (const [k, param] of Object.entries(map.lines)) if (param.startsWith(prefix)) return k;
  return null;
}

/** The time-warp rule of anim_map.json for a clip played over an operation segment of D seconds, at `local` seconds into it. */
export function timeWarp(D: number, clip: ClipInfo, local: number, warp: { min: number; max: number }): { t: number; rate: number; clamped: boolean } {
  const nominal = clip.nominal_s > 0 ? clip.nominal_s : clip.duration_s;
  if (!(D > 0)) return { t: 0, rate: 1, clamped: false };
  const n = Math.max(1, Math.round(D / nominal));
  let rate = (n * nominal) / D;
  const lo = 1 / warp.max;
  const hi = 1 / warp.min;
  let clamped = false;
  if (rate < lo || rate > hi) {
    clamped = true;
    rate = Math.min(hi, Math.max(lo, rate));
  }
  const played = Math.max(0, local) * rate;
  if (clip.loop) return { t: played % nominal, rate, clamped };
  // One-shot: n plays fit the segment when not clamped; clamped (too long), hold the last frame.
  if (clamped) return { t: Math.min(played, clip.duration_s), rate, clamped };
  const reps = Math.min(n, Math.floor(played / nominal));
  return { t: reps >= n ? clip.duration_s : played - reps * nominal, rate, clamped };
}

function hashUnit(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
}

/**
 * Spread of the per-worker playback speed of looped and pooled motion: +-8 %, a visual choice
 * (no source; it varies only the decorative tempo, never an operation's duration).
 */
export const PLAYBACK_VARIATION = 0.08;
/** Playback speed of a worker's looped motion, 1 +- PLAYBACK_VARIATION, fixed per worker id. */
export function playbackSpeed(id: string): number {
  return 1 + PLAYBACK_VARIATION * (2 * hashUnit(`${id}#tempo`) - 1);
}

/** Phase (0..1 of the clip) at which a worker's looping work clip starts, fixed per worker id (crowd r08). */
export function workPhase(id: string): number {
  return hashUnit(`${id}#work`);
}

const inRanges = (t: number, r: [number, number][]) => r.some(([a, b]) => t >= a && t <= b);

/**
 * Clip and clip time for a worker at simulated time T (ms). `mode` is the time-scale thinning of
 * world_scene §7; `wallS` the decorative clock (advances only while the sim runs) for pooled motion.
 */
export function chooseClip(w: WorkerLike, T: number, mode: "clip" | "pooled" | "pose", wallS: number, map: AnimMap, cat: ClipCatalogue): ClipChoice | null {
  const line = lineKeyFor(w.transport, map);
  if (w.state === "off") return null;
  const sub = (name: string) => (line ? name.replace("<line>", line) : name.replace(".<line>", ""));
  let clipName: string;
  let D = 0;
  let local = 0;
  let prop: string | null = null;
  let toolPart: string | null = null;
  let op: string | null = null;
  let gap: string | null = null;
  if (w.state === "working" && w.op) {
    const entry = map.ops[w.op.id];
    D = Math.max(0.001, (w.op.endT - w.op.startT) / 1000);
    const x = Math.min(D, Math.max(0, (T - w.op.startT) / 1000));
    op = w.op.id;
    if (!entry) {
      clipName = sub(map.fallback.split(";")[0].trim());
      gap = `operation ${w.op.id} has no anim_map entry: ${clipName}`;
      local = x;
    } else if (entry.segments && entry.segments.length) {
      const tot = entry.segments.reduce((a, s) => a + s.weight, 0) || 1;
      let acc = 0;
      let seg = entry.segments[entry.segments.length - 1];
      let segStart = 0;
      for (const s of entry.segments) {
        const share = (s.weight / tot) * D;
        if (x < acc + share || s === seg) {
          seg = s;
          segStart = acc;
          break;
        }
        acc += share;
      }
      clipName = seg.clip;
      local = x - segStart;
      D = (seg.weight / tot) * D;
      prop = seg.tool ?? seg.prop ?? null;
      toolPart = seg.toolPart ?? null;
      op = seg.op;
    } else {
      clipName = entry.clip;
      local = x;
      prop = entry.tool ?? entry.prop ?? null;
      toolPart = entry.toolPart ?? null;
    }
  } else {
    const sc = map.stateClips[w.state];
    if (sc === null || sc === undefined) return null;
    clipName = sub(sc);
  }
  let clip = cat.clips[clipName];
  if (!clip) {
    gap = `${gap ? gap + "; " : ""}clip ${clipName} not in the catalogue: idle.stand`;
    clipName = "idle.stand";
    clip = cat.clips[clipName];
  }
  const phase = hashUnit(w.id) * clip.duration_s;
  let t: number;
  let rate = 1;
  let clamped = false;
  if (mode === "pose") t = w.state === "working" ? clip.duration_s * 0.5 : 0;
  else if (mode === "pooled" || !(w.state === "working" && w.op)) {
    // Pooled motion, and the state loops (wait, idle): the clip loops at its authored rate,
    // phase-shifted per worker so a crew does not move in lockstep.
    // Per-worker tempo (+-PLAYBACK_VARIATION, from a second hash of the id) so neighbours drift
    // apart instead of repeating in step. Timed operations keep the time warp: their clip has to
    // end when the simulation's operation ends.
    const clock = (mode === "pooled" ? wallS : T / 1000) * playbackSpeed(w.id);
    t = clip.loop ? (clock + phase) % clip.duration_s : Math.min(clip.duration_s, (clock + phase) % (clip.duration_s * 1.5));
  } else {
    const r = timeWarp(D, clip, local, map.timeWarp);
    t = r.t;
    rate = r.rate;
    clamped = r.clamped;
    // Crowd r08 (QA round 08, W02/W03: neighbours at the same operation moved in lockstep, because a
    // paced line starts their operations together): a looping work clip starts at the worker's own
    // phase. Only the decorative cycle moves; the operation's start, end and duration are the sim's,
    // and one-shot clips (load, unload, push) keep their timing.
    if (clip.loop) t = (t + workPhase(w.id) * clip.duration_s) % clip.duration_s;
  }
  if (prop === null && clip.prop && clip.prop !== "unit" && clip.prop !== "part") prop = clip.prop;
  return { clip: clipName, t, prop, toolPart, propShown: !!prop && inRanges(t, clip.propVisible), flowDependent: clip.flowDependent, rate, clamped, op, gap };
}

/**
 * Flow-dependent clips are authored with the material flowing to the worker's right (-X in his
 * frame, he faces +Z). Given his yaw (rotation about +Y, world) and the flow direction (world
 * XZ), true when the flow runs to his left and the instance must be mirrored.
 */
export function flowToLeft(yaw: number, flow: [number, number]): boolean {
  // Local -X rotated by yaw about +Y: (-cos yaw, 0, sin yaw).
  const rx = -Math.cos(yaw);
  const rz = Math.sin(yaw);
  return rx * flow[0] + rz * flow[1] < 0;
}
