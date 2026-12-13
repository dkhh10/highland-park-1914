// Crowd r14: the floating/outward hands measure (world/tools/hands_measure.ts) on synthetic frames,
// and the committed table against its input when both are present.
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { classifyHand, measure, table, ON_BODY_M, SPACING_M, type HandsFrames } from "../tools/hands_measure";

const rail = { rail_m: 0.69, standOff_m: 0.4 };

describe("classifyHand", () => {
  it("a declared contact or a held tool is supported wherever the hand is", () => {
    expect(classifyHand([0.1, -0.5, 1.2, 0.4, 1], 0, "h27", rail).supported).toBe(true);
    expect(classifyHand([0.1, -0.5, 1.2, 0.4, 2], 0, "h27", rail).why).toBe("tool");
  });
  it("a hand on his own body or on the rail is supported", () => {
    expect(classifyHand([0.2, 0.0, 0.95, ON_BODY_M - 0.01, 4], 0, "h27", rail).why).toBe("body");
    expect(classifyHand([0.1, -0.45, 0.72, 0.3, 0], 0, "h27", rail).why).toBe("rail");
  });
  it("a still hand in the air is floating; a moving one is a reach, not a still float", () => {
    const still = classifyHand([0.1, -0.3, 1.25, 0.25, 0], 0.05, "h27", rail);
    expect(still.float && still.floatStatic).toBe(true);
    const moving = classifyHand([0.1, -0.3, 1.25, 0.25, 0], 1.0, "h27", rail);
    expect(moving.float).toBe(true);
    expect(moving.floatStatic).toBe(false);
  });
  it("a hand past half the spacing of his line height is outward, even when supported", () => {
    const x = SPACING_M.h27 / 2 + 0.02;
    expect(classifyHand([x, -0.4, 0.72, 0.3, 1], 0, "h27", rail).outward).toBe(true);
    expect(classifyHand([x, -0.4, 0.72, 0.3, 1], 0, "h35", rail).outward).toBe(false);
    expect(classifyHand([2.0, 0, 1, 0.3, 1], 0, null).outward).toBe(false);
  });
});

describe("crowd r15 fixes", () => {
  it("a carried unit holds both hands", () => {
    expect(classifyHand([0.18, -0.18, 1.1, 0.12, 0], 0, null, undefined, "carry").why).toBe("carry");
    expect(classifyHand([0.18, -0.18, 1.1, 0.12, 0], 0, null, undefined, "idle").float).toBe(true);
  });
  it("a free hand swinging low beside a walking man is not floating", () => {
    expect(classifyHand([0.22, 0.15, 0.82, 0.13, 4], 0.1, null, undefined, "walk").why).toBe("swing");
    expect(classifyHand([0.22, -0.4, 1.3, 0.3, 4], 0.1, null, undefined, "walk").float).toBe(true);
  });
  it("a free hand on the hip is supported although the reference body has no hip surface", () => {
    expect(classifyHand([0.225, 0.02, 0.994, 0.083, 4], 0, null, undefined, "idle").why).toBe("hip");
    expect(classifyHand([0.225, 0.02, 0.994, 0.083, 0], 0, null, undefined, "idle").float).toBe(true);
  });
});

describe("measure", () => {
  it("counts the share of frames with a still floating or an outward hand", () => {
    const ok = [0.2, 0, 0.9, 0.05, 4, -0.2, 0, 0.9, 0.05, 4];
    const fl = [0.2, -0.3, 1.3, 0.3, 0, -0.2, 0, 0.9, 0.05, 4];
    const data: HandsFrames = { fps: 10, lineHeights: { h27: rail }, clips: {
      a: { line: "h27", duration: 0.3, loop: true, set: "x", bodies: { b1: [ok, ok, ok, ok] } },
      b: { line: "h27", duration: 0.3, loop: true, set: "x", bodies: { b1: [fl, fl, fl, ok], b2: [ok, ok, ok, ok] } },
    } };
    const t = table(measure(data));
    expect(t[0].clip).toBe("b");
    expect(t[0].badPct).toBe(25);
    expect(t[0].worstBody).toBe("b1 50 %");
    expect(t[1].badPct).toBe(0);
  });
});

describe("committed table", () => {
  const fIn = resolve("renders/dev/char/hands_frames.json"), fOut = resolve("renders/dev/char/hands.json");
  it.skipIf(!existsSync(fIn) || !existsSync(fOut))("hands.json is the measure of hands_frames.json", () => {
    const rows = table(measure(JSON.parse(readFileSync(fIn, "utf8"))));
    const got = JSON.parse(readFileSync(fOut, "utf8")).rows;
    expect(got).toEqual(rows);
  });
});
