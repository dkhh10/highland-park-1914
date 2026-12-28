import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { ManPose } from "../../contract";
import { CLIPS } from "../../men/clipdata";
import { Crowd } from "../../men/crowd";
import { createModule as createMen } from "../../men/index";
import { looksFor } from "../../men/looks";
import { clipOf, phaseOf, type ClipName } from "../../men/timing";
import marks from "../../../../assets/stage/men/hits.json";
import { Feet } from "../feet";
import { idle, KIND, strokes, type Hands } from "../strokes";
import * as THREE from "three/webgpu";
import { describe, expect, it, vi } from "vitest";
import { Change } from "../../core/change";
import { WAVE } from "../engine";
import { StageAudio, type Taped } from "../index";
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

type Clips = Record<string, { hits: { phase: number; kind: string }[] }>;
describe("strokes of the hands", () => {
  const man = (n: number, op: string, o: Partial<ManPose> = {}): ManPose => ({ id: `w${n}`, x: 0, y: 0, z: 0, heading: 0, action: "work", reach: "over_frame", op: `chassis.${op}.work`, progress: 0, speed: 0, target: [0, 0.95, 0], carrying: null, ...o });
  const list = { hits: [{ at: 0.5, shot: "tap" as const, gain: 0 }, { at: 0.6, shot: "heavy" as const, gain: 0 }], cues: [], seconds: 60 };
  /** What strokes() plays at 60 frames a second; t in ms of the plant. */
  const play = (pose: ManPose, near: boolean, seconds: number, speed = 1) => {
    const hands: Hands = { ...idle(), phrase: list }, got: { t: number; shot: string }[] = [], n = seconds * 60, step = (1000 * speed) / 60;
    for (let i = 1; i <= n; i++) for (const s of strokes(pose, "1914", i * step, speed, hands, (i - 1) / n, i / n, near)) got.push({ t: (i - 1 + s.when) * step, shot: s.hit.shot });
    return got;
  };
  /** What the picture shows: the moments at which clip and phase of timing.ts, looked at every millisecond, reach a mark. */
  const shown = (pose: ManPose, seconds: number, speed = 1) => {
    const due: { t: number; shot: string }[] = [], end = seconds * 1000 * speed;
    let clip = "", was = 0;
    for (let t = 0; t <= end; t += speed) {
      const c = clipOf(pose, "1914", t, speed), q = phaseOf(pose, "1914", t, speed);
      if (c === clip) for (const h of (marks.clips as Clips)[c]?.hits ?? []) if (was <= q ? h.phase > was && h.phase <= q : h.phase > was || h.phase <= q) due.push({ t, shot: KIND[h.kind] });
      clip = c; was = q;
    }
    return due;
  };
  it("strikes near men when the clip on screen does, through pauses and changes of clip, no more and no less", () => {
    const kinds = new Set<string>();
    for (const op of ["B.op13", "B.op25", "B.op33", "B.op42"]) for (const n of [1, 4, 7, 12]) for (const y of [0.95, 0.7, 0.4]) for (const speed of [1, 4]) {
      const m = man(n, op, { target: [0, y, 0] }), due = shown(m, 100, speed).filter((d) => d.t > 40 * speed), got = play(m, true, 100, speed).filter((g) => g.shot !== "heavy" && g.t > 40 * speed);
      const name = `${op} man ${n} height ${y} at ${speed}x`;
      expect(got.map((g) => g.shot), name).toEqual(due.map((d) => d.shot));
      got.forEach((g, i) => expect(Math.abs(g.t - due[i].t), name).toBeLessThan((1000 * speed) / 60 + speed));
      due.forEach((d) => kinds.add(d.shot));
    }
    expect([...kinds].sort()).toEqual(["brace", "clink", "hammer", "tap", "tighten", "wrench"]);
  });
  it("plays nothing when the speed or the clock jumps", () => {
    const m = man(4, "B.op13"), hands: Hands = { ...idle(), phrase: { ...list, hits: [] } };
    let extra = 0;
    for (let i = 1; i < 400; i++) { const t = i * 5000; strokes(m, "1914", t, 1, hands, 0, 0, true); extra += strokes(m, "1914", t + 17, 4, hands, 0, 0, true).length; }
    expect(extra).toBe(0);
  });
  it("keeps parts with weight from the list, drops its tool strokes near and plays the list alone further off", () => {
    const m = man(7, "B.op13");
    expect(play(m, true, 30).filter((g) => g.shot === "heavy")).toHaveLength(1);
    expect(play(m, true, 30).some((g) => g.shot === "tap")).toBe(false);
    expect(play(m, false, 30).map((g) => g.shot)).toEqual(["tap", "heavy"]);
  });
  it("is silent for a man who waits", () => expect(play(man(7, "B.op13", { action: "wait" }), true, 30)).toHaveLength(0));
  it("knows a sound for every kind of mark in the file", () => {
    for (const c of Object.values(marks.clips as Clips)) for (const h of c.hits) expect(KIND[h.kind], h.kind).toBeDefined();
  });
});

const CROWD = resolve(import.meta.dirname, "../../../../assets/stage/men/crowd.bin");
describe.skipIf(!existsSync(CROWD))("feet", async () => {
  // the men as they are drawn: the real module works out every man, nothing here repeats its rules
  const real = globalThis.fetch; globalThis.fetch = (async () => new Response(readFileSync(CROWD))) as typeof fetch;
  const t = () => new THREE.DataArrayTexture(new Uint8Array(4), 1, 1, 1);
  const crowd = await Crowd.load("crowd.bin", { head: t(), headN: t(), arm: t(), armN: t(), mac: t(), mac2: t(), fabrics: t() } as never, looksFor, 620, 1);
  globalThis.fetch = real;
  const men = createMen(async () => crowd);
  await men.init({ camera: new THREE.PerspectiveCamera(55, 1.6, 0.05, 400), scene: new THREE.Scene(), sun: { direction: new THREE.Vector3(0, 1, 0) }, renderer: { backend: { isWebGPUBackend: true } }, assetUrl: (p: string) => p, gap() {} } as never);
  Object.assign(men.dev, { all: true, feet: false, hands: false });

  it.each(["1913", "1914"] as const)("sets a heel down in %s when the walk of the picture does, also when the sound starts later", (year) => {
    men.setYear(year);
    const score = new Score(year), feet = new Feet(), last = new Map<string, { clip: string; phase: number }>();
    let due = 0, got = 0, heard = 0, wrong = 0, busy = 0, turned = 0, k = 0;
    run(year, 12, (f) => {
      const late = k++ > 300, heels = new Map<string, number>();
      men.update(f);
      for (const p of f.men) {
        const m = men.dev.slotOf(p.id) as unknown as { clip: string; plays: { clip: string; phase: number }[] }, clip = m.clip as ClipName, phase = m.plays.find((q) => q.clip === clip)!.phase, was = last.get(p.id);
        last.set(p.id, { clip, phase });
        if (!was || was.clip !== clip || CLIPS[clip].speed === 0) continue;
        const way = phase - was.phase - Math.round(phase - was.phase);
        if (Math.abs(way) > 0.25) { turned++; continue; } // nobody goes a quarter of a round of steps in one picture (0.08 at the quickest): he has turned from going backwards to going ahead, and the clip runs the other way from its mirrored place (walk() in men/timing.ts); no foot comes down
        for (const h of (marks.clips as Clips)[clip].hits) { const d = h.phase - was.phase - Math.round(h.phase - was.phase); if (way > 0 ? d > 0 && d <= way : d <= 0 && d > way) heels.set(p.id, (heels.get(p.id) ?? 0) + 1); }
      }
      feet.follow(f);
      for (const p of f.men) {
        const a = heels.get(p.id) ?? 0, b = feet.of(p.id).length;
        due += a; got += b;
        if (a !== b) wrong++;
        // hands at work or at rest in the picture: no footfall, however he moves
        if (CLIPS[last.get(p.id)!.clip as ClipName].speed === 0) { if (p.speed > 0.05) busy++; expect(b, `${p.id} ${last.get(p.id)!.clip}`).toBe(0); }
      }
      if (!late) score.follow(f);
      else {
        const near = f.men.filter((p) => p.y <= 0.2 && Math.abs(p.x - EAR.x) + Math.abs(p.z - EAR.z) <= 16), want = near.reduce((a, p) => a + (heels.get(p.id) ?? 0), 0);
        const out = score.frame(f, EAR).sounds.filter((q) => q.shot === "step" && Math.abs(q.x - EAR.x) + Math.abs(q.z - EAR.z) <= 16);
        if (k > 302 && out.length !== want) wrong++;
        heard += out.length;
      }
    });
    console.log(year, "heels", due, got, "heard", heard, "wrong", wrong, "moving without walking", busy, "turned round, left out", turned);
    expect(turned).toBeLessThanOrEqual(5); // measured on 28 December: 3 in 1913, 0 in 1914
    expect(wrong).toBe(0);
    expect(got).toBe(due);
    if (year === "1913") { expect(due).toBeGreaterThan(200); expect(heard).toBeGreaterThan(20); }
  }, 120_000);
});

describe("change of year", () => {
  it("lets everything die away with the clock, and nobody who comes back makes a volley", () => {
    const score = new Score("1913"), none: never[] = [];
    let i = 0, before = 0, rest = 0, most = 0, usual = 0;
    run("1913", 12, (f) => {
      i++;
      const s = i * 0.033, gone = s > 5 && s < 8, pace = s > 4.5 && s < 8.5 ? 0.02 : 1;
      const o = score.frame({ ...f, speed: pace, ...(gone ? { men: none, cars: none, trucks: none, piles: none, events: none } : {}) }, EAR), loud = o.steady.reduce((a, q) => a + 10 ** (q.level / 10), 0);
      expect(o.changing).toBe(pace !== 1);
      expect(o.empty).toBe(gone);
      if (gone) expect(o.sounds.filter((q) => q.shot !== "step")).toHaveLength(0);
      if (s > 4 && s < 4.4) before = Math.max(before, loud);
      if (s > 4.6 && s < 4.9) rest = Math.max(rest, loud);
      if (s > 2 && s < 4.4) usual = Math.max(usual, o.sounds.length);
      if (s >= 8 && s < 8.2) most = Math.max(most, o.sounds.length);
    });
    expect(rest).toBeLessThan(before / 50);
    expect(most).toBeLessThanOrEqual(usual);
  }, 60000);
  it("brings the chains when the wave of the picture is where they are", () => {
    /** Seconds from the turn until the new picture outweighs the old at each distance: the formula of pipeline.ts reveal(). */
    const wave = (keys: number[]) => {
      let year = "1913", t = 0, turned = -1, amount = 0, far = 0;
      const at: number[] = [], c = new Change({ hold() {}, release() {}, reveal(a, f) { amount = a; far = f; }, turn(y) { year = y; turned = t; } });
      const go = (sec: number, to: "1913" | "1914", key: number) => { c.start(to); turned = -1; for (const end = t + sec, k = t + key; t < end; t += 1 / 60) { if (key && Math.abs(t - k) < 1 / 120) c.start(to); c.advance(1 / 60); if (turned >= 0) WAVE.away.forEach((d, i) => { if (at[i] === undefined && amount * (far + 1) - far * Math.sqrt(d / 70) >= 0.5) at[i] = t - turned; }); } };
      keys.forEach((k, i) => { at.length = 0; go(8, i % 2 ? "1913" : "1914", k); });
      expect(year).toBe(keys.length % 2 ? "1914" : "1913");
      return at;
    };
    const close = (a: number[], b: readonly number[], by: number) => b.forEach((v, i) => expect(Math.abs(a[i] - v), `${a} against ${b}`).toBeLessThan(by));
    close(wave([0]), WAVE.full, 0.04);
    close(wave([0, 0, 0]), WAVE.short, 0.04);
    expect(Math.max(...WAVE.skipped)).toBeLessThan(0.45); // over before the short dissolve is
    close(wave([0.5]), WAVE.skipped, 0.2);
  });
  it("writes a film's score down frame by frame, with the change of year where it happens", () => {
    const tape: Taped[] = [], camera = new THREE.PerspectiveCamera(), a = new StageAudio();
    vi.stubGlobal("window", { __stageTape: tape });
    (a as unknown as { stage: unknown }).stage = { camera };
    camera.position.set(EAR.x, EAR.y, EAR.z);
    run("1913", 1, (f) => a.update(f));
    const n = tape.length;
    a.setYear("1914");
    run("1914", 1, (f) => a.update(f));
    vi.unstubAllGlobals();
    expect(tape.length).toBe(2 * n);
    expect(tape.map((s, i) => (s.year ? i : -1)).filter((i) => i >= 0)).toEqual([n]);
    expect(tape.every((s, i) => !i || s.t > tape[i - 1].t)).toBe(true);
    expect(tape[2 * n - 1].t).toBeCloseTo((2 * n - 1) * 0.033, 3);
    expect(tape[0].pose.fz).toBeCloseTo(-1, 5);
    expect(tape.reduce((q, s) => q + (s.out?.sounds.length ?? 0), 0)).toBeGreaterThan(20);
    // JSON turns what is not a number into null: the render would stop on it (it also turns -0 into 0, which is no matter)
    const bad: string[] = [];
    JSON.stringify(tape, (k, v) => { if (typeof v === "number" && !Number.isFinite(v)) bad.push(k); return v; });
    expect(bad).toEqual([]);
  }, 60000);
});
