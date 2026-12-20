// Slice 3 (motor assembly, block test): a small network model, scenario schema "netscenario/0.1".
// It is a separate code path from the line engine in sim/src/model (magneto, chassis): nothing
// here is imported by that engine, so the frozen chassis model cannot change through it.
// Same principles as sim_api.md section 1: every number comes from a parameter table through
// its id, no numeric literal in a scenario, no defaults, all load problems reported together.
//
// Structure (docs/research/sim_slice3.md):
// - flows: a unit kind and the path of elements (stations, buffers) it visits in order. A main
//   flow's units are the counted units (motors); a feeder flow's units turn into one part each in
//   a parts buffer at the end of its path (camshafts, piston-and-rod assemblies).
// - stations: "team" (one crew shares the unit; one or more places, each place may be reserved for
//   one flow), "parallel" (each man has his own place and builds his own unit: benches, test blocks,
//   repair men), "truck" (rounds that carry a fixed batch from a buffer to the flow's end),
//   "overhead" (paid men with no modelled work: head tester, helpers).
// - a unit moves to its next element when its work is done and the element has room (blocking
//   after service; no buffer between positions unless the scenario declares one).
// - sync groups (sensitivity only): consecutive stations of one flow whose units all advance one
//   position at once, at most once every spacing / speed (a chain on rails; a stop until the
//   slowest position is done).

import { indexTables, type IndexedParam, type ParamTable } from "../load/params";
import { toSI, type Dimension } from "../load/units";
import { LoadError } from "../load/scenario";

/**
 * Slice-3 measurement rule (D213 ruling 3): every netscenario/0.1 run warms up for 3 shifts from
 * the empty line before its 8-hour window, so the State A bench start-up wave has died out. A method
 * choice, not a model input; the line engine's WARMUP_SHIFTS (protocol.ts) is unchanged.
 */
export const NET_WARMUP_SHIFTS = 3;
/** Measured window of a slice-3 run (D213 ruling 3). */
export const NET_WINDOW_MS = 8 * 3600000;

export const NET_SCHEMA = "netscenario/0.1";

/** Element code: station index i >= 0 is i; buffer index j is -(j + 1). */
export type Elem = number;
export const bufElem = (j: number): Elem => -(j + 1);
export const elemBuf = (e: Elem): number => -e - 1;

export interface NetOp {
  id: string; // operation id ("#push" and "#handling" are synthetic: elapsed times from station parameters)
  baseS: number; // printed time (s); synthetic: the elapsed time
  crew: number; // men whose time the printed figure is (man-seconds = baseS x crew); synthetic: 1
  machine: boolean; // machine time: no pace, no draw, not divided by men
  pool: number; // resource pool held during a machine op, -1 none
  synthetic: boolean;
}

export interface NetStation {
  id: string;
  idx: number;
  kind: "team" | "parallel" | "truck" | "overhead";
  group: string; // labour group (report breakdown)
  ops: NetOp[];
  workers: number; // initial men (truck: trucks x crew)
  maxMen: number; // team: men who can usefully share one unit
  crewTimes: { men: number; s: number }[]; // team: printed elapsed time with a given crew (replaces the man-second law)
  walkShare: number; // parallel: man time / (1 - walkShare) for non-machine ops
  places: number[]; // team: flow index each place is reserved for (-1 = any flow)
  consumes: { buf: number; qty: number }[];
  elastic: { minMs: number; maxMs: number; queue: number } | null; // block test run: uniform [min, max], cut at min when the queue is not empty
  fail: { share: number; buf: number } | null; // after the job: share of units sent to buffer buf (repair)
  loopFrom: number; // buffer index the station takes its units from when it is not on a path (repair), -1
  loopTo: Elem | null; // where its units go next (repair: back to the test queue)
  truck: { crew: number; batch: number; loadMs: number; unloadMs: number; distM: number; loadedMps: number; emptyMps: number } | null;
  sync: number; // first sync group one of its places belongs to, -1 = none
  placeSync: number[]; // team: sync group of each place, -1 = none (a shared station can sit in one group per line)
  /** flows that include this station in their path (by flow index), and its index in each path. */
  onPath: { flow: number; at: number }[];
  entryFlows: number[]; // flows whose first element it is (unlimited entry creates units here)
}

export interface NetBuffer {
  id: string;
  idx: number;
  kind: "wip" | "parts";
  part: string;
  capacity: number;
  loopStation: number; // a station whose loopFrom is this buffer: units entering it go there next, -1
  elasticOf: number[]; // elastic stations that watch it as their queue
}

export interface NetFlow {
  id: string;
  idx: number;
  main: boolean;
  path: Elem[];
  endPart: number; // parts buffer the unit turns into at the end of its path, -1 = completed (main flow)
}

export interface NetPool {
  id: string;
  capacity: number;
}

export interface NetSync {
  id: string;
  flow: number;
  stations: number[]; // in path order, consecutive on the flow's path
  places: number[]; // place index of each station used by this flow
  cycleMs: number; // spacing / speed
}

export interface NetModel {
  kind: "net";
  id: string;
  line: string;
  state: string;
  unitKind: string;
  shiftMs: number;
  perf: { pace: number; spread: number; allowance: number };
  ops: Record<string, { id: string; baseS: number }>; // addressable operations (setOpTimeFactor)
  stations: NetStation[];
  buffers: NetBuffer[];
  flows: NetFlow[];
  pools: NetPool[];
  syncs: NetSync[];
  paramRefs: string[];
}

type Json = unknown;
function isObj(v: Json): v is Record<string, Json> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function findNumericLiterals(v: Json, path: string, out: string[]): void {
  if (typeof v === "number") out.push(path);
  else if (Array.isArray(v)) v.forEach((x, i) => findNumericLiterals(x, `${path}[${i}]`, out));
  else if (isObj(v)) for (const k of Object.keys(v)) findNumericLiterals(v[k], `${path}.${k}`, out);
}

export function isNetScenario(scn: unknown): boolean {
  return isObj(scn) && scn.schema === NET_SCHEMA;
}

export function compileNet(scn: Json, tables: ParamTable[]): NetModel {
  const id = isObj(scn) && typeof scn.id === "string" ? scn.id : "(no id)";
  const errors: string[] = [];
  const err = (m: string) => {
    if (!errors.includes(m)) errors.push(m);
  };
  if (!isObj(scn)) throw new LoadError(id, ["scenario is not a JSON object"]);
  if (scn.schema !== NET_SCHEMA) err(`schema must be "${NET_SCHEMA}", got ${JSON.stringify(scn.schema)}`);
  const lits: string[] = [];
  findNumericLiterals(scn, "$", lits);
  for (const p of lits) err(`numeric literal at ${p}: quantities must be {"param": id} references`);

  const { index, errors: tableErrors } = indexTables(tables);
  errors.push(...tableErrors);
  const used: string[] = [];
  const lookup = (pid: string, where: string): IndexedParam | null => {
    if (!used.includes(pid)) used.push(pid);
    const p = index[pid];
    if (!p) {
      err(`${where}: unknown parameter id "${pid}"`);
      return null;
    }
    if (p.kind === "gap") {
      err(`${where}: parameter "${pid}" is a gap (no value); a scenario may not use it`);
      return null;
    }
    if (typeof p.value !== "number" || !Number.isFinite(p.value)) {
      err(`${where}: parameter "${pid}" is not numeric (${JSON.stringify(p.value)})`);
      return null;
    }
    return p;
  };
  const refId = (v: Json): string | null => (isObj(v) && typeof v.param === "string" && Object.keys(v).length === 1 ? v.param : null);
  const num = (v: Json, dim: Dimension, where: string): number => {
    const pid = refId(v);
    if (pid === null) {
      err(`${where}: expected {"param": id}, got ${JSON.stringify(v)}`);
      return 0;
    }
    const p = lookup(pid, where);
    if (!p) return 0;
    try {
      return toSI(p.value as number, p.unit, dim);
    } catch (e) {
      err(`${where}: parameter "${pid}": ${(e as Error).message}`);
      return 0;
    }
  };
  const count = (v: Json, where: string): number => {
    // a product of count parameters when given as a list (pool places = stands x motors per stand)
    if (Array.isArray(v)) {
      let x = 1;
      v.forEach((r, i) => (x *= count(r, `${where}[${i}]`)));
      return x;
    }
    const x = num(v, "count", where);
    if (!Number.isInteger(x) || x < 0) err(`${where}: must be a whole number >= 0, got ${x}`);
    return x;
  };
  const ratio = (v: Json, where: string, lo: number, hiExclusive: number): number => {
    const x = num(v, "ratio", where);
    if (!(x >= lo && x < hiExclusive)) err(`${where}: must lie in [${lo}, ${hiExclusive}), got ${x}`);
    return x;
  };
  const str = (v: Json, where: string): string => {
    if (typeof v !== "string" || v.length === 0) {
      err(`${where}: expected a non-empty string`);
      return "";
    }
    return v;
  };
  // basis: text parameters that state a structural choice (resolved and counted, never read)
  const basis = (v: Json, where: string) => {
    if (v === undefined) return;
    if (!Array.isArray(v)) return err(`${where}: basis must be a list of {"param": id}`);
    v.forEach((r, i) => {
      const pid = refId(r);
      if (pid === null) return err(`${where}.basis[${i}]: expected {"param": id}`);
      if (!used.includes(pid)) used.push(pid);
      if (!index[pid]) err(`${where}.basis[${i}]: unknown parameter id "${pid}"`);
      else if (index[pid].kind === "gap") err(`${where}.basis[${i}]: parameter "${pid}" is a gap`);
    });
  };
  basis(scn.basis, "$");

  const shift = isObj(scn.shift) ? scn.shift : {};
  const shiftMs = Math.round(num(shift.hours, "time", "shift.hours") * 1000);
  const wp = isObj(scn.workerPerformance) ? scn.workerPerformance : {};
  const perf = {
    pace: num(wp.pace, "ratio", "workerPerformance.pace"),
    spread: ratio(wp.spread, "workerPerformance.spread", 0, 1),
    allowance: ratio(wp.allowance, "workerPerformance.allowance", 0, 1),
  };
  if (!(perf.pace > 0)) err("workerPerformance.pace must be > 0");

  // ---- pools, buffers
  const pools: NetPool[] = (Array.isArray(scn.pools) ? scn.pools : []).map((p, i) => {
    const o = isObj(p) ? p : {};
    return { id: str(o.id, `pools[${i}].id`), capacity: count(o.capacity, `pools[${i}].capacity`) };
  });
  const buffers: NetBuffer[] = (Array.isArray(scn.buffers) ? scn.buffers : []).map((b, i) => {
    const o = isObj(b) ? b : {};
    const kind = o.kind === "wip" || o.kind === "parts" ? o.kind : (err(`buffers[${i}].kind must be "wip" or "parts"`), "wip");
    basis(o.basis, `buffers[${i}]`);
    return { id: str(o.id, `buffers[${i}].id`), idx: i, kind, part: typeof o.part === "string" ? o.part : "", capacity: count(o.capacity, `buffers[${i}].capacity`), loopStation: -1, elasticOf: [] };
  });
  const bufIdx = (bid: Json, where: string): number => {
    const k = buffers.findIndex((b) => b.id === bid);
    if (k < 0) err(`${where}: unknown buffer ${JSON.stringify(bid)}`);
    return k;
  };
  const poolIdx = (pid: Json, where: string): number => {
    const k = pools.findIndex((p) => p.id === pid);
    if (k < 0) err(`${where}: unknown pool ${JSON.stringify(pid)}`);
    return k;
  };

  // ---- flows (ids first: places refer to flows)
  const flowDefs = Array.isArray(scn.flows) ? scn.flows : [];
  const flowIds = flowDefs.map((f, i) => str(isObj(f) ? f.id : undefined, `flows[${i}].id`));
  const flowIdx = (fid: Json, where: string): number => {
    const k = flowIds.indexOf(fid as string);
    if (k < 0) err(`${where}: unknown flow ${JSON.stringify(fid)}`);
    return k;
  };

  // ---- stations
  const ops: Record<string, { id: string; baseS: number }> = {};
  const stationDefs = Array.isArray(scn.stations) ? scn.stations : [];
  const stations: NetStation[] = stationDefs.map((s, i) => {
    const o = isObj(s) ? s : {};
    const w = `stations[${i}]`;
    const sid = str(o.id, `${w}.id`);
    const kind = o.kind === "team" || o.kind === "parallel" || o.kind === "truck" || o.kind === "overhead" ? o.kind : (err(`${w}.kind must be team, parallel, truck or overhead`), "team");
    basis(o.basis, w);
    const st: NetStation = {
      id: sid, idx: i, kind, group: str(o.group, `${w}.group`), ops: [], workers: 0, maxMen: 0, crewTimes: [], walkShare: 0, places: [], consumes: [],
      elastic: null, fail: null, loopFrom: -1, loopTo: null, truck: null, sync: -1, placeSync: [], onPath: [], entryFlows: [],
    };
    if (kind === "overhead") {
      st.workers = count(o.workers, `${w}.workers`);
      return st;
    }
    if (kind === "truck") {
      const crew = count(o.crew, `${w}.crew`);
      const trucks = count(o.trucks, `${w}.trucks`);
      st.workers = crew * trucks;
      st.truck = {
        crew, batch: count(o.batch, `${w}.batch`),
        loadMs: Math.round(num(o.load, "time", `${w}.load`) * 1000), unloadMs: Math.round(num(o.unload, "time", `${w}.unload`) * 1000),
        distM: num(o.distance, "length", `${w}.distance`), loadedMps: num(o.loadedSpeed, "speed", `${w}.loadedSpeed`), emptyMps: num(o.emptySpeed, "speed", `${w}.emptySpeed`),
      };
      if (!(crew > 0 && trucks > 0 && st.truck.batch > 0)) err(`${w}: trucks, crew and batch must be > 0`);
      if (!(st.truck.loadedMps > 0 && st.truck.emptyMps > 0)) err(`${w}: speeds must be > 0`);
      return st;
    }
    st.workers = count(o.workers, `${w}.workers`);
    const crewOverride = isObj(o.opCrew) ? o.opCrew : {};
    const machine: Record<string, number> = {};
    if (Array.isArray(o.machineOps))
      o.machineOps.forEach((m, k) => {
        const mo = isObj(m) ? m : {};
        machine[str(mo.op, `${w}.machineOps[${k}].op`)] = mo.pool === undefined ? -1 : poolIdx(mo.pool, `${w}.machineOps[${k}].pool`);
      });
    if (!Array.isArray(o.ops) || o.ops.length === 0) err(`${w}.ops: at least one operation`);
    for (const opv of Array.isArray(o.ops) ? o.ops : []) {
      const oid = str(opv, `${w}.ops`);
      const t = lookup(`${oid}.time_s`, `${w} op ${oid}`);
      const baseS = t ? toSI(t.value as number, t.unit, "time") : 0;
      let crew = 1;
      const isMachine = Object.prototype.hasOwnProperty.call(machine, oid);
      if (Object.prototype.hasOwnProperty.call(crewOverride, oid)) crew = count(crewOverride[oid], `${w}.opCrew.${oid}`);
      else if (!isMachine) {
        const c = lookup(`${oid}.workers`, `${w} op ${oid} (printed crew)`);
        crew = c ? (c.value as number) : 1;
      }
      if (!(crew > 0)) err(`${w} op ${oid}: crew must be > 0`);
      ops[oid] = { id: oid, baseS };
      st.ops.push({ id: oid, baseS, crew, machine: isMachine, pool: isMachine ? machine[oid] : -1, synthetic: false });
    }
    for (const k of Object.keys(machine)) if (!st.ops.some((x) => x.id === k)) err(`${w}.machineOps: ${k} is not one of the station's ops`);
    if (o.push !== undefined) {
      const p = num(o.push, "time", `${w}.push`);
      st.ops.push({ id: "#push", baseS: p, crew: 1, machine: false, pool: -1, synthetic: true });
    }
    if (o.handling !== undefined) {
      const h = num(o.handling, "time", `${w}.handling`);
      st.ops.push({ id: "#handling", baseS: h, crew: 1, machine: false, pool: -1, synthetic: true });
    }
    if (kind === "team") {
      st.maxMen = count(o.maxMen, `${w}.maxMen`);
      if (!(st.maxMen > 0)) err(`${w}.maxMen must be > 0`);
      if (Array.isArray(o.crewTimes)) {
        if (st.ops.filter((x) => !x.synthetic).length !== 1) err(`${w}.crewTimes: only on a station with one operation`);
        o.crewTimes.forEach((c, k) => {
          const co = isObj(c) ? c : {};
          st.crewTimes.push({ men: count(co.men, `${w}.crewTimes[${k}].men`), s: num(co.time, "time", `${w}.crewTimes[${k}].time`) });
        });
      }
      st.places = Array.isArray(o.places) ? o.places.map((f, k) => flowIdx(f, `${w}.places[${k}]`)) : [-1];
      st.placeSync = st.places.map(() => -1);
      if (st.places.length === 0) err(`${w}.places: at least one place`);
    } else {
      if (o.walkingShare !== undefined) st.walkShare = ratio(o.walkingShare, `${w}.walkingShare`, 0, 1);
      if (isObj(o.elastic)) {
        const e = o.elastic;
        st.elastic = { minMs: Math.round(num(e.min, "time", `${w}.elastic.min`) * 1000), maxMs: Math.round(num(e.max, "time", `${w}.elastic.max`) * 1000), queue: bufIdx(e.queue, `${w}.elastic.queue`) };
        if (st.elastic.maxMs < st.elastic.minMs) err(`${w}.elastic: max < min`);
        if (st.ops.filter((x) => !x.synthetic).length !== 1) err(`${w}.elastic: the run is the station's one operation`);
      }
      if (isObj(o.fail)) st.fail = { share: ratio(o.fail.share, `${w}.fail.share`, 0, 1), buf: bufIdx(o.fail.to, `${w}.fail.to`) };
      if (isObj(o.loop)) {
        st.loopFrom = bufIdx(o.loop.from, `${w}.loop.from`);
        const to = bufIdx(o.loop.to, `${w}.loop.to`);
        st.loopTo = to >= 0 ? bufElem(to) : null;
      }
    }
    if (Array.isArray(o.consumes))
      o.consumes.forEach((c, k) => {
        const co = isObj(c) ? c : {};
        st.consumes.push({ buf: bufIdx(co.buffer, `${w}.consumes[${k}].buffer`), qty: count(co.qty, `${w}.consumes[${k}].qty`) });
      });
    return st;
  });
  const stIdx = (sid: Json, where: string): number => {
    const k = stations.findIndex((s) => s.id === sid);
    if (k < 0) err(`${where}: unknown station ${JSON.stringify(sid)}`);
    return k;
  };
  const seen: string[] = [];
  for (const x of [...stations.map((s) => s.id), ...buffers.map((b) => b.id), ...pools.map((p) => p.id), ...flowIds]) {
    if (seen.includes(x)) err(`duplicate id "${x}"`);
    seen.push(x);
  }

  const flows: NetFlow[] = flowDefs.map((f, i) => {
    const o = isObj(f) ? f : {};
    const w = `flows[${i}]`;
    if (o.entry !== "unlimited") err(`${w}.entry: only "unlimited" is implemented`);
    const path: Elem[] = (Array.isArray(o.path) ? o.path : []).map((e, k) => {
      const eo = isObj(e) ? e : {};
      if (typeof eo.station === "string") return stIdx(eo.station, `${w}.path[${k}]`);
      if (typeof eo.buffer === "string") return bufElem(bufIdx(eo.buffer, `${w}.path[${k}]`));
      err(`${w}.path[${k}]: {"station": id} or {"buffer": id}`);
      return 0;
    });
    if (path.length === 0 || path[0] < 0) err(`${w}.path must start with a station`);
    const end = isObj(o.end) ? o.end : {};
    const endPart = typeof end.part === "string" ? bufIdx(end.part, `${w}.end.part`) : -1;
    if (end.complete !== true && endPart < 0) err(`${w}.end: {"complete": true} or {"part": bufferId}`);
    const main = o.main === true;
    if (main && endPart >= 0) err(`${w}: a main flow ends complete`);
    if (!main && endPart < 0) err(`${w}: a feeder flow ends in a parts buffer`);
    return { id: flowIds[i], idx: i, main, path, endPart };
  });
  flows.forEach((f) => {
    f.path.forEach((e, k) => {
      if (e >= 0 && stations[e]) stations[e].onPath.push({ flow: f.idx, at: k });
    });
    if (f.path.length && f.path[0] >= 0 && stations[f.path[0]]) stations[f.path[0]].entryFlows.push(f.idx);
  });
  stations.forEach((s) => {
    if (s.loopFrom >= 0 && buffers[s.loopFrom]) buffers[s.loopFrom].loopStation = s.idx;
    if (s.elastic && buffers[s.elastic.queue]) buffers[s.elastic.queue].elasticOf.push(s.idx);
    if ((s.kind === "team" || s.kind === "parallel") && s.onPath.length === 0 && s.loopFrom < 0) err(`station ${s.id} is on no flow path and has no loop`);
    if (s.kind === "truck" && s.onPath.length === 0) err(`truck ${s.id} is on no flow path`);
    for (const p of s.onPath) {
      const f = flows[p.flow];
      if (s.kind === "truck" && (p.at === 0 || f.path[p.at - 1] >= 0)) err(`truck ${s.id}: the element before it on ${f.id} must be a buffer`);
      if (s.kind === "truck" && p.at !== f.path.length - 1) err(`truck ${s.id}: must be the last element of ${f.id}`);
    }
  });

  // ---- sync groups (chain-on-rails sensitivity)
  const syncs: NetSync[] = (Array.isArray(scn.sync) ? scn.sync : []).map((g, i) => {
    const o = isObj(g) ? g : {};
    const w = `sync[${i}]`;
    const fl = flowIdx(o.flow, `${w}.flow`);
    const sts = (Array.isArray(o.stations) ? o.stations : []).map((x, k) => stIdx(x, `${w}.stations[${k}]`));
    const spacing = num(o.spacing, "length", `${w}.spacing`);
    const speed = num(o.speed, "speed", `${w}.speed`);
    if (!(speed > 0)) err(`${w}.speed must be > 0`);
    const places: number[] = [];
    if (fl >= 0 && sts.every((x) => x >= 0)) {
      const path = flows[fl].path;
      const at = sts.map((x) => path.indexOf(x));
      at.forEach((a, k) => {
        if (a < 0) err(`${w}: station ${stations[sts[k]].id} is not on ${flows[fl].id}`);
        if (k > 0 && a !== at[k - 1] + 1) err(`${w}: stations must be consecutive on the flow's path`);
      });
      sts.forEach((x, k) => {
        const s = stations[x];
        if (s.kind !== "team") err(`${w}: ${s.id} must be a team station`);
        if (s.ops.some((op) => op.id === "#push")) err(`${w}: ${s.id} has a push time; a chain moves its units`);
        const pk = s.places.findIndex((t) => t === fl);
        const pa = pk >= 0 ? pk : s.places.findIndex((t) => t === -1);
        if (pa < 0) err(`${w}: ${s.id} has no place for ${flows[fl].id}`);
        if (s.places.length > 1 && pk < 0) err(`${w}: ${s.id} has several places; each must be reserved for a flow`);
        places.push(pa);
      });
      sts.forEach((x, k) => {
        const s = stations[x];
        if (s.onPath.length > 1 && s.places.length < s.onPath.length) err(`${w}: ${s.id} is shared and needs one place per flow`);
        const pa = places[k];
        if (pa >= 0 && s.placeSync[pa] >= 0) err(`${w}: place ${pa} of ${s.id} is already in a sync group`);
        if (pa >= 0) s.placeSync[pa] = i;
        if (s.sync < 0) s.sync = i;
      });
    }
    return { id: str(o.id, `${w}.id`), flow: fl, stations: sts, places, cycleMs: speed > 0 ? Math.ceil((spacing / speed) * 1000) : 0 };
  });

  if (!flows.some((f) => f.main)) err("at least one main flow");
  if (errors.length) throw new LoadError(id, errors);
  return {
    kind: "net", id, line: str(scn.line, "line"), state: str(scn.state, "state"), unitKind: str(scn.unit, "unit"), shiftMs, perf, ops, stations, buffers, flows, pools, syncs, paramRefs: used,
  };
}
