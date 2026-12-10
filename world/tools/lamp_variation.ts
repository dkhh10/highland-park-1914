/**
 * Per-lamp variation of the pendant lamps (environment pass 6): plant.json
 * structure['bldg.shop'].lighting.instanceVariation gives a share of unlit lamps, a range of
 * vertical offsets dZ (ft, plant +Z) and a maximum cord tilt; each lamp draws its values from
 * hash01(seed, index) in expandEnvInstances() order, so the result is deterministic.
 *
 * The bake (light_pass.py add_lamps) honours `lit: false` and `dZ`; it reads them from
 * build/assets/env/env_instances.json, which expand_instances.ts writes through this function.
 * The runtime calls expandEnvInstances() itself and does not apply this yet (change request to
 * the frontend: call applyLampVariation() on the expanded set, or move it into world/src, so the
 * drawn lamp, its glow and the baked light pool agree). Platform-free.
 */
import { ENV_ASSETS, hash01, type Instance, type InstanceSet } from '../src/instances';
import type { PlantLayout } from '../src/layout';

export interface LampVariation {
  unlitShare: number;
  dZ: { ft: [number, number] };
  tiltDeg: { max: number };
  seed: number;
}

export type VariedLamp = Instance & { lit?: boolean; dZ?: number; tiltDeg?: number; tiltAzDeg?: number };

const r4 = (v: number) => Math.round(v * 1e4) / 1e4;

export function lampVariationOf(plant: PlantLayout): LampVariation | undefined {
  const shop = plant.structure['bldg.shop'] as { lighting?: { instanceVariation?: LampVariation } };
  return shop.lighting?.instanceVariation;
}

/** Returns a copy of the set whose lamp instances carry lit / dZ / tiltDeg / tiltAzDeg. */
export function applyLampVariation(set: InstanceSet, v: LampVariation | undefined): InstanceSet {
  if (!v) return set;
  const lamps = set.assets[ENV_ASSETS.lamp] ?? [];
  const [lo, hi] = v.dZ.ft;
  const varied: VariedLamp[] = lamps.map((l, i) => {
    const out: VariedLamp = { ...l };
    if (hash01(v.seed, i, 1) < v.unlitShare) out.lit = false;
    out.dZ = r4(lo + (hi - lo) * hash01(v.seed, i, 2));
    // the whole pendant moves with its bulb (instance Z), so dome and light stay together
    out.Z = r4(l.Z + out.dZ);
    out.tiltDeg = r4(v.tiltDeg.max * hash01(v.seed, i, 3));
    out.tiltAzDeg = r4(360 * hash01(v.seed, i, 4));
    return out;
  });
  return { ...set, assets: { ...set.assets, [ENV_ASSETS.lamp]: varied } };
}
