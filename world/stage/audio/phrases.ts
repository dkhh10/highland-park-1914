// What an operation sounds like from inside. The simulation times an operation as a list of small
// movements ("4 x start + 4 x rundown + 4 x tighten + 4 x cotter ..."; chassis_estimates.json, each
// built from the wording of S001 pp.142-150). The same list, in the same order and with the same
// seconds, is the score here: a spring with four split pins gives four times two taps of a hammer.
// Which movement makes which noise is an estimate (docs/showpiece/facts_audio.md section 2).

import estimates from "../../../sim/params/chassis_estimates.json";
import { hash01 } from "../../src/instances";
import type { ShotId } from "./sounds";

type Element = string;
const seconds: Record<Element, number> = {};
for (const p of (estimates as { params: { id: string; value: unknown }[] }).params) {
  const m = /^chassis\.both\.element\.(\w+)$/.exec(p.id);
  if (m && typeof p.value === "number") seconds[m[1]] = p.value;
}
/** Operation id to its movements in order. */
export const CONTENT: ReadonlyMap<string, readonly { n: number; el: Element }[]> = new Map(
  (estimates as { operations: { op_id: string; time_s: { notes?: string } | null }[] }).operations.map((o) => {
    const list = /Man-seconds = (.+?)\.(?: |$)/.exec(o.time_s?.notes ?? "")?.[1] ?? "";
    return [o.op_id, [...list.matchAll(/(\d+(?:\.\d+)?) x (\w+)/g)].map((m) => ({ n: Number(m[1]), el: m[2] }))];
  }),
);
export const elementSeconds = (el: Element): number => seconds[el] ?? 0;

/** One sound inside a man's share of an operation: `at` = share of the operation's time, 0..1. */
export interface Hit { at: number; shot: ShotId; gain: number }
/** Moments that are more than a blow. */
export interface Cue { at: number; end: number; cue: "water" | "start" }
export interface Phrase { hits: Hit[]; cues: Cue[]; /** Seconds of work in the share. */ seconds: number }

/** The movements in the order hands take them: up to each change of tool, nut by nut and not kind by kind. */
export function order(content: readonly { n: number; el: Element }[]): Element[] {
  const out: Element[] = [];
  let block: { n: number; el: Element }[] = [];
  const flush = () => {
    const most = Math.max(0, ...block.map((b) => Math.ceil(b.n)));
    for (let k = 0; k < most; k++) for (const b of block) if (k < b.n) out.push(b.el);
    block = [];
  };
  for (const c of content) {
    if (c.el === "bend" || c.el === "return_walk") continue; // spread over the whole operation; silent, or heard as steps
    if (c.el === "tool") {
      flush();
      out.push(c.el);
    } else block.push(c);
  }
  flush();
  return out;
}

/** Share of the starting operation at which the motor is turned over (water first; estimate). */
export const START_AT = 0.54;
const cache = new Map<string, Phrase>();
/** What man `share` of `crew` plays; `take` varies the details from car to car. */
export function phrase(op: string, share: number, crew: number, take: number): Phrase {
  const key = `${op}|${share}|${crew}|${take}`;
  const have = cache.get(key);
  if (have) return have;
  const content = CONTENT.get(op) ?? [];
  if (content.some((c) => c.el === "start_motor")) {
    // one man fills the radiator, then lever man and driver start the motor together (S001 p.150 op 44)
    const p: Phrase = { hits: [], cues: [], seconds: content.reduce((a, c) => a + c.n * elementSeconds(c.el), 0) / crew };
    if (share === 0) p.cues.push({ at: 0.04, end: START_AT - 0.06, cue: "water" });
    if (share === crew - 1) {
      p.cues.push({ at: START_AT, end: 1, cue: "start" });
      p.hits.push({ at: START_AT - 0.05, shot: "tool", gain: 0 }, { at: 0.97, shot: "sheet", gain: -8 });
    }
    cache.set(key, p);
    return p;
  }
  const list = order(content), total = list.reduce((a, el) => a + elementSeconds(el), 0);
  const from = (total * share) / crew, to = (total * (share + 1)) / crew, span = Math.max(1e-6, to - from);
  const wheels = /op33|A\.op03/.test(op), press = /B\.op01/.test(op);
  const p: Phrase = { hits: [], cues: [], seconds: span };
  let t = 0, i = 0;
  let salt = 0;
  const r = () => hash01(share * 977 + take * 131 + salt++, i + 7, op.length * 31 + Number(/op(\d+)/.exec(op)?.[1] ?? 0) + (op.includes("A.") ? 500 : 0));
  // a man keeps his tool through an operation: a crank brace or an open-end wrench
  const cranks = hash01(share + 3, take, op.length + 11) < 0.45;
  for (const el of list) {
    const d = elementSeconds(el), t0 = t;
    t += d;
    i++;
    if (t0 + d * 0.5 < from || t0 + d * 0.5 >= to) continue;
    const hit = (f: number, shot: ShotId, gain = 0) => p.hits.push({ at: Math.max(0, Math.min(0.999, (t0 + f * d - from) / span)), shot, gain });
    switch (el) {
      case "start": if (r() < 0.6) hit(0.1 + 0.5 * r(), "clink", -3 * r()); break;
      case "rundown": {
        // a brace turns through, an open-end wrench is set again every part of a turn
        const gap = cranks ? 0.42 + 0.1 * r() : 0.7 + 0.07 * r(); // wrench: 0.733 s a stroke, as the men's work clip has it (stage-men clips.py)
        for (let s = 0.25 + 0.3 * r(), k = 0; s < d - 0.2; s += gap * (cranks ? 0.82 + 0.36 * r() : 0.94 + 0.12 * r()), k++) if (r() < 0.86) hit(s / d, cranks ? "brace" : "wrench", -4 * r() - (k ? 0 : 2));
        break;
      }
      case "tighten":
        if (press) hit(0.6, "press");
        else for (let k = 0, n = 1 + Math.floor(r() * 2.4); k < n; k++) hit(0.15 + (0.75 * (k + 0.4 * r())) / n, "tighten", k * 1.2);
        break;
      case "cotter":
        for (let k = 0, n = 2 + Math.floor(r() * 2); k < n; k++) hit(0.42 + k * (0.09 + 0.03 * r()), "tap", -3 + 2 * r());
        if (r() < 0.6) hit(0.86, "tap", -5);
        break;
      case "wirehead": hit(0.35 + 0.1 * r(), "clink", -2); hit(0.8, "clink"); break;
      case "tool": hit(0.2 + 0.3 * r(), "tool", -4 * r()); if (r() < 0.4) hit(0.75, "clink"); break;
      case "light": hit(0.55 + 0.3 * r(), "light"); break;
      case "medium": hit(0.7 + 0.15 * r(), wheels ? "wheel" : "medium"); if (wheels) hit(0.93, "wheel", -5); break;
      case "heavy": hit(0.72 + 0.12 * r(), "heavy"); if (r() < 0.5) hit(0.92, "medium", -6); break;
      case "align": for (let k = 0, n = 1 + Math.floor(r() * 3); k < n; k++) hit(0.25 + 0.24 * k + 0.05 * r(), "hammer", -7 + 5 * r()); break;
      case "nail": for (let k = 0; k < 4; k++) hit(0.3 + 0.13 * k + 0.02 * r(), "tap", k - 1); break;
      case "plug": hit(0.15, "clink"); for (let k = 0; k < 4; k++) hit(0.45 + 0.13 * k + 0.03 * r(), "wrench", -3); break;
      case "connect": for (let k = 0; k < 7; k++) if (r() < 0.8) hit(0.2 + 0.11 * k + 0.04 * r(), "wrench", -3 * r()); break;
      case "terminal": hit(0.5 + 0.2 * r(), "clink", -8); break;
      case "clevis": hit(0.4, "tap", -4); hit(0.55 + 0.05 * r(), "tap", -2); break;
      case "hoist": {
        // hand over hand on the chain block, then the motor comes to rest on the frame
        for (let s = 0.6 + r(); s < d * 0.86; s += 0.62 + 0.25 * r()) hit(s / d, "hoist", -3 * r());
        hit(0.9, "heavy", -3);
        hit(0.95, "hammer", -9);
        break;
      }
      case "adjust": for (let k = 0; k < 5; k++) if (r() < 0.7) hit(0.1 + 0.17 * k + 0.08 * r(), "clink", -4 * r()); break;
      default: break; // grease, paint, inspect, record, drive_off: nothing a hall would let you hear
    }
  }
  p.hits.sort((a, b) => a.at - b.at);
  cache.set(key, p);
  return p;
}
/** Blows per second of work, for the bed at high clock speeds. */
export const density = (p: Phrase): number => p.hits.length / Math.max(1, p.seconds);
