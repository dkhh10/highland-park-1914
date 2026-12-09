// Line geometry for the binding (world_scene.md §4, §7, §12): where each transport, station,
// worker anchor, buffer and prop is in the world frame. Lengths the simulation uses come from
// the sim's layout() or from the same parameter ids in sim/params ("one truth per dimension");
// the 3D path, station sides, prop places, stock slots and the visual stage table come from
// world/layout/<line>_<state>.json. Plant-to-world conversion is world/src/frame.ts only.
// Anything this module has to invent is listed in `estimates` so the UI can say so.

import type { Layout } from "../../sim/src/index";
import { FT_TO_M, lengthToMetres, plantRotZToWorldQuat, plantToWorld, type Length } from "./frame";

export interface ParamLookup {
  lengthM(id: string): number | null;
}

export type V3 = [number, number, number];

export interface TransportGeom {
  id: string;
  kind: string;
  start: V3; // world, floor level under the entry end
  dir: V3; // unit vector along the line (flow direction)
  side: V3; // unit vector to the left of the flow
  lengthM: number;
  railHeightM: number;
  gaugeM: number;
  /** paced_chain: chain asset id and pitch (m). */
  chain: { asset: string; pitchM: number } | null;
}

export interface StationGeom {
  id: string;
  transport: string;
  along: number; // metres from the entry, centre of work
  zone: { startM: number; endM: number } | null;
  standOffM: number;
  sideSign: 1 | -1;
}

export interface BufferGeom {
  id: string;
  transport: string;
  along: number;
  kind: "parts" | "wip";
  /** Stock places: prop instance id and socket name, in fill order (layout `slots`). */
  slots: { prop: string; socket: string }[];
}

export interface PropGeom {
  id: string;
  asset: string;
  position: V3;
  quaternion: [number, number, number, number];
  scale: V3;
}

export interface StageTable {
  unit: string;
  initial: string;
  afterOp: Record<string, string>;
}

export interface LineGeometry {
  scenario: string;
  transports: Record<string, TransportGeom>;
  stations: Record<string, StationGeom>;
  buffers: Record<string, BufferGeom>;
  props: PropGeom[];
  stages: StageTable | null;
  unitDiameterM: number;
  unitThicknessM: number;
  bay: { min: [number, number]; max: [number, number]; source: string };
  centre: V3;
  fromLayoutFile: boolean;
  estimates: string[];
}

type PlantAt = { X: number; Y: number; Z?: number };
type Num = number | { param: string; index?: number } | { ft?: number; in?: number };

interface LayoutFile {
  schema: string;
  scenario: string;
  building?: string;
  transports?: { id: string; kind?: string; path: PlantAt[]; height?: Num; lengthCheck?: Num; chain?: { asset: string; pitch: Num } }[];
  stations?: { id: string; side?: string; standOff?: Length; along?: { base: Num; step: Num; index: number } }[];
  buffers?: { id: string; asset?: string | null; slots?: { prop: string; sockets: string }[]; on?: string; along?: { base: Num; step: Num; index: number } }[];
  props?: { id: string; asset: string; at: PlantAt; rotZ?: number; scaleX?: number | null }[];
  stages?: { unit: string; initial: string; afterOp: Record<string, string> };
}

const layoutFiles = import.meta.glob("../layout/magneto_*.json", { eager: true, import: "default" }) as Record<string, LayoutFile>;

export function findLayoutFile(scenario: string): LayoutFile | null {
  for (const [k, f] of Object.entries(layoutFiles)) if (f && f.scenario === scenario && !k.endsWith("_stages.json")) return f;
  return null;
}

/**
 * Transmission-assembly bay on the Feb 1914 ground plan, plant frame X 503-627 ft,
 * Y 133-170 ft (docs/research/architecture.md §3, source S106 v.47 p.20); used for the default
 * camera and the sun's shadow box, not for geometry.
 */
const BAY_FT = { X: [503, 627], Y: [133, 170], source: "S106 v.47 p.20 via docs/research/architecture.md §3" };

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const w = (p: PlantAt): V3 => {
  const r = plantToWorld(p);
  return [r.x, r.y, r.z];
};

/** "a..b" socket ranges of the layout (slot_00..slot_09) expanded in order. */
export function expandSockets(spec: string): string[] {
  const m = /^(.*?)(\d+)\.\.(.*?)(\d+)$/.exec(spec);
  if (!m || m[1] !== m[3]) return [spec];
  const width = m[2].length;
  const out: string[] = [];
  for (let i = Number(m[2]); i <= Number(m[4]); i++) out.push(m[1] + String(i).padStart(width, "0"));
  return out;
}

export function buildGeometry(layout: Layout, params: ParamLookup): LineGeometry {
  const est: string[] = [];
  const file = findLayoutFile(layout.scenario);
  if (!file) est.push(`no world/layout file for ${layout.scenario}: line placed at the bay centre (estimate)`);
  const [bx0, , bz0] = w({ X: BAY_FT.X[0], Y: BAY_FT.Y[0] });
  const [bx1, , bz1] = w({ X: BAY_FT.X[1], Y: BAY_FT.Y[1] });
  const bay = { min: [Math.min(bx0, bx1), Math.min(bz0, bz1)] as [number, number], max: [Math.max(bx0, bx1), Math.max(bz0, bz1)] as [number, number], source: BAY_FT.source };
  const centre: V3 = [(bay.min[0] + bay.max[0]) / 2, 0, (bay.min[1] + bay.max[1]) / 2];

  /** A layout number: plain feet, {ft,in}, or {param} (a length parameter, or one element of a list parameter). */
  const num = (v: Num | undefined): number | null => {
    if (v === undefined || v === null) return null;
    if (typeof v === "number") return v * FT_TO_M;
    if ("param" in v) return params.lengthM(v.param);
    return lengthToMetres(v as Length);
  };

  const transports: Record<string, TransportGeom> = {};
  const stations: Record<string, StationGeom> = {};
  const buffers: Record<string, BufferGeom> = {};

  const firstLen = (ids: string[]): number | null => {
    for (const id of ids) {
      const v = params.lengthM(id);
      if (v !== null) return v;
    }
    return null;
  };

  let unitD = 0;
  let unitT = 0;
  layout.transports.forEach((t, ti) => {
    const prefix = t.id.replace(/\.[^.]+$/, ""); // "magneto.B.line" -> "magneto.B"
    const ft = file?.transports?.find((x) => x.id === t.id);
    const lengthM = t.lengthM ?? num(ft?.lengthCheck) ?? firstLen([`${prefix}.line.length`]);
    if (lengthM === null) est.push(`${t.id}: no length in sim layout, layout file or params; 18 m placeholder`);
    const L = lengthM ?? 18;
    const railH = num(ft?.height) ?? firstLen([`${prefix}.line.height`]);
    if (railH === null) est.push(`${t.id}: rail height not found; 0.8 m placeholder`);
    const d = firstLen([`${prefix}.flywheel.diameter`, "magneto.A.flywheel.diameter"]);
    unitD = d ?? 0.4064;
    unitT = firstLen([`${prefix}.flywheel.rim_thickness`, "magneto.A.flywheel.rim_thickness"]) ?? 0.066;
    const gauge = unitD * 0.8; // used only for the line's picking and collision boxes
    let start: V3;
    let dir: V3;
    if (ft && ft.path.length >= 2) {
      start = w({ ...ft.path[0], Z: 0 });
      dir = norm(sub(w({ ...ft.path[ft.path.length - 1], Z: 0 }), start));
      const pathLen = ft.path.slice(1).reduce((s, p, i) => s + Math.hypot(p.X - ft.path[i].X, p.Y - ft.path[i].Y) * FT_TO_M, 0);
      if (Math.abs(pathLen - L) > 0.01 * L) est.push(`${t.id}: layout path ${pathLen.toFixed(2)} m differs from the line length ${L.toFixed(2)} m by more than 1 % (world_scene.md §4)`);
    } else {
      start = [centre[0] - L / 2, 0, centre[2] + ti * 2.5];
      dir = [1, 0, 0];
      est.push(`${t.id}: no path in the layout file; west-to-east line centred in the bay (estimate)`);
    }
    const side: V3 = [-dir[2], 0, dir[0]];
    const pitch = num(ft?.chain?.pitch) ?? t.pitchM;
    transports[t.id] = {
      id: t.id, kind: t.kind, start, dir, side, lengthM: L, railHeightM: railH ?? 0.8, gaugeM: gauge,
      chain: t.kind === "paced_chain" && ft?.chain && pitch ? { asset: ft.chain.asset, pitchM: pitch } : null,
    };

    const n = t.stations.length;
    t.stations.forEach((sid, i) => {
      const ls = layout.stations.find((s) => s.id === sid);
      const zone = ls?.zone ?? null;
      const fs = file?.stations?.find((s) => s.id === sid);
      let along: number;
      if (zone) along = (zone.startM + zone.endM) / 2;
      else if (fs?.along && num(fs.along.base) !== null && num(fs.along.step) !== null) along = num(fs.along.base)! + num(fs.along.step)! * fs.along.index;
      else {
        along = (L * (i + 0.5)) / n;
        if (i === 0) est.push(`${t.id}: no station rule; stations spread evenly (estimate)`);
      }
      const standOff = fs?.standOff !== undefined ? lengthToMetres(fs.standOff) : 1.5 * FT_TO_M;
      if (fs?.standOff === undefined && i === 0) est.push(`${t.id}: stand-off of the men 1.5 ft placeholder`);
      const sideSign: 1 | -1 = fs?.side ? sideSignFor(fs.side, side) : 1;
      stations[sid] = { id: sid, transport: t.id, along, zone, standOffM: standOff, sideSign };
    });
    if (t.repairStation) stations[t.repairStation] = { id: t.repairStation, transport: t.id, along: L + 1.2, zone: null, standOffM: 1.5 * FT_TO_M, sideSign: 1 };
    if (t.entryBuffer) {
      const fb = file?.buffers?.find((b) => b.id === t.entryBuffer);
      const slots = (fb?.slots ?? []).flatMap((s) => expandSockets(s.sockets).map((socket) => ({ prop: s.prop, socket })));
      buffers[t.entryBuffer] = { id: t.entryBuffer, transport: t.id, along: -0.9, kind: "parts", slots };
    }
  });
  for (const b of layout.buffers) {
    if (b.kind !== "wip" || !b.between) continue;
    const a = stations[b.between[0]];
    const c = stations[b.between[1]];
    const fb = file?.buffers?.find((x) => x.id === b.id);
    let along = a && c ? (a.along + c.along) / 2 : null;
    if (fb?.along && num(fb.along.base) !== null && num(fb.along.step) !== null) along = num(fb.along.base)! + num(fb.along.step)! * fb.along.index;
    if (a && along !== null) buffers[b.id] = { id: b.id, transport: a.transport, along, kind: "wip", slots: [] };
  }

  const props: PropGeom[] = (file?.props ?? []).map((p) => {
    const q = plantRotZToWorldQuat(p.rotZ ?? 0);
    return { id: p.id, asset: p.asset, position: w(p.at), quaternion: q, scale: [p.scaleX ?? 1, 1, 1] as V3 };
  });
  const stages: StageTable | null = file?.stages ? { unit: file.stages.unit, initial: file.stages.initial, afterOp: { ...file.stages.afterOp } } : null;
  if (!stages) est.push(`${layout.scenario}: no stage table; units drawn as the bare part`);
  return { scenario: layout.scenario, transports, stations, buffers, props, stages, unitDiameterM: unitD, unitThicknessM: unitT, bay, centre, fromLayoutFile: !!file, estimates: est };
}

/** "N"/"S"/"E"/"W" (plant frame) to +1/-1 relative to the transport's left side. */
function sideSignFor(side: string, left: V3): 1 | -1 {
  const dirs: Record<string, V3> = { N: [0, 0, -1], S: [0, 0, 1], E: [1, 0, 0], W: [-1, 0, 0] };
  const d = dirs[side.toUpperCase()];
  if (!d) return 1;
  return d[0] * left[0] + d[2] * left[2] >= 0 ? 1 : -1;
}

export function pointAlong(t: TransportGeom, along: number, lateral = 0, up = 0): V3 {
  return [
    t.start[0] + t.dir[0] * along + t.side[0] * lateral,
    t.start[1] + up,
    t.start[2] + t.dir[2] * along + t.side[2] * lateral,
  ];
}

/**
 * Visual stage (asset id) of a unit from its completed operations in order (world_scene.md §5):
 * the stage after the last operation the table maps; operations it does not map (a hand-slide
 * push, a repair) change nothing visible.
 */
export function stageFor(stages: StageTable | null, doneOps: readonly string[] | undefined): string | null {
  if (!stages) return null;
  if (doneOps) for (let i = doneOps.length - 1; i >= 0; i--) {
    const s = stages.afterOp[doneOps[i]];
    if (s) return s;
  }
  return stages.initial;
}
