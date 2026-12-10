// Attribution of the numbers in the world layout files (world/layout/*.json). Scorer v0.5 (QA round
// 06 N7, N9.6): reported over ONE fixed denominator (every numeric leaf of the files), as three
// shares that add up to 1: attributed to a source, estimate, unattributed. Adding unattributed
// numbers can only raise the unattributed share; the "not sourced" figure (estimate + unattributed)
// can only rise with them. Unattributed numbers are also a failure line of check 7 (see
// check7_sourcing.ts, LAYOUT_UNATTRIBUTED_MAX).
//
// How a number is attributed (docs/interfaces/scorer.md, "Layout attribution"; world_scene.md):
//   - an object with "source" covers every number inside it, unless a nested object names its own;
//   - an object with "src": "#<key>" (an entry of the file's "provenance" block) or
//     "src": {"source": ...} does the same;
//   - a sibling "<key>_src": {"source": ...} covers the value at "<key>";
//   - v0.5, per-item photo provenance: an object carrying "photo" (one or more photo ids, every one
//     a "### Rnnn" entry of docs/reference/photo_index.md), "confidence" (text) and reasoning,
//     either its own non-empty "why" or a "group" naming an entry of the file's top-level "groups"
//     whose "why" is non-empty, covers the numbers inside it as an ESTIMATE (a position or size
//     judged from a photograph is an estimate with a photographic basis, never a sourced value).
// The attribution text is read as:
//   - "estimate..." or "derived..." -> estimate (derived: computed from other values, e.g. counts);
//   - one or more source ids (S###, separated by "," "+" ";" or "/") that ALL resolve in
//     docs/sources.md -> sourced;
//   - anything else (an unknown or unresolved id, free text) -> unattributed, listed as unresolved.
// Parameter references ({"param": id}) carry no number here; they are covered by check 7.

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export interface LayoutShare {
  file: string;
  numbers: number;
  sourced: number;
  /** Includes photoEstimate. */
  estimate: number;
  /** Numbers attributed only by per-item photo provenance (counted in estimate). */
  photoEstimate: number;
  unattributed: number;
  /** Numbers whose attribution names something that does not resolve (counted in unattributed). */
  unresolved: number;
  sourcedShare: number | null;
  /** estimate / numbers (fixed denominator). */
  estimateShare: number | null;
  unattributedShare: number | null;
  /** (estimate + unattributed) / numbers: cannot improve when unattributed numbers are added. */
  notSourcedShare: number | null;
  /** First unattributed paths (JSONPath-like), for the failure line. */
  unattributedPaths: string[];
}

export interface AttributionContext {
  /** Source ids known in docs/sources.md; undefined = any non-estimate text counts as a source (unit tests of the walk only). */
  sourceIds?: string[];
  /** Photo ids of docs/reference/photo_index.md; undefined = no photo id resolves. */
  photoIds?: string[];
}

type Attr = "estimate" | "sourced" | "unattributed" | "unresolved" | "photo";
const PATHS_KEPT = 12;

export function classifyText(src: unknown, ctx: AttributionContext): Attr | null {
  if (typeof src !== "string" || src.trim().length === 0) return null;
  const s = src.trim();
  if (/^(estimate|derived)\b/i.test(s)) return "estimate";
  if (!ctx.sourceIds) return "sourced";
  const parts = s.split(/\s*[,+;/]\s*/).filter(Boolean);
  return parts.length > 0 && parts.every((p) => /^S\d{3}$/.test(p) && ctx.sourceIds!.includes(p)) ? "sourced" : "unresolved";
}

export function layoutShareOf(json: unknown, file: string, ctx: AttributionContext = {}): LayoutShare {
  const root = (json && typeof json === "object" ? json : {}) as Record<string, unknown>;
  const prov = root.provenance as Record<string, { source?: unknown }> | undefined;
  const groups = new Map<string, Record<string, unknown>>();
  if (Array.isArray(root.groups)) for (const g of root.groups as Record<string, unknown>[]) if (g && typeof g.id === "string") groups.set(g.id, g);
  const photoOk = (p: unknown) => {
    const ids = Array.isArray(p) ? p : typeof p === "string" ? [p] : [];
    return ids.length > 0 && ids.every((x) => typeof x === "string" && (ctx.photoIds ?? []).includes(x));
  };
  const hasWhy = (o: Record<string, unknown>) => typeof o.why === "string" && o.why.trim().length > 0;
  const ownAttr = (o: Record<string, unknown>): Attr | null => {
    if ("source" in o) return classifyText(o.source, ctx) ?? "unresolved";
    const src = o.src;
    if (typeof src === "string" && src.startsWith("#")) return classifyText(prov?.[src.slice(1)]?.source, ctx) ?? "unresolved";
    if (src && typeof src === "object") return classifyText((src as { source?: unknown }).source, ctx) ?? "unresolved";
    // v0.5 per-item photo provenance (read as an estimate)
    if ("photo" in o && photoOk(o.photo) && typeof o.confidence === "string" && o.confidence.trim()) {
      const g = typeof o.group === "string" ? groups.get(o.group) : undefined;
      if (hasWhy(o) || (g && hasWhy(g))) return "photo";
    }
    return null;
  };
  const r: LayoutShare = { file, numbers: 0, sourced: 0, estimate: 0, photoEstimate: 0, unattributed: 0, unresolved: 0, sourcedShare: null, estimateShare: null, unattributedShare: null, notSourcedShare: null, unattributedPaths: [] };
  const walk = (v: unknown, attr: Attr, path: string): void => {
    if (typeof v === "number") {
      r.numbers++;
      if (attr === "sourced") r.sourced++;
      else if (attr === "estimate") r.estimate++;
      else if (attr === "photo") (r.estimate++, r.photoEstimate++);
      else {
        r.unattributed++;
        if (attr === "unresolved") r.unresolved++;
        if (r.unattributedPaths.length < PATHS_KEPT) r.unattributedPaths.push(`${file} ${path}${attr === "unresolved" ? " (attribution does not resolve)" : ""}`);
      }
      return;
    }
    if (Array.isArray(v)) return v.forEach((x, i) => walk(x, attr, `${path}[${i}]`));
    if (!v || typeof v !== "object") return;
    const o = v as Record<string, unknown>;
    const here = ownAttr(o) ?? attr;
    for (const k of Object.keys(o)) {
      if (k === "provenance" && o === json) continue; // the attribution records themselves
      const sib = o[`${k}_src`];
      const a = sib && typeof sib === "object" ? classifyText((sib as { source?: unknown }).source, ctx) ?? "unresolved" : here;
      walk(o[k], a, `${path}.${k}`);
    }
  };
  walk(json, "unattributed", "$");
  return withShares(r);
}

function withShares(r: LayoutShare): LayoutShare {
  const n = r.numbers;
  r.sourcedShare = n > 0 ? r.sourced / n : null;
  r.estimateShare = n > 0 ? r.estimate / n : null;
  r.unattributedShare = n > 0 ? r.unattributed / n : null;
  r.notSourcedShare = n > 0 ? (r.estimate + r.unattributed) / n : null;
  return r;
}

/** Photo ids of docs/reference/photo_index.md ("### R001 ..." headings). */
export function photoIdsOf(root: string): string[] {
  const p = join(root, "docs", "reference", "photo_index.md");
  if (!existsSync(p)) return [];
  return [...readFileSync(p, "utf8").matchAll(/^###\s+(R\d{3})\b/gm)].map((m) => m[1]);
}

export function layoutShares(dir: string, ctx: AttributionContext = {}): { files: LayoutShare[]; total: LayoutShare } {
  const files: LayoutShare[] = [];
  if (existsSync(dir)) {
    for (const f of readdirSync(dir).filter((x) => x.endsWith(".json")).sort()) {
      try {
        files.push(layoutShareOf(JSON.parse(readFileSync(join(dir, f), "utf8")), f, ctx));
      } catch {
        files.push(withShares({ file: `${f} (does not parse)`, numbers: 0, sourced: 0, estimate: 0, photoEstimate: 0, unattributed: 0, unresolved: 0, sourcedShare: null, estimateShare: null, unattributedShare: null, notSourcedShare: null, unattributedPaths: [] }));
      }
    }
  }
  const total: LayoutShare = { file: "all", numbers: 0, sourced: 0, estimate: 0, photoEstimate: 0, unattributed: 0, unresolved: 0, sourcedShare: null, estimateShare: null, unattributedShare: null, notSourcedShare: null, unattributedPaths: [] };
  for (const x of files) {
    total.numbers += x.numbers;
    total.sourced += x.sourced;
    total.estimate += x.estimate;
    total.photoEstimate += x.photoEstimate;
    total.unattributed += x.unattributed;
    total.unresolved += x.unresolved;
    for (const p of x.unattributedPaths) if (total.unattributedPaths.length < PATHS_KEPT) total.unattributedPaths.push(p);
  }
  return { files, total: withShares(total) };
}
