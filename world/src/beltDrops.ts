/**
 * D207: belt drops with nothing to drive are laid out but neither drawn nor baked.
 *
 * The south-east block's line shafting (plant.json structure.bldg.shop.lineShafting) runs the whole
 * block and stays. Its belt drops, and the dressing's small drops, countershafts and hung-shaft drops,
 * end at placeholder machine pulleys; away from the magneto line the machines under them come only in
 * slice 4, so seen from inside the shop they were rows of belts hanging to nothing. The rule, from
 * plant.json lineShafting.beltDrops: a drop is kept only if a driven machine (a placement of one of
 * `drivenAssets`, in world/layout/background_se.json or world/layout/dressing_se.json) has its origin
 * within `radius` of the drop's foot (its lower pulley, in plan). When slice 4 places machines, their
 * drops come back by themselves.
 *
 * Platform-free: the bake input sets (lit/layoutDigest.ts bakeLayoutSets, written to the bake by
 * world/tools/expand_instances.ts), the layout digest and the runtime draw (envBuild.ts) all use
 * beltDropFilter(), so what is baked is what is drawn. Instance order of the kept drops is unchanged;
 * no belt asset owns lightmap rects (bakeSettings.atlases.inst), so dropping some shifts no rect.
 */
import { lengthToFeet, type Length } from './frame';
import type { Instance } from './instances';
import type { PlantLayout } from './layout';

export interface BeltDropRule {
  /** plan distance from a drop's foot to a driven machine's origin within which the drop is kept (ft) */
  radius: number;
  /** asset ids of the machines a belt drop can drive */
  drivenAssets: string[];
  /** per belt asset: the foot (lower pulley) in the asset's local plan frame (ft, local +X, +Y before rotZ) */
  feet: Record<string, [number, number]>;
}

export interface PlacedThing {
  asset: string;
  at: { X: number; Y: number; Z?: number };
}

/** The rule from plant.json structure.bldg.shop.lineShafting.beltDrops (refused when incomplete). */
export function beltDropRule(plant: PlantLayout): BeltDropRule {
  const ls = plant.structure['bldg.shop'].lineShafting as { beltDrops?: { radius?: Length; drivenAssets?: string[]; feet?: Record<string, { foot?: Length }> } } | undefined;
  const b = ls?.beltDrops;
  if (!b || !b.radius || !Array.isArray(b.drivenAssets) || !b.feet) throw new Error('structure.bldg.shop.lineShafting.beltDrops: radius, drivenAssets and feet required (D207)');
  const feet: Record<string, [number, number]> = {};
  for (const [id, f] of Object.entries(b.feet)) {
    const v = f.foot as { ft?: number[] } | undefined;
    if (!v || !Array.isArray(v.ft) || v.ft.length !== 2) throw new Error(`lineShafting.beltDrops.feet.${id}.foot: {"ft": [x, y]} required`);
    feet[id] = [v.ft[0], v.ft[1]];
  }
  return { radius: lengthToFeet(b.radius), drivenAssets: [...b.drivenAssets], feet };
}

/** Plan position of a drop's foot. */
export function beltDropFoot(rule: BeltDropRule, asset: string, i: Pick<Instance, 'X' | 'Y' | 'rotZ'>): { X: number; Y: number } {
  const [lx, ly] = rule.feet[asset];
  const t = (i.rotZ * Math.PI) / 180;
  return { X: i.X + lx * Math.cos(t) - ly * Math.sin(t), Y: i.Y + lx * Math.sin(t) + ly * Math.cos(t) };
}

/** Plan origins of the driven machines among the given placements. */
export function drivenMachines(rule: BeltDropRule, ...layers: readonly (readonly PlacedThing[])[]): { X: number; Y: number }[] {
  const ids = new Set(rule.drivenAssets);
  return layers.flatMap((l) => l.filter((p) => ids.has(p.asset)).map((p) => ({ X: p.at.X, Y: p.at.Y })));
}

/**
 * The draw/bake predicate: true when instance `i` of `asset` is drawn. Assets that are not belt drops
 * of the rule are always drawn. `machines`: drivenMachines() over the background and dressing placements.
 */
export function beltDropFilter(rule: BeltDropRule, machines: readonly { X: number; Y: number }[]): (asset: string, i: Pick<Instance, 'X' | 'Y' | 'rotZ'>) => boolean {
  const r2 = rule.radius * rule.radius;
  return (asset, i) => {
    if (!(asset in rule.feet)) return true;
    const f = beltDropFoot(rule, asset, i);
    return machines.some((m) => (m.X - f.X) ** 2 + (m.Y - f.Y) ** 2 <= r2);
  };
}

/** The predicate for a plant, its dressing placements and the background placements (the usual call). */
export function beltDropFilterOf(plant: PlantLayout, dressingPlacements: readonly PlacedThing[], backgroundPlacements: readonly PlacedThing[]): (asset: string, i: Pick<Instance, 'X' | 'Y' | 'rotZ'>) => boolean {
  const rule = beltDropRule(plant);
  return beltDropFilter(rule, drivenMachines(rule, dressingPlacements, backgroundPlacements));
}
