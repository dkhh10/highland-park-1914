import { existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { expandEnvInstances } from '../src/instances';
import { loadPlant } from '../src/layout';
import { decodeLightmap, lightmapSTArray, planarFloorUV, planarFloorUVTransform, validateLightmapMeta, type LightmapMeta } from '../src/lighting/lightmap';
import { ambientCubeToThreeSH, decodeProbeSHHalfs, evalAmbientCube, evalSH, halfToFloat, packSH, sampleAmbientCube, SH_IRRADIANCE_BAND, specularLobeBands, threeSHIrradiance, validateProbeGrid, type AmbientCube, type ProbeGrid } from '../src/lighting/probes';
import { createHash } from 'node:crypto';
import { dayOfYear, sunDirectionWorld, sunOnGlazing, sunPosition } from '../src/lighting/sun';
import { baseMaterialName, loadLibrary, resolveMaterial, standardMaterialOptions, textureUrls } from '../src/materials/library';
import { characteristicCurve, doseChainPlacementLog10, flashExposure, flashPlacementLog10, grainWeight, halationSource, negativeDensity, negativeThreshold, neutralPrintFit, orthoLuminance, paperBlackValue, paperValue, PHOTO1914, printPixel, shadowExposure, vignette } from '../src/lighting/photo1914ref';

const repo = (p: string) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const json = (p: string) => JSON.parse(readFileSync(repo(p), 'utf8'));

describe('sun', () => {
  it('day of year', () => {
    expect(dayOfYear('1914-01-15')).toBe(15);
    expect(dayOfYear('1913-09-15')).toBe(258);
  });
  it('solar noon is due south at the equinox, altitude 90 - latitude', () => {
    const p = sunPosition({ dayOfYear: 81, solarHour: 12 });
    expect(p.azimuthTrueDeg).toBeCloseTo(180, 3);
    expect(p.altitudeDeg).toBeGreaterThan(90 - 42.41 - 1);
    expect(p.altitudeDeg).toBeLessThan(90 - 42.41 + 1);
  });
  it('winter forenoon of the first bake', () => {
    const p = sunPosition({ dayOfYear: 15, solarHour: 10 });
    expect(p.altitudeDeg).toBeCloseTo(20.6, 0);
    expect(p.azimuthTrueDeg).toBeCloseTo(150.2, 0);
  });
  it('world direction: unit, up for high sun, true south is a little west of plant south', () => {
    const d = sunDirectionWorld({ altitudeDeg: 0, azimuthTrueDeg: 180 });
    expect(Math.hypot(...d)).toBeCloseTo(1, 9);
    expect(d[2]).toBeGreaterThan(0.9);      // plant south = world +z
    expect(d[0]).toBeLessThan(0);           // and slightly plant-west
    expect(sunDirectionWorld({ altitudeDeg: 90, azimuthTrueDeg: 0 })[1]).toBeCloseTo(1, 9);
  });
  it('east glazing gets forenoon sun, west glazing does not at 09:00 (sun-patch judgement)', () => {
    const p = sunPosition({ dayOfYear: dayOfYear('1914-04-01'), solarHour: 9 });
    expect(sunOnGlazing(p, 90, 70)).toBe(true);
    expect(sunOnGlazing(p, 270, 70)).toBe(false);
  });
});

describe('photo1914 reference', () => {
  it('weights sum to one, red nearly ignored', () => {
    const w = PHOTO1914.orthochromaticResponse.weights_linearRGB;
    expect(w[0] + w[1] + w[2]).toBeCloseTo(1, 6);
    expect(orthoLuminance([1, 0, 0])).toBeLessThan(0.1);
    expect(orthoLuminance([0, 0, 1])).toBeGreaterThan(orthoLuminance([0, 1, 0]));
  });
  // Light pass 15 (D080): the chain replaces the log-logistic curve and the per-plate key; the
  // old tests pinned the curve's mid point and the R001 key (0.078), both withdrawn.
  it('negative: straight line of slope gamma between threshold and threshold x ratio, toe and shoulder flatten', () => {
    const n = PHOTO1914.negative;
    const thr = negativeThreshold();
    expect(thr).toBeCloseTo(n.midIn / Math.sqrt(n.straightLineRatio), 12);
    const L = Math.log10(n.straightLineRatio);
    const slope = (x: number) => (negativeDensity(thr * Math.pow(10, x + 1e-4)) - negativeDensity(thr * Math.pow(10, x - 1e-4))) / 2e-4;
    // straight line: the slope in the middle is gamma within the two softplus tails (98.7 % at 1 : 100, w 0.2)
    expect(slope(L / 2)).toBeCloseTo(n.gamma * (1 / (1 + Math.exp(-L / 2 / n.toeWidth_log)) - 1 / (1 + Math.exp(L / 2 / n.shoulderWidth_log))), 3);
    expect(slope(0)).toBeCloseTo(n.gamma / 2, 3); // softplus: half the gamma at the threshold
    expect(slope(L)).toBeCloseTo(n.gamma / 2, 3);
    // flat five widths beyond each end (softplus slope gamma / (1 + e^5) = 0.0067 gamma); light pass 41 (D192) widened
    // the shoulder to 0.25, so "flat at 1 log past the end" no longer holds by construction
    expect(slope(-5 * n.toeWidth_log)).toBeLessThan(0.01 * n.gamma);
    expect(slope(L + 5 * n.shoulderWidth_log)).toBeLessThan(0.01 * n.gamma);
    expect(negativeDensity(1e6)).toBeCloseTo(n.gamma * L, 3);
  });
  it('chain at the frozen fit: monotonic, paper white to the paper black value', () => {
    const vb = paperBlackValue();
    let prev = -1;
    for (let e = -10; e <= 10; e += 0.25) {
      const v = characteristicCurve(Math.pow(2, e) * PHOTO1914.negative.midIn);
      expect(v).toBeGreaterThanOrEqual(prev);
      expect(v).toBeGreaterThanOrEqual(vb - 1e-12);
      expect(v).toBeLessThanOrEqual(1);
      prev = v;
    }
    // neutral fit (light pass 17, paper.highlightKey): the straight line's end, the key highlight,
    // prints at t_k of the paper's scale (with tone, not paper white); its start at max black
    const thr = negativeThreshold();
    const tk = PHOTO1914.paper.highlightKey.tKey_toeFraction * PHOTO1914.paper.toeFraction;
    const f = neutralPrintFit();
    expect(characteristicCurve(thr * PHOTO1914.negative.straightLineRatio)).toBeCloseTo(paperValue(negativeDensity(thr * PHOTO1914.negative.straightLineRatio), f), 12);
    expect((f.dHi - negativeDensity(thr * PHOTO1914.negative.straightLineRatio)) / f.lp).toBeCloseTo(tk, 9);
    expect(characteristicCurve(thr * PHOTO1914.negative.straightLineRatio)).toBeLessThan(1);
    expect(f.dHi - negativeDensity(thr)).toBeCloseTo(f.lp, 9);
    expect(characteristicCurve(thr)).toBeCloseTo(vb, 9);
    // abrupt maximum black: everything below the threshold prints the same black
    expect(characteristicCurve(thr / 10)).toBe(characteristicCurve(thr / 100));
  });
  it('exposure rules: shadow percentile at the threshold; flash from the dose chain', () => {
    expect(shadowExposure(0.004) * 0.004).toBeCloseTo(negativeThreshold(), 12);
    // S320 p.347, Crabtree 0.185 gr/ft^2, f/11, inertia sqrt(0.15 x 0.36): 340 x the inertia for a white subject
    expect(doseChainPlacementLog10()).toBeCloseTo(2.531, 3);
    // light pass 18 (S332 pp.65-66): the dose puts a white surface at the subject at the end of the straight line
    expect(flashPlacementLog10()).toBe(Math.log10(PHOTO1914.negative.straightLineRatio));
    expect(flashPlacementLog10()).toBeLessThan(doseChainPlacementLog10());
    expect((flashExposure(2) * 2) / Math.PI).toBeCloseTo(negativeThreshold() * Math.pow(10, flashPlacementLog10()), 9);
  });
  it('vignette, grain weight, print pixel', () => {
    expect(vignette(0)).toBe(1);
    expect(vignette(1)).toBeCloseTo(Math.pow(Math.cos((PHOTO1914.vignette.halfDiagonal_deg * Math.PI) / 180), 4), 9);
    expect(grainWeight(0.5)).toBeCloseTo(1, 9);
    expect(grainWeight(0)).toBeCloseTo(1 - PHOTO1914.grain.midtoneWeight, 9);
    const px = printPixel([0.18, 0.18, 0.18]);
    expect(px[0]).toBeCloseTo(characteristicCurve(0.18) * PHOTO1914.printTone.rgb[0], 9);
  });
  it('halation source starts at the threshold and saturates at the cap', () => {
    const mid = PHOTO1914.negative.midIn;
    const thr = PHOTO1914.halation.threshold_rel * mid;
    expect(halationSource(thr * 0.99)).toBe(0);
    expect(halationSource(thr + 0.01)).toBeCloseTo(0.01, 9);
    expect(halationSource(1e3)).toBeCloseTo(PHOTO1914.halation.sourceCap_rel * mid, 9);
  });
});

describe('probes', () => {
  const sym: AmbientCube = [[0.2, 0.2, 0.2], [0.2, 0.2, 0.2], [0.5, 0.4, 0.3], [0.05, 0.05, 0.05], [0.1, 0.1, 0.1], [0.1, 0.1, 0.1]];
  it('ambient cube evaluates to the face value along the axes', () => {
    expect(evalAmbientCube(sym, [0, 1, 0])).toEqual([0.5, 0.4, 0.3]);
    expect(evalAmbientCube(sym, [0, -2, 0])).toEqual([0.05, 0.05, 0.05]);
  });
  it('three.js SH reproduces pi x a constant cube exactly', () => {
    const c: AmbientCube = Array.from({ length: 6 }, () => [0.3, 0.2, 0.1]) as AmbientCube;
    const sh = ambientCubeToThreeSH(c);
    for (const n of [[1, 0, 0], [0, 1, 0], [0.6, 0, 0.8]] as [number, number, number][]) {
      const e = threeSHIrradiance(sh, n);
      expect(e[0] / Math.PI).toBeCloseTo(0.3, 3);
      expect(e[2] / Math.PI).toBeCloseTo(0.1, 3);
    }
  });
  it('three.js SH approximates a directional cube within 15 %', () => {
    const sh = ambientCubeToThreeSH(sym);
    for (const n of [[0, 1, 0], [0, -1, 0], [1, 0, 0]] as [number, number, number][]) {
      const want = evalAmbientCube(sym, n)[0];
      const got = threeSHIrradiance(sh, n)[0] / Math.PI;
      expect(Math.abs(got - want)).toBeLessThan(0.15 * 0.5);
    }
  });
  it('trilinear sampling interpolates between probes and clamps outside', () => {
    const g: ProbeGrid = { schema: 'probes/0.1', origin_ft: { X: 0, Y: 0 }, step_ft: 10, Z_ft: [0, 10], dims: [2, 1, 2], data: [] };
    const vals = [0, 1, 2, 3];   // x0z0, x1z0, x0z1, x1z1
    for (const v of vals) for (let f = 0; f < 18; f++) g.data.push(v);
    expect(validateProbeGrid(g)).toEqual([]);
    const at = (X: number, Z: number) => sampleAmbientCube(g, [X * 0.3048, Z * 0.3048, 0])[0][0];
    expect(at(5, 0)).toBeCloseTo(0.5, 6);
    expect(at(0, 5)).toBeCloseTo(1, 6);
    expect(at(10, 10)).toBeCloseTo(3, 6);
    expect(at(-50, -5)).toBeCloseTo(0, 6);
  });
});

describe('lightmap helpers', () => {
  it('planar floor uv and its world-space transform agree', () => {
    const p = { X0_ft: 252, Y0_ft: 10, W_ft: 504, H_ft: 896 };
    const [u, v] = planarFloorUV(p, 563, 151.5);
    const t = planarFloorUVTransform(p);
    const x = 563 * 0.3048;
    const z = -151.5 * 0.3048;
    expect(t[0] * x + t[1] * z + t[2]).toBeCloseTo(u, 9);
    expect(t[3] * x + t[4] * z + t[5]).toBeCloseTo(v, 9);
  });
  it('decodes gamma and range', () => {
    expect(decodeLightmap([1, 0, Math.pow(0.5, 1 / 2.2)], 2)).toEqual([2, 0, expect.closeTo(1, 9)]);
  });
});

describe('material library', () => {
  const lib = loadLibrary(json('world/materials/library.json'));
  it('resolves env slots, machinery aliases and factor-only entries by name', () => {
    const r = resolveMaterial(lib, 'mat.env.wood_block');
    expect(r?.kind).toBe('slot');
    expect(r && r.kind === 'slot' && r.isFloor).toBe(true);
    const a = resolveMaterial(lib, 'mat.cast_iron_raw.001');
    expect(a && a.kind === 'slot' && a.slot.id).toBe('mat.mach.cast_iron');
    expect(resolveMaterial(lib, 'mat.env.cord')?.kind).toBe('factor');
    expect(resolveMaterial(lib, 'mat.unknown_thing')).toBeNull();
    expect(baseMaterialName('mat.brass.012')).toBe('mat.brass');
  });
  it('an alias may set its own texture repeat (small-part machined iron, light pass 7b)', () => {
    const big = resolveMaterial(lib, 'mat.cast_iron_machined');
    const small = resolveMaterial(lib, 'mat.cast_iron_machined_small');
    expect(small && small.kind === 'slot' && small.slot.id).toBe('mat.mach.cast_iron_machined');
    expect(big && big.kind === 'slot' && big.uvScale).toBeCloseTo(1 / 0.25, 9);
    expect(small && small.kind === 'slot' && small.uvScale).toBeCloseTo(1 / 0.05, 9);
    expect(resolveMaterial(lib, 'mat.babbitt')).not.toBeNull();
  });
  it('materials pass 1: heap pieces carry a piece-to-piece variation and are darker than the slot', () => {
    const h = resolveMaterial(lib, 'mat.parts_heap_steel');
    expect(h && h.kind === 'slot' && h.variation).toEqual({ scale_m: 0.15, amplitude: 0.35 });
    expect(h && h.kind === 'slot' && h.tint[0]).toBeLessThan(1);
    const plain = resolveMaterial(lib, 'mat.steel_machined');
    expect(plain && plain.kind === 'slot' && plain.variation).toBeUndefined();
    const g = lib.raw.grimeModel;
    for (const k of ['film', 'stain', 'strands', 'litter'] as const) expect(g.floorMask[k], k).toBeTruthy();
  });
  it('has the eight machinery slots the machinery builder binds to', () => {
    for (const id of ['mat.mach.cast_iron', 'mat.mach.machined_steel', 'mat.mach.magnet_steel', 'mat.mach.brass', 'mat.mach.painted_pipe', 'mat.mach.oiled_wood', 'mat.mach.sheet_steel', 'mat.mach.canvas_belt'])
      expect(lib.slots.has(id)).toBe(true);
  });
  it('every material name used by a shipped asset resolves (pick proxy hidden)', () => {
    const used = ['mat.cast_iron_raw', 'mat.cast_iron_painted', 'mat.steel_dark', 'mat.pick', 'mat.steel_machined', 'mat.pipe_painted', 'mat.wood_oiled', 'mat.mach.belt_leather', 'mat.mach.iron_cast', 'mat.mach.steel_shaft', 'mat.hole_dark', 'mat.cast_iron_machined', 'mat.magnet_steel', 'mat.brass', 'mat.leather', 'mat.sheet_steel', 'mat.parts_bulk', 'mat.wood_raw', 'mat.copper', 'mat.env.steel_dark', 'mat.env.paint_white', 'mat.env.roofing', 'mat.env.deck_paint', 'mat.env.glass_wired', 'mat.env.enamel_dome', 'mat.env.lamp_glass', 'mat.env.cord', 'mat.env.canvas', 'mat.env.steel_rail', 'mat.env.glass_window', 'mat.env.brick', 'mat.env.concrete', 'mat.env.interior_dark', 'mat.env.wood_block', 'mat.env.wood_plank'];
    for (const n of used) expect(resolveMaterial(lib, n), n).not.toBeNull();
    expect(standardMaterialOptions(resolveMaterial(lib, 'mat.pick')!)).toEqual({ visible: false });
  });
  it('glass is double-sided and blended; solid slots are single-sided (world_scene.md §12)', () => {
    const g = standardMaterialOptions(resolveMaterial(lib, 'mat.env.glass_wired')!);
    expect(g.side).toBe(2);
    expect(g.transparent).toBe(true);
    expect(standardMaterialOptions(resolveMaterial(lib, 'mat.env.steel_dark')!).side).toBe(0);
  });
  it('every slot has its shipped textures, total under 30 MB', () => {
    let total = 0;
    for (const s of lib.raw.slots) {
      const u = textureUrls(resolveMaterial(lib, s.id)!)!;
      for (const f of [u.albedo, u.normal, u.orm]) {
        expect(existsSync(repo(f)), f).toBe(true);
        total += statSync(repo(f)).size;
      }
    }
    expect(total).toBeLessThan(30e6);
  });
});

describe('baked lighting data (assets/light)', () => {
  const metaPath = repo('assets/light/shop_se.lightmap.json');
  const has = existsSync(metaPath);
  it.skipIf(!has)('lightmap meta is valid and matches the instance expansion', () => {
    const meta = json('assets/light/shop_se.lightmap.json') as LightmapMeta;
    expect(validateLightmapMeta(meta)).toEqual([]);
    const inst = expandEnvInstances(loadPlant(json('world/layout/plant.json')));
    for (const [id, rec] of Object.entries(meta.instances)) {
      const n = inst.assets[id]?.length ?? 0;
      expect(rec.count, id).toBe(n);
      expect(lightmapSTArray(meta, id, n).length).toBe(n * 4);
    }
    for (const a of Object.values(meta.atlases)) expect(existsSync(repo(a.file)), a.file).toBe(true);
    expect(() => lightmapSTArray(meta, 'env.shop.column', 1)).toThrow(/re-run the bake/);
  });
  it.skipIf(!has)('probe grid is valid', () => {
    const g = json('assets/light/shop_se.probes.json') as ProbeGrid;
    expect(validateProbeGrid(g)).toEqual([]);
    const mid = sampleAmbientCube(g, [600 * 0.3048, 4 * 0.3048, -150 * 0.3048]);
    expect(mid[2][0]).toBeGreaterThan(mid[3][0]);   // more light from above than from the floor
  });
  // Light pass 32: the coarse grid's radiance SH (light_pass.py probe_sh, light_finalize.py finish_probe_sh).
  it.skipIf(!has)('probe SH decodes, matches its record and reproduces the baked faces', () => {
    const g = json('assets/light/shop_se.probes.json') as ProbeGrid & { sh?: { sha256: string; bytes: number; reconstruction: { faces: { absOverProbeMeanP99: number } } } };
    if (!g.sh) return;
    const h = decodeProbeSHHalfs(g);
    expect(h).not.toBeNull();
    const buf = Buffer.from(h!.buffer);
    expect(buf.length).toBe(g.sh.bytes);
    expect(createHash('sha256').update(buf).digest('hex')).toBe(g.sh.sha256);
    const n = g.dims[0] * g.dims[1] * g.dims[2];
    const lum = (c: number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    const axes: [number, number, number][] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    const err: number[] = [];
    for (let p = 0; p < n; p++) {
      const c = Array.from(h!.subarray(p * 27, p * 27 + 27), halfToFloat);
      const mean = lum([c[0], c[1], c[2]]) * 0.282095;
      for (let f = 0; f < 6; f++) {
        const face = lum(g.data.slice(p * 18 + f * 3, p * 18 + f * 3 + 3));
        err.push(Math.abs(lum(evalSH(c, axes[f], SH_IRRADIANCE_BAND)) - face) / mean);
      }
    }
    err.sort((a, b) => a - b);
    // the record (light_finalize.py finish_probe_sh) reproduced from the shipped data: |E_sh - face| / probe mean, p99
    // (finalize takes the float32 faces of the bake, data holds them to 5 decimals: a loose match)
    expect(err[Math.floor(err.length * 0.99)]).toBeCloseTo(g.sh.reconstruction.faces.absOverProbeMeanP99, 1);
  });
  it('SH packing and the specular lobe bands', () => {
    const dims: [number, number, number] = [2, 1, 2];
    const halfs = new Uint16Array(4 * 27).map((_, i) => i);
    const p = packSH(dims, halfs);
    // probe (i=1, j=0, k=1) = 3, slot 4t + c at texel (t * nz + k, j, i)
    for (const s of [0, 5, 26]) expect(p[(((Math.floor(s / 4) * 2 + 1) * 1 + 0) * 2 + 1) * 4 + (s % 4)]).toBe(3 * 27 + s);
    expect(p[(((6 * 2 + 1) * 1 + 0) * 2 + 1) * 4 + 3]).toBe(0);
    // a^2 = 1/2: s = 0.5, g1 = 1.5 / 2.5; a^2 = 1/3: s = 1 (a cosine lobe), the irradiance factors
    expect(specularLobeBands(Math.sqrt(0.5))[0]).toBeCloseTo(1.5 / 2.5, 6);
    const [g1, g2] = specularLobeBands(Math.sqrt(1 / 3));
    expect(g1).toBeCloseTo(2 / 3, 6);
    expect(g2).toBeCloseTo(1 / 4, 6);
    const [m1, m2] = specularLobeBands(1e-3);
    expect(m1).toBeGreaterThan(0.999);
    expect(m2).toBeGreaterThan(0.999);
    expect(halfToFloat(0x3c00)).toBe(1);
    expect(halfToFloat(0xc000)).toBe(-2);
  });
});
