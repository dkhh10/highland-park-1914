// Environment pass sawtooth-lod: first-hit material per pixel of env.shop.sawtooth_tile instances only
// (no other asset occludes), CPU ray cast against the shipped glb (meshopt decoded, node transforms
// applied) placed by expandEnvInstances + instanceMatrix, single-sided except mat.env.glass_wired.
// LOD per instance: 'fixed' L, or 'tier' = high-tier bands (lod1 >= 18 m, lod2 >= 45 m) by distance to
// the tile centre; instances beyond 240 m (high-tier maxM) are skipped in both modes.
//   npx tsx renders/dev/env/sawtooth_lod/scripts/glazing_rays.ts <glb> <width> <R004|W02|X> <out.json|""> fixed|tier [L]
//   POSE=X,Y,Z,tX,tY,tZ,hfov (plant ft) overrides the camera. Run from the repository root.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import * as THREE from 'three';
import { readFileSync, writeFileSync } from 'node:fs';
import { loadPlant } from '../../../../../world/src/layout';
import { expandEnvInstances } from '../../../../../world/src/instances';
import { instanceMatrix } from '../../../../../world/src/envPlace';
import { plantToWorld } from '../../../../../world/src/frame';
await MeshoptDecoder.ready;
const glb = process.argv[2], W = Number(process.argv[3] ?? 640), camId = process.argv[4] ?? 'R004', outJson = process.argv[5];
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const d = await io.read(glb);
type Tri = { a: THREE.Vector3; b: THREE.Vector3; c: THREE.Vector3; m: string };
const lods: Tri[][] = [[], [], []];
for (const n of d.getRoot().listNodes()) {
  const mm = /_lod(\d)$/.exec(n.getName()); if (!mm || !n.getMesh()) continue;
  const M = new THREE.Matrix4().fromArray(n.getWorldMatrix());
  for (const p of n.getMesh()!.listPrimitives()) {
    const pos = p.getAttribute('POSITION')!, idx = p.getIndices()!; const nrm = pos.getNormalized();
    const g = (i: number) => { const e = pos.getElement(i, [0,0,0]); const s = 1; return new THREE.Vector3(e[0]*s, e[1]*s, e[2]*s).applyMatrix4(M); };
    for (let t = 0; t < idx.getCount() / 3; t++) lods[+mm[1]].push({ a: g(idx.getScalar(3*t)), b: g(idx.getScalar(3*t+1)), c: g(idx.getScalar(3*t+2)), m: p.getMaterial()!.getName() });
  }
}
// candidates: lodN + filtered lod0 steel_dark faces
{
  const g = 70 * Math.PI / 180; const n = new THREE.Vector3(0, Math.cos(g), -Math.sin(g));
  const nrmOf = (t: Tri) => new THREE.Vector3().subVectors(t.b, t.a).cross(new THREE.Vector3().subVectors(t.c, t.a)).normalize();
  const bars = lods[0].filter((t) => t.m === 'mat.env.steel_dark');
  const noBack = bars.filter((t) => { const q = nrmOf(t); return q.dot(n) < 0.9 && Math.abs(q.x) < 0.9 || (Math.abs(q.x) > 0.9 && false); });
  const sides = bars.filter((t) => { const q = nrmOf(t); return q.dot(n) < 0.9; });
  const c = process.env.CAND ?? '';
  if (c === 'l2full') lods[2] = [...lods[2], ...bars];
  if (c === 'l2nb') lods[2] = [...lods[2], ...sides.filter((t)=>{const q=nrmOf(t);return !(Math.abs(q.x)>0.9 && false);})];
  if (c === 'l1full') lods[1] = [...lods[1].filter((t) => t.m !== 'mat.env.steel_dark'), ...bars];
  if (c === 'l1nb') lods[1] = [...lods[1].filter((t) => t.m !== 'mat.env.steel_dark'), ...sides];
  if (c === 'l1roof') lods[1] = [...lods[1].filter((t) => t.m !== 'mat.env.steel_roof_light'), ...lods[0].filter((t) => t.m === 'mat.env.steel_roof_light')];
  if (c === 'l1all') lods[1] = lods[0];
  console.log('cand', c, 'tris l1/l2', lods[1].length, lods[2].length, 'bars', bars.length, 'noback', sides.length);
}
const plant = loadPlant(JSON.parse(readFileSync('world/layout/plant.json', 'utf8')));
const set = expandEnvInstances(plant) as any;
const list = set.assets['env.shop.sawtooth_tile'] as any[];
const cf = process.env.POSE ? (() => { const v = process.env.POSE!.split(',').map(Number); return { position: { X: v[0], Y: v[1], Z: v[2] }, target: { X: v[3], Y: v[4], Z: v[5] }, hfov_deg: v[6], sensorAspect: 1.5 }; })()
  : camId.startsWith('W') ? (() => { const w = JSON.parse(readFileSync('world/cameras/tour.json', 'utf8')).waypoints.find((x: any) => x.id === camId); return { position: w.position, target: w.target, hfov_deg: w.hfov_deg, sensorAspect: 16 / 9 }; })()
  : JSON.parse(readFileSync(`world/cameras/${camId}.json`, 'utf8'));
const cp = plantToWorld(cf.position), ct = plantToWorld(cf.target);
const H = Math.round(W / (cf.sensorAspect ?? 1.5));
const cam = new THREE.PerspectiveCamera(1, W / H, 0.05, 1000);
const vf = 2 * Math.atan(Math.tan((cf.hfov_deg * Math.PI) / 360) / (W / H)) * 180 / Math.PI; cam.fov = vf; cam.updateProjectionMatrix();
cam.position.set(cp.x, cp.y, cp.z); cam.lookAt(ct.x, ct.y, ct.z); cam.updateMatrixWorld();
const mode = process.argv[6] ?? 'fixed'; // 'fixed:L' or 'tier' (high-tier distance bands 18/45/240 m)
const fixed = Number(process.argv[7] ?? 0);
// per instance: tris in world + AABB
const inst: { box: THREE.Box3; tris: Tri[]; dist: number; inv: THREE.Matrix4 }[] = [];
for (const i of list) {
  const M = instanceMatrix(i);
  const c = new THREE.Vector3().setFromMatrixPosition(M);
  const ctr = new THREE.Vector3(3.048, 0, -3.048).applyMatrix4(M); // ~ tile centre
  const dist = ctr.distanceTo(cam.position);
  const L = dist >= 240 ? -1 : mode === 'tier' ? (dist >= 45 ? 2 : dist >= 18 ? 1 : 0) : fixed;
  if (L < 0) continue;
  const tris = lods[L].map((t) => ({ a: t.a.clone().applyMatrix4(M), b: t.b.clone().applyMatrix4(M), c: t.c.clone().applyMatrix4(M), m: t.m }));
  const box = new THREE.Box3(); for (const t of tris) { box.expandByPoint(t.a); box.expandByPoint(t.b); box.expandByPoint(t.c); }
  inst.push({ box, tris, dist, inv: M.clone().invert() });
}
const ray = new THREE.Ray(); const hit = new THREE.Vector3(); const tmp = new THREE.Vector3();
const counts: Record<string, number> = {}; const img: string[] = []; const loc: number[][] = [];
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const ndc = new THREE.Vector3(((x + 0.5) / W) * 2 - 1, -(((y + 0.5) / H) * 2 - 1), 0.5).unproject(cam);
  ray.origin.copy(cam.position); ray.direction.copy(ndc.sub(cam.position).normalize());
  const cand: { t: number; k: number }[] = [];
  inst.forEach((s, k) => { const p = ray.intersectBox(s.box, tmp); if (p) cand.push({ t: p.distanceTo(cam.position), k }); });
  cand.sort((a, b) => a.t - b.t);
  let best = Infinity, bm = 'none'; let bp: number[] = [];
  for (const c of cand) { if (c.t > best) break; for (const t of inst[c.k].tris) { const p = ray.intersectTriangle(t.a, t.b, t.c, t.m !== 'mat.env.glass_wired', hit); if (p) { const dd = p.distanceTo(cam.position); if (dd < best) { best = dd; bm = t.m; bp = p.clone().applyMatrix4(inst[c.k].inv).toArray().map((v) => +v.toFixed(3)); } } } }
  counts[bm] = (counts[bm] ?? 0) + 1; img.push(bm); loc.push(bp);
}
console.log(camId, mode, fixed, `${W}x${H}`, 'instances', inst.length, JSON.stringify(counts));
if (outJson) writeFileSync(outJson, JSON.stringify({ W, H, img, loc }));
console.log('cam', cam.position.toArray(), 'lod0 tri0', lods[0][0].a.toArray(), 'box0', inst[0].box.min.toArray(), inst[0].box.max.toArray(), 'nearest', Math.min(...inst.map(i=>i.dist)));
