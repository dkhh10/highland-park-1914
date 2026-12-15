// Slice 2 (John R Final Assembly room): the shipped room shell and exterior keep float positions
// (pack_johnr.ts, as D100 / light pass 21 for the slice 1 shell), so their floor vertices lie at
// y = 0 and on their own planar UV0 (u = x, v = 1 + z in metres, glTF frame). Also guards the
// instance expansion against the layout: line axes, column grid, the door bay and the rule that no
// column stands on a line axis.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { beforeAll, describe, expect, it } from 'vitest';
import { loadPlant } from '../src/layout';
import { JOHNR_ASSETS, JOHNR_UNIQUE, expandJohnRInstances, lineToPlant } from '../src/johnR';

const repo = (p: string) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const manifest: { assets: { id: string; file: string; area?: string }[] } = JSON.parse(readFileSync(repo('assets/manifest.json'), 'utf8'));
const FLOOR = /^mat\.env\.concrete$/;
const plant = loadPlant(JSON.parse(readFileSync(repo('world/layout/plant.json'), 'utf8')));
const tables = [JSON.parse(readFileSync(repo('sim/params/chassis_B.json'), 'utf8'))];

let io: NodeIO;
beforeAll(async () => {
  await MeshoptDecoder.ready;
  io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
});

describe('John R room shell and exterior: floor geometry not moved by quantisation', () => {
  for (const id of [JOHNR_UNIQUE.shell, JOHNR_UNIQUE.exterior]) {
    it(`${id}: every floor vertex at y = 0 lies on its own planar UV0 (within 0.1 mm)`, async () => {
      const a = manifest.assets.find((x) => x.id === id)!;
      expect(a, id).toBeTruthy();
      const doc = await io.read(repo(a.file));
      let n = 0;
      let worst = 0;
      const v = [0, 0, 0];
      const u = [0, 0];
      const nrm = [0, 0, 0];
      for (const node of doc.getRoot().listNodes()) {
        const mesh = node.getMesh();
        if (!mesh) continue;
        const m = node.getWorldMatrix();
        for (const p of mesh.listPrimitives()) {
          if (!FLOOR.test(p.getMaterial()?.getName() ?? '')) continue;
          const P = p.getAttribute('POSITION')!;
          const U = p.getAttribute('TEXCOORD_0')!;
          const N = p.getAttribute('NORMAL')!;
          for (let i = 0; i < P.getCount(); i++) {
            P.getElement(i, v);
            N.getElement(i, nrm);
            const w = [0, 1, 2].map((k) => v[0] * m[k] + v[1] * m[4 + k] + v[2] * m[8 + k] + m[12 + k]);
            // floor = up-facing at y = 0 (pit walls, soffit, linings and roof share the material;
            // normals are quantised to 10 bits, so 'up' is y > 0.99)
            if (Math.abs(w[1]) > 0.05 || nrm[1] < 0.99) continue;
            U.getElement(i, u);
            worst = Math.max(worst, Math.abs(w[1]), Math.abs(w[0] - u[0]), Math.abs(1 + w[2] - u[1]));
            n++;
          }
        }
      }
      expect(n).toBeGreaterThan(50);
      expect(worst).toBeLessThan(1e-4);
    });
  }
});

describe('John R instance expansion (world/src/johnR.ts)', () => {
  const set = expandJohnRInstances(plant, tables);
  const d = set.derived;
  it('places the three line axes from the sim params (L1 east, L3 west)', () => {
    expect(d.lineX[0]).toBeCloseTo(813.0, 2);
    expect(d.lineX[1]).toBeCloseTo(800.333, 2);
    expect(d.lineX[2]).toBeCloseTo(789.167, 2);
    expect(d.lineX[0]).toBeGreaterThan(d.lineX[1]);
  });
  it('lays columns on a 20-ft grid with no column within 2 ft of a line axis', () => {
    const cols = set.assets[JOHNR_ASSETS.column];
    expect(cols.length).toBe(d.rowsX.length * d.rowsY.length);
    for (let k = 1; k < d.rowsY.length; k++) expect(d.rowsY[k] - d.rowsY[k - 1]).toBeCloseTo(20, 6);
    for (const c of cols) for (const x of d.lineX) expect(Math.abs(c.X - x)).toBeGreaterThan(2);
  });
  it('has exactly one door bay and no ground-storey sash in it', () => {
    expect(set.assets[JOHNR_ASSETS.bayDoor].length).toBe(1);
    const sash = [...set.assets[JOHNR_ASSETS.sash], ...set.assets[JOHNR_ASSETS.sashVent]];
    const inDoor = sash.filter((s) => s.Z < 5 && s.Y < d.doorBay[1] && s.Y > d.doorBay[0]);
    expect(inDoor.length).toBe(0);
  });
  it('maps line coordinates: s = 0 at the rails\' south end, l to plant west', () => {
    const p = lineToPlant(d, 2, 0, 0, 0);
    expect(p.X).toBeCloseTo(d.lineX[1], 6);
    expect(p.Y).toBeCloseTo(d.southEndY, 6);
    const q = lineToPlant(d, 2, 0.3048 * 100, 0.3048, 0);
    expect(q.Y).toBeCloseTo(d.southEndY + 100, 6);
    expect(q.X).toBeCloseTo(d.lineX[1] - 1, 6);
  });
  it('tags the platforms State B and keeps all instances inside the John R lot strip', () => {
    expect(set.assets[JOHNR_UNIQUE.platforms][0].state).toBe('B');
    for (const list of Object.values(set.assets)) for (const t of list) {
      if (t.X === 0 && t.Y === 0) continue; // unique assets at the plant origin
      expect(t.X).toBeGreaterThan(740);
      expect(t.X).toBeLessThan(822);
    }
  });
  it('D128: builds the two west-wall shafts inside the room (not the south one at Y 185-207), clear of the lines, side lines and platforms', () => {
    expect(set.assets[JOHNR_UNIQUE.shafts]).toHaveLength(1);
    expect(d.westShafts.map((q) => q.Y)).toEqual([[389, 410], [588, 611]]);
    const westRow = Math.min(...d.rowsX);
    for (const q of d.westShafts) {
      expect(q.X[0]).toBe(d.westWallInner);
      expect(q.X[1] - q.X[0]).toBeCloseTo(20, 6);
      expect(q.X[1]).toBeLessThan(westRow - 2.5); // clear of the column capitals (5-ft block)
      expect(q.Y[0]).toBeGreaterThanOrEqual(d.builtExtent.Y[0]);
      expect(q.Y[1]).toBeLessThanOrEqual(d.builtExtent.Y[1]);
      expect(q.doorY[0]).toBeGreaterThan(q.Y[0]);
      expect(q.doorY[1]).toBeLessThan(q.Y[1]);
      expect(q.doorSetBack).toBeLessThan(q.wall);
      expect(q.doorHeight).toBeLessThan(d.clearHeight);
      for (const x of d.lineX) expect(x).toBeGreaterThan(q.X[1] + 20);
    }
    const shaftAsset = manifest.assets.find((a) => a.id === JOHNR_UNIQUE.shafts);
    expect(shaftAsset?.area).toBe('area.johnR.final_assembly');
  });
});
