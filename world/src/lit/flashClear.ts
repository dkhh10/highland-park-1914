// Flash lamp clearance (fe-flash-clear, D178): the pan rule (shop_se.json flash.pan, lit.ts setFlash)
// places the lamp from the camera alone, so at R111 and R112 it put the 0.3 m flame inside or against
// a hung pipe (light pass 35b, renders/dev/light/pass35b/flash/). A photographer could not hold the
// pan there. This module gives the rule a clearance constraint:
//
// 1. Clearance of a point = distance to the nearest triangle of the STATIC scene as drawn (the env and
//    mach roots: shell, dressing, machines, background), never the men or the moving units, so the
//    lamp's place does not depend on sim time.
// 2. If the rule's nominal lamp position has clearance below FLASH_CLEAR.clearance_m, the lamp moves to
//    the nearest position, inside the rule's own estimate ranges, that has it. Order of search:
//    first at the nominal height (pan.height_m is the sourced "as high as possible", S320, S321, S364,
//    and D173 K1 keeps it), horizontally within the side range (same side as the plate reading) and
//    the fore range, nearest to the nominal first; only if no such position exists, lower in steps
//    down to the height range's lower bound and search again. Never higher than the nominal (the
//    nominal height is already the cap: 2 ft under the girder, S321).
//
// The numbers (clearance, step, ranges) are data: world/lighting/flash_lamp.json `rule` and the
// estimate ranges in shop_se.json flash.pan (*_src.range_m); this file holds no literal of them.

import * as THREE from "three/webgpu";

export interface ClearHit {
  /** Distance from the point to the nearest static triangle, m (Infinity when none within the gather box). */
  d: number;
  /** Name of the mesh (InstancedMesh: "<set>|<piece>") and instance index (-1 for a plain mesh). */
  name: string;
  instance: number;
}

/**
 * World-space triangles of the static scene inside a box, gathered once per placement so the
 * candidates of the search are cheap: flat xyz triples and the owner of each triangle.
 */
export class TriSet {
  readonly v: Float32Array;
  readonly owner: { name: string; instance: number }[];
  constructor(v: Float32Array, owner: { name: string; instance: number }[]) {
    this.v = v;
    this.owner = owner;
  }
  get count(): number {
    return this.v.length / 9;
  }

  nearest(p: THREE.Vector3, tri = new THREE.Triangle(), q = new THREE.Vector3()): ClearHit {
    let best = Infinity, bi = -1;
    const v = this.v;
    for (let i = 0, n = this.count; i < n; i++) {
      const o = i * 9;
      // cheap reject on the triangle's box
      const lx = Math.min(v[o], v[o + 3], v[o + 6]), hx = Math.max(v[o], v[o + 3], v[o + 6]);
      const ly = Math.min(v[o + 1], v[o + 4], v[o + 7]), hy = Math.max(v[o + 1], v[o + 4], v[o + 7]);
      const lz = Math.min(v[o + 2], v[o + 5], v[o + 8]), hz = Math.max(v[o + 2], v[o + 5], v[o + 8]);
      const dx = Math.max(lx - p.x, 0, p.x - hx), dy = Math.max(ly - p.y, 0, p.y - hy), dz = Math.max(lz - p.z, 0, p.z - hz);
      if (dx * dx + dy * dy + dz * dz >= best * best) continue;
      tri.a.set(v[o], v[o + 1], v[o + 2]);
      tri.b.set(v[o + 3], v[o + 4], v[o + 5]);
      tri.c.set(v[o + 6], v[o + 7], v[o + 8]);
      tri.closestPointToPoint(p, q);
      const d = q.distanceTo(p);
      if (d < best) {
        best = d;
        bi = i;
      }
    }
    return bi < 0 ? { d: Infinity, name: "", instance: -1 } : { d: best, name: this.owner[bi].name, instance: this.owner[bi].instance };
  }
}

function drawn(o: THREE.Object3D): boolean {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false;
  return true;
}

function materialDrawn(m: THREE.Material | THREE.Material[]): boolean {
  return Array.isArray(m) ? m.some((x) => x.visible) : m.visible;
}

/** Every drawn triangle of the meshes under `roots` that touches `box` (world space). */
export function gatherTriangles(roots: THREE.Object3D[], box: THREE.Box3): TriSet {
  const out: number[] = [];
  const owner: { name: string; instance: number }[] = [];
  const wm = new THREE.Matrix4(), im = new THREE.Matrix4();
  const bb = new THREE.Box3(), tb = new THREE.Box3();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const take = (mesh: THREE.Mesh, m: THREE.Matrix4, instance: number) => {
    const g = mesh.geometry as THREE.BufferGeometry;
    if (!g.boundingBox) g.computeBoundingBox();
    bb.copy(g.boundingBox!).applyMatrix4(m);
    if (!bb.intersectsBox(box)) return;
    const pos = g.getAttribute("position") as THREE.BufferAttribute | undefined;
    if (!pos) return;
    const idx = g.index;
    const n = idx ? idx.count : pos.count;
    for (let i = 0; i + 2 < n; i += 3) {
      const i0 = idx ? idx.getX(i) : i, i1 = idx ? idx.getX(i + 1) : i + 1, i2 = idx ? idx.getX(i + 2) : i + 2;
      a.fromBufferAttribute(pos, i0).applyMatrix4(m);
      b.fromBufferAttribute(pos, i1).applyMatrix4(m);
      c.fromBufferAttribute(pos, i2).applyMatrix4(m);
      tb.makeEmpty().expandByPoint(a).expandByPoint(b).expandByPoint(c);
      if (!tb.intersectsBox(box)) continue;
      out.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
      owner.push({ name: mesh.name, instance });
    }
  };
  for (const r of roots) {
    r.updateMatrixWorld();
    r.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || (o as THREE.SkinnedMesh).isSkinnedMesh || !mesh.geometry || !materialDrawn(mesh.material) || !drawn(o)) return;
      const inst = o as THREE.InstancedMesh;
      if (inst.isInstancedMesh) {
        for (let i = 0; i < inst.count; i++) {
          inst.getMatrixAt(i, im);
          wm.multiplyMatrices(inst.matrixWorld, im);
          take(mesh, wm, i);
        }
      } else take(mesh, mesh.matrixWorld, -1);
    });
  }
  return new TriSet(Float32Array.from(out), owner);
}

/** The rule's constants (world/lighting/flash_lamp.json rule, shop_se.json flash.pan ranges). */
export interface ClearRule {
  /** Least distance from the lamp point to any static surface, m. */
  clearance_m: number;
  /** Grid step of the search, m. */
  step_m: number;
  /** |side| range (m) on the side of the plate reading. */
  side_m: [number, number];
  /** Fore range (m, + towards the subject). */
  fore_m: [number, number];
  /** Lower bound of the height above the floor, m (the nominal height is the upper bound). */
  heightMin_m: number;
}

export interface LampFrame {
  /** Camera position (world). */
  cp: THREE.Vector3;
  /** Camera's right and horizontal forward, unit, horizontal. */
  right: THREE.Vector3;
  fwd: THREE.Vector3;
  /** Fixed offset added to every position (flash.offset_m mapped to world, as lit.ts does). */
  off: THREE.Vector3;
}

export interface Placement {
  side: number;
  fore: number;
  /** Lamp height above the lens (m), as setFlash's `up`. */
  up: number;
}

export interface PlaceResult {
  nominal: Placement;
  placed: Placement;
  /** Clearance at the nominal and at the placed position (m; capped at the gather radius). */
  dNominal: ClearHit;
  dPlaced: ClearHit;
  moved: boolean;
  /** No position in the ranges has the clearance; the most clear candidate is used. */
  blocked: boolean;
  candidates: number;
}

export function lampPoint(f: LampFrame, p: Placement, out = new THREE.Vector3()): THREE.Vector3 {
  return out.set(f.cp.x + f.off.x + f.right.x * p.side + f.fwd.x * p.fore, f.cp.y + p.up, f.cp.z + f.off.z + f.right.z * p.side + f.fwd.z * p.fore);
}

/** Candidate placements in search order (see the file header); the nominal first. */
export function candidates(nominal: Placement, camY: number, rule: ClearRule): Placement[] {
  const st = rule.step_m;
  const sign = Math.sign(nominal.side);
  const sides: number[] = [];
  const range = (lo: number, hi: number, v0: number) => {
    const o: number[] = [];
    // grid through the nominal value, inside [lo, hi] (the nominal is kept even when outside the range)
    for (let k = -Math.ceil((v0 - lo) / st + 1e-9); v0 + k * st <= hi + 1e-9; k++) {
      const v = k === 0 ? v0 : +(v0 + k * st).toFixed(6);
      if (v >= lo - 1e-9) o.push(v);
    }
    if (!o.some((v) => Math.abs(v - v0) < 1e-9)) o.push(v0);
    return o;
  };
  if (sign === 0) sides.push(...range(-rule.side_m[1], rule.side_m[1], 0));
  else for (const s of range(rule.side_m[0], rule.side_m[1], Math.abs(nominal.side))) sides.push(sign * s);
  const fores = range(rule.fore_m[0], rule.fore_m[1], nominal.fore);
  const ring: { side: number; fore: number; d2: number }[] = [];
  for (const s of sides) for (const f of fores) ring.push({ side: s, fore: f, d2: (s - nominal.side) ** 2 + (f - nominal.fore) ** 2 });
  // nearest first; ties: further back (towards the operator behind the camera), then nearer the camera
  ring.sort((p, q) => p.d2 - q.d2 || p.fore - q.fore || Math.abs(p.side) - Math.abs(q.side));
  const out: Placement[] = [];
  const h0 = camY + nominal.up;
  for (let k = 0; ; k++) {
    const h = h0 - k * st;
    if (k > 0 && h < rule.heightMin_m - 1e-9) break;
    const up = k === 0 ? nominal.up : +(h - camY).toFixed(6);
    for (const r of ring) out.push({ side: r.side, fore: r.fore, up });
    if (h0 <= rule.heightMin_m) break;
  }
  return out;
}

/**
 * Places the lamp: the nominal if clear, else the first clear candidate in search order, else (none
 * clear) the candidate with the most clearance, flagged `blocked`. `clearance(p)` is the static-scene
 * distance at a world point.
 */
export function placeLamp(f: LampFrame, nominal: Placement, rule: ClearRule, clearance: (p: THREE.Vector3) => ClearHit): PlaceResult {
  const p = new THREE.Vector3();
  const d0 = clearance(lampPoint(f, nominal, p));
  if (d0.d >= rule.clearance_m) return { nominal, placed: nominal, dNominal: d0, dPlaced: d0, moved: false, blocked: false, candidates: 1 };
  const list = candidates(nominal, f.cp.y, rule);
  let best: { c: Placement; h: ClearHit } | null = null;
  let n = 0;
  for (const c of list) {
    n++;
    const h = clearance(lampPoint(f, c, p));
    if (h.d >= rule.clearance_m) return { nominal, placed: c, dNominal: d0, dPlaced: h, moved: true, blocked: false, candidates: n };
    if (!best || h.d > best.h.d) best = { c, h };
  }
  const b = best ?? { c: nominal, h: d0 };
  return { nominal, placed: b.c, dNominal: d0, dPlaced: b.h, moved: b.c !== nominal, blocked: true, candidates: n };
}
