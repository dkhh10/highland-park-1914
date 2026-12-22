// Instanced kit parts with distance LODs. One InstancedMesh per part and LOD; the buckets are refilled
// when the visitor has moved, so draw calls stay constant and nothing far away costs triangles.

import * as THREE from "three/webgpu";

export interface PartMeta { cls: "masonry" | "floor" | "object" | "glass" | "glow" | "decal" | "ext"; dist: number[]; shadow?: boolean }
interface Lod { mesh: THREE.InstancedMesh; tris: number; lm: THREE.InstancedBufferAttribute; seed: THREE.InstancedBufferAttribute }
interface Part { meta: PartMeta; lods: Lod[]; n: number; pos: Float32Array; mat: Float32Array[]; lm: Float32Array; seed: Float32Array; r: number }

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), S = new THREE.Vector3();

export class PartField {
  readonly group = new THREE.Group();
  private parts: Part[] = [];
  private last = new THREE.Vector3(1e9, 0, 0);
  private lastDir = new THREE.Vector3();
  constructor(readonly name: string) { this.group.name = name; }

  add(name: string, meta: PartMeta, nodes: THREE.Mesh[], rows: number[][], material: THREE.Material, rects: [number, number, number, number][], px: number): void {
    const n = rows.length;
    const p: Part = { meta, lods: [], n, pos: new Float32Array(n * 3), mat: nodes.map(() => new Float32Array(n * 16)), lm: new Float32Array(n * 4), seed: new Float32Array(n), r: 0 };
    rows.forEach((r, i) => {
      V.set(r[0], r[2], -r[1]); Q.setFromAxisAngle(UP, (r[3] * Math.PI) / 180); S.set(r[4], r[5], r[4]);
      M.compose(V, Q, S);
      nodes.forEach((node, l) => { node.updateMatrix(); new THREE.Matrix4().multiplyMatrices(M, node.matrix).toArray(p.mat[l], i * 16); });
      p.pos.set([V.x, V.y, V.z], i * 3);
      const q = r[6] >= 0 ? rects[r[6]] : [0, 0, 1, 1];
      p.lm.set([q[0] / px, q[1] / px, q[2] / px, q[3] / px], i * 4);
      p.seed[i] = r[7];
    });
    // reference point: middle of the part, so 20-ft pieces switch by their centre
    const bb = new THREE.Box3().setFromBufferAttribute(nodes[0].geometry.getAttribute("position") as THREE.BufferAttribute).applyMatrix4(nodes[0].matrix);
    const c = bb.getCenter(new THREE.Vector3()); p.r = bb.getSize(new THREE.Vector3()).length() / 2;
    rows.forEach((r, i) => { V.copy(c).applyAxisAngle(UP, (r[3] * Math.PI) / 180); p.pos[i * 3] += V.x; p.pos[i * 3 + 1] += V.y; p.pos[i * 3 + 2] += V.z; });
    nodes.forEach((node, l) => {
      const g = new THREE.BufferGeometry();
      for (const [k, v] of Object.entries(node.geometry.attributes)) g.setAttribute(k, v);
      g.setIndex(node.geometry.index);
      const lm = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), seed = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
      lm.setUsage(THREE.DynamicDrawUsage); seed.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute("aLm", lm); g.setAttribute("aSeed", seed);
      const mesh = new THREE.InstancedMesh(g, material, n);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.name = `${name}.L${l}`; mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false;
      mesh.castShadow = meta.cls !== "glass" && meta.cls !== "glow" && meta.cls !== "floor" && meta.cls !== "decal" && meta.shadow !== false;
      mesh.receiveShadow = meta.cls !== "glass" && meta.cls !== "ext";
      // near and solid things first, floor and soffit last: instances carry no depth order of their own
      mesh.renderOrder = (name.startsWith("column") ? -4 : meta.cls === "floor" || name === "ceiling" ? 1 : meta.cls === "masonry" ? -2 : -3) + l * 0.1;
      if (meta.cls === "decal") mesh.renderOrder = 5;
      if (meta.cls === "glass") mesh.renderOrder = 10;
      if (meta.cls === "ext") mesh.renderOrder = 2; // after the walls, which hide most of it
      this.group.add(mesh);
      p.lods.push({ mesh, tris: (node.geometry.index?.count ?? 0) / 3, lm, seed });
    });
    this.parts.push(p);
  }

  /** Refills the LOD buckets if the camera moved more than 0.8 m or turned more than 8 degrees. */
  update(cam: THREE.Camera, force = false): void {
    const e = cam.matrixWorld.elements, cx = e[12], cy = e[13], cz = e[14], dx = -e[8], dz = -e[10];
    const len = Math.hypot(dx, dz) || 1, fx = dx / len, fz = dz / len;
    if (!force && Math.hypot(cx - this.last.x, cy - this.last.y, cz - this.last.z) < 0.8 && fx * this.lastDir.x + fz * this.lastDir.z > 0.99) return;
    this.last.set(cx, cy, cz); this.lastDir.set(fx, 0, fz);
    for (const p of this.parts) {
      const cnt = p.lods.map(() => 0), dist = p.meta.dist;
      for (let i = 0; i < p.n; i++) {
        const x = p.pos[i * 3] - cx, y = p.pos[i * 3 + 1] - cy, z = p.pos[i * 3 + 2] - cz, d = Math.max(0, Math.hypot(x, y, z) - p.r);
        // behind the visitor only what can throw a shadow into view (sun low from the south-east)
        if (x * fx + z * fz < -p.r - 14) continue;
        let l = 0;
        while (l < dist.length && d > dist[l]) l++;
        if (l >= dist.length) continue;
        l = Math.min(l, p.lods.length - 1);
        const L = p.lods[l], k = cnt[l]++;
        (L.mesh.instanceMatrix.array as Float32Array).set(p.mat[l].subarray(i * 16, i * 16 + 16), k * 16);
        (L.lm.array as Float32Array).set(p.lm.subarray(i * 4, i * 4 + 4), k * 4);
        L.seed.array[k] = p.seed[i];
      }
      p.lods.forEach((L, l) => {
        L.mesh.count = cnt[l]; L.mesh.visible = cnt[l] > 0;
        L.mesh.instanceMatrix.needsUpdate = true; L.lm.needsUpdate = true; L.seed.needsUpdate = true;
      });
    }
  }
  stats(): { draws: number; tris: number } {
    let draws = 0, tris = 0;
    for (const p of this.parts) for (const L of p.lods) if (L.mesh.count) { draws++; tris += L.mesh.count * L.tris; }
    return { draws, tris };
  }
  dispose(): void { for (const p of this.parts) for (const L of p.lods) { L.mesh.geometry.dispose(); L.mesh.dispose(); } this.group.removeFromParent(); }
}
