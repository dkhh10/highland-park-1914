// Read-only index of the parameter tables for the inspector and the world binding. The values
// are the sim's inputs, shown with their kind and source; the UI never derives KPIs from them.

import type { ParamTable } from "../../../sim/src/index";

export type ParamKind = "sourced" | "derived" | "estimate" | "gap" | "fitted";

export interface ParamRecord {
  id: string;
  name?: string;
  value: unknown;
  unit: string;
  kind: ParamKind;
  source: string | null;
  locator: string | null;
  quote: string | null;
  confidence: string | null;
  notes: string | null;
  file: string;
}

export interface OperationRecord {
  id: string;
  name: string;
  description: string | null;
  station: string | null;
  time: ParamRecord | null;
  workers: ParamRecord | null;
  file: string;
}

function str(v: unknown): string | null {
  return typeof v === "string" && v.length > 0 ? v : null;
}

export class ParamIndex {
  readonly params: Record<string, ParamRecord> = {};
  readonly ops: Record<string, OperationRecord> = {};

  constructor(tables: Record<string, ParamTable>) {
    for (const [file, t] of Object.entries(tables)) {
      for (const p of t.params ?? []) {
        this.params[p.id] = {
          id: p.id, value: p.value, unit: p.unit, kind: p.kind as ParamKind, source: p.source ?? null,
          locator: str(p.locator), quote: str(p.quote), confidence: str(p.confidence), notes: str(p.notes), file,
        };
      }
      for (const o of t.operations ?? []) {
        const field = (k: "time_s" | "workers", unit: string): ParamRecord | null => {
          const f = o[k] as Record<string, unknown> | undefined;
          if (!f) return null;
          return {
            id: `${o.op_id}.${k}`, value: f.value, unit, kind: f.kind as ParamKind, source: (f.source as string) ?? null,
            locator: str(f.locator), quote: str(f.quote), confidence: str(f.confidence), notes: str(f.notes), file,
          };
        };
        this.ops[o.op_id] = {
          id: o.op_id, name: o.name, description: str(o.description), station: str(o.station),
          time: field("time_s", "s"), workers: field("workers", "men"), file,
        };
      }
    }
  }

  /** A parameter by id; "<op_id>.time_s" and "<op_id>.workers" also address operation fields. */
  get(id: string): ParamRecord | null {
    if (this.params[id]) return this.params[id];
    const m = /^(.*)\.(time_s|workers)$/.exec(id);
    const o = m ? this.ops[m[1]] : undefined;
    if (o) return m![2] === "time_s" ? o.time : o.workers;
    return null;
  }

  /** Operation record: an operations[] entry, or a bare "<op>.time_s" parameter (sim_api §2). */
  op(id: string): OperationRecord | null {
    const o = this.opOwn(id);
    if (!o || o.workers) return o;
    // sim_api v0.6 known gap: the chassis estimate operations "<line>.opNN.work" carry the time only;
    // their crew is the historian's "<line>.opNN.workers" (State B) or "chassis.A.gang.opNN.men_aug1913"
    // (State A estimates). Shown with the operation, under its own id and source.
    const crew = crewParamFor(id);
    const w = crew ? this.get(crew) : null;
    return w ? { ...o, workers: w, description: o.description ?? this.ops[crew!.replace(/\.workers$/, "")]?.description ?? null } : o;
  }

  private opOwn(id: string): OperationRecord | null {
    if (this.ops[id]) return this.ops[id];
    const t = this.params[`${id}.time_s`];
    if (t) return { id, name: t.name ?? id, description: t.notes, station: null, time: t, workers: this.params[`${id}.workers`] ?? null, file: t.file };
    return null;
  }

  /** A length parameter in metres, or null if absent or not a length. */
  lengthM(id: string): number | null {
    const p = this.params[id];
    if (!p || typeof p.value !== "number") return null;
    const f = LENGTH[p.unit];
    return f === undefined ? null : p.value * f;
  }
}

const LENGTH: Record<string, number> = { m: 1, mm: 0.001, cm: 0.01, in: 0.0254, ft: 0.3048 };

/**
 * Crew parameter of a chassis estimate operation (sim_api v0.6, "Inspector data"): State B
 * "chassis.B.opNN.work" -> "chassis.B.opNN.workers" (historian, chassis_B.json); State A
 * "chassis.A.opNN.work" -> "chassis.A.gang.opNN.men_aug1913" (chassis_estimates.json). null for
 * every other operation (the magneto operations name their crew themselves).
 */
export function crewParamFor(opId: string): string | null {
  const b = /^chassis\.B\.(op[0-9_]+)\.work$/.exec(opId);
  if (b) return `chassis.B.${b[1]}.workers`;
  const a = /^chassis\.A\.(op[0-9_]+)\.work$/.exec(opId);
  if (a) return `chassis.A.gang.${a[1]}.men_aug1913`;
  return null;
}
