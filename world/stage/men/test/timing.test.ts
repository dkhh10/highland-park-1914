import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import type { Year } from "../../contract";
import { run } from "../../core/test/helpers";
import { CLIPS } from "../clipdata";
import { clipOf, MAX_RATE, numberOf, phaseOf, STILL, WAITING, type TimedPose } from "../timing";

const REPO = resolve(import.meta.dirname, "../../../..");
const man = (n: number, o: Partial<TimedPose> = {}): TimedPose => ({ id: `w${n}`, y: 0, action: "wait", reach: "waist", op: null, speed: 0, target: null, carrying: null, ...o });
const hits = JSON.parse(readFileSync(resolve(REPO, "assets/stage/men/hits.json"), "utf8")) as { version: number; clips: Record<string, { seconds: number; hits: { phase: number; hand: string; kind: string; gain: number }[] }> };

describe("clip and phase of a man", () => {
  it("knows neither state nor three.js", () => {
    const src = readFileSync(resolve(REPO, "world/stage/men/timing.ts"), "utf8");
    expect([...src.matchAll(/^import (?!type).*from "(.*)"/gm)].map((m) => m[1])).toEqual(["./clipdata"]);
    expect(src).not.toMatch(/^(let|var) /m);
    expect(src).not.toMatch(/Math\.random|Date\.|performance/);
  });
  it("gives every man of both years a clip that exists, and no walking clip to a man who stands", () => {
    for (const year of ["1913", "1914"] as Year[]) {
      const seen = new Set<string>(), bad: string[] = [];
      run(year, 120, (f, i) => {
        if (i % 30) return;
        for (const p of f.men) {
          const c = clipOf(p, year, f.t), q = phaseOf(p, year, f.t, 1); seen.add(c);
          if (!CLIPS[c] || !(q >= 0 && q < 1)) bad.push(`no clip: ${p.action} ${p.reach}`);
          else if (p.speed <= STILL ? CLIPS[c].speed !== 0 : !["walk", "carry", "push"].includes(c)) bad.push(`${p.id} ${p.action} ${p.speed} ${c}`);
          if ((p.action === "wait" || p.action === "rest") && p.speed <= STILL && !(c.startsWith("stand_") || c === "sit")) bad.push(`${p.id} waits in ${c}`);
        }
      });
      expect(bad.slice(0, 5)).toEqual([]);
      expect(seen.size).toBeGreaterThan(8);
    }
  });
  it("lets men with neighbouring numbers never wait in the same way or in step", () => {
    for (let n = 0; n < 700; n++) for (const d of [1, 2]) for (const t of [0, 17e3, 61e3, 400e3]) {
      const a = man(n), b = man(n + d);
      if (clipOf(a, "1914", t) === clipOf(b, "1914", t)) throw new Error(`${n} and ${n + d} alike`);
      const w = (m: TimedPose) => phaseOf({ ...m, action: "work", target: [0, 1.1, 0] }, "1914", t), g = Math.abs(w(a) - w(b));
      if (Math.min(g, 1 - g) < 0.1) throw new Error(`${n} and ${n + d} in step`);
    }
  });
  it("shows at least four outlines of waiting men, changing now and then", () => {
    const at = (t: number) => Array.from({ length: 60 }, (_, n) => clipOf(man(n), "1913", t));
    expect(new Set(at(0)).size).toBeGreaterThanOrEqual(4);
    const a = at(0), b = at(60e3); expect(a.some((c, i) => c !== b[i])).toBe(true); expect(a.some((c, i) => c === b[i])).toBe(true);
    expect(new Set(WAITING.flat()).size).toBe(6);
  });
  it("runs with the clock and never faster than the limit", () => {
    const p = man(4, { action: "work", reach: "over_frame", target: [0, 0.95, 0] }), c = clipOf(p, "1914", 0), dt = 40;
    for (const speed of [1, 2, 2.5, 10, 60]) { const d = ((phaseOf(p, "1914", 5000 + dt * speed, speed) - phaseOf(p, "1914", 5000, speed)) % 1 + 1) % 1; expect(d * CLIPS[c].seconds / (dt / 1000)).toBeLessThanOrEqual(MAX_RATE + 1e-6); }
    const step = phaseOf(p, "1914", 1000 * CLIPS[c].seconds + 700) - phaseOf(p, "1914", 700); expect(Math.min(Math.abs(step), 1 - Math.abs(step))).toBeLessThan(1e-6);
  });
  it("reads worker numbers", () => { expect(numberOf("w317")).toBe(317); });
});

describe("hit marks", () => {
  it("fit the clips the picture plays", () => {
    expect(hits.version).toBe(1); expect(Object.keys(hits.clips)).toContain("line_wrench");
    for (const [n, c] of Object.entries(hits.clips)) {
      expect(CLIPS[n as keyof typeof CLIPS]?.seconds, n).toBe(c.seconds); expect(c.hits.length).toBeGreaterThan(0);
      let last = -1; for (const h of c.hits) { expect(h.phase).toBeGreaterThanOrEqual(last); last = h.phase; expect(h.phase).toBeLessThan(1); expect(["L", "R"]).toContain(h.hand); expect(["wrench", "tighten", "hammer", "tap", "set"]).toContain(h.kind); expect(Math.abs(h.gain)).toBeLessThan(20); }
    }
  });
});
