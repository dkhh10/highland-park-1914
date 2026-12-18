// mach-stacks: the seeded variety of the flywheel stacks (world/src/stackVary.ts) and its placements in the layer.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { RACK, STACK_VARY, bakedWheelAt, bakedWheelTone, extraWheels, looseWheels, wheelTilt, wheelTone } from '../src/stackVary';

const p = (rel: string) => fileURLToPath(new URL(rel, import.meta.url));
const layer = JSON.parse(readFileSync(p('../layout/background_se.json'), 'utf8'));
const idOf = (s: number, k: number, e: number) => `t.${s}.${k}.${e}`;

describe('flywheel stack variety (mach-stacks)', () => {
  it('is deterministic and differs between racks', () => {
    expect(looseWheels('bg.flywheel_racks.01', idOf)).toEqual(looseWheels('bg.flywheel_racks.01', idOf));
    const a = looseWheels('bg.flywheel_racks.01', idOf).map((w) => `${w.shelf}${w.stack}${w.j}`).join();
    const b = looseWheels('bg.flywheel_racks.02', idOf).map((w) => `${w.shelf}${w.stack}${w.j}`).join();
    expect(a).not.toBe(b);
  });

  it('keeps every loose wheel on its stack, inside the shelf and under the next board', () => {
    for (const rack of ['bg.flywheel_racks.01', 'bg.flywheel_racks.02', 'x', 'y', 'z']) {
      for (const w of looseWheels(rack, idOf)) {
        const x0 = RACK.stackX0 + w.stack * RACK.stackPitch;
        expect(Math.abs(w.x - x0)).toBeLessThanOrEqual(0.2 + 0.03 + 1e-9);
        expect(Math.abs(w.y) + RACK.r).toBeLessThanOrEqual(RACK.D);
        expect(w.j).toBeGreaterThanOrEqual(RACK.baked);
        expect(w.j).toBeLessThan(RACK.baked + STACK_VARY.maxExtra);
        if (w.shelf + 1 < RACK.shelves.length) expect(w.z + RACK.wheelH).toBeLessThan(RACK.shelves[w.shelf + 1]);
        expect(w.z).toBeGreaterThanOrEqual(RACK.shelves[w.shelf] + RACK.BOARD + RACK.baked * RACK.pitch - 1e-9);
      }
    }
  });

  it('draws counts 0-3, tilts and tones within their ranges', () => {
    const n = new Set<number>();
    for (let i = 0; i < 50; i++) for (let s = 0; s < 3; s++) n.add(extraWheels(`r${i}`, s, 0));
    expect([...n].sort()).toEqual([0, 1, 2, 3]);
    let tilted = 0;
    let sum = 0;
    for (let i = 0; i < 2000; i++) {
      const t = wheelTilt(`w${i}`);
      if (t.deg) {
        tilted++;
        expect(t.deg).toBeGreaterThanOrEqual(STACK_VARY.tiltDeg[0]);
        expect(t.deg).toBeLessThanOrEqual(STACK_VARY.tiltDeg[1]);
      }
      const c = wheelTone(`w${i}`);
      expect(c[1]).toBeGreaterThanOrEqual(STACK_VARY.darkTone[0]);
      expect(c[1]).toBeLessThanOrEqual(1);
      expect(c[2]).toBeLessThanOrEqual(c[1]);
      sum += c[1];
    }
    expect(tilted / 2000).toBeGreaterThan(0.2);
    expect(tilted / 2000).toBeLessThan(0.4);
    expect(sum / 2000).toBeGreaterThan(0.75);
    expect(sum / 2000).toBeLessThan(0.86);
  });

  it('maps the rack mesh to its wheels', () => {
    for (let s = 0; s < 3; s++)
      for (let k = 0; k < 4; k++)
        for (let j = 0; j < 6; j++) {
          const base = RACK.shelves[s] + RACK.BOARD + j * RACK.pitch;
          const x = RACK.stackX0 + k * RACK.stackPitch + RACK.bakedDx(j);
          for (const z of [base, base + RACK.wheelH]) expect(bakedWheelAt(x + RACK.r, z)).toEqual({ shelf: s, stack: k, j });
        }
    expect(bakedWheelTone(0, 0, 0)).toEqual(bakedWheelTone(0, 0, 0));
  });

  it('matches the layer: loose wheels where stackVary puts them', () => {
    const racks = layer.placements.filter((q: any) => q.group === 'flywheel_racks');
    const wheels = layer.placements.filter((q: any) => q.asset === 'prop.bg.flywheel_stock');
    expect(racks.length).toBe(2);
    let want = 0;
    racks.forEach((r: any, i: number) => {
      const slot = (s: number, k: number, e: number) => `bg.r004_stacks.${String(36 * i + 12 * s + 3 * k + e + 1).padStart(2, '0')}`;
      const c = Math.cos((r.rotZ * Math.PI) / 180), sn = Math.sin((r.rotZ * Math.PI) / 180);
      for (const w of looseWheels(r.id, slot)) {
        want++;
        const q = wheels.find((x: any) => x.id === w.id);
        expect(q, w.id).toBeTruthy();
        expect(q.at.X).toBeCloseTo(r.at.X + c * w.x - sn * w.y, 2);
        expect(q.at.Y).toBeCloseTo(r.at.Y + sn * w.x + c * w.y, 2);
        expect(q.at.Z).toBeCloseTo(w.z, 3);
      }
    });
    expect(wheels.length).toBe(want);
  });
});
