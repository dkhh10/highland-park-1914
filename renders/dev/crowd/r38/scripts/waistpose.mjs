// crowd r38 diagnosis (CPU, no Blender): do the trousers come out through shirt_long at the waist in one clip?
// The diag_waist.py test on the SHIPPED glb (lod0): trouser vertices of the top 10 cm band that the shirt covers at
// rest (a shirt point within 1 cm across lies >= 1 mm outside them along the shirt's face normal) are skinned with
// the glb's own clip (linear keys, no stance variation); OUT when the vertex stands > 2 mm outside the shirt over it.
// node renders/dev/crowd/r38/scripts/waistpose.mjs <glb> <clip> [t ...]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import * as THREE from 'three';
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const [file, clipName, ...tArg] = process.argv.slice(2);
const doc = await io.read(file);
const root = doc.getRoot();
const mesh = root.listMeshes()[Number(process.env.MESH ?? 0)], prim = mesh.listPrimitives()[0];
const skin = root.listSkins()[0];
const joints = skin.listJoints();
const ibm = skin.getInverseBindMatrices().getArray();
const pos = prim.getAttribute('POSITION'), J0 = prim.getAttribute('JOINTS_0'), W0 = prim.getAttribute('WEIGHTS_0'), U1 = prim.getAttribute('TEXCOORD_1');
const idx = prim.getIndices().getArray();
const nV = pos.getCount();
const P = new Float32Array(nV * 3), piece = new Int32Array(nV);
for (let i = 0; i < nV; i++) { const p = pos.getElement(i, []); P.set(p, i * 3); piece[i] = Math.round(U1.getElement(i, [])[1]); }
const PC = { shirt_long: 2, trousers: 15 };
const nodes = root.listNodes();
const parent = new Map();
for (const n of nodes) for (const c of n.listChildren()) parent.set(c, n);
const anim = root.listAnimations().find((a) => a.getName() === clipName);
if (!anim) throw new Error('no clip ' + clipName);
let dur = 0;
for (const ch of anim.listChannels()) dur = Math.max(dur, ch.getSampler().getInput().getMax([])[0]);
function sample(ch, t) {
  const s = ch.getSampler(), inp = s.getInput().getArray(), out = s.getOutput().getArray();
  const k = ch.getTargetPath() === 'rotation' ? 4 : 3;
  let i = 0;
  while (i < inp.length - 2 && inp[i + 1] < t) i++;
  const a = Math.min(1, Math.max(0, (t - inp[i]) / Math.max(1e-9, inp[i + 1] - inp[i])));
  const A = Array.from(out.slice(i * k, i * k + k)), B = Array.from(out.slice((i + 1) * k, (i + 1) * k + k));
  if (k === 4) { const q = new THREE.Quaternion(...A).slerp(new THREE.Quaternion(...B), a); return [q.x, q.y, q.z, q.w]; }
  return A.map((x, j) => x + (B[j] - x) * a);
}
function pose(t) {
  const local = new Map();
  for (const n of nodes) local.set(n, { t: n.getTranslation().slice(), r: n.getRotation().slice(), s: n.getScale().slice() });
  if (t !== null) for (const ch of anim.listChannels()) {
    const L = local.get(ch.getTargetNode()); const v = sample(ch, t);
    L[{ translation: 't', rotation: 'r', scale: 's' }[ch.getTargetPath()]] = v;
  }
  const world = new Map();
  const W = (n) => {
    if (world.has(n)) return world.get(n);
    const L = local.get(n);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...L.t), new THREE.Quaternion(...L.r), new THREE.Vector3(...L.s));
    const p = parent.get(n); if (p) m.premultiply(W(p));
    world.set(n, m); return m;
  };
  if (process.env.STANCE && t !== null) {
    // the spine subtree turned about the spine joint (stanceVary.ts step 1, GLTF_AXES: L +x, U +y, F +z): flex, side, twist (deg)
    const [fl, sd, tw] = process.env.STANCE.split(',').map((x) => (Number(x) * Math.PI) / 180);
    const sp = nodes.find((n) => n.getName().endsWith('/spine'));
    const p = new THREE.Vector3().setFromMatrixPosition(W(sp));
    const R = new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(1, 0, 0), fl).multiply(new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(0, 0, 1), sd)).multiply(new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(0, 1, 0), tw));
    const X_ = new THREE.Matrix4().makeTranslation(p.x, p.y, p.z).multiply(R).multiply(new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z));
    const sub = new Set([sp]); let grow = true;
    while (grow) { grow = false; for (const n of nodes) if (!sub.has(n) && parent.get(n) && sub.has(parent.get(n))) { sub.add(n); grow = true; } }
    for (const n of sub) world.get(n) ?? W(n);
    for (const n of sub) world.get(n).premultiply(X_);
  }
  const M = joints.map((j, k) => W(j).clone().multiply(new THREE.Matrix4().fromArray(ibm, k * 16)));
  const X = new Float32Array(nV * 3), v = new THREE.Vector3(), acc = new THREE.Vector3(), tmp = new THREE.Vector3();
  for (let i = 0; i < nV; i++) {
    const jj = J0.getElement(i, []), ww = W0.getElement(i, []);
    acc.set(0, 0, 0); v.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
    for (let k = 0; k < 4; k++) if (ww[k] > 0) acc.addScaledVector(tmp.copy(v).applyMatrix4(M[jj[k]]), ww[k]);
    X.set([acc.x, acc.y, acc.z], i * 3);
  }
  return X;
}
const shirtF = [], trV = [];
for (let i = 0; i < idx.length; i += 3) if ([0, 1, 2].every((k) => piece[idx[i + k]] === PC.shirt_long)) shirtF.push([idx[i], idx[i + 1], idx[i + 2]]);
let top = -1e9; for (let i = 0; i < nV; i++) if (piece[i] === PC.trousers) top = Math.max(top, P[i * 3 + 1]);
for (let i = 0; i < nV; i++) if (piece[i] === PC.trousers && P[i * 3 + 1] > top - 0.10) trV.push(i);
const tri = new THREE.Triangle(), q = new THREE.Vector3(), n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), v = new THREE.Vector3();
function over(X, i) { // nearest shirt point: (height of the vertex over the shirt along the shirt normal, tangential distance)
  v.set(X[i * 3], X[i * 3 + 1], X[i * 3 + 2]);
  let best = 1e9, h = 0, tan = 0;
  for (const f of shirtF) {
    a.fromArray(X, f[0] * 3); b.fromArray(X, f[1] * 3); c.fromArray(X, f[2] * 3);
    if (Math.abs(a.y - v.y) > 0.08) continue;
    tri.set(a, b, c); tri.closestPointToPoint(v, q);
    const d = q.distanceTo(v);
    if (d < best) { best = d; tri.getNormal(n); const dv = v.clone().sub(q); h = dv.dot(n); tan = dv.sub(n.clone().multiplyScalar(h)).length(); }
  }
  return best > 0.06 ? null : [h, tan];
}
const X0 = pose(null);
const cov = trV.filter((i) => { const r = over(X0, i); return r && r[1] < 0.01 && r[0] <= -0.001; });
let cz = 0; for (const i of trV) cz += P[i * 3 + 2]; cz /= trV.length;
const ts = tArg.length ? tArg.map(Number) : Array.from({ length: 9 }, (_, k) => (k * dur) / 8);
console.log(`${file.split('/').pop()} ${clipName} (${dur.toFixed(2)} s): trouser band ${trV.length} vertices, covered by shirt_long at rest ${cov.length}; shirt faces ${shirtF.length}`);
for (const t of ts) {
  const X = pose(Math.min(t, dur - 1e-4));
  const outs = cov.map((i) => [i, over(X, i)]).filter(([, r]) => r && r[1] < 0.01 && r[0] > 0.002);
  const front = outs.filter(([i]) => P[i * 3 + 2] > cz).length;
  const mx = outs.reduce((m, [, r]) => Math.max(m, r[0]), 0);
  console.log(`  t ${t.toFixed(3)}: OUT ${outs.length} (front ${front}, back ${outs.length - front}), most ${(1000 * mx).toFixed(1)} mm`);
}

if (process.env.RASTER) {
  const { writeFileSync } = await import('node:fs');
  const show = { 0: [200, 150, 130], 2: [215, 215, 210], 15: [60, 45, 35], 14: [10, 10, 10], 8: [90, 90, 90] };
  const t = Number(process.env.RASTER_T ?? 4.867);
  const X = pose(Math.min(t, dur - 1e-4));
  const Wd = 400, Hd = 400;
  const views = (process.env.RASTER_YAW ?? '0,45,90,180').split(',').map(Number);
  // bounds of the waist area (rest trouser top +- 25 cm)
  const out = Buffer.alloc(Wd * views.length * Hd * 3, 255);
  views.forEach((yawDeg, vi) => {
    const yaw = (yawDeg * Math.PI) / 180, cy = Math.cos(yaw), sy = Math.sin(yaw);
    const zb = new Float32Array(Wd * Hd).fill(-1e9);
    const proj = (i) => { const x = X[i * 3], y = X[i * 3 + 1], z = X[i * 3 + 2]; const u = x * cy + z * sy, d = -x * sy + z * cy; const Y0 = Number(process.env.RASTER_Y0 ?? 0.30), SPAN = Number(process.env.RASTER_SPAN ?? 0.60); return [(u + SPAN / 2) / SPAN * Wd, (top + Y0 - y) / SPAN * Hd, d]; };
    for (let f = 0; f < idx.length; f += 3) {
      const ia = idx[f], ib = idx[f + 1], ic = idx[f + 2];
      const pc = piece[ia]; if (!(pc in show) || piece[ib] !== pc || piece[ic] !== pc) continue;
      const A = proj(ia), B = proj(ib), C = proj(ic);
      const area = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
      if (Math.abs(area) < 1e-9) continue;
      // flat shade by facing
      const e1 = [X[ib*3]-X[ia*3], X[ib*3+1]-X[ia*3+1], X[ib*3+2]-X[ia*3+2]], e2 = [X[ic*3]-X[ia*3], X[ic*3+1]-X[ia*3+1], X[ic*3+2]-X[ia*3+2]];
      const nrm = [e1[1]*e2[2]-e1[2]*e2[1], e1[2]*e2[0]-e1[0]*e2[2], e1[0]*e2[1]-e1[1]*e2[0]]; const nl = Math.hypot(...nrm) || 1;
      const nd = (-nrm[0] * sy + nrm[2] * cy) / nl; const sh = 0.45 + 0.55 * Math.abs(nd);
      const col = show[pc].map((c) => Math.round(c * sh));
      const x0 = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0]))), x1 = Math.min(Wd - 1, Math.ceil(Math.max(A[0], B[0], C[0])));
      const y0 = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1]))), y1 = Math.min(Hd - 1, Math.ceil(Math.max(A[1], B[1], C[1])));
      for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) {
        const w0 = ((B[0] - px) * (C[1] - py) - (B[1] - py) * (C[0] - px)) / area, w1 = ((C[0] - px) * (A[1] - py) - (C[1] - py) * (A[0] - px)) / area, w2 = 1 - w0 - w1;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const d = w0 * A[2] + w1 * B[2] + w2 * C[2];
        if (d > zb[py * Wd + px]) { zb[py * Wd + px] = d; const o = (py * Wd * views.length + vi * Wd + px) * 3; out[o] = col[0]; out[o + 1] = col[1]; out[o + 2] = col[2]; }
      }
    }
  });
  writeFileSync(process.env.RASTER, Buffer.concat([Buffer.from(`P6 ${Wd * views.length} ${Hd} 255\n`), out]));
  console.log('raster', process.env.RASTER, 't', t, 'views', views.join(','));
}
