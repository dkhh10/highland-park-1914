// Share of estimated values in the world layout files (world/layout/*.json), information only.
// The layout files attribute their numbers in three ways (docs/interfaces/world_scene.md):
//   - an object with "source" ("estimate" or a source id such as "S106") covers every number
//     inside it, unless a nested object names its own;
//   - an object with "src": "#<key>" (an entry of the file's "provenance" block) or
//     "src": {"source": ...} does the same;
//   - a sibling "<key>_src": {"source": ...} covers the value at "<key>".
// Each numeric leaf is counted under the nearest attribution: estimate, sourced, or unattributed.
// Parameter references ({"param": id}) carry no number here; they are covered by check 7.

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export interface LayoutShare {
  file: string;
  numbers: number;
  estimate: number;
  sourced: number;
  unattributed: number;
  estimateShare: number | null; // estimate / numbers
}

type Attr = "estimate" | "sourced" | "unattributed";

function classify(src: unknown): Attr | null {
  if (typeof src !== "string" || src.length === 0) return null;
  if (/^estimate/i.test(src.trim())) return "estimate";
  return "sourced";
}

export function layoutShareOf(json: unknown, file: string): LayoutShare {
  const prov = (json && typeof json === "object" ? (json as Record<string, unknown>).provenance : undefined) as Record<string, { source?: unknown }> | undefined;
  const ownAttr = (o: Record<string, unknown>): Attr | null => {
    if ("source" in o) return classify(o.source);
    const src = o.src;
    if (typeof src === "string" && src.startsWith("#")) return classify(prov?.[src.slice(1)]?.source);
    if (src && typeof src === "object") return classify((src as { source?: unknown }).source);
    return null;
  };
  const r: LayoutShare = { file, numbers: 0, estimate: 0, sourced: 0, unattributed: 0, estimateShare: null };
  const walk = (v: unknown, attr: Attr, key: string | null): void => {
    if (typeof v === "number") {
      r.numbers++;
      r[attr]++;
      return;
    }
    if (Array.isArray(v)) return v.forEach((x) => walk(x, attr, key));
    if (!v || typeof v !== "object") return;
    const o = v as Record<string, unknown>;
    const here = ownAttr(o) ?? attr;
    for (const k of Object.keys(o)) {
      if (k === "provenance" && o === json) continue; // the attribution records themselves
      const sib = o[`${k}_src`];
      const a = sib && typeof sib === "object" ? classify((sib as { source?: unknown }).source) ?? here : here;
      walk(o[k], a, k);
    }
  };
  walk(json, "unattributed", null);
  r.estimateShare = r.numbers > 0 ? r.estimate / r.numbers : null;
  return r;
}

export function layoutShares(dir: string): { files: LayoutShare[]; total: LayoutShare } {
  const files: LayoutShare[] = [];
  if (existsSync(dir)) {
    for (const f of readdirSync(dir).filter((x) => x.endsWith(".json")).sort()) {
      try {
        files.push(layoutShareOf(JSON.parse(readFileSync(join(dir, f), "utf8")), f));
      } catch {
        files.push({ file: `${f} (does not parse)`, numbers: 0, estimate: 0, sourced: 0, unattributed: 0, estimateShare: null });
      }
    }
  }
  const total: LayoutShare = { file: "all", numbers: 0, estimate: 0, sourced: 0, unattributed: 0, estimateShare: null };
  for (const x of files) {
    total.numbers += x.numbers;
    total.estimate += x.estimate;
    total.sourced += x.sourced;
    total.unattributed += x.unattributed;
  }
  total.estimateShare = total.numbers > 0 ? total.estimate / total.numbers : null;
  return { files, total };
}
