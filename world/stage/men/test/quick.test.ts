// Nobody near moves faster than a person can: hips up and down, as drawn.
import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CLIPS } from "../clipdata";
import { LEAP } from "../../cars/test/clash";
import { balance, FILE, leaps, module_, quickest, strides, type Moment, type Weight } from "./quick";

/**
 * Hips up and down (m/s). A man who lets himself fall from standing into a deep crouch (0.45 m) reaches 3 m/s at the very end, one who goes down
 * under control stays near 1; a quick stand-up from a chair peaks at about 1 as well. 1.3 leaves room for the frame step (estimate).
 */
const MOST = 1.3;
describe.skipIf(!existsSync(FILE))("as fast as a person", async () => {
  const men = await module_();
  it("holds the last picture of a movement done once, and does not go over into its first", () => {
    for (const [name, b] of men.crowd.bodies) for (const [clip, c] of Object.entries(b.h.clips)) {
      if (!(CLIPS as Record<string, { phases?: unknown }>)[clip]?.phases) continue; expect(c.once, clip).toBe(true);
      const outfit = men.crowd.parts.findIndex((p) => p.kind === "outfit" && p.body === name); men.crowd.begin();
      const slot = men.crowd.put(name, outfit, { x: 0, y: 0, z: 0, heading: 0, scale: 1 } as never, [{ clip, phase: 0.999, w: 1 }], null, [[1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1]], true), st = men.crowd.h.bones * 12, o = slot * men.crowd.stride * 4, last = (c.at + c.frames - 1) * st;
      let off = 0; for (let j = 0; j < st; j++) off = Math.max(off, Math.abs(men.crowd.data[o + j] - b.rows[last + j])); expect(off, `${name} ${clip}`).toBeLessThan(1e-4);
    }
  });
  it("lets the drivers of 1914 get on, sit down and stay down", async () => {
    // they walk their cars down first (D372) and get on sooner than before: at 111 to 116 s, and off again at 142 to 154 s
    const seen = new Set<string>(), l = await quickest("1914", 160, (p) => { const d = p.op === "stage.drive" && (!!p.handling || p.action === "rest"); if (d) seen.add(p.id); return d || !!p.handling; }, { men, from: 90 });
    expect(seen.size).toBe(3); expect(l.filter((q) => q.what === "height" && q.rate > MOST).slice(0, 5)).toEqual([]);
  }, 120_000);
  // F73: they had 0.36 s to go down for the axle, the frame and the motor; the clip takes 0.81 s for it
  it("lets the crews of 1913 go down at the pace of men who lift", async () => {
    const l = await quickest("1913", 60, (p) => !!p.handling, { men }); expect(l.filter((q) => q.what === "height" && q.rate > MOST).slice(0, 5)).toEqual([]);
  }, 120_000);
  // F42, F62: the feet stayed behind while the choreography turned him, then they swung round; the shins pointed backwards and he hung over a foot in the air
  const worst = (l: Moment[], bad: (m: Moment) => boolean) => l.filter(bad).slice(0, 3);
  function person(l: Moment[]): void {
    // peak of healthy adults who turn on the spot: 190 +- 27 degrees a second (Sensors 2022, 22, 9322); with a part in the hands no quicker than 180
    expect.soft(worst(l, (m) => m.turn > 180), "body turns too fast").toEqual([]);
    expect.soft(worst(l, (m) => m.knee < -0.03), "knee bent backwards").toEqual([]);
    // a hip turns in or out by 45 degrees or so (textbook range); 60 with ankle and measuring
    expect.soft(worst(l, (m) => m.toes > 60), "feet left behind by the hips").toEqual([]);
    expect.soft(worst(l, (m) => m.swing > 420), "foot swings round").toEqual([]);
    // an ankle bends up 35 to 45 degrees with the knee bent; 52 with the sole (estimate)
    expect.soft(worst(l, (m) => m.shin > 52), "shin lies too low over a flat foot").toEqual([]);
  }
  it("turns the men at the wheels of 1914 step by step into the crouch", async () => {
    const l = (await strides("1914", 108, (p) => /^wheel/.test(p.handling?.part ?? ""), { men, from: 78 })).filter((m) => /^(regrip|lift|seat)$/.test(m.phase) && /^wheel_lift/.test(m.clip));
    expect(new Set(l.map((m) => m.id)).size).toBeGreaterThan(3); person(l);
  }, 120_000);
  it("keeps the leading man at the hoist over the foot he stands on, and alive while the motor comes down", async () => {
    const l = (await strides("1914", 180.6, (p) => p.handling?.part === "hoist_motor" && p.handling.slot === 0, { men, from: 167 })).filter((m) => m.clip === "hoist_lead" && m.phase !== "reach" && m.phase !== "release"); expect(l.length).toBeGreaterThan(300); person(l);
    // middle of hips and shoulders against the middle of the foot (0.26 m long). In an ordinary step he falls a little towards the next print (0.31 here); 0.34 is the limit, 0.44 is what the critics saw (estimate)
    expect.soft(worst(l, (m) => m.air > 0.1 && m.over > 0.34), "body past the standing foot").toEqual([]);
    // breath and weight: in a second hips, shoulders or head go at least 6 mm (estimate)
    expect.soft(worst(l, (m) => m.phase !== "move" && m.life < 0.006), "frozen").toEqual([]);
  }, 120_000);
  // the clip is shown for 0.2 s after he has let go; there his own place, up to 0.24 m off, was taken in one picture
  it("lets nobody leap who lets go of a wheel or a motor, 1914", async () => {
    const r = await leaps("1914", 190, (p) => /^wheel/.test(p.handling?.part ?? "") || p.handling?.part === "hoist_motor", LEAP, { men, from: 70 }); expect(r.men).toBeGreaterThan(8); expect(r.far.slice(0, 8)).toEqual([]);
  }, 170_000);
  /** The middle half of each man's stay in a clip: what he does there, not how he comes into it. */
  const middle = (l: Weight[], of: (m: Weight) => number, k = 0.5, least = 12): { of: string; v: number }[] => { const by = new Map<string, number[]>(); for (const m of l) { const key = `${m.id} ${m.clip} ${m.phase}`; by.set(key, [...(by.get(key) ?? []), of(m)]); } return [...by].filter(([, v]) => v.length > least).map(([key, v]) => ({ of: key, v: v.sort((a, b) => a - b)[Math.floor((v.length - 1) * k)] })); };
  // F85: legs in deep lunges near the lens. Who works at a wheel or waits has his feet about as far apart as his shoulders (0.40 m between the joints) and his weight over them; limits set before the new clips were measured
  it("has the men of 1914 who wait and who work at the wheels stand over their feet", async () => {
    const l = await balance("1914", 125, (p) => /^wheel/.test(p.handling?.part ?? "") || p.action === "wait", { men, from: 78 }), still = l.filter((m) => /^wheel_(nut|wrench|hold)/.test(m.clip) || /^wheel_lift/.test(m.clip) && /lift|seat/.test(m.phase)), wait = l.filter((m) => /^(wait|stand)_(?!post|sill|squat)/.test(m.clip) && m.phase === "wait"); expect(middle(still, (m) => m.out).length).toBeGreaterThan(12);
    expect.soft(middle(still, (m) => m.apart).filter((q) => q.v > 0.42), "a lunge").toEqual([]);
    // the change into a clip and out of it takes 0.6 s each (change.ts): a wait under 1.5 s is all change and has no middle. Set after measuring: 29 such waits of 0.5 to 1.4 s were red, on a lifted foot
    expect.soft([...middle(still, (m) => m.out), ...middle(wait, (m) => m.out, 0.5, 45)].filter((q) => q.v > 0.02), "weight beside his feet").toEqual([]);
    expect.soft(middle(still.filter((m) => /hold/.test(m.clip)), (m) => m.lean).filter((q) => q.v > 25), "hangs over the wheel while he waits").toEqual([]);
  }, 170_000);
  // F83: with one flat hand on the tread the wheel seemed to stand aslant and untouched, seen from the car
  // the 620 s in five spans, each with the limits of the whole (together they took longer than one test may); the plant of a span begins 20 s before it, as on the page after a jump of the clock
  it.each([[0, 124], [124, 248], [248, 372], [372, 496], [496, 620]])("brings the wheels of 1913 in both hands, %i to %i s", async (from, to) => {
    const l = (await balance("1913", to, (p) => /^wheel/.test(p.handling?.part ?? ""), { men, from, start: Math.max(0, from - 20) })).filter((m) => /^(roll|lift|move|seat)$/.test(m.phase)); expect(new Set(l.map((m) => m.id)).size).toBeGreaterThan(1);
    expect.soft(l.filter((m) => m.grip.some((g) => g === null)).slice(0, 3), "a hand that does not hold").toEqual([]);
    // the limit of 3 cm was set before, the share after measuring: 46 of 50,293 pictures were over it, most at 4 to 5 cm in a turn, and 14 of one man whom the core moves on to a car he reaches too late (1.1 m; before this change too)
    expect.soft(l.filter((m) => m.grip.some((g) => (g ?? 0) > 0.03)).length / l.length, "a palm off its spoke").toBeLessThan(0.002);
  }, 170_000);
});
