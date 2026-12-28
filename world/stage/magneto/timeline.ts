// What the magneto simulation does in one stretch of the line, written down for the picture: which man works at which wheel from when to
// when, and where every wheel is. Nothing here decides a time; it only reads the simulation (sim/), the same one the scorer runs.
import { createSim, warmupMs, type ParamTable } from "../../../sim/src/index";

export interface Op { unit: number; /** Operations joined at this station, as the simulation names them. */ id: string; push: boolean; start: number; end: number }
/** A hand slide: place 2k = in work at the k-th station of the stretch, 2k + 1 = waiting behind it. */
export interface Step { unit: number; place: number; t: number }
export interface Track { state: "A" | "B"; /** Seconds the record covers, from the end of the warm-up. */ seconds: number; stations: string[]; side: number[]; ops: Op[][]; steps: Step[]; /** Paced chain: metres along the line at t = 0 per wheel (its place goes on with `speed`). */ chain: Map<number, number>; speed: number; pitch: number }

/** Which side of the line each man works on, from the simulation's own table (1914 only). */
function sides(tables: ParamTable[]): number[] | null { for (const t of tables) for (const p of t.params ?? []) if (/B\.stations\.side_14$/.test(p.id) && Array.isArray(p.value)) return p.value as number[]; return null; }
const TICK = 20;   // ms between two looks at the simulation; the times of the operations are exact, a wheel's change of place is found to this
export function record(state: "A" | "B", scenario: unknown, tables: ParamTable[], first: number, count: number, seconds: number, seed = 1): Track {
  const sim = createSim(scenario, tables, { seed }), zero = warmupMs(sim.shiftMs); sim.step(zero);
  const L = sim.layout(), all = L.stations.map((s) => s.id), stations = all.slice(first, first + count), line = L.transports[0].id;
  const out: Track = { state, seconds, stations, side: stations.map((s) => sides(tables)?.[all.indexOf(s)] ?? 2), ops: stations.map(() => []), steps: [], chain: new Map(), speed: 0, pitch: 0 }, last = new Map<number, number>();
  for (let t = 0; t <= seconds * 1000; t += TICK) {
    sim.step(zero + t); const v = sim.view();
    v.stations.forEach((s) => {
      const k = stations.indexOf(s.id); if (k < 0) return; const op = s.op ?? v.workers.find((w) => w.id === s.workers[0])?.op, unit = s.unit ?? v.workers.find((w) => w.id === s.workers[0])?.unit; if (!op || unit == null) return;
      const list = out.ops[k], start = (op.startT - zero) / 1000; if (!list.length || list[list.length - 1].start !== start || list[list.length - 1].id !== op.id) list.push({ unit, id: op.id, push: /push/.test(op.id), start, end: (op.endT - zero) / 1000 });
    });
    if (state === "A") {
      const put = (unit: number, place: number): void => { if (last.get(unit) !== place) { last.set(unit, place); out.steps.push({ unit, place, t: t / 1000 }); } };
      for (const u of v.units) if (u.place.kind === "station") { const k = stations.indexOf(u.place.station); if (k >= 0) put(u.id, 2 * k); else if (last.has(u.id)) put(u.id, 2 * (all.indexOf(u.place.station) - first)); }
      L.buffers.forEach((b) => { const k = b.between ? stations.indexOf(b.between[0]) : -1, m = b.between ? stations.indexOf(b.between[1]) : -1; if (k < 0 && m < 0) return; for (const u of v.buffers.find((x) => x.id === b.id)?.units ?? []) put(u, k >= 0 ? 2 * k + 1 : 2 * m - 1); });
    } else {
      const T = v.transports.find((x) => x.id === line)!; out.speed = T.speedMps ?? 0; for (const u of v.units) if (u.place.kind === "transport") out.chain.set(u.id, u.place.distanceM - (out.speed * t) / 1000);
    }
  }
  return out;
}
