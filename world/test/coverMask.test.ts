// crowd r15: cover masks (covered triangles left out of a near man's index, world/src/coverMask.ts) were
// built and measured in r15 Part B and then taken out of the shipped build (r15 follow-up): they removed only
// 649 vertex-frames of penetration and still left hole pixels on unseen clip frames. The runtime code stays
// (a glb without `_COVER` cuts by piece only); world/blender/check_cover_holes.py stays as a tool and builds
// its own masks with HP_CHAR_COVER=1. This test holds the shipped state: no glb carries a cover mask, and
// no uncover list is shipped.
import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import { splitByPiece, wornIndex } from "../src/coverMask";

const REPO = resolve(__dirname, "..", "..");

describe("coverMask (runtime rule, kept for a future build)", () => {
  // two pieces: 0 (inner) with triangles (0,1,2) covered by piece 1 and (2,3,4) half covered; 1 (outer)
  const index = [0, 1, 2, 2, 3, 4, 5, 6, 7];
  const piece = [0, 0, 0, 0, 0, 1, 1, 1];
  const cover = [2, 2, 2, 2, 0, 0, 0, 0];
  const split = splitByPiece(index, (v) => piece[v], (v) => cover[v]);
  it("keeps the worn pieces' triangles when the cover piece is not worn", () => {
    expect(wornIndex(split, 0b01)).toEqual([0, 1, 2, 2, 3, 4]);
  });
  it("drops a triangle whose three vertices are covered by a worn piece, keeps a partly covered one", () => {
    expect(wornIndex(split, 0b11)).toEqual([2, 3, 4, 5, 6, 7]);
  });
  it("draws nothing of an unworn piece", () => {
    expect(wornIndex(split, 0b10)).toEqual([5, 6, 7]);
  });
  it("without a cover mask cuts by piece only", () => {
    const s = splitByPiece(index, (v) => piece[v], null);
    expect(wornIndex(s, 0b11)).toEqual(index);
  });
});

describe("shipped build has no cover masking", async () => {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
  it("no uncover list in assets/ or the manifest", () => {
    expect(existsSync(join(REPO, "assets", "char", "char.worker.uncover.json"))).toBe(false);
    expect(readFileSync(join(REPO, "assets", "manifest.json"), "utf8")).not.toMatch(/uncover/);
  });
  for (const bid of ["b1", "b2", "b3", "b4", "b5"]) {
    for (const file of [`char.worker.${bid}.glb`, `char.worker.${bid}.far.glb`]) {
      it(`${file}: no _COVER attribute, so every worn piece draws all its triangles`, async () => {
        const doc = await io.read(join(REPO, "assets", "char", file));
        for (const m of doc.getRoot().listMeshes())
          for (const p of m.listPrimitives()) expect(p.getAttribute("_COVER"), m.getName()).toBeNull();
      });
    }
  }
});
