// Progress report generator. Reads the project's own records and writes one self-contained
// static page, docs/progress/index.html, plus small JPEG thumbnails in docs/progress/thumbs/.
//
//   npx tsx tools/progress_report.ts        (or: npm run report:progress)
//   options: --no-thumbs   skip thumbnail generation (uses existing thumbs or the full renders)
//
// Inputs (read only): docs/qa/round-NN.scores.json and round-NN.md, docs/progress/timeline.jsonl,
// docs/status.md, docs/decisions.md, docs/progress/report_data.json (editorial wording and
// grouping), renders/progress/** (images, for thumbnails). Never reads eval_private/ or
// docs/reference/. No network. Re-run after every snapshot and QA round; never hand-edit the
// output.
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = join(ROOT, "docs/progress");
const THUMB_DIR = join(OUT_DIR, "thumbs");

// ---------------------------------------------------------------------------------------------
// Types

export interface CheckScore {
  check: number;
  name: string;
  score: number | null;
  pass: boolean;
  status: string;
  reason: string | null;
  failures: string[];
}
export interface Round {
  round: number;
  file: string;
  date: string;
  commit: string;
  overall: number;
  scorerVersion: string | null;
  checks: CheckScore[];
  neutral: { average: number; minimum: number; wouldPass: boolean } | null;
  check1Minimum: number | null;
  plainFailures: string[];
}
export interface TimelineEntry {
  index: number;
  date: string;
  commit: string;
  label: string;
  note: string;
  images: string[];
  latestScores: string | null;
  backfilled: boolean;
  snapshot: number | null;
}
export interface Decision {
  id: string;
  num: number;
  date: string | null;
  title: string;
  who: string | null;
  line: number;
}
export interface StatusBlock {
  heading: string;
  date: string | null;
  body: string;
  line: number;
}
export interface CostEntry {
  block: string;
  blockDate: string | null;
  label: string;
  role: string;
  model: string;
  modelBasis: "stated" | "role file" | "unstated";
  low: number | null;
  high: number | null;
  basis: "logged" | "rough" | "missing";
  raw: string;
  excluded: string | null;
}
interface ReportData {
  project: { title: string; summary: string[]; summarySource: string };
  phases: {
    id: string;
    name: string;
    slice?: number;
    start: string;
    end: string | null;
    decisions: [string, string | null] | [];
    rounds: [number, number | null] | [];
    text: string;
    textSource: string;
  }[];
  slices: { id: number; name: string; role: string; status: string; phase?: string }[];
  slicesSource: string;
  views: { id: string; title: string; file: string }[];
  viewsNote: string;
  imageAllow: string;
  thumbs: { mediumWidth: number; mediumQuality: number; smallWidth: number; smallQuality: number; budgetBytes: number };
  workstreams: { name: string; match: string }[];
  workstreamFallback: string;
  featuredDecisions: string[];
  flagWithdrawn: string;
  flagShortfall: string;
  costExclusions: { block: string; label: string; reason: string }[];
  costExtra: { label: string; note: string; source: string }[];
  costNote: string;
  roundNotes: Record<string, string>;
  sanitize: { from: string; to: string }[];
}

// ---------------------------------------------------------------------------------------------
// Small helpers

const read = (rel: string): string => readFileSync(join(ROOT, rel), "utf8");
const DATE_RE = /(\d{4}-\d{2}-\d{2})/;

let SANITIZE: { from: string; to: string }[] = [];
/** Removes personal names and handles that must not appear on the page. */
export function clean(s: string): string {
  let out = s;
  for (const r of SANITIZE) out = out.split(r.from).join(r.to);
  return out;
}

const esc = (s: string): string =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Escapes, then renders inline `code` and **bold** from markdown. */
function md(s: string): string {
  return esc(clean(s))
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
}
const fmt1 = (n: number | null | undefined): string => (n == null || Number.isNaN(n) ? "n/a" : (Math.round(n * 10) / 10).toFixed(1));
const day = (iso: string): string => iso.slice(0, 10);
function fmtTokens(n: number | null): string {
  if (n == null) return "n/a";
  if (n === 0) return "0";
  if (n >= 1e6) return `${(Math.round(n / 1e5) / 10).toFixed(1)}M`;
  return `${Math.round(n / 1000)}k`;
}
const fmtRange = (lo: number | null, hi: number | null): string =>
  lo == null ? "n/a" : lo === hi ? fmtTokens(lo) : `${fmtTokens(lo)} to ${fmtTokens(hi)}`;

// ---------------------------------------------------------------------------------------------
// Parsers (exported for the test)

export function loadReportData(): ReportData {
  const data = JSON.parse(read("docs/progress/report_data.json")) as ReportData;
  SANITIZE = data.sanitize ?? [];
  return data;
}

/** Bullets under "## Failures in plain words" in a round's markdown. */
export function parseRoundFailures(mdText: string): string[] {
  const lines = mdText.split("\n");
  const start = lines.findIndex((l) => /^## Failures in plain words/.test(l));
  if (start < 0) return [];
  const out: string[] = [];
  for (let i = start + 1; i < lines.length; i++) {
    const l = lines[i];
    if (/^## |^---/.test(l)) break;
    if (l.startsWith("- ")) out.push(l.slice(2).trim());
  }
  return out;
}

export function loadRounds(): Round[] {
  const dir = join(ROOT, "docs/qa");
  const files = readdirSync(dir).filter((f) => /^round-\d+\.scores\.json$/.test(f)).sort();
  return files.map((f) => {
    const d = JSON.parse(readFileSync(join(dir, f), "utf8"));
    const mdFile = join(dir, f.replace(".scores.json", ".md"));
    const checks: CheckScore[] = (d.checks ?? []).map((c: any) => ({
      check: c.check,
      name: c.name,
      score: typeof c.score === "number" ? c.score : null,
      pass: !!c.pass,
      status: c.status ?? "scored",
      reason: typeof c.reason === "string" ? c.reason : null,
      failures: Array.isArray(c.failures) ? c.failures : [],
    }));
    const n = d.diagnostics?.neutralPace;
    const c1 = (d.checks ?? []).find((c: any) => c.check === 1);
    return {
      round: d.round,
      file: `docs/qa/${f}`,
      date: d.date,
      commit: String(d.commit ?? "").slice(0, 7),
      overall: d.overall,
      scorerVersion: d.scorerVersion ?? d.schema ?? null,
      checks,
      neutral: n && typeof n.average === "number" ? { average: n.average, minimum: n.minimum, wouldPass: !!n.wouldPass } : null,
      check1Minimum: typeof c1?.details?.minimum === "number" ? c1.details.minimum : null,
      plainFailures: existsSync(mdFile) ? parseRoundFailures(readFileSync(mdFile, "utf8")) : [],
    } satisfies Round;
  }).sort((a, b) => a.round - b.round);
}

export function loadTimeline(): TimelineEntry[] {
  return read("docs/progress/timeline.jsonl")
    .split("\n")
    .filter((l) => l.trim())
    .map((l, i) => {
      const r = JSON.parse(l);
      const imgs: string[] = r.images ?? [];
      const m = imgs[0]?.match(/renders\/progress\/(\d+)_/);
      return {
        index: i + 1,
        date: r.date,
        commit: r.commit,
        label: r.label,
        note: r.note ?? "",
        images: imgs,
        latestScores: r.latestScores ?? null,
        backfilled: !!r.backfilled,
        snapshot: m ? Number(m[1]) : null,
      };
    });
}

/** Decision headings in the three formats decisions.md uses. */
export function parseDecisions(text: string): Decision[] {
  const lines = text.split("\n");
  const out: Decision[] = [];
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    let m = l.match(/^## (D\d{3}) \((\d{4}-\d{2}-\d{2})\):\s*(.*)$/);
    if (m) {
      out.push({ id: m[1], num: +m[1].slice(1), date: m[2], title: m[3].trim(), who: null, line: i + 1 });
      continue;
    }
    m = l.match(/^## (D\d{3}):\s*(.*?)\s*\((\d{4}-\d{2}-\d{2})\)\s*$/);
    if (m) {
      out.push({ id: m[1], num: +m[1].slice(1), date: m[3], title: m[2].trim(), who: null, line: i + 1 });
      continue;
    }
    if (/^- \*\*D\d{3} /.test(l)) {
      // Bold run may span lines; join until the closing ** (at most 4 lines).
      let joined = l.slice(4);
      let j = i;
      while (!joined.includes("**") && j < i + 4 && j + 1 < lines.length) joined += " " + lines[++j].trim();
      const boldEnd = joined.indexOf("**");
      const bold = joined.slice(0, boldEnd);
      const after = joined.slice(boldEnd + 2).trim();
      const bm = bold.match(/^(D\d{3}) \((.*?)\):?\s*(.*)$/);
      if (!bm) continue;
      const paren = bm[2];
      let title = bm[3].trim();
      if (!title) {
        // e.g. "**D000 (2026-12-08, owner):** Scope is the full plant, ..."
        let rest = after;
        let k = j;
        while (!/\.\s|\.$/.test(rest) && k < j + 3 && k + 1 < lines.length) rest += " " + lines[++k].trim();
        title = rest.split(/\.\s|\.$/)[0];
      }
      title = title.replace(/\.$/, "");
      const who = paren.split(/[,;]/).slice(1).join(",").trim() || null;
      out.push({ id: bm[1], num: +bm[1].slice(1), date: paren.match(DATE_RE)?.[1] ?? null, title, who, line: i + 1 });
    }
  }
  // Keep the first heading per id, sorted by number.
  const seen = new Set<string>();
  return out.filter((d) => (seen.has(d.id) ? false : (seen.add(d.id), true))).sort((a, b) => a.num - b.num);
}

export function parseStatusBlocks(text: string): StatusBlock[] {
  const lines = text.split("\n");
  const blocks: StatusBlock[] = [];
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (/^## /.test(l)) {
      const heading = l.slice(3).trim();
      blocks.push({ heading, date: heading.match(DATE_RE)?.[1] ?? null, body: "", line: i + 1 });
    } else if (blocks.length) blocks[blocks.length - 1].body += l + "\n";
  }
  return blocks;
}

// --- cost parsing ------------------------------------------------------------------------------

interface Amount { lo: number; hi: number; start: number; end: number }
const UNIT = (u: string | undefined): number => (u === "M" ? 1e6 : 1e3);

/** Token amounts in a text: "450k", "1.3M", "300-400k", "175 to 420k", "1.6 M + 160k". */
export function parseAmount(text: string): { lo: number; hi: number } | null {
  // Prefer amounts outside parentheses; fall back to the parenthetical ones.
  const outside = text.replace(/\([^)]*\)/g, (m) => " ".repeat(m.length));
  const found = findAmounts(outside);
  const list = found.length ? found : findAmounts(text);
  if (!list.length) return null;
  const src = found.length ? outside : text;
  let lo = list[0].lo;
  let hi = list[0].hi;
  for (let k = 1; k < list.length; k++) {
    const between = src.slice(list[k - 1].end, list[k].start);
    if (/^\s*\+\s*(about\s+)?$/.test(between)) {
      lo += list[k].lo;
      hi += list[k].hi;
    } else break;
  }
  return { lo, hi };
}
function findAmounts(s: string): Amount[] {
  const re = /(\d+(?:\.\d+)?)\s?(k|M)?\s*(?:to|-)\s*(\d+(?:\.\d+)?)\s?(k|M)\b|(\d+(?:\.\d+)?)\s?(k|M)\b/g;
  const out: Amount[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    if (m[3] !== undefined) {
      const u2 = m[4];
      const u1 = m[2] ?? u2;
      out.push({ lo: +m[1] * UNIT(u1), hi: +m[3] * UNIT(u2), start: m.index, end: m.index + m[0].length });
    } else {
      const v = +m[5] * UNIT(m[6]);
      out.push({ lo: v, hi: v, start: m.index, end: m.index + m[0].length });
    }
  }
  return out;
}

/** The workstream whose pattern occurs earliest in the text (list order breaks ties). */
export function classify(text: string, ws: ReportData["workstreams"]): string | null {
  let best: { name: string; at: number } | null = null;
  for (const w of ws) {
    const at = text.search(new RegExp(w.match, "i"));
    if (at >= 0 && (!best || at < best.at)) best = { name: w.name, at };
  }
  return best?.name ?? null;
}
function modelOf(text: string): string | null {
  const s = /\bSonnet\b/i.test(text);
  const o = /\bOpus\b/i.test(text);
  const f = /\bFable\b/i.test(text);
  if (s && o) return "Opus + Sonnet";
  if (s) return "Sonnet";
  if (f) return "Fable";
  if (o) return "Opus";
  return null;
}
/** Splits by commas that are not inside parentheses. */
function splitTop(s: string, sep: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of s) {
    if (ch === "(") depth++;
    if (ch === ")") depth = Math.max(0, depth - 1);
    if (ch === sep && depth === 0) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out.map((x) => x.trim()).filter(Boolean);
}

export function parseCosts(statusText: string, data: ReportData): CostEntry[] {
  const ws = data.workstreams;
  const entries: CostEntry[] = [];
  const blocks = parseStatusBlocks(statusText);
  const roleFor = (label: string): string => classify(label, ws) ?? "";

  for (const b of blocks) {
    // 1. The run-log table.
    if (/^Agent run log/.test(b.heading)) {
      for (const row of b.body.split("\n")) {
        const cells = row.split("|").map((c) => c.trim());
        if (cells.length < 8 || !/^\d/.test(cells[1])) continue;
        const [, num, date, task, model, effort, tokens] = cells;
        const amt = parseAmount(tokens);
        const multi = /^\d+-\d+$/.test(num) || /second half|,.*,/i.test(task.split(":")[0]);
        const label = clean(`#${num} ${task}`);
        entries.push({
          block: `Run log table, ${date}`,
          blockDate: date,
          label,
          role: multi ? "Mixed (several roles)" : roleFor(task.split(":")[0]) || roleFor(task) || "Other",
          model: modelOf(model) ?? model,
          modelBasis: "stated",
          low: amt?.lo ?? null,
          high: amt?.hi ?? null,
          basis: !amt ? "missing" : /about|estimate|roughly|incl\.|sum of/i.test(tokens) ? "rough" : "logged",
          raw: clean(tokens),
          excluded: null,
        });
        void effort;
      }
      continue;
    }
    // 2. Prose paragraphs that start with "Agent runs".
    const lines = b.body.split("\n");
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i].trim();
      let header = "";
      let text = "";
      if (/^### Agent runs/i.test(l)) {
        header = l.slice(4);
        let j = i + 1;
        while (j < lines.length && !lines[j].trim()) j++;
        const para: string[] = [];
        while (j < lines.length && lines[j].trim() && !/^#/.test(lines[j])) para.push(lines[j++].trim());
        text = para.join(" ");
        i = j;
      } else if (/(^|\.\s+)(\*\*)?Agent runs/i.test(l)) {
        const para: string[] = [];
        let j = i;
        while (j < lines.length && lines[j].trim() && !/^#/.test(lines[j])) para.push(lines[j++].trim());
        const joined = para.join(" ");
        const all = joined.slice(joined.search(/(\*\*)?Agent runs/i));
        const hm = all.match(/^\**Agent runs(?:[^:(]|\([^)]*\))*?[:.]\**\s*/i);
        header = hm ? hm[0] : "";
        text = hm ? all.slice(hm[0].length) : all;
        i = j;
      } else continue;
      const headerModel = modelOf(header);
      const roleFile = /\.claude\/agents|role file/i.test(header);
      // Sentences, then items.
      const sentences = splitTop(text, ";").flatMap((x) => x.split(/(?<=\.)\s+(?=[A-Z])/)).map((s) => s.trim()).filter(Boolean);
      let lastRole = "";
      for (const s0 of sentences) {
        const s = s0.replace(/\.$/, "");
        const items: { label: string; detail: string }[] = [];
        const colon = s.match(/^([^:(]{2,60}):\s*(.*)$/);
        if (colon) items.push({ label: colon[1], detail: colon[2] });
        else for (const it of splitTop(s, ",")) items.push({ label: it, detail: it });
        for (const it of items) {
          let role = roleFor(it.label);
          const amt = parseAmount(colon ? it.detail : it.label);
          if (!role) {
            // Continuation like "r13 230k" or "15 about 0.7M" inherits the previous role.
            if (lastRole && /^(r?\d|pass|part|bake|follow)/i.test(it.label.trim())) role = lastRole;
            else continue;
          }
          lastRole = role;
          const labelText = (colon
            ? it.label
            : it.label
                .replace(/\([^)]*\)/g, "")
                .replace(/(about|over|roughly)?\s*\d+(?:\.\d+)?\s?(k|M)?\s*(to|-)\s*\d+(?:\.\d+)?\s?(k|M)\b.*$|(about|over|roughly)?\s*\d+(?:\.\d+)?\s?(k|M)\b.*$/, "")
          ).trim();
          const stated = modelOf(it.detail) ?? modelOf(it.label) ?? headerModel;
          const exclusion = data.costExclusions.find((x) => b.heading.includes(x.block) && labelText.toLowerCase().startsWith(x.label.toLowerCase()));
          entries.push({
            block: clean(b.heading),
            blockDate: b.date,
            label: clean(/^(r?\d|pass|part|follow)/i.test(labelText) ? `${role} ${labelText}` : labelText),
            role,
            model: stated ?? (roleFile || role ? "Opus" : "unstated"),
            modelBasis: stated ? "stated" : roleFile || role ? "role file" : "unstated",
            low: amt?.lo ?? null,
            high: amt?.hi ?? null,
            basis: amt ? "rough" : "missing",
            raw: clean(s),
            excluded: exclusion ? clean(exclusion.reason) : null,
          });
        }
      }
    }
  }
  return entries;
}

// ---------------------------------------------------------------------------------------------
// Model

export interface Model {
  data: ReportData;
  rounds: Round[];
  timeline: TimelineEntry[];
  decisions: Decision[];
  status: StatusBlock[];
  costs: CostEntry[];
}

export function buildModel(): Model {
  const data = loadReportData();
  return {
    data,
    rounds: loadRounds(),
    timeline: loadTimeline(),
    decisions: parseDecisions(read("docs/decisions.md")),
    status: parseStatusBlocks(read("docs/status.md")),
    costs: parseCosts(read("docs/status.md"), data),
  };
}

// ---------------------------------------------------------------------------------------------
// Thumbnails

interface Thumb { m: string; s: string; full: string; w: number; h: number }
type ThumbMap = Map<string, Thumb>;

async function makeThumbs(model: Model, paths: string[], skip: boolean): Promise<ThumbMap> {
  const map: ThumbMap = new Map();
  let sharp: any = null;
  if (!skip) {
    try {
      sharp = (await import("sharp")).default;
    } catch {
      console.warn("sharp is not available: the page will reference the full renders.");
    }
  }
  if (sharp) mkdirSync(THUMB_DIR, { recursive: true });
  const t = model.data.thumbs;
  for (const p of paths) {
    const abs = join(ROOT, p);
    if (!existsSync(abs)) continue;
    const base = p.replace(/^renders\/progress\//, "").replace(/\//g, "__").replace(/\.png$/i, "");
    const mRel = `thumbs/${base}.m${t.mediumWidth}q${t.mediumQuality}.jpg`;
    const sRel = `thumbs/${base}.s${t.smallWidth}q${t.smallQuality}.jpg`;
    const mAbs = join(OUT_DIR, mRel);
    const sAbs = join(OUT_DIR, sRel);
    const full = relative(OUT_DIR, abs).split("\\").join("/");
    const fresh = (f: string) => existsSync(f) && statSync(f).mtimeMs >= statSync(abs).mtimeMs;
    if (sharp && (!fresh(mAbs) || !fresh(sAbs))) {
      await sharp(abs).resize({ width: t.mediumWidth }).jpeg({ quality: t.mediumQuality, mozjpeg: true }).toFile(mAbs);
      await sharp(abs).resize({ width: t.smallWidth }).jpeg({ quality: t.smallQuality, mozjpeg: true }).toFile(sAbs);
    }
    if (existsSync(mAbs) && existsSync(sAbs)) {
      let w = 16;
      let h = 9;
      if (sharp) {
        const meta = await sharp(mAbs).metadata();
        w = meta.width ?? 16;
        h = meta.height ?? 9;
      }
      map.set(p, { m: mRel, s: sRel, full, w, h });
    } else map.set(p, { m: full, s: full, full, w: 16, h: 9 });
  }
  // Remove thumbnails no longer referenced (old sizes, dropped views), so the folder stays small.
  if (sharp && existsSync(THUMB_DIR)) {
    const used = new Set([...map.values()].flatMap((v) => [v.m, v.s]));
    for (const f of readdirSync(THUMB_DIR)) if (!used.has(`thumbs/${f}`)) unlinkSync(join(THUMB_DIR, f));
  }
  return map;
}

// ---------------------------------------------------------------------------------------------
// Charts (inline SVG)

const CHECK_SHORT: Record<number, string> = {
  1: "Historical fit",
  2: "Holdout prediction",
  3: "Causal plausibility",
  4: "Lifelike visuals",
  5: "Interaction",
  6: "Performance",
  7: "Sourcing",
};

interface Annotation { round: number; text: string; source: string }

function roundAnnotations(model: Model): Annotation[] {
  const out: Annotation[] = [];
  const r = model.rounds;
  for (let i = 1; i < r.length; i++) {
    const d = r[i].overall - r[i - 1].overall;
    const override = model.data.roundNotes[String(r[i].round)];
    if (override) {
      out.push({ round: r[i].round, text: clean(override), source: "docs/progress/report_data.json" });
      continue;
    }
    if (d > -0.5) continue;
    const qa = model.timeline.find((t) => t.latestScores === r[i].file && /QA round/i.test(t.label) && t.note);
    if (qa) {
      out.push({ round: r[i].round, text: clean(qa.note), source: "docs/progress/timeline.jsonl" });
      continue;
    }
    // Largest per-check drop, with that check's own note from the scores file.
    let worst: { c: CheckScore; drop: number; prev: number } | null = null;
    for (const c of r[i].checks) {
      const p = r[i - 1].checks.find((x) => x.check === c.check);
      if (c.score == null || p?.score == null) continue;
      const drop = c.score - p.score;
      if (!worst || drop < worst.drop) worst = { c, drop, prev: p.score };
    }
    if (worst) {
      const why = (worst.c.reason ?? worst.c.failures[0] ?? "no reason recorded in the scores file").split(";")[0].split(" (")[0].trim();
      out.push({
        round: r[i].round,
        text: clean(`Check ${worst.c.check} fell from ${fmt1(worst.prev)} to ${fmt1(worst.c.score)}: ${why}.`),
        source: r[i].file,
      });
    }
  }
  return out;
}

function overallChart(model: Model, notes: Annotation[]): string {
  const r = model.rounds;
  const W = 720, H = 260, L = 44, R = 20, T = 18, B = 40;
  const x = (i: number) => L + (r.length === 1 ? 0 : (i * (W - L - R)) / (r.length - 1));
  const y = (v: number) => T + (1 - v / 100) * (H - T - B);
  let g = "";
  for (const v of [0, 25, 50, 75, 100]) {
    g += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="tick" x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
  }
  r.forEach((d, i) => {
    g += `<text class="tick" x="${x(i)}" y="${H - B + 18}" text-anchor="middle">${String(d.round).padStart(2, "0")}</text>`;
  });
  g += `<text class="axis-label" x="${(L + W - R) / 2}" y="${H - 4}" text-anchor="middle">QA round</text>`;
  const pts = r.map((d, i) => `${x(i).toFixed(1)},${y(d.overall).toFixed(1)}`).join(" ");
  g += `<polyline class="series" points="${pts}"/>`;
  r.forEach((d, i) => {
    const n = notes.findIndex((a) => a.round === d.round);
    const passes = d.checks.filter((c) => c.pass).map((c) => c.check).join(", ") || "none";
    g += `<g class="pt" tabindex="0"><title>Round ${d.round} (${day(d.date)}, ${d.commit}): overall ${fmt1(d.overall)}. Passing checks: ${passes}. Scorer ${esc(d.scorerVersion ?? "")}. Source: ${d.file}</title><circle class="hit" cx="${x(i)}" cy="${y(d.overall)}" r="14"/><circle class="dot" cx="${x(i)}" cy="${y(d.overall)}" r="4.5"/></g>`;
    const label = i === 0 || i === r.length - 1 || n >= 0;
    if (label) g += `<text class="val" x="${x(i)}" y="${y(d.overall) - 11}" text-anchor="middle">${fmt1(d.overall)}${n >= 0 ? ` <tspan class="note-mark">[${n + 1}]</tspan>` : ""}</text>`;
  });
  return `<svg class="chart wide" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="ov-title"><title id="ov-title">Overall score per QA round, 0 to 100</title>${g}</svg>`;
}

function smallMultiple(model: Model, check: number): string {
  const r = model.rounds;
  const W = 260, H = 132, L = 28, R = check === 1 ? 52 : 12, T = 12, B = 22;
  const x = (i: number) => L + (r.length === 1 ? 0 : (i * (W - L - R)) / (r.length - 1));
  const y = (v: number) => T + (1 - v / 100) * (H - T - B);
  const last = r[r.length - 1];
  const lc = last.checks.find((c) => c.check === check);
  let head = `<h4><span class="cn">${check}</span> ${CHECK_SHORT[check]}</h4>`;
  if (check === 2) {
    return `<div class="sm judge">${head}<p class="judge-note">Judge only. The holdout targets live outside the builders' reach and are judged by a separate session (D003); builders never run this check. Status in every round: <em>${esc(lc?.status ?? "judge_only")}</em>.</p><p class="src">Source: ${esc(last.file)}</p></div>`;
  }
  let g = "";
  for (const v of [0, 50, 100]) g += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="tick" x="${L - 5}" y="${y(v) + 3.5}" text-anchor="end">${v}</text>`;
  g += `<text class="tick" x="${x(0)}" y="${H - 6}" text-anchor="middle">${r[0].round}</text><text class="tick" x="${x(r.length - 1)}" y="${H - 6}" text-anchor="middle">${last.round}</text>`;
  const val = (d: Round) => d.checks.find((c) => c.check === check);
  if (check === 1) {
    const np = r.map((d, i) => (d.neutral ? `${x(i).toFixed(1)},${y(d.neutral.average).toFixed(1)}` : null)).filter(Boolean);
    if (np.length > 1) g += `<polyline class="series neutral" points="${np.join(" ")}"/>`;
    const li = r.length - 1;
    if (last.neutral) g += `<text class="end-label" x="${x(li) + 7}" y="${y(last.neutral.average) + 4}">neutral</text>`;
  }
  const pts = r.map((d, i) => `${x(i).toFixed(1)},${y(val(d)?.score ?? 0).toFixed(1)}`).join(" ");
  g += `<polyline class="series" points="${pts}"/>`;
  if (check === 1 && lc?.score != null) g += `<text class="end-label" x="${x(r.length - 1) + 7}" y="${y(lc.score) + 4}">fitted</text>`;
  r.forEach((d, i) => {
    const c = val(d);
    if (!c) return;
    const nr = c.status === "not_run";
    const cls = nr ? "notrun" : c.pass ? "pass" : "fail";
    const extra = check === 1 && d.neutral ? `; at neutral pace ${fmt1(d.neutral.average)} (lowest KPI ${fmt1(d.neutral.minimum)}, ${d.neutral.wouldPass ? "would pass" : "would fail"}; not scored)` : "";
    const min = check === 1 && d.check1Minimum != null ? `, lowest KPI ${fmt1(d.check1Minimum)}` : "";
    g += `<g class="pt"><title>Round ${d.round}: ${nr ? "not run (counts as 0)" : `${fmt1(c.score)}${min}, ${c.pass ? "PASS" : "FAIL"}`}${extra}. Source: ${d.file}</title><circle class="hit" cx="${x(i)}" cy="${y(c.score ?? 0)}" r="9"/><circle class="m ${cls}" cx="${x(i)}" cy="${y(c.score ?? 0)}" r="4"/></g>`;
  });
  const status = lc ? (lc.pass ? `<span class="badge pass">✓ PASS</span>` : `<span class="badge fail">✗ FAIL</span>`) : "";
  const now = lc?.score != null ? `${fmt1(lc.score)}` : "n/a";
  const neutralNow = check === 1 && last.neutral ? ` <span class="sub">fitted pace; ${fmt1(last.neutral.average)} at neutral pace (${last.neutral.wouldPass ? "would pass" : "would fail"}, unscored)</span>` : "";
  head = `<h4><span class="cn">${check}</span> ${CHECK_SHORT[check]} <span class="now">${now}</span> ${status}${neutralNow}</h4>`;
  return `<div class="sm">${head}<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Check ${check} score per round">${g}</svg></div>`;
}

function scoreTable(model: Model): string {
  const r = model.rounds;
  let h = `<table class="scores"><caption>Score per check and round. ✓ pass, ✗ fail, – not run (counted as 0 in the overall). Sources: docs/qa/round-NN.scores.json.</caption><thead><tr><th scope="col">Check</th>`;
  for (const d of r) h += `<th scope="col" title="${esc(d.file)}, ${day(d.date)}, ${d.commit}">${String(d.round).padStart(2, "0")}</th>`;
  h += `</tr></thead><tbody>`;
  for (let c = 1; c <= 7; c++) {
    h += `<tr><th scope="row">${c} ${CHECK_SHORT[c]}</th>`;
    for (const d of r) {
      const s = d.checks.find((x) => x.check === c);
      if (!s) h += `<td></td>`;
      else if (s.status === "judge_only") h += `<td class="na" title="judge only">judge</td>`;
      else if (s.status === "not_run") h += `<td class="na" title="not run">–</td>`;
      else {
        const neutral = c === 1 && d.neutral ? `<span class="np" title="at neutral pace, unscored">${fmt1(d.neutral.average)}</span>` : "";
        h += `<td class="${s.pass ? "pass" : "fail"}" title="${esc(clean(s.reason ?? "").slice(0, 300))}">${fmt1(s.score)} ${s.pass ? "✓" : "✗"}${neutral}</td>`;
      }
    }
    h += `</tr>`;
  }
  h += `<tr class="overall"><th scope="row">Overall</th>${r.map((d) => `<td>${fmt1(d.overall)}</td>`).join("")}</tr>`;
  return h + `</tbody></table>`;
}

function swimlane(model: Model, ws: string[], decWs: Map<string, string>, flags: (t: string) => { withdrawn: boolean; shortfall: boolean }): string {
  const dated = model.decisions.filter((d) => d.date);
  if (!dated.length) return "";
  const days = [...new Set([...dated.map((d) => d.date!), ...model.rounds.map((r) => day(r.date))])].sort();
  const t0 = Date.parse(days[0]);
  const t1 = Date.parse(days[days.length - 1]) + 864e5;
  const W = 960, L = 150, R = 12, T = 26, rowH = 22;
  const H = T + ws.length * rowH + 10;
  const x = (iso: string) => L + ((Date.parse(iso) - t0) / (t1 - t0)) * (W - L - R);
  let g = "";
  for (let t = t0; t <= t1; t += 864e5) {
    const iso = new Date(t).toISOString().slice(0, 10);
    g += `<line class="grid" x1="${x(iso)}" x2="${x(iso)}" y1="${T - 6}" y2="${H - 6}"/>`;
    if (t < t1) g += `<text class="tick" x="${x(iso) + (W - L - R) / ((t1 - t0) / 864e5) / 2}" y="${T - 10}" text-anchor="middle">${iso.slice(5)}</text>`;
  }
  ws.forEach((w, i) => {
    g += `<text class="lane" x="${L - 8}" y="${T + i * rowH + rowH / 2 + 4}" text-anchor="end">${esc(w)}</text>`;
  });
  for (const r of model.rounds) {
    const xr = x(r.date);
    g += `<g class="pt"><title>QA round ${r.round}, ${day(r.date)}: overall ${fmt1(r.overall)}</title><line class="qa-rule" x1="${xr}" x2="${xr}" y1="${T - 4}" y2="${H - 6}"/><text class="qa-label" x="${xr + 2}" y="${r.round % 2 ? H - 1 : T - 1}">R${r.round}</text></g>`;
  }
  // Decisions on the same day spread across the day, in id order.
  const perDay = new Map<string, Decision[]>();
  for (const d of dated) perDay.set(d.date!, [...(perDay.get(d.date!) ?? []), d]);
  for (const [dd, list] of perDay) {
    list.forEach((d, k) => {
      const lane = ws.indexOf(decWs.get(d.id) ?? "");
      const cx = x(dd) + ((k + 0.5) / list.length) * ((W - L - R) / ((t1 - t0) / 864e5));
      const cy = T + lane * rowH + rowH / 2;
      const f = flags(d.title);
      const cls = f.withdrawn ? "withdrawn" : f.shortfall ? "shortfall" : "";
      g += `<g class="pt"><title>${d.id} (${dd}): ${esc(clean(d.title))}</title><circle class="hit" cx="${cx}" cy="${cy}" r="8"/><circle class="m dec ${cls}" cx="${cx}" cy="${cy}" r="4"/></g>`;
    });
  }
  return `<div class="scroll"><svg class="chart swim" viewBox="0 0 ${W} ${H}" role="img" aria-label="Decisions by workstream and day"><title>Decisions D000 to D${String(model.decisions[model.decisions.length - 1].num).padStart(3, "0")} by workstream and day, with QA rounds as vertical rules</title>${g}</svg></div>`;
}

function costChart(blocks: { title: string; lo: number; hi: number }[]): string {
  if (!blocks.length) return "";
  const W = 720, H = 240, L = 56, R = 16, T = 14, B = 34;
  let cl = 0, ch = 0;
  const cum = blocks.map((b) => ((cl += b.lo), (ch += b.hi), { lo: cl, hi: ch, title: b.title }));
  const max = Math.max(...cum.map((c) => c.hi)) || 1;
  const step = max > 2e7 ? 5e6 : max > 8e6 ? 2e6 : 1e6;
  const top = Math.ceil(max / step) * step;
  const x = (i: number) => L + (cum.length === 1 ? 0 : (i * (W - L - R)) / (cum.length - 1));
  const y = (v: number) => T + (1 - v / top) * (H - T - B);
  let g = "";
  for (let v = 0; v <= top; v += step) g += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="tick" x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${fmtTokens(v)}</text>`;
  const band = cum.map((c, i) => `${x(i)},${y(c.hi)}`).join(" ") + " " + cum.map((c, i) => `${x(i)},${y(c.lo)}`).reverse().join(" ");
  g += `<polygon class="band" points="${band}"/>`;
  g += `<polyline class="series" points="${cum.map((c, i) => `${x(i)},${y(c.lo)}`).join(" ")}"/>`;
  g += `<polyline class="series hi" points="${cum.map((c, i) => `${x(i)},${y(c.hi)}`).join(" ")}"/>`;
  cum.forEach((c, i) => {
    g += `<g class="pt"><title>${esc(c.title)}: cumulative ${fmtRange(c.lo, c.hi)} tokens recorded</title><circle class="hit" cx="${x(i)}" cy="${y(c.hi)}" r="10"/><circle class="dot" cx="${x(i)}" cy="${y(c.hi)}" r="3.5"/></g>`;
  });
  const li = cum.length - 1;
  g += `<text class="val" x="${x(li) - 4}" y="${y(cum[li].hi) - 8}" text-anchor="end">${fmtRange(cum[li].lo, cum[li].hi)}</text>`;
  g += `<text class="axis-label" x="${(L + W - R) / 2}" y="${H - 6}" text-anchor="middle">work blocks in order (hover for names); band = low to high of recorded ranges</text>`;
  return `<svg class="chart wide" viewBox="0 0 ${W} ${H}" role="img" aria-label="Cumulative recorded agent tokens by work block">${g}</svg>`;
}

// ---------------------------------------------------------------------------------------------
// Page

export async function render(model: Model, opts: { thumbs: boolean } = { thumbs: true }): Promise<{ html: string; thumbBytes: number; images: number }> {
  const { data, rounds, timeline, decisions, status, costs } = model;
  const last = rounds[rounds.length - 1];
  const allow = new RegExp(data.imageAllow);
  const ws = [...data.workstreams.map((w) => w.name), data.workstreamFallback];
  const decWs = new Map<string, string>();
  for (const d of decisions) {
    const t = d.title;
    const hit = /QA round/i.test(t) ? "QA critic" : classify(t, data.workstreams);
    decWs.set(d.id, hit ?? data.workstreamFallback);
  }
  const reW = new RegExp(data.flagWithdrawn, "i");
  const reS = new RegExp(data.flagShortfall, "i");
  const flags = (t: string) => ({ withdrawn: reW.test(t), shortfall: reS.test(t) });

  // --- views (filmstrips) ---
  const viewFrames = data.views.map((v) => {
    const re = new RegExp(v.file);
    const frames = timeline
      .map((e) => ({ e, img: e.images.find((p) => re.test(p.split("/").pop()!) && allow.test(p.split("/").pop()!)) }))
      .filter((x): x is { e: TimelineEntry; img: string } => !!x.img);
    return { v, frames };
  });
  const imgPaths = [...new Set(viewFrames.flatMap((vf) => vf.frames.map((f) => f.img)))];
  const thumbs = await makeThumbs(model, imgPaths, !opts.thumbs);
  let thumbBytes = 0;
  if (existsSync(THUMB_DIR)) for (const f of readdirSync(THUMB_DIR)) thumbBytes += statSync(join(THUMB_DIR, f)).size;

  const viewJson = viewFrames.map(({ v, frames }) => ({
    id: v.id,
    title: v.title,
    frames: frames
      .filter((f) => thumbs.has(f.img))
      .map((f) => {
        const t = thumbs.get(f.img)!;
        return { n: f.e.snapshot, label: clean(f.e.label), date: day(f.e.date), commit: f.e.commit, note: clean(f.e.note), backfilled: f.e.backfilled, m: t.m, s: t.s, full: t.full, w: t.w, h: t.h };
      }),
  }));

  // --- dates ---
  const latestDecision = decisions[decisions.length - 1];
  const latestSnap = timeline[timeline.length - 1];
  const asOf = [day(latestSnap?.date ?? ""), day(last.date), latestDecision?.date ?? ""].sort().pop();
  const curPhase = data.phases.find((p) => p.end == null) ?? data.phases[data.phases.length - 1];
  const curSlice = data.slices.find((s) => s.status === "in progress");

  const passing = last.checks.filter((c) => c.pass);
  const failing = last.checks.filter((c) => !c.pass && c.status !== "judge_only");
  const judge = last.checks.filter((c) => c.status === "judge_only");
  const notes = roundAnnotations(model);

  // --- phase / timeline ---
  const inRange = <T,>(v: T, lo: T | undefined, hi: T | null | undefined, cmp: (a: T, b: T) => number) =>
    lo !== undefined && cmp(v, lo) >= 0 && (hi == null || cmp(v, hi) <= 0);
  const phaseOfDecision = (d: Decision) =>
    data.phases.find((p) => p.decisions.length === 2 && inRange(d.num, +p.decisions[0]!.slice(1), p.decisions[1] ? +p.decisions[1].slice(1) : null, (a, b) => a - b));
  const phaseOfRound = (r: Round) =>
    data.phases.find((p) => p.rounds.length === 2 && inRange(r.round, p.rounds[0], p.rounds[1], (a, b) => a - b));
  const phaseOfSnap = (t: TimelineEntry) => {
    const qa = rounds.find((r) => r.file === t.latestScores && /QA round/i.test(t.label));
    if (qa) return phaseOfRound(qa);
    const ps = data.phases.filter((p) => day(t.date) >= p.start && (p.end == null || day(t.date) <= p.end));
    return t.index === 1 ? data.phases[0] : ps[ps.length - 1];
  };
  const featured = new Set(data.featuredDecisions);

  const decisionLi = (d: Decision) => {
    const f = flags(d.title);
    const tag = f.withdrawn ? `<span class="flag withdrawn">withdrawn or rejected</span>` : f.shortfall ? `<span class="flag shortfall">shortfall</span>` : "";
    return `<li class="dec${featured.has(d.id) ? " featured" : ""}"><span class="did" title="docs/decisions.md, line ${d.line}">${d.id}</span> <span class="ws">${esc(decWs.get(d.id) ?? "")}</span> ${md(d.title)} ${tag}</li>`;
  };

  let timelineHtml = "";
  for (const p of data.phases) {
    const pDec = decisions.filter((d) => phaseOfDecision(d) === p);
    const pRounds = rounds.filter((r) => phaseOfRound(r) === p);
    const pSnaps = timeline.filter((t) => phaseOfSnap(t) === p && !/QA round/i.test(t.label));
    const days = [...new Set([...pDec.map((d) => d.date ?? ""), ...pRounds.map((r) => day(r.date)), ...pSnaps.map((s) => day(s.date))])].filter(Boolean).sort();
    let body = "";
    for (const dd of days) {
      const dr = pRounds.filter((r) => day(r.date) === dd);
      const ds = pSnaps.filter((s) => day(s.date) === dd);
      const dDec = pDec.filter((d) => d.date === dd);
      const shown = dDec.filter((d) => featured.has(d.id) || /QA round/i.test(d.title));
      const rest = dDec.filter((d) => !shown.includes(d));
      let items = "";
      for (const r of dr) {
        const prev = rounds.find((x) => x.round === r.round - 1);
        const delta = prev ? r.overall - prev.overall : null;
        const fails = r.checks.filter((c) => !c.pass && c.status !== "judge_only").map((c) => c.check).join(", ");
        items += `<li class="qa"><span class="did">QA ${String(r.round).padStart(2, "0")}</span> Overall <strong>${fmt1(r.overall)}</strong>${delta != null ? ` (${delta >= 0 ? "+" : "−"}${fmt1(Math.abs(delta))})` : ""}; failing checks: ${fails || "none"}. <span class="src">${esc(r.file)}</span></li>`;
      }
      items += shown.map(decisionLi).join("");
      if (rest.length) items += `<li class="more"><details><summary>${rest.length} more decision${rest.length > 1 ? "s" : ""} this day</summary><ul>${rest.map(decisionLi).join("")}</ul></details></li>`;
      if (ds.length) items += `<li class="snaps"><span class="did">Snapshots</span> ${ds.map((s) => `<span class="snap" title="${esc(clean(s.note))}">${s.snapshot != null ? `#${String(s.snapshot).padStart(2, "0")} ` : ""}${esc(clean(s.label))} <code>${esc(s.commit)}</code></span>`).join(" · ")}</li>`;
      body += `<div class="day"><h4>${dd}</h4><ul>${items}</ul></div>`;
    }
    timelineHtml += `<article class="phase"><h3>${esc(p.name)}</h3><p class="dates">${p.start}${p.end ? (p.end !== p.start ? ` to ${p.end}` : "") : " to now"} · ${pDec.length} decisions, ${pRounds.length} QA round${pRounds.length === 1 ? "" : "s"}, ${pSnaps.length} snapshots</p><p>${md(p.text)} <span class="src">${esc(p.textSource)}</span></p>${body}</article>`;
  }

  // --- costs ---
  const counted = costs.filter((c) => !c.excluded);
  const blockOrder: string[] = [];
  for (const c of costs) if (!blockOrder.includes(c.block)) blockOrder.push(c.block);
  const perBlock = blockOrder.map((b) => {
    const list = counted.filter((c) => c.block === b);
    const withFig = list.filter((c) => c.low != null);
    return {
      title: b,
      date: costs.find((c) => c.block === b)?.blockDate ?? "",
      runs: list.length,
      missing: list.length - withFig.length,
      lo: withFig.reduce((s, c) => s + c.low!, 0),
      hi: withFig.reduce((s, c) => s + c.high!, 0),
      logged: withFig.filter((c) => c.basis === "logged").length,
    };
  });
  const group = (key: (c: CostEntry) => string) => {
    const m = new Map<string, { runs: number; missing: number; lo: number; hi: number }>();
    for (const c of counted) {
      const k = key(c);
      const e = m.get(k) ?? { runs: 0, missing: 0, lo: 0, hi: 0 };
      e.runs++;
      if (c.low == null) e.missing++;
      else {
        e.lo += c.low;
        e.hi += c.high!;
      }
      m.set(k, e);
    }
    return [...m.entries()].sort((a, b) => b[1].hi - a[1].hi);
  };
  const byRole = group((c) => c.role);
  const byModel = group((c) => (c.modelBasis === "role file" ? `${c.model} (from role file)` : c.model));
  const totLo = perBlock.reduce((s, b) => s + b.lo, 0);
  const totHi = perBlock.reduce((s, b) => s + b.hi, 0);
  const totRuns = counted.length;
  const totMissing = counted.filter((c) => c.low == null).length;
  const groupTable = (rows: typeof byRole, label: string, maxRole = Math.max(...rows.map(([, v]) => v.hi), 1)) =>
    `<table class="cost"><thead><tr><th scope="col">${label}</th><th scope="col" class="num">Entries</th><th scope="col" class="num">Without figure</th><th scope="col" class="num">Tokens recorded</th><th scope="col" class="barcol"><span class="vh">share</span></th></tr></thead><tbody>${rows
      .map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td class="num">${v.runs}</td><td class="num">${v.missing}</td><td class="num">${v.runs === v.missing ? "n/a" : fmtRange(v.lo, v.hi)}</td><td class="barcol"><span class="bar" style="width:${((v.lo / maxRole) * 100).toFixed(1)}%"></span><span class="bar hi" style="width:${(((v.hi - v.lo) / maxRole) * 100).toFixed(1)}%"></span></td></tr>`)
      .join("")}</tbody></table>`;
  const blockTable = `<table class="cost"><thead><tr><th scope="col">Work block (docs/status.md)</th><th scope="col" class="num">Entries</th><th scope="col" class="num">Without figure</th><th scope="col" class="num">Tokens recorded</th><th scope="col" class="num">Cumulative</th></tr></thead><tbody>${(() => {
    let cl = 0, ch = 0;
    return perBlock.map((b) => ((cl += b.lo), (ch += b.hi), `<tr><th scope="row">${md(b.title)}</th><td class="num">${b.runs}</td><td class="num">${b.missing}</td><td class="num">${fmtRange(b.lo, b.hi)}</td><td class="num">${fmtRange(cl, ch)}</td></tr>`)).join("");
  })()}</tbody></table>`;
  const entryRows = costs
    .map((c) => `<tr${c.excluded ? ' class="excluded"' : ""}><td>${esc(c.block)}</td><td>${esc(c.label)}</td><td>${esc(c.role)}</td><td>${esc(c.model)}${c.modelBasis === "role file" ? " <span class=\"sub\">(role file)</span>" : ""}</td><td class="num">${c.low == null ? "<em>not recorded</em>" : fmtRange(c.low, c.high)}</td><td>${c.basis}${c.excluded ? `; <em>not counted: ${esc(c.excluded)}</em>` : ""}</td><td class="raw">${esc(c.raw)}</td></tr>`)
    .join("");

  // --- open now ---
  const withFaults = [...status].reverse().find((b) => /Known (open )?faults|Open faults/i.test(b.body));
  let faults: string[] = [];
  if (withFaults) {
    const lines = withFaults.body.split("\n");
    const i = lines.findIndex((l) => /Known (open )?faults|Open faults/i.test(l));
    const rest: string[] = [];
    for (let j = i; j < lines.length; j++) {
      if (j > i && (/^#/.test(lines[j]) || (!lines[j].trim() && rest.some((x) => /^\d+\.|^- /.test(x))) || (!lines[j].trim() && !/^###/.test(lines[i])))) break;
      rest.push(lines[j]);
    }
    const listed = rest.filter((l) => /^\s*(\d+\.|-)\s/.test(l));
    if (listed.length) {
      const items: string[] = [];
      for (const l of rest.slice(1)) {
        if (/^\s*(\d+\.|-)\s/.test(l)) items.push(l.replace(/^\s*(\d+\.|-)\s+/, ""));
        else if (items.length) items[items.length - 1] += " " + l.trim();
      }
      faults = items;
    } else {
      faults = rest.join(" ").replace(/^.*?(faults?[^.:]*[.:]\**)/i, "").split(/;\s*/).map((s) => s.trim().replace(/\.$/, "")).filter(Boolean);
    }
  }
  const withNext = [...status].reverse().find((b) => /\*\*Next\.?\*\*|^### Next|^\*\*Next:?\*\*/m.test(b.body));
  let nextText = "";
  if (withNext) {
    const m = withNext.body.match(/(?:\*\*Next\.?\*\*|\*\*Next:?\*\*|### Next\n)([\s\S]*?)(?:\n\s*\n|$)/);
    nextText = m ? m[1].trim().replace(/\s+/g, " ") : "";
  }
  const latestBlock = status.filter((b) => b.date).pop();
  const ownerRe = /\*\*Open (?:for|with) Dennis[^*]*\*\*([\s\S]*?)(?:\n\s*\n|$)/;
  const withOwner = [...status].reverse().find((b) => ownerRe.test(b.body));
  const ownerText = withOwner ? withOwner.body.match(ownerRe)![1].trim().replace(/\s+/g, " ") : "";

  // --- slices ---
  const slicesHtml = data.slices
    .map((s) => {
      const active = s.status === "in progress";
      const gate = active ? (failing.length ? `Gate not passed: check${failing.length > 1 ? "s" : ""} ${failing.map((c) => c.check).join(" and ")} fail in round ${last.round}.` : `All builder checks pass in round ${last.round}.`) : "";
      const ph = s.phase ? data.phases.find((p) => p.id === s.phase) : null;
      return `<li class="slice ${active ? "active" : "todo"}"><span class="sn">Slice ${s.id}</span><strong>${esc(s.name)}</strong><span class="sr">${esc(s.role)}</span><span class="st">${esc(s.status)}${ph ? `, since ${ph.start}` : ""}</span>${gate ? `<span class="gate">${esc(gate)}</span>` : ""}</li>`;
    })
    .join("");

  const filmstrips = viewJson
    .map((v, vi) => {
      const f = v.frames[v.frames.length - 1];
      if (!f) return "";
      return `<section class="viewer" data-view="${vi}" tabindex="0" aria-label="${esc(v.title)}: use left and right arrow keys or drag to move through snapshots">
  <header><h3>${esc(v.title)}</h3><span class="count">${v.frames.length} snapshots</span></header>
  <div class="stage" style="aspect-ratio:${f.w}/${f.h}"><img class="cur" src="${esc(f.m)}" alt="${esc(v.title)}, snapshot ${f.n ?? ""}" width="${f.w}" height="${f.h}" ${vi === 0 ? "" : 'loading="lazy"'} draggable="false"><img class="cmp" alt="" hidden draggable="false"><div class="wipe-line" hidden></div><span class="cmp-label" hidden></span></div>
  <p class="cap"><span class="c-n">#${f.n ?? ""}</span> <span class="c-label">${esc(f.label)}</span> · <span class="c-date">${f.date}</span> · <code class="c-commit">${esc(f.commit)}</code> <a class="c-full" href="${esc(f.full)}">full-size render</a><br><span class="c-note">${esc(f.note)}</span></p>
  <div class="ctl"><button type="button" class="prev" aria-label="Previous snapshot">‹</button><input type="range" class="pos" min="0" max="${v.frames.length - 1}" value="${v.frames.length - 1}" aria-label="Snapshot"><button type="button" class="next" aria-label="Next snapshot">›</button><label class="cmpl"><input type="checkbox" class="cmpbox"> compare with first</label></div>
  <div class="strip" role="list">${v.frames.map((fr, i) => `<button type="button" role="listitem" class="th${i === v.frames.length - 1 ? " on" : ""}" data-i="${i}" title="#${fr.n ?? ""} ${esc(fr.label)} (${fr.date})"><img src="${esc(fr.s)}" alt="" loading="lazy" width="80" height="${Math.round((80 * fr.h) / fr.w)}"></button>`).join("")}</div>
</section>`;
    })
    .join("\n");

  const noteList = notes.length
    ? `<ol class="notes">${notes.map((n) => `<li><strong>Round ${String(n.round).padStart(2, "0")}:</strong> ${md(n.text)} <span class="src">${esc(n.source)}</span></li>`).join("")}</ol>`
    : "";

  const headline = `<p class="headline"><strong>QA round ${String(last.round).padStart(2, "0")}</strong> (${day(last.date)}): overall <strong class="big">${fmt1(last.overall)}</strong> of 100 <span class="sub">(mean of the builders' checks 1 and 3 to 7)</span>.</p>
<ul class="hl-checks">${last.checks
    .map((c) => {
      if (c.status === "judge_only") return `<li class="na"><span class="ic">–</span> ${c.check} ${esc(CHECK_SHORT[c.check] ?? c.name)}: judged separately</li>`;
      const extra = c.check === 1 && last.neutral ? ` (fitted pace; ${fmt1(last.neutral.average)} at neutral pace, ${last.neutral.wouldPass ? "would pass" : "would fail"})` : "";
      return `<li class="${c.pass ? "pass" : "fail"}"><span class="ic">${c.pass ? "✓" : "✗"}</span> ${c.check} ${esc(CHECK_SHORT[c.check] ?? c.name)}: ${fmt1(c.score)} ${c.pass ? "pass" : "fail"}${extra}</li>`;
    })
    .join("")}</ul>
<p class="sub">Source: <code>${esc(last.file)}</code>. ${curSlice ? `Slice ${curSlice.id} gate: ${failing.length ? `not passed (check${failing.length > 1 ? "s" : ""} ${failing.map((c) => c.check).join(" and ")})` : "all builder checks pass"}.` : ""}</p>`;

  const sources = [
    "docs/qa/round-NN.scores.json (scores, pass and fail, the scorer's own notes per check)",
    "docs/qa/round-NN.md (section \"Failures in plain words\")",
    "docs/progress/timeline.jsonl and renders/progress/ (snapshots; only our own renders)",
    "docs/decisions.md (decision headings)",
    "docs/status.md (work blocks, agent run log, faults, next steps)",
    "docs/progress/report_data.json (phase and slice names, featured decisions, wording of phase summaries)",
    "CLAUDE.md (project summary)",
  ];

  const css = CSS;
  const js = JS;
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>Progress report: ${esc(data.project.title)}</title>
<style>${css}</style>
</head>
<body>
<a class="skip" href="#scores">Skip to scores</a>
<header class="mast">
  <div class="wrap">
    <p class="kicker">Progress report · generated from the project's records</p>
    <h1>${esc(data.project.title)}</h1>
    <p class="lede">${data.project.summary.map(md).join(" ")} <span class="src">${esc(data.project.summarySource)}</span></p>
    <dl class="meta">
      <div><dt>Phase now</dt><dd>${esc(curPhase.name)}</dd></div>
      <div><dt>Slice now</dt><dd>${curSlice ? `${curSlice.id} of ${data.slices.length}: ${esc(curSlice.name)}` : "none"}</dd></div>
      <div><dt>Data as of</dt><dd>${asOf} <span class="sub">(latest decision ${latestDecision?.id ?? ""}, latest snapshot ${latestSnap?.snapshot != null ? "#" + latestSnap.snapshot : latestSnap?.label ?? ""})</span></dd></div>
      <div><dt>Records</dt><dd>${rounds.length} QA rounds, ${decisions.length} decisions, ${timeline.length} timeline entries</dd></div>
    </dl>
    <div class="hl">${headline}</div>
  </div>
</header>
<nav class="toc" aria-label="Sections"><div class="wrap"><a href="#build">Build</a><a href="#scores">Scores</a><a href="#views">Same view over time</a><a href="#timeline">Timeline</a><a href="#cost">Cost</a><a href="#open">Open now</a><button type="button" id="theme" aria-label="Colour theme">Theme: auto</button></div></nav>
<main class="wrap">

<section id="build">
  <h2>The build, slice by slice</h2>
  <p>The plant is built as vertical slices; each must pass the checks for its scope before the next starts. <span class="src">${esc(data.slicesSource)}</span></p>
  <ol class="slices">${slicesHtml}</ol>
</section>

<section id="scores">
  <h2>Scores over QA rounds</h2>
  <p>Every round, the scorer runs seven checks on the current build; the overall score is the mean of the six that the builders run (check 2, the holdout prediction, is judged separately). Checks 4 to 6 were not run before round 05 and counted as 0, which is part of the early rise.</p>
  <figure>${overallChart(model, notes)}<figcaption>Overall score, 0 to 100. Hover or focus a point for the round's commit and passing checks. Numbered notes explain drops, in the round's own words.</figcaption></figure>
  ${noteList}
  <h3>Per check</h3>
  <p class="legend"><span class="lg pass"></span> pass <span class="lg fail"></span> fail <span class="lg notrun"></span> not run. Check 1 shows two lines: the scored figure at the fitted worker pace, and the unscored figure at neutral pace 1.0, which the project reports beside it because the fitted pace sits on its bound (D039).</p>
  <div class="multiples">${[1, 2, 3, 4, 5, 6, 7].map((c) => smallMultiple(model, c)).join("")}</div>
  <details class="tbl"><summary>All scores as a table</summary><div class="scroll">${scoreTable(model)}</div></details>
</section>

<section id="views">
  <h2>The same view over time</h2>
  <p>From snapshot 07 on, every snapshot renders the same fixed cameras at simulated time 1800 s, so they compare one to one. Drag across an image, use the slider, or focus a viewer and use the arrow keys (Home and End jump to first and last). "Compare with first" puts the earliest snapshot over the current one with a wipe you can drag.</p>
  <p class="sub">${md(data.viewsNote)} <span class="src">docs/progress/timeline.jsonl, renders/progress/</span></p>
  ${filmstrips}
</section>

<section id="timeline">
  <h2>What was done</h2>
  <p>Phases from the project plan, then each day's QA rounds, the decisions that carry the story and the snapshots taken. Decision headings are quoted from <code>docs/decisions.md</code>; failures, shortfalls and withdrawn rulings are marked rather than left out. Other decisions of each day are folded away.</p>
  <figure>${swimlane(model, ws, decWs, flags)}<figcaption>Every decision by workstream (classified by words in its heading) and day; vertical rules are QA rounds. <span class="lg dec"></span> decision <span class="lg shortfall"></span> heading reports a shortfall <span class="lg withdrawn"></span> withdrawn or rejected.</figcaption></figure>
  ${timelineHtml}
</section>

<section id="cost">
  <h2>What it cost</h2>
  <p>${md(data.costNote)}</p>
  <p class="totals">Recorded so far: <strong>${fmtRange(totLo, totHi)}</strong> agent tokens across ${totRuns} recorded entries; <strong>${totMissing}</strong> entries carry no figure and are not estimated here.</p>
  <ul class="extra">${data.costExtra.map((e) => `<li><strong>${esc(e.label)}:</strong> ${md(e.note)} <span class="src">${esc(e.source)}</span></li>`).join("")}</ul>
  <figure>${costChart(perBlock)}<figcaption>Cumulative tokens recorded, by work block. Source: docs/status.md.</figcaption></figure>
  <div class="two">
    <div><h3>By role</h3>${groupTable(byRole, "Role")}</div>
    <div><h3>By model</h3>${groupTable(byModel, "Model")}<p class="sub">"From role file" means the status entry names no model and the role's definition in <code>.claude/agents/</code> sets it.</p></div>
  </div>
  <h3>By work block</h3>
  <div class="scroll">${blockTable}</div>
  <details class="tbl"><summary>Every entry as parsed (${costs.length})</summary><div class="scroll"><table class="cost entries"><thead><tr><th>Block</th><th>Run</th><th>Role</th><th>Model</th><th class="num">Tokens</th><th>Basis</th><th>Recorded text</th></tr></thead><tbody>${entryRows}</tbody></table></div></details>
</section>

<section id="open">
  <h2>What is open now</h2>
  <h3>Failing checks in round ${String(last.round).padStart(2, "0")}</h3>
  <ul class="fails">${failing.map((c) => `<li><strong>${c.check} ${esc(CHECK_SHORT[c.check] ?? c.name)}: ${fmt1(c.score)}</strong><ul>${(last.plainFailures.filter((f) => f.startsWith(`Check ${c.check}:`)).length ? last.plainFailures.filter((f) => f.startsWith(`Check ${c.check}:`)) : c.failures).map((f) => `<li>${md(f.replace(/^Check \d+:\s*/, ""))}</li>`).join("")}</ul></li>`).join("")}</ul>
  <p class="src">${esc(last.file.replace(".scores.json", ".md"))}, "Failures in plain words"</p>
  ${faults.length ? `<h3>Open faults as last listed</h3><ol class="faults">${faults.map((f) => `<li>${md(f)}</li>`).join("")}</ol><p class="src">docs/status.md, "${esc(clean(withFaults!.heading))}"</p>` : ""}
  ${nextText ? `<h3>Next, as last planned</h3><p>${md(nextText)}</p><p class="src">docs/status.md, "${esc(clean(withNext!.heading))}"</p>` : ""}
  ${ownerText ? `<h3>Waiting on the owner's decision</h3><p>${md(ownerText)}</p><p class="src">docs/status.md, "${esc(clean(withOwner!.heading))}"</p>` : ""}
  ${latestBlock ? `<h3>Latest status entry</h3><p><strong>${md(latestBlock.heading)}</strong></p><p class="src">docs/status.md</p>` : ""}
  <h3>Most recent decisions</h3><ul class="decs">${decisions.slice(-5).reverse().map(decisionLi).join("")}</ul>
</section>

</main>
<footer class="wrap foot">
  <h2>Sources</h2>
  <ul>${sources.map((s) => `<li>${esc(s)}</li>`).join("")}</ul>
  <p>Generated by <code>tools/progress_report.ts</code> (<code>npm run report:progress</code>). Do not edit this file by hand; wording lives in <code>docs/progress/report_data.json</code>. Holdout targets are not read and not shown. Period photographs are reference only and do not appear on this page.</p>
</footer>
<script type="application/json" id="views-data">${JSON.stringify(viewJson).replace(/</g, "\\u003c")}</script>
<script>${js}</script>
</body>
</html>
`;
  return { html, thumbBytes, images: imgPaths.length };
}

// ---------------------------------------------------------------------------------------------
// Styles and script (inline; no external requests)

const CSS = `
:root{--bg:#f5f0e6;--paper:#fbf8f1;--ink:#24201b;--ink2:#5b5248;--rule:#d8cfbf;--grid:#e6ddcc;--accent:#8c2f1c;--pass:#2f5d3a;--fail:#a2361f;--na:#8a8173;--band:#d9c9ad;--code:#efe7d7;
--serif:"Iowan Old Style","Palatino Linotype",Palatino,"Book Antiqua",Georgia,serif;--sans:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
:root[data-theme=dark]{--bg:#181613;--paper:#211e1a;--ink:#ece5d8;--ink2:#b3a998;--rule:#3d372f;--grid:#2f2a24;--accent:#e08a6d;--pass:#8cc79a;--fail:#f0896e;--na:#8f877a;--band:#4a4032;--code:#2c2822}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]){--bg:#181613;--paper:#211e1a;--ink:#ece5d8;--ink2:#b3a998;--rule:#3d372f;--grid:#2f2a24;--accent:#e08a6d;--pass:#8cc79a;--fail:#f0896e;--na:#8f877a;--band:#4a4032;--code:#2c2822}}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 var(--serif)}
.wrap{max-width:1100px;margin:0 auto;padding:0 20px}
a{color:var(--accent)}
code{font:0.86em ui-monospace,SFMono-Regular,Menlo,monospace;background:var(--code);padding:0 3px;border-radius:3px}
h1,h2,h3,h4{font-family:var(--serif);font-weight:600;line-height:1.2}
h1{font-size:clamp(1.8rem,4vw,2.6rem);margin:.2em 0 .3em;letter-spacing:.01em}
h2{font-size:1.6rem;margin:2.2em 0 .5em;padding-top:.6em;border-top:3px double var(--rule)}
h3{font-size:1.2rem;margin:1.6em 0 .5em}
h4{font-size:1rem;margin:.2em 0}
.skip{position:absolute;left:-999px}.skip:focus{left:10px;top:10px;background:var(--paper);padding:6px}
.mast{background:var(--paper);border-bottom:1px solid var(--rule);padding:28px 0 20px}
.kicker{font:600 .78rem var(--sans);letter-spacing:.12em;text-transform:uppercase;color:var(--ink2);margin:0}
.lede{max-width:52em;font-size:1.06rem}
.meta{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:8px 24px;margin:14px 0;font-family:var(--sans);font-size:.9rem}
.meta dt{color:var(--ink2);font-size:.75rem;text-transform:uppercase;letter-spacing:.08em}.meta dd{margin:0}
.hl{border:1px solid var(--rule);border-left:4px solid var(--accent);background:var(--bg);padding:12px 16px;margin-top:12px}
.headline{margin:0 0 6px;font-size:1.08rem}.big{font-size:1.5rem}
.hl-checks{list-style:none;padding:0;margin:6px 0;display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:2px 18px;font-family:var(--sans);font-size:.9rem}
.ic{display:inline-block;width:1.2em;font-weight:700}
li.pass .ic,td.pass,.badge.pass{color:var(--pass)}li.fail .ic,td.fail,.badge.fail{color:var(--fail)}li.na,td.na{color:var(--na)}
.sub{color:var(--ink2);font-size:.88em}
.src{color:var(--ink2);font:.75rem var(--sans)}
.toc{position:sticky;top:0;z-index:5;background:color-mix(in srgb,var(--bg) 92%,transparent);backdrop-filter:blur(4px);border-bottom:1px solid var(--rule);font-family:var(--sans);font-size:.9rem}
.toc .wrap{display:flex;gap:16px;align-items:center;overflow-x:auto;white-space:nowrap;padding-top:8px;padding-bottom:8px}
.toc a{color:var(--ink);text-decoration:none}.toc a:hover{color:var(--accent)}
#theme{margin-left:auto;font:inherit;background:var(--paper);color:var(--ink);border:1px solid var(--rule);border-radius:4px;padding:3px 9px;cursor:pointer}
.slices{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px}
.slice{background:var(--paper);border:1px solid var(--rule);padding:10px 12px;display:flex;flex-direction:column;gap:3px;font-size:.93rem}
.slice.active{border-color:var(--accent);box-shadow:inset 0 3px 0 var(--accent)}
.slice.todo{opacity:.72;border-style:dashed}
.sn{font:600 .72rem var(--sans);text-transform:uppercase;letter-spacing:.1em;color:var(--ink2)}
.sr,.st{font-size:.85rem;color:var(--ink2)}.gate{font:.8rem var(--sans);color:var(--fail)}
figure{margin:12px 0}figcaption{font:.82rem var(--sans);color:var(--ink2)}
.chart{width:100%;height:auto;display:block;font-family:var(--sans)}
.chart .grid{stroke:var(--grid);stroke-width:1}
.chart .tick{fill:var(--ink2);font-size:11px}
.chart .axis-label{fill:var(--ink2);font-size:11px}
.chart .series{fill:none;stroke:var(--ink);stroke-width:2;stroke-linejoin:round}
.chart .series.neutral{stroke:var(--accent);stroke-dasharray:4 3}
.chart .series.hi{stroke:var(--ink2);stroke-dasharray:3 3}
.chart .band{fill:var(--band);opacity:.6}
.chart .dot{fill:var(--ink);stroke:var(--paper);stroke-width:2}
.chart .hit{fill:transparent}
.chart .pt:focus{outline:none}.chart .pt:focus .dot,.chart .pt:hover .dot,.chart .pt:hover .m{stroke:var(--accent);stroke-width:3}
.chart .val{fill:var(--ink);font-size:12px;font-weight:600}
.chart .note-mark{fill:var(--accent)}
.chart .end-label{fill:var(--ink2);font-size:10px}
.chart .m{stroke-width:2}
.chart .m.pass{fill:var(--pass);stroke:var(--paper)}
.chart .m.fail{fill:var(--paper);stroke:var(--fail)}
.chart .m.notrun{fill:var(--paper);stroke:var(--na);stroke-dasharray:2 2}
.chart .m.dec{fill:var(--ink);stroke:var(--paper)}
.chart .m.dec.shortfall{fill:var(--paper);stroke:var(--fail)}
.chart .m.dec.withdrawn{fill:var(--accent);stroke:var(--accent)}
.chart .lane{fill:var(--ink);font-size:11px}
.chart .qa-rule{stroke:var(--accent);stroke-width:1;stroke-dasharray:2 3;opacity:.7}
.chart .qa-label{fill:var(--accent);font-size:9px}
.notes{font-size:.92rem}
.legend{font:.82rem var(--sans);color:var(--ink2)}
.lg{display:inline-block;width:10px;height:10px;border-radius:50%;vertical-align:-1px;margin:0 3px 0 10px;border:2px solid var(--ink)}
.lg.pass{background:var(--pass);border-color:var(--pass)}.lg.fail{background:var(--paper);border-color:var(--fail)}.lg.notrun{border-color:var(--na);border-style:dashed}
.lg.dec{background:var(--ink)}.lg.shortfall{background:var(--paper);border-color:var(--fail)}.lg.withdrawn{background:var(--accent);border-color:var(--accent)}
.multiples{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px}
.sm{background:var(--paper);border:1px solid var(--rule);padding:8px 10px}
.sm h4{font:600 .86rem var(--sans);margin-bottom:4px}
.sm .cn{display:inline-block;min-width:1.4em;height:1.4em;line-height:1.4em;text-align:center;border-radius:50%;background:var(--ink);color:var(--paper);font-size:.72rem;margin-right:3px}
.sm .now{font-weight:700}.sm .sub{display:block;font-weight:400;font-size:.74rem}
.badge{font-size:.72rem;font-weight:700}
.judge-note{font-size:.86rem;color:var(--ink2)}
.scroll{overflow-x:auto}
table{border-collapse:collapse;font:.84rem var(--sans);width:100%}
caption{caption-side:bottom;text-align:left;color:var(--ink2);font-size:.75rem;padding-top:4px}
th,td{border-bottom:1px solid var(--rule);padding:4px 6px;text-align:left;vertical-align:top}
thead th{border-bottom:2px solid var(--ink2);font-weight:600}
.scores td{text-align:right;white-space:nowrap}.scores .np{display:block;color:var(--accent);font-size:.75rem}
.scores tr.overall td,.scores tr.overall th{font-weight:700;border-top:2px solid var(--ink2)}
.num{text-align:right;white-space:nowrap}
details.tbl{margin:12px 0}summary{cursor:pointer;font-family:var(--sans);font-size:.9rem;color:var(--accent)}
.viewer{background:var(--paper);border:1px solid var(--rule);padding:12px;margin:16px 0}
.viewer:focus{outline:2px solid var(--accent);outline-offset:2px}
.viewer header{display:flex;justify-content:space-between;align-items:baseline}.viewer h3{margin:0 0 8px}.count{font:.8rem var(--sans);color:var(--ink2)}
.stage{position:relative;width:100%;background:#000;overflow:hidden;cursor:ew-resize;touch-action:pan-y;user-select:none}
.stage img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
.stage img.cmp{clip-path:inset(0 50% 0 0)}
.stage [hidden]{display:none!important}
.wipe-line{position:absolute;top:0;bottom:0;left:50%;width:2px;background:#fff;box-shadow:0 0 0 1px #0008}
.cmp-label{position:absolute;left:8px;top:8px;font:.75rem var(--sans);background:#000a;color:#fff;padding:2px 6px}
.cap{font:.85rem var(--sans);margin:8px 0}.c-n{font-weight:700}.c-note{color:var(--ink2)}
.ctl{display:flex;gap:8px;align-items:center;font:.85rem var(--sans)}
.ctl input[type=range]{flex:1;accent-color:var(--accent)}
.ctl button{font:1.2rem var(--sans);width:2.2em;height:2em;background:var(--bg);color:var(--ink);border:1px solid var(--rule);border-radius:4px;cursor:pointer}
.strip{display:flex;gap:4px;overflow-x:auto;padding:8px 0 2px;scroll-snap-type:x proximity}
.th{flex:0 0 auto;padding:0;border:2px solid transparent;background:none;cursor:pointer;scroll-snap-align:center;line-height:0}
.th img{width:80px;height:auto;display:block;background:#0002}
.th.on{border-color:var(--accent)}
.phase{border-left:3px solid var(--rule);padding-left:16px;margin:20px 0}
.phase .dates{font:.85rem var(--sans);color:var(--ink2);margin-top:-6px}
.day h4{font:600 .85rem var(--sans);color:var(--ink2);margin:14px 0 4px}
.day ul,.decs{list-style:none;padding:0;margin:0}
.day li,.decs li{padding:3px 0;font-size:.93rem}
.did{display:inline-block;font:600 .74rem var(--sans);background:var(--code);padding:1px 5px;border-radius:3px;min-width:3.6em;text-align:center}
li.qa .did{background:var(--accent);color:var(--paper)}
.ws{font:.72rem var(--sans);color:var(--ink2);text-transform:uppercase;letter-spacing:.05em}
li.dec.featured{font-weight:600}
.flag{font:600 .7rem var(--sans);padding:0 4px;border-radius:3px;white-space:nowrap}
.flag.withdrawn{background:var(--accent);color:var(--paper)}.flag.shortfall{border:1px solid var(--fail);color:var(--fail)}
.snap{font-size:.86rem;color:var(--ink2)}
li.more{padding-left:4.2em}
.totals{font-size:1.05rem}
.two{display:grid;grid-template-columns:1fr 1fr;gap:20px}
.barcol{width:28%}.bar{display:inline-block;height:9px;background:var(--ink);vertical-align:middle}.bar.hi{background:var(--band)}
.vh{position:absolute;left:-999px}
tr.excluded td{color:var(--na);text-decoration:line-through}
.entries .raw{color:var(--ink2);font-size:.75rem;min-width:18em}
.fails>li{margin:6px 0}.fails ul{font-size:.9rem}
.faults li{margin:3px 0;font-size:.93rem}
.foot{border-top:3px double var(--rule);margin-top:40px;padding-bottom:40px;font-size:.88rem;color:var(--ink2)}
.foot h2{border:0;font-size:1.1rem;margin-top:1em}
@media (max-width:700px){.chart.wide .tick,.chart.wide .axis-label{font-size:20px}.chart.wide .val{font-size:22px}.chart.wide .dot{r:7px}.chart.swim .tick,.chart.swim .lane{font-size:13px}body{font-size:15px}.two{grid-template-columns:1fr}.wrap{padding:0 12px}.swim{min-width:720px}.ctl .cmpl{font-size:.75rem}h2{font-size:1.35rem}}
@media print{.toc,.ctl,.strip,#theme,.skip{display:none!important}body{background:#fff;color:#000;font-size:11pt}.mast,.viewer,.sm,.slice{background:#fff}details{display:block}details>*{display:block}h2{break-before:auto}.viewer,.sm,figure{break-inside:avoid}a{color:#000}.stage{background:#fff}}
`;

const JS = `
(function(){
  var root=document.documentElement, btn=document.getElementById('theme');
  var modes=['auto','light','dark'], cur='auto';
  try{cur=localStorage.getItem('hp-theme')||'auto'}catch(e){}
  function apply(){ if(cur==='auto') root.removeAttribute('data-theme'); else root.setAttribute('data-theme',cur); btn.textContent='Theme: '+cur; }
  apply();
  btn.addEventListener('click',function(){cur=modes[(modes.indexOf(cur)+1)%3]; try{localStorage.setItem('hp-theme',cur)}catch(e){} apply();});

  var views=JSON.parse(document.getElementById('views-data').textContent);
  document.querySelectorAll('.viewer').forEach(function(el){
    var v=views[+el.dataset.view], fr=v.frames, i=fr.length-1, wipe=50, cmp=false;
    var img=el.querySelector('img.cur'), cimg=el.querySelector('img.cmp'), line=el.querySelector('.wipe-line'), clab=el.querySelector('.cmp-label');
    var pos=el.querySelector('.pos'), strip=el.querySelector('.strip'), thumbs=strip.querySelectorAll('.th'), stage=el.querySelector('.stage');
    var q=function(s){return el.querySelector(s)};
    function preload(k){ if(k>=0&&k<fr.length){var im=new Image(); im.src=fr[k].m;} }
    function show(k,scroll){
      i=Math.max(0,Math.min(fr.length-1,k)); var f=fr[i];
      img.src=f.m; img.alt=v.title+', snapshot '+(f.n==null?'':f.n);
      q('.c-n').textContent='#'+(f.n==null?'':f.n); q('.c-label').textContent=f.label; q('.c-date').textContent=f.date;
      q('.c-commit').textContent=f.commit; q('.c-full').href=f.full; q('.c-note').textContent=(f.backfilled?'Backfilled: development render of that commit, view may differ. ':'')+f.note;
      pos.value=i; thumbs.forEach(function(t,j){t.classList.toggle('on',j===i)});
      if(scroll!==false){var t=thumbs[i]; if(t) strip.scrollLeft=t.offsetLeft-strip.clientWidth/2+t.clientWidth/2;}
      preload(i-1); preload(i+1);
    }
    function setCmp(on){ cmp=on; cimg.hidden=line.hidden=clab.hidden=!on;
      if(on){cimg.src=fr[0].m; clab.textContent='left: #'+(fr[0].n==null?'':fr[0].n)+' ('+fr[0].date+')  |  right: selected'; setWipe(wipe);} }
    function setWipe(p){ wipe=Math.max(0,Math.min(100,p)); cimg.style.clipPath='inset(0 '+(100-wipe)+'% 0 0)'; line.style.left=wipe+'%'; }
    pos.addEventListener('input',function(){show(+pos.value)});
    q('.prev').addEventListener('click',function(){show(i-1)});
    q('.next').addEventListener('click',function(){show(i+1)});
    q('.cmpbox').addEventListener('change',function(e){setCmp(e.target.checked)});
    thumbs.forEach(function(t){t.addEventListener('click',function(){show(+t.dataset.i,false)})});
    el.addEventListener('keydown',function(e){
      if(e.target.tagName==='INPUT'&&e.target.type==='range') return;
      var k=e.key; if(k==='ArrowLeft'){show(i-1);e.preventDefault()} else if(k==='ArrowRight'){show(i+1);e.preventDefault()}
      else if(k==='Home'){show(0);e.preventDefault()} else if(k==='End'){show(fr.length-1);e.preventDefault()}
    });
    var drag=null;
    stage.addEventListener('pointerdown',function(e){ drag={x:e.clientX,i:i}; stage.setPointerCapture(e.pointerId); if(cmp) setWipe((e.clientX-stage.getBoundingClientRect().left)/stage.clientWidth*100); });
    stage.addEventListener('pointermove',function(e){ if(!drag) return;
      if(cmp){ setWipe((e.clientX-stage.getBoundingClientRect().left)/stage.clientWidth*100); return; }
      var step=Math.max(12,stage.clientWidth/Math.max(8,fr.length)); var k=drag.i+Math.round((e.clientX-drag.x)/step); if(k!==i) show(k); });
    function end(){drag=null} stage.addEventListener('pointerup',end); stage.addEventListener('pointercancel',end);
  });
})();
`;

// ---------------------------------------------------------------------------------------------

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const model = buildModel();
  const { html, thumbBytes, images } = await render(model, { thumbs: !args.includes("--no-thumbs") });
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(join(OUT_DIR, "index.html"), html);
  const budget = model.data.thumbs.budgetBytes;
  console.log(
    `wrote docs/progress/index.html (${(Buffer.byteLength(html) / 1024).toFixed(0)} KiB): ${model.rounds.length} rounds, ${model.timeline.length} timeline entries, ${model.decisions.length} decisions, ${model.costs.length} cost entries; ${images} images, thumbnails ${(thumbBytes / 1e6).toFixed(2)} MB` +
      (thumbBytes > budget ? ` (OVER the ${(budget / 1e6).toFixed(1)} MB budget: lower thumbs.mediumWidth or quality in report_data.json)` : ""),
  );
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
