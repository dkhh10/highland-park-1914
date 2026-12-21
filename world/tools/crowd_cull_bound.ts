// Crowd r39 (D234 r3): the bound a far man's skinned mesh can reach, for the per-man view culling in
// world/src/crowd.ts (FAR_CULL_CENTRE_Y_M, FAR_CULL_RADIUS_M). Every vertex of every body's lod2 mesh (the
// mesh the far crowd draws) is skinned by every row of its bone texture (assets/char/vat/*.bones.bin, every
// frame of every clip and posture variant), in the man's root frame. Reported per body: the largest distance
// from the cull centre (0, FAR_CULL_CENTRE_Y_M, 0), the height range and the largest horizontal reach.
// Garment pieces a man does not wear are counted too (they are folded into him by the far material), so the
// bound is an upper bound.
//
//   npx tsx world/tools/crowd_cull_bound.ts           prints JSON
//   npx tsx world/tools/crowd_cull_bound.ts --check   exit 1 when a body reaches past FAR_CULL_RADIUS_M - tool margin
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { FAR_CULL_CENTRE_Y_M, FAR_CULL_RADIUS_M, FAR_CULL_TOOL_M } from "../src/crowdCull";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");

function half(h: number): number {
  const s = h & 0x8000 ? -1 : 1;
  const e = (h >> 10) & 0x1f;
  const f = h & 0x3ff;
  if (e === 0) return s * 2 ** -14 * (f / 1024);
  if (e === 31) return f ? NaN : s * Infinity;
  return s * 2 ** (e - 15) * (1 + f / 1024);
}

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
const anim = JSON.parse(readFileSync(resolve(REPO, "assets/char/char.worker.anim.json"), "utf8"));
const out: Record<string, { maxR: number; worstClip: string; yMin: number; yMax: number; maxXZ: number; verts: number; rows: number }> = {};
for (const [bid, B] of Object.entries<{ near: string; bones: { file: string; width: number; height: number; joints: number; clips: Record<string, { row: number; frames: number }> } }>(anim.bodies)) {
  const doc = await io.read(resolve(REPO, B.near));
  const mesh = doc.getRoot().listMeshes().find((m) => m.getName().endsWith("_lod2"));
  if (!mesh) throw new Error(`${bid}: no lod2 mesh`);
  const prim = mesh.listPrimitives()[0];
  const P = prim.getAttribute("POSITION")!.getArray()! as Float32Array;
  const J = prim.getAttribute("JOINTS_0")!.getArray()!;
  const Wt = prim.getAttribute("WEIGHTS_0")!;
  const Wa = Wt.getArray()!;
  const wNorm = Wt.getNormalized() ? (Wa instanceof Uint8Array ? 255 : 65535) : 1;
  const n = P.length / 3;
  const bn = B.bones;
  const buf = readFileSync(resolve(REPO, bn.file));
  const u16 = new Uint16Array(buf.buffer, buf.byteOffset, buf.byteLength / 2);
  const M = new Float64Array(bn.width * 4);
  const rowClip: string[] = [];
  for (const [c, r] of Object.entries(bn.clips)) for (let f = 0; f < r.frames; f++) rowClip[r.row + f] = c;
  let maxR = 0, worst = "", yMin = Infinity, yMax = -Infinity, maxXZ = 0;
  for (let row = 0; row < bn.height; row++) {
    for (let k = 0; k < bn.width * 4; k++) M[k] = half(u16[row * bn.width * 4 + k]);
    for (let i = 0; i < n; i++) {
      const px = P[3 * i], py = P[3 * i + 1], pz = P[3 * i + 2];
      let x = 0, y = 0, z = 0;
      for (let c = 0; c < 4; c++) {
        const w = Wa[4 * i + c] / wNorm;
        if (w <= 0) continue;
        const j = J[4 * i + c];
        const o = j * 12; // 3 texels x 4 channels per joint
        x += w * (M[o] * px + M[o + 1] * py + M[o + 2] * pz + M[o + 3]);
        y += w * (M[o + 4] * px + M[o + 5] * py + M[o + 6] * pz + M[o + 7]);
        z += w * (M[o + 8] * px + M[o + 9] * py + M[o + 10] * pz + M[o + 11]);
      }
      const r = Math.hypot(x, y - FAR_CULL_CENTRE_Y_M, z);
      if (r > maxR) {
        maxR = r;
        worst = rowClip[row] ?? `row ${row}`;
      }
      if (y < yMin) yMin = y;
      if (y > yMax) yMax = y;
      const h = Math.hypot(x, z);
      if (h > maxXZ) maxXZ = h;
    }
  }
  out[bid] = { maxR: +maxR.toFixed(3), worstClip: worst, yMin: +yMin.toFixed(3), yMax: +yMax.toFixed(3), maxXZ: +maxXZ.toFixed(3), verts: n, rows: bn.height };
}
const reach = Math.max(...Object.values(out).map((b) => b.maxR));
const room = FAR_CULL_RADIUS_M - FAR_CULL_TOOL_M;
console.log(JSON.stringify({ centreY: FAR_CULL_CENTRE_Y_M, radius: FAR_CULL_RADIUS_M, toolMargin: FAR_CULL_TOOL_M, bodyReach: +reach.toFixed(3), bodies: out }, null, 1));
if (process.argv.includes("--check") && reach > room) {
  console.error(`a body reaches ${reach.toFixed(3)} m from the cull centre, over the ${room.toFixed(3)} m left after the tool margin`);
  process.exit(1);
}
