// Guard (light pass 21): the shipped shell draws its floor where Blender built it. The shell is one
// mesh in plant coordinates, 257 m across; with 14-bit positions (pack_env.ts, before pass 21) its
// floor vertices sat on a 15.7 mm grid, up to about 8 mm sideways and 1.5 mm low, while their UV0
// stayed exact. The board texture then slid by that much against the Blender reference and the
// matched views' near floor stood 1 to 2 px off it (R003 floor_near failed check:photo at 0.782;
// docs/research/light_pass21.md). The floor's UV0 is planar in metres (u = x, v = 1 + z, glTF
// frame), so a floor vertex whose position disagrees with its own UV0 has been moved.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { beforeAll, describe, expect, it } from 'vitest';

const repo = (p: string) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const manifest: { assets: { id: string; file: string }[] } = JSON.parse(readFileSync(repo('assets/manifest.json'), 'utf8'));
const FLOOR = /^mat\.env\.(wood_plank|wood_block|concrete)$/;

let io: NodeIO;
beforeAll(async () => {
  await MeshoptDecoder.ready;
  io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
});

describe('shell floor geometry is not moved by quantisation (light pass 21)', () => {
  it('every floor vertex lies at y = 0 and on its own planar UV0 (within 0.1 mm)', async () => {
    const shell = manifest.assets.find((a) => a.id === 'env.bldg.shop_se.shell')!;
    const doc = await io.read(repo(shell.file));
    let n = 0;
    let worst = 0;
    const v = [0, 0, 0];
    const u = [0, 0];
    for (const node of doc.getRoot().listNodes()) {
      const mesh = node.getMesh();
      if (!mesh) continue;
      const m = node.getWorldMatrix();
      for (const p of mesh.listPrimitives()) {
        if (!FLOOR.test(p.getMaterial()?.getName() ?? '')) continue;
        const P = p.getAttribute('POSITION')!;
        const U = p.getAttribute('TEXCOORD_0')!;
        for (let i = 0; i < P.getCount(); i++) {
          P.getElement(i, v);
          const w = [0, 1, 2].map((k) => v[0] * m[k] + v[1] * m[4 + k] + v[2] * m[8 + k] + m[12 + k]);
          if (Math.abs(w[1]) > 0.05) continue; // walls and rails of the same materials
          U.getElement(i, u);
          worst = Math.max(worst, Math.abs(w[1]), Math.abs(w[0] - u[0]), Math.abs(1 + w[2] - u[1]));
          n++;
        }
      }
    }
    expect(n).toBeGreaterThan(1000);
    expect(worst).toBeLessThan(1e-4);
  });
});
