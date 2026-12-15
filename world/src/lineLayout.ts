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
  /** Station the prop belongs to (layout `station`), if any. */
  station?: string;
  /** Not in the layout file: drawn for a segment added at run time (filler frame or a new position's trough). */
  generated?: boolean;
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
  /** Live geometry version of the sim layout this was built from (sim_api v0.4). */
  geometryVersion: number;
  /** Stretches added at run time per transport, metres along it (for drawing and tests). */
  added: { segment: string; transport: string; startM: number; endM: number; status: string }[];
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
  props?: { id: string; asset: string; at: PlantAt; rotZ?: number; scaleX?: number | null; station?: string; spanTo?: string }[];
  stages?: { unit: string; initial: string; afterOp: Record<string, string> };
  sides?: { workingSide?: string; partsSide?: string };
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

/**
 * Machinery pass 27 (R004 target plate, D138 ruling 1, check4_target_plate.md W8): the drive belt of State B
 * (magneto_B.json magneto.B.prop.belt01, prop.belt.flat, "spanTo": overhead line shaft) was drawn at the asset's unit
 * length (1 m strip from the drive's belt socket at 2.0 ft to 5.3 ft, ending in the air at head height), although
 * its manifest entry says the runtime scales it to span to the shaft. A belt prop with `spanTo` now spans from its
 * `at` up to the shaft that runs over the line bay directly above the drive: the hung shaft on the roof-frame line
 * Y 149.556 at 10.25 ft (dressing_se.json far.far_line_bay_shafting.01 and dimensions.jackShaft.height; the girder-row
 * line shafts of plant.json, 8.25 ft, run 8 ft to either side on Y 141.5 and 161.5 and would need a slanting belt),
 * and a 14-in pulley (the dressing's pulley asset, origin on the floor, axis at the 8.25-ft line-shaft height) is set
 * on that shaft above the belt. Values are copied here so the line chunk does not import the dressing file;
 * world/test/beltSpan.test.ts checks them against dressing_se.json and the asset's bounds. The layout file is not
 * changed (its hash is an input of the baked line probes, lineProbes.test.ts).
 */
export const BELT_SPAN = {
  assets: ["prop.belt.flat"],
  unitLengthM: 1, // prop.belt.flat: unit-length strip along glTF +Y (manifest notes)
  shaftY_ft: 149.556,
  shaftZ_ft: 10.25,
  pulley: "mach.shafting.pulley.d14",
  pulleyAxisZ_ft: 8.25, // the pulley asset's axis above its origin (plant.json lineShafting.layout.shaftHeight)
};

/** Length (m) and top pulley of a belt prop that spans to the shaft above it, or null when the asset is not a spanning belt. */
export function beltSpan(asset: string, at: PlantAt): { lengthM: number; pulley: { asset: string; at: PlantAt } } | null {
  if (!BELT_SPAN.assets.includes(asset)) return null;
  const z0 = at.Z ?? 0;
  if (!(BELT_SPAN.shaftZ_ft > z0)) return null;
  return {
    lengthM: ((BELT_SPAN.shaftZ_ft - z0) * FT_TO_M) / BELT_SPAN.unitLengthM,
    pulley: { asset: BELT_SPAN.pulley, at: { X: at.X, Y: BELT_SPAN.shaftY_ft, Z: BELT_SPAN.shaftZ_ft - BELT_SPAN.pulleyAxisZ_ft } },
  };
}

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

/**
 * Live line geometry. `layout` is the sim's live layout (layout/0.2, a function of the state);
 * `loaded` the layout as loaded (geometry version 0). The layout file describes the line as
 * loaded; segments added or removed at run time (sim_api v0.4 §3a) move everything downstream
 * of them: chain zones come from the sim, the file's props and slide positions are mapped
 * through the segments, an added stretch is drawn with the line's repeating frame, and a new
 * work position gets the props its neighbour station has (its trough).
 */
export function buildGeometry(layout: Layout, params: ParamLookup, loaded: Layout = layout): LineGeometry {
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
  const ruleAlong = (r: { base: Num; step: Num; index: number } | undefined): number | null => {
    if (!r) return null;
    const b = num(r.base);
    const s = num(r.step);
    return b === null || s === null ? null : b + s * r.index;
  };

  const transports: Record<string, TransportGeom> = {};
  const stations: Record<string, StationGeom> = {};
  const buffers: Record<string, BufferGeom> = {};
  const added: LineGeometry["added"] = [];
  /** Per transport: maps an along position of the loaded line to the live line (null = on a removed stretch). */
  const mappers: Record<string, (x: number) => number | null> = {};
  /** Live along of each station minus its loaded along (props attached to a station follow it). */
  const stationShift: Record<string, number> = {};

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
    const t0 = loaded.transports.find((x) => x.id === t.id) ?? t;
    const L0 = t0.lengthM ?? num(ft?.lengthCheck) ?? firstLen([`${prefix}.line.length`]);
    if (L0 === null) est.push(`${t.id}: no length in sim layout, layout file or params; 18 m placeholder`);
    const loadedLen = L0 ?? 18;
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
      if (Math.abs(pathLen - loadedLen) > 0.01 * loadedLen) est.push(`${t.id}: layout path ${pathLen.toFixed(2)} m differs from the line length ${loadedLen.toFixed(2)} m by more than 1 % (world_scene.md §4)`);
    } else {
      start = [centre[0] - loadedLen / 2, 0, centre[2] + ti * 2.5];
      dir = [1, 0, 0];
      est.push(`${t.id}: no path in the layout file; west-to-east line centred in the bay (estimate)`);
    }
    const side: V3 = [-dir[2], 0, dir[0]];
    const pitch = num(ft?.chain?.pitch) ?? t.pitchM;

    // Station sides: the file's side per station; a station the file does not know (a new
    // position) takes the side of a file station with the same sim side number (sides param).
    const fileSt = (sid: string) => file?.stations?.find((s) => s.id === sid);
    const sideOf = (sid: string): { sideSign: 1 | -1; standOffM: number; known: boolean } => {
      const ls = layout.stations.find((s) => s.id === sid);
      const fs = fileSt(sid) ?? file?.stations?.find((s) => layout.stations.find((x) => x.id === s.id)?.side === ls?.side && s.side) ?? file?.stations?.[0];
      return { sideSign: fs?.side ? sideSignFor(fs.side, side) : 1, standOffM: fs?.standOff !== undefined ? lengthToMetres(fs.standOff) : 1.5 * FT_TO_M, known: !!fileSt(sid) };
    };
    if (!file?.stations?.[0]?.standOff) est.push(`${t.id}: stand-off of the men 1.5 ft placeholder`);

    let L = loadedLen;
    const along: Record<string, number> = {};
    const segsLive = layout.segments.filter((s) => s.transport === t.id);
    if (t.kind === "paced_chain") {
      // Chain: the sim gives live zones and length. Loaded-to-live map: drop removed original
      // stretches, then insert every added stretch at its live start (ascending).
      L = t.lengthM ?? loadedLen;
      const removed = loaded.segments.filter((s) => s.transport === t.id && s.startM !== null && s.endM !== null && !segsLive.some((x) => x.id === s.id)).map((s) => [s.startM!, s.endM!] as [number, number]).sort((a, b) => a[0] - b[0]);
      const ins = segsLive.filter((s) => s.origin === "added" && s.startM !== null && s.endM !== null).map((s) => ({ id: s.id, s: s.startM!, len: s.endM! - s.startM!, status: s.status })).sort((a, b) => a.s - b.s);
      for (const x of ins) added.push({ segment: x.id, transport: t.id, startM: x.s, endM: x.s + x.len, status: x.status });
      mappers[t.id] = (x) => {
        let c = x;
        for (const [a, b] of removed) {
          if (x > a + 1e-6 && x < b - 1e-6) return null;
          if (x >= b - 1e-6) c -= b - a;
        }
        // The entry end (x <= 0: tail sprocket, stock) stays where it is when a stretch goes in at the entry.
        for (const s of ins) if (c >= s.s - 1e-6 && !(c <= 1e-6 && s.s <= 1e-6)) c += s.len;
        return c;
      };
      t.stations.forEach((sid, i) => {
        const zone = layout.stations.find((s) => s.id === sid)?.zone ?? null;
        if (zone) along[sid] = (zone.startM + zone.endM) / 2;
        else {
          along[sid] = (L * (i + 0.5)) / t.stations.length;
          if (i === 0) est.push(`${t.id}: no zones; stations spread evenly (estimate)`);
        }
      });
    } else {
      // Hand slide / bench: the sim has no along-line geometry. Stations as loaded from the file
      // rule; each added segment (in the order added) opens a gap after its first position:
      // places x unit diameter plus one station spacing per new position (estimate).
      const step = num(file?.stations?.find((s) => s.along)?.along?.step) ?? unitD * 1.4;
      const order0 = t0.stations;
      order0.forEach((sid, i) => {
        const r = ruleAlong(fileSt(sid)?.along);
        along[sid] = r ?? (loadedLen * (i + 0.5)) / Math.max(1, order0.length);
        if (r === null && i === 0) est.push(`${t.id}: no station rule; stations spread evenly (estimate)`);
      });
      const inserts: { at: number; len: number }[] = [];
      const adds = segsLive.filter((s) => s.origin === "added").sort((a, b) => (a.addedT ?? 0) - (b.addedT ?? 0) || a.id.localeCompare(b.id));
      for (const s of adds) {
        const before = s.between?.[0] ?? null;
        const at = before !== null && along[before] !== undefined ? along[before] + 1e-3 : Math.min(...Object.values(along)) - step / 2;
        const gap = (s.places ?? 0) * unitD;
        const len = gap + s.stations.length * step;
        for (const k of Object.keys(along)) if (along[k] > at) along[k] += len;
        const base = before !== null && along[before] !== undefined ? along[before] : at;
        s.stations.forEach((sid, j) => (along[sid] = base + gap + step * (j + 1)));
        inserts.push({ at, len });
        added.push({ segment: s.id, transport: t.id, startM: at, endM: at + len, status: s.status });
        L += len;
        est.push(`${t.id}: segment ${s.id} drawn as ${len.toFixed(2)} m of slide (places x flywheel diameter + station spacing per new position; the sim has no slide geometry)`);
      }
      mappers[t.id] = (x) => {
        let c = x;
        for (const i of inserts) if (c > i.at) c += i.len;
        return c;
      };
    }
    transports[t.id] = {
      id: t.id, kind: t.kind, start, dir, side, lengthM: L, railHeightM: railH ?? 0.8, gaugeM: gauge,
      chain: t.kind === "paced_chain" && ft?.chain && pitch ? { asset: ft.chain.asset, pitchM: pitch } : null,
    };
    for (const sid of t.stations) {
      const ls = layout.stations.find((s) => s.id === sid);
      const sd = sideOf(sid);
      stations[sid] = { id: sid, transport: t.id, along: along[sid], zone: ls?.zone ?? null, standOffM: sd.standOffM, sideSign: sd.sideSign };
    }
    // Loaded along of each station (zones of the loaded layout, or the file rule) for station-bound props.
    for (const sid of t.stations) {
      const z0 = loaded.stations.find((s) => s.id === sid)?.zone;
      const a0 = z0 ? (z0.startM + z0.endM) / 2 : t.kind === "paced_chain" ? null : ruleAlong(fileSt(sid)?.along);
      if (a0 !== null && a0 !== undefined) stationShift[sid] = along[sid] - a0;
    }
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
    const r = ruleAlong(fb?.along);
    if (r !== null && a) along = mappers[a.transport]?.(r) ?? r;
    if (a && along !== null) buffers[b.id] = { id: b.id, transport: a.transport, along, kind: "wip", slots: [] };
  }

  // Props from the file, mapped through the live segments.
  const props: PropGeom[] = [];
  const tList = Object.values(transports);
  const locate = (p: V3): { t: TransportGeom; along: number; lateral: number } | null => {
    let best: { t: TransportGeom; along: number; lateral: number } | null = null;
    for (const t of tList) {
      const dx = p[0] - t.start[0];
      const dz = p[2] - t.start[2];
      const along = dx * t.dir[0] + dz * t.dir[2];
      const lateral = dx * t.side[0] + dz * t.side[2];
      if (Math.abs(lateral) < 8 && (!best || Math.abs(lateral) < Math.abs(best.lateral))) best = { t, along, lateral };
    }
    return best;
  };
  const fileProps = file?.props ?? [];
  for (const p of fileProps) {
    const q = plantRotZToWorldQuat(p.rotZ ?? 0);
    const pos = w(p.at);
    let shift = 0;
    if (p.station) {
      if (!stations[p.station]) continue; // its station was removed with its segment
      shift = stationShift[p.station] ?? 0;
    } else {
      const loc = locate(pos);
      if (loc) {
        const m = mappers[loc.t.id]?.(loc.along);
        if (m === null) continue; // on a removed stretch
        if (m !== undefined) shift = m - loc.along;
      }
    }
    const t = p.station ? transports[stations[p.station].transport] : locate(pos)?.t;
    if (t && shift !== 0) {
      pos[0] += t.dir[0] * shift;
      pos[2] += t.dir[2] * shift;
    }
    const span = p.spanTo ? beltSpan(p.asset, p.at) : null;
    props.push({ id: p.id, asset: p.asset, position: pos, quaternion: q, scale: [p.scaleX ?? 1, span ? span.lengthM : 1, 1] as V3, station: p.station });
    if (span) {
      // the top pulley moves with the belt (same shift along the line as its foot)
      const pp = w(span.pulley.at);
      if (t && shift !== 0) {
        pp[0] += t.dir[0] * shift;
        pp[2] += t.dir[2] * shift;
      }
      props.push({ id: `${p.id}.pulley`, asset: span.pulley.asset, position: pp, quaternion: plantRotZToWorldQuat(0), scale: [1, 1, 1], generated: true });
    }
  }
  // Added stretches: the line's repeating frame (most frequent asset on the line axis), fitted to the stretch.
  for (const a of added) {
    const t = transports[a.transport];
    const onAxis = fileProps.map((p) => ({ p, loc: locate(w(p.at)) })).filter((x) => !x.p.station && x.loc && x.loc.t.id === t.id && Math.abs(x.loc.lateral) < 0.3);
    const count: Record<string, number[]> = {};
    for (const x of onAxis) (count[x.p.asset] ??= []).push(x.loc!.along);
    const frame = Object.entries(count).sort((x, y) => y[1].length - x[1].length)[0];
    if (!frame || frame[1].length < 2) continue;
    const xs = frame[1].sort((x, y) => x - y);
    const gaps = xs.slice(1).map((x, i) => x - xs[i]).sort((x, y) => x - y);
    const spacing = gaps[Math.floor(gaps.length / 2)];
    const tpl = fileProps.find((p) => p.asset === frame[0])!;
    const len = a.endM - a.startM;
    const n = Math.max(1, Math.round(len / spacing));
    for (let k = 0; k < n; k++) {
      const x = a.startM + (len * (k + 0.5)) / n;
      const pos0 = w(tpl.at);
      const loc = locate(pos0)!;
      const pos: V3 = [pos0[0] + t.dir[0] * (x - loc.along), pos0[1], pos0[2] + t.dir[2] * (x - loc.along)];
      props.push({ id: `${a.segment}.frame${k + 1}`, asset: frame[0], position: pos, quaternion: plantRotZToWorldQuat(tpl.rotZ ?? 0), scale: [len / (n * spacing), 1, 1], generated: true });
    }
  }
  // New work positions: the station-bound props of their upstream neighbour (its trough), at their place.
  for (const t of layout.transports) {
    t.stations.forEach((sid, i) => {
      if (fileProps.some((p) => p.station === sid) || !stations[sid]) return;
      const nb = [...t.stations.slice(0, i).reverse(), ...t.stations.slice(i + 1)].find((x) => fileProps.some((p) => p.station === x));
      if (!nb) return;
      const common = fileProps.filter((p) => p.station === nb && (file?.stations ?? []).every((fs) => !layout.stations.some((s) => s.id === fs.id) || fileProps.some((q) => q.station === fs.id && q.asset === p.asset)));
      const tr = transports[t.id];
      for (const p of common) {
        const pos = w(p.at);
        const dx = stations[sid].along - stations[nb].along + (stationShift[nb] ?? 0);
        pos[0] += tr.dir[0] * dx;
        pos[2] += tr.dir[2] * dx;
        props.push({ id: `${sid}.prop.${p.asset.split(".").slice(1).join("_")}`, asset: p.asset, position: pos, quaternion: plantRotZToWorldQuat(p.rotZ ?? 0), scale: [p.scaleX ?? 1, 1, 1], station: sid, generated: true });
      }
    });
  }
  const stages: StageTable | null = file?.stages ? { unit: file.stages.unit, initial: file.stages.initial, afterOp: { ...file.stages.afterOp } } : null;
  if (!stages) est.push(`${layout.scenario}: no stage table; units drawn as the bare part`);
  return { scenario: layout.scenario, transports, stations, buffers, props, stages, unitDiameterM: unitD, unitThicknessM: unitT, bay, centre, fromLayoutFile: !!file, estimates: est, geometryVersion: layout.geometryVersion, added };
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
