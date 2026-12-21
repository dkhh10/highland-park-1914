// Every number the runtime lighting (lit.ts, photo1914.ts, crowd.ts) takes from the lighting and
// material data, read in one place without three.js so a Node test can pin the mapping
// (world/test/litConstants.test.ts). lit.ts must not carry literal copies of these values.
//
// Sources: world/lighting/shop_se.json (keyLight, flash, haze, ambientOcclusion, lamps),
// assets/light/shop_se.lightmap.json (lineAO), world/materials/library.json (grimeModel macro and
// edgeWear, mat.env.paint_white), world/src/photo1914.params.json (halation cap, colour key).
//
// Values the data does not carry yet are read defensively with a documented fallback and listed
// in RUNTIME_LIGHT_CHANGE_REQUESTS (the lighting agent owns those files).

import lightingRaw from "../../lighting/shop_se.json";
import lightmapRaw from "../../../assets/light/shop_se.lightmap.json";
import libraryRaw from "../../materials/library.json";
import photoRaw from "../photo1914.params.json";
import flashLampRaw from "../../lighting/flash_lamp.json";
import { doseK, seasonFactorRange, tDay, type DoseBase, type OvercastTable } from "./seasonFactor";

type RGB = [number, number, number];
const FT = 0.3048;

interface KeyLightData {
  elevation_deg: number;
  azimuthPlant_deg: number;
  direction_plant?: { X: number; Y: number; Z: number };
  share: number;
  tiers?: Record<string, { shadowMapPx?: number; pcfRadius_px?: number; normalBias?: number; on?: boolean }>;
}
/**
 * Light pass 9b, shared since light pass 10 (D043 item 1): where the photographer held the flash
 * pan (shop_se.json flash.pan, one geometry for every flash plate; only the charge is per
 * photograph): height above the lens and offset to the camera's right (m), and the pan's lower
 * cutoff: the tray and its lip shade what lies more than cutoff_deg below the horizontal, looking
 * along the camera's horizontal forward direction, softened over cutoffSoft_deg.
 */
export interface FlashPan {
  /** Light pass 18 (D092 item 2): height of the flash above the floor (m); when present it replaces up_m. */
  height_m?: number;
  /** Light pass 18: offset along the camera's horizontal forward direction (m, + towards the subject). */
  fore_m?: number;
  up_m?: number;
  side_m?: number;
  cutoff_deg?: number | null;
  cutoffSoft_deg?: number;
}
interface FlashData {
  offset_m: [number, number, number];
  /** Light pass 10 (D043 item 1): one pan geometry for every flash; only the charge is per photograph. */
  pan?: FlashPan;
  /**
   * Bake 16 (D067 item 3): whether each plate has flash (its recorded exposure reading); the
   * strength is rule.charge for a flash plate and 0 otherwise. No per-plate charge.
   */
  perCamera: Record<string, { flash: boolean; side_m?: number; subject_m?: number; charge?: number }>;
  /**
   * Bake 16 (D067 item 3): the charge of the visitor's toggle. Light pass 14 (D073 item 6): a flash
   * plate takes its own dose k d^2 (perCamera.charge, d = perCamera.subject_m, k = dose_k_perM2).
   */
  /**
   * Light pass 18 (D092 items 1, 2): distanceFrom "lamp" = the charge k d^2 is reckoned with d the
   * distance from the lamp to the subject point (subject_m along the camera's horizontal forward
   * line, subjectHeight_m above the floor), computed where the lamp is placed (lit.ts setFlash).
   */
  rule: { charge: number; dose_k_perM2?: number; distanceFrom?: "lens" | "lamp"; subjectHeight_m?: number; season54?: Season54Data };
  /** Light pass 14 (D073 item 7): flash tray flame diameter, m. */
  source_m?: number;
  default?: { strength: number };
  photoMode?: { default?: string; strength?: number };
  /** Change request (optional): radius of the flash-powder cloud, m. */
  sourceRadius_m?: number;
}
/** light-season54 (D236 r1): dates per plate and per state, and the dose chain without its season term (shop_se.json flash.rule.season54). */
export interface Season54Data {
  solarTime: string;
  reference: { date: string; solarTime: string };
  table: OvercastTable;
  base: DoseBase;
  perCamera: Record<string, { from: string; to: string; factor?: number; dose_k_perM2?: number }>;
  perState: Record<"A" | "B", { from: string; to: string; factor?: number; dose_k_perM2?: number }>;
}
export type PlantState = "A" | "B";
interface AoTier {
  method: string;
  radius_m?: number;
  distanceExponent?: number;
  thickness_m?: number;
  scale?: number;
  samples?: number;
  resolution?: string;
  intensity?: number;
}

const L = lightingRaw as unknown as {
  keyLight: KeyLightData;
  flash: FlashData;
  ambientOcclusion: { high: AoTier; medium: AoTier; low: AoTier };
  lamps: { bulbRadiance_rel: number; color_linear: RGB; on: boolean; globeCap_midIn?: number };
};
const LM = lightmapRaw as unknown as {
  lineAO?: { planar: { X0_ft: number; Y0_ft: number; W_ft: number; H_ft: number }; states: Record<string, { file: string }> };
  floorLine?: { states: Record<string, string> };
  atlases: Record<string, { file: string; fileLow?: string; range: number; planar?: { X0_ft: number; Y0_ft: number; W_ft: number; H_ft: number } }>;
};
const LIB = libraryRaw as unknown as {
  grimeModel: {
    macro: { scale_m: number; amplitude: number; large?: { scale_m: number; amplitude: number; channel: string } };
    edgeWear?: {
      bevelRadius_m: number; edgeFrom: number; edgeTo: number; lighten: { metal: number; other: number };
      edgeRoughnessAdd: number; cavityDarken: number; cavityAoDistance_m: number;
      target?: { metal: RGB; other: RGB };
    };
  };
  slots: { id: string; params: { color?: RGB } }[];
};

/** Change requests to the data files for values the runtime needs but the data does not carry. */
export const RUNTIME_LIGHT_CHANGE_REQUESTS: string[] = [];

/** Fallback for shop_se.json lamps.globeCap_midIn (task brief: lamp globe emissive capped at about 4 x midIn). */
const LAMP_GLOBE_CAP_FALLBACK = 4;
if (L.lamps.globeCap_midIn === undefined)
  RUNTIME_LIGHT_CHANGE_REQUESTS.push(`world/lighting/shop_se.json lamps.globeCap_midIn = ${LAMP_GLOBE_CAP_FALLBACK} (exposed orthochromatic radiance cap of the lamp globes, in midIn units; runtime uses the fallback)`);
/**
 * Edge-wear target colours (linear): mirror of world/blender/light_pass.py build_slot_material
 * (metal 0.5/0.5/0.48, other 0.62/0.58/0.52) until library.json edgeWear carries `target`.
 */
const EDGE_TARGET_FALLBACK = { metal: [0.5, 0.5, 0.48] as RGB, other: [0.62, 0.58, 0.52] as RGB };
if (LIB.grimeModel.edgeWear && !LIB.grimeModel.edgeWear.target)
  RUNTIME_LIGHT_CHANGE_REQUESTS.push("world/materials/library.json grimeModel.edgeWear.target = {metal: [0.5, 0.5, 0.48], other: [0.62, 0.58, 0.52]} (now a literal in light_pass.py and mirrored in litConstants.ts)");

function rad(d: number) {
  return (d * Math.PI) / 180;
}

/** Key light (shop_se.json keyLight): direction TOWARDS the light in the world frame (x = X, y = Z, z = -Y). */
export function keyLightConstants() {
  const k = L.keyLight;
  let dir: RGB;
  if (k.direction_plant) {
    const d = k.direction_plant;
    const n = Math.hypot(d.X, d.Y, d.Z);
    dir = [d.X / n, d.Z / n, -d.Y / n];
  } else {
    const el = rad(k.elevation_deg);
    const az = rad(k.azimuthPlant_deg);
    dir = [Math.cos(el) * Math.cos(az), Math.sin(el), -Math.cos(el) * Math.sin(az)];
  }
  const tier = (t: "high" | "medium" | "low") => {
    const d = k.tiers?.[t];
    return { on: d ? d.on !== false : t !== "low", shadowMapPx: d?.shadowMapPx ?? 0, pcfRadius_px: d?.pcfRadius_px ?? 0, normalBias: d?.normalBias ?? 0 };
  };
  return { dirWorld: dir, elevation_deg: k.elevation_deg, azimuthPlant_deg: k.azimuthPlant_deg, share: k.share, tiers: { high: tier("high"), medium: tier("medium"), low: tier("low") } };
}

/**
 * Strength of a matched plate under the flash rule (bake 16, D067 item 3): k d^2 at its main-subject distance
 * (light pass 14) if the plate has flash, else 0; rule.charge only for a flash plate without subject_m. Light pass 49
 * (D220): k = T_day / (9 t_open) (S320 p.231 converted, shop_se.json flash.rule.dose_src49), so the flash at the main
 * subject is T_day / t_open x eDay; rule.charge = k x 4.225^2 (the median subject distance). light-season54 (D236 r1):
 * T_day's season factor follows the plate's own date (seasonDose), no longer one January value (3.0 per m^2).
 */
export function flashStrengthOf(f: Pick<FlashData, "perCamera" | "rule">, id: string): number {
  const pc = f.perCamera[id];
  if (!pc?.flash) return 0;
  if (pc.charge !== undefined) return pc.charge;
  const k = seasonDose(f.rule, id, "B").k;
  if (pc.subject_m !== undefined && k !== null) return k * pc.subject_m * pc.subject_m;
  return f.rule.charge;
}

export interface SeasonDose {
  /** Dose rule constant k (per m^2); null when the data has none. */
  k: number | null;
  /** Season factor and T_day (s) behind k; null for the D220 fallback. */
  factor: number | null;
  range: [number, number] | null;
  tDay_s: number | null;
  /** Which date set k: a dated plate, the plant state's date, or the D220 rule (no date). */
  from: "plate" | "state" | "rule";
}

const seasonCache = new Map<string, SeasonDose>();
/**
 * light-season54 (D236 r1, D237 r4): the flash dose rule's k for a view. A dated plate (season54.perCamera) takes
 * its own date; every other view (the visitor's walk, the photo-mode toggle, an undated camera) the date of its
 * plant state (A September 1913, B April 1914, season54.perState). Without season54, the D220 rule k.
 */
export function seasonDose(rule: FlashData["rule"], view: string | null, state: PlantState): SeasonDose {
  const s = rule.season54;
  if (!s) return { k: rule.dose_k_perM2 ?? null, factor: null, range: null, tDay_s: null, from: "rule" };
  const plate = view ? s.perCamera[view] : undefined;
  const d = plate ?? s.perState[state];
  if (!d) return { k: rule.dose_k_perM2 ?? null, factor: null, range: null, tDay_s: null, from: "rule" };
  const key = `${d.from}|${d.to}|${s.solarTime}|${s.reference.date}|${s.reference.solarTime}`;
  let r = seasonCache.get(key);
  if (!r) {
    const sr = seasonFactorRange(d.from, d.to, { solarTime: s.solarTime, reference: s.reference, table: s.table });
    r = { k: doseK(s.base, sr.factor), factor: sr.factor, range: [sr.min, sr.max], tDay_s: tDay(s.base, sr.factor), from: plate ? "plate" : "state" };
    seasonCache.set(key, r);
  }
  return { ...r, from: plate ? "plate" : "state" };
}

/** Flash: per-camera strength (matched renders, from the rule), photo-mode toggle default and strength. */
export function flashConstants() {
  const f = L.flash;
  return {
    offset_m: f.offset_m,
    perCamera: Object.fromEntries(Object.keys(f.perCamera).map((k) => [k, flashStrengthOf(f, k)])) as Record<string, number>,
    /** Light pass 14 (D073 items 5, 6): per plate side offset (m, + = camera's right) and main-subject distance (m). */
    perCameraSide: Object.fromEntries(Object.entries(f.perCamera).filter(([, v]) => v.side_m !== undefined).map(([k, v]) => [k, v.side_m as number])) as Record<string, number>,
    perCameraSubject: Object.fromEntries(Object.entries(f.perCamera).filter(([, v]) => v.subject_m !== undefined).map(([k, v]) => [k, v.subject_m as number])) as Record<string, number>,
    source_m: f.source_m ?? 0.3,
    /**
     * The one pan geometry (light pass 10, D043 item 1), shared by every flash: matched renders
     * and the visitor's photo-mode toggle. Missing fields: offset_m height, no side offset, no cutoff.
     */
    pan: { height_m: f.pan?.height_m, fore_m: f.pan?.fore_m ?? 0, up_m: f.pan?.up_m, side_m: f.pan?.side_m, cutoff_deg: f.pan?.cutoff_deg ?? null, cutoffSoft_deg: f.pan?.cutoffSoft_deg ?? 0 } as FlashPan,
    /** Light pass 18: the charge of a plate with a subject distance is k x (lamp-to-subject distance)^2 (rule.distanceFrom "lamp"). */
    chargeFromLamp: f.rule.distanceFrom === "lamp" && f.rule.dose_k_perM2 !== undefined,
    /** Light pass 18: height of the subject point above the floor (m) for the lamp distance. */
    subjectHeight_m: f.rule.subjectHeight_m ?? 1.4,
    defaultStrength: f.default?.strength ?? 0,
    photoModeOn: (f.photoMode?.default ?? "off") === "on",
    /** The visitor's toggle uses the same apparatus as the plates (bake 16): rule.charge unless photoMode.strength is set. */
    photoModeStrength: f.photoMode?.strength ?? f.rule.charge,
    /**
     * light-season54: the toggle's charge in a plant state: the state's k at the rule's median subject distance
     * (rule.charge / rule.dose_k_perM2 = 4.225^2), so the flash at that subject is 9 k_state eDay. photoMode.strength wins if set.
     */
    photoModeStrengthFor: (state: PlantState): number => {
      if (f.photoMode?.strength !== undefined) return f.photoMode.strength;
      const k = seasonDose(f.rule, null, state).k;
      return k !== null && f.rule.dose_k_perM2 ? (f.rule.charge / f.rule.dose_k_perM2) * k : f.rule.charge;
    },
    /** light-season54: k for a view (dated plate: its own date; otherwise the plant state's date). */
    doseKFor: (view: string | null, state: PlantState): number | null => seasonDose(f.rule, view, state).k,
    /** eDay definition (shop_se.json flash.description): strength s lights a surface 3 m away with s x eDay. */
    referenceDistance_m: 3,
    /** Dose rule constant k (charge = k d^2, flash.rule.dose_k_perM2); null when the data has none. Light pass 15: the photo mode's flash exposure (dose chain) reads the flash at the main subject as I k / s. */
    doseK_perM2: f.rule.dose_k_perM2 ?? null,
  };
}

/**
 * fe-flash-clear (D178): the pan rule's clearance constraint (world/src/lit/flashClear.ts). Clearance
 * and step from world/lighting/flash_lamp.json rule; the search ranges are the pan's own estimate
 * ranges in shop_se.json (flash.pan side_src18, fore_src, height_src range_m). Null when any is missing:
 * then the lamp stays at the nominal position, as before.
 */
export function flashClearRule(): { clearance_m: number; step_m: number; side_m: [number, number]; fore_m: [number, number]; heightMin_m: number } | null {
  const pan = (L.flash.pan ?? {}) as Record<string, { range_m?: [number, number] } | undefined>;
  const r = (flashLampRaw as unknown as { rule?: { clearance_m?: number; step_m?: number } }).rule;
  const side = pan.side_src18?.range_m, fore = pan.fore_src?.range_m, h = pan.height_src?.range_m;
  if (!r?.clearance_m || !r.step_m || !side || !fore || !h) return null;
  return { clearance_m: r.clearance_m, step_m: r.step_m, side_m: [side[0], side[1]], fore_m: [fore[0], fore[1]], heightMin_m: h[0] };
}

/** GTAO (shop_se.json ambientOcclusion.high); medium and low carry no screen-space AO. */
export function gtaoConstants() {
  const h = L.ambientOcclusion.high;
  return {
    on: h.method === "GTAO",
    radius_m: h.radius_m ?? 0,
    distanceExponent: h.distanceExponent ?? 1,
    thickness_m: h.thickness_m ?? 0,
    scale: h.scale ?? 1,
    samples: h.samples ?? 0,
    resolutionScale: h.resolution === "half" ? 0.5 : 1,
    intensity: h.intensity ?? 0,
  };
}

/** Per-state line AO (lightmap.json lineAO): plant rect in feet and the world-space UV transform. */
export function lineAOConstants() {
  const la = LM.lineAO;
  if (!la) return null;
  const p = la.planar;
  // u = (X - X0) / W, v = (Y - Y0) / H with X = x / FT, Y = -z / FT; decoded with a vertical flip
  // (rows north-up), so texture v = (Y - Y0) / H directly.
  return {
    rect_ft: { X: [p.X0_ft, p.X0_ft + p.W_ft] as [number, number], Y: [p.Y0_ft, p.Y0_ft + p.H_ft] as [number, number] },
    uv: { ax: 1 / (p.W_ft * FT), cx: -p.X0_ft / p.W_ft, az: -1 / (p.H_ft * FT), cz: -p.Y0_ft / p.H_ft },
    files: Object.fromEntries(Object.entries(la.states).map(([s, v]) => [s, v.file])) as Record<string, string>,
  };
}

/**
 * Light pass 35e (D180 ruling 2): the floor inside the line rect baked per state with that state's line present
 * (lightmap.json floorLine.states -> atlases floorLine_<state>). Plant rect in feet, the world-space UV transform (as
 * lineAOConstants) and per state the files and decode range. Null when the bake has none or a state's atlas is missing
 * or its rect differs from the first state's (the runtime then keeps the floor atlas x line AO).
 */
export function floorLineConstants() {
  const fl = LM.floorLine;
  if (!fl || !Object.keys(fl.states ?? {}).length) return null;
  const states: Record<string, { file: string; fileLow: string | null; range: number }> = {};
  let p: { X0_ft: number; Y0_ft: number; W_ft: number; H_ft: number } | null = null;
  for (const [st, key] of Object.entries(fl.states)) {
    const a = LM.atlases[key];
    if (!a?.planar || !(a.range > 0)) return null;
    if (p && (p.X0_ft !== a.planar.X0_ft || p.Y0_ft !== a.planar.Y0_ft || p.W_ft !== a.planar.W_ft || p.H_ft !== a.planar.H_ft)) return null;
    p = a.planar;
    states[st] = { file: a.file, fileLow: a.fileLow ?? null, range: a.range };
  }
  return {
    rect_ft: { X: [p!.X0_ft, p!.X0_ft + p!.W_ft] as [number, number], Y: [p!.Y0_ft, p!.Y0_ft + p!.H_ft] as [number, number] },
    uv: { ax: 1 / (p!.W_ft * FT), cx: -p!.X0_ft / p!.W_ft, az: -1 / (p!.H_ft * FT), cz: -p!.Y0_ft / p!.H_ft },
    states,
    /** Fade-in from the rect edge (shop_se.json bakeSettings.atlases.floorLine.edgeBlend_ft; 0 = hard edge). */
    edgeBlend_ft: ((L as unknown as { bakeSettings?: { atlases?: { floorLine?: { edgeBlend_ft?: number } } } }).bakeSettings?.atlases?.floorLine?.edgeBlend_ft ?? 0),
  };
}

/** Macro tone noise (library.json grimeModel.macro): base octave and the second, large octave. */
export function macroConstants() {
  const m = LIB.grimeModel.macro;
  const lg = m.large;
  return {
    scale_m: m.scale_m,
    amplitude: m.amplitude,
    large: lg ? { scale_m: lg.scale_m, amplitude: lg.amplitude, channel: (["R", "G", "B", "A"].indexOf(lg.channel.toUpperCase()) as 0 | 1 | 2 | 3) } : null,
  };
}

/** Edge wear (library.json grimeModel.edgeWear). */
export function edgeWearConstants() {
  const e = LIB.grimeModel.edgeWear;
  if (!e) return null;
  return { ...e, target: e.target ?? EDGE_TARGET_FALLBACK };
}

/** Lamp globes: emissive radiance and the exposed cap (globeCap_midIn x midIn). */
export function lampConstants() {
  const P = photoRaw as unknown as { negative: { midIn: number } };
  return {
    radiance: L.lamps.on ? L.lamps.bulbRadiance_rel : 0,
    color_linear: L.lamps.color_linear,
    capExposed: (L.lamps.globeCap_midIn ?? LAMP_GLOBE_CAP_FALLBACK) * P.negative.midIn,
  };
}

function srgb1(v: number) {
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

/**
 * Clothing albedo ceiling: no cloth is whiter than the library's whitewash (mat.env.paint_white
 * base colour, linear Rec. 709 luminance). A worn white apron beside a whitewashed column mark
 * should read about alike under the same light (frontend brief); the crowd builder's palette is
 * clamped to this at load and the offending colours are listed (console note, scene report).
 */
export function clothingAlbedoMax(): number {
  const w = LIB.slots.find((s) => s.id === "mat.env.paint_white")?.params.color;
  if (!w) return 1;
  const l = w.map(srgb1);
  return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2];
}
