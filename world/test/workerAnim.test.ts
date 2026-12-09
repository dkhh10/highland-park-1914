// Worker clip binding rules (world/src/workerAnim.ts) against the real anim_map.json and the
// clip catalogue assets/char/char.worker.anim.json.

import { describe, expect, it } from "vitest";
import animMap from "../layout/anim_map.json";
import animCat from "../../assets/char/char.worker.anim.json";
import { chooseClip, flowToLeft, lineKeyFor, timeWarp, type AnimMap, type ClipCatalogue, type ClipInfo } from "../src/workerAnim";

const MAP = animMap as unknown as AnimMap;
const CAT = animCat as unknown as ClipCatalogue;
const W = MAP.timeWarp;

const clip = (o: Partial<ClipInfo>): ClipInfo => ({ set: "x", duration_s: 2, loop: false, nominal_s: 2, line: null, prop: null, propVisible: [], flowDependent: false, events: [], ...o });

describe("timeWarp (anim_map timeWarp.rule)", () => {
  it("fits n whole plays into D when the rate stays inside the clamp", () => {
    const r = timeWarp(4.4, clip({}), 1.1, W); // n = round(2.2) = 2, rate = 4/4.4
    expect(r.clamped).toBe(false);
    expect(r.rate).toBeCloseTo(4 / 4.4, 9);
    expect(r.t).toBeCloseTo(1.1 * (4 / 4.4), 9);
  });
  it("clamps and holds the last frame of a one-shot clip", () => {
    const r = timeWarp(0.5, clip({ nominal_s: 2, duration_s: 2 }), 0.49, W); // rate 4 > 1/min
    expect(r.clamped).toBe(true);
    expect(r.rate).toBeCloseTo(1 / W.min, 9);
    expect(r.t).toBeLessThanOrEqual(2);
  });
  it("clamps and loops a loop clip", () => {
    const r = timeWarp(0.5, clip({ loop: true }), 0.49, W);
    expect(r.clamped).toBe(true);
    expect(r.t).toBeLessThan(2);
  });
});

describe("chooseClip", () => {
  const lineB = "magneto.B.line";
  it("maps transports to clip line keys through the height parameters", () => {
    expect(lineKeyFor(lineB, MAP)).toBe("h35");
    expect(lineKeyFor("magneto.A.line", MAP)).toBe("h27");
  });
  it("uses the state clips for every non-working state, and nothing for off", () => {
    for (const [state, name] of Object.entries(MAP.stateClips)) {
      if (state === "working") continue; // "by operation": covered below
      const c = chooseClip({ id: "w1", state, op: null, transport: lineB }, 0, "clip", 0, MAP, CAT);
      if (name === null) expect(c).toBeNull();
      else expect(c!.clip).toBe(name.replace("<line>", "h35"));
    }
  });
  it("every working op of the map resolves to a clip in the catalogue", () => {
    for (const [op, e] of Object.entries(MAP.ops)) {
      const c = chooseClip({ id: "w1", state: "working", op: { id: op, startT: 0, endT: 20000 }, transport: e.line === "h27" ? "magneto.A.line" : lineB }, 5000, "clip", 0, MAP, CAT);
      expect(c, op).not.toBeNull();
      expect(CAT.clips[c!.clip], `${op} -> ${c!.clip}`).toBeDefined();
      expect(c!.gap).toBeNull();
    }
  });
  it("splits a grouped station operation into its segments by weight", () => {
    const grouped = Object.entries(MAP.ops).find(([, e]) => (e.segments?.length ?? 0) > 1);
    if (!grouped) return;
    const [op, e] = grouped;
    const segs = e.segments!;
    const tot = segs.reduce((a, s) => a + s.weight, 0);
    const D = 60000;
    const tr = e.line === "h27" ? "magneto.A.line" : lineB;
    const atStart = chooseClip({ id: "w1", state: "working", op: { id: op, startT: 0, endT: D }, transport: tr }, 1, "clip", 0, MAP, CAT)!;
    const atEnd = chooseClip({ id: "w1", state: "working", op: { id: op, startT: 0, endT: D }, transport: tr }, D - 1, "clip", 0, MAP, CAT)!;
    expect(atStart.clip).toBe(segs[0].clip);
    expect(atEnd.clip).toBe(segs[segs.length - 1].clip);
    expect(tot).toBeGreaterThan(0);
  });
  it("falls back to the generic clip and reports the gap for an unmapped operation", () => {
    const c = chooseClip({ id: "w1", state: "working", op: { id: "no.such.op", startT: 0, endT: 10000 }, transport: lineB }, 100, "clip", 0, MAP, CAT)!;
    expect(c.gap).toMatch(/no anim_map entry/);
  });
});

describe("flowToLeft", () => {
  it("is false when the flow runs to the man's right (his -X)", () => {
    expect(flowToLeft(0, [-1, 0])).toBe(false);
    expect(flowToLeft(0, [1, 0])).toBe(true);
  });
  it("men on the north side facing south with the flow east: flow to the left (mirror)", () => {
    // Facing south = world +Z in this frame when north is -Z; yaw 0 faces +Z.
    expect(flowToLeft(0, [1, 0])).toBe(true);
  });
});
