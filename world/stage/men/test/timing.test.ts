import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import type { Handling, HandlingPhase, Year } from "../../contract";
import { run } from "../../core/test/helpers";
import { CREWED } from "../../crew";
import { FETCH } from "../../fetch";
import { AXLE_NUT } from "../../cars/steering";
import { NUT, STEPS } from "../../handling";
import { CLIPS, type ClipName } from "../clipdata";
import { aside, BLOWS, BORNE, clipOf, FAST, FETCHED, FINGERS, GUIDES, keepStep, LOW_DOWN, MAX_RATE, numberOf, PASS, phaseOf, playOf, settle, settled, SHOWN, sizeOf, stepOf, steps, STILL, TAPS, WAITING, walk, type Gait, type Side, type TimedPose, widthOf } from "../timing";

const REPO = resolve(import.meta.dirname, "../../../..");
const man = (n: number, o: Partial<TimedPose> = {}): TimedPose => ({ id: `w${n}`, y: 0, action: "wait", reach: "waist", op: null, speed: 0, target: null, carrying: null, ...o });
const hits = JSON.parse(readFileSync(resolve(REPO, "assets/stage/men/hits.json"), "utf8")) as { version: number; clips: Record<string, { seconds: number; hits: { phase: number; hand: string; kind: string; gain: number }[] }> };

/** Shorter way round between two phases: a waiting man also sways back. */
const way = (a: number, b: number): number => { const d = (((b - a) % 1) + 1) % 1; return Math.min(d, 1 - d); };
describe("clip and phase of a man", () => {
  it("knows neither state nor three.js", () => {
    const src = readFileSync(resolve(REPO, "world/stage/men/timing.ts"), "utf8");
    expect([...src.matchAll(/^import (?!type).*from "(.*)"/gm)].map((m) => m[1])).toEqual(["./clipdata"]);
    expect(src).not.toMatch(/^(let|var) /m);
    expect(src).not.toMatch(/Math\.random|Date\.|performance/);
  });
  it("knows the parts of the grip tables, and plays each phase of theirs from its first to its last picture", () => {
    expect([...FETCHED].sort()).toEqual(Object.keys(FETCH).sort()); expect([...BORNE].sort()).toEqual(Object.keys(CREWED).sort());
    expect([...GUIDES]).toEqual(Object.entries(CREWED).flatMap(([p, c]) => c.men.flatMap((m, i) => (m.ready ? [`${p} ${i}`] : []))));
    const at = (part: string, slot: number, phase: HandlingPhase, u: number) => { const p = { id: "w5", y: 0, action: "work", reach: "low", op: null, speed: 0, target: null, carrying: null, handling: { part, at: "l", slot, crew: 1, phase, u, ms: 1000, carId: 1 } } as TimedPose; return [clipOf(p, "1914", 5000), phaseOf(p, "1914", 5000, 1)] as [string, number]; };
    for (const [part, slot, chain] of [["radiator", 0, ["reach", "grip", "lift"]], ["hoist_motor", 0, ["reach", "move", "regrip", "seat", "release"]], ["hoist_motor", 1, ["grip", "seat", "release", "start"]], ["dash", 0, ["reach", "grip", "lift"]], ["dash", 0, ["seat", "release"]], ["tank", 0, ["seat", "release"]], ["motor", 0, ["reach", "grip", "lift"]], ["motor", 1, ["seat", "release"]], ["motor", 3, ["seat", "release"]], ["tank", 0, ["reach", "grip", "lift"]], ["front_axle", 0, ["reach", "grip", "lift"]], ["rear_axle", 1, ["seat", "release"]], ["frame", 0, ["reach", "grip", "lift"]], ["frame", 1, ["seat", "release"]], ["driver", 0, ["reach", "grip", "lift", "move", "seat", "release"]], ["hoist_motor", 0, ["reach", "move", "seat", "release"]]] as [string, number, HandlingPhase[]][]) {
      let last = -1; const clip = at(part, slot, chain[0], 0)[0]; expect(at(part, slot, chain[0], 0)[1]).toBeCloseTo(0, 3);
      for (const f of chain) for (let u = 0; u <= 1; u += 0.1) { const [c, q] = at(part, slot, f, u); expect(c).toBe(clip); expect(q).toBeGreaterThanOrEqual(last - 1e-3); expect(q).toBeLessThan(1); last = q; }
      expect(last).toBeGreaterThan(0.95);
    }
  });
  it("gives every man of both years a clip that exists, and no walking clip to a man who stands", () => {
    for (const year of ["1913", "1914"] as Year[]) {
      const seen = new Set<string>(), bad: string[] = [];
      run(year, 120, (f, i) => {
        if (i % 30) return;
        for (const p of f.men) {
          const c = clipOf(p, year, f.t), q = phaseOf(p, year, f.t, 1); seen.add(c);
          if (!CLIPS[c] || !(q >= 0 && q < 1)) bad.push(`no clip: ${p.action} ${p.reach}`);
          else if (p.speed <= STILL ? CLIPS[c].speed !== 0 && !(c.startsWith("wheel_roll") && p.speed > 0) /* the wheel still creeps, and the way moves his feet */ : !(["walk", "walk_fast", "carry", "push"].includes(c) || (p.handling && !/_(hold|roll)_/.test(c)) || (p.handling && CLIPS[c].speed > 0))) bad.push(`${p.id} ${p.action} ${p.speed} ${c}`);
          if ((p.action === "wait" || p.action === "rest") && p.speed <= STILL && !(c.startsWith("stand_") || c === "sit" || (c === "hold_load" && p.carrying) || (p.handling && !CLIPS[c].speed))) bad.push(`${p.id} waits in ${c}`);
        }
      });
      expect(bad.slice(0, 5)).toEqual([]);
      expect(seen.size).toBeGreaterThan(8);
    }
  }, 240_000);
  it("never bends a waiting man far over", () => {
    const seen = new Set<string>(); for (let n = 0; n < 60; n++) for (let t = 0; t < 120000; t += 500) { const { clip, phase } = playOf({ id: `w${n}`, x: 0, y: 0, z: 0, heading: 0, action: "wait", reach: "waist", target: null, carrying: null, speed: 0, op: null, progress: -1 } as Parameters<typeof playOf>[0], "1914", t); if (/watch|look|hips/.test(clip)) { seen.add(clip); expect(phase < 0.421 || phase > 0.899).toBe(true); } }
    expect(seen.size).toBeGreaterThan(1);
  });
  it("lets waiting men stand still for most of the time, each with his own rhythm", () => {
    const moves = (n: number) => { const o: number[] = []; for (let t = 0; t < 60e3; t += 100) { const a = playOf(man(n), "1914", t), b = playOf(man(n), "1914", t + 100); o.push(a.clip !== b.clip ? 0 : way(a.phase, b.phase) * CLIPS[a.clip].seconds * 10); } return o; };
    for (let n = 0; n < 60; n++) {
      const a = moves(n), b = moves(n + 1); expect(Math.max(...a)).toBeLessThan(1.6); expect(a.filter((v) => v < 0.25).length / a.length).toBeGreaterThan(0.4); expect(a.filter((v) => v < 0.25).length / a.length).toBeLessThan(0.9);
      expect(a.filter((v, i) => v > 0.25 && b[i] > 0.25).length / a.length).toBeLessThan(0.5);
    }
  });
  it("lets men with neighbouring numbers never wait in the same way or in step", () => {
    for (let n = 0; n < 700; n++) for (const d of [1, 2]) for (const t of [0, 17e3, 61e3, 400e3]) {
      const a = man(n), b = man(n + d);
      if (clipOf(a, "1914", t) === clipOf(b, "1914", t)) throw new Error(`${n} and ${n + d} alike`);
    }
  });
  const works = (n: number, y = 0.95, op = "chassis.B.op13.work") => man(n, { action: "work", reach: "over_frame", target: [0, y, 0], op });
  it("lets neighbours at the same work never pull in step for long", () => {
    for (let n = 0; n < 80; n++) for (const d of [1, 2]) { let same = 0, worst = 0, all = 0; for (let t = 0; t < 240e3; t += 200) { const a = works(n), b = works(n + d), g = Math.abs(phaseOf(a, "1914", t) - phaseOf(b, "1914", t)); if (clipOf(a, "1914", t) === clipOf(b, "1914", t) && Math.min(g, 1 - g) < 0.06) { all++; worst = Math.max(worst, ++same); } else same = 0; } if (worst > 40 || all > 260) throw new Error(`${n} and ${n + d}: ${worst * 0.2} s at a stretch, ${all * 0.2} s of 240`); }
  });
  it("gives working hands pauses, other movements and a phase that never runs back", () => {
    for (let n = 0; n < 60; n++) for (const y of [0.95, 0.7, 0.4]) {
      const p = works(n, y), dt = 1000 / 60, seen = new Set<string>(); let still = 0, long = 0, last = "", was = 0, frames = 0, turns = 0;
      for (let t = 0; t < 90e3; t += dt) {
        const c = clipOf(p, "1914", t), q = phaseOf(p, "1914", t), gone = q - was + (q < was ? 1 : 0); seen.add(c);
        if (c === last) { if (gone >= 0.1) throw new Error(`${n} ${c} jumps ${was} to ${q}`); frames++; const pace = gone * CLIPS[c].seconds / dt * 1000; if (pace > 1.02) throw new Error(`pace ${pace}`); if (pace < 0.2) { long++; still = Math.max(still, long); } else long = 0; if (pace < 0.2) turns++; } else long = 0;
        last = c; was = q;
      }
      expect(turns / frames, `${n} ${y}`).toBeGreaterThan(0.05); expect(turns / frames).toBeLessThan(0.6); expect(still * dt).toBeGreaterThan(400); expect(still * dt).toBeLessThan(4000);
      if (y > 0.5) expect(seen.size).toBeGreaterThan(1);
    }
  });
  it("shows taps, blows and bare fingers only where the operation's movements have them", () => {
    const ops = (JSON.parse(readFileSync(resolve(REPO, "sim/params/chassis_estimates.json"), "utf8")) as { operations: { op_id: string; time_s: { notes?: string } | null }[] }).operations;
    const notes = (k: string) => ops.find((o) => o.op_id === `chassis.${k}.work`)?.time_s?.notes ?? "";
    for (const k of TAPS) expect(notes(k), k).toMatch(/x (cotter|nail)/); for (const k of BLOWS) expect(notes(k), k).toMatch(/x align/); for (const k of FINGERS) expect(notes(k), k).not.toMatch(/x tighten|x cotter/);
    const clips = (op: string) => { const s = new Set<string>(); for (let n = 0; n < 12; n++) for (let t = 0; t < 80e3; t += 500) s.add(clipOf(works(n, 0.95, `chassis.${op}.work`), "1914", t)); return s; };
    expect(clips("B.op33")).toContain("line_hammer"); expect(clips("B.op25")).toContain("line_tap"); expect(clips("B.op13")).not.toContain("line_hammer"); expect([...clips("B.op42")]).toEqual(["rail_fit"]);
  });
  it("puts the nut where the cars draw it", () => { expect(NUT).toEqual([AXLE_NUT.x, 0, 0]); });
  it("goes down deeper for what lies nearly on the floor", () => {
    const low = Object.entries(CREWED).flatMap(([p, c]) => c.men.flatMap((m, i) => (!m.ready && m.left.p[1] + c.kit[1] < 0.15 ? [`${p} ${i}`] : [])));
    expect([...LOW_DOWN].sort()).toEqual(low.sort());
  });
  it("moves the feet of a man who turns nearly on the spot, and not those of one who stands", () => {
    const go = (speed: number): number => { const g: Gait = { clip: "", phase: 0, x: 0, z: 0 }, p = { ...man(7, { action: "walk", speed }), x: 0, z: 0, heading: 3 }; walk(g, p, "walk", 1 / 30, 1); const from = g.phase; for (let i = 0; i < 15; i++) { p.heading += Math.PI / 30; if (p.heading > Math.PI) p.heading -= 2 * Math.PI; walk(g, p, "walk", 1 / 30, 1); } return (g.phase - from + 1) % 1; };
    expect(go(0.3)).toBeGreaterThan(0.35); expect(go(0.3)).toBeLessThan(0.75); expect(go(0)).toBe(0);
  });
  it("steps by the ground really gone, the same for everyone who counts along", () => {
    const g: Gait = { clip: "", phase: 0, x: 0, z: 0 }, p = { ...man(7, { action: "walk", speed: 1.2 }), x: 0, z: 0, heading: Math.PI / 2 }; walk(g, p, "walk", 1 / 60, 1); const from = g.phase; let turns = 0, was = from;
    const way = 20 * stepOf(1.2, sizeOf(7) * widthOf(7)) /* ten rounds of two steps, as long as this pace asks for (D285) */, n = 900; /* 15 s, below the limit of 2.2 m/s */ for (let i = 1; i <= n; i++) { p.x = way * i / n; walk(g, p, "walk", 1 / 60, 1); if (g.phase < was) turns++; was = g.phase; }
    expect(turns).toBe(10); expect(Math.min(Math.abs(g.phase - from), 1 - Math.abs(g.phase - from))).toBeLessThan(1e-6);
    const h = g.phase; walk(g, p, "walk", 1 / 60, 1); expect(g.phase).toBe(h);
  });
  it("takes longer steps in a hurry, at a rate a walking man can keep up, and goes over into them in step", () => {
    expect(clipOf(man(7, { action: "walk", speed: 1.4 }), "1913", 0)).toBe("walk"); expect(clipOf(man(7, { action: "wait", speed: 2.1 }), "1913", 0)).toBe("walk_fast");
    const rate = (c: ClipName, v: number): number => (120 * v) / (CLIPS[c].speed * CLIPS[c].seconds); expect(rate("walk", FAST)).toBeLessThan(140); expect(rate("walk_fast", 2.1)).toBeLessThan(150);
    const from = [{ clip: "walk", phase: 0.5 }, { clip: "stand_look", phase: 0.5 }]; keepStep(from, "walk_fast", PASS.walk_fast! + 0.25); expect(from[0].phase).toBeCloseTo(PASS.walk! + 0.25, 6); expect(from[1].phase).toBe(0.5);
  });
  it("shows at least four outlines of waiting men, changing now and then", () => {
    const at = (t: number) => Array.from({ length: 60 }, (_, n) => clipOf(man(n), "1913", t));
    expect(new Set(at(0)).size).toBeGreaterThanOrEqual(4);
    const a = at(0), b = at(60e3); expect(a.some((c, i) => c !== b[i])).toBe(true); expect(a.some((c, i) => c === b[i])).toBe(true);
    expect(new Set(WAITING.flat()).size).toBe(8);
  });
  it("runs with the clock and never faster than the limit", () => {
    for (const p of [man(4), works(4)]) for (const speed of [1, 2, 2.5, 10, 60]) for (let t = 5000; t < 65e3; t += 977) {
      const dt = 20, c = clipOf(p, "1914", t, speed); if (clipOf(p, "1914", t + dt * speed, speed) !== c) continue;
      const d = way(phaseOf(p, "1914", t, speed), phaseOf(p, "1914", t + dt * speed, speed)); expect(d * CLIPS[c].seconds / (dt / 1000)).toBeLessThanOrEqual(MAX_RATE + 1e-6);
    }
  });
  it("reads worker numbers", () => { expect(numberOf("w317")).toBe(317); });
});

describe("hit marks", () => {
  it("fit the clips the picture plays", () => {
    expect(hits.version).toBe(1); expect(Object.keys(hits.clips)).toContain("line_wrench");
    for (const [n, c] of Object.entries(hits.clips)) {
      expect(CLIPS[n as keyof typeof CLIPS]?.seconds, n).toBe(c.seconds); expect(c.hits.length).toBeGreaterThan(0);
      let last = -1; for (const h of c.hits) { expect(h.phase).toBeGreaterThanOrEqual(last); last = h.phase; expect(h.phase).toBeLessThan(1); expect(["L", "R"]).toContain(h.hand); expect(["wrench", "tighten", "hammer", "tap", "set", "brace", "heel"]).toContain(h.kind); expect(Math.abs(h.gain)).toBeLessThan(20); }
    }
  });
  it("walks his steps backwards when he goes backwards with a load", () => {
    const go = (dz: number) => { const s: Side = { across: 0, on: false }; for (let i = 0; i < 60; i++) aside(s, "carry", 0, dz / 60, 0, 1 / 60); return steps(s); };
    expect([go(1.2), go(-1.2), go(0.4), go(-0.4)]).toEqual([1, -1, 1, -1]);
    const s: Side = { across: 0, on: false, along: -1 }; aside(s, "walk", 0, -1, 0, 0.1); expect(steps(s)).toBe(1);
  });
  it("steps sideways with a load when he faces across his way, and only then", () => {
    const go = (dx: number, dz: number, h: number) => { const s = { across: 0, on: false }; let c = ""; for (let i = 0; i < 60; i++) c = aside(s, "carry", dx / 60, dz / 60, h, 1 / 60); return [c, Math.sign(s.across)] as const; };
    expect(go(.45, 0, 0)).toEqual(["carry_side", 1]); expect(go(-.45, 0, 0)).toEqual(["carry_side", -1]); expect(go(0, .45, 0)[0]).toBe("carry"); expect(go(0, .45, Math.PI / 2)).toEqual(["carry_side", -1]); expect(go(.45, .1, Math.PI)).toEqual(["carry_side", -1]);
    expect(aside({ across: 1, on: true }, "walk", 1, 0, 0, .1)).toBe("walk");
  });
});

describe("a wheel in his hands", () => {
  const man = (phase: Handling["phase"], u: number, at = "fr", ms = 1300): TimedPose => ({ id: "w7", y: 0, action: "work", reach: "low", op: "chassis.B.op33", speed: phase === "roll" ? 1 : 0, target: [0, 0.7, 0], carrying: null, handling: { part: `wheel_${at[0]}`, at, slot: 0, crew: 1, phase, u, ms, carId: 1 } });
  it("runs the lifting clip once, forward, without a jump between the phases and without meeting its own beginning", () => {
    for (const at of ["fr", "fl"]) {
      let last = -1; const ends: number[] = [];
      for (const ph of ["regrip", "lift", "seat", "release"] as const) for (let i = 0; i <= 50; i++) {
        const q = playOf(man(ph, i / 50, at), "1914", 0); expect(q.clip).toBe(`wheel_lift_${at[1]}`); expect(q.phase).toBeGreaterThanOrEqual(last - 1e-9); if (last >= 0) expect(q.phase - last).toBeLessThan(0.02); last = q.phase; if (i === 50) ends.push(q.phase);
      }
      expect(last).toBeLessThan(1); expect(last).toBeGreaterThan(0.98); expect(ends.length).toBe(4);
    }
  });
  it("has a clip for every phase of the table, and time standing still stops him", () => {
    for (const s of STEPS.wheel) for (const at of ["fr", "rl"]) { const p = man(s.phase, 0.4, at, s.s * 1000), a = playOf(p, "1914", 1000), b = playOf(p, "1914", 9000); expect(a.clip).toMatch(/^wheel_/); expect(b).toEqual(a); }
  });
  it("stands and waits with the wheel at his hand when he is there before the car", () => { const a = playOf(man("roll", 1, "fl"), "1914", 1000), b = playOf(man("roll", 1, "fl"), "1914", 60000); expect(a.clip).toBe("wheel_hold_l"); expect(b.clip).toBe(a.clip); expect(playOf(man("roll", 0.99, "fl"), "1914", 1000).clip).toBe("wheel_roll_l"); });
  it("the clip was made from the table: its phases have the table's lengths", () => {
    const c = CLIPS.wheel_lift_r, names = ["regrip", "lift", "seat", "release"], all = STEPS.wheel.filter((s) => names.includes(s.phase)), sum = all.reduce((q, s) => q + s.s, 0);
    for (const s of all) { const [a, b] = c.phases![s.phase]; expect((b - a) * sum).toBeCloseTo(s.s, 1); }
  });
});
describe("what a man shows of what he is to play", () => {
  /** Clips shown while he goes at these speeds, 30 pictures a second. */
  const shown = (speeds: number[], o: Partial<TimedPose> = {}, first?: Partial<TimedPose>): string[] => { const s = settle(), out: string[] = []; if (first) out.push(settled(s, man(5, first), playOf(man(5, first), "1914", 0), 1 / 30, false).clip); speeds.forEach((speed, i) => { const p = man(5, { action: "walk", speed, ...o }); out.push(settled(s, p, playOf(p, "1914", 1000 + i * 33), 1 / 30, false).clip); }); return out.filter((c, i) => c !== out[i - 1]); };
  it("does not stand for a few pictures while he turns round, nor changes his pace at every breath", () => {
    expect(shown([1, 1, 0.1, 0, 0.1, 1, 1])).toEqual(["walk"]);
    expect(shown(Array.from({ length: 60 }, (_, i) => FAST + 0.05 * (i % 6 < 3 ? 1 : -1)))).toHaveLength(1);
    expect(shown(Array(40).fill(FAST + 0.2), {}, { action: "walk", speed: 1 })).toEqual(["walk", "walk_fast"]);
  });
  it("goes from the work to the walk without standing in between, and is at his work at once", () => {
    const work = { action: "work" as const, target: [0, 0.95, 0.6] as [number, number, number], op: "chassis.B.op10.work" }; expect(shown([0.05, 0.15, 0.3, 0.6, 1], {}, work)).toHaveLength(2);
    const s = settle(), a = man(5, { action: "wait" }), b = man(5, work); settled(s, a, playOf(a, "1914", 0), 1 / 30, false); expect(settled(s, b, playOf(b, "1914", 33), 1 / 30, false).clip).toBe(playOf(b, "1914", 33).clip);
  });
  it("comes to rest when he really stops, and shows a cut at once", () => {
    expect(shown([1, 1, ...Array(30).fill(0)], { action: "wait" }).at(-1)).toMatch(/^stand_/);
    const s = settle(), a = man(5, { action: "walk", speed: 1 }), b = man(5); settled(s, a, playOf(a, "1914", 0), 1 / 30, false); expect(settled(s, b, playOf(b, "1914", 9e6), 1 / 30, true).clip).toMatch(/^stand_/);
  });
  it("holds nothing that is not drawn", () => {
    const src = readFileSync(resolve(REPO, "world/stage/cars/carry.ts"), "utf8"), drawn = src.match(/const HIGH: Record<string, number> = \{([^}]*)\}/)![1]; expect([...drawn.matchAll(/(\w+):/g)].map((m) => m[1]).sort()).toEqual([...SHOWN].sort());
    for (const carrying of ["spark_plugs", "lamp_bracket"]) { expect(clipOf(man(5, { carrying }), "1914", 0)).toBe(clipOf(man(5), "1914", 0)); expect(clipOf(man(5, { carrying, action: "carry", speed: 1 }), "1914", 0)).toBe("walk"); } expect(clipOf(man(5, { carrying: "muffler" }), "1914", 0)).toBe("hold_load");
  });
});
