// The reel (core/reel.ts): what the worker plays ahead for the story is the same plant, step for step, as the one the page used to move itself.
import { describe, expect, it } from "vitest";
import { warmupMs } from "../../../../sim/src/index";
import { join } from "node:path";
import { loadScenarioFiles, SCENARIO_DIR } from "../../../../sim/node/files";
import type { StageFrame, Year } from "../../contract";
import { BEATS, HERO, SCENES } from "../../story/scenes";
import { clocksOf, shownAt, takesOf } from "../../story/story";
import { PlantHost } from "../away";
import { Beats } from "../beat";
import { STAGE_EVENTS } from "../director";
import { ofRecord } from "../record";
import { Reel, type Plate } from "../reel";
import { Plant } from "./helpers";

const LEAD = 30;
function reel(year: Year): { reel: Reel; origin: number; bytes: number[]; played: () => number } {
  const f = loadScenarioFiles(year === "1913" ? "chassis_A_sep1913" : "chassis_B", join(SCENARIO_DIR, "slice2")), params = ofRecord(f.tables), bytes: number[] = []; let r!: Reel, ms = 0; const answers: any[] = [], late: (() => void)[] = [];
  const host = new PlantHost((m: any) => { if (m.stage === "plate") { bytes.push(m.men.n.byteLength + JSON.stringify(m.men.news).length); r.add(structuredClone(m) as Plate); } else answers.push(m); }, (go) => { late.push(go); }), ask = (q: object) => { host.handle({ id: 1, ...q } as never); return answers[answers.length - 1].result; };
  const { shiftMs } = ask({ op: "load", scenario: f.scenario, params, seed: 1 }); ask({ op: "step", untilMs: warmupMs(shiftMs) }); ask({ op: "events", options: { enabled: true, types: STAGE_EVENTS } }); const origin = ask({ op: "view" }).view.t as number;
  host.handle({ stage: "seek", id: 2, year, origin, seconds: SCENES.find((q) => q.year === year && !q.room)!.plant.from!, lead: LEAD, step: 0.1, trucks: 0 } as never);
  const takes = takesOf(SCENES, year, origin, year === "1913" ? BEATS : null), run = () => { const t0 = performance.now(); while (late.length) late.shift()!(); ms += performance.now() - t0; };
  r = new Reel(takes, (second) => { host.handle({ stage: "told", second }); run(); }); host.handle({ stage: "reel", id: 3, year, ...takes }); run(); return { reel: r, origin, bytes, played: () => ms };
}
/** The pictures of the year as the story asks for them. */
function* pictures(year: Year, fps: number): Generator<{ i: number; s: number; plant: number; rate: number }> { const C = clocksOf(SCENES); for (const [i, q] of SCENES.entries()) if (q.year === year && !q.room) for (let s = 0; s < q.seconds; s += 1 / fps) yield { i, s, ...shownAt(SCENES, C, i, s) }; }

describe("the reel of the story", () => {
  it("1913: on the beats everybody stands where he stood when the page moved him", { timeout: 300_000 }, () => {
    const { reel: r, origin } = reel("1913"), p = new Plant("1913"), b = new Beats(BEATS, p.origin); expect(origin).toBe(p.origin); p.seekPage(BEATS[0].from, LEAD, 0.1); p.beats(b); let far = 0, n = 0;
    for (let t = b.after(p.origin + BEATS[0].from * 1000, "step"), k = 0; t < b.end; t = b.after(t, "step"), k++) {
      const g = p.toBeat((t - p.origin) / 1000 + 2e-5); if (k % 10) continue; const f = r.at(t, "1913", 1, false, 1 / 30), m = f.men.find((q) => q.id === HERO["1913"])!, w = g.men.find((q) => q.id === HERO["1913"])!; if (Math.abs((r as any).a.t - t) > 1) continue; n++;
      // the page's picture was one beat behind the clock; so it is asked for the next one
      const N = new Map((p.director.choreo.men as { pose: any }[]).map((a) => [a.pose.id, a.pose])); for (const q of f.men) { const o = N.get(q.id)!; far = Math.max(far, Math.hypot(q.x - o.x, q.z - o.z)); } expect(m.op).toBe(w.op);
    }
    expect(n).toBeGreaterThan(60); expect(far).toBeLessThan(0.02);
  });
  it.each(["1913", "1914"] as const)("%s: nobody jumps between two pictures of a scene, and nothing is missing at any picture rate", { timeout: 300_000 }, (year) => {
    const { reel: r, origin, bytes, played } = reel(year); let was: { i: number; cut: boolean; f: Map<string, [number, number]>; p: number } | null = null, jumps = 0, men = 0, ms = 0; const way: { t: number; x: number; z: number }[] = [], hero = HERO[year];
    for (const q of pictures(year, 60)) {
      const t = origin + q.plant * 1000; expect(r.has(t)).toBe(true); const t0 = performance.now(), f: StageFrame = r.at(t, year, q.rate, false, 1 / 60); ms += performance.now() - t0; men++; for (const g of [...r.passed(), f]) { const h = g.men.find((m) => m.id === hero); if (h) way.push({ t: g.t, x: h.x, z: h.z }); } const cut = q.s < (SCENES[q.i].unseen ?? 0) - 1e-6 /* as the story counts it (HAIR) */, now = new Map(f.men.map((m) => [m.id, [m.x, m.z] as [number, number]]));
      for (const m of f.men) if (!Number.isFinite(m.x + m.z + m.heading + m.speed) || (m.handling && !(m.handling.u <= 1.0001) /* below nought: not begun yet, as the choreography has it */)) throw new Error(`${m.id} ${JSON.stringify(m)}`);
      if (was && was.i === q.i && was.cut === cut && q.rate < 1.5) for (const [id, [x, z]] of now) { const o = was.f.get(id); if (o && Math.hypot(x - o[0], z - o[1]) > 0.5) jumps++; } was = { i: q.i, cut, f: now, p: q.plant };
    }
    console.log(year, "pictures", men, "page ms a picture", (ms / men).toFixed(2), "plates", bytes.length, "kB a plate", (bytes.reduce((a, b) => a + b, 0) / bytes.length / 1000).toFixed(1), "worker s", (played() / 1000).toFixed(1), "jumps", jumps);
    // what is passed over at a cut is walked all the same: no hole in the way of the man, or his line on the floor has one (D377)
    const shots = SCENES.filter((q) => q.year === year && q.plant.shots).map((q) => q.plant.shots!.at).map((l) => [origin + l[0] * 1000, origin + l[l.length - 1] * 1000]); let hole = 0, stride = 0; way.forEach((q, i) => { if (!i) return; const w = way[i - 1], dt = q.t - w.t; if (shots.some(([a, b]) => w.t >= a - 1 && q.t <= b + 1) && dt > 1000) return; /* what lies between two photographs of the day leaves no ways (D593, D620) */ const d = Math.hypot(q.x - w.x, q.z - w.z); hole = Math.max(hole, dt); if (dt > 1 && d > 0.6) stride = Math.max(stride, (d - 0.6) / (dt / 1000)); }); expect(hole).toBeLessThan(7500); expect(stride).toBeLessThan(5); // faster than that the line breaks off (JUMP in trace)
    expect(jumps).toBeLessThan(5);
  });
});
