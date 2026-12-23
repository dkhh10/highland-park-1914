/**
 * Raw kit arrays (build/hall/kit) to assets/stage/hall/kit.glb: one node per part and LOD
 * ("column_a.L0"), world axes (+Y up), quantised, Meshopt-compressed.
 *   POSITION, NORMAL, TEXCOORD_0 (metres), TEXCOORD_1 (light map, masonry), COLOR_0 (tint, layer/255), _MASK
 * Run: npx tsx world/blender/stage/hall/pack.ts
 */
import { Document, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { prune, quantize, reorder } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const kit = JSON.parse(readFileSync(join(root, 'build/hall/kit/kit.json'), 'utf8')) as Record<string, { cls: string; lods: { verts: number; tris: number; off: number }[] }>;
const raw = readFileSync(join(root, 'build/hall/kit/kit.bin'));
const doc = new Document();
const buf = doc.createBuffer();
const scene = doc.createScene('hall_kit');
const S = 18;
await MeshoptSimplifier.ready;
/** Stock with hundreds of loose pieces gets one more step by simplifying: [from LOD, share of its triangles]. */
const STEPS: Record<string, { from: [number, number][]; dist: number[] }> = {};
for (const k of ['rack_bins0', 'rack_bins1', 'rack_bins2']) STEPS[k] = { from: [[0, 1], [1, 1], [1, 0.45], [1, 0.22]], dist: [3.4, 15, 32, 95] };
for (const k of ['crates0', 'crates1']) STEPS[k] = { from: [[0, 1], [1, 1], [1, 0.4], [1, 0.18]], dist: [6, 18, 36, 80] };
for (const k of ['shelf0', 'shelf1']) STEPS[k] = { from: [[0, 1], [1, 1], [1, 0.45], [1, 0.15], [1, 0.07]], dist: [4.5, 9, 18, 34, 80] };
for (const k of ['coats0', 'coats1', 'coats2']) STEPS[k] = { from: [[0, 1], [1, 1], [1, 0.4]], dist: [5, 16, 60] };
for (const k of ['wheel_row0', 'wheel_row1']) STEPS[k] = { from: [[0, 1], [1, 1], [2, 1], [2, 0.35]], dist: [6, 15, 34, 95] };
for (const k of ['sill_junk0', 'sill_junk1', 'sill_junk2', 'sill_junk3']) STEPS[k] = { from: [[0, 1], [1, 1], [1, 0.3]], dist: [6, 16, 45] };
for (const k of ['foot0', 'foot1', 'foot2', 'foot3', 'foot4']) STEPS[k] = { from: [[0, 1], [1, 1], [1, 0.35]], dist: [6, 16, 45] };
// small things on the floor: the full piece only where the visitor stands on it
for (let i = 0; i < 6; i++) STEPS[`litter${i}`] = { from: [[0, 1], [0, 0.3]], dist: [3.4, 9] };
for (const k of ['spill0', 'spill1', 'sweep0', 'sweep1', 'waste0', 'waste1']) STEPS[k] = { from: [[0, 1], [0, 0.28], [1, 1]], dist: [3.4, 9, 24] };
/** Switch distances (m) that are shorter than the ones the kit asks for: at these the eye does not find the change. */
const NEAR: Record<string, number[]> = { east_bay: [24, 400], column_a: [18, 46, 400], column_b: [18, 46, 400], sash_closed: [13, 400], east_pier: [20, 400], west_pier: [20, 400], boxcar0: [30, 75, 400], boxcar1: [30, 75, 400] };
STEPS.lamp = STEPS.lamp_high = { from: [[0, 1], [1, 1], [1, 0.3]], dist: [8, 20, 70] };
const outLods: Record<string, number[]> = {};
for (const [name, p] of Object.entries(kit)) {
  const from = STEPS[name]?.from ?? p.lods.map((_, i) => [i, 1] as [number, number]); outLods[name] = [];
  from.forEach(([src, share], i) => {
    const l = p.lods[src];
    const v = new Float32Array(raw.buffer.slice(raw.byteOffset + l.off, raw.byteOffset + l.off + l.verts * S * 4));
    let f = new Uint32Array(raw.buffer.slice(raw.byteOffset + l.off + l.verts * S * 4, raw.byteOffset + l.off + l.verts * S * 4 + l.tris * 12));
    const n = l.verts;
    if (share < 1) {
      const xyz = new Float32Array(n * 3); for (let k = 0; k < n; k++) xyz.set([v[k * S], v[k * S + 1], v[k * S + 2]], k * 3);
      f = new Uint32Array(MeshoptSimplifier.simplify(f, xyz, 3, Math.floor(l.tris * share) * 3, 1, ['Prune'])[0]);
      if (f.length < 24 * 3) f = new Uint32Array(MeshoptSimplifier.simplifySloppy(new Uint32Array(raw.buffer.slice(raw.byteOffset + l.off + l.verts * S * 4, raw.byteOffset + l.off + l.verts * S * 4 + l.tris * 12)), xyz, 3, null, Math.floor(l.tris * share) * 3, 1)[0]); // all pieces were small: merge them instead
      if (f.length < 24) throw new Error(`${name}: nothing left at share ${share}`);
    }
    outLods[name].push(f.length / 3);
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), lm = new Uint16Array(n * 2), col = new Uint16Array(n * 4), mask = new Uint8Array(n * 4);
    const q16 = (x: number) => Math.max(0, Math.min(65535, Math.round(x * 65535)));
    for (let k = 0; k < n; k++) {
      const o = k * S;
      pos.set([v[o], v[o + 2], -v[o + 1]], k * 3);
      nor.set([v[o + 3], v[o + 5], -v[o + 4]], k * 3);
      uv.set([v[o + 6], v[o + 7]], k * 2);
      lm.set([q16(v[o + 8]), q16(v[o + 9])], k * 2);
      // tint up to 2: stored halved
      col.set([q16(v[o + 10] / 2), q16(v[o + 11] / 2), q16(v[o + 12] / 2), q16(v[o + 13] / 255)], k * 4);
      mask.set([0, 1, 2, 3].map((j) => Math.max(0, Math.min(255, Math.round(v[o + 14 + j] * 255)))), k * 4);
    }
    const acc = (a: Float32Array | Uint16Array | Uint8Array | Uint32Array, t: 'VEC2' | 'VEC3' | 'VEC4' | 'SCALAR', norm = false) => doc.createAccessor().setArray(a as never).setType(t).setNormalized(norm).setBuffer(buf);
    const prim = doc.createPrimitive().setIndices(acc(n < 65535 ? new Uint16Array(f) : f, 'SCALAR')).setAttribute('POSITION', acc(pos, 'VEC3')).setAttribute('NORMAL', acc(nor, 'VEC3'))
      .setAttribute('TEXCOORD_0', acc(uv, 'VEC2')).setAttribute('COLOR_0', acc(col, 'VEC4', true)).setAttribute('_MASK', acc(mask, 'VEC4', true));
    if (p.cls === 'masonry' || p.cls === 'floor') prim.setAttribute('TEXCOORD_1', acc(lm, 'VEC2', true));
    scene.addChild(doc.createNode(`${name}.L${i}`).setMesh(doc.createMesh(`${name}.L${i}`).addPrimitive(prim)));
  });
}
await MeshoptEncoder.ready;
await doc.transform(prune({ keepAttributes: true, keepLeaves: true }), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 10, pattern: /^(POSITION|NORMAL)$/ }));
doc.createExtension(KHRMeshQuantization).setRequired(true);
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
const out = join(root, 'assets/stage/hall/kit.glb');
await new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder }).write(out, doc);
console.log(`${out} ${(statSync(out).size / 1e6).toFixed(2)} MB`);
const meta = Object.fromEntries(Object.entries(kit as Record<string, any>).map(([k, p]) => [k, { cls: p.cls, dist: STEPS[k]?.dist ?? NEAR[k] ?? p.dist, shadow: p.shadow, lods: outLods[k] }]));
writeFileSync(join(root, 'assets/stage/hall/parts.json'), JSON.stringify(meta));
