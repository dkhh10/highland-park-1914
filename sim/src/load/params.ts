// Parameter tables (docs/interfaces/params_schema.md), indexed by id.
// Operation fields are addressable as "<op_id>.time_s" and "<op_id>.workers".

// "fitted" (schema v0.2, D007 d): only in worker_performance.json, only written by scorer/calibrate.ts.
export type ParamKind = "sourced" | "derived" | "estimate" | "gap" | "fitted";

export interface ParamEntry {
  id: string;
  value: unknown;
  unit: string;
  kind: ParamKind;
  source: string | null;
  locator?: string;
  quote?: string;
  confidence?: string | null;
  notes?: string;
  [k: string]: unknown;
}

export interface OpField {
  value: unknown;
  kind: ParamKind;
  source: string | null;
  [k: string]: unknown;
}

export interface OperationEntry {
  op_id: string;
  seq: number;
  name: string;
  workers?: OpField;
  time_s?: OpField;
  parts_in?: string[];
  [k: string]: unknown;
}

export interface ParamTable {
  schema: string;
  line: string;
  state: string;
  params: ParamEntry[];
  operations?: OperationEntry[];
  gaps?: string[];
  /** File name the table was read from; set by the caller, used in error messages. */
  file?: string;
  [k: string]: unknown;
}

export interface IndexedParam {
  id: string;
  value: unknown;
  unit: string;
  kind: ParamKind;
  source: string | null;
  file: string;
}

const KINDS: ParamKind[] = ["sourced", "derived", "estimate", "gap", "fitted"];
export const PARAM_SCHEMAS = ["params/0.1", "params/0.2"];

/** Builds the id index; returns errors instead of throwing so all problems are listed. */
export function indexTables(tables: ParamTable[]): { index: Record<string, IndexedParam>; errors: string[] } {
  const index: Record<string, IndexedParam> = {};
  const errors: string[] = [];
  const add = (p: IndexedParam) => {
    if (Object.prototype.hasOwnProperty.call(index, p.id)) {
      errors.push(`duplicate parameter id "${p.id}" in ${p.file} and ${index[p.id].file}`);
      return;
    }
    if (!KINDS.includes(p.kind)) errors.push(`parameter "${p.id}" in ${p.file}: unknown kind "${String(p.kind)}"`);
    index[p.id] = p;
  };
  for (const t of tables) {
    const file = t.file ?? `${t.line}_${t.state}`;
    if (!PARAM_SCHEMAS.includes(t.schema)) errors.push(`${file}: schema must be one of ${PARAM_SCHEMAS.join(", ")}, got "${String(t.schema)}"`);
    if (!Array.isArray(t.params)) {
      errors.push(`${file}: "params" must be an array`);
      continue;
    }
    for (const p of t.params) {
      if (p.kind === "fitted" && t.line !== "worker") errors.push(`${file}: "${p.id}" is kind "fitted", allowed only in the worker table, line "worker" (D007 d)`);
      add({ id: p.id, value: p.value, unit: p.unit, kind: p.kind, source: p.source ?? null, file });
    }
    for (const op of t.operations ?? []) {
      if (op.time_s) add({ id: `${op.op_id}.time_s`, value: op.time_s.value, unit: "s", kind: op.time_s.kind, source: op.time_s.source ?? null, file });
      if (op.workers) add({ id: `${op.op_id}.workers`, value: op.workers.value, unit: "men", kind: op.workers.kind, source: op.workers.source ?? null, file });
    }
  }
  return { index, errors };
}
