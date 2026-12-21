// Crowd r39b (D239 ruling 2a): see-through holes in the body piece (skin, scalp, hair shell) of the lod0 head and
// neck, in rest pose. Rays from 20 cm out, horizontal, aimed at the neck/head axis, every 2 mm of height from 26 cm to
// 4 cm under the head top and every 3 deg of azimuth round the back and sides (front +z excluded, +-120 deg from the
// back). A ray is a hole when its first hit on the body piece is beyond the axis or missing (the near side is open:
// the collar's inside or the background shows). Reports holes per height band and side; with --dump, the ray list.
// Usage: npx tsx world/tools/nape_holes.ts [checkout root]
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";

const ROOT = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : process.cwd();
await MeshoptDecoder.ready;
const V = JSON.parse(readFileSync(resolve(ROOT, "assets/char/char.worker.variants.json"), "utf8"));
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
const BODY = V.pieces.indexOf("body");
export async function napeHoles(root: string) {
  const out: Record<string, { rays: number; holes: number; byBand: Record<string, number>; regions: Record<string, number>; firstHit: Record<string, number> }> = {};
  for (const b of ["b1", "b2", "b3", "b4", "b5"]) {
    const doc = await io.read(resolve(root, `assets/char/char.worker.${b}.glb`));
    const mesh = doc.getRoot().listMeshes().find((m) => m.getName().endsWith("lod0"))!;
    const p = mesh.listPrimitives()[0];
    const flat = (k: string, size: number) => { const a = p.getAttribute(k)!; const o = new Float32Array(a.getCount() * size); const e: number[] = []; for (let i = 0; i < a.getCount(); i++) { a.getElement(i, e); for (let j = 0; j < size; j++) o[i * size + j] = e[j]; } return o; };
    const pos = flat("POSITION", 3), u0 = flat("TEXCOORD_0", 2), u1 = flat("TEXCOORD_1", 2);
    const idx = p.getIndices()!.getArray()!;
    const n = pos.length / 3;
    const reg = (i: number) => V.regions[Math.min(15, Math.floor(u0[i * 2] * 16))];
    const pc = (i: number) => Math.round(u1[i * 2 + 1]);
    let yTop = -1e9;
    for (let i = 0; i < n; i++) if (pc(i) === BODY && reg(i) === "skin_head") yTop = Math.max(yTop, pos[i * 3 + 1]);
    const tris: number[][] = [];
    for (let t = 0; t < idx.length; t += 3) {
      const v = [idx[t], idx[t + 1], idx[t + 2]];
      if (!v.every((i) => pc(i) === BODY)) continue;
      if (v.every((i) => pos[i * 3 + 1] < yTop - 0.30)) continue;
      if (v.some((i) => ["eyes", "skin_hands", "forearm_lower", "boots", "trousers"].includes(reg(i)))) continue;
      tris.push(v);
    }
    // axis per height: centre of the neck/head vertices within 5 mm of it
    const axis = (y: number) => {
      let sx = 0, sz = 0, k = 0;
      for (let i = 0; i < n; i++) if (pc(i) === BODY && Math.abs(pos[i * 3 + 1] - y) < 0.005 && ["neck", "skin_head", "hair"].includes(reg(i))) { sx += pos[i * 3]; sz += pos[i * 3 + 2]; k++; }
      return k ? [sx / k, sz / k] : null;
    };
    const P = (i: number) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
    const hit = (o: number[], d: number[]) => {
      let best = Infinity, bt = -1;
      for (let ti = 0; ti < tris.length; ti++) {
        const [a, bb, c] = tris[ti].map(P);
        const e1 = [bb[0] - a[0], bb[1] - a[1], bb[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        const pv = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]];
        const det = e1[0] * pv[0] + e1[1] * pv[1] + e1[2] * pv[2];
        if (Math.abs(det) < 1e-12) continue;
        const tv = [o[0] - a[0], o[1] - a[1], o[2] - a[2]];
        const u = (tv[0] * pv[0] + tv[1] * pv[1] + tv[2] * pv[2]) / det;
        if (u < 0 || u > 1) continue;
        const q = [tv[1] * e1[2] - tv[2] * e1[1], tv[2] * e1[0] - tv[0] * e1[2], tv[0] * e1[1] - tv[1] * e1[0]];
        const w = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / det;
        if (w < 0 || u + w > 1) continue;
        const t = (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) / det;
        if (t > 1e-6 && t < best) { best = t; bt = ti; }
      }
      return { t: best, tri: bt };
    };
    let rays = 0, holes = 0;
    const byBand: Record<string, number> = {}, regions: Record<string, number> = {}, firstHit: Record<string, number> = {};
    for (let dy = 0.04; dy <= 0.26; dy += 0.002) {
      const y = yTop - dy;
      const ax = axis(y);
      if (!ax) continue;
      for (let deg = -120; deg <= 120; deg += 3) {
        const a = (deg * Math.PI) / 180;
        const dir = [Math.sin(a), 0, Math.cos(a)];         // deg 0: from behind, travelling +z (the face is +z)
        const o = [ax[0] - dir[0] * 0.2, y, ax[1] - dir[2] * 0.2];
        const h = hit(o, dir);
        rays++;
        // r39b: what the eye meets first at the back and sides between 6 and 20 cm under the head top (rest pose,
        // bare head): hair (shell or hair-coloured scalp) or a skin region, by the majority of the triangle's vertices
        if (h.tri >= 0 && h.t <= 0.2 && dy >= 0.06 && dy <= 0.20) {
          const rr = tris[h.tri].map(reg);
          const k = rr.filter((x) => x === "hair").length >= 2 ? "hair" : rr.filter((x) => x === "skin_head" || x === "neck").length >= 2 ? "skin" : "other";
          const sd = Math.abs(deg) < 45 ? "back" : "side";
          firstHit[`${sd} ${k}`] = (firstHit[`${sd} ${k}`] ?? 0) + 1;
        }
        if (h.t > 0.2) {
          holes++;
          const band = `${Math.round(dy * 100)} cm down, ${Math.abs(deg) < 45 ? "back" : "side"}`;
          byBand[band] = (byBand[band] ?? 0) + 1;
          // the region of the hit behind the hole (what shows through), or none
          const r = h.tri >= 0 ? tris[h.tri].map(reg).join("/") : "none";
          regions[r] = (regions[r] ?? 0) + 1;
        }
      }
    }
    out[b] = { rays, holes, byBand, regions, firstHit };
  }
  return out;
}
const res = await napeHoles(ROOT);
for (const [b, r] of Object.entries(res)) console.log(b, "rays", r.rays, "holes", r.holes, JSON.stringify(r.byBand), "behind", JSON.stringify(r.regions), "first hit 6-20 cm", JSON.stringify(r.firstHit));
