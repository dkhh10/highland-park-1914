// Shipped worker meshes (assets/char/char.worker.<b>.glb, near LOD): no rest-pose triangle spans
// more than MAX_EDGE_M, and every triangle lies inside one garment piece (TEXCOORD_1.y). The crowd
// pass-7 build had shirt vertices of body b3 in the air above the shoulder (rest position about
// (0.41, 1.67, -0.19) m), drawn by the near crowd as a sheet from the shoulder to the cap peak;
// the pre-pass build has no lod0 rest edge over 0.3 m (b2, b4 and b5 have a few over 0.2 m on the
// trouser legs and sleeves).
import { describe, expect, it } from "vitest";
import { readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";

const REPO = resolve(__dirname, "..", "..");
const MAX_EDGE_M = 0.3;

describe("shipped worker meshes", async () => {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
  const files = readdirSync(join(REPO, "assets", "char")).filter((f) => /^char\.worker\.b\d\.glb$/.test(f));

  it("has the five bodies", () => expect(files.length).toBe(5));

  for (const f of files) {
    it(`${f}: lod0 rest edges <= ${MAX_EDGE_M} m, one piece per triangle, indices in range`, async () => {
      const doc = await io.read(join(REPO, "assets", "char", f));
      const lod0 = doc.getRoot().listMeshes().find((m) => m.getName().endsWith("_lod0"));
      expect(lod0, "lod0 mesh").toBeTruthy();
      for (const p of lod0!.listPrimitives()) {
        const P = p.getAttribute("POSITION")!;
        const T1 = p.getAttribute("TEXCOORD_1")!;
        const idx = p.getIndices()!.getArray()!;
        const n = P.getCount();
        const a = [0, 0, 0], b = [0, 0, 0], u = [0, 0];
        let worst = 0, at = -1, mixed = 0;
        for (let t = 0; t < idx.length; t += 3) {
          const pc: number[] = [];
          for (let k = 0; k < 3; k++) {
            expect(idx[t + k]).toBeLessThan(n);
            P.getElement(idx[t + k], a);
            P.getElement(idx[t + ((k + 1) % 3)], b);
            const e = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
            if (e > worst) [worst, at] = [e, t / 3];
            T1.getElement(idx[t + k], u);
            pc.push(Math.round(u[1]));
          }
          if (pc[0] !== pc[1] || pc[0] !== pc[2]) mixed++;
        }
        expect(mixed, "triangles spanning two pieces").toBe(0);
        expect(worst, `longest rest edge (triangle ${at})`).toBeLessThanOrEqual(MAX_EDGE_M);
      }
    });
  }
});
