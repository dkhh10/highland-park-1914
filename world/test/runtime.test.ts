// Platform-free parts of the runtime work block: bake check, probe directions, dressing by
// state, true-colour inverse of the display map. (Tier settings need the DOM: covered by check:perf.)

import { describe, expect, it } from "vitest";
import { checkBake, probeDirections, bakeIdOf, recordedHash, lowResFiles } from "../src/lit/bakeCheck";
import { COLOUR_MAP, sceneLinearForDisplay } from "../src/photo1914.constants";
import { dressingFor, expandDressing, validateDressing, type DressingRules } from "../src/dressing";
import plant from "../layout/plant.json";
import dressRaw from "../layout/dressing_se.json";
import lmMeta from "../../assets/light/shop_se.lightmap.json";

const H1 = "a".repeat(64);
const H2 = "b".repeat(64);

describe("bake check", () => {
  const meta = { bakeId: "overcast", instances: { "env.x": { assetSha256: H1 }, "env.y": { assetSha256: H2 } } };
  it("verifies a bake whose id is known and whose hashes all match", () => {
    const r = checkBake(meta, { knownBakeIds: ["overcast"], loaded: { "env.x": H1, "env.y": H2 } });
    expect(r.status).toBe("verified");
    expect(r.reasons).toEqual([]);
  });
  it("rejects a stale bake (one asset re-exported) and names it", () => {
    const r = checkBake(meta, { knownBakeIds: ["overcast"], loaded: { "env.x": H1, "env.y": H1 } });
    expect(r.status).toBe("rejected");
    expect(r.assets["env.y"]).toBe("mismatch");
    expect(r.reasons.join(" ")).toContain("env.y");
  });
  it("rejects an unknown bake id and a file without hashes; force makes it 'forced'", () => {
    expect(checkBake(meta, { knownBakeIds: ["sunny"], loaded: { "env.x": H1, "env.y": H2 } }).status).toBe("rejected");
    const noHash = { bakeId: "overcast", instances: { "env.x": {} } };
    expect(checkBake(noHash, { knownBakeIds: ["overcast"], loaded: { "env.x": H1 } }).status).toBe("rejected");
    expect(checkBake(noHash, { knownBakeIds: ["overcast"], loaded: { "env.x": H1 }, force: true }).status).toBe("forced");
  });
  it("reads the alternative field spellings defensively", () => {
    expect(bakeIdOf({ bake: { id: "q" } })).toBe("q");
    expect(recordedHash({ assets: { "env.x": H1.toUpperCase() } }, "env.x")).toBe(H1);
    expect(recordedHash({ assetHashes: { "env.x": `sha256:${H1}` } }, "env.x")).toBe(H1);
    expect(lowResFiles({ atlases: { floor: { fileLow: "f.low.webp" } } }).floor).toBe("f.low.webp");
  });
  it("the lightmap file in the repo today is rejected (it records no asset hashes)", () => {
    const loaded = Object.fromEntries(Object.keys((lmMeta as { instances?: object }).instances ?? {}).map((k) => [k, H1]));
    const r = checkBake(lmMeta, { knownBakeIds: [], loaded });
    expect(r.status).toBe("rejected");
  });
});

describe("probe directions", () => {
  it("absent or malformed: null; tuples and flat arrays; propagation convention flips", () => {
    expect(probeDirections({}, 2)).toBeNull();
    expect(probeDirections({ dominantDirection: [1, 2] }, 2)).toBeNull();
    const a = probeDirections({ direction: [[0, 1, 0], [1, 0, 0, 0.5]] }, 2)!;
    expect(Array.from(a)).toEqual([0, 1, 0, 1, 1, 0, 0, 0.5]);
    const b = probeDirections({ dir: [0, 0, 1], directionConvention: "propagation" }, 1)!;
    expect(Array.from(b).slice(0, 3).map((x) => x + 0)).toEqual([0, 0, -1]);
  });
});

describe("dressing", () => {
  const set = expandDressing(plant as never, dressRaw as unknown as DressingRules);
  it("the dressing file validates", () => expect(validateDressing(dressRaw)).toEqual([]));
  it("state sets differ only by their own instances; AB is in both", () => {
    const A = dressingFor(set, "A");
    const B = dressingFor(set, "B");
    for (const [id, l] of Object.entries(set.byState.AB)) {
      expect(A[id].length).toBeGreaterThanOrEqual(l.length);
      expect(B[id].length).toBeGreaterThanOrEqual(l.length);
    }
    for (const id of Object.keys(set.byState.A)) expect((A[id]?.length ?? 0) - (set.byState.AB[id]?.length ?? 0)).toBe(set.byState.A[id].length);
    for (const id of Object.keys(set.byState.A)) if (!set.byState.AB[id] && !set.byState.B[id]) expect(B[id]).toBeUndefined();
  });
});

describe("true colours through the display map", () => {
  it("sceneLinearForDisplay inverts gain*x/(1+x/shoulder) at the exposure", () => {
    const { gain, shoulder } = COLOUR_MAP;
    for (const e of [0.5, 4, 40]) {
      for (const m of [0.05, 0.3, 0.9]) {
        const x = sceneLinearForDisplay(m, e) * e;
        expect((gain * x) / (1 + x / shoulder)).toBeCloseTo(m, 6);
      }
    }
  });
});
