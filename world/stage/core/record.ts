// The worker values of the chassis model of record (D010 d, D013 F5, D253): fixed before any chassis run, the set
// that sim/node/predict_chassis.ts applies as "d013". What was fitted on the magneto line (CAL-08) stays there.
import type { ParamTable } from "../../../sim/src/index";

export const RECORD: Readonly<Record<string, { value: number; source: string; notes: string }>> = {
  "worker.both.pace.factor": { value: 1.0, source: "D013", notes: "the times of the tables are what men took" },
  "worker.both.variability.spread": { value: 0.49, source: "D013", notes: "coefficient of variation 0.20 of an operation's time" },
  "worker.both.allowance.share": { value: 0.083, source: "S155", notes: "rest and personal needs: 9 % of basic time" },
};

/** The tables with the values of record in place of the fitted ones; the tables given stay as they are. */
export function ofRecord<T extends ParamTable>(tables: readonly T[]): T[] {
  let hit = 0;
  const out = tables.map((t) => ({ ...t, params: (t.params ?? []).map((p) => {
    const r = RECORD[p.id];
    if (!r) return p;
    hit++;
    return { ...p, value: r.value, kind: "estimate" as const, source: r.source, locator: "docs/decisions.md D253", notes: r.notes };
  }) }));
  if (hit !== Object.keys(RECORD).length) throw new Error(`worker values of record: ${hit} of ${Object.keys(RECORD).length} found in the tables`);
  return out;
}
