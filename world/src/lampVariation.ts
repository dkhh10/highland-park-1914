/**
 * Per-lamp variation of the pendant lamps (environment pass 6): plant.json
 * structure['bldg.shop'].lighting.instanceVariation gives a share of unlit lamps, a range of
 * vertical offsets dZ (ft, plant +Z) and a maximum cord tilt; each lamp draws its values from
 * hash01(seed, index) in expandEnvInstances() order, so the result is deterministic.
 *
 * One function for the bake and the runtime, so the drawn lamp, its glow and the baked light pool
 * agree:
 * - bake: world/tools/expand_instances.ts writes build/assets/env/env_instances.json through it;
 *   build_env.py places the lamp geometry at the instance Z (dZ already included) and
 *   light_pass.py add_lamps skips `lit: false` and puts the bulb at the shop's lamp height + dZ;
 * - runtime: envBuild.ts applies it to expandEnvInstances() and places each lamp with
 *   envPlace.ts lampPlacement() (instance Z as given, tilt about the hanger, `lit`).
 * The bake does not tilt the lamp geometry or its bulb (at most 4 degrees: the bulb moves
 * sideways by under 0.1 m); the runtime draws the tilt. Platform-free (no renderer import).
 */
import { ENV_ASSETS, hash01, type Instance, type InstanceSet } from './instances';
import type { PlantLayout } from './layout';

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

/**
 * Returns a copy of the set whose lamp instances carry lit / dZ / tiltDeg / tiltAzDeg. The
 * instance Z already includes dZ (the whole pendant moves with its bulb); `dZ` is kept for the
 * bake's bulb height and for reports, it must not be added to Z again.
 */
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
