// Environment pass 10, item 6: brightness of the John R pier fronts in a runtime render, before and
// after. The hall-facing pier-front triangles of env.wall.bay_4storey lod0 (glTF -Z, taller than 10 m,
// as build/bake14/pier_uv_ao.mts) are placed with every instance of build/assets/env/env_instances.json
// and projected with the render's verified camera pose (sidecar cameraPose; rig as world/src/cameras.ts:
// yaw about +Y, forward -Z at yaw 0). Occlusion is not traced: of the pixels inside the projected
// piers, those that changed between the two renders (>= 3/255 in a channel) are the visible pier
// pixels (the pier lightmap is the only thing that changed there); unchanged pixels are occluders
// or pier pixels whose change stays under the threshold, and are reported separately.
//   npx tsx build/env10/pier_px.mts <before.png> <after.png> <sidecar.json>
import { readFileSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import { plantToWorld, plantScaleToWorld } from '../../world/src/frame';
import { lodNodes, nodeTris } from '../../world/tools/lod_uv2';

const [fa, fb, fs, maskOut] = process.argv.slice(2);
const side = JSON.parse(readFileSync(fs, 'utf8'));
const pose = side.cameraPose;
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read('assets/env/env.wall.bay_4storey.glb');
const lod0 = nodeTris(lodNodes(doc).get(0)!).filter((t) => {
  const h = Math.max(...t.p.map((p) => p[1])) - Math.min(...t.p.map((p) => p[1]));
  return t.mat === 'mat.env.concrete' && t.n[2] < -0.9 && h > 10;
});
const inst: { X: number; Y: number; Z?: number; rotZ?: number; sx?: number; sy?: number; sz?: number }[] =
  JSON.parse(readFileSync('build/assets/env/env_instances.json', 'utf8')).assets['env.wall.bay_4storey'];
const A = await sharp(fa).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const B = await sharp(fb).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const W = A.info.width, H = A.info.height;
const [cx, cy, cz] = pose.position as number[];
const yaw = pose.yaw as number, pitch = pose.pitch as number;
const fwd = [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
const right = [Math.cos(yaw), 0, -Math.sin(yaw)];
const up = [right[1] * fwd[2] - right[2] * fwd[1], right[2] * fwd[0] - right[0] * fwd[2], right[0] * fwd[1] - right[1] * fwd[0]];
const f = W / 2 / Math.tan((pose.hfovDeg * Math.PI) / 360);
const proj = (p: number[]) => {
  const v = [p[0] - cx, p[1] - cy, p[2] - cz];
  const zc = v[0] * fwd[0] + v[1] * fwd[1] + v[2] * fwd[2];
  return zc <= 0.1 ? null : [W / 2 + (f * (v[0] * right[0] + v[1] * right[1] + v[2] * right[2])) / zc, H / 2 - (f * (v[0] * up[0] + v[1] * up[1] + v[2] * up[2])) / zc];
};
const inside = new Uint8Array(W * H);
for (const it of inst) {
  const o = plantToWorld({ X: it.X, Y: it.Y, Z: it.Z ?? 0 });
  const s = plantScaleToWorld(it);
  const th = ((it.rotZ ?? 0) * Math.PI) / 180;
  const xf = (p: number[]) => {
    const q = [p[0] * s[0], p[1] * s[1], p[2] * s[2]];
    return [o.x + q[0] * Math.cos(th) + q[2] * Math.sin(th), o.y + q[1], o.z - q[0] * Math.sin(th) + q[2] * Math.cos(th)];
  };
  for (const t of lod0) {
    const P = t.p.map((p) => proj(xf(p)));
    if (P.some((p) => !p)) continue;
    const [a, b, c] = P as number[][];
    const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))), x1 = Math.min(W - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
    const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))), y1 = Math.min(H - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
    const e = (p: number[], q: number[], x: number, y: number) => (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5;
      const w0 = e(b, c, px, py), w1 = e(c, a, px, py), w2 = e(a, b, px, py);
      if ((w0 >= 0 && w1 >= 0 && w2 >= 0) || (w0 <= 0 && w1 <= 0 && w2 <= 0)) inside[y * W + x] = 1;
    }
  }
}
if (maskOut) {
  const o = Buffer.from(B.data);
  for (let k = 0; k < W * H; k++) if (inside[k]) { o[3 * k] = 255; o[3 * k + 1] = Math.round(o[3 * k + 1] * 0.5); }
  await sharp(o, { raw: { width: W, height: H, channels: 3 } }).png().toFile(maskOut);
}
const luma = (d: Buffer, i: number) => (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
let nIn = 0, n = 0, la = 0, lb = 0, nUp = 0;
const vals: [number, number][] = [];
for (let k = 0; k < W * H; k++) {
  if (!inside[k]) continue;
  nIn++;
  const i = 3 * k;
  const d = Math.max(Math.abs(A.data[i] - B.data[i]), Math.abs(A.data[i + 1] - B.data[i + 1]), Math.abs(A.data[i + 2] - B.data[i + 2]));
  if (d < 3) continue;
  n++;
  const x = luma(A.data, i), y = luma(B.data, i);
  la += x; lb += y; if (y > x) nUp++;
  vals.push([x, y]);
}
const med = (a: number[]) => [...a].sort((p, q) => p - q)[Math.floor(a.length / 2)] ?? NaN;
console.log(`${fb}: projected pier-front pixels ${nIn}; changed ${n} (${nUp} brighter); mean luma before ${(la / n).toFixed(4)} after ${(lb / n).toFixed(4)} (ratio ${(lb / la).toFixed(3)}); median before ${med(vals.map((v) => v[0])).toFixed(4)} after ${med(vals.map((v) => v[1])).toFixed(4)}`);
