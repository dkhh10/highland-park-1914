// The plates of the story from a file (core/plates.ts, D580): the page sees what the worker would have played, and the free walk goes on from the same plant.
import { describe, expect, it } from "vitest";
import { join } from "node:path";
import { warmupMs } from "../../../../sim/src/index";
import { loadScenarioFiles, SCENARIO_DIR } from "../../../../sim/node/files";
import { bake } from "../../../../tools/stage_bake";
import type { StageFrame, Year } from "../../contract";
import { BEATS, SCENES } from "../../story/scenes";
import { clocksOf, shownAt, takesOf } from "../../story/story";
import { PlantHost, thaw, type Sought } from "../away";
import { STAGE_EVENTS } from "../director";
import { flat, net, Pool } from "../plates";
import { ofRecord } from "../record";
import { AHEAD, Reel, type Plate } from "../reel";

/** A short story of 1914: the line starts, he waits, then a cut over minutes of the plant to a wheel. */
const id = (n: string) => SCENES.find((q) => q.id === n)!, SHORT = [{ ...id("rest"), seconds: 0.5 }, { ...id("jolt"), seconds: 2 }, { ...id("caught"), unseen: 0.1, seconds: 1.5, plant: { pace: [[0, 1], [0.05, 1200], [0.1, 1], [0.11, 1]] as const } }];
const url = (b: Uint8Array): string => `data:application/octet-stream;base64,${Buffer.from(b).toString("base64")}`;
async function told(year: Year, files: { plates: Uint8Array; states: Uint8Array } | null, until = Infinity): Promise<{ frames: StageFrame[]; passed: number; read: boolean | null; end: Extract<Sought, { state: unknown }>; on: () => unknown }> {
  const f = loadScenarioFiles(year === "1913" ? "chassis_A_sep1913" : "chassis_B", join(SCENARIO_DIR, "slice2")), answers: any[] = []; let r: Reel | null = null, read: boolean | null = null, cut: (s: any) => void = () => undefined;
  const host = new PlantHost((m: any) => { if (m.stage === "plate") r!.add(structuredClone(m) as Plate); else if (m.stage === "from") read = m.file; else if (m.stage === "sought" && m.id === 9) cut(m); else answers.push(m); }), ask = (q: object) => { host.handle({ id: 1, ...q } as never); return answers[answers.length - 1].result; };
  if (files) host.handle({ stage: "files", plates: url(files.plates), states: url(files.states) });
  const { shiftMs } = ask({ op: "load", scenario: f.scenario, params: ofRecord(f.tables), seed: 1, logRetainMs: 3_600_000 }); ask({ op: "step", untilMs: warmupMs(shiftMs) }); ask({ op: "events", options: { enabled: true, types: STAGE_EVENTS } }); const origin = ask({ op: "view" }).view.t as number;
  host.handle({ stage: "seek", id: 2, year, origin, seconds: SHORT[0].plant.from!, lead: 30, step: 0.1, trucks: 0, guest: null } as never);
  const o = takesOf(SHORT, year, origin, null); r = new Reel(o, (second) => host.handle({ stage: "told", second })); host.handle({ stage: "reel", id: 3, year, ...o });
  const C = clocksOf(SHORT), frames: StageFrame[] = []; let passed = 0, before = 0;
  for (const [i, q] of SHORT.entries()) { for (let s = 0; s < q.seconds && before + s < until; s += 1 / 25) { const p = shownAt(SHORT, C, i, s), t = origin + p.plant * 1000; await r.until(t + 60) /* and the plate after it: what somebody does is told by the later of the two, if it has come */; frames.push(structuredClone(r.at(t, year, p.rate, false, 1 / 25))); passed += r.passed().length; } before += q.seconds; }
  const end = await new Promise<any>((ok) => { cut = ok; host.handle({ stage: "cut", id: 9 }); }); if (end.error) throw new Error(end.error);
  /** The free walk's first ten seconds. */ const on = () => { const d = thaw(structuredClone(end.state)); let t = end.t; for (let k = 0; k < 100; k++) { t += 100; const n = answers.length, v = ask({ op: "step", untilMs: Math.round(Math.max(t, end.viewT)), view: true }).view; d.setView(v, answers.slice(n).flatMap((a) => (a.kind === "events" ? a.events : []))); d.frame(t, 1, false, 0.1); } return JSON.stringify(d.picture()); };
  return { frames, passed, read, end, on };
}

describe("the plates of the story from a file", () => {
  it("a state comes back as it was: shared objects, maps, numbers JSON does not know", () => {
    const track = { x: Float64Array.from([1 / 3, -0, NaN]), l: Array.from({ length: 30 }, (_, i) => i / 7) }, a: any = { track, u: undefined, inf: [Infinity, -Infinity], m: new Map<unknown, unknown>([["k", track], [3, new Set([track, 5])]]) }; a.self = a; const pool = new Pool(), one = flat(a, pool), n = pool.rows.length, two = flat(a, pool); expect(pool.rows.length).toBe(n); expect(n).toBeGreaterThan(0);
    const b = net(two, JSON.parse(pool.text)) as any; expect(one).toBe(two); expect(b.self).toBe(b); expect(b.m.get("k")).toBe(b.track); expect(b.m.get(3).has(b.track)).toBe(true); expect("u" in b).toBe(true); expect(b.track).toEqual(track); expect(b.inf).toEqual(a.inf); expect(() => flat({ f: () => 1 }, pool)).toThrow();
  });
  it("the worker looks farther ahead than the plant ever rests, or the story waits for a plate that nobody has asked for", () => {
    for (const y of ["1913", "1914"] as const) { const { told } = takesOf(SCENES, y, 1e6, y === "1913" ? BEATS : null); let rest = 0; told.forEach((s, k) => { if (k) rest = Math.max(rest, s - told[k - 1]); }); expect(rest).toBeGreaterThan(5); expect(rest).toBeLessThan(AHEAD - 6); }
  });
  it("shows the pictures the worker plays, and hands over the same plant", { timeout: 600_000 }, async () => {
    const b = bake("1914", SHORT, 0.8, 20), live = await told("1914", null), file = await told("1914", b); console.log(b.say); expect(live.read).toBe(null); expect(file.read).toBe(true); expect(file.frames.length).toBe(live.frames.length); expect(file.passed).toBe(live.passed); expect(live.passed).toBeGreaterThan(20);
    let far = 0; const eq = (p: any, q: any, where: string): void => { if (typeof p === "number" && typeof q === "number") { const d = Math.abs(p - q); far = Math.max(far, d); if (d > 1e-4) throw new Error(`${where}: ${p} and ${q}`); return; } if (p && typeof p === "object") { for (const k of new Set([...Object.keys(p), ...Object.keys(q ?? {})])) eq(p[k], q?.[k], `${where}.${k}`); return; } if (p !== q) throw new Error(`${where}: ${String(p)} and ${String(q)}`); };
    live.frames.forEach((f, i) => eq(f, file.frames[i], `picture ${i}`)); console.log("farthest number", far);
    expect(file.end.t).toBe(live.end.t); expect(file.end.viewT).toBe(live.end.viewT); expect(file.end.state).toEqual(live.end.state); expect(file.on()).toBe(live.on());
  });
  it("whoever leaves on the way finds the plant as he saw it last, a moment before", { timeout: 600_000 }, async () => {
    const b = bake("1914", SHORT, 0.8, 20), r = await told("1914", b, 1.6), seen = r.frames[r.frames.length - 1]; expect(seen.t - r.end.t).toBeGreaterThan(-300); expect(seen.t - r.end.t).toBeLessThan(1000);
  });
  it("a file of other scenes is not read: the worker plays", { timeout: 600_000 }, async () => {
    const r = await told("1914", bake("1914", SHORT.slice(0, 2), 5, 20), 0.6); expect(r.read).toBe(false); expect(r.frames.length).toBeGreaterThan(10);
  });
});
