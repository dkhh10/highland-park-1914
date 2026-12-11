import { describe, expect, it } from "vitest";
import { glassViewSpec, paneEOverPi, sectorIntegral, type GlassViewSpec } from "../src/lit/glassView";
import { planeIrradianceOverPi, slopedNormal, type SkySpec } from "../src/lit/sky";
import plant from "../layout/plant.json";
import lighting from "../lighting/shop_se.json";

const sky: SkySpec = { zenithRadiance: 1, horizonRatio: 0.333, groundRadiance: 0.12, color_linear: [0.94, 0.97, 1] };
const spec = glassViewSpec(plant as never, (lighting as never as { glassView: never }).glassView);
const open: GlassViewSpec = { ...spec, boxes: [] };
const toPlant = (n: [number, number, number]): [number, number, number] => [n[0], -n[2], n[1]];

describe("glass view (light pass 7)", () => {
  it("closed-form sector integral matches a fine numerical integral", () => {
    for (const [a, b, h] of [[0.9, 0.34, 0.2], [-0.5, 0.34, 0.0], [0.3, -0.4, 0.5], [1, 0, 0.7]]) {
      let num = 0;
      const M = 20000;
      for (let j = 0; j < M; j++) {
        const el = ((j + 0.5) * Math.PI) / 2 / M;
        const g = Math.max(0, a * Math.cos(el) + b * Math.sin(el)) * Math.cos(el);
        num += g * (el > h ? 0.333 + 0.667 * Math.sin(el) : 0.02) * (Math.PI / 2 / M);
      }
      expect(sectorIntegral(a, b, h, 0.333, 0.667, 0.02)).toBeCloseTo(num, 4);
    }
  });

  it("without occluders reproduces the open-sky E/pi of sky.ts within 2 per cent", () => {
    for (const sl of [0, 20, 45, 70, 90, 110, 160]) for (const az of [0, 0.3, 1.1]) {
      const n0 = slopedNormal(sl);
      const nW: [number, number, number] = [n0[0] * Math.cos(az), n0[1], n0[0] * Math.sin(az)];
      const ref = planeIrradianceOverPi(sky, nW, 20000);
      const got = paneEOverPi(sky, open, [0, 0, 100], toPlant(nW)).e;
      expect(Math.abs(got / ref - 1)).toBeLessThan(0.02);
    }
  });

  it("sawtooth pane: outward sees sky (darker near the John R building), inward shows the interior", () => {
    const t = (70 * Math.PI) / 180;
    const out: [number, number, number] = [Math.sin(t), 0, Math.cos(t)]; // SE block glazing faces east
    const free = planeIrradianceOverPi(sky, [Math.sin(t), Math.cos(t), 0]);
    const mid = paneEOverPi(sky, spec, [560, 150, 17], out);
    const east = paneEOverPi(sky, spec, [735, 150, 17], out);
    expect(mid.inside).toBe(false);
    expect(mid.e / free).toBeGreaterThan(0.8);
    expect(mid.e / free).toBeLessThan(1);
    expect(east.e).toBeLessThan(mid.e * 0.5);
    const inward = paneEOverPi(sky, spec, [560, 150, 17], [-out[0], 0, -out[2]]);
    expect(inward.inside).toBe(true);
    expect(inward.e).toBe(spec.interior);
  });

  it("a pane on a building face seen from outside shows the hall behind it", () => {
    expect(paneEOverPi(sky, spec, [741, 300, 40], [1, 0, 0]).inside).toBe(true);
  });
});
