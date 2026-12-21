// Crowd r38 (D217): the crowd's realised costume mix matches the census table (world/crowd/costume_mix.json, S379) over
// 20,000 synthetic ids, pooled and per department, in both plant states (State A takes State B's shares, estimate).
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { censusTargets, measureCostume } from "../src/costumeShares";
import { decodeWorker, type VariantTables } from "../src/workerVariant";

const V = JSON.parse(readFileSync(resolve(__dirname, "../../assets/char/char.worker.variants.json"), "utf8")) as VariantTables;
const MIX = JSON.parse(readFileSync(resolve(__dirname, "../../world/crowd/costume_mix.json"), "utf8"));
const N = 20000;
// sampling error at n = 20,000 is about 0.0035 on a share of 0.5; the skin rules move a class by under 0.01
const TOL: Record<string, number> = { headwear: 0.02, upperGarment: 0.02, apron: 0.02, shirtTone: 0.02, torsoPrintTone: 0.02, trouserSupport: 0.02, sleeves: 0.02, grooming: 0.02, spectacles: 0.02, longOverJacket: 0.03, overallsTone: 0.04 };
const DEPT_GROUPS = ["headwear", "upperGarment", "apron"];

describe("costume mix against the census (crowd r38)", () => {
  for (const state of ["B", "A"]) {
    it(`pooled, State ${state}`, () => {
      const m = measureCostume(V, state, undefined, N);
      const tg = censusTargets(MIX, undefined);
      for (const [g, want] of Object.entries(tg)) {
        for (const [k, w] of Object.entries(want)) {
          // State A's season estimate: knitted caps 0 (their share spread over the others)
          const target = state === "A" && g === "headwear" ? (k === "cap_knit" ? 0 : w / (1 - (tg.headwear.cap_knit ?? 0))) : w;
          expect(Math.abs((m.shares[g]?.[k] ?? 0) - target), `${state} ${g}.${k}: ${(m.shares[g]?.[k] ?? 0).toFixed(3)} vs ${target.toFixed(3)}`).toBeLessThanOrEqual(TOL[g]);
        }
      }
    });
    for (const dept of ["benches", "machineShop", "chassisLine"]) {
      it(`${dept}, State ${state}`, () => {
        const m = measureCostume(V, state, dept, N);
        const tg = censusTargets(MIX, dept);
        for (const g of DEPT_GROUPS) {
          for (const [k, w] of Object.entries(tg[g])) {
            const target = state === "A" && g === "headwear" ? (k === "cap_knit" ? 0 : w / (1 - (tg.headwear.cap_knit ?? 0))) : w;
            expect(Math.abs((m.shares[g]?.[k] ?? 0) - target), `${state} ${dept} ${g}.${k}`).toBeLessThanOrEqual(0.025);
          }
        }
      });
    }
  }
  it("every decoded piece is in the variants' piece list (no mask bit for a missing piece)", () => {
    for (let i = 0; i < 5000; i++) for (const st of ["A", "B"]) {
      const l = decodeWorker(`p.w${i}`, V, st, "benches");
      for (const p of l.pieces) if (p !== "face_detail") expect(V.pieces, p).toContain(p);
    }
    expect(V.pieces.length).toBeLessThanOrEqual(24); // crowd.ts LOOK_W: 16 regions + 24 piece texels
  });
});
