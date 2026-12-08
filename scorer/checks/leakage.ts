// Leakage scan (part of check 7, reported on its own line). Greps sim/, ui/, world/ for target
// values, headline output figures, KPI-like keys in config, and imports of scorer files.
// Parameters of kind "fitted" (D004 d, D007 d) are the one declared exception: in
// sim/params/worker_performance.json, with source "CAL-<NN>", they are listed as
// "calibrated on slice 1 (allowed, D004 d)" (and any pattern hit inside such an entry is moved
// to that list); a fitted value anywhere else, or without a CAL-<NN> source, is a hit.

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
  line: number;
  kind: "value" | "text" | "config_key" | "import" | "fitted";
  pattern: string;
  excerpt: string;
}

const TEXT_EXT = [".ts", ".js", ".mjs", ".cjs", ".json", ".md", ".txt", ".html", ".css", ".glsl", ".wgsl"];

function walk(dir: string, out: string[]): void {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir).sort()) {
    if (name === "node_modules" || name === ".git" || name === "dist") continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (TEXT_EXT.some((e) => name.endsWith(e))) out.push(p);
  }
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

export function leakageScan(root: string, pat: LeakagePatterns, targetValues: number[]): { hits: LeakHit[]; filesScanned: number; valuePatterns: string[]; calibrated: CalibratedEntry[] } {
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
  const hits: LeakHit[] = [];
  const calibrated: CalibratedEntry[] = [];
  for (const f of files) {
    const rel = relative(root, f);
    const text = readFileSync(f, "utf8");
    const lines = text.split("\n");
    const fileHits: LeakHit[] = [];
    lines.forEach((ln, i) => {
      for (const c of checks) {
        if (c.re.test(ln)) fileHits.push({ file: rel, line: i + 1, kind: c.kind, pattern: c.pattern, excerpt: ln.trim().slice(0, 160) });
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
        if (why) fileHits.push({ file: rel, line: span[0], kind: "fitted", pattern: why, excerpt: `${String(p.id)} = ${JSON.stringify(p.value)}` });
        else fittedHere.push({ file: rel, id: String(p.id), value: p.value, source: p.source, label: CALIBRATED_LABEL, lines: span, allowedHits: [] });
      }
    }
    for (const h of fileHits) {
      const owner = fittedHere.find((e) => h.kind !== "fitted" && h.line >= e.lines[0] && h.line <= e.lines[1]);
      if (owner) owner.allowedHits.push(h);
      else hits.push(h);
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
      for (const h of kh) hits.push({ file: rel, line: 0, kind: "config_key", pattern: h.re, excerpt: h.path });
    }
  }
  return { hits, filesScanned: files.length, valuePatterns: valuePats, calibrated };
}
