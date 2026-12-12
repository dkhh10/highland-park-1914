// crowd r15 (Part B): covered triangles left out of a near man's index (world/src/coverMask.ts), and the
// hole check of the build (world/blender/check_cover_holes.py, renders/dev/crowd/r15/cover_holes.json):
// zero background pixels inside the silhouette, and the report's drawn triangle counts equal what the
// runtime's code computes from the shipped glbs (so a stale report or a mask the runtime reads differently
// fails here).
import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import { splitByPiece, wornIndex } from "../src/coverMask";

const REPO = resolve(__dirname, "..", "..");
const REPORT = join(REPO, "renders", "dev", "crowd", "r15", "cover_holes.json");

describe("coverMask", () => {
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

describe("cover hole report", async () => {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
  const rep = existsSync(REPORT) ? JSON.parse(readFileSync(REPORT, "utf8")) : null;
  it("exists", () => expect(rep, REPORT).toBeTruthy());
  if (!rep) return;
  it("has no hole pixels (background inside the silhouette)", () => {
    expect(rep.holePixels).toBe(0);
    for (const r of rep.rows) expect(r.holePixels, `${r.body} ${r.outfit}`).toBe(0);
  });
  it("covers the five bodies, every outfit and frames of every clip", () => {
    expect(Object.keys(rep.bodies).sort()).toEqual(["b1", "b2", "b3", "b4", "b5"]);
    for (const b of Object.values(rep.bodies) as { frames: number }[]) expect(b.frames).toBeGreaterThan(100);
  });
  for (const bid of ["b1", "b2", "b3", "b4", "b5"]) {
    it(`${bid}: drawn triangles per outfit match the shipped glb under the runtime's rule`, async () => {
      const doc = await io.read(join(REPO, "assets", "char", `char.worker.${bid}.glb`));
      const lod0 = doc.getRoot().listMeshes().find((m) => m.getName().endsWith("_lod0"))!;
      const p = lod0.listPrimitives()[0];
      const idx = p.getIndices()!.getArray()!;
      const t1 = p.getAttribute("TEXCOORD_1")!;
      const cov = p.getAttribute("_COVER");
      expect(cov, "_COVER attribute").toBeTruthy();
      const u = [0, 0], c = [0];
      const split = splitByPiece(idx, (v) => Math.round(t1.getElement(v, u)[1]), (v) => Math.round(cov!.getElement(v, c)[0]));
      for (const r of rep.rows.filter((x: { body: string }) => x.body === bid)) {
        expect(wornIndex(split, r.mask).length / 3, r.outfit).toBe(r.drawnTriangles);
      }
    });
  }
});
