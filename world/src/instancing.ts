// GPU instancing of a loaded asset (world_scene.md §6: anything that occurs more than 4 times is
// one asset drawn with InstancedMesh). One InstancedMesh per piece (geometry + material) of the
// chosen LOD; an instance transform is applied on top of each piece's transform in the asset.
// Used for static sets (building components, repeated props) and for per-frame sets (units by
// build stage, stock on skids, chain segments). Capacity grows by doubling, never shrinks.

import * as THREE from "three/webgpu";
import { piecesAt, type LoadedAsset, type Piece } from "./assets";

const tmp = new THREE.Matrix4();

export class AssetInstances {
  readonly meshes: THREE.InstancedMesh[] = [];
  /** Entity id per instance index (for picking); unused for static sets. */
  ids: (string | number)[] = [];
  count = 0;
  private cap: number;
  private readonly pieces: Piece[];

  constructor(
    readonly asset: LoadedAsset,
    level: number,
    private readonly parent: THREE.Object3D,
    readonly name: string,
    initialCap = 16,
    opts: { castShadow?: boolean; receiveShadow?: boolean; pick?: string } = {},
  ) {
    this.cap = Math.max(1, initialCap);
    this.pieces = piecesAt(asset, level);
    for (const p of this.pieces) {
      const m = new THREE.InstancedMesh(p.geometry, p.material, this.cap);
      m.name = `${name}|${p.name}`;
      const glass = /glass/i.test(p.material.name);
      m.castShadow = (opts.castShadow ?? true) && !glass;
      m.receiveShadow = opts.receiveShadow ?? true;
      m.frustumCulled = false;
      m.count = 0;
      m.visible = false;
      if (opts.pick) m.userData.pick = opts.pick;
      m.userData.instances = this;
      this.meshes.push(m);
      parent.add(m);
    }
  }

  get pieceCount(): number {
    return this.pieces.length;
  }

  begin(): void {
    this.count = 0;
    this.ids.length = 0;
  }

  push(instance: THREE.Matrix4, id?: string | number): void {
    if (this.count >= this.cap) this.grow();
    const i = this.count++;
    for (let k = 0; k < this.pieces.length; k++) {
      tmp.multiplyMatrices(instance, this.pieces[k].local);
      this.meshes[k].setMatrixAt(i, tmp);
    }
    if (id !== undefined) this.ids[i] = id;
  }

  end(): void {
    for (const m of this.meshes) {
      m.count = this.count;
      m.visible = this.count > 0;
      m.instanceMatrix.needsUpdate = true;
    }
  }

  private grow(): void {
    const cap = this.cap * 2;
    for (let k = 0; k < this.meshes.length; k++) {
      const old = this.meshes[k];
      const m = new THREE.InstancedMesh(old.geometry, old.material, cap);
      m.name = old.name;
      m.castShadow = old.castShadow;
      m.receiveShadow = old.receiveShadow;
      m.frustumCulled = false;
      m.userData = old.userData;
      (m.instanceMatrix.array as Float32Array).set(old.instanceMatrix.array as Float32Array);
      m.count = old.count;
      this.parent.add(m);
      this.parent.remove(old);
      old.dispose();
      this.meshes[k] = m;
    }
    this.cap = cap;
  }

  /** Instance matrix (without the piece transform) cannot be recovered; the first piece's matrix is returned. */
  matrixAt(i: number, out: THREE.Matrix4): THREE.Matrix4 {
    this.meshes[0]?.getMatrixAt(i, out);
    if (this.pieces[0]) out.multiply(tmp.copy(this.pieces[0].local).invert());
    return out;
  }

  dispose(): void {
    for (const m of this.meshes) {
      this.parent.remove(m);
      m.dispose();
    }
    this.meshes.length = 0;
  }

  triangles(): number {
    let t = 0;
    for (const p of this.pieces) {
      const g = p.geometry;
      t += (g.index ? g.index.count : g.attributes.position.count) / 3;
    }
    return t * this.count;
  }
}

