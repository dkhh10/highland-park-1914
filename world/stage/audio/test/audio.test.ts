import { describe, expect, it } from "vitest";
import type { StageFrame } from "../../contract";
import { run } from "../../core/test/helpers";
import { bandGain, heard, hallImpulse, reverberation } from "../acoustics";
import { KeptPlaces, LIMITS, RateCap, VoicePool } from "../limiter";
import { CHAIN_PITCH, REAL_SPEED, Score, type ScoreOut } from "../score";
import { SHOTS } from "../sounds";

const EAR = { x: 245.82, y: 1.66, z: -87.48 };
const play = (year: "1913" | "1914", seconds: number, each?: (o: ScoreOut, f: StageFrame) => void, change?: (f: StageFrame) => StageFrame): ScoreOut[] => {
  const s = new Score(year), all: ScoreOut[] = [];
  run(year, seconds, (f) => { const g = change ? change(f) : f, o = s.frame(g, EAR); all.push(o); each?.(o, g); });
  return all;
};
const count = (l: ScoreOut[], shot: string) => l.reduce((a, o) => a + o.sounds.filter((s) => s.shot === shot).length, 0);

describe("score", () => {
  it("puts every blow of the work where that work is, inside its frame", () => {
    for (const year of ["1913", "1914"] as const) play(year, 20, (o, f) => {
      for (const s of o.sounds) {
        expect(SHOTS[s.shot]).toBeDefined();
        expect(Number.isFinite(s.level + s.x + s.y + s.z + s.delay)).toBe(true);
        if (["hammer", "tap", "brace", "wrench", "tighten"].includes(s.shot)) expect(f.men.some((m) => Math.hypot((m.target?.[0] ?? m.x) - s.x, (m.target?.[2] ?? m.z) - s.z) < 0.01)).toBe(true);
      }
    });
  }, 60000);
  it("has no chain in 1913 and no truck in 1914", () => {
    const a = play("1913", 30), b = play("1914", 30);
    expect(count(a, "link")).toBe(0);
    expect(a.some((o) => o.chains > 0)).toBe(false);
    expect(a.some((o) => o.steady.some((s) => s.kind === "truck"))).toBe(true);
    expect(b.some((o) => o.steady.some((s) => s.kind === "truck"))).toBe(false);
    expect(count(a, "step")).toBeGreaterThan(2 * count(b, "step"));
  }, 60000);
  it("lets a link pass at chain speed on each line", () => {
    let odo0 = 0, odo1 = 0;
    const l = play("1914", 40, (_o, f) => { odo0 ||= f.chains[0].odometer; odo1 = f.chains[0].odometer; });
    // per link and each of three lines: idler, drive, and the line beside the visitor
    expect(Math.abs(count(l, "link") / 9 - (odo1 - odo0) / CHAIN_PITCH)).toBeLessThan(1.5);
    const beside = l.flatMap((o) => o.sounds).filter((q) => q.shot === "link" && Math.abs(q.z - EAR.z) < 0.01);
    expect(new Set(beside.map((q) => q.x)).size).toBe(3);
  }, 60000);
  it("knows how far the tenth-nearest man at work is, and keeps one man's tool his own", () => {
    for (const year of ["1913", "1914"] as const) {
      const l = play(year, 10), own = l.flatMap((o) => o.sounds).filter((q) => ["brace", "wrench", "tap"].includes(q.shot));
      expect(l.every((o) => o.reach >= 5 && o.reach <= 18)).toBe(true);
      expect(own.every((q) => q.who !== undefined)).toBe(true);
      expect(new Set(own.map((q) => q.who)).size).toBeGreaterThan(5);
    }
  }, 60000);
  it("is silent about what stands still", () => {
    const l = play("1914", 12, undefined, (f) => ({ ...f, paused: true, t: 5000 }));
    expect(l.reduce((a, o) => a + o.sounds.length, 0)).toBe(0);
  }, 60000);
  it("turns blows into a soft bed of bounded density above real speed", () => {
    for (const speed of [60, 1000]) {
      const s = new Score("1913"), l: ScoreOut[] = [];
      let t = 0;
      run("1913", 20, (f, i) => { t = i * 0.033; l.push(s.frame({ ...f, speed: Math.max(speed, REAL_SPEED + 1) }, EAR)); });
      const n = l.flatMap((o) => o.sounds);
      expect(n.every((q) => q.soft)).toBe(true);
      expect(n.length / t).toBeLessThan(400);
    }
  }, 60000);
});

describe("limiter", () => {
  it("gives the nearest and loudest the places and never more than there are", () => {
    const p = new VoicePool(), got = Array.from({ length: 60 }, () => p.place(70, 3, 0, 1).place);
    expect(got.filter((g) => g === "hrtf")).toHaveLength(LIMITS.hrtf);
    expect(got.filter((g) => g === "pan")).toHaveLength(LIMITS.pan);
    expect(got.filter((g) => g === "field")).toHaveLength(60 - LIMITS.hrtf - LIMITS.pan);
    expect(p.place(90, 3, 0.1, 1).place).toBe("hrtf"); // clearly louder: takes one over
    expect(p.stolen).toBe(1);
    expect(p.place(70, 3, 2, 1).place).toBe("hrtf"); // free again
    expect(p.place(10, 3, 3, 1).place).toBe("drop");
    expect(p.place(70, 30, 3, 1).place).toBe("field");
    expect(p.place(90, 2, 3, 1, true).place).toBe("field"); // the bed never has places
  });
  it("keeps a place against a slightly louder rival", () => {
    const k = new KeptPlaces<string>(1, 4);
    k.assign([{ key: "a", level: 60 }, { key: "b", level: 58 }]);
    expect([...k.assign([{ key: "a", level: 60 }, { key: "b", level: 63 }])]).toEqual(["b"]);
    expect([...k.assign([{ key: "a", level: 60 }, { key: "b", level: 65 }])]).toEqual(["a"]);
    k.assign([]);
    expect(k.at).toEqual([null]);
  });
  it("caps the rate", () => {
    const c = new RateCap(100, 10);
    let n = 0;
    for (let i = 0; i < 1000; i++) if (c.take(i / 1000)) n++;
    expect(n).toBeGreaterThan(95); expect(n).toBeLessThan(115);
  });
});

describe("room", () => {
  it("falls with distance and rings shorter with more people in it", () => {
    expect(heard(90, 1)).toBeGreaterThan(heard(90, 4)); expect(heard(90, 4)).toBeGreaterThan(heard(90, 40));
    const a = reverberation(600) as unknown as number[], b = reverberation(200) as unknown as number[];
    for (let i = 0; i < a.length; i++) expect(a[i]).toBeLessThan(b[i]);
    // neither bass-heavy nor thin: within a few dB from 250 Hz to 4 kHz
    const [l] = hallImpulse(48000), g = [250, 500, 1000, 2000, 4000].map((f) => 20 * Math.log10(bandGain(l, 48000, f)));
    expect(Math.abs(g[2])).toBeLessThan(0.1);
    for (const v of g) expect(Math.abs(v)).toBeLessThan(5);
  });
});
