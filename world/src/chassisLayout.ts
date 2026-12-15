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
import plantRaw from "../layout/plant.json";
import { lineToPlant, type JohnRDerived } from "./johnR";
import { hash01 } from "./instances";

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
  /** Latest milestone (UnitView.stage); only the side line's per-stage seat lift reads it. */
  stage?: string | null;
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
/**
 * Per-stage lift of the frame seat on the side line (inches above the track's rail top), so that no
 * stage passes through the rail caps. Measured on the shipped assets (world/test/unitPick.test.ts
 * re-measures it): the lowest lod0 point of each stage above the caps' top face (mach.chassis.side_track,
 * |z| 14 to 16 in from the axis), below the stage's frame_seat socket:
 * - 'springs' (part.chassis.springs): 4.25 in (the springs are wider than the rail gauge and cross the
 *   caps; the manifest note of the track gives 2.5 to 3.8 in, the geometry reaches 4.25 in);
 * - bare frame (milestone null) and 'brackets': 1.5 in (a part under the side rails over the caps).
 * Data only (no asset change): each stage is seated that much higher, so it rests on the caps.
 */
export const SIDE_SEAT_LIFT_IN: Record<string, number> = { frame: 1.5, brackets: 1.5, springs: 4.25 };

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
    const lift = (SIDE_SEAT_LIFT_IN[u.stage ?? "frame"] ?? 0) / 12;
    return { X: q.X, Y: q.Y, Z: SIDE_SEAT_FT + lift, rotZ: ROT_NORTH, seat: "frame_seat" };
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

// ------------------------------------------------------------------ side lines, drive end, starter end (mach-slice2b)
// Placement table of the assets added by build_chassis.py in mach-slice2b (manifest notes and dimensions there).
// Positions are estimates of placement unless the line says otherwise.

/** mach.chassis.side_track: 8-ft pieces; rail top 24 in = SIDE_SEAT_FT (manifest dimension 'rail top (frame seat)'). */
export const SIDE_TRACK_FT = 8;
/** mach.chassis.side_press: its front (local +X) faces the side line, this far beyond the line's north (entry) end. */
export const SIDE_PRESS_BEYOND_FT = 6;
/** Socket 'shaft' of mach.chassis.side_press (local in): flywheel plane x -6, y +18.5; and of every line shaft: 127 in. */
export const PRESS_SHAFT_LOCAL_IN = { x: -6, y: 18.5 };
export const SHAFT_Z_FT = 127 / 12;
/** mach.shafting.pulley.d24 (slice 1) has its centre 8.25 ft above its origin; raised to SHAFT_Z_FT. */
export const PULLEY_D24_CENTRE_FT = 8.25;
/** mach.chassis.line_shaft: 10-ft lengths, scaled along X to fill a run. */
export const SHAFT_LEN_FT = 10;
/** Socket 'shaft_pulley' of mach.chassis.drive.*: 36 in to the drive's -Y side (plant east once turned north). */
export const DRIVE_PULLEY_EAST_FT = 3;
/** Drive casing head half-width across the shaft (24 x 12 in at the top; the shaft runs along its 12-in side), ft. */
export const CASING_HALF_FT = 0.5;
/** mach.chassis.exhaust_hood: centre east of the line axis (hub 34 in + 7 in clear + half the 18-in hood; Line 1's pipe frame then ends 0.2 in short of the east wall), north of the starter origin. */
export const HOOD_EAST_FT = 50 / 12;
/** The hose end (local x -20 in) at a starting chassis' tail pipe, 10 in ahead of its rear axle (= the starter origin). */
export const HOOD_NORTH_FT = 30 / 12;
/** S106 p.672 'Drain' marks: s about 372 ft (dossier sec.1.3, low); one per line on the axis. */
export const DRAIN_S_FT = 372;

/** Polyline length (ft). */
function pathLength(path: { X: number; Y: number }[]): number {
  let L = 0;
  for (let i = 1; i < path.length; i++) L += Math.hypot(path[i].X - path[i - 1].X, path[i].Y - path[i - 1].Y);
  return L;
}

/**
 * Side lines (transports of kind hand_slide in chassis_B.json; S001 p.141 calls them chain-driven): track pieces
 * along each polyline (count rounded, each scaled to fill), a press beyond the north (entry) end facing the line,
 * and over the presses one line shaft run with hangers and a 24-in pulley above each press flywheel.
 */
export function sideLineHardware(file: ChassisLayoutFile = CHASSIS_LAYOUT): HardwarePlace[] {
  const out: HardwarePlace[] = [];
  const presses: { X: number; Y: number }[] = [];
  for (const t of file.transports.filter((x) => x.kind === "hand_slide")) {
    const L = pathLength(t.path);
    const n = Math.max(1, Math.round(L / SIDE_TRACK_FT));
    for (let i = 0; i < n; i++) {
      const q = polylineAt(t.path, (i + 0.5) / n);
      const a = polylineAt(t.path, i / n);
      const b = polylineAt(t.path, (i + 1) / n);
      const rot = (Math.atan2(b.Y - a.Y, b.X - a.X) * 180) / Math.PI;
      out.push({ asset: "mach.chassis.side_track", X: q.X, Y: q.Y, Z: 0, rotZ: rot, sx: L / n / SIDE_TRACK_FT, line: null });
    }
    const p0 = t.path[0];
    const p1 = t.path[1];
    const len = Math.hypot(p1.X - p0.X, p1.Y - p0.Y);
    const ux = (p1.X - p0.X) / len;
    const uy = (p1.Y - p0.Y) / len;
    const X = p0.X - ux * SIDE_PRESS_BEYOND_FT;
    const Y = p0.Y - uy * SIDE_PRESS_BEYOND_FT;
    const rotZ = (Math.atan2(uy, ux) * 180) / Math.PI; // local +X (front) along the work direction, towards the line
    out.push({ asset: "mach.chassis.side_press", X, Y, Z: 0, rotZ, line: null });
    const r = (rotZ * Math.PI) / 180;
    const lx = PRESS_SHAFT_LOCAL_IN.x / 12;
    const ly = PRESS_SHAFT_LOCAL_IN.y / 12;
    presses.push({ X: X + lx * Math.cos(r) - ly * Math.sin(r), Y: Y + lx * Math.sin(r) + ly * Math.cos(r) });
  }
  if (presses.length) {
    // one shaft run across the presses' flywheel planes (along plant X: the side lines run N-S)
    const Y = presses.reduce((s, p) => s + p.Y, 0) / presses.length;
    const xs = presses.map((p) => p.X);
    out.push(...shaftRun(Math.min(...xs) - 2, Math.max(...xs) + 2, Y, [Math.min(...xs) - 1.5, (Math.min(...xs) + Math.max(...xs)) / 2, Math.max(...xs) + 1.5]));
    for (const p of presses) out.push({ asset: "mach.shafting.pulley.d24", X: p.X, Y, Z: SHAFT_Z_FT - PULLEY_D24_CENTRE_FT, rotZ: 0, line: null });
  }
  return out;
}

/** A line shaft along plant X from x0 to x1 at Y (lengths of SHAFT_LEN_FT scaled to fill), hangers at hx. */
export function shaftRun(x0: number, x1: number, Y: number, hx: number[]): HardwarePlace[] {
  const out: HardwarePlace[] = [];
  const n = Math.max(1, Math.round((x1 - x0) / SHAFT_LEN_FT));
  const len = (x1 - x0) / n;
  for (let i = 0; i < n; i++) out.push({ asset: "mach.chassis.line_shaft", X: x0 + (i + 0.5) * len, Y, Z: 0, rotZ: 0, sx: len / SHAFT_LEN_FT, line: null });
  for (const X of hx) out.push({ asset: "mach.chassis.shaft_hanger", X, Y, Z: 0, rotZ: 0, line: null });
  return out;
}

/**
 * Drive end: one line shaft across the three lines through the drive casings' pulley heads (socket shaft_pulley:
 * 3 ft east of each line axis at the drive, 127 in), from 2.5 ft west of the westmost head to 0.25 ft short of
 * the east wall; hangers at both ends and midway between neighbouring heads (never inside a casing). The belt
 * from each head down to the drive is inside the casing (S001 p.148 caption) and is not drawn.
 */
export function driveEndHardware(d: JohnRDerived, file: ChassisLayoutFile = CHASSIS_LAYOUT): HardwarePlace[] {
  const Y = d.southEndY + file.rails.overall.ft;
  const heads = d.lineX.map((x) => x + DRIVE_PULLEY_EAST_FT).sort((a, b) => a - b);
  const x0 = heads[0] - 2.5;
  const x1 = d.eastWallInner - 0.25;
  const hx = [x0 + 0.75, ...heads.slice(1).map((h, i) => (h + heads[i]) / 2), x1 - 0.35];
  return shaftRun(x0, x1, Y, hx);
}

/**
 * Starter end: per line an exhaust hood east of the axis beside the motor-starting drive (its hose end at the
 * tail pipe of a chassis in starting position), and a drain box on the axis at the plan's 'Drain' mark.
 */
export function starterEndHardware(d: JohnRDerived, file: ChassisLayoutFile = CHASSIS_LAYOUT): HardwarePlace[] {
  const starterS = file.starterSection.s.ft[1];
  const out: HardwarePlace[] = [];
  ([1, 2, 3] as const).forEach((line, i) => {
    const X = d.lineX[i];
    out.push({ asset: "mach.chassis.exhaust_hood", X: X + HOOD_EAST_FT, Y: d.southEndY + starterS + HOOD_NORTH_FT, Z: 0, rotZ: ROT_NORTH, line });
    out.push({ asset: "mach.chassis.drain_box", X, Y: d.southEndY + DRAIN_S_FT, Z: 0, rotZ: ROT_NORTH, line });
  });
  return out;
}

/** plant.json finalAssembly.platforms.radiator.landings (S106 p.672): X and s range (ft) of each landing. */
export type Landing = { X: number; s: [number, number] };
export const RADIATOR_LANDINGS: Landing[] = (plantRaw as unknown as { structure: Record<string, { finalAssembly: { platforms: { radiator: { landings: Landing[] } } } }> }).structure["bldg.johnR"].finalAssembly.platforms.radiator.landings;

/**
 * The narrow radiator landing (mach.chassis.radiator_platform.narrow) at the plan's landing between
 * Lines 1 and 2: the landing of plant.json whose X lies between the two line axes, its deck centred
 * on the landing's s range, and across the gap midway between the axes (the plan reads X 807.0; the
 * midpoint differs by a third of a foot, inside the plan's reading, and leaves the same clearance to
 * the wheeled chassis on both sides, manifest dimension note). +X along the lines, ladder north.
 * The other landing (about 5 ft west of Line 3) is the wide mach.chassis.radiator_platform of
 * supplyEquipment.
 */
export function radiatorLandingHardware(d: JohnRDerived, landings: Landing[] = RADIATOR_LANDINGS): HardwarePlace[] {
  const [x1, x2] = d.lineX;
  const lo = Math.min(x1, x2);
  const hi = Math.max(x1, x2);
  const l = landings.find((x) => x.X > lo && x.X < hi);
  if (!l) return [];
  return [{ asset: "mach.chassis.radiator_platform.narrow", X: (x1 + x2) / 2, Y: d.southEndY + (l.s[0] + l.s[1]) / 2, Z: 0, rotZ: ROT_NORTH, line: null }];
}

// ------------------------------------------------------------------ tank platform rail, pendant lamps (mach-slice2c)

/** plant.json finalAssembly.platforms (S106 p.672 positions; heights estimates, G13): what the env deck is built from. */
type DeckBar = { s: [number, number] };
export interface PlatformsFile {
  tank: DeckBar & { landings: Landing[] };
  dash: DeckBar;
  radiator: { bars: DeckBar[]; landings: Landing[] };
}
export const PLATFORMS: PlatformsFile = (plantRaw as unknown as { structure: Record<string, { finalAssembly: { platforms: PlatformsFile } }> }).structure["bldg.johnR"].finalAssembly.platforms;

/** mach.johnr.tank_platform_rail: nominal run (manifest note: 576 in), scaled along X to the deck edge. */
export const TANK_RAIL_ASSET = "mach.johnr.tank_platform_rail";
export const TANK_RAIL_NOMINAL_FT = 48;
/** Estimate: the post line stands 2 in inside the deck's south edge (room for the 4-in floor flange on the 6-in deck edge). */
export const TANK_RAIL_INSET_FT = 2 / 12;
/**
 * Estimate: the rail leaves an opening at the deck's west-end ladder. build_johnr.py platforms() puts the ladder's
 * stiles 0.8 ft each side of the west column row's X on the south edge; the rail starts 1 ft east of the east stile.
 */
export const TANK_RAIL_LADDER_GAP_FT = 1.8;
/** Estimate: the rail's east end stops 3 in short of the east wall's inner face. */
export const TANK_RAIL_WALL_GAP_FT = 0.25;

/**
 * Guard rail along the tank platform's south edge (D114 ruling 2, conflict C3: two pipe rails in R007, whose camera
 * looks at the platform from the south). One piece from the ladder opening to the east wall, scaled along X.
 * The north edge and the landings are not railed: no plate shows them.
 */
export function tankPlatformRail(d: JohnRDerived, platforms: PlatformsFile = PLATFORMS): HardwarePlace[] {
  const x0 = d.rowsX[1] + TANK_RAIL_LADDER_GAP_FT;
  const x1 = d.eastWallInner - TANK_RAIL_WALL_GAP_FT;
  const Y = d.southEndY + platforms.tank.s[0] + TANK_RAIL_INSET_FT;
  return [{ asset: TANK_RAIL_ASSET, X: (x0 + x1) / 2, Y, Z: 0, rotZ: 0, sx: (x1 - x0) / TANK_RAIL_NOMINAL_FT, line: null }];
}

/**
 * prop.johnr.tank_stock: staged gasoline tanks on the tank platform (owed from D116 ruling 3). S001 p.137 caption
 * (leaf 160, R007): the platform "filled two-high, with tanks standing on end"; R007 shows the tiers behind the south
 * rail. One instance = a run of TANK_STOCK_RUN positions at 12 in, irregular inside the source (two tanks on end, one,
 * or none, a few upper tanks leaning on a neighbour: the asset's pattern, an estimate; the asset carries the deck
 * height). Static, not simulated: the
 * sim's tank buffer is drawn separately at the deck centre (chassisArea.ts stockDisplays, chassis.B.stock.tanks).
 */
export const TANK_STOCK_ASSET = "prop.johnr.tank_stock";
/** Estimate: one column every 12 in along the deck (the slot pitch of mach.chassis.platform.deck, itself an estimate). */
export const TANK_STOCK_PITCH_FT = 1;
/**
 * Estimate: the row's centre line south of the deck's south edge: rail post line (TANK_RAIL_INSET_FT, 2 in), half the
 * 1.66-in pipe, 1 in clear, the 11-in tank's radius and the upper tank's 0.25-in offset. That keeps 4.4 in between
 * this row and the sim's tank display at the deck centre.
 */
export const TANK_STOCK_FROM_EDGE_FT = (2 + 0.83 + 1 + 5.5 + 0.25) / 12;
/** Estimate: the row starts 0.6 ft past the rail's west end (the ladder opening stays clear). */
export const TANK_STOCK_WEST_FT = 0.6;
/** Estimate: 3 ft left clear at the east wall, where the tank conveyor comes in (S106 p.672 'Tank Conveyor'). */
export const TANK_STOCK_EAST_CLEAR_FT = 3;

/** Positions per instance of prop.johnr.tank_stock (the asset's run, build_chassis.py TS_RUN). */
export const TANK_STOCK_RUN = 15;

/**
 * The staged tank row behind the tank platform's south rail: as many whole runs as fit between the ladder gap and the
 * east clearance (positions at TANK_STOCK_PITCH_FT), spread evenly over that span. Each run is turned 0 or 180 deg by a
 * fixed hash (estimate: variety, no meaning), so the run's pattern of gaps, singles and leaners does not repeat in step.
 */
export function tankStock(d: JohnRDerived, platforms: PlatformsFile = PLATFORMS): HardwarePlace[] {
  const x0 = d.rowsX[1] + TANK_RAIL_LADDER_GAP_FT + TANK_STOCK_WEST_FT;
  const x1 = d.eastWallInner - TANK_STOCK_EAST_CLEAR_FT;
  const Y = d.southEndY + platforms.tank.s[0] + TANK_STOCK_FROM_EDGE_FT;
  const positions = Math.floor((x1 - x0) / TANK_STOCK_PITCH_FT + 1e-9) + 1;
  const runs = Math.floor(positions / TANK_STOCK_RUN);
  const half = ((TANK_STOCK_RUN - 1) / 2) * TANK_STOCK_PITCH_FT;
  const step = runs > 1 ? (x1 - x0 - 2 * half) / (runs - 1) : 0;
  const out: HardwarePlace[] = [];
  for (let k = 0; k < runs; k++) {
    const rotZ = hash01(24, 24, 1000 * k + 1) < 0.5 ? 0 : 180;
    const X = runs > 1 ? x0 + half + k * step : (x0 + x1) / 2;
    out.push({ asset: TANK_STOCK_ASSET, X: +X.toFixed(4), Y: +Y.toFixed(4), Z: 0, rotZ, line: null });
  }
  return out;
}

export const LAMP_ASSET = "mach.johnr.pendant_lamp";
/**
 * Estimate: a lamp is left out where its centre comes within this distance (plan, ft) of a platform deck or landing
 * or of a piece of hardware that stands higher than the men (TALL_HALF_FT): the 0.75-ft dome radius plus about
 * 2 ft for a man on a deck, a swinging chain block or a belt.
 */
export const LAMP_CLEAR_FT = 3;
/**
 * Plan half-extents (ft, local x along the piece, y across) of the room hardware whose top stands above 7 ft
 * (assets/manifest.json bbox_m, rounded up to 0.1 ft; world/test/slice2Lamps.test.ts re-reads them). Pieces placed
 * by roomHardware that are not listed here stay below 7 ft and do not keep a lamp away.
 */
export const TALL_HALF_FT: Record<string, [number, number]> = {
  "mach.chassis.drive.l13": [4.1, 3.5],
  "mach.chassis.drive.l2": [4.1, 3.5],
  "mach.chassis.exhaust_hood": [1.8, 1.8],
  "mach.chassis.hoist.rail": [5.1, 0.2],
  "mach.chassis.hoist.trolley": [0.4, 0.2],
  "mach.chassis.line_shaft": [5.1, 0.3],
  "mach.chassis.radiator_platform": [4.4, 7.7],
  "mach.chassis.radiator_platform.narrow": [7.4, 2.7],
  "mach.chassis.shaft_hanger": [0.5, 0.6],
  "mach.chassis.side_press": [2.6, 1.8],
  "mach.shafting.pulley.d24": [0.3, 1.1],
  "prop.johnr.tank_stock": [7.6, 0.7],
};

type Rect = { x0: number; x1: number; y0: number; y1: number; what: string };

/** Plan rectangles that keep the lamps away: the env platform decks and landings (plant.json) and the tall hardware. */
export function lampKeepOut(d: JohnRDerived, hw: HardwarePlace[], platforms: PlatformsFile = PLATFORMS): Rect[] {
  const out: Rect[] = [];
  const Y = (s: number) => d.southEndY + s;
  // decks span from 1.5 ft west of the west column row to the east wall (build_johnr.py platforms())
  const dx0 = Math.min(...d.rowsX) - 1.5;
  const dx1 = d.eastWallInner;
  const bars: [string, DeckBar][] = [["tank", platforms.tank], ["dash", platforms.dash], ...platforms.radiator.bars.map((b, i) => [`radiator bar ${i + 1}`, b] as [string, DeckBar])];
  for (const [what, b] of bars) out.push({ x0: dx0, x1: dx1, y0: Y(b.s[0]), y1: Y(b.s[1]), what });
  for (const l of [...platforms.tank.landings, ...platforms.radiator.landings]) out.push({ x0: l.X - 1, x1: l.X + 1, y0: Y(l.s[0]), y1: Y(l.s[1]), what: "landing" });
  for (const h of hw) {
    const half = TALL_HALF_FT[h.asset];
    if (!half) continue;
    const r = (h.rotZ * Math.PI) / 180;
    const hx = half[0] * (h.sx ?? 1);
    const hy = half[1];
    const ax = Math.abs(Math.cos(r)) * hx + Math.abs(Math.sin(r)) * hy;
    const ay = Math.abs(Math.sin(r)) * hx + Math.abs(Math.cos(r)) * hy;
    out.push({ x0: h.X - ax, x1: h.X + ax, y0: h.Y - ay, y1: h.Y + ay, what: h.asset });
  }
  return out;
}

/** Plan distance (ft) from a point to a rectangle (0 inside). */
export function rectDistance(X: number, Y: number, r: Rect): number {
  return Math.hypot(Math.max(r.x0 - X, 0, X - r.x1), Math.max(r.y0 - Y, 0, Y - r.y1));
}

/** Plan rectangles of the west-wall shafts (D128; johnR.ts derived westShafts). */
export function shaftRects(d: JohnRDerived): Rect[] {
  return (d.westShafts ?? []).map((q) => ({ x0: q.X[0], x1: q.X[1], y0: q.Y[0], y1: q.Y[1], what: `shaft ${q.id}` }));
}

/**
 * D128 (env-johnr-shafts): a lamp whose bay-centre position comes within LAMP_CLEAR_FT of a west-wall shaft is
 * moved along the bay (plant Y) by the smallest amount that clears it, if that position stays inside its bay
 * [y0, y1]; otherwise it is left out (null). Lamps clear of every shaft keep their bay centre.
 */
export function lampClearOfShafts(d: JohnRDerived, X: number, Y: number, y0: number, y1: number): number | null {
  const sh = shaftRects(d);
  const hits = (y: number) => sh.some((r) => rectDistance(X, y, r) < LAMP_CLEAR_FT - 1e-9);
  if (!hits(Y)) return Y;
  const cand: number[] = [];
  for (const r of sh) {
    const dx = Math.max(r.x0 - X, 0, X - r.x1);
    if (dx >= LAMP_CLEAR_FT) continue;
    const dy = Math.sqrt(LAMP_CLEAR_FT * LAMP_CLEAR_FT - dx * dx);
    cand.push(+(r.y0 - dy).toFixed(3), +(r.y1 + dy).toFixed(3));
  }
  const ok = cand.filter((y) => y >= y0 && y <= y1 && !hits(y)).sort((a, b) => Math.abs(a - Y) - Math.abs(b - Y));
  return ok.length ? ok[0] : null;
}

/**
 * Pendant lamps (D114 ruling 6; form 0.7, spacing and height 0.3, matched_cameras_slice2.md sec.8): one per
 * structural bay, at the bay's centre (estimate: "about one per bay" between the columns, not measured). Bays across:
 * west wall lining to the west row, west row to the middle row, middle row to the east wall (each about 25 ft);
 * along: between neighbouring column lines (20 ft) inside the built extent. A lamp is left out where it would hang
 * within LAMP_CLEAR_FT of a deck, a landing or a tall piece (lampKeepOut). Unlit: no light goes with them. A lamp
 * that would hang in or beside a west-wall shaft (D128) is moved along its bay to clear it (lampClearOfShafts).
 */
export function pendantLamps(d: JohnRDerived, hw: HardwarePlace[], platforms: PlatformsFile = PLATFORMS): HardwarePlace[] {
  const xb = [d.westWallInner, ...[...d.rowsX].sort((a, b) => a - b), d.eastWallInner];
  const keep = lampKeepOut(d, hw, platforms);
  const out: HardwarePlace[] = [];
  for (let j = 0; j + 1 < d.rowsY.length; j++) {
    const Yc = (d.rowsY[j] + d.rowsY[j + 1]) / 2;
    for (let i = 0; i + 1 < xb.length; i++) {
      const X = (xb[i] + xb[i + 1]) / 2;
      const Y = lampClearOfShafts(d, X, Yc, d.rowsY[j], d.rowsY[j + 1]);
      if (Y === null) continue;
      if (keep.some((r) => rectDistance(X, Y, r) < LAMP_CLEAR_FT)) continue;
      out.push({ asset: LAMP_ASSET, X, Y, Z: 0, rotZ: 0, line: null });
    }
  }
  return out;
}

/** Every line piece and supply prop of the room, then the tank platform rail, the staged tanks and the pendant lamps. */
export function roomHardware(d: JohnRDerived, file: ChassisLayoutFile = CHASSIS_LAYOUT): HardwarePlace[] {
  const base = [
    ...([1, 2, 3] as const).flatMap((l) => lineHardware(d, l, file)), ...supplyEquipment(d, file),
    ...sideLineHardware(file), ...driveEndHardware(d, file), ...starterEndHardware(d, file), ...radiatorLandingHardware(d),
  ];
  return [...base, ...tankPlatformRail(d), ...tankStock(d), ...pendantLamps(d, base)];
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
