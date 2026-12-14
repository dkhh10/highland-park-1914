// Scenario loader and validation (sim_api.md section 2).
// A scenario holds structure and parameter references only. Rules enforced here:
// - no numeric literal anywhere in the scenario (every quantity is {"param": id});
// - an unknown id, a `gap` parameter, a null or non-numeric value is a load error naming the id;
// - no defaults, ever: a missing required quantity is an error.
// All problems are collected and thrown together in one LoadError.

import { indexTables, type IndexedParam, type ParamTable } from "./params";
import { toSI, type Dimension } from "./units";
import type { BufferDef, FloorDef, IncompletePolicy, Model, StationDef, SupplyDef, TransportDef, PoolDef } from "../model/types";

export class LoadError extends Error {
  constructor(public readonly scenarioId: string, public readonly errors: string[]) {
    super(`scenario "${scenarioId}" does not load (${errors.length} problem${errors.length === 1 ? "" : "s"}):\n- ${errors.join("\n- ")}`);
    this.name = "LoadError";
  }
}

export type Ref = { param: string };
type Json = unknown;

const IMPLEMENTED_KINDS = ["bench", "hand_slide", "paced_chain", "stationary_gang"];
const DESIGNED_KINDS = ["carrier"]; // see docs/interfaces/notes_slice2_model.md

function isObj(v: Json): v is Record<string, Json> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Lists every {"param": id} in a scenario, in document order (works on unloadable scenarios). */
export function collectParamRefs(v: Json, out: string[] = []): string[] {
  if (Array.isArray(v)) for (const x of v) collectParamRefs(x, out);
  else if (isObj(v)) {
    if (typeof v.param === "string" && Object.keys(v).length === 1) out.push(v.param);
    else for (const k of Object.keys(v)) collectParamRefs(v[k], out);
  }
  return out;
}

/** Operation ids referenced by stations; their time_s and workers are implicit references. */
export function collectOpRefs(scn: Json): string[] {
  const out: string[] = [];
  if (isObj(scn) && Array.isArray(scn.stations)) {
    for (const s of scn.stations) if (isObj(s) && Array.isArray(s.ops)) for (const o of s.ops) if (typeof o === "string") out.push(o);
  }
  return out;
}

function findNumericLiterals(v: Json, path: string, out: string[]): void {
  if (typeof v === "number") out.push(path);
  else if (Array.isArray(v)) v.forEach((x, i) => findNumericLiterals(x, `${path}[${i}]`, out));
  else if (isObj(v)) for (const k of Object.keys(v)) findNumericLiterals(v[k], `${path}.${k}`, out);
}

export function compileScenario(scn: Json, tables: ParamTable[]): Model {
  const id = isObj(scn) && typeof scn.id === "string" ? scn.id : "(no id)";
  const errors: string[] = [];
  const err = (m: string) => errors.push(m);
  if (!isObj(scn)) throw new LoadError(id, ["scenario is not a JSON object"]);

  if (scn.schema !== "scenario/0.1") err(`schema must be "scenario/0.1", got ${JSON.stringify(scn.schema)}`);
  const lits: string[] = [];
  findNumericLiterals(scn, "$", lits);
  for (const p of lits) err(`numeric literal at ${p}: quantities must be {"param": id} references`);

  const { index, errors: tableErrors } = indexTables(tables);
  errors.push(...tableErrors);
  const used = new Array<string>();
  // A bad id referenced in many places is reported once, with the count.
  const badRef: Record<string, { at: number; n: number }> = {};
  const refErr = (pid: string, msg: string) => {
    if (badRef[pid]) badRef[pid].n++;
    else badRef[pid] = { at: errors.push(msg) - 1, n: 1 };
  };

  const lookup = (pid: string, where: string): IndexedParam | null => {
    if (!used.includes(pid)) used.push(pid);
    const p = index[pid];
    if (!p) {
      refErr(pid, `${where}: unknown parameter id "${pid}" (not in ${tables.map((t) => t.file ?? t.line).join(", ") || "any table"})`);
      return null;
    }
    if (p.kind === "gap") {
      refErr(pid, `${where}: parameter "${pid}" is kind "gap" in ${p.file} (no sourced or estimated value yet)`);
      return null;
    }
    if (typeof p.value !== "number" || !Number.isFinite(p.value)) {
      refErr(pid, `${where}: parameter "${pid}" in ${p.file} has no numeric value (${JSON.stringify(p.value)})`);
      return null;
    }
    return p;
  };

  /** Resolves a {"param": id} to SI. Returns NaN on error (error recorded). */
  const num = (ref: Json, dim: Dimension, where: string, check?: (x: number) => string | null): number => {
    if (!isObj(ref) || typeof ref.param !== "string") {
      err(`${where}: expected {"param": id} for a ${dim}, got ${JSON.stringify(ref)}`);
      return NaN;
    }
    const p = lookup(ref.param, where);
    if (!p) return NaN;
    let x: number;
    try {
      x = toSI(p.value as number, p.unit, dim);
    } catch (e) {
      err(`${where}: parameter "${ref.param}": ${(e as Error).message}`);
      return NaN;
    }
    const bad = check ? check(x) : null;
    if (bad) {
      err(`${where}: parameter "${ref.param}" = ${String(p.value)} ${p.unit}: ${bad}`);
      return NaN;
    }
    return x;
  };
  const positive = (x: number) => (x > 0 ? null : "must be > 0");
  const nonNegInt = (x: number) => (Number.isInteger(x) && x >= 0 ? null : "must be a non-negative integer");
  const nonNeg = (x: number) => (x >= 0 ? null : "must be >= 0");
  const posInt = (x: number) => (Number.isInteger(x) && x >= 1 ? null : "must be an integer >= 1");
  const share = (x: number) => (x >= 0 && x < 1 ? null : "must be in [0, 1)");

  const str = (v: Json, where: string): string => {
    if (typeof v !== "string" || v.length === 0) {
      err(`${where}: expected a non-empty string, got ${JSON.stringify(v)}`);
      return "";
    }
    return v;
  };
  const arr = (v: Json, where: string, required = true): Json[] => {
    if (v === undefined && !required) return [];
    if (!Array.isArray(v)) {
      err(`${where}: expected an array`);
      return [];
    }
    return v;
  };

  // ---- top level
  const line = str(scn.line, "line");
  const state = str(scn.state, "state");
  const unitKind = str(scn.unit, "unit");
  if (!Array.isArray(scn.paramTables)) err("paramTables: expected an array of file names");
  const shiftS = num(isObj(scn.shift) ? scn.shift.hours : undefined, "time", "shift.hours", positive);
  // optional: clock time at which the shift starts (time since midnight, a time parameter such as
  // 7 h); only the UI's clock reads it. Omitted = not stated (null), never a default.
  const startRef = isObj(scn.shift) ? scn.shift.startClock : undefined;
  const dayS = 24 * 3600;
  const startClockS = startRef === undefined ? null : num(startRef, "time", "shift.startClock", (x) => (x >= 0 && x < dayS ? null : "must be a time of day in [0, 24 h)"));
  const wp = isObj(scn.workerPerformance) ? scn.workerPerformance : {};
  if (!isObj(scn.workerPerformance)) err("workerPerformance: required (pace, spread, allowance); no defaults");
  const pace = num(wp.pace, "ratio", "workerPerformance.pace", positive);
  const spread = num(wp.spread, "ratio", "workerPerformance.spread", share);
  const allowance = num(wp.allowance, "ratio", "workerPerformance.allowance", share);

  const boundary = isObj(scn.boundary) ? scn.boundary : {};
  if (boundary.start !== "line.enter" || boundary.end !== "line.exit") {
    err(`boundary: v0.1 supports {"start": "line.enter", "end": "line.exit"} only, got ${JSON.stringify(scn.boundary)}`);
  }

  // ---- ids
  const allIds: string[] = [];
  const claim = (x: string, where: string) => {
    if (allIds.includes(x)) err(`${where}: duplicate id "${x}"`);
    allIds.push(x);
  };

  /**
   * Optional "basis": [{"param": id}, ...] on a buffer, supply, station, consumes entry or exit:
   * parameters (text ones included) that state a structural choice the element encodes, such as
   * a compartment rule or who replenishes. Resolved like every reference (unknown or gap = load
   * error) and counted in paramRefs, so check 7 traces them; they carry no number.
   */
  const basis = (v: Json, where: string): void => {
    if (v === undefined) return;
    arr(v, where).forEach((r, j) => {
      if (!isObj(r) || typeof r.param !== "string" || Object.keys(r).length !== 1) return err(`${where}[${j}]: expected {"param": id}`);
      const pid = r.param;
      if (!used.includes(pid)) used.push(pid);
      const p = index[pid];
      if (!p) refErr(pid, `${where}[${j}]: unknown parameter id "${pid}"`);
      else if (p.kind === "gap") refErr(pid, `${where}[${j}]: parameter "${pid}" is kind "gap" in ${p.file}`);
    });
  };
  /** A text/enum parameter's value (resolved, not gap), or null with the error recorded. */
  const textParam = (ref: Json, where: string): string | null => {
    if (!isObj(ref) || typeof ref.param !== "string") {
      err(`${where}: expected {"param": id}`);
      return null;
    }
    const pid = ref.param;
    if (!used.includes(pid)) used.push(pid);
    const p = index[pid];
    if (!p) return refErr(pid, `${where}: unknown parameter id "${pid}"`), null;
    if (p.kind === "gap") return refErr(pid, `${where}: parameter "${pid}" is kind "gap" in ${p.file}`), null;
    if (typeof p.value !== "string") return err(`${where}: parameter "${pid}" must have a text value`), null;
    return p.value;
  };

  // ---- buffers
  const buffers: BufferDef[] = [];
  /** Per buffer: sets one item holds (1 = counted in sets; null = not counted in sets; see consumes "one set"). */
  const setsPer: (number | null)[] = [];
  /** Sets -> items of buffer bi (an integer is required), NaN with the error recorded. */
  const setsToItems = (bi: number, sets: number, where: string): number => {
    const k = bi >= 0 ? setsPer[bi] : null;
    if (k === null || k === undefined) {
      err(`${where}: buffer "${bi >= 0 ? buffers[bi].id : "?"}" is not counted in sets (its capacity unit names no sets and it has no setsPerItem)`);
      return NaN;
    }
    const items = sets / k;
    if (Number.isFinite(sets) && !Number.isInteger(items)) {
      err(`${where}: ${sets} sets is not a whole number of items of "${buffers[bi].id}" (${k} sets per item)`);
      return NaN;
    }
    return items;
  };
  const bufRaw = arr(scn.buffers, "buffers", false);
  bufRaw.forEach((b, i) => {
    const w = `buffers[${i}]`;
    if (!isObj(b)) return err(`${w}: expected an object`);
    const bid = str(b.id, `${w}.id`);
    claim(bid, w);
    const kind = b.kind;
    if (kind !== "parts" && kind !== "wip") return err(`${w}: kind must be "parts" or "wip"`);
    // A line-exit buffer (sim v0.5, "fill": "line_exit") is filled by finished units only and
    // starts empty: an "initial" is refused rather than read (state the empty start in "basis").
    const exit = b.fill === "line_exit";
    // A transfer buffer (sim v0.6) is a WIP buffer between the exit of one or more hand_slide lines
    // and the entry of one or more paced chains; units keep their identity across it.
    const xfer = b.transfer === true;
    if (b.transfer !== undefined && !xfer) err(`${w}.transfer: only true is defined`);
    if (xfer && kind !== "wip") err(`${w}.transfer: a transfer buffer is of kind "wip"`);
    if (xfer && b.between !== undefined) err(`${w}.transfer: a transfer buffer has no "between"`);
    if (b.fill !== undefined && !exit) err(`${w}.fill: only "line_exit" is defined`);
    if (exit && kind !== "parts") err(`${w}.fill: a line-exit buffer is of kind "parts"`);
    if (exit && b.initial !== undefined) err(`${w}.initial: a line-exit buffer starts empty (finished units only enter it from the line); remove "initial"`);
    // Counted in sets: the capacity parameter's unit names sets ("flywheel sets per compartment"),
    // or "setsPerItem" gives how many sets one item holds (a tray holding one set of magnets).
    let sets: number | null = null;
    if (b.setsPerItem !== undefined) sets = num(b.setsPerItem, "count", `${w}.setsPerItem`, posInt);
    else if (isObj(b.capacity) && typeof b.capacity.param === "string" && index[b.capacity.param] && /\bsets\b/.test(index[b.capacity.param].unit)) sets = 1;
    setsPer.push(sets);
    basis(b.basis, `${w}.basis`);
    buffers.push({
      id: bid,
      idx: buffers.length,
      kind,
      part: kind === "parts" ? str(b.part, `${w}.part`) : "unit",
      capacity: num(b.capacity, "count", `${w}.capacity`, nonNegInt),
      initial: kind === "parts" && !exit ? num(b.initial, "count", `${w}.initial`, nonNegInt) : 0,
      between: null,
      role: xfer ? "transfer" : kind === "wip" ? "wip" : exit ? "line_exit" : "parts",
    });
  });
  const bufIdx = (bid: Json, where: string, kind?: "parts" | "wip"): number => {
    const i = buffers.findIndex((b) => b.id === bid);
    if (i < 0) err(`${where}: unknown buffer "${String(bid)}"`);
    else if (kind && buffers[i].kind !== kind) err(`${where}: buffer "${String(bid)}" must be of kind "${kind}"`);
    return i;
  };

  // ---- operations (filled by transports (push) and stations)
  const ops: Model["ops"] = {};

  // ---- transports
  const transports: TransportDef[] = [];
  const trMaxMen: (number | undefined)[] = [];
  const floorSteps: string[] = []; // step station id of each floor component, in component order
  const trZones: ({ start: number; length: number; pitch: number } | null)[] = [];
  const trSides: (number[] | null)[] = [];
  const trRaw = arr(scn.transport, "transport");
  trRaw.forEach((t, i) => {
    const w = `transport[${i}]`;
    if (!isObj(t)) return err(`${w}: expected an object`);
    const tid = str(t.id, `${w}.id`);
    claim(tid, w);
    const kind = String(t.kind);
    if (DESIGNED_KINDS.includes(kind)) return err(`${w}: transport kind "${kind}" is designed but not implemented yet (slice 2; see docs/interfaces/notes_slice2_model.md)`);
    if (!IMPLEMENTED_KINDS.includes(kind)) return err(`${w}: unknown transport kind "${kind}"`);
    let entryBuf = -1;
    let xferIn = -1;
    if (!isObj(t.entry)) err(`${w}.entry: required: {"buffer": id}, {"source": "unlimited"} or {"transfer": id}`);
    else if (t.entry.source === "unlimited") entryBuf = -1;
    else if (t.entry.transfer !== undefined) {
      if (kind !== "paced_chain") err(`${w}.entry.transfer: only a paced_chain takes its units from a transfer buffer`);
      xferIn = bufIdx(t.entry.transfer, `${w}.entry.transfer`, "wip");
      if (xferIn >= 0 && buffers[xferIn].role !== "transfer") err(`${w}.entry.transfer: buffer "${buffers[xferIn].id}" needs "transfer": true`);
    } else entryBuf = bufIdx(t.entry.buffer, `${w}.entry.buffer`, "parts");
    const def: TransportDef = {
      id: tid, idx: transports.length, kind: kind as TransportDef["kind"], stations: [], entryBuf,
      speedMps: 0, pitchM: 0, lengthM: 0, policy: null, toleranceM: 0, fallback: null, repair: -1, pushOp: null, sideParam: null,
      exitBuf: -1,
    };
    if (xferIn >= 0) def.xferIn = xferIn;
    basis(t.basis, `${w}.basis`);
    // optional (sim v0.5): the line-exit buffer finished units go into. "whenFull" states what
    // happens when it is full; the one rule implemented is that the line holds the unit (hand
    // slide: the last man is blocked; paced chain: the chain stops), a parameter valued "yes"
    // (e.g. magneto.both.stock.finished.last_man_blocks_when_full).
    if (isObj(t.exit) && t.exit.transfer !== undefined) {
      if (kind !== "hand_slide") err(`${w}.exit.transfer: only a hand_slide line puts its units into a transfer buffer`);
      const bi = bufIdx(t.exit.transfer, `${w}.exit.transfer`, "wip");
      if (bi >= 0 && buffers[bi].role !== "transfer") err(`${w}.exit.transfer: buffer "${buffers[bi].id}" needs "transfer": true`);
      basis(t.exit.basis, `${w}.exit.basis`);
      if (bi >= 0) def.xferOut = bi;
    } else if (t.exit !== undefined) {
      if (kind === "bench") err(`${w}.exit: a line-exit buffer on a bench line is not implemented`);
      else if (!isObj(t.exit)) err(`${w}.exit: expected {"buffer": id, "whenFull": {"param": id}}`);
      else {
        const bi = bufIdx(t.exit.buffer, `${w}.exit.buffer`, "parts");
        if (bi >= 0 && buffers[bi].role !== "line_exit") err(`${w}.exit.buffer: buffer "${buffers[bi].id}" needs "fill": "line_exit"`);
        else if (bi >= 0 && transports.some((x) => x.exitBuf === bi)) err(`${w}.exit.buffer: buffer "${buffers[bi].id}" is the exit of two lines`);
        const full = textParam(t.exit.whenFull, `${w}.exit.whenFull`);
        if (full !== null && full !== "yes") err(`${w}.exit.whenFull: only "yes" (the line holds the unit until a place is free) is implemented, got ${JSON.stringify(full)}`);
        basis(t.exit.basis, `${w}.exit.basis`);
        def.exitBuf = bi;
      }
    }
    // optional: side of the line each work station's man works from (a list parameter, one entry
    // per work station in line order; categorical, so no unit conversion). View data only.
    trSides.push(null);
    if (t.sides !== undefined) {
      if (kind === "bench") err(`${w}.sides: not used on a bench line`);
      else if (!isObj(t.sides) || typeof t.sides.param !== "string" || Object.keys(t.sides).length !== 1) err(`${w}.sides: expected {"param": id} of a list parameter`);
      else {
        const pid = t.sides.param;
        if (!used.includes(pid)) used.push(pid);
        const p = index[pid];
        if (!p) refErr(pid, `${w}.sides: unknown parameter id "${pid}"`);
        else if (p.kind === "gap") refErr(pid, `${w}.sides: parameter "${pid}" is kind "gap" in ${p.file}`);
        else if (!Array.isArray(p.value) || !p.value.every((x) => Number.isInteger(x) && (x as number) >= 1)) err(`${w}.sides: parameter "${pid}" must be a list of integers >= 1 (side per station)`);
        else {
          def.sideParam = pid;
          trSides[trSides.length - 1] = p.value as number[];
        }
      }
    }
    // Team divisor cap for every team station of this line (a station may override it).
    trMaxMen.push(t.maxEffectiveMen === undefined ? undefined : num(t.maxEffectiveMen, "count", `${w}.maxEffectiveMen`, posInt));
    if (kind === "bench" && t.maxEffectiveMen !== undefined) err(`${w}.maxEffectiveMen: not used on a bench line (one man per unit)`);
    // paced_chain: optional work zones of equal length in station order, {start, length, pitch?}:
    // zone k starts at start + k x pitch; without pitch the zones are contiguous (pitch = length).
    trZones.push(null);
    if (t.zones !== undefined) {
      if (kind !== "paced_chain") err(`${w}.zones: only for paced_chain`);
      else if (!isObj(t.zones)) err(`${w}.zones: expected {"start": {"param"}, "length": {"param"}, "pitch"?: {"param"}}`);
      else {
        const start = num(t.zones.start, "length", `${w}.zones.start`, nonNeg);
        const length = num(t.zones.length, "length", `${w}.zones.length`, positive);
        let pitch = length;
        if (t.zones.pitch !== undefined) {
          pitch = num(t.zones.pitch, "length", `${w}.zones.pitch`, positive);
          if (pitch < length - 1e-9) err(`${w}.zones.pitch: ${pitch.toFixed(4)} m is shorter than the zone length ${length.toFixed(4)} m (zones would overlap)`);
        }
        trZones[trZones.length - 1] = { start, length, pitch };
      }
    }
    // hand_slide: optional push time to the next position (worked time, after every station but the last)
    if (t.push !== undefined) {
      if (kind !== "hand_slide") err(`${w}.push: only for hand_slide`);
      else {
        const pushOp = `${tid}.push`;
        ops[pushOp] = { id: pushOp, baseS: num(t.push, "time", `${w}.push`, nonNeg) };
        def.pushOp = pushOp;
      }
    }
    if (kind === "stationary_gang") {
      const floor: FloorDef = {
        rows: num(t.rows, "count", `${w}.rows`, posInt),
        perRow: num(t.locationsPerRow, "count", `${w}.locationsPerRow`, posInt),
        spacingM: num(t.locationSpacing, "length", `${w}.locationSpacing`, positive),
        walkMps: num(t.walkSpeed, "speed", `${w}.walkSpeed`, positive),
        sourceAtM: num(isObj(t.source) ? t.source.at : undefined, "length", `${w}.source.at`, nonNeg),
        sourceOffsetM: num(isObj(t.source) ? t.source.offset : undefined, "length", `${w}.source.offset`, nonNeg),
        carrier: -1,
        comps: [],
      };
      if (Number.isFinite(floor.sourceAtM) && floor.sourceAtM > floor.perRow * floor.spacingM + 1e-9) err(`${w}.source.at: beyond the row length`);
      // truck-round components (v0.6.1); "step" names a station of this floor, resolved below
      arr(t.components, `${w}.components`, false).forEach((c, j) => {
        const cw = `${w}.components[${j}]`;
        if (!isObj(c)) return err(`${cw}: expected an object`);
        const cid = str(c.id, `${cw}.id`);
        if (floor.comps.some((x) => x.id === cid)) err(`${cw}.id: duplicate component "${cid}"`);
        floorSteps.push(typeof c.step === "string" ? c.step : "");
        floor.comps.push({
          id: cid, step: -1,
          load: num(c.truckLoad, "count", `${cw}.truckLoad`, posInt),
          men: num(c.truckGang, "count", `${cw}.truckGang`, posInt),
          loadMs: Math.round(num(c.load, "time", `${cw}.load`, nonNeg) * 1000),
          dropMs: Math.round(num(c.drop, "time", `${cw}.drop`, nonNeg) * 1000),
        });
        basis(c.basis, `${cw}.basis`);
      });
      def.floor = floor;
      if (transports.some((x) => x.kind === "stationary_gang")) err(`${w}: one stationary_gang floor per scenario is implemented`);
      if (t.exit !== undefined || t.zones !== undefined || t.push !== undefined) err(`${w}: exit, zones and push do not apply to a stationary_gang floor`);
    }
    if (kind === "paced_chain") {
      def.speedMps = num(t.speed, "speed", `${w}.speed`, positive);
      def.pitchM = num(t.pitch, "length", `${w}.pitch`, positive);
      def.lengthM = num(t.length, "length", `${w}.length`, positive);
      const pol = t.incompletePolicy;
      if (pol === "pending") err(`${w}.incompletePolicy: "pending": a decision is needed (what happens when work is not finished when the unit leaves the zone)`);
      else if (!isObj(pol)) err(`${w}.incompletePolicy: required for paced_chain`);
      else {
        const k = pol.kind;
        if (k === "line_stop" || k === "pass_on") def.policy = k;
        else if (k === "follow") {
          def.policy = "follow";
          def.toleranceM = num(pol.tolerance, "length", `${w}.incompletePolicy.tolerance`, nonNeg);
          if (pol.fallback === "line_stop" || pol.fallback === "pass_on") def.fallback = pol.fallback as IncompletePolicy;
          else err(`${w}.incompletePolicy.fallback: "line_stop" or "pass_on" required with "follow"`);
        } else err(`${w}.incompletePolicy.kind: "line_stop", "pass_on" or "follow"`);
      }
    } else if (t.speed !== undefined || t.pitch !== undefined) {
      err(`${w}: speed/pitch only apply to paced_chain`);
    }
    transports.push(def);
  });
  const trIdx = (tid: Json, where: string): number => {
    const i = transports.findIndex((t) => t.id === tid);
    if (i < 0) err(`${where}: unknown transport "${String(tid)}"`);
    return i;
  };

  // ---- stations
  const stations: StationDef[] = [];
  const stRaw = arr(scn.stations, "stations");
  stRaw.forEach((s, i) => {
    const w = `stations[${i}]`;
    if (!isObj(s)) return err(`${w}: expected an object`);
    const sid = str(s.id, `${w}.id`);
    claim(sid, w);
    const pos = isObj(s.position) ? s.position : {};
    if (!isObj(s.position)) err(`${w}.position: required ({"line": transportId, ...})`);
    const ti = trIdx(pos.line, `${w}.position.line`);
    const tr = ti >= 0 ? transports[ti] : undefined;
    const role = s.role === "repair" ? "repair" : s.role === "carrier" ? "carrier" : "work";
    if (s.role !== undefined && s.role !== "repair" && s.role !== "carrier") err(`${w}.role: "repair" or "carrier"`);
    const onFloor = tr?.kind === "stationary_gang";
    if (role === "carrier" && tr && !onFloor) err(`${w}: carriers belong to a stationary_gang floor`);
    if (role === "repair" && onFloor) err(`${w}: no repair station on a stationary_gang floor`);
    if (role === "carrier" && Array.isArray(s.ops) && s.ops.length > 0) err(`${w}.ops: carriers do no operations (their trips are their work)`);
    const opIds = arr(s.ops, `${w}.ops`).map((o, j) => str(o, `${w}.ops[${j}]`));
    if (role === "work" && opIds.length === 0) err(`${w}.ops: a work station needs at least one operation`);
    for (const oid of opIds) {
      if (!ops[oid]) {
        const baseS = num({ param: `${oid}.time_s` }, "time", `${w} operation ${oid}`, nonNeg);
        ops[oid] = { id: oid, baseS };
      }
    }
    const mode = tr?.kind === "bench" || role === "carrier" ? "parallel" : "team";
    let maxMen = 0;
    if (mode === "team" && tr) {
      if (s.maxEffectiveMen !== undefined) maxMen = num(s.maxEffectiveMen, "count", `${w}.maxEffectiveMen`, posInt);
      else if (trMaxMen[ti] === undefined) err(`${w}: team station needs maxEffectiveMen (on the station or its line): how many men can usefully share one unit; no default`);
      else maxMen = trMaxMen[ti] as number; // NaN if the line's reference failed (error already recorded)
    }
    const def: StationDef = {
      id: sid, idx: stations.length, line: ti, ops: opIds,
      workers: num(s.workers, "count", `${w}.workers`, nonNegInt),
      mode, maxMen,
      role, atM: 0, zoneM: 0, consumes: [], side: null, sideParam: null,
    };
    if (onFloor && role === "work") {
      def.crew = num(s.crew, "count", `${w}.crew`, posInt);
      if (opIds.length !== 1) err(`${w}.ops: a gang step on a stationary_gang floor has exactly one operation`);
    } else if (onFloor && role === "carrier") {
      def.loadedMps = num(s.loadedSpeed, "speed", `${w}.loadedSpeed`, positive);
    } else for (const k of ["crew", "loadedSpeed"]) if (s[k] !== undefined) err(`${w}.${k}: only for a stationary_gang floor`);
    if (tr?.kind === "paced_chain" && role === "work" && trZones[ti]) {
      if (pos.at !== undefined || pos.zone !== undefined) err(`${w}.position: at/zone are set by the line's "zones" layout; remove them`);
    } else if (tr?.kind === "paced_chain" && role === "work") {
      def.atM = num(pos.at, "length", `${w}.position.at`, nonNeg);
      def.zoneM = num(pos.zone, "length", `${w}.position.zone`, positive);
      const end = def.atM + def.zoneM + tr.toleranceM;
      if (Number.isFinite(end) && Number.isFinite(tr.lengthM) && end > tr.lengthM + 1e-9) {
        err(`${w}: work zone (+ tolerance) ends at ${end.toFixed(3)} m, beyond the line length ${tr.lengthM.toFixed(3)} m`);
      }
    }
    basis(s.basis, `${w}.basis`);
    arr(s.consumes, `${w}.consumes`, false).forEach((c, j) => {
      const cw = `${w}.consumes[${j}]`;
      if (!isObj(c)) return err(`${cw}: expected an object`);
      const bi = bufIdx(c.buffer, `${cw}.buffer`, "parts");
      if (bi >= 0 && buffers[bi].role === "line_exit") err(`${cw}.buffer: "${buffers[bi].id}" is a line-exit buffer`);
      basis(c.basis, `${cw}.basis`);
      // "one set": by definition what one unit takes from a buffer counted in sets (sim v0.5)
      const qty = c.qty === "one set" ? setsToItems(bi, 1, `${cw}.qty`) : num(c.qty, "count", `${cw}.qty`, nonNegInt);
      def.consumes.push({ buf: bi, qty });
    });
    stations.push(def);
    if (tr) {
      if (role === "repair") {
        if (tr.kind !== "paced_chain") err(`${w}: a repair station belongs to a paced_chain`);
        if (tr.repair >= 0) err(`${w}: transport "${tr.id}" already has a repair station`);
        tr.repair = def.idx;
      } else if (role === "carrier") {
        if (tr.floor && tr.floor.carrier >= 0) err(`${w}: transport "${tr.id}" already has a carrier station`);
        if (tr.floor) tr.floor.carrier = def.idx;
      } else tr.stations.push(def.idx);
    }
  });

  // ---- derived layout: zones at start + k x pitch (contiguous without a pitch); push op after every station but the last
  for (const t of transports) {
    const z = trZones[t.idx];
    if (z) {
      t.stations.forEach((si, k) => {
        const d = stations[si];
        d.atM = z.start + k * z.pitch;
        d.zoneM = z.length;
        const end = d.atM + d.zoneM + t.toleranceM;
        if (Number.isFinite(end) && Number.isFinite(t.lengthM) && end > t.lengthM + 1e-9) {
          err(`transport "${t.id}": zone of station "${d.id}" (+ tolerance) ends at ${end.toFixed(3)} m, beyond the line length ${t.lengthM.toFixed(3)} m`);
        }
      });
    }
    if (t.pushOp) for (const si of t.stations.slice(0, -1)) stations[si].ops = [...stations[si].ops, t.pushOp];
    const sides = trSides[t.idx];
    if (sides) {
      if (sides.length !== t.stations.length) err(`transport "${t.id}".sides: parameter "${t.sideParam}" lists ${sides.length} sides for ${t.stations.length} work stations`);
      else t.stations.forEach((si, k) => {
        stations[si].side = sides[k];
        stations[si].sideParam = t.sideParam;
      });
    }
  }

  for (const t of transports) {
    if (t.kind === "bench" && t.stations.length !== 1) err(`transport "${t.id}": a bench line has exactly one station (its workers are the benches)`);
    if (t.kind !== "bench" && t.stations.length === 0) err(`transport "${t.id}": no stations`);
    if (t.floor) {
      const f = t.floor;
      f.comps.forEach((c, j) => {
        const k = t.stations.findIndex((si) => stations[si].id === floorSteps[j]);
        if (k < 0) err(`transport "${t.id}".components[${j}].step: "${floorSteps[j]}" is not a step (work station) of this floor`);
        c.step = k;
        if (f.carrier < 0) err(`transport "${t.id}": component "${c.id}" needs truck rounds but the floor has no carrier station`);
        else if (c.men > stations[f.carrier].workers) err(`transport "${t.id}": component "${c.id}" needs a truck gang of ${c.men}, more than the ${stations[f.carrier].workers} carriers`);
      });
    }
    if (t.kind === "paced_chain") {
      const pol = t.policy === "follow" ? t.fallback : t.policy;
      if (pol === "pass_on" && t.repair < 0) err(`transport "${t.id}": pass_on needs a station with "role": "repair" on this line`);
      if (t.exitBuf >= 0 && t.repair >= 0) err(`transport "${t.id}": a line-exit buffer on a line with a repair station is not implemented`);
      for (let k = 1; k < t.stations.length; k++) {
        if (stations[t.stations[k]].atM < stations[t.stations[k - 1]].atM) err(`transport "${t.id}": stations must be listed in order of position.at`);
      }
    }
  }

  // ---- wip buffers: between two consecutive stations of the same hand_slide line
  bufRaw.forEach((b, i) => {
    if (!isObj(b) || b.kind !== "wip") return;
    const w = `buffers[${i}]`;
    if (b.transfer === true) {
      const def = buffers.find((x) => x.id === b.id);
      if (def && !transports.some((t) => t.xferOut === def.idx)) err(`${w}: transfer buffer "${def.id}" is the exit of no hand_slide line`);
      if (def && !transports.some((t) => t.xferIn === def.idx)) err(`${w}: transfer buffer "${def.id}" is the entry of no paced_chain`);
      return;
    }
    const bw = Array.isArray(b.between) ? b.between : [];
    const a = stations.findIndex((s) => s.id === bw[0]);
    const c = stations.findIndex((s) => s.id === bw[1]);
    const def = buffers.find((x) => x.id === b.id);
    if (a < 0 || c < 0 || !def) return err(`${w}.between: two station ids required`);
    const tr = transports[stations[a].line];
    const pa = tr ? tr.stations.indexOf(a) : -1;
    if (!tr || tr.kind !== "hand_slide" || stations[c].line !== stations[a].line || tr.stations[pa + 1] !== c) {
      return err(`${w}.between: stations must be consecutive on one hand_slide line`);
    }
    if (buffers.some((x) => x !== def && x.between && x.between[0] === a)) err(`${w}: two wip buffers after station "${stations[a].id}"`);
    def.between = [a, c];
  });

  // ---- buffer roles (sim v0.5): what feeds and drains each parts buffer
  for (const t of transports) if (t.entryBuf >= 0 && buffers[t.entryBuf].role === "parts") buffers[t.entryBuf].role = "line_entry";
  for (const d of stations) for (const c of d.consumes) if (c.buf >= 0 && buffers[c.buf].role === "parts") buffers[c.buf].role = "station_stock";
  for (const b of buffers) if (b.role === "line_exit" && !transports.some((t) => t.exitBuf === b.idx)) err(`buffer "${b.id}": a line-exit buffer must be the "exit" of a transport`);

  // ---- supply
  // kind "periodic" (default; a fixed batch at a fixed interval), "reorder" (continuous review:
  // lot, reorderPoint and deliveryDelay, in sets for a buffer counted in sets) or "removal" (takes up
  // to batch out of a line-exit buffer every interval). Sim v0.5.
  const supplies: SupplyDef[] = [];
  arr(scn.supply, "supply", false).forEach((s, i) => {
    const w = `supply[${i}]`;
    if (!isObj(s)) return err(`${w}: expected an object`);
    const sid = str(s.id, `${w}.id`);
    claim(sid, w);
    const kind = s.kind === undefined ? "periodic" : s.kind;
    if (kind !== "periodic" && kind !== "reorder" && kind !== "removal") return err(`${w}.kind: "periodic", "reorder" or "removal"`);
    const bi = bufIdx(s.buffer, `${w}.buffer`, "parts");
    basis(s.basis, `${w}.basis`);
    if (bi >= 0 && supplies.some((x) => x.buf === bi)) err(`${w}.buffer: buffer "${buffers[bi].id}" already has a supply`);
    if (bi >= 0 && (kind === "removal") !== (buffers[bi].role === "line_exit")) {
      err(kind === "removal" ? `${w}: a removal empties a line-exit buffer ("fill": "line_exit")` : `${w}: buffer "${buffers[bi].id}" is a line-exit buffer: only a "removal" may serve it`);
    }
    const def: SupplyDef = { id: sid, idx: supplies.length, buf: bi, kind, intervalMs: 0, batch: 0, reorderPoint: 0, delayMs: 0 };
    if (kind === "reorder") {
      for (const k of ["interval", "batch"]) if (s[k] !== undefined) err(`${w}.${k}: not used by a reorder supply (lot, reorderPoint, deliveryDelay)`);
      const inSets = bi >= 0 && setsPer[bi] !== null;
      const lot = num(s.lot, "count", `${w}.lot`, nonNegInt);
      const rop = num(s.reorderPoint, "count", `${w}.reorderPoint`, nonNegInt);
      def.batch = inSets ? setsToItems(bi, lot, `${w}.lot`) : lot;
      def.reorderPoint = inSets ? setsToItems(bi, rop, `${w}.reorderPoint`) : rop;
      def.delayMs = Math.round(num(s.deliveryDelay, "time", `${w}.deliveryDelay`, nonNeg) * 1000);
    } else {
      for (const k of ["lot", "reorderPoint", "deliveryDelay"]) if (s[k] !== undefined) err(`${w}.${k}: only for kind "reorder"`);
      def.intervalMs = Math.round(num(s.interval, "time", `${w}.interval`, positive) * 1000);
      def.batch = num(s.batch, "count", `${w}.batch`, nonNegInt);
    }
    supplies.push(def);
  });

  // ---- worker pools (reserve labour, not assigned to the line, not paid in the line's labour)
  const pools: PoolDef[] = [];
  arr(scn.workerPools, "workerPools", false).forEach((p, i) => {
    const w = `workerPools[${i}]`;
    if (!isObj(p)) return err(`${w}: expected an object`);
    const pid = str(p.id, `${w}.id`);
    claim(pid, w);
    pools.push({ id: pid, size: num(p.size, "count", `${w}.size`, nonNegInt) });
  });

  // ---- milestones (sim v0.6): stages of completeness, each reached when an operation ends
  let milestones: { id: string; op: string }[] | undefined;
  if (scn.milestones !== undefined) {
    milestones = [];
    arr(scn.milestones, "milestones").forEach((x, i) => {
      const w = `milestones[${i}]`;
      if (!isObj(x)) return err(`${w}: expected {"id": name, "op": operation id}`);
      const mid = str(x.id, `${w}.id`), op = str(x.op, `${w}.op`);
      if (milestones!.some((y) => y.id === mid)) err(`${w}.id: duplicate milestone "${mid}"`);
      if (milestones!.some((y) => y.op === op)) err(`${w}.op: operation "${op}" already ends another milestone`);
      if (op && !stations.some((d) => d.ops.includes(op))) err(`${w}.op: no station does operation "${op}"`);
      milestones!.push({ id: mid, op });
    });
  }

  for (const k of Object.keys(badRef)) if (badRef[k].n > 1) errors[badRef[k].at] += ` [referenced in ${badRef[k].n} places]`;
  if (errors.length > 0) throw new LoadError(id, errors);

  return {
    id, line, state, unitKind,
    shiftMs: Math.round(shiftS * 1000),
    shiftStartClockMs: startClockS === null ? null : Math.round(startClockS * 1000),
    perf: { pace, spread, allowance },
    ops, stations, transports, buffers, supplies, pools,
    boundary: { start: "line.enter", end: "line.exit" },
    paramRefs: used,
    ...(milestones ? { milestones } : {}),
  };
}
