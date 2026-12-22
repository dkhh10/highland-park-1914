/**
 * Raw kit arrays (build/hall/kit) to assets/stage/hall/kit.glb: one node per part and LOD
 * ("column_a.L0"), world axes (+Y up), quantised, Meshopt-compressed.
 *   POSITION, NORMAL, TEXCOORD_0 (metres), TEXCOORD_1 (light map, masonry), COLOR_0 (tint, layer/255), _MASK
 * Run: npx tsx world/blender/stage/hall/pack.ts
 */
import { Document, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { prune, quantize, reorder } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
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
for (const [name, p] of Object.entries(kit)) {
  p.lods.forEach((l, i) => {
    const v = new Float32Array(raw.buffer.slice(raw.byteOffset + l.off, raw.byteOffset + l.off + l.verts * S * 4));
    const f = new Uint32Array(raw.buffer.slice(raw.byteOffset + l.off + l.verts * S * 4, raw.byteOffset + l.off + l.verts * S * 4 + l.tris * 12));
    const n = l.verts;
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
const meta = Object.fromEntries(Object.entries(kit as Record<string, any>).map(([k, p]) => [k, { cls: p.cls, dist: p.dist, shadow: p.shadow, spin: p.spin, run: p.run, lods: p.lods.map((l: any) => l.tris) }]));
writeFileSync(join(root, 'assets/stage/hall/parts.json'), JSON.stringify(meta));
