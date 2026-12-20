// Ceiling diagnosis (path trace of our own scene): runs INSIDE the viewer page (bundled to an IIFE by dump.ts and
// injected with addScriptTag). Reads the world as drawn at the paused frame and returns, in Blender's frame
// (+X east, +Y north, +Z up; three (x, y, z) -> (x, -z, y)):
//
//  - men: every man the crowd draws this frame, near rigs and far instances, posed on the CPU with the runtime's own
//    data: near = three's skeleton after the mixer and the stance variation (crowd.ts varyStance), linear-blend
//    skinned as SkinnedMesh does; far = the bone texture rows of the InstancedMesh's anim attribute, blended as
//    FarCrowdMaterial.setupPosition does. Both with the per-man flat-cap deform (a JS port of crowd.ts capDeform,
//    same arithmetic, slump quantised as the shader decodes it) and the worn pieces only. Per vertex the values the
//    near/far materials compute per vertex (region colour x wear, face and skin texture coordinates, atlas and
//    weave weights, rest position and normal) so the Blender material can reproduce the colour path.
//  - meshes: every other visible mesh under the `flow` root (units at their stage, stock, rack fill, chain dogs)
//    and the tools and carried units in the men's hands (near: children of the prop bone; far: tool instances),
//    as a geometry library (local space) plus instances (world matrices), with the runtime material name.
//
// Diagnosis only; nothing in the page changes. Needs window.__hpWorld (dev builds, or the expose patch).

import * as THREE from "three";
import animCat from "../../../../assets/char/char.worker.anim.json";
import variants from "../../../../assets/char/char.worker.variants.json";
import atlasMeta from "../../../../assets/char/tex/tex.char.atlas.json";
import { atlasKinds, detailKinds } from "../../../../world/src/garmentKinds";
import { CAP_SHAPE, FLAT_CAP_PIECES } from "../../../../world/src/workerVariant";
import { CROWN_RAMP, PEAK_RAMP } from "../../../../world/src/capFrame";
import { halfTable } from "../../../../world/src/bonesPack";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type A = any;
const REGIONS: string[] = (animCat as A).regions;
const PIECES: string[] = (variants as A).pieces;
const N_REGIONS = 16;
const LOOK_W = N_REGIONS + 16;
const FACE = (atlasMeta as A).files.face;
const SKIN = (atlasMeta as A).files.skin;
const FLAT_CAP_IDX = FLAT_CAP_PIECES.map((p) => PIECES.indexOf(p));
const HALF = halfTable();
const AK = atlasKinds(PIECES, REGIONS);
const DK = detailKinds(PIECES, REGIONS);
const FACE_REGIONS = (FACE?.regions ?? []).map((n: string) => REGIONS.indexOf(n)).filter((i: number) => i >= 0);
const EYES = REGIONS.indexOf("eyes");
const HAIR = REGIONS.indexOf("hair");
const BODY_PIECE = PIECES.indexOf("body");

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const dot3 = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** crowd.ts capDeform, same arithmetic (p bind space; k = (ws, hs, pl) of the piece texel; shownR = its .r). */
function capDeform(p: number[], k: number[], c4: number[], n4: number[], f4: number[], tanS: number, wsMin: number, shownR: number): number[] {
  const c = c4.slice(0, 3), rf = c4[3], n = n4.slice(0, 3), rs = n4[3], f = f4.slice(0, 3), top = f4[3];
  const ws = Math.max(k[0], wsMin), hs = k[1], pl = k[2];
  const d = [p[0] - c[0], p[1] - c[1], p[2] - c[2]];
  const h = dot3(d, n);
  const r = [d[0] - n[0] * h, d[1] - n[1] * h, d[2] - n[2] * h];
  const sd = [n[1] * f[2] - n[2] * f[1], n[2] * f[0] - n[0] * f[2], n[0] * f[1] - n[1] * f[0]];
  const h0 = top * CROWN_RAMP[0];
  const tC = smooth(h0, top * CROWN_RAMP[1], h);
  const kb = 1 + (ws - 1) * tC;
  const fr = dot3(r, f), sr = dot3(r, sd);
  const rl = Math.max(Math.sqrt(fr * fr + sr * sr), 1e-6);
  const ef = fr / rf, es = sr / rs;
  const e = Math.max(Math.sqrt(ef * ef + es * es), 1e-6);
  const rb = rl / e;
  const kr = (rl - Math.max(rl - rb, 0) * (1 - kb)) / rl;
  const pk = (1 - smooth(0.004, 0.02, h)) * smooth(rf + PEAK_RAMP[0], rf + PEAK_RAMP[1], fr);
  const ext = Math.max(fr - rf, 0) * (pl - 1) * pk;
  const hn = h + (hs - 1) * Math.max(h - h0, 0) * (top / Math.max(top - h0, 1e-4)) * tC - ext * tanS;
  const code = Math.min(255, Math.max(0, Math.round((shownR - 1) * 256)));
  const qs = Math.floor(code / 16);
  const fx = ((code - qs * 16) / 15) * CAP_SHAPE.slump.fx;
  const sx = (qs / 7.5 - 1) * CAP_SHAPE.slump.sx;
  const q0 = [r[0] * kr + f[0] * ext, r[1] * kr + f[1] * ext, r[2] * kr + f[2] * ext];
  const ql = Math.max(Math.hypot(q0[0], q0[1], q0[2]), 1e-6);
  const dn = [q0[0] / ql, q0[1] / ql, q0[2] / ql];
  const s = ql + Math.max(dot3(dn, f) * fx + dot3(dn, sd) * sx, 0) * tC;
  return [c[0] + n[0] * hn + dn[0] * s, c[1] + n[1] * hn + dn[1] * s, c[2] + n[2] * hn + dn[2] * s];
}

/** Growable float/int buffers per output stream. */
class Buf {
  f: number[] = [];
  push(...v: number[]) {
    for (const x of v) this.f.push(x);
  }
}
function b64(a: Float32Array | Uint32Array): string {
  const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
  let s = "";
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, Array.from(u.subarray(i, i + 0x8000)));
  return btoa(s);
}
// three world -> Blender
const toB = (v: number[]) => [v[0], -v[2], v[1]];

interface MenOut {
  P: Buf; N: Buf; COL: Buf; HAIR: Buf; UV2: Buf; FACEUV: Buf; SKINUV: Buf; REST: Buf; RESTN: Buf;
  // per vertex scalars: headOn, flag, eye, atlasW, woven, canvas, relief, weather, near(1)/far(0)
  S: Buf; IDX: number[]; nv: number;
}
function newMen(): MenOut {
  return { P: new Buf(), N: new Buf(), COL: new Buf(), HAIR: new Buf(), UV2: new Buf(), FACEUV: new Buf(), SKINUV: new Buf(), REST: new Buf(), RESTN: new Buf(), S: new Buf(), IDX: [], nv: 0 };
}

function lookTexel(look: Float32Array, row: number, i: number): number[] {
  const o = (row * LOOK_W + i) * 4;
  return [look[o], look[o + 1], look[o + 2], look[o + 3]];
}

/**
 * One man into `out`: vertices of the worn triangles. pose(i, p, n) returns the world (three) position and normal of
 * vertex i from its bind-space (cap-deformed) position p and normal n.
 */
function addMan(out: MenOut, g: A, tris: Uint32Array | number[], look: Float32Array, row: number, near: boolean, wsMin: number,
  cap: { piece: number; c: number[]; n: number[]; f: number[]; t: number } | null, pose: (i: number, p: number[], n: number[]) => [number[], number[]], flip: boolean,
  shownOf: (piece: number) => number): { tris: number; verts: number } {
  const pos = g.getAttribute("position"), nrm = g.getAttribute("normal"), uv0 = g.getAttribute("uv"), uv1 = g.getAttribute("uv1"), uv2 = g.getAttribute("uv2"), col = g.getAttribute("color");
  const map = new Map<number, number>();
  const body = lookTexel(look, row, N_REGIONS + BODY_PIECE);
  const tile = body[1], relief = Math.max(body[2], 1), weather = Math.min(1, Math.max(0, body[3]));
  const hair = lookTexel(look, row, HAIR);
  let nt = 0;
  const vert = (i: number): number => {
    let j = map.get(i);
    if (j !== undefined) return j;
    const piece = Math.round(uv1.getY(i));
    const u0x = uv0.getX(i), u0y = uv0.getY(i);
    const region = Math.floor(u0x * N_REGIONS);
    let p = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    const n = [nrm.getX(i), nrm.getY(i), nrm.getZ(i)];
    const rest = p.slice();
    if (cap && piece === cap.piece) {
      const pt = lookTexel(look, row, N_REGIONS + piece);
      p = capDeform(p, [pt[1], pt[2], pt[3]], cap.c, cap.n, cap.f, cap.t, wsMin, pt[0]);
    }
    const [pw, nw] = pose(i, p, n);
    j = out.nv++;
    map.set(i, j);
    out.P.push(...toB(pw));
    const nl = Math.hypot(nw[0], nw[1], nw[2]) || 1;
    out.N.push(...toB([nw[0] / nl, nw[1] / nl, nw[2] / nl]));
    const wear = near ? (col && col.itemSize >= 4 ? col.getW(i) : 1) : uv1.getX(i);
    const rc = lookTexel(look, row, Math.min(N_REGIONS - 1, Math.max(0, region)));
    out.COL.push(rc[0] * wear, rc[1] * wear, rc[2] * wear);
    out.HAIR.push(hair[0], hair[1], hair[2]);
    const u2x = uv2 ? uv2.getX(i) : 0, u2y = uv2 ? uv2.getY(i) : 0;
    out.UV2.push(u2x, u2y);
    // crowd.ts faceNodes
    if (FACE) {
      const [x0, y0, w, h] = FACE.rect;
      const half = 0.5 / (FACE.px[1] / FACE.variants);
      const tx = (u2x - x0) / w;
      const ty = Math.min(1 - half, Math.max(half, (u2y - (1 - y0 - h)) / h));
      out.FACEUV.push(tx, (tile + ty) / FACE.variants);
    } else out.FACEUV.push(0, 0);
    // crowd.ts skinNodes
    const sh = 0.5 / SKIN.albedoPx[0];
    out.SKINUV.push(u2x, (tile + Math.min(1 - sh, Math.max(sh, u2y))) / SKIN.tiles);
    out.REST.push(...rest);
    out.RESTN.push(...n);
    const headOn = FACE_REGIONS.includes(region) ? 1 : 0;
    const frac = u0x * N_REGIONS - Math.floor(u0x * N_REGIONS);
    const flag = frac > 0.625 ? 1 : 0;
    const eye = region === EYES ? 1 : 0;
    const atlasW = (AK.piece[piece] ?? 0) * (AK.region[region] ?? 0);
    const kind = (DK.piece[piece] ?? 0) * (DK.region[region] ?? 0);
    const woven = Math.min(1, Math.max(0, 1 - Math.abs(kind - 1)));
    const canvas = Math.min(1, Math.max(0, kind - 1));
    out.S.push(headOn, flag, eye, atlasW, woven, canvas, relief, weather, near ? 1 : 0, u0y);
    return j;
  };
  const idx = g.getIndex();
  const triIdx = tris;
  for (let t = 0; t < triIdx.length; t += 3) {
    const a = idx ? idx.getX(triIdx[t]) : triIdx[t];
    const b = idx ? idx.getX(triIdx[t + 1]) : triIdx[t + 1];
    const c = idx ? idx.getX(triIdx[t + 2]) : triIdx[t + 2];
    const pa = Math.round(uv1.getY(a)), pb = Math.round(uv1.getY(b)), pc = Math.round(uv1.getY(c));
    if (shownOf(pa) < 0.5 || shownOf(pb) < 0.5 || shownOf(pc) < 0.5) continue;
    const A_ = vert(a), B_ = vert(b), C_ = vert(c);
    if (flip) out.IDX.push(A_, C_, B_);
    else out.IDX.push(A_, B_, C_);
    nt++;
  }
  return { tris: nt, verts: map.size };
}

function packMen(o: MenOut) {
  const f = (b: Buf) => b64(new Float32Array(b.f));
  return { nv: o.nv, nt: o.IDX.length / 3, P: f(o.P), N: f(o.N), COL: f(o.COL), HAIR: f(o.HAIR), UV2: f(o.UV2), FACEUV: f(o.FACEUV), SKINUV: f(o.SKINUV), REST: f(o.REST), RESTN: f(o.RESTN), S: f(o.S), IDX: b64(new Uint32Array(o.IDX)) };
}

// ---- generic meshes ---------------------------------------------------------------------------------------------
const C = new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1);
const Ci = C.clone().invert();
function matB(m: A): number[] {
  const M = new THREE.Matrix4().fromArray(m.elements);
  return C.clone().multiply(M).multiply(Ci).toArray();
}

interface GeoOut { pos: string; nrm: string | null; uv: string | null; idx: string; material: string; color: number[]; roughness: number | null; metalness: number | null; map: boolean; name: string }

function main(opts: { skipNames?: string[] } = {}) {
  const W = (window as A).__hpWorld;
  if (!W) throw new Error("no window.__hpWorld");
  const crowd = W.crowd;
  const look: Float32Array = crowd.lookData;
  const scene = W.scene;
  scene.updateMatrixWorld(true);
  const near = newMen(), far = newMen();
  const menLog: A[] = [];
  const tmpM = new THREE.Matrix4(), tmpM2 = new THREE.Matrix4(), v = new THREE.Vector3(), nv3 = new THREE.Vector3();
  // ---- near men (crowd.whoNear, filled with ?diag=who: the near men drawn this frame)
  for (const { id, body, man } of crowd.whoNear as A[]) {
    man.root.updateMatrixWorld(true);
    const row = man.lookRow.value;
    const det = new THREE.Matrix4().fromArray(man.root.matrixWorld.elements).determinant();
    for (const { mesh } of man.meshes as A[]) {
      if (!mesh.visible) continue;
      const g = mesh.geometry;
      mesh.skeleton.update();
      const bones = mesh.skeleton.bones, inv = mesh.skeleton.boneInverses;
      const bind = new THREE.Matrix4().fromArray(mesh.bindMatrix.elements);
      // per-bone world skinning matrix: bone.matrixWorld x boneInverse x bindMatrix (the final world position;
      // SkinnedMesh's bindMatrixInverse and the mesh's matrixWorld cancel in attached mode)
      const SM = bones.map((b: A, k: number) => new THREE.Matrix4().fromArray(b.matrixWorld.elements).multiply(tmpM.fromArray(inv[k].elements)).multiply(bind));
      const si = g.getAttribute("skinIndex"), sw = g.getAttribute("skinWeight");
      const pose = (i: number, p: number[], n: number[]): [number[], number[]] => {
        const P = [0, 0, 0], Nn = [0, 0, 0];
        for (let k = 0; k < 4; k++) {
          const w = sw.getComponent(i, k);
          if (!w) continue;
          const M = SM[si.getComponent(i, k)];
          v.set(p[0], p[1], p[2]).applyMatrix4(M);
          nv3.set(n[0], n[1], n[2]);
          const e = M.elements;
          const nx = e[0] * nv3.x + e[4] * nv3.y + e[8] * nv3.z, ny = e[1] * nv3.x + e[5] * nv3.y + e[9] * nv3.z, nz = e[2] * nv3.x + e[6] * nv3.y + e[10] * nv3.z;
          P[0] += v.x * w; P[1] += v.y * w; P[2] += v.z * w;
          Nn[0] += nx * w; Nn[1] += ny * w; Nn[2] += nz * w;
        }
        return [P, Nn];
      };
      const cf = mesh.userData.capFrame as A[] | undefined;
      const cap = cf && mesh.userData.capPiece >= 0 ? { piece: mesh.userData.capPiece, c: [cf[0].x, cf[0].y, cf[0].z, cf[0].w], n: [cf[1].x, cf[1].y, cf[1].z, cf[1].w], f: [cf[2].x, cf[2].y, cf[2].z, cf[2].w], t: cf[3] as number } : null;
      const idx = g.getIndex();
      const n = idx ? idx.count : g.getAttribute("position").count;
      const tris = new Uint32Array(n);
      for (let t = 0; t < n; t++) tris[t] = t;
      // near: geometry is the worn subset (wornGeometry); the shader's hidePieces is a no-op on it but kept
      const r = addMan(near, g, tris, look, row, true, 0, cap, pose, det < 0, (pc) => lookTexel(look, row, N_REGIONS + pc)[0]);
      menLog.push({ id, body, near: true, row, mirrored: det < 0, mesh: mesh.name, ...r });
    }
  }
  // ---- far men (InstancedMesh per body and side; bone rows blended per crowd.ts FarCrowdMaterial)
  for (const [bid, body] of Object.entries(crowd.bodies as Record<string, A>)) {
    const Wd = body.width as number;
    const bonesH: Uint16Array = body.bonesH;
    const texel = (x: number, y: number) => {
      const o = (y * Wd + x) * 4;
      return [HALF[bonesH[o]], HALF[bonesH[o + 1]], HALF[bonesH[o + 2]], HALF[bonesH[o + 3]]];
    };
    for (const fs of body.far as A[]) {
      const mesh = fs.mesh;
      if (!mesh.visible || mesh.count === 0) continue;
      const g = mesh.geometry;
      const mat = mesh.material;
      const capU = (mat.capU as A[]).map((u: A) => ({ piece: u.piece.value as number, c: [u.c.value.x, u.c.value.y, u.c.value.z, u.c.value.w], n: [u.n.value.x, u.n.value.y, u.n.value.z, u.n.value.w], f: [u.f.value.x, u.f.value.y, u.f.value.z, u.f.value.w], t: u.t.value as number }));
      const si = g.getAttribute("skinIndex"), sw = g.getAttribute("skinWeight");
      const mw = new THREE.Matrix4().fromArray(mesh.matrixWorld.elements);
      const idx = g.getIndex();
      const nIdx = idx ? idx.count : g.getAttribute("position").count;
      const tris = new Uint32Array(nIdx);
      for (let t = 0; t < nIdx; t++) tris[t] = t;
      const anim = fs.anim.array as Float32Array;
      for (let inst = 0; inst < mesh.count; inst++) {
        const rA = Math.round(anim[inst * 4]), rB = Math.round(anim[inst * 4 + 1]), bl = anim[inst * 4 + 2], row = Math.round(anim[inst * 4 + 3]);
        mesh.getMatrixAt(inst, tmpM2);
        const IM = new THREE.Matrix4().multiplyMatrices(mw, new THREE.Matrix4().fromArray(tmpM2.elements));
        const det = IM.determinant();
        const rowCache = new Map<number, number[][]>();
        const rows = (j: number) => {
          let r = rowCache.get(j);
          if (!r) {
            r = [0, 1, 2].map((k) => {
              const a = texel(j * 3 + k, rA), b = texel(j * 3 + k, rB);
              return [0, 1, 2, 3].map((q) => a[q] + (b[q] - a[q]) * bl);
            });
            rowCache.set(j, r);
          }
          return r;
        };
        const pose = (i: number, p: number[], n: number[]): [number[], number[]] => {
          const P = [0, 0, 0], Nn = [0, 0, 0];
          for (let k = 0; k < 4; k++) {
            const w = sw.getComponent(i, k);
            if (k > 0 && !(w > 0)) continue;
            const [r0, r1, r2] = rows(si.getComponent(i, k));
            const p4 = [p[0], p[1], p[2], 1];
            P[0] += (r0[0] * p4[0] + r0[1] * p4[1] + r0[2] * p4[2] + r0[3]) * w;
            P[1] += (r1[0] * p4[0] + r1[1] * p4[1] + r1[2] * p4[2] + r1[3]) * w;
            P[2] += (r2[0] * p4[0] + r2[1] * p4[1] + r2[2] * p4[2] + r2[3]) * w;
            Nn[0] += (r0[0] * n[0] + r0[1] * n[1] + r0[2] * n[2]) * w;
            Nn[1] += (r1[0] * n[0] + r1[1] * n[1] + r1[2] * n[2]) * w;
            Nn[2] += (r2[0] * n[0] + r2[1] * n[1] + r2[2] * n[2]) * w;
          }
          v.set(P[0], P[1], P[2]).applyMatrix4(IM);
          const e = IM.elements;
          const nx = e[0] * Nn[0] + e[4] * Nn[1] + e[8] * Nn[2], ny = e[1] * Nn[0] + e[5] * Nn[1] + e[9] * Nn[2], nz = e[2] * Nn[0] + e[6] * Nn[1] + e[10] * Nn[2];
          return [[v.x, v.y, v.z], [nx, ny, nz]];
        };
        // the man's worn flat cap (one at most): the set's frame for that piece
        let cap: A = null;
        for (const u of capU) if (u.piece >= 0 && lookTexel(look, row, N_REGIONS + u.piece)[0] >= 0.5) cap = u;
        // the mirrored set's geometry already has its winding reversed (crowd.ts farGeometry): flip only otherwise
        const flipped = det < 0 && !String(g.name).endsWith(".mirrored");
        const r = addMan(far, g, tris, look, row, false, CAP_SHAPE.wsFarMin, cap, pose, flipped, (pc) => lookTexel(look, row, N_REGIONS + pc)[0]);
        menLog.push({ body: bid, near: false, row, mirrored: det < 0, rA, rB, bl, ...r });
      }
    }
  }
  // ---- generic meshes: flow root, tools in hands
  const geos: Record<string, GeoOut> = {};
  const insts: { geo: string; m: number[]; root: string }[] = [];
  const skipped: Record<string, number> = {};
  const skip = (o: A) => /shadow|pick|standin|contact|dbg|warm|proxy/i.test(o.name ?? "") || (opts.skipNames ?? []).some((s) => (o.name ?? "").includes(s));
  const geoKey = (o: A, g: A, mat: A) => {
    const key = `${g.uuid}|${mat.uuid}`;
    if (!geos[key]) {
      const p = g.getAttribute("position"), n = g.getAttribute("normal"), u = g.getAttribute("uv");
      const P = new Float32Array(p.count * 3), Nn = n ? new Float32Array(n.count * 3) : null, U = u ? new Float32Array(u.count * 2) : null;
      for (let i = 0; i < p.count; i++) {
        const q = toB([p.getX(i), p.getY(i), p.getZ(i)]);
        P.set(q, i * 3);
        if (Nn) Nn.set(toB([n.getX(i), n.getY(i), n.getZ(i)]), i * 3);
        if (U) U.set([u.getX(i), u.getY(i)], i * 2);
      }
      const ix = g.getIndex();
      let I: Uint32Array;
      const grp = g.groups && g.groups.length ? g.groups : null;
      if (ix) I = Uint32Array.from(ix.array as ArrayLike<number>);
      else I = Uint32Array.from({ length: p.count }, (_, i) => i);
      if (grp && Array.isArray(o.material)) {
        // multi-material: the caller passes one material; keep the group's range
        const gi = o.material.indexOf(mat);
        const gr = grp.find((x: A) => x.materialIndex === gi);
        if (gr) I = I.slice(gr.start, gr.start + gr.count);
      }
      const col = mat.color ? [mat.color.r, mat.color.g, mat.color.b] : [0.5, 0.5, 0.5];
      geos[key] = { pos: b64(P), nrm: Nn ? b64(Nn) : null, uv: U ? b64(U) : null, idx: b64(I), material: mat.name || "", color: col, roughness: mat.roughness ?? null, metalness: mat.metalness ?? null, map: !!mat.map, name: o.name ?? "" };
    }
    return key;
  };
  const visibleChain = (o: A) => {
    for (let x = o; x; x = x.parent) if (!x.visible) return false;
    return true;
  };
  const walk = (root: A, rootName: string, filter: (o: A) => boolean) => {
    root.traverse((o: A) => {
      if (!o.isMesh || !visibleChain(o)) return;
      if (!filter(o)) return;
      if (skip(o)) {
        skipped[o.name] = (skipped[o.name] ?? 0) + 1;
        return;
      }
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const mat of mats) {
        if (!mat || mat.visible === false) continue;
        const key = geoKey(o, o.geometry, mat);
        if (o.isInstancedMesh) {
          for (let i = 0; i < o.count; i++) {
            o.getMatrixAt(i, tmpM2);
            const M = new THREE.Matrix4().fromArray(o.matrixWorld.elements).multiply(new THREE.Matrix4().fromArray(tmpM2.elements));
            insts.push({ geo: key, m: matB(M), root: rootName });
          }
        } else insts.push({ geo: key, m: matB(o.matrixWorld), root: rootName });
      }
    });
  };
  const roots = W.roots;
  walk(roots.flow, "flow", () => true);
  // tools in the hands: everything in the crowd group that is neither a man's body (skinned) nor a far body set
  walk(crowd.group, "crowd", (o: A) => !o.isSkinnedMesh && !o.userData?.crowdFar);
  // the magneto line as the runtime places it (mach root without the background layer `bg.*` and the dressing
  // `dress.*` / mach.dressing, which the Blender scene places from the same files): replaces Blender's render_line
  // copy, which differs from the runtime at R004 (drive end, spoked wheel)
  const inBgOrDress = (o: A) => {
    for (let x = o; x && x !== roots.mach; x = x.parent) if (/^(bg\.|dress\.|mach\.dressing)/.test(x.name ?? "")) return true;
    return false;
  };
  walk(roots.mach, "mach", (o: A) => !inBgOrDress(o));
  // inventory of the other roots (not exported: they are in the Blender scene), for the record
  const inv: Record<string, Record<string, number>> = {};
  for (const k of Object.keys(roots)) {
    const m: Record<string, number> = {};
    roots[k].traverse((o: A) => {
      if (!o.isMesh || !visibleChain(o)) return;
      const nm = (o.name || o.type).replace(/[#.]\d+$/, "");
      m[nm] = (m[nm] ?? 0) + (o.isInstancedMesh ? o.count : 1);
    });
    inv[k] = m;
  }
  return { men: { near: packMen(near), far: packMen(far), log: menLog }, geos, insts, skipped, inventory: inv };
}

(window as A).__ceilDump = main;
