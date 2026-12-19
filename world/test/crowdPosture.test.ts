// Crowd r34 follow-up (D196 ruling 2): the department posture rule (world/src/crowdPosture.ts) and its lean table.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { measurePosture } from "../tools/posture_lean";
import { departmentOf, POSTURE_BY_DEPARTMENT, postureClass, postureVariant, rankedVariants } from "../src/crowdPosture";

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
});
