/**
 * Slice 2, State B (frontend): pure placement rules of the John R Final Assembly room as a view of
 * the chassis simulation. No three.js, no DOM: unit tests import it directly.
 *
 * Inputs only: world/layout/chassis_B.json (line-coordinate contract of sim_api v0.6: each
 * transport id -> a plant polyline, entry end first; lateral slots; supply points), the derived
 * line numbers of world/src/johnR.ts (johnRDerived / lineToPlant, from plant.json and the sim
 * parameters) and the simulation's layout() and view(). Positions are plant feet (frame.ts); the
 * runtime converts them with plantToWorld.
 *
 * Every number written here that is not read from those files is an estimate of placement and says
 * so where it is declared.
 */
import chassisLayoutRaw from "../layout/chassis_B.json";
import { lineToPlant, type JohnRDerived } from "./johnR";

export const FT = 0.3048;

/** A placement in the plant frame (feet; rotZ in degrees about plant +Z, as instances.ts). */
export interface Place {
  X: number;
  Y: number;
  Z: number;
  rotZ: number;
  sx?: number;
}

export interface ChassisLayoutFile {
  scenario: string;
  transports: { id: string; kind: string; path: { X: number; Y: number; Z: number }[] }[];
  lineCoordinate: { southEndY: { ft: number }; slots: { standOff: { m: number } } };
  rails: { overall: { ft: number } };
  starterSection: { s: { ft: [number, number] } };
  supplyPoints: { points: { id: string; s_ft: [number, number]; ops: string }[] };
  buffers: { id: string; role: string; at: { X: number; Y: number; Z: number } }[];
}

export const CHASSIS_LAYOUT = chassisLayoutRaw as unknown as ChassisLayoutFile;

/** Main line number of a transport id (chassis.B.line1..3), null for the side lines. */
export function lineOf(transportId: string): 1 | 2 | 3 | null {
  const m = /^chassis\.B\.line([123])$/.exec(transportId);
  return m ? (Number(m[1]) as 1 | 2 | 3) : null;
}

/** Variant suffix of the line pieces: .l2 for line No. 2 (26 3/4-in rails), .l13 for lines 1 and 3. */
export function lineVariant(line: 1 | 2 | 3): "l2" | "l13" {
  return line === 2 ? "l2" : "l13";
}

/**
 * Stage asset of a unit from its latest milestone (UnitView.stage, sim v0.6). null (no milestone
 * yet) is the bare frame; 'started' (op 44) and 'driven_off' (op 45) add nothing visible to the
 * radiator stage (manifest note of part.chassis.radiator). Every other milestone id names its asset.
 */
export const STAGE_ALIAS: Record<string, string> = { started: "radiator", driven_off: "radiator" };
export function stageAssetId(stage: string | null | undefined): string {
  if (stage === null || stage === undefined) return "part.chassis.frame";
  return `part.chassis.${STAGE_ALIAS[stage] ?? stage}`;
}

/** All stage assets a State B scenario can show (frame first), from its declared milestones. */
export function stageAssetIds(milestones: { id: string }[]): string[] {
  return [...new Set([stageAssetId(null), ...milestones.map((m) => stageAssetId(m.id))])];
}

/** Rotation that turns the line pieces' and the chassis' local +X (travel) to plant +Y (north, the State B flow). */
export const ROT_NORTH = 90;

/**
 * Where a unit is drawn (plant feet), from its sim place:
 * - on a main line (paced chain): lineToPlant at distanceM (+ extrapolated chain travel `aheadM`),
 *   origin at rail-top height (asset convention: the axles' rail seat on the rails);
 * - at a side-line position (hand slide, positions are ordinal only in the sim): position k of n at
 *   (k + 0.5) / n along the side line's polyline; while pushed (motion), between its position and
 *   the next one (or the polyline's end); frame_seat at `sideSeatFt` above the floor;
 * - in the transfer buffer: a stack of frames lying flat at the buffer's `at` point, index 0 on top
 *   (it leaves first), `stackPitchFt` apart, frame_seat on the floor.
 * `seat` names the asset socket that sits at the returned Z: "rail" (origin) or "frame_seat".
 * Chassis keep their front to plant north everywhere (the side lines' orientation is not sourced).
 */
export interface UnitPlaceInput {
  transport: string;
  place:
    | { kind: "transport"; transport: string; distanceM: number }
    | { kind: "station"; station: string; motion?: { to: string; startT: number; endT: number; progress?: number } | null }
    | { kind: "buffer"; buffer: string; index: number };
}
export interface LayoutLike {
  transports: { id: string; kind: string; stations: string[] }[];
  stations: { id: string; transport: string; ordinal: number }[];
}

/** Estimates of this placement (not in any layout file); see unitPlace. */
export const SIDE_SEAT_FT = 2.0;
export const STACK_PITCH_FT = 0.5;

export function polylineAt(path: { X: number; Y: number }[], f: number): { X: number; Y: number } {
  const segs: number[] = [];
  let total = 0;
  for (let i = 0; i + 1 < path.length; i++) {
    const l = Math.hypot(path[i + 1].X - path[i].X, path[i + 1].Y - path[i].Y);
    segs.push(l);
    total += l;
  }
  let d = Math.max(0, Math.min(1, f)) * total;
  for (let i = 0; i < segs.length; i++) {
    if (d <= segs[i] || i === segs.length - 1) {
      const t = segs[i] > 0 ? Math.min(1, d / segs[i]) : 0;
      return { X: path[i].X + (path[i + 1].X - path[i].X) * t, Y: path[i].Y + (path[i + 1].Y - path[i].Y) * t };
    }
    d -= segs[i];
  }
  return { X: path[0].X, Y: path[0].Y };
}

export function unitPlace(d: JohnRDerived, u: UnitPlaceInput, layout: LayoutLike, T: number, aheadM = 0, bufferLevel = 1, file: ChassisLayoutFile = CHASSIS_LAYOUT): (Place & { seat: "rail" | "frame_seat" }) | null {
  const p = u.place;
  if (p.kind === "transport") {
    const line = lineOf(p.transport);
    if (!line) return null;
    const q = lineToPlant(d, line, p.distanceM + aheadM);
    return { ...q, rotZ: ROT_NORTH, seat: "rail" };
  }
  if (p.kind === "station") {
    const st = layout.stations.find((s) => s.id === p.station);
    const tf = st ? file.transports.find((t) => t.id === st.transport) : undefined;
    const lt = st ? layout.transports.find((t) => t.id === st.transport) : undefined;
    if (!st || !tf || !lt) return null;
    const n = Math.max(1, lt.stations.length);
    let f = (st.ordinal + 0.5) / n;
    const m = p.motion;
    if (m && m.endT > m.startT) {
      const k = Math.max(0, Math.min(1, (T - m.startT) / (m.endT - m.startT)));
      const next = layout.stations.find((s) => s.id === m.to && s.transport === st.transport);
      const fTo = next ? (next.ordinal + 0.5) / n : 1;
      f += (fTo - f) * k;
    }
    const q = polylineAt(tf.path, f);
    return { X: q.X, Y: q.Y, Z: SIDE_SEAT_FT, rotZ: ROT_NORTH, seat: "frame_seat" };
  }
  const b = file.buffers.find((x) => x.id === p.buffer);
  if (!b) return null;
  const fromBottom = Math.max(0, bufferLevel - 1 - p.index);
  return { X: b.at.X, Y: b.at.Y, Z: b.at.Z + fromBottom * STACK_PITCH_FT, rotZ: ROT_NORTH, seat: "frame_seat" };
}

// ------------------------------------------------------------------ line hardware

export interface HardwarePlace extends Place {
  asset: string;
  /** Main line it belongs to (null: room-wide). */
  line: 1 | 2 | 3 | null;
}

/** Bay length of mach.chassis.rail_bay.* and roller_frame.* (manifest notes: 96 in pitch). */
export const BAY_FT = 8;
/** Line pieces at the ends (manifest notes): the idler's rails reach x +48 in, the drive's x -48 to +24 in. */
export const IDLER_RAIL_FT = 4;
export const DRIVE_RAIL_BACK_FT = 4;
export const DRIVE_RAIL_AHEAD_FT = 2;
/** The starter's incline runs 48-96 in from its origin (manifest note of mach.chassis.starter). */
export const STARTER_INCLINE_FT = 8;
/** Roller-frame sections over the pit (manifest note: 32 ft 6 in section = about three sections, then the incline and drive). */
export const ROLLER_SECTIONS = 3;

/**
 * Line pieces of one main line, s in feet from the south end (entry, the idler):
 * - idler at s 0 (sprocket on s 0, its rails to s 4);
 * - 8-ft rail bays from s 4 to the drive's rails at s (overall - 4), the count rounded and every bay
 *   scaled to fill (scale within 1 %);
 * - drive at s = overall (327 ft, D103 C2), its rails to s overall + 2;
 * - starter section (chassis_B.json starterSection): the starter turned 180 deg, its origin (rear
 *   axle in starting position) at the section's north end, so that its incline faces the roller
 *   frames: a chassis leaving the rails and roller frames over the pit rolls down the incline
 *   towards the friction wheels (the authored +X incline would put the drop from roller height to
 *   the floor north of the friction wheels, away from the rollers; manifest note: "the layout turns
 *   the piece 180 deg if the incline must face the roller frames"); three roller frames fill from
 *   the drive's rails to the incline's top, scaled to fit (about 0.94).
 */
export function lineHardware(d: JohnRDerived, line: 1 | 2 | 3, file: ChassisLayoutFile = CHASSIS_LAYOUT): HardwarePlace[] {
  const v = lineVariant(line);
  const overall = file.rails.overall.ft;
  const out: HardwarePlace[] = [];
  const at = (asset: string, sFt: number, rotZ = ROT_NORTH, sx = 1): HardwarePlace => {
    const q = lineToPlant(d, line, sFt * FT);
    return { asset, X: q.X, Y: q.Y, Z: 0, rotZ, sx, line };
  };
  out.push(at(`mach.chassis.idler.${v}`, 0));
  const a = IDLER_RAIL_FT;
  const b = overall - DRIVE_RAIL_BACK_FT;
  const n = Math.max(1, Math.round((b - a) / BAY_FT));
  const len = (b - a) / n;
  for (let i = 0; i < n; i++) out.push(at(`mach.chassis.rail_bay.${v}`, a + (i + 0.5) * len, ROT_NORTH, len / BAY_FT));
  out.push(at(`mach.chassis.drive.${v}`, overall));
  // Starter origin at the section's north end; roller frames fill from the drive's rails to the
  // incline's top, each scaled to fit (three sections, manifest note).
  const starterS = file.starterSection.s.ft[1];
  const r0 = overall + DRIVE_RAIL_AHEAD_FT;
  const r1 = starterS - STARTER_INCLINE_FT;
  const rl = (r1 - r0) / ROLLER_SECTIONS;
  for (let i = 0; i < ROLLER_SECTIONS; i++) out.push(at(`mach.chassis.roller_frame.${v}`, r0 + (i + 0.5) * rl, ROT_NORTH, rl / BAY_FT));
  out.push(at(`mach.chassis.starter.${v}`, starterS, ROT_NORTH + 180));
  return out;
}

/** Chain segments (8 ft, mach.chassis.chain.segment) along the chain run s 0..overall, centres in feet. */
export const CHAIN_SEG_FT = 8;
export function chainCentresFt(file: ChassisLayoutFile = CHASSIS_LAYOUT): number[] {
  const overall = file.rails.overall.ft;
  const n = Math.ceil(overall / CHAIN_SEG_FT);
  return Array.from({ length: n }, (_, i) => (i + 0.5) * CHAIN_SEG_FT);
}

/**
 * Chain offset along the line from the sim's odometer: the chain looks the same every pitch (4 in,
 * manifest note of mach.chassis.chain.segment), so the drawn strand moves by odometer mod pitch.
 */
export const CHAIN_PITCH_M = 4 * 0.0254;
export function chainOffsetM(odometerM: number): number {
  const r = odometerM % CHAIN_PITCH_M;
  return r < 0 ? r + CHAIN_PITCH_M : r;
}

/** Supply point s range (feet) by id (chassis_B.json supplyPoints). */
export function supplyS(id: string, file: ChassisLayoutFile = CHASSIS_LAYOUT): [number, number] | null {
  return file.supplyPoints.points.find((p) => p.id === id)?.s_ft ?? null;
}

/**
 * Supply equipment at the plan's supply points (placement estimates; the plan gives the s ranges):
 * - wheel racks (prop.chassis.wheel_rack) along the flow at the two wheel-chute marks, in the
 *   middle of the gap between Lines 1-2 and 2-3 (the chute openings of plant.json lie within 3 ft
 *   of the line axes, where a rack would stand inside a chassis' width);
 * - a motor truck (prop.truck.motor) in the west aisle of each line at the middle of the engine
 *   conveyors, handle to the north;
 * - the hoist: five tracks across the lines over the engine conveyors (the plan's five), each four
 *   10-ft rail sections from 5 ft west of Line 3 to the east wall line; one trolley per line on the
 *   middle track;
 * - one radiator platform with its slide, west of Line 3, north of the plan's radiator bars,
 *   slide foot 0.9 m west of the line axis (between neighbouring lines a 60-in deck and its slide
 *   do not fit: Lines 1-2 are 12.7 ft and 2-3 11.2 ft apart).
 */
export function supplyEquipment(d: JohnRDerived, file: ChassisLayoutFile = CHASSIS_LAYOUT): HardwarePlace[] {
  const out: HardwarePlace[] = [];
  const [x1, x2, x3] = d.lineX;
  const Y = (s: number) => d.southEndY + s;
  const wheel = supplyS("supply.wheel_chutes", file);
  if (wheel) {
    const s = (wheel[0] + wheel[1]) / 2;
    for (const X of [(x1 + x2) / 2, (x2 + x3) / 2]) out.push({ asset: "prop.chassis.wheel_rack", X, Y: Y(s), Z: 0, rotZ: ROT_NORTH, line: null });
  }
  const eng = supplyS("supply.engine_conveyors", file);
  if (eng) {
    const s = (eng[0] + eng[1]) / 2;
    const west = [(x1 + x2) / 2, (x2 + x3) / 2, x3 - (x1 - x2) / 2];
    west.forEach((X, i) => out.push({ asset: "prop.truck.motor", X, Y: Y(s), Z: 0, rotZ: ROT_NORTH, line: (i + 1) as 1 | 2 | 3 }));
    const tracks = 5;
    const xs0 = x3 - 5;
    const xs1 = d.eastWallInner;
    const sections = 4;
    const secFt = (xs1 - xs0) / sections;
    for (let k = 0; k < tracks; k++) {
      const sy = eng[0] + ((eng[1] - eng[0]) * k) / (tracks - 1);
      for (let j = 0; j < sections; j++) out.push({ asset: "mach.chassis.hoist.rail", X: xs0 + (j + 0.5) * secFt, Y: Y(sy), Z: 0, rotZ: 0, sx: secFt / 10, line: null });
    }
    const mid = (eng[0] + eng[1]) / 2;
    [x1, x2, x3].forEach((X, i) => out.push({ asset: "mach.chassis.hoist.trolley", X, Y: Y(mid), Z: HOIST_RUN_M / FT, rotZ: 0, line: (i + 1) as 1 | 2 | 3 }));
  }
  const rad = supplyS("supply.radiator_platforms", file);
  if (rad) {
    const slideFootM = 2.286; // mach.chassis.radiator_platform socket slide_foot: 90 in from the origin across the line
    const X = x3 - (0.9 + slideFootM) / FT;
    out.push({ asset: "mach.chassis.radiator_platform", X, Y: Y(rad[1] + 6), Z: 0, rotZ: ROT_NORTH, line: 3 });
  }
  return out;
}

/** Socket 'run' of mach.chassis.hoist.rail (the trolley's running plane above the floor, m); the trolley's origin goes there. */
export const HOIST_RUN_M = 3.412;

/** Every line piece and supply prop of the room. */
export function roomHardware(d: JohnRDerived, file: ChassisLayoutFile = CHASSIS_LAYOUT): HardwarePlace[] {
  return [...([1, 2, 3] as const).flatMap((l) => lineHardware(d, l, file)), ...supplyEquipment(d, file)];
}

// ------------------------------------------------------------------ picking volumes

export interface StationBox {
  station: string;
  /** Centre (plant ft), length along the line (ft), the box's lateral span from the axis (ft, both sides). */
  X: number;
  Y: number;
  lengthFt: number;
  line: 1 | 2 | 3 | null;
}

/** Main-line stations: one box per work zone, centred on the zone (sim layout().stations[].zone). */
export function stationBoxes(d: JohnRDerived, layout: { stations: { id: string; transport: string; ordinal: number; zone?: { startM: number; endM: number } | null }[]; transports: { id: string; stations: string[] }[] }, file: ChassisLayoutFile = CHASSIS_LAYOUT): StationBox[] {
  const out: StationBox[] = [];
  for (const s of layout.stations) {
    const line = lineOf(s.transport);
    if (line && s.zone) {
      const q = lineToPlant(d, line, (s.zone.startM + s.zone.endM) / 2);
      out.push({ station: s.id, X: q.X, Y: q.Y, lengthFt: (s.zone.endM - s.zone.startM) / FT, line });
    } else if (!line && s.ordinal >= 0) {
      const tf = file.transports.find((t) => t.id === s.transport);
      const lt = layout.transports.find((t) => t.id === s.transport);
      if (!tf || !lt) continue;
      const n = Math.max(1, lt.stations.length);
      const q = polylineAt(tf.path, (s.ordinal + 0.5) / n);
      const total = tf.path.reduce((acc, p, i) => (i ? acc + Math.hypot(p.X - tf.path[i - 1].X, p.Y - tf.path[i - 1].Y) : 0), 0);
      out.push({ station: s.id, X: q.X, Y: q.Y, lengthFt: total / n, line: null });
    }
  }
  return out;
}
