// Live geometry and routing (sim v0.4, segments). Pure helpers over plain JSON data; the
// runtime (sim.ts) owns every mutation.
//
// The compiled Model is immutable. The parts that segment commands change (station defs,
// transport lengths and station order, WIP buffers) are copied into SimState.geo at load, and
// the runtime reads a "live model" = {base model, geo.stations, geo.transports, geo.buffers}.
// Because geo is part of the state, snapshot()/restore() and stateHash() cover the geometry.
//
// Routing: each unit keeps the routing version it was created with (unit.rv); routes[v][si]
// lists the operations (and parts) a unit of version v gets at station si. A segment command
// that moves operations between stations creates a new version, so units already on the line
// finish under the routing they started with: no operation is done twice or skipped.

import { cloneJson } from "../engine/hash";
import type { Model, StationDef } from "./types";
import type { GeoState, RouteStep, SegmentRt, SimState } from "./state";
import type { SegmentView } from "../types";

export const EPS_M = 1e-9;

/** Live geometry as loaded: copies of the model's mutable parts, routing version 0, original segments. */
export function initGeo(m: Model): GeoState {
  const g: GeoState = {
    version: 0,
    stations: cloneJson(m.stations),
    transports: cloneJson(m.transports),
    buffers: cloneJson(m.buffers),
    routes: [],
    segments: [],
    segSeq: 0,
    closing: 0,
  };
  g.routes.push(routeOf(g));
  // Original segments. paced_chain: each work station's zone. hand_slide: each WIP buffer.
  for (const t of g.transports) {
    if (t.kind === "paced_chain") {
      for (const si of t.stations) {
        const d = g.stations[si];
        g.segments.push(newSegment(`${d.id}.seg`, t.idx, "original", { startM: d.atM, lengthM: d.zoneM, stations: [si], from: [-1] }));
      }
    } else if (t.kind === "hand_slide") {
      for (const b of g.buffers) {
        if (b.kind !== "wip" || b.between === null || g.stations[b.between[0]].line !== t.idx) continue;
        g.segments.push(newSegment(`${b.id}.seg`, t.idx, "original", { buf: b.idx, places: b.capacity }));
      }
    }
  }
  return g;
}

export function newSegment(id: string, tr: number, origin: SegmentRt["origin"], f: Partial<SegmentRt>): SegmentRt {
  return {
    id, tr, origin, status: "open", startM: 0, lengthM: 0, places: 0, buf: -1, ownBuf: false, stations: [], from: [], dest: [],
    addedT: -1, closingT: -1, rvClose: -1, ...f,
  };
}

/** The runtime's model: immutable base fields plus the live geometry (same object references as geo). */
export function liveModel(base: Model, g: GeoState): Model {
  return { ...base, stations: g.stations, transports: g.transports, buffers: g.buffers };
}

/** Routing a unit created now would get: the live station definitions. */
export function routeOf(g: GeoState): RouteStep[] {
  return g.stations.map((d) => (d.removed ? { o: [], c: [] } : { o: d.ops.slice(), c: d.consumes.map((x) => ({ buf: x.buf, qty: x.qty })) }));
}

/** Canonical rank of every operation: order of first appearance in the loaded line order. */
export function opRanks(base: Model): Record<string, number> {
  const rank: Record<string, number> = {};
  let k = 0;
  for (const t of base.transports) {
    for (const si of t.stations) for (const o of base.stations[si].ops) if (!Object.prototype.hasOwnProperty.call(rank, o)) rank[o] = k++;
    if (t.repair >= 0) for (const o of base.stations[t.repair].ops) if (!Object.prototype.hasOwnProperty.call(rank, o)) rank[o] = k++;
  }
  return rank;
}

/** Work operations of a station (its operation list without the hand-slide push). */
export function workOps(d: StationDef, pushOp: string | null): string[] {
  return pushOp === null ? d.ops.slice() : d.ops.filter((o) => o !== pushOp);
}

/** Sorts operation ids by canonical rank (stable: an unranked id keeps its place at the end). */
export function sortOps(ops: string[], rank: Record<string, number>): string[] {
  const r = (o: string) => (Object.prototype.hasOwnProperty.call(rank, o) ? rank[o] : Number.MAX_SAFE_INTEGER);
  return ops
    .map((o, i) => ({ o, i }))
    .sort((a, b) => r(a.o) - r(b.o) || a.i - b.i)
    .map((x) => x.o);
}

/** Adds parts consumption `add` into `into` (merging by buffer, summing quantities). */
export function mergeConsumes(into: { buf: number; qty: number }[], add: { buf: number; qty: number }[]): void {
  for (const c of add) {
    const x = into.find((y) => y.buf === c.buf);
    if (x) x.qty += c.qty;
    else into.push({ buf: c.buf, qty: c.qty });
  }
}

/** The segment owning station si (added segments carry their stations; chain originals carry one). */
export function segmentOfStation(g: GeoState, si: number): SegmentRt | null {
  for (const x of g.segments) if (x.stations.includes(si)) return x;
  return null;
}

export function segmentView(m: Model, s: SimState, x: SegmentRt): SegmentView {
  const g = s.geo;
  const t = m.transports[x.tr];
  const chain = t.kind === "paced_chain";
  let places: number | null = null;
  let between: [string | null, string | null] | null = null;
  if (!chain) {
    if (x.origin === "original") {
      // the whole buffer except places that added segments hold in it
      let added = 0;
      for (const y of g.segments) if (y !== x && y.buf === x.buf) added += y.places;
      places = Math.max(0, s.buf[x.buf].cap - added);
    } else places = x.places;
    const name = (si: number) => (si >= 0 ? m.stations[si].id : null);
    if (x.stations.length > 0) {
      const a = t.stations.indexOf(x.stations[0]);
      const b = t.stations.indexOf(x.stations[x.stations.length - 1]);
      between = [name(a > 0 ? t.stations[a - 1] : -1), name(b >= 0 && b < t.stations.length - 1 ? t.stations[b + 1] : -1)];
    } else if (x.buf >= 0 && m.buffers[x.buf].between) {
      const bw = m.buffers[x.buf].between as [number, number];
      between = [name(bw[0]), name(bw[1])];
    }
  }
  return {
    id: x.id,
    transport: t.id,
    kind: t.kind,
    origin: x.origin,
    status: x.status,
    startM: chain ? x.startM : null,
    endM: chain ? x.startM + x.lengthM : null,
    places,
    buffer: x.buf >= 0 ? m.buffers[x.buf].id : null,
    stations: x.stations.map((si) => m.stations[si].id),
    between,
    addedT: x.addedT >= 0 ? x.addedT : null,
    closingT: x.closingT >= 0 ? x.closingT : null,
  };
}
