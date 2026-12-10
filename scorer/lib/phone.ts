// Phone result path for check 6 (scorer v0.5, QA round 06 N6/N9.1). The project cannot measure a
// phone itself; the owner runs `?perf=1` on a real iPhone (docs/qa/phone_run.md), the page shows a
// result code, and the owner enters it with `npm run phone:record`, which writes
// docs/qa/phone/round-NN.phone.json. Check 6 reads those records. The figures are OWNER-REPORTED:
// the scorer verifies the code's checksum, its build commit and its internal consistency, never
// the measurement itself.
//
// Result code, version 2 (the page must produce it; the request to the frontend is in scorer.md):
//
//   HP6/2 | c 1a2b3c4 | dur 60.0/60 | n 3580 | med 59.9 | low1 41.2 | p99 45.0 | max 83ms | long 0
//     | ready 1.2s | built 2.9s | complete 9.8s | low/webgl2 | 1170x2532 | d 0C1F5A2E | k 9B04D1E7
//
//   c      build commit, 7 hex digits of `git rev-parse --short=7 HEAD` at build time; a trailing
//          "+" marks a build from a tree with modified tracked files (never counted)
//   dur    measured tour seconds (sum of the frame intervals, 1 decimal) / requested perfSeconds
//   n      frames measured
//   med, low1, p99   fps: median, 1000 / mean of the slowest 1 %, 99th percentile (check 6 definitions)
//   max    longest frame, ms;  long   frames over 100 ms
//   ready, built, complete   seconds from navigation; "-" when the stage was not reached
//   tier/backend, drawing-buffer size in device pixels
//   d      CRC-32 of the device text the page shows ("<screen>; <userAgent>"), 8 hex digits
//   k      CRC-32 of the canonical text of all fields before it, 8 hex digits
// Canonical text: the fields before "k", each with ALL whitespace removed and lower-cased, joined
// by "|" ("max 83 ms" and "max 83ms" are the same field; a misread digit or letter is caught). CRC-32 is IEEE 802.3 (reflected polynomial
// 0xEDB88320, initial value and final xor 0xFFFFFFFF; "123456789" -> CBF43926), the zlib crc32.

import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const PHONE_CODE_VERSION = "HP6/2";
export const PHONE_RECORD_SCHEMA = "hp-phone-record/1";
export const PHONE_DIR = join("docs", "qa", "phone");
/** Shortest requested tour that counts (the page's default; the desktop tour is about 20 s, a phone throttles over minutes). */
export const PHONE_MIN_TOUR_S = 60;
/** Tiers that are "reduced" (checklist 6: "on a reduced quality tier"); "high" is the desktop tier. */
export const REDUCED_TIERS = ["low", "medium"] as const;
export const PHONE_FPS = 30;
export const OWNER_REPORTED_NOTE = "phone figures are owner-reported from the ?perf=1 result code; the scorer checks the code's checksum, build commit and internal consistency, not the measurement itself (not machine-verified)";
/**
 * Paths whose changes cannot alter the served bundle (the phone measures `npm run build:ui`, which
 * bundles ui/, world/, sim/ and assets/ with the root package files). A record for an earlier
 * commit counts only when every path changed since lies under one of these (see buildRelation).
 */
export const NON_BUILD_PATHS = ["docs/", "renders/", "scorer/", ".claude/", "CLAUDE.md", "README.md"];

// ------------------------------------------------------------------ CRC-32
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

/** CRC-32 (IEEE) of the UTF-8 bytes of s, as 8 upper-case hex digits. */
export function crc32Hex(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return ((c ^ 0xffffffff) >>> 0).toString(16).toUpperCase().padStart(8, "0");
}

const norm = (s: string) => s.trim().replace(/\s+/g, " ");
export const canonicalOf = (fields: string[]): string => fields.map((f) => f.replace(/\s+/g, "").toLowerCase()).join("|");
/** The device text as the page shows it, without an optional leading "Device:" label. */
export const normDevice = (s: string): string => norm(s.replace(/^\s*device:\s*/i, ""));

/**
 * Reference encoder of the HP6/2 code (what the `?perf=1` page must print; scorer.md v0.5 frontend
 * request). Numbers as the page rounds them: fps and seconds to 1 decimal, ms to an integer.
 */
export function formatPhoneCode(v: {
  commitShort: string; dirtyBuild: boolean; durationS: number; requestedS: number; frames: number; medianFps: number; low1Fps: number; p99Fps: number;
  maxFrameMs: number; longFrames: number; readyS: number | null; builtS: number | null; completeS: number | null; tier: string; backend: string; canvas: string;
}, deviceText: string): string {
  const f1 = (x: number) => x.toFixed(1);
  const s = (x: number | null) => (x === null ? "-" : `${x.toFixed(1)}s`);
  const fields = [
    PHONE_CODE_VERSION, `c ${v.commitShort}${v.dirtyBuild ? "+" : ""}`, `dur ${f1(v.durationS)}/${Math.round(v.requestedS)}`, `n ${v.frames}`,
    `med ${f1(v.medianFps)}`, `low1 ${f1(v.low1Fps)}`, `p99 ${f1(v.p99Fps)}`, `max ${Math.round(v.maxFrameMs)}ms`, `long ${v.longFrames}`,
    `ready ${s(v.readyS)}`, `built ${s(v.builtS)}`, `complete ${s(v.completeS)}`, `${v.tier}/${v.backend}`, v.canvas, `d ${crc32Hex(normDevice(deviceText))}`,
  ];
  return [...fields, `k ${crc32Hex(canonicalOf(fields))}`].join(" | ");
}

// ------------------------------------------------------------------ parsing
export interface PhoneCode {
  version: string;
  commitShort: string;
  dirtyBuild: boolean;
  durationS: number;
  requestedS: number;
  frames: number;
  medianFps: number;
  low1Fps: number;
  p99Fps: number;
  maxFrameMs: number;
  longFrames: number;
  readyS: number | null;
  builtS: number | null;
  completeS: number | null;
  tier: string;
  backend: string;
  canvas: string;
  deviceCrc: string;
  checksum: string;
}

export type ParseResult = { ok: true; code: PhoneCode; canonical: string } | { ok: false; problems: string[] };

const NUM = "(\\d+(?:\\.\\d+)?)";
/** Field patterns in order; each captures what the parser needs. */
const FIELDS: { name: string; re: RegExp }[] = [
  { name: "version", re: /^(hp6\/2)$/i },
  { name: "c", re: /^c ([0-9a-f]{7})(\+?)$/i },
  { name: "dur", re: new RegExp(`^dur ${NUM}/(\\d+)$`, "i") },
  { name: "n", re: /^n (\d+)$/i },
  { name: "med", re: new RegExp(`^med ${NUM}$`, "i") },
  { name: "low1", re: new RegExp(`^low1 ${NUM}$`, "i") },
  { name: "p99", re: new RegExp(`^p99 ${NUM}$`, "i") },
  { name: "max", re: new RegExp(`^max ${NUM} ?ms$`, "i") },
  { name: "long", re: /^long (\d+)$/i },
  { name: "ready", re: new RegExp(`^ready (?:${NUM} ?s|-)$`, "i") },
  { name: "built", re: new RegExp(`^built (?:${NUM} ?s|-)$`, "i") },
  { name: "complete", re: new RegExp(`^complete (?:${NUM} ?s|-)$`, "i") },
  { name: "tier/backend", re: /^([a-z]+)\/([a-z0-9]+)$/i },
  { name: "canvas", re: /^(\d+)x(\d+)$/i },
  { name: "d", re: /^d ([0-9a-f]{8})$/i },
  { name: "k", re: /^k ([0-9a-f]{8})$/i },
];

/** Parses and checks a result code: syntax, checksum, then internal consistency (all problems listed). */
export function parsePhoneCode(raw: string): ParseResult {
  const parts = raw.split("|").map(norm).filter((x, i, a) => !(x === "" && (i === 0 || i === a.length - 1)));
  if (parts.length > 0 && /^hp6$/i.test(parts[0])) {
    return { ok: false, problems: ["this is a version-1 code (\"HP6 | med ...\"): it carries no build commit, tour duration or checksum and cannot be recorded; the page must be updated to code HP6/2 (frontend request in docs/interfaces/scorer.md, v0.5)"] };
  }
  if (parts.length !== FIELDS.length) return { ok: false, problems: [`expected ${FIELDS.length} fields separated by "|" (${FIELDS.map((f) => f.name).join(", ")}), got ${parts.length}`] };
  const m: RegExpExecArray[] = [];
  const problems: string[] = [];
  parts.forEach((p, i) => {
    const r = FIELDS[i].re.exec(p);
    if (!r) problems.push(`field ${i + 1} (${FIELDS[i].name}): ${JSON.stringify(p)} does not match the expected form`);
    else m.push(r);
  });
  if (problems.length) return { ok: false, problems };
  const canonical = canonicalOf(parts.slice(0, -1));
  const want = crc32Hex(canonical);
  const got = m[15][1].toUpperCase();
  if (want !== got) return { ok: false, problems: [`checksum k ${got} does not match the fields (expected ${want}): a field was misread or mistyped; read the code again`] };
  const optS = (x: string | undefined) => (x === undefined ? null : Number(x));
  const code: PhoneCode = {
    version: PHONE_CODE_VERSION,
    commitShort: m[1][1].toLowerCase(),
    dirtyBuild: m[1][2] === "+",
    durationS: Number(m[2][1]),
    requestedS: Number(m[2][2]),
    frames: Number(m[3][1]),
    medianFps: Number(m[4][1]),
    low1Fps: Number(m[5][1]),
    p99Fps: Number(m[6][1]),
    maxFrameMs: Number(m[7][1]),
    longFrames: Number(m[8][1]),
    readyS: optS(m[9][1]),
    builtS: optS(m[10][1]),
    completeS: optS(m[11][1]),
    tier: m[12][1].toLowerCase(),
    backend: m[12][2].toLowerCase(),
    canvas: `${Number(m[13][1])}x${Number(m[13][2])}`,
    deviceCrc: m[14][1].toUpperCase(),
    checksum: got,
  };
  const inc = consistencyProblems(code);
  return inc.length ? { ok: false, problems: inc } : { ok: true, code, canonical };
}

/**
 * Relations the figures must satisfy if they come from one run of the page (rounding tolerances
 * from the code's precision: 0.1 fps, 0.1 s, 1 ms). They catch a checksum-valid code whose
 * figures cannot belong together; they do not prove the measurement.
 */
export function consistencyProblems(c: PhoneCode): string[] {
  const out: string[] = [];
  const tolFps = 0.1;
  if (c.frames <= 0) out.push("no frames measured (n 0)");
  if (c.requestedS < 5 || c.requestedS > 300) out.push(`requested tour ${c.requestedS} s is outside the page's range 5 to 300 s`);
  if (!(c.low1Fps <= c.p99Fps + tolFps)) out.push(`1 % low ${c.low1Fps} fps exceeds the 99th-percentile figure ${c.p99Fps} fps (the slowest 1 % cannot be faster than its boundary)`);
  if (!(c.p99Fps <= c.medianFps + tolFps)) out.push(`99th-percentile figure ${c.p99Fps} fps exceeds the median ${c.medianFps} fps`);
  if (c.low1Fps > 0 && !(c.maxFrameMs + 0.5 >= 1000 / (c.low1Fps + 0.05))) out.push(`longest frame ${c.maxFrameMs} ms is shorter than the mean of the slowest 1 % (${(1000 / c.low1Fps).toFixed(1)} ms)`);
  if (c.longFrames > c.frames) out.push(`frames over 100 ms (${c.longFrames}) exceed the frames measured (${c.frames})`);
  if (c.longFrames > 0 && c.maxFrameMs < 100) out.push(`${c.longFrames} frame(s) over 100 ms but the longest frame is ${c.maxFrameMs} ms`);
  if (c.longFrames === 0 && c.maxFrameMs > 101) out.push(`no frame over 100 ms but the longest frame is ${c.maxFrameMs} ms`);
  if (c.durationS > 0 && c.frames > 0) {
    const meanFps = c.frames / c.durationS;
    if (meanFps + tolFps + 0.5 < c.low1Fps) out.push(`mean rate ${meanFps.toFixed(1)} fps (n / dur) is below the 1 % low ${c.low1Fps} fps`);
    if (meanFps > 130) out.push(`mean rate ${meanFps.toFixed(1)} fps (n / dur) is above any phone display rate`);
    const meanMs = (1000 * c.durationS) / c.frames;
    if (meanMs > c.maxFrameMs + 1) out.push(`mean frame ${meanMs.toFixed(1)} ms (dur / n) is longer than the longest frame ${c.maxFrameMs} ms`);
  } else if (c.durationS <= 0) out.push("measured tour duration is 0 s");
  const stages = [c.readyS, c.builtS].filter((x): x is number => x !== null);
  if (c.completeS !== null && stages.some((s) => c.completeS! + 0.1 < s)) out.push(`load complete at ${c.completeS} s precedes ready/built (${stages.join(", ")} s)`);
  if (!["low", "medium", "high"].includes(c.tier)) out.push(`tier ${JSON.stringify(c.tier)} is not low, medium or high`);
  if (!["webgpu", "webgl2"].includes(c.backend)) out.push(`backend ${JSON.stringify(c.backend)} is not webgpu or webgl2`);
  return out;
}

// ------------------------------------------------------------------ device
export interface DeviceInfo {
  text: string;
  screen: string | null;
  userAgent: string | null;
  iPhone: boolean;
  /** Safari proper: an iPhone WebKit user agent with Version/ and Safari/, not Chrome, Firefox, Edge or Opera for iOS. */
  safari: boolean;
  safariVersion: string | null;
  /** iOS version in the user agent; Safari may freeze it (it is reported, never judged). */
  iosVersion: string | null;
  browser: string;
}

export function parseDevice(text: string): DeviceInfo {
  const t = normDevice(text);
  const semi = t.indexOf(";");
  const screen = semi > 0 && /^\d+x\d+@[\d.]+$/.test(t.slice(0, semi).trim()) ? t.slice(0, semi).trim() : null;
  const ua = screen ? t.slice(semi + 1).trim() : /mozilla\//i.test(t) ? t.slice(t.search(/mozilla\//i)) : null;
  const iPhone = !!ua && /\(iPhone;/.test(ua);
  const other = !!ua && /\b(CriOS|FxiOS|EdgiOS|OPiOS|OPT|GSA|DuckDuckGo)\//.test(ua);
  const ver = ua ? /\bVersion\/([\d.]+)/.exec(ua)?.[1] ?? null : null;
  const safari = iPhone && !other && ver !== null && /\bSafari\//.test(ua!) && /\bMobile\//.test(ua!);
  const ios = ua ? /iPhone OS (\d+(?:_\d+)*)/.exec(ua)?.[1]?.replace(/_/g, ".") ?? null : null;
  const browser = safari ? `Safari ${ver} (iPhone, iOS ${ios ?? "?"} as reported)` : ua ? (other ? `not Safari (${/\b(CriOS|FxiOS|EdgiOS|OPiOS|OPT|GSA|DuckDuckGo)\//.exec(ua)![1]})` : iPhone ? "iPhone browser not identified as Safari" : "not an iPhone") : "no user agent in the device text";
  return { text: t, screen, userAgent: ua, iPhone, safari, safariVersion: safari ? ver : null, iosVersion: ios, browser };
}

// ------------------------------------------------------------------ record
export interface PhoneRecord {
  schema: typeof PHONE_RECORD_SCHEMA;
  round: number;
  enteredBy: string;
  enteredAt: string;
  rawCode: string;
  rawDevice: string;
  /** Full hash the code's short commit resolves to in this repository at entry. */
  commit: string;
  code: PhoneCode;
  device: DeviceInfo;
  browser: string;
  backend: string;
  tier: string;
  viewport: string;
  loadTimesS: { ready: number | null; built: number | null; complete: number | null };
  medianFps: number;
  low1Fps: number;
  longFrames: number;
  frames: number;
  tourComplete: boolean;
  note: string;
}

/** A tour counts as complete when the load stage completed and the measured time reached the requested time (one frame of slack). */
export function tourComplete(c: PhoneCode): boolean {
  return c.completeS !== null && c.frames > 0 && c.durationS + c.maxFrameMs / 1000 + 0.1 >= c.requestedS;
}

export function buildRecord(a: { rawCode: string; rawDevice: string; enteredBy: string; enteredAt: string; round: number; commit: string }): { ok: true; record: PhoneRecord } | { ok: false; problems: string[] } {
  const p = parsePhoneCode(a.rawCode);
  if (!p.ok) return p;
  const problems: string[] = [];
  const dev = parseDevice(a.rawDevice);
  const dcrc = crc32Hex(dev.text);
  if (dcrc !== p.code.deviceCrc) problems.push(`device text does not match the code (CRC ${dcrc}, the code says ${p.code.deviceCrc}): paste the device line exactly as the page shows it (the "Copy code and device" button copies both)`);
  if (!a.enteredBy.trim()) problems.push("who entered the code (--by) is required");
  if (!/^[0-9a-f]{40}$/.test(a.commit) || !a.commit.startsWith(p.code.commitShort)) problems.push(`commit ${a.commit} does not resolve the code's build commit ${p.code.commitShort}`);
  if (problems.length) return { ok: false, problems };
  const c = p.code;
  return {
    ok: true,
    record: {
      schema: PHONE_RECORD_SCHEMA, round: a.round, enteredBy: a.enteredBy.trim(), enteredAt: a.enteredAt, rawCode: norm(a.rawCode), rawDevice: dev.text, commit: a.commit, code: c, device: dev,
      browser: dev.browser, backend: c.backend, tier: c.tier, viewport: c.canvas, loadTimesS: { ready: c.readyS, built: c.builtS, complete: c.completeS },
      medianFps: c.medianFps, low1Fps: c.low1Fps, longFrames: c.longFrames, frames: c.frames, tourComplete: tourComplete(c), note: OWNER_REPORTED_NOTE,
    },
  };
}

// ------------------------------------------------------------------ check 6
export type BuildRelation = { status: "current" | "build-identical" | "stale" | "unknown"; detail: string };

/**
 * How a record's build commit relates to the scored commit: "current" (the same commit),
 * "build-identical" (an ancestor, and every path changed since is under NON_BUILD_PATHS: the bundle
 * is the same), "stale" (another build: not counted), "unknown" (git cannot say: not counted).
 */
export function buildRelation(root: string, recordCommit: string, scored: string): BuildRelation {
  if (recordCommit === scored) return { status: "current", detail: `built at the scored commit ${scored.slice(0, 10)}` };
  const git = (args: string[]) => execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  try {
    git(["merge-base", "--is-ancestor", recordCommit, scored]);
  } catch {
    return { status: "stale", detail: `built at ${recordCommit.slice(0, 10)}, which is not an ancestor of the scored commit ${scored.slice(0, 10)}: stale, not counted` };
  }
  let changed: string[];
  try {
    changed = git(["diff", "--name-only", recordCommit, scored]).split("\n").filter(Boolean);
  } catch (e) {
    return { status: "unknown", detail: `git diff ${recordCommit.slice(0, 10)}..${scored.slice(0, 10)} failed (${(e as Error).message.split("\n")[0]}): not counted` };
  }
  const build = changed.filter((f) => !NON_BUILD_PATHS.some((p) => (p.endsWith("/") ? f.startsWith(p) : f === p)));
  if (build.length === 0) return { status: "build-identical", detail: `built at ${recordCommit.slice(0, 10)}; the ${changed.length} file(s) changed since lie only under ${NON_BUILD_PATHS.join(", ")}: the bundle is the scored one` };
  return { status: "stale", detail: `built at ${recordCommit.slice(0, 10)}; ${build.length} build input(s) changed since (${build.slice(0, 3).join(", ")}${build.length > 3 ? ", ..." : ""}): stale, not counted` };
}

export interface PhoneRecordEval {
  file: string;
  valid: boolean;
  problems: string[];
  relation: BuildRelation | null;
  counted: boolean;
  /** Why the record does or does not count for each budget. */
  qualifies: { loads: boolean; why: string };
  record: PhoneRecord | null;
}

export interface PhoneEvaluation {
  records: PhoneRecordEval[];
  loads: { met: boolean; measured: boolean; value: string; detail: string };
  fps: { met: boolean; measured: boolean; value: string; detail: string };
  note: string;
}

/** Fields of a stored record that must equal what its raw code and device text give (no hand edits). */
export const RECORD_FIGURE_FIELDS = ["commit", "code", "rawDevice", "tier", "backend", "viewport", "loadTimesS", "medianFps", "low1Fps", "longFrames", "frames", "tourComplete"] as const;

/**
 * Re-checks a stored record: its raw code and device text must still parse and verify, and the
 * stored figure fields must equal the parsed ones. Returns the record rebuilt from the raw inputs
 * (the scorer judges that, never the stored figures).
 */
export function recheckRecord(rec: unknown): { problems: string[]; record: PhoneRecord | null } {
  const r = rec as Partial<PhoneRecord> | null;
  if (!r || typeof r !== "object") return { problems: ["not an object"], record: null };
  if (r.schema !== PHONE_RECORD_SCHEMA) return { problems: [`schema must be ${PHONE_RECORD_SCHEMA}`], record: null };
  const b = buildRecord({ rawCode: String(r.rawCode ?? ""), rawDevice: String(r.rawDevice ?? ""), enteredBy: String(r.enteredBy ?? ""), enteredAt: String(r.enteredAt ?? ""), round: Number(r.round), commit: String(r.commit ?? "") });
  if (!b.ok) return { problems: b.problems, record: null };
  const want = b.record as unknown as Record<string, unknown>;
  const got = r as unknown as Record<string, unknown>;
  const diff = RECORD_FIGURE_FIELDS.filter((k) => JSON.stringify(want[k]) !== JSON.stringify(got[k]));
  return diff.length ? { problems: [`stored fields differ from the raw code (edited after entry?): ${diff.join(", ")}`], record: null } : { problems: [], record: b.record };
}

/** Whether one valid, counted record shows the checklist's phone run: iPhone Safari, reduced tier, load complete, full tour of at least PHONE_MIN_TOUR_S. */
export function qualifiesForLoads(r: PhoneRecord): { loads: boolean; why: string } {
  const why: string[] = [];
  if (!r.device.iPhone) why.push("not an iPhone (checklist 6: recent iPhone)");
  else if (!r.device.safari) why.push(`not Safari (${r.device.browser})`);
  if (!(REDUCED_TIERS as readonly string[]).includes(r.code.tier)) why.push(`tier ${r.code.tier} is not a reduced tier (${REDUCED_TIERS.join(", ")})`);
  if (r.code.completeS === null) why.push("the load never reached the stage 'complete' (complete -)");
  if (r.code.requestedS < PHONE_MIN_TOUR_S) why.push(`requested tour ${r.code.requestedS} s < ${PHONE_MIN_TOUR_S} s`);
  if (!r.tourComplete) why.push(`tour not complete (${r.code.durationS} of ${r.code.requestedS} s measured)`);
  return { loads: why.length === 0, why: why.length ? why.join("; ") : "iPhone Safari, reduced tier, load complete, full tour" };
}

/**
 * Pure: the two phone budgets from evaluated records. phone.loads: some counted record qualifies.
 * phone.fps (checklist "runs at >= 30 fps"): read as the median, the same statistic as the desktop
 * headline budget; judged on the LOWEST median among the qualifying records (no best-of-N); the
 * 1 % low is reported beside it and flagged below 30. Not met unless phone.loads is met.
 */
export function phoneBudgets(evals: PhoneRecordEval[]): PhoneEvaluation {
  const q = evals.filter((e) => e.counted && e.qualifies.loads && e.record).map((e) => ({ e, r: e.record! }));
  const files = (xs: { e: PhoneRecordEval }[]) => xs.map((x) => x.e.file).join(", ");
  const none = evals.length === 0 ? "no phone record in docs/qa/phone/ (owner run: docs/qa/phone_run.md, then `npm run phone:record`)" : `no record counts: ${evals.map((e) => `${e.file}: ${!e.valid ? `invalid (${e.problems.join("; ")})` : !e.counted ? e.relation?.detail ?? "not counted" : e.qualifies.why}`).join(" | ")}`;
  if (q.length === 0) {
    return { records: evals, note: OWNER_REPORTED_NOTE, loads: { met: false, measured: false, value: "not measured", detail: none }, fps: { met: false, measured: false, value: "not measured", detail: none } };
  }
  const worst = q.reduce((a, b) => (b.r.medianFps < a.r.medianFps ? b : a));
  const low = q.reduce((a, b) => (b.r.low1Fps < a.r.low1Fps ? b : a));
  const dev = (r: PhoneRecord) => `${r.device.browser}, ${r.device.screen ?? "?"}, ${r.tier}/${r.backend}, ${r.viewport}`;
  const loads = { met: true, measured: true, value: `loads (complete in ${worst.r.code.completeS} s)`, detail: `${q.length} qualifying record(s) (${files(q)}): ${dev(worst.r)}; ready ${worst.r.code.readyS ?? "-"} s, built ${worst.r.code.builtS ?? "-"} s, complete ${worst.r.code.completeS} s; ${worst.e.relation?.detail}; OWNER-REPORTED, not machine-verified` };
  const fpsMet = worst.r.medianFps >= PHONE_FPS;
  const lowNote = low.r.low1Fps < PHONE_FPS ? `; FLAG: 1 % low ${low.r.low1Fps} fps is below ${PHONE_FPS} (${low.e.file})` : `; 1 % low ${low.r.low1Fps} fps (lowest)`;
  const fps = { met: fpsMet, measured: true, value: `${worst.r.medianFps.toFixed(1)} fps median`, detail: `lowest median of ${q.length} qualifying record(s) (${worst.e.file}, ${worst.r.frames} frames over ${worst.r.code.durationS} s, ${worst.r.longFrames} over 100 ms)${lowNote}; OWNER-REPORTED, not machine-verified` };
  return { records: evals, note: OWNER_REPORTED_NOTE, loads, fps };
}

/** Reads and evaluates every docs/qa/phone/*.phone.json against the scored commit. */
export function evaluatePhoneRecords(root: string, scoredCommit: string, relation: (c: string) => BuildRelation = (c) => buildRelation(root, c, scoredCommit)): PhoneEvaluation {
  const dir = join(root, PHONE_DIR);
  const evals: PhoneRecordEval[] = [];
  if (existsSync(dir)) {
    for (const f of readdirSync(dir).filter((x) => x.endsWith(".phone.json")).sort()) {
      const file = `${PHONE_DIR}/${f}`;
      let rec: unknown;
      try {
        rec = JSON.parse(readFileSync(join(dir, f), "utf8"));
      } catch (e) {
        evals.push({ file, valid: false, problems: [`not JSON (${(e as Error).message})`], relation: null, counted: false, qualifies: { loads: false, why: "invalid" }, record: null });
        continue;
      }
      const { problems, record: r } = recheckRecord(rec);
      if (!r) {
        evals.push({ file, valid: false, problems, relation: null, counted: false, qualifies: { loads: false, why: "invalid" }, record: null });
        continue;
      }
      const rel = relation(r.commit);
      const dirty = r.code.dirtyBuild;
      const counted = !dirty && (rel.status === "current" || rel.status === "build-identical");
      const relation2 = dirty ? { ...rel, detail: `${rel.detail}; the build came from a tree with modified tracked files (c ...+): not counted` } : rel;
      evals.push({ file, valid: true, problems: [], relation: relation2, counted, qualifies: qualifiesForLoads(r), record: r });
    }
  }
  return phoneBudgets(evals);
}
