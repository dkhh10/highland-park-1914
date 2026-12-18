// GPU instancing of a loaded asset (world_scene.md §6: anything that occurs more than 4 times is
// one asset drawn with InstancedMesh). One InstancedMesh per piece (geometry + material) of the
// chosen LOD; an instance transform is applied on top of each piece's transform in the asset.
// Used for static sets (building components, repeated props) and for per-frame sets (units by
// build stage, stock on skids, chain segments). Capacity grows by doubling, never shrinks.

import * as THREE from "three/webgpu";
import { piecesAt, type LoadedAsset, type Piece } from "./assets";

const tmp = new THREE.Matrix4();

export interface InstanceOpts {
  castShadow?: boolean;
  receiveShadow?: boolean;
  pick?: string;
  /** Replaces a piece's material (lighting-mode variants, lit/lit.ts). */
  materialFor?: (piece: Piece) => THREE.Material;
  /** Per-instance vec4 attribute (e.g. `lightmapST`), written by push(..., extra). */
  attr4?: string;
  /**
   * Per-instance colour (three's instanceColor, multiplied into the diffuse colour by the node material), written by
   * push(..., colour); white where none is given. mach-stacks: the per-wheel tone of the loose flywheels (stackVary.ts).
   */
  colour?: boolean;
}

/** A new geometry object sharing the attribute and index buffers of g. */
function shallowClone(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const c = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(g.attributes)) c.setAttribute(k, a);
  if (g.index) c.setIndex(g.index);
  for (const gr of g.groups) c.addGroup(gr.start, gr.count, gr.materialIndex);
  c.boundingBox = g.boundingBox;
  c.boundingSphere = g.boundingSphere;
  c.name = g.name;
  return c;
}

/**
 * Region of the key light's shadow map (world XZ centre and radius, m), set by the world each
 * frame; null = no key light. Casters with no instance inside it are left out of the shadow pass:
 * an instanced set spanning the line would otherwise cost one shadow draw per piece wherever the
 * camera is.
 */
/**
 * Instance capacity of a new InstancedMesh: the next power of two, at least 16. three's instancing
 * node declares the matrix uniform buffer as array<mat4x4, capacity> (up to 1024), so the capacity
 * is part of the shader code: every distinct capacity is a new shader and pipeline. Rounding keeps
 * the number of distinct shaders small, and a scenario or segment rebuild with a few more stations
 * or units reuses the pipelines already compiled (QA round 06: each segment rebuild in the check-5
 * script compiled 4 or 5 new pipelines, a 200 to 250 ms frame each time).
 */
export function instanceCap(n: number): number {
  let c = 16;
  while (c < n) c *= 2;
  return c;
}

export const shadowRegion: { x: number; z: number; r: number; on: boolean } = { x: 0, z: 0, r: 0, on: false };

export function inShadowRegion(x: number, z: number, radius: number): boolean {
  if (!shadowRegion.on) return false;
  const dx = x - shadowRegion.x;
  const dz = z - shadowRegion.z;
  const rr = shadowRegion.r + radius;
  return dx * dx + dz * dz <= rr * rr;
}

export class AssetInstances {
  readonly meshes: THREE.InstancedMesh[] = [];
  /** Entity id per instance index (for picking); unused for static sets. */
  ids: (string | number)[] = [];
  count = 0;
  private cap: number;
  private readonly pieces: Piece[];

  constructor(
    readonly asset: LoadedAsset,
    readonly level: number,
    private readonly parent: THREE.Object3D,
    readonly name: string,
    initialCap = 16,
    private readonly opts: InstanceOpts = {},
  ) {
    this.cap = instanceCap(initialCap);
    this.pieces = piecesAt(asset, level);
    for (const p of this.pieces) {
      // With a per-instance attribute each mesh needs its own geometry object (buffers shared).
      const geom = opts.attr4 ? shallowClone(p.geometry) : p.geometry;
      if (opts.attr4) geom.setAttribute(opts.attr4, new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 4), 4));
      const m = new THREE.InstancedMesh(geom, opts.materialFor ? opts.materialFor(p) : p.material, this.cap);
      if (opts.colour) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 3).fill(1), 3);
      m.name = `${name}|${p.name}`;
      const glass = /glass/i.test(p.material.name) || (m.material as THREE.Material).userData?.glass === true;
      m.castShadow = (opts.castShadow ?? true) && !glass;
      m.userData.baseCastShadow = m.castShadow;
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

  push(instance: THREE.Matrix4, id?: string | number, extra?: ArrayLike<number>, colour?: ArrayLike<number>): void {
    if (this.count >= this.cap) this.grow();
    const i = this.count++;
    for (let k = 0; k < this.pieces.length; k++) {
      tmp.multiplyMatrices(instance, this.pieces[k].local);
      this.meshes[k].setMatrixAt(i, tmp);
      const ic = this.meshes[k].instanceColor;
      if (ic) {
        const arr = ic.array as Float32Array;
        arr[i * 3] = colour ? colour[0] : 1;
        arr[i * 3 + 1] = colour ? colour[1] : 1;
        arr[i * 3 + 2] = colour ? colour[2] : 1;
      }
      if (extra && this.opts.attr4) {
        const a = this.meshes[k].geometry.getAttribute(this.opts.attr4) as THREE.InstancedBufferAttribute;
        const arr = a.array as Float32Array;
        arr[i * 4] = extra[0];
        arr[i * 4 + 1] = extra[1];
        arr[i * 4 + 2] = extra[2];
        arr[i * 4 + 3] = extra[3];
      }
    }
    if (id !== undefined) this.ids[i] = id;
  }

  /** True: not drawn until the load-time warm-up has drawn its meshes (world.ts, first view). */
  held = false;

  end(): void {
    for (const m of this.meshes) {
      m.count = this.count;
      m.visible = this.count > 0 && !this.held;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      if (this.opts.attr4) m.geometry.getAttribute(this.opts.attr4).needsUpdate = true;
    }
  }

  private grow(): void {
    const cap = this.cap * 2;
    for (let k = 0; k < this.meshes.length; k++) {
      const old = this.meshes[k];
      let geom = old.geometry;
      if (this.opts.attr4) {
        const oa = old.geometry.getAttribute(this.opts.attr4) as THREE.InstancedBufferAttribute;
        geom = shallowClone(old.geometry);
        const na = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
        (na.array as Float32Array).set(oa.array as Float32Array);
        geom.setAttribute(this.opts.attr4, na);
      }
      const m = new THREE.InstancedMesh(geom, old.material, cap);
      m.name = old.name;
      m.castShadow = old.castShadow;
      m.userData.baseCastShadow = old.userData.baseCastShadow;
      m.receiveShadow = old.receiveShadow;
      m.frustumCulled = false;
      m.userData = old.userData;
      (m.instanceMatrix.array as Float32Array).set(old.instanceMatrix.array as Float32Array);
      if (old.instanceColor) {
        m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3);
        (m.instanceColor.array as Float32Array).set(old.instanceColor.array as Float32Array);
      }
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

  /** Casts (where its pieces may: not glass, not opted out) or not, e.g. by shadowRegion. */
  setCastShadow(on: boolean): void {
    for (const m of this.meshes) m.castShadow = on && m.userData.baseCastShadow !== false;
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

/**
 * Distance LOD bands of a tier: level 0 nearer than lod1M, level 1 nearer than lod2M, else level 2;
 * nothing beyond maxM. Small-object culling: an instance whose bounding radius over its distance
 * is below cullAngle (radians, about its angular size) is not drawn (0 = off).
 */
export interface LodBands {
  minLevel: number;
  lod1M: number;
  lod2M: number;
  maxM: number;
  cullAngle?: number;
  /**
   * Hash thinning (far dressing, D027 item 5): beyond thinFromM an instance is kept when its fixed
   * hash (from its position) is below a share falling linearly from 1 at thinFromM to thinKeep at
   * maxM. Absent = off. Deterministic: the same instances drop out for the same distance.
   */
  thinFromM?: number;
  thinKeep?: number;
}

/** Deterministic hash in [0, 1) of a position (mm grid), for hash thinning. */
function posHash01(x: number, y: number, z: number): number {
  let h = 2166136261;
  for (const v of [Math.round(x * 1000), Math.round(y * 1000), Math.round(z * 1000)]) {
    h ^= v + 0x9e3779b9 + (h << 6) + (h >>> 2);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return (h >>> 0) / 4294967296;
}

const sph = new THREE.Sphere();
const camPos = new THREE.Vector3();

/** Static sets whose asset top is below this height (m) cast key-light shadows by default (CulledInstances). */
export const KEY_CASTER_TOP_M = 2.2;

/**
 * A static instanced set (building components, repeated machinery) with per-instance frustum
 * culling and distance LOD, recomputed when the camera moves (world_scene.md §11 budgets). One
 * AssetInstances per LOD level the asset has; an instance goes to the level of its distance band.
 * Shadow casting follows what is drawn (an instance outside the view casts no shadow).
 */
export class CulledInstances {
  private readonly levels: (AssetInstances | null)[] = [];
  private readonly mats: THREE.Matrix4[] = [];
  private readonly centres: THREE.Vector3[] = [];
  private readonly radii: number[] = [];
  private readonly thinHash: number[] = [];
  /** Per instance: true = drawn with the far bands of update() (far.* dressing), when given. */
  private readonly farFlag: boolean[] = [];
  readonly ids: (string | number)[] = [];
  private readonly localSphere: THREE.Sphere;
  private lastKey = "";
  drawn = 0;
  /** False: nothing drawn (state-dependent dressing of the other state). */
  private on = true;
  /**
   * True: nothing drawn yet because the load-time warm-up has not drawn every mesh of the set
   * (world.ts pumpWarm): content arriving while the visitor already looks around appears only once
   * its pipelines exist, rather than compiling them all in the frame it first shows.
   */
  held = false;

  private readonly extras: (Float32Array | null)[] = [];
  private readonly colours: (Float32Array | null)[] = [];

  constructor(readonly asset: LoadedAsset, private readonly parent: THREE.Object3D, readonly name: string, private readonly opts: InstanceOpts = {}) {
    const box = new THREE.Box3();
    const b = new THREE.Box3();
    for (const p of piecesAt(asset, 0)) {
      if (!p.geometry.boundingBox) p.geometry.computeBoundingBox();
      box.union(b.copy(p.geometry.boundingBox!).applyMatrix4(p.local));
    }
    this.localSphere = box.isEmpty() ? new THREE.Sphere(new THREE.Vector3(), 1) : box.getBoundingSphere(new THREE.Sphere());
    for (let l = 0; l < 3; l++) this.levels.push(null);
    // Key-light shadows (lit.ts): only things standing on the floor below head height cast
    // (KEY_CASTER_TOP_M); roofs, girders, shafting and belts overhead would shade the whole
    // near field from a light that stands for the glazing above them.
    if (opts.castShadow === undefined) this.opts = { ...opts, castShadow: !box.isEmpty() && box.max.y < KEY_CASTER_TOP_M };
  }

  /** Whether the set casts key-light shadows. */
  get castShadow(): boolean {
    return this.opts.castShadow ?? false;
  }

  /** Number of instances added. */
  get size(): number {
    return this.mats.length;
  }

  add(m: THREE.Matrix4, id?: string | number, extra?: ArrayLike<number>, far = false, colour?: ArrayLike<number>): void {
    this.farFlag.push(far);
    this.mats.push(m.clone());
    this.extras.push(extra ? Float32Array.from(extra) : null);
    this.colours.push(colour ? Float32Array.from(colour) : null);
    const s = sph.copy(this.localSphere).applyMatrix4(m);
    this.centres.push(s.center.clone());
    this.radii.push(s.radius);
    this.thinHash.push(posHash01(s.center.x, s.center.y, s.center.z));
    if (id !== undefined) this.ids[this.mats.length - 1] = id;
    this.lastKey = "";
  }

  get total(): number {
    return this.mats.length;
  }

  /**
   * Light pass 14 (occluders): calls `cb` with the matrix of each drawn-state instance whose
   * bounding sphere reaches within `R` of (x, z) in plan. Nothing when the set is off.
   */
  eachNear(x: number, z: number, R: number, cb: (m: THREE.Matrix4) => void): void {
    if (!this.on) return;
    for (let i = 0; i < this.centres.length; i++) {
      const c = this.centres[i];
      const dx = c.x - x, dz = c.z - z, rr = R + this.radii[i];
      if (dx * dx + dz * dz < rr * rr) cb(this.mats[i]);
    }
  }

  private set(level: number): AssetInstances {
    // Levels the asset does not have fall back to the next finer one (piecesAt), so share sets by actual pieces.
    let s = this.levels[level];
    // Capacity = every placement: a level never grows on the tour (a grown set is a new mesh whose
    // pipeline compiles mid-frame once the old mesh's is released; low tier, craneway lod1).
    if (!s) s = this.levels[level] = new AssetInstances(this.asset, level, this.parent, `${this.name}@lod${level}`, Math.max(16, this.mats.length), this.opts);
    return s;
  }

  /**
   * Creates the instanced sets of every level this tier can draw (minLevel to 2) before they are
   * needed and returns those not handed out before, for the load-time warm-up (check 6: the first
   * draw of a new level otherwise builds its node materials in the frame that needs it).
   */
  prepareLevels(minLevel: number): THREE.InstancedMesh[] {
    const out: THREE.InstancedMesh[] = [];
    for (let l = Math.max(0, minLevel); l < 3; l++) {
      const fresh = !this.levels[l];
      const s = this.set(l);
      if (fresh || !this.prepared[l]) out.push(...s.meshes);
      this.prepared[l] = true;
    }
    return out;
  }
  private readonly prepared = [false, false, false];

  get enabled(): boolean {
    return this.on;
  }

  /** Shows or hides the whole set (takes effect at the next update). */
  set enabled(v: boolean) {
    if (v === this.on) return;
    this.on = v;
    this.lastKey = "";
  }

  /** Per instance: true = never drawn (setHidden); empty = none hidden. */
  private hidden: boolean[] = [];

  /**
   * Hides the instances whose world matrix matches `pred` (null shows them all again); takes effect
   * at the next update. Slice 2: slice 1's John R west face is hidden while the visitor is inside
   * the John R building (world.setEnvHidden).
   */
  setHidden(pred: ((m: THREE.Matrix4, i: number) => boolean) | null): number {
    this.hidden = pred ? this.mats.map((m, i) => pred(m, i)) : [];
    this.lastKey = "";
    return this.hidden.filter(Boolean).length;
  }

  /** Re-buckets the instances when the camera moved, turned or the bands changed. */
  /** Number of instances added with the far flag. */
  get farCount(): number {
    return this.farFlag.filter(Boolean).length;
  }

  /** `farBands`: the bands of instances added with the far flag (default: `bands`). */
  update(camera: THREE.Camera, frustum: THREE.Frustum, bandsNear: LodBands, farBands?: LodBands): void {
    const bands = bandsNear;
    const fb = farBands ?? bandsNear;
    camPos.setFromMatrixPosition(camera.matrixWorld);
    const e = camera.matrixWorld.elements;
    const key = `${shadowRegion.on ? `${shadowRegion.x.toFixed(0)},${shadowRegion.z.toFixed(0)}` : "-"},${this.on && !this.held},${camPos.x.toFixed(1)},${camPos.y.toFixed(1)},${camPos.z.toFixed(1)},${e[8].toFixed(3)},${e[9].toFixed(3)},${e[10].toFixed(3)},${(camera as THREE.PerspectiveCamera).fov ?? 0},${bands.minLevel},${bands.lod1M},${bands.lod2M},${bands.maxM},${bands.cullAngle ?? 0},${bands.thinFromM ?? "-"},${bands.thinKeep ?? "-"}|${fb === bands ? "=" : `${fb.minLevel},${fb.lod1M},${fb.lod2M},${fb.maxM},${fb.cullAngle ?? 0},${fb.thinFromM ?? "-"},${fb.thinKeep ?? "-"}`}`;
    if (key === this.lastKey) return;
    this.lastKey = key;
    const used = [false, false, false];
    const shade = [false, false, false];
    const casts = this.castShadow;
    for (let l = 0; l < 3; l++) this.levels[l]?.begin();
    let n = 0;
    for (let i = 0; i < this.mats.length && this.on && !this.held; i++) {
      if (this.hidden[i]) continue;
      const b = this.farFlag[i] ? fb : bands;
      const minAngle = b.cullAngle ?? 0;
      const thinFrom = b.thinFromM;
      const thinKeep = b.thinKeep ?? 1;
      const c = this.centres[i];
      const r = this.radii[i];
      sph.center.copy(c);
      sph.radius = r;
      if (!frustum.intersectsSphere(sph)) continue;
      const dc = c.distanceTo(camPos);
      const d = Math.max(0, dc - r);
      if (d > b.maxM) continue;
      if (minAngle > 0 && dc > r && r / dc < minAngle) continue;
      if (thinFrom !== undefined && d > thinFrom && this.thinHash[i] >= 1 - (1 - thinKeep) * Math.min(1, (d - thinFrom) / Math.max(1e-6, b.maxM - thinFrom))) continue;
      const lvl = Math.max(b.minLevel, d < b.lod1M ? 0 : d < b.lod2M ? 1 : 2);
      used[lvl] = true;
      if (casts && !shade[lvl] && inShadowRegion(c.x, c.z, r)) shade[lvl] = true;
      this.set(lvl).push(this.mats[i], this.ids[i], this.extras[i] ?? undefined, this.colours[i] ?? undefined);
      n++;
    }
    for (let l = 0; l < 3; l++) if (used[l] || this.levels[l]) this.levels[l]?.end();
    for (let l = 0; l < 3; l++) this.levels[l]?.setCastShadow(shade[l]);
    this.drawn = n;
  }

  get meshes(): THREE.InstancedMesh[] {
    return this.levels.flatMap((s) => s?.meshes ?? []);
  }

  triangles(): number {
    return this.levels.reduce((a, s) => a + (s ? s.triangles() : 0), 0);
  }

  dispose(): void {
    for (const s of this.levels) s?.dispose();
  }
}

