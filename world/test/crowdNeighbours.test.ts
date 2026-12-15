// Crowd r08 (QA round 08, W02/W03 clones): neighbours at the same clip take another posture variant,
// and looping work clips start at a per-worker phase.
import { describe, expect, it } from "vitest";
import { BRACE_ROW, CLIP_EXCLUSIONS, leftOf, spreadNeighbourVariants, type NeighbourCollision, type NeighbourCollisionMixed } from "../src/crowd";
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

describe("neighbour collisions (crowd r09, QA round 09 R001)", () => {
  it("crowd r24/r25: a row of 27 in brace men takes the brace stances of BRACE_ROW in turn, bolt and screw men alike", () => {
    for (const dir of [1, -1]) for (const own of ["v0", "v1", "v2"]) {
      const rows = Array.from({ length: 11 }, (_, i) => ({ id: `w${i}`, transport: "magneto.A.line", clip: i % 4 === 3 ? "fasten.brace.screw.h27" : "fasten.brace.bolt.h27", own, left: leftOf([dir * i * 0.54, 0, 0], Math.PI) }));
      const v = rows.map((r) => spreadNeighbourVariants(rows).get(r.id)!);
      for (let i = 1; i < v.length; i++) {
        expect(v[i], `${own} w${i}`).not.toBe(v[i - 1]);
        // every pair is a measured edge of the cycle, the man on the left first
        const [l, r] = rows[i].left > rows[i - 1].left ? [v[i], v[i - 1]] : [v[i - 1], v[i]];
        // crowd r25: the first man of a run keeps his own variant, which may lie outside the cycle (v1)
        if (BRACE_ROW.includes(l) && BRACE_ROW.includes(r)) expect(BRACE_ROW[(BRACE_ROW.indexOf(l) + 1) % BRACE_ROW.length], `${dir} ${own} w${i}`).toBe(r);
      }
      const n = BRACE_ROW.length;
      for (let i = 1; i + n <= v.length; i++) expect(new Set(v.slice(i, i + n)).size, `${own} w${i}..`).toBe(n);
      expect(v[0]).toBe(own);
    }
  });
  it("crowd r24: the brace order leaves the 35 in brace clips and other clips to the measured tables", () => {
    const rows = [0, 1, 2].map((i) => ({ id: `w${i}`, transport: "magneto.B.line", clip: "fasten.brace.bolt.h35", own: "v0" }));
    expect(["v3", "v4"]).not.toContain(spreadNeighbourVariants(rows).get("w1"));
  });
  it("crowd r27: the brace cycle is v0, v4, v2 (re-made v4, no vertex inside on any step of the pair scan)", () => {
    expect(BRACE_ROW).toEqual(["v0", "v4", "v2"]);
  });
  it("crowd r27: after a first man in v1 the man on his right takes v4 and the man on his left v2", () => {
    for (const dir of [1, -1]) {
      const rows = [0, 1].map((i) => ({ id: `w${i}`, transport: "magneto.A.line", clip: "fasten.brace.bolt.h27", own: "v1", left: leftOf([dir * i * 0.54, 0, 0], Math.PI) }));
      const v = spreadNeighbourVariants(rows);
      expect(v.get("w0")).toBe("v1");
      expect(v.get("w1"), `dir ${dir}`).toBe(rows[1].left > rows[0].left ? "v2" : "v4");
    }
  });
  it("crowd r10: with the measured mixed table, adjacent men on different clips never take a pair worse than the best one available", () => {
    const nc = (CLIP_EXCLUSIONS as unknown as { neighbourCollision?: { mixed?: NeighbourCollisionMixed } }).neighbourCollision;
    const mixed = nc?.mixed ?? {};
    const pairs = Object.keys(mixed);
    // the table covers every ordered pair of different at-line clips of the 27-in line that R001 shows
    for (const k of ["wait.h27|place.small_part.magnet.h27", "place.small_part.magnet.h27|wait.h27", "wait.h27|fasten.brace.bolt.h27"]) expect(mixed[k], k).toBeTruthy();
    for (const cp of pairs) {
      const [cr, cl] = cp.split("|");
      // crowd r24: two 27 in brace men follow the brace order (BRACE_ROW), not the table
      if (/^fasten\.brace\.[a-z]+\.h27$/.test(cr) && /^fasten\.brace\.[a-z]+\.h27$/.test(cl)) continue;
      for (const own of ["v0", "v1", "v2"]) {
        // alternating clips along a row facing south (yaw pi: his left is world -X; x = -0.54 i, so each
        // later man stands on the earlier man's left)
        const rows = Array.from({ length: 6 }, (_, i) => ({ id: `w${i}`, transport: "magneto.A.line", clip: i % 2 ? cl : cr, own, left: leftOf([-i * 0.54, 0, 0], Math.PI) }));
        const v = spreadNeighbourVariants(rows, {}, mixed);
        for (let i = 1; i < rows.length; i++) {
          const p = v.get(rows[i - 1].id)!, c = v.get(rows[i].id)!;
          const left = rows[i].left > rows[i - 1].left;
          const tab = mixed[left ? `${rows[i - 1].clip}|${rows[i].clip}` : `${rows[i].clip}|${rows[i - 1].clip}`];
          expect(tab, `${cp} w${i}`).toBeTruthy();
          const key = (a: string) => (left ? `${p}|${a}` : `${a}|${p}`);
          const best = Math.min(...["v0", "v1", "v2"].map((a) => tab[key(a)]));
          expect(tab[key(c)], `${cp} ${own} w${i}`).toBeLessThanOrEqual(best + 1e-9);
        }
      }
    }
  });
  it("crowd r10: the mixed table is not used for two men on the same clip or on different lines", () => {
    const mixed = { "a|b": { "v0|v0": 1, "v0|v1": 0, "v0|v2": 1 } };
    const sameClip = spreadNeighbourVariants([
      { id: "p", transport: "L", clip: "a", own: "v0", left: 1 },
      { id: "q", transport: "L", clip: "a", own: "v1", left: 0 },
    ], {}, mixed);
    expect(sameClip.get("q")).toBe("v1");
    const otherLine = spreadNeighbourVariants([
      { id: "p", transport: "L", clip: "a", own: "v0", left: 1 },
      { id: "q", transport: "M", clip: "b", own: "v0", left: 0 },
    ], {}, mixed);
    expect(otherLine.get("q")).toBe("v0");
    const used = spreadNeighbourVariants([
      { id: "p", transport: "L", clip: "a", own: "v0", left: 1 },
      { id: "q", transport: "L", clip: "b", own: "v0", left: 0 },
    ], {}, mixed);
    // q is to p's right (left 0 < 1): key "<q clip>|<p clip>" = "b|a" is absent, so q keeps v0
    expect(used.get("q")).toBe("v0");
    const usedL = spreadNeighbourVariants([
      { id: "p", transport: "L", clip: "a", own: "v0", left: 0 },
      { id: "q", transport: "L", clip: "b", own: "v0", left: 1 },
    ], {}, mixed);
    expect(usedL.get("q")).toBe("v1");
  });
  it("the man's left is the asset's +X turned by his yaw", () => {
    expect(leftOf([1, 0, 0], 0)).toBeCloseTo(1);
    expect(leftOf([1, 0, 0], Math.PI)).toBeCloseTo(-1);
    expect(leftOf([0, 0, 1], Math.PI / 2)).toBeCloseTo(-1);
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
