// Crowd r34 follow-up (D196 ruling 2): the department posture rule (world/src/crowdPosture.ts) and its lean table.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { measurePosture } from "../tools/posture_lean";
import { backgroundPostureClasses, departmentOf, POSTURE_BY_DEPARTMENT, postureClass, postureU, postureVariant, quotaPostureClasses, rankedVariants, type PostureClass } from "../src/crowdPosture";
import { resolvePosturePairing, type ClipExclusions, type PairingCatalogue } from "../src/clipPairing";
import { classOf, leanOf } from "../tools/posture_shares";

const REPO = resolve(__dirname, "..", "..");

describe("crowd posture by department", () => {
  it("the lean table matches the shipped bone textures", () => {
    const shipped = JSON.parse(readFileSync(resolve(REPO, "assets/char/char.worker.posture.json"), "utf8"));
    expect(measurePosture(REPO)).toEqual(shipped);
  });

  it("idle-level sanity: every at-line clip of every body has v0 to v2 with a lean in 0..60 deg", () => {
    const t = measurePosture(REPO);
    for (const [b, clips] of Object.entries(t.bodies)) {
      for (const [c, row] of Object.entries(clips)) {
        for (const v of ["v0", "v1", "v2"]) {
          expect(row[v], `${b} ${c} ${v}`).toBeGreaterThan(0);
          expect(row[v], `${b} ${c} ${v}`).toBeLessThan(60);
        }
      }
    }
  });

  it("ranks the variants by lean, least first", () => {
    const r = rankedVariants("b1", "work.generic.h35")!;
    const t = measurePosture(REPO).bodies.b1["work.generic.h35"];
    expect(r).toHaveLength(3);
    expect(t[r[0]]).toBeLessThanOrEqual(t[r[1]]);
    expect(t[r[1]]).toBeLessThanOrEqual(t[r[2]]);
    expect(rankedVariants("b1", "walk.loop")).toBeNull();
  });

  it("departments from the background group or the line", () => {
    expect(departmentOf("bg.man.far_machines.03")).toBe("machineShop");
    expect(departmentOf("bg.man.piston_bench.11")).toBe("benches");
    expect(departmentOf("magneto.B.w3", "magneto.B.line")).toBe("benches");
    expect(departmentOf("chassis.B.w1", "chassis.B.line1")).toBe("chassisLine");
  });

  it("draws the classes in the department shares (20000 ids, within 0.01)", () => {
    for (const [d, s] of Object.entries(POSTURE_BY_DEPARTMENT)) {
      const n = { upright: 0, shallow: 0, deep: 0 };
      for (let i = 0; i < 20000; i++) n[postureClass(`id-${i}`, d as keyof typeof POSTURE_BY_DEPARTMENT)]++;
      const tot = s.upright + s.shallow + s.deep;
      for (const k of ["upright", "shallow", "deep"] as const) expect(Math.abs(n[k] / 20000 - s[k] / tot)).toBeLessThan(0.01);
    }
  });

  it("is deterministic and asks for a ranked variant", () => {
    const v = postureVariant("bg.man.machines.01", "b2", "work.generic.h35", "machineShop");
    expect(v).toBe(postureVariant("bg.man.machines.01", "b2", "work.generic.h35", "machineShop"));
    expect(rankedVariants("b2", "work.generic.h35")).toContain(v);
  });

  // crowd r37 (D205): the background classes are a quota per state and department
  const BG = JSON.parse(readFileSync(resolve(REPO, "world/layout/background_se.json"), "utf8")) as { men: { id: string; body: string; clip: string; state: string }[] };
  it("quota classes: every class within one man of n x share, per state and department; order of men by u kept", () => {
    for (const st of ["A", "B"] as const) {
      const cls = backgroundPostureClasses(BG.men, st);
      const by: Record<string, { id: string; c: PostureClass }[]> = {};
      for (const [id, c] of cls) (by[departmentOf(id)] ??= []).push({ id, c });
      for (const [d, l] of Object.entries(by)) {
        const s = POSTURE_BY_DEPARTMENT[d as keyof typeof POSTURE_BY_DEPARTMENT];
        const tot = s.upright + s.shallow + s.deep;
        for (const k of ["upright", "shallow", "deep"] as const) {
          const n = l.filter((m) => m.c === k).length;
          expect(Math.abs(n - (l.length * s[k]) / tot), `${st} ${d} ${k}`).toBeLessThanOrEqual(1);
        }
        const rank = { upright: 0, shallow: 1, deep: 2 };
        const sorted = [...l].sort((a, b) => postureU(a.id) - postureU(b.id));
        for (let i = 1; i < sorted.length; i++) expect(rank[sorted[i].c]).toBeGreaterThanOrEqual(rank[sorted[i - 1].c]);
      }
    }
    expect(quotaPostureClasses([]).size).toBe(0);
  });

  it("State B background: the played clip realises the quota class for every man (no fallback to another class)", () => {
    const EXCL = JSON.parse(readFileSync(resolve(REPO, "world/layout/clip_exclusions.json"), "utf8")) as ClipExclusions;
    const ANIM = JSON.parse(readFileSync(resolve(REPO, "assets/char/char.worker.anim.json"), "utf8")) as PairingCatalogue;
    const cls = backgroundPostureClasses(BG.men, "B");
    const off: string[] = [];
    for (const m of BG.men) {
      const c = cls.get(m.id);
      if (!c) continue;
      const pr = resolvePosturePairing(EXCL, ANIM, m.body, m.clip, (p) => postureVariant(m.id, m.body, p, departmentOf(m.id), true, undefined, c) ?? "v0", true);
      if (classOf(leanOf(m.body, pr.clip)) !== c) off.push(`${m.id} ${pr.clip} ${c}`);
    }
    expect(off).toEqual([]);
  });
});
