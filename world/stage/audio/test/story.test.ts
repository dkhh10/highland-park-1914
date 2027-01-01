import { existsSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { keyOf, placed } from "../../../../tools/voice/key";
import voices from "../../../../tools/voice/voices.json";
import table from "../../story/narration.json";
import { SCENES } from "../../story/scenes";
import type { Pose } from "../engine";
import { heard } from "../acoustics";
import type { ScoreOut, Sound } from "../score";
import { Directed, JOLT_AT, MIX, SEAT, mixOf, seated } from "../story";
import { GONE, Narrator } from "../voice";

const DIR = resolve(import.meta.dirname, "../../../../assets/stage/voice");
const EAR: Pose = { x: 245, y: 1.6, z: -100, fx: 0, fy: 0, fz: -1 };
const out = (sounds: Partial<Sound>[], more: Partial<ScoreOut> = {}): ScoreOut => ({ sounds: sounds.map((s) => ({ delay: 0, shot: "wrench", level: 80, x: 245, y: 1, z: -103, soft: false, ...s })), steady: [], chains: 0, bed: false, pace: 1, changing: false, empty: false, rush: 0, reach: 8, ...more });

describe("the story's sound", () => {
  it("knows every scene, and the chain takes hold when the picture's does", () => {
    expect(SCENES.find((q) => q.jolt !== undefined)!.jolt).toBe(JOLT_AT); expect(mixOf(SCENES.find((q) => q.jolt !== undefined)!.id).cues).toBeDefined();
    for (const q of SCENES) { const m = mixOf(q.id); if (!MIX[q.id]) console.log(`${q.id} has no sound of its own in audio/story.ts yet`); expect(m.bed.length).toBeGreaterThan(0); if (q.aside) expect(Object.keys(m.rooms ?? {}).length, `${q.id} is a room, not a hole`).toBeGreaterThan(0); }
  });
  it("has the man in front, everybody else behind him, and no speeded-up work", () => {
    const d = new Directed(), crowd = [{ by: "w38" }, { by: "w1" }, { by: "w2", shot: "hammer" as const, level: 98 }, {}], q = d.frame(out(crowd), EAR, { scene: "carry", s: 1, rate: 1, hero: "w38" }, 0.02).sounds, ear = (s: Sound) => heard(s.level, Math.hypot(s.x - SEAT.x, s.y - SEAT.y, s.z - SEAT.z));
    expect(q[0].by).toBe("w38"); expect(q.some((s) => s.by === "w2" && s.shot === "hammer")).toBe(true); for (const s of q.slice(1)) expect(ear(s), s.shot).toBeLessThan(ear(q[0]));
    for (const q of [out(crowd, { bed: true }), out(crowd)]) expect(d.frame(q, EAR, { scene: "tangle", s: 1.2, rate: 60, hero: "w38" }, 0.02).sounds).toEqual([]);
  });
  it("hears the chain take hold once, at the moment of the picture", () => {
    const d = new Directed(), jolt: number[] = [];
    for (let s = 0; s < 4.4; s += 0.02) for (const q of d.frame(out([{ shot: "link" }], { chains: 1 }), EAR, { scene: "jolt", s, rate: 1, hero: "w66" }, 0.02).sounds) { expect(q.shot).not.toBe("link"); if (q.shot === "slack") jolt.push(s); }
    expect(jolt.length).toBe(2); expect(Math.abs(jolt[0] - JOLT_AT)).toBeLessThan(0.07);
  });
  it("leaves no room behind after the last word, and one in every pause before it", () => {
    const d = new Directed(), t = { scene: "cold", s: 8, rate: 0, hero: "w66" }; expect(d.frame(out([]), EAR, t, 0.02).mixed!.rooms).toHaveProperty("lamp"); expect(d.frame(out([]), EAR, t, 0.02, true).mixed!.rooms).toEqual({});
    for (const id of ["question", "rest", "jolt", "caught"]) expect(Object.keys(MIX[id].rooms ?? {}), id).toContain("air");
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
  const OWN = [["hands", 0.8], ["walk", 0.7], ["walk", 5.4], ["tangle", 9]].map(([scene, at], i) => ({ row: i + 1, who: "N", scene: String(scene), at: Number(at), text: "", file: "", ...(i === 3 ? { hush: 1.5 } : {}) }));
  afterEach(() => vi.unstubAllGlobals());
  it("waits with the story, takes up his sentence again, and is gone when it is left", () => {
    const param = () => ({ value: 1, setTargetAtTime(v: number) { this.value = v; }, setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} }), made: { start: number[]; stopped: boolean }[] = [];
    vi.stubGlobal("GainNode", class { gain = param(); connect(x: unknown) { return x; } });
    vi.stubGlobal("AudioBufferSourceNode", class { me = { start: [] as number[], stopped: false }; constructor() { made.push(this.me); } connect(x: unknown) { return x; } start(...a: number[]) { this.me.start = a; } stop() { this.me.stopped = true; } });
    const duck = param(), n = new Narrator({ currentTime: 0 } as never, {} as never, duck as never, OWN.map(() => ({ duration: 3 }) as never), OWN), told = (scene: string, s: number) => ({ scene, s, rate: 1, hero: "w38" });
    n.frame(told("hands", 0), 0); expect(made.length).toBe(0);
    n.frame(told("hands", 0.7), 0.7); expect(n.speaking).toBe(0); expect(duck.value).toBeLessThan(0.5);
    n.pause(true, 2); expect(made[0].stopped).toBe(true); expect(n.speaking).toBe(-1); n.frame(told("hands", 2), 60); expect(made.length).toBe(1);
    n.pause(false, 61); expect(made.length).toBe(2); expect(made[1].start[1]).toBeGreaterThan(0.5); expect(made[1].start[1]).toBeLessThan(1.5);
    n.frame(told("carry", 3), 65); n.frame(told("carry", 4), 66); expect(n.speaking).toBe(-1); expect(duck.value).toBe(1);
    n.frame(told("walk", 1), 68); expect(n.speaking).toBe(1); n.frame(undefined, 69); expect(n.speaking).toBe(-1); expect(made[2].stopped).toBe(true); expect(duck.value).toBe(1);
    // a line whose scene is over is left out; a hush before a line, and until it has been said
    const m = new Narrator({ currentTime: 0 } as never, {} as never, duck as never, OWN.map(() => ({ duration: 3 }) as never), OWN); m.frame(told("tangle", 7), 100); expect(m.speaking).toBe(-1); expect(duck.value).toBe(1);
    m.frame(told("tangle", 7.6), 100.6); expect(duck.value).toBeCloseTo(10 ** (GONE / 20)); m.frame(told("tangle", 8.9), 101.9); expect(m.log.map((q) => q.row)).toEqual([4]); expect(duck.value).toBeCloseTo(10 ** (GONE / 20)); m.frame(told("tangle", 12.5), 105.5); m.frame(told("tangle", 12.6), 105.6); expect(duck.value).toBe(1);
    // the story again, from its beginning
    n.frame(told("hands", 1), 90); expect(n.speaking).toBe(0);
  });
});
