// Leakage scan (part of check 7, reported on its own line). Greps the scan directories of
// scorer/leakage_patterns.json (sim/, ui/, world/, assets/) for target values, headline output
// figures, KPI-like keys in config, and imports of scorer files. Binary glTF (.glb): only the
// JSON chunk is scanned (scene names, extras, metadata); .gltf is scanned as text.
// Reviewed exceptions live in scorer/leakage_allow.json: every entry names the file, a JSON path
// or a line pattern, the matched value and the reason; allowlisted hits are reported every
// round, and an entry that matches no hit (stale) fails the scan.
// Parameters of kind "fitted" (D004 d, D007 d) are the one declared exception: in
// sim/params/worker_performance.json, with source "CAL-<NN>", they are listed as
// "calibrated on slice 1 (allowed, D004 d)" (and any pattern hit inside such an entry is moved
// to that list); a fitted value anywhere else, or without a CAL-<NN> source, is a hit.
// A .glb that uses a glTF extension outside GLB_STRUCTURAL_EXTENSIONS is a hit (QA round 04, C4):
// the JSON-chunk scan reads strings and extras only, so authored numbers must not hide in
// extension objects; a new extension is reviewed and added to the list, never allowlisted.

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

export interface LeakagePatterns {
  schema: string;
  scanDirs: string[];
  textPatterns: string[];
  configKeyPatterns: string[];
  forbiddenImports: string[];
  forbiddenText: string[];
}

export interface LeakHit {
  file: string;
  line: number; // 1-based; for a .glb, the line within its JSON chunk; 0 for a config key
  kind: "value" | "text" | "config_key" | "import" | "fitted" | "glb_extension";
  pattern: string;
  excerpt: string;
}

export interface AllowedHit {
  hit: LeakHit;
  entry: number; // index in the allowlist
  reason: string;
}

export interface LeakageResult {
  hits: LeakHit[]; // not allowlisted: each one fails the scan
  filesScanned: number;
  valuePatterns: string[];
  calibrated: CalibratedEntry[];
  allowed: AllowedHit[];
  stale: { entry: number; allow: AllowEntry }[];
  allowErrors: string[];
  pass: boolean;
}

const TEXT_EXT = [".ts", ".tsx", ".js", ".mjs", ".cjs", ".json", ".gltf", ".md", ".txt", ".html", ".css", ".glsl", ".wgsl"];
const GLB_EXT = ".glb";

function walk(dir: string, out: string[]): void {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir).sort()) {
    if (name === "node_modules" || name === ".git" || name === "dist") continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (TEXT_EXT.some((e) => name.endsWith(e)) || name.endsWith(GLB_EXT)) out.push(p);
  }
}

/**
 * glTF extensions whose JSON objects hold only container structure (buffer-view and accessor
 * references, byte layout, compression modes), never authored values. Any other extension in a
 * .glb fails the leakage scan until it is reviewed and added here.
 */
export const GLB_STRUCTURAL_EXTENSIONS = [
  "EXT_meshopt_compression", "KHR_mesh_quantization", "KHR_draco_mesh_compression", "EXT_mesh_gpu_instancing",
  "KHR_texture_basisu", "EXT_texture_webp", "EXT_texture_avif",
] as const;

/** Every extension a .glb names: extensionsUsed, extensionsRequired and the keys of every `extensions` object. */
export function glbExtensions(buf: Buffer): string[] | null {
  if (buf.length < 20 || buf.toString("latin1", 0, 4) !== "glTF") return null;
  const len = buf.readUInt32LE(12);
  if (buf.readUInt32LE(16) !== 0x4e4f534a || 20 + len > buf.length) return null;
  let doc: unknown;
  try { doc = JSON.parse(buf.toString("utf8", 20, 20 + len)); } catch { return null; }
  const out = new Set<string>();
  const d = doc as { extensionsUsed?: unknown; extensionsRequired?: unknown };
  for (const k of ["extensionsUsed", "extensionsRequired"] as const) if (Array.isArray(d[k])) for (const e of d[k] as unknown[]) out.add(String(e));
  const visit = (v: unknown): void => {
    if (Array.isArray(v)) v.forEach(visit);
    else if (v && typeof v === "object") {
      for (const [k, c] of Object.entries(v as Record<string, unknown>)) {
        if (k === "extras") continue;
        if (k === "extensions" && c && typeof c === "object" && !Array.isArray(c)) for (const e of Object.keys(c)) out.add(e);
        visit(c);
      }
    }
  };
  visit(doc);
  return [...out].sort();
}

/** The JSON chunk of a binary glTF (the first chunk, type "JSON"), or null if the file is not a valid GLB. */
export function glbJson(buf: Buffer): string | null {
  if (buf.length < 20 || buf.toString("latin1", 0, 4) !== "glTF") return null;
  const len = buf.readUInt32LE(12);
  const type = buf.readUInt32LE(16);
  if (type !== 0x4e4f534a || 20 + len > buf.length) return null;
  return glbContentText(buf.toString("utf8", 20, 20 + len));
}

/**
 * What is scanned of a .glb JSON chunk (lead ruling, 2026-12-09): every string value (names, uris,
 * generator, extension strings) and everything under any `extras` key, one item per line. The
 * structural numbers of the container (accessor counts, byte lengths and offsets, min/max bounds,
 * indices) are binary layout, not authored content, and are not scanned: an accessor with 1,188
 * vertices is not a KPI. Authored numbers belong in `extras`, the manifest or the layout files,
 * which are scanned in full.
 */
export function glbContentText(json: string): string | null {
  let doc: unknown;
  try { doc = JSON.parse(json); } catch { return null; }
  const out: string[] = [];
  const visit = (v: unknown, path: string): void => {
    if (typeof v === "string") out.push(JSON.stringify(v));
    else if (Array.isArray(v)) v.forEach((x, i) => visit(x, `${path}[${i}]`));
    else if (v && typeof v === "object") {
      for (const k of Object.keys(v as object).sort()) {
        const child = (v as Record<string, unknown>)[k];
        if (k === "extras") out.push(`extras ${JSON.stringify(child)}`);
        else visit(child, `${path}.${k}`);
      }
    }
  };
  visit(doc, "$");
  return out.join("\n");
}

/** A reviewed exception (scorer/leakage_allow.json). Exactly one of jsonPath and linePattern. */
export interface AllowEntry {
  file: string;
  jsonPath?: string;
  linePattern?: string;
  value: string;
  reason: string;
}

export interface Allowlist {
  schema: string;
  note?: string;
  entries: AllowEntry[];
}

/** Value at a simple JSON path such as $.a.b[2].c (undefined if absent). */
export function atJsonPath(root: unknown, path: string): unknown {
  if (!path.startsWith("$")) return undefined;
  let cur: unknown = root;
  for (const m of path.slice(1).matchAll(/\.([^.[\]]+)|\[(\d+)\]/g)) {
    if (cur === null || typeof cur !== "object") return undefined;
    cur = m[1] !== undefined ? (cur as Record<string, unknown>)[m[1]] : (cur as unknown[])[Number(m[2])];
  }
  return cur;
}

export function validateAllowlist(a: unknown): string[] {
  const errs: string[] = [];
  if (!a || typeof a !== "object" || (a as Allowlist).schema !== "leakage_allow/0.1" || !Array.isArray((a as Allowlist).entries)) {
    return ['scorer/leakage_allow.json: expected {"schema": "leakage_allow/0.1", "entries": [...]}'];
  }
  (a as Allowlist).entries.forEach((e, i) => {
    const w = `scorer/leakage_allow.json entries[${i}]`;
    if (!e || typeof e !== "object") return errs.push(`${w}: expected an object`);
    if (typeof e.file !== "string" || !e.file) errs.push(`${w}.file: required`);
    if (typeof e.value !== "string" || !e.value) errs.push(`${w}.value: required (the matched value or pattern, as the scan reports it)`);
    if (typeof e.reason !== "string" || e.reason.trim().length < 10) errs.push(`${w}.reason: a reviewed reason is required`);
    const hasPath = typeof e.jsonPath === "string" && e.jsonPath.length > 0, hasLine = typeof e.linePattern === "string" && e.linePattern.length > 0;
    if (hasPath === hasLine) errs.push(`${w}: give exactly one of jsonPath and linePattern`);
    if (hasLine) {
      try {
        new RegExp(e.linePattern as string);
      } catch {
        errs.push(`${w}.linePattern: not a valid regular expression`);
      }
    }
  });
  return errs;
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Regex for a literal pattern; digit edges get boundaries so "748" does not match "17480" or "7.48". */
export function literalRegex(p: string): RegExp {
  const pre = /^\d/.test(p) ? "(?<![\\d.,])" : "";
  const post = /\d$/.test(p) ? "(?![\\d]|[.,]\\d)" : "";
  return new RegExp(pre + escapeRe(p) + post, "i");
}

function withThousands(n: number): string {
  const [i, f] = String(n).split(".");
  const g = i.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return f ? `${g}.${f}` : g;
}

/** Text forms of a target value: "1188", "1,188", "13.17". */
export function valueForms(v: number): string[] {
  const forms = [String(v)];
  if (Math.abs(v) >= 1000) forms.push(withThousands(v));
  return [...new Set(forms)];
}

function keyHits(v: unknown, path: string, res: RegExp[], out: { path: string; key: string; re: string }[]): void {
  if (Array.isArray(v)) v.forEach((x, i) => keyHits(x, `${path}[${i}]`, res, out));
  else if (v && typeof v === "object") {
    for (const k of Object.keys(v)) {
      for (const re of res) if (re.test(k)) out.push({ path: `${path}.${k}`, key: k, re: re.source });
      keyHits((v as Record<string, unknown>)[k], `${path}.${k}`, res, out);
    }
  }
}

export const CALIBRATED_LABEL = "calibrated on slice 1 (allowed, D004 d)";
export const FITTED_FILE = join("sim", "params", "worker_performance.json");

export interface CalibratedEntry {
  file: string;
  id: string;
  value: unknown;
  source: unknown;
  label: string;
  lines: [number, number];
  allowedHits: LeakHit[];
}

/** 1-based line span of the JSON object holding `"id": "<id>"` (the writer's indent-2 layout). */
export function entryLines(lines: string[], id: string): [number, number] {
  const at = lines.findIndex((l) => l.includes(`"id": ${JSON.stringify(id)}`));
  if (at < 0) return [0, 0];
  const indent = (l: string) => l.length - l.trimStart().length;
  let a = at;
  while (a > 0 && !(lines[a].trim() === "{" && indent(lines[a]) < indent(lines[at]))) a--;
  let b = at;
  while (b < lines.length - 1 && !(/^},?$/.test(lines[b].trim()) && indent(lines[b]) === indent(lines[a]))) b++;
  return [a + 1, b + 1];
}

function excerptOf(line: string, re: RegExp): string {
  const t = line.trim();
  if (t.length <= 160) return t;
  const m = re.exec(line);
  const at = m ? m.index : 0;
  return (at > 60 ? "..." : "") + line.slice(Math.max(0, at - 60), at + 100).trim() + "...";
}

export function leakageScan(root: string, pat: LeakagePatterns, targetValues: number[], allow: Allowlist = { schema: "leakage_allow/0.1", entries: [] }): LeakageResult {
  const files: string[] = [];
  for (const d of pat.scanDirs) walk(join(root, d), files);
  const valuePats = [...new Set(targetValues.flatMap(valueForms))];
  const checks: { kind: LeakHit["kind"]; pattern: string; re: RegExp }[] = [
    ...valuePats.map((p) => ({ kind: "value" as const, pattern: p, re: literalRegex(p) })),
    ...pat.textPatterns.map((p) => ({ kind: "text" as const, pattern: p, re: literalRegex(p) })),
    ...pat.forbiddenImports.map((p) => ({ kind: "import" as const, pattern: p, re: new RegExp(`(?:\\bfrom|\\bimport|\\brequire)\\s*\\(?\\s*["'\`][^"'\`]*${escapeRe(p)}`, "i") })),
    ...pat.forbiddenText.map((p) => ({ kind: "text" as const, pattern: p, re: new RegExp(escapeRe(p), "i") })),
  ];
  const keyRes = pat.configKeyPatterns.map((p) => new RegExp(p, "i"));
  const allowErrors = validateAllowlist(allow);
  const entries = allowErrors.length ? [] : allow.entries;
  const used = new Array<boolean>(entries.length).fill(false);
  const allowed: AllowedHit[] = [];
  const hits: LeakHit[] = [];
  const calibrated: CalibratedEntry[] = [];
  const jsonCache: Record<string, unknown> = {};
  /** Index of the allowlist entry that covers hit h (line text `ln`, file JSON text `jt`), or -1. */
  const allowedBy = (h: LeakHit, ln: string, jt: string | null): number => {
    for (let k = 0; k < entries.length; k++) {
      const e = entries[k];
      if (e.file !== h.file || e.value !== h.pattern) continue;
      if (e.linePattern !== undefined && e.linePattern !== "") {
        if (new RegExp(e.linePattern).test(ln)) return k;
        continue;
      }
      if (h.kind === "config_key") {
        if (h.excerpt === e.jsonPath) return k;
        continue;
      }
      if (jt === null) continue;
      if (!(h.file in jsonCache)) {
        try {
          jsonCache[h.file] = JSON.parse(jt);
        } catch {
          jsonCache[h.file] = undefined;
        }
      }
      const v = atJsonPath(jsonCache[h.file], e.jsonPath as string);
      if (typeof v !== "string" && typeof v !== "number") continue;
      const lit = typeof v === "string" ? JSON.stringify(v).slice(1, -1) : String(v);
      if (literalRegex(h.pattern).test(String(v)) && ln.includes(lit)) return k;
    }
    return -1;
  };
  const settle = (h: LeakHit, ln: string, jt: string | null) => {
    const k = allowedBy(h, ln, jt);
    if (k < 0) return hits.push(h);
    used[k] = true;
    allowed.push({ hit: h, entry: k, reason: entries[k].reason });
  };
  for (const f of files) {
    const rel = relative(root, f);
    const glb = f.endsWith(GLB_EXT);
    const raw = glb ? readFileSync(f) : null;
    const text = raw ? glbJson(raw) : readFileSync(f, "utf8");
    if (text === null) {
      hits.push({ file: rel, line: 0, kind: "text", pattern: "(unreadable .glb)", excerpt: "not a binary glTF with a JSON chunk: cannot be scanned" });
      continue;
    }
    if (raw) {
      const known: readonly string[] = GLB_STRUCTURAL_EXTENSIONS;
      for (const e of glbExtensions(raw) ?? []) {
        if (!known.includes(e)) hits.push({ file: rel, line: 0, kind: "glb_extension", pattern: "(unknown glTF extension)", excerpt: `${e}: not a reviewed structural extension (scorer/checks/leakage.ts GLB_STRUCTURAL_EXTENSIONS); its values are not scanned` });
      }
    }
    const isJson = f.endsWith(".json") || f.endsWith(".gltf");
    const lines = text.split("\n");
    const fileHits: { h: LeakHit; ln: string }[] = [];
    lines.forEach((ln, i) => {
      for (const c of checks) {
        if (c.re.test(ln)) fileHits.push({ h: { file: rel, line: i + 1, kind: c.kind, pattern: c.pattern, excerpt: excerptOf(ln, c.re) }, ln });
      }
    });
    // fitted values: allowed only in the worker table with a CAL-<NN> source
    const fittedHere: CalibratedEntry[] = [];
    if (f.endsWith(".json") && rel.startsWith(join("sim", "params"))) {
      let tj: { line?: unknown; params?: { id?: unknown; kind?: unknown; value?: unknown; source?: unknown }[] } | null = null;
      try {
        tj = JSON.parse(text);
      } catch {
        tj = null;
      }
      for (const p of Array.isArray(tj?.params) ? tj!.params : []) {
        if (p.kind !== "fitted") continue;
        const span = entryLines(lines, String(p.id));
        const why = rel !== FITTED_FILE ? `fitted value outside ${FITTED_FILE}` : tj?.line !== "worker" ? "fitted value in a table that is not the worker table" : !/^CAL-\d+$/.test(String(p.source)) ? "fitted value without a CAL-<NN> source" : null;
        if (why) fileHits.push({ h: { file: rel, line: span[0], kind: "fitted", pattern: why, excerpt: `${String(p.id)} = ${JSON.stringify(p.value)}` }, ln: lines[span[0] - 1] ?? "" });
        else fittedHere.push({ file: rel, id: String(p.id), value: p.value, source: p.source, label: CALIBRATED_LABEL, lines: span, allowedHits: [] });
      }
    }
    for (const { h, ln } of fileHits) {
      const owner = fittedHere.find((e) => h.kind !== "fitted" && h.line >= e.lines[0] && h.line <= e.lines[1]);
      if (owner) owner.allowedHits.push(h);
      else if (h.kind === "fitted") hits.push(h); // a misplaced fitted value is never allowlisted
      else settle(h, ln, isJson ? text : null);
    }
    calibrated.push(...fittedHere);
    const isConfig = f.endsWith(".json") && (rel.startsWith(join("sim", "params")) || rel.startsWith(join("sim", "scenarios")));
    if (isConfig) {
      let json: unknown = null;
      try {
        json = JSON.parse(text);
      } catch {
        hits.push({ file: rel, line: 0, kind: "config_key", pattern: "(invalid JSON)", excerpt: "file does not parse" });
      }
      const kh: { path: string; key: string; re: string }[] = [];
      keyHits(json, "$", keyRes, kh);
      for (const h of kh) settle({ file: rel, line: 0, kind: "config_key", pattern: h.re, excerpt: h.path }, "", text);
    }
  }
  const stale = entries.map((allowEntry, entry) => ({ entry, allow: allowEntry })).filter((x) => !used[x.entry]);
  return { hits, filesScanned: files.length, valuePatterns: valuePats, calibrated, allowed, stale, allowErrors, pass: hits.length === 0 && stale.length === 0 && allowErrors.length === 0 };
}
