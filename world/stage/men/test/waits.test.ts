// The ways of waiting (F74): many at a time, neighbours never alike, the same picture at any rate, talks from both sides, nobody inside a post or the wall.
import { describe, expect, it } from "vitest";
import { CLIPS } from "../clipdata";
import { numberOf } from "../timing";
import { Waits, waitsNow, WALL, type Way } from "../waits";
import { run } from "../../core/test/helpers";
import { COLUMN_HALF, COLUMN_X, COLUMN_Z } from "../../core/plan";
import type { ManPose, StageFrame } from "../../contract";

const who = () => ({ broad: 1, tall: 0.985, apron: false });
const man = (i: number, x: number, z: number, heading = 0, o: Partial<ManPose> = {}): ManPose => ({ id: `w${i}`, x, y: 0, z, heading, action: "wait", reach: "waist", op: null, speed: 0, target: null, carrying: null, ...o }) as ManPose;
const frame = (t: number, men: ManPose[]): StageFrame => ({ t, year: "1914", men, cars: [] }) as unknown as StageFrame;

describe("ways of waiting", () => {
  it("last ten seconds or more, and there are at least eight", () => { const l = Object.keys(CLIPS).filter((c) => c.startsWith("wait_")); expect(l.length).toBeGreaterThanOrEqual(8); for (const c of l) expect(CLIPS[c as keyof typeof CLIPS].seconds).toBeGreaterThanOrEqual(9.9); });
  for (const year of ["1913", "1914"] as const) it(`are many at a time in the hall of ${year}, and no man waits like his nearest neighbour`, () => {
    const W = new Waits(), seen = new Map<string, number>(); let all = 0, like = 0, pairs = 0, leans = 0, talks = 0, hears = 0;
    run(year, 150, (f, i) => {
      W.plan(f, who); if (i % 300) return; const idle = f.men.filter(waitsNow);
      for (const p of idle) {
        const w = W.of(p.id)!; all++; seen.set(w.clip, (seen.get(w.clip) ?? 0) + 1); if (w.clip === "wait_talk") talks++; if (w.clip === "wait_hear" && w.h !== null) hears++;
        if (w.at) { leans++; expect(Math.hypot(w.at.x - p.x, w.at.z - p.z)).toBeLessThan(1); for (const x of COLUMN_X) for (const z of COLUMN_Z) expect(Math.max(Math.abs(w.at.x - x), Math.abs(w.at.z - z))).toBeGreaterThan(COLUMN_HALF + 0.08); }
        const q = idle.filter((o) => o !== p).map((o) => ({ o, d: Math.hypot(o.x - p.x, o.z - p.z) })).sort((a, b) => a.d - b.d)[0]; if (q && q.d < 1.5) { pairs++; if (W.of(q.o.id)!.clip === w.clip) like++; }
      }
    }, { warm: 60 });
    console.log(year, "waiting", all, Object.fromEntries([...seen].sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, +(v / all).toFixed(2)])), "leaning", leans, "neighbours alike", like, "of", pairs, "talking", talks, hears);
    expect(seen.size).toBeGreaterThanOrEqual(8); expect(Math.max(...seen.values()) / all).toBeLessThan(0.35); expect(like / pairs).toBeLessThan(0.1); expect(leans).toBeGreaterThan(0); expect(talks).toBeGreaterThan(0);
  }, 240_000);
  it("are the same at 10 and at 60 pictures a second", () => {
    const go = (dt: number): Way[] => { const W = new Waits(), men = Array.from({ length: 24 }, (_, i) => man(i, 240 + 0.9 * (i % 6), -60 - 1.1 * Math.floor(i / 6), i)); const out: Way[] = []; for (let t = 0; t <= 200_000; t += dt) { W.plan(frame(t, t < 20_000 ? men.slice(0, 20) : men), who); if (t % 5000 === 0) for (const p of men) { const w = W.of(p.id); if (w) out.push({ ...w }); } } return out; };
    const a = go(100), b = go(20); expect(b.length).toBe(a.length); let other = 0; a.forEach((w, i) => { if (w.clip !== b[i].clip || Math.abs(w.phase - b[i].phase) > 1e-9) other++; }); expect(other / a.length).toBeLessThan(0.02);
  });
  it("in a talk one speaks and the other listens, both turned to each other", () => {
    const W = new Waits(), men = [man(3, 240, -60, 0.4), man(8, 241, -60.3, -0.6)]; let both = 0, turns = 0, was = "";
    for (let t = 0; t < 300_000; t += 100) { W.plan(frame(t, men), who); const [a, b] = men.map((p) => W.of(p.id)!); if (a.clip === "wait_talk" || b.clip === "wait_talk") { both++; expect([a.clip, b.clip].sort()).toEqual(["wait_hear", "wait_talk"]); expect(a.h! > 0.4 && b.h! < -0.6).toBe(true); if (was && was !== a.clip) turns++; was = a.clip; } }
    expect(both).toBeGreaterThan(300); expect(turns).toBeGreaterThan(2);
  });
  it("a man who has just come does not settle down at once", () => { const W = new Waits(); W.plan(frame(0, []), who); const p = man(5, 248.75, -73); for (let t = 100; t < 3900; t += 100) { W.plan(frame(t, [p]), who); expect(W.of("w5")!.at).toBeNull(); expect(W.of("w5")!.clip).not.toMatch(/fold|post|sill|squat|talk/); } expect(WALL).toBeGreaterThan(0.1); expect(numberOf("w5")).toBe(5); });
});

