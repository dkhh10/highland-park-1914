// Line geometry for the binding: where each transport, station, worker anchor and buffer is in
// the world frame. Lengths the simulation uses come from the sim's layout() or from the same
// parameter ids in sim/params (world_scene.md §1, "one truth per dimension"); the 3D path and
// the side the men stand on come from world/layout/<line>_<state>.json when that file exists
// (environment agent's branch). Without it, a fallback placement is used and every value it
// invents is listed in `estimates` so the UI can say so.
//
// MERGE NOTE: the environment agent owns the layout loader; this module reads the same file
// format (world_scene.md §4) through import.meta.glob and should be switched to that loader.

import type { Layout } from "../../../sim/src/index";
import { FT, layoutLengthM, plantToWorld } from "./frame_local";

export interface ParamLookup {
  lengthM(id: string): number | null;
}

export type V3 = [number, number, number];

export interface TransportGeom {
  id: string;
  kind: string;
  start: V3; // world, floor level under the entry end
  dir: V3; // unit vector along the line (flow direction)
  side: V3; // unit vector to the men's side
  lengthM: number;
  railHeightM: number;
  gaugeM: number;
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
}

export interface LineGeometry {
  scenario: string;
  transports: Record<string, TransportGeom>;
  stations: Record<string, StationGeom>;
  buffers: Record<string, BufferGeom>;
  unitDiameterM: number;
  unitThicknessM: number;
  bay: { min: [number, number]; max: [number, number]; source: string };
  centre: V3;
  fromLayoutFile: boolean;
  estimates: string[];
}

interface LayoutFile {
  schema: string;
  scenario: string;
  transports?: { id: string; path: { X: number; Y: number; Z?: number }[] }[];
  stations?: { id: string; side?: string; standOff?: unknown }[];
  buffers?: { id: string; at: { X: number; Y: number; Z?: number } }[];
  props?: { asset: string; at: { X: number; Y: number; Z?: number }; rotZ?: number }[];
}

const layoutFiles = import.meta.glob("../../layout/*.json", { eager: true, import: "default" }) as Record<string, LayoutFile>;

export function findLayoutFile(scenario: string): LayoutFile | null {
  for (const f of Object.values(layoutFiles)) if (f && f.scenario === scenario) return f;
  return null;
}

/**
 * Transmission-assembly bay on the Feb 1914 ground plan, plant frame X 503-627 ft,
 * Y 133-170 ft (docs/research/architecture.md §3, source S106 v.47 p.20). The magneto line's
 * position inside the bay is not known (same section); the fallback centres it (estimate).
 */
const BAY_FT = { X: [503, 627], Y: [133, 170], source: "S106 v.47 p.20 via docs/research/architecture.md §3 (bay); line position inside it: estimate" };

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

export function buildGeometry(layout: Layout, params: ParamLookup): LineGeometry {
  const est: string[] = [];
  const file = findLayoutFile(layout.scenario);
  const [bx0, , bz0] = plantToWorld(BAY_FT.X[0], BAY_FT.Y[0]);
  const [bx1, , bz1] = plantToWorld(BAY_FT.X[1], BAY_FT.Y[1]);
  const bay = { min: [Math.min(bx0, bx1), Math.min(bz0, bz1)] as [number, number], max: [Math.max(bx0, bx1), Math.max(bz0, bz1)] as [number, number], source: BAY_FT.source };
  const centre: V3 = [(bay.min[0] + bay.max[0]) / 2, 0, (bay.min[1] + bay.max[1]) / 2];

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
    const lengthM = t.lengthM ?? firstLen([`${t.id}.length`, `${prefix}.line.length`]);
    if (lengthM === null) est.push(`${t.id}: no length in sim layout or params; 18 m placeholder`);
    const L = lengthM ?? 18;
    const railH = firstLen([`${t.id}.height`, `${prefix}.line.height`]);
    if (railH === null) est.push(`${t.id}: rail height not found; 0.8 m placeholder`);
    const d = firstLen([`${prefix}.flywheel.diameter`, "magneto.A.flywheel.diameter"]);
    if (d === null) est.push("unit diameter not found; 0.4 m placeholder");
    unitD = d ?? 0.4;
    unitT = firstLen([`${prefix}.flywheel.rim_thickness`, "magneto.A.flywheel.rim_thickness"]) ?? 0.045;
    const gauge = unitD * 0.8; // two rails under the flywheel: visual only, estimate
    let start: V3;
    let dir: V3;
    const ft = file?.transports?.find((x) => x.id === t.id);
    if (ft && ft.path.length >= 2) {
      const a = plantToWorld(ft.path[0].X, ft.path[0].Y, 0);
      const b = plantToWorld(ft.path[ft.path.length - 1].X, ft.path[ft.path.length - 1].Y, 0);
      start = a;
      dir = norm(sub(b, a));
    } else {
      // Fallback: E-W line (S001 captions "West End"/"Eastern End"), centred in the bay,
      // flowing west to east (flow direction not stated in the sources: estimate).
      start = [centre[0] - L / 2, 0, centre[2] + ti * 2.5];
      dir = [1, 0, 0];
      if (ti === 0) est.push("line position in the bay and flow direction (west to east): estimate, no world/layout file");
    }
    const side: V3 = [-dir[2], 0, dir[0]]; // left of flow; overridden per station by "side"
    transports[t.id] = { id: t.id, kind: t.kind, start, dir, side, lengthM: L, railHeightM: railH ?? 0.8, gaugeM: gauge };

    const n = t.stations.length;
    const spacing = firstLen([`${prefix}.station.spacing`]);
    const span = spacing !== null ? spacing * n : L * 0.9;
    const offset = Math.max(0, (L - span) / 2);
    if (t.kind !== "paced_chain") est.push(`${t.id}: stations placed ${spacing !== null ? `at the ${prefix}.station.spacing parameter` : "evenly"}, centred on the line (estimate)`);
    t.stations.forEach((sid, i) => {
      const ls = layout.stations.find((s) => s.id === sid);
      const zone = ls?.zone ?? null;
      const along = zone ? (zone.startM + zone.endM) / 2 : offset + (i + 0.5) * (span / n);
      const fs = file?.stations?.find((s) => s.id === sid);
      const standOff = layoutLengthM(fs?.standOff) ?? 1.5 * FT;
      const sideSign: 1 | -1 = fs?.side ? sideSignFor(fs.side, side) : 1;
      stations[sid] = { id: sid, transport: t.id, along, zone, standOffM: standOff, sideSign };
    });
    if (!file) est.push("stand-off of the men from the line: 1.5 ft placeholder (world_scene.md §4 example)");
    if (t.repairStation) stations[t.repairStation] = { id: t.repairStation, transport: t.id, along: L + 1.2, zone: null, standOffM: 1.5 * FT, sideSign: 1 };
    if (t.entryBuffer) buffers[t.entryBuffer] = { id: t.entryBuffer, transport: t.id, along: -0.9, kind: "parts" };
  });
  for (const b of layout.buffers) {
    if (b.kind !== "wip" || !b.between) continue;
    const a = stations[b.between[0]];
    const c = stations[b.between[1]];
    if (a && c) buffers[b.id] = { id: b.id, transport: a.transport, along: (a.along + c.along) / 2, kind: "wip" };
  }
  return { scenario: layout.scenario, transports, stations, buffers, unitDiameterM: unitD, unitThicknessM: unitT, bay, centre, fromLayoutFile: !!file, estimates: est };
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
