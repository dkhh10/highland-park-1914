// Crowd r08 (QA round 08, W02/W03 clones): neighbours at the same clip take another posture variant,
// and looping work clips start at a per-worker phase.
import { describe, expect, it } from "vitest";
import { spreadNeighbourVariants } from "../src/crowd";
import { chooseClip, workPhase, type AnimMap, type ClipCatalogue } from "../src/workerAnim";
import { ANIM_MAP, CLIPS } from "../src/crowd";

describe("neighbour variants (spreadNeighbourVariants)", () => {
  it("no two neighbours on a line play the same clip in the same variant", () => {
    const rows = Array.from({ length: 12 }, (_, i) => ({ id: `w${i}`, transport: "magneto.A.line", clip: "fasten.brace.bolt.h27", own: i % 3 === 0 ? "v1" : "v0" }));
    const v = spreadNeighbourVariants(rows);
    for (let i = 1; i < rows.length; i++) expect(v.get(rows[i].id), `w${i}`).not.toBe(v.get(rows[i - 1].id));
  });
  it("keeps the own variant where the neighbour differs in clip or line", () => {
    const v = spreadNeighbourVariants([
      { id: "a", transport: "L", clip: "x", own: "v0" },
      { id: "b", transport: "L", clip: "y", own: "v0" },
      { id: "c", transport: "M", clip: "y", own: "v0" },
    ]);
    expect([v.get("a"), v.get("b"), v.get("c")]).toEqual(["v0", "v0", "v0"]);
  });
});

describe("work phase (chooseClip)", () => {
  it("two men starting the same looping operation together are at different points of the clip", () => {
    const op = Object.entries(ANIM_MAP.ops).find(([, e]) => !e.segments?.length && (CLIPS.clips[e.clip] as { loop?: boolean } | undefined)?.loop);
    expect(op).toBeTruthy();
    const [id, e] = op!;
    const tr = e.line === "h27" ? "magneto.A.line" : "magneto.B.line";
    const a = chooseClip({ id: "w3", state: "working", op: { id, startT: 0, endT: 60000 }, transport: tr }, 5000, "clip", 0, ANIM_MAP as AnimMap, CLIPS as ClipCatalogue)!;
    const b = chooseClip({ id: "w4", state: "working", op: { id, startT: 0, endT: 60000 }, transport: tr }, 5000, "clip", 0, ANIM_MAP as AnimMap, CLIPS as ClipCatalogue)!;
    expect(workPhase("w3")).not.toBe(workPhase("w4"));
    expect(a.t).not.toBeCloseTo(b.t, 3);
    expect(a.t).toBeGreaterThanOrEqual(0);
    expect(a.t).toBeLessThan(CLIPS.clips[a.clip].duration_s);
  });
});
