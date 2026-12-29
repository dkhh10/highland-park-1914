import { existsSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { keyOf, placed } from "../../../../tools/voice/key";
import voices from "../../../../tools/voice/voices.json";
import table from "../../story/narration.json";
import { SCENES } from "../../story/scenes";
import type { Pose } from "../engine";
import type { ScoreOut, Sound } from "../score";
import { BEAT, Directed, JOLT_AT, MIX, SEAT, seated } from "../story";
import { GONE, Narrator } from "../voice";

const DIR = resolve(import.meta.dirname, "../../../../assets/stage/voice");
const EAR: Pose = { x: 245, y: 1.6, z: -100, fx: 0, fy: 0, fz: -1 };
const out = (sounds: Partial<Sound>[], more: Partial<ScoreOut> = {}): ScoreOut => ({ sounds: sounds.map((s) => ({ delay: 0, shot: "wrench", level: 80, x: 245, y: 1, z: -103, soft: false, ...s })), steady: [], chains: 0, bed: false, pace: 1, changing: false, empty: false, rush: 0, reach: 8, ...more });

describe("the story's sound", () => {
  it("knows every scene, and the chain takes hold when the picture's does", () => {
    for (const q of SCENES) expect(MIX[q.id], `how ${q.id} sounds stands in audio/story.ts`).toBeDefined(); expect(SCENES.find((q) => MIX[q.id].cues)!.jolt).toBe(JOLT_AT);
  });
  it("has the man in front and nobody else, and no speeded-up work", () => {
    const d = new Directed(), crowd = [{ by: "w38" }, { by: "w1" }, { by: "w2", shot: "hammer" as const }, {}];
    expect(d.frame(out(crowd), EAR, { scene: "man", s: 1, rate: 1, hero: "w38" }, 0.02).sounds.map((s) => s.by)).toEqual(["w38"]);
    for (const q of [out(crowd, { bed: true }), out(crowd)]) expect(d.frame(q, EAR, { scene: "tangle", s: 4, rate: 60, hero: "w38" }, 0.02).sounds).toEqual([]);
  });
  it("hears the chain take hold once, then a beat that does not follow the fast clock", () => {
    const d = new Directed(), at: number[] = [], jolt: number[] = [];
    for (let s = 0; s < 4.6; s += 0.02) for (const q of d.frame(out([{ shot: "link" }], { chains: s > 1 ? 1 : 0 }), EAR, { scene: "floor", s, rate: s > 1 ? 22 : 0, hero: "w66" }, 0.02).sounds) { if (q.shot === "slack") jolt.push(s); if (q.shot === "link") at.push(s); }
    expect(jolt.length).toBe(2); expect(Math.abs(jolt[0] - JOLT_AT)).toBeLessThan(0.07); expect(at.length).toBeGreaterThan(1); at.slice(1).forEach((s, i) => expect(s - at[i]).toBeGreaterThan(BEAT - 0.03));
  });
  it("keeps a sound near the middle however the camera turns", () => {
    for (let a = 0; a < 6.3; a += 0.1) { const q = seated({ x: 245, y: 1, z: -103 }, { ...EAR, fx: Math.sin(a), fz: -Math.cos(a) }); expect(Math.abs(Math.atan2(q.x - SEAT.x, SEAT.z - q.z))).toBeLessThan(0.51); }
  });
});

describe("the narrator", () => {
  it("has a file for every sentence, spoken from the words that stand in the table (else: tools/voice.sh)", () => {
    const done = JSON.parse(readFileSync(resolve(DIR, "rendered.json"), "utf8")) as Record<string, { key: string }>; let size = 0;
    for (const l of table.lines) { expect(existsSync(resolve(DIR, l.file)), l.file).toBe(true); expect(done[l.file].key, `"${l.text}" was changed`).toBe(keyOf(l.text, (voices as unknown as Record<string, Record<string, Parameters<typeof keyOf>[1]>>)[table.voices][l.who])); size += statSync(resolve(DIR, l.file)).size; }
    expect(size).toBeLessThan(1e6);
  });
  /** Only once the scenes have been cut to the words: `timed` in narration.json. */
  it.runIf(table.timed)("comes to each sentence in time, and is done before the story is", () => {
    const done = JSON.parse(readFileSync(resolve(DIR, "rendered.json"), "utf8")) as Record<string, { seconds: number }>;
    for (const [l, p] of placed(table.lines, done)) { expect(p.from, `"${l.text}" is not said`).not.toBeNull(); expect(p.from! - p.want!, `"${l.text}" comes late`).toBeLessThan(0.4); expect(p.ends).not.toMatch(/after/); }
  });
  it("names scenes that exist, or none", () => { for (const l of table.lines) if (l.scene !== null) expect(SCENES.map((q) => q.id)).toContain(l.scene); });
  const OWN = [["man", 0.8], ["walk", 0.7], ["walk", 5.4], ["tangle", 9]].map(([scene, at], i) => ({ row: i + 1, who: "N", scene: String(scene), at: Number(at), text: "", file: "", ...(i === 3 ? { hush: 1.5 } : {}) }));
  afterEach(() => vi.unstubAllGlobals());
  it("waits with the story, takes up his sentence again, and is gone when it is left", () => {
    const param = () => ({ value: 1, setTargetAtTime(v: number) { this.value = v; }, setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} }), made: { start: number[]; stopped: boolean }[] = [];
    vi.stubGlobal("GainNode", class { gain = param(); connect(x: unknown) { return x; } });
    vi.stubGlobal("AudioBufferSourceNode", class { me = { start: [] as number[], stopped: false }; constructor() { made.push(this.me); } connect(x: unknown) { return x; } start(...a: number[]) { this.me.start = a; } stop() { this.me.stopped = true; } });
    const duck = param(), n = new Narrator({ currentTime: 0 } as never, {} as never, duck as never, OWN.map(() => ({ duration: 3 }) as never), OWN), told = (scene: string, s: number) => ({ scene, s, rate: 1, hero: "w38" });
    n.frame(told("man", 0), 0); expect(made.length).toBe(0);
    n.frame(told("man", 0.7), 0.7); expect(n.speaking).toBe(0); expect(duck.value).toBeLessThan(0.5);
    n.pause(true, 2); expect(made[0].stopped).toBe(true); expect(n.speaking).toBe(-1); n.frame(told("man", 2), 60); expect(made.length).toBe(1);
    n.pause(false, 61); expect(made.length).toBe(2); expect(made[1].start[1]).toBeGreaterThan(0.5); expect(made[1].start[1]).toBeLessThan(1.5);
    n.frame(told("carry", 3), 65); n.frame(told("carry", 4), 66); expect(n.speaking).toBe(-1); expect(duck.value).toBe(1);
    n.frame(told("walk", 1), 68); expect(n.speaking).toBe(1); n.frame(undefined, 69); expect(n.speaking).toBe(-1); expect(made[2].stopped).toBe(true); expect(duck.value).toBe(1);
    // a line whose scene is over is left out; a hush before a line, and until it has been said
    const m = new Narrator({ currentTime: 0 } as never, {} as never, duck as never, OWN.map(() => ({ duration: 3 }) as never), OWN); m.frame(told("tangle", 7), 100); expect(m.speaking).toBe(-1); expect(duck.value).toBe(1);
    m.frame(told("tangle", 7.6), 100.6); expect(duck.value).toBeCloseTo(10 ** (GONE / 20)); m.frame(told("tangle", 8.9), 101.9); expect(m.log.map((q) => q.row)).toEqual([4]); expect(duck.value).toBeCloseTo(10 ** (GONE / 20)); m.frame(told("tangle", 12.5), 105.5); m.frame(told("tangle", 12.6), 105.6); expect(duck.value).toBe(1);
    // the story again, from its beginning
    n.frame(told("man", 1), 90); expect(n.speaking).toBe(0);
  });
});
