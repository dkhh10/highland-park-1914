// Building shell at runtime (world_scene.md §12 "assembled building files"): the shell asset
// (floor, perimeter, rails) plus the instanced components placed by expandEnvInstances() from
// world/layout/plant.json, the same function the Blender preview and the packer use. Nothing
// here is tuned to a particular shell: a corrected plant.json or component asset changes the
// result without code changes.
//
// The dressing (world/layout/dressing_se.json: pipe runs, small pulleys and belts,
// countershafts, drop cords, the second pipe bench of 1913, coats, barrels, crates, totes) is
// expanded by expandDressing() (world/src/dressing.ts, the same function the Blender build and
// the packer call) and drawn as culled instanced sets; it streams in after the first view.
// The AB set is always drawn, the A and B sets follow the state switch.

import * as THREE from "three/webgpu";
import plantRaw from "../layout/plant.json";
import dressingRaw from "../layout/dressing_se.json";
import { loadAsset, MANIFEST_BY_ID, piecesAt, type LoadedAsset, type Piece } from "./assets";
import { CulledInstances, type InstanceOpts } from "./instancing";
import { lightmapSTArray } from "./lighting/lightmap";
import { LIGHTING, LIGHTMAP_META, type Lighting } from "./lit/lit";
import { ENV_ASSETS, expandEnvInstances, isEnvDrawExcluded, type Instance, type InstanceSet } from "./instances";
import { loadPlant, type PlantLayout } from "./layout";
import { applyLampVariation, lampVariationOf } from "./lampVariation";
import { instanceMatrix, lampPlacement } from "./envPlace";
import { expandDressing, validateDressing, type DressingRules } from "./dressing";
import { placedLayoutSha } from "./lit/placedLayout";
import backgroundRaw from "virtual:hp-background-layout";
import { beltDropFilterOf, type PlacedThing } from "./beltDrops";

export const SHELL_ID = "env.bldg.shop_se.shell";

export interface EnvResult {
  sets: CulledInstances[];
  shell: THREE.Object3D[];
  bounds: { min: [number, number]; max: [number, number] } | null;
  instances: number;
  /** Sets of state-tagged env instances (Instance.state); the rest are drawn in both states. */
  stateSets: { tag: "A" | "B"; set: CulledInstances }[];
  /** Shows the state-tagged sets of `state`, hides the other state's. */
  setState(state: "A" | "B"): void;
}

export { instanceMatrix };

/**
 * The env instances as drawn and baked: expandEnvInstances() with the lamp variation rule
 * (lampVariation.ts, the same call expand_instances.ts makes for the bake input).
 */
/**
 * Env assets taken out of the layout since the current bake (environment pass 11: the deep State A
 * tarpaulin, replaced by env.shop.tarpaulin_band). Remove an id once a bake no longer records it.
 */
export const RETIRED_BAKED: readonly string[] = [];

let beltDrawn: ((asset: string, i: Instance) => boolean) | null = null;
/**
 * D207 (world/src/beltDrops.ts): false for a belt drop with no driven machine near its foot; laid out
 * (instance order kept), not drawn, as the bake leaves it out (lit/layoutDigest.ts bakeLayoutSets).
 */
export function beltDropDrawn(asset: string, i: Instance): boolean {
  beltDrawn ??= beltDropFilterOf(loadPlant(plantRaw), (dressingRaw as unknown as DressingRules).placements, (backgroundRaw as { placements: PlacedThing[] }).placements);
  return beltDrawn(asset, i);
}

export function placedEnvInstances(plant: PlantLayout): InstanceSet {
  return applyLampVariation(expandEnvInstances(plant), lampVariationOf(plant));
}

/** Lamp bulb height above the pendant asset's origin (manifest bbox of env.shop.lamp_pendant: lamp glass at the bottom). */
const LAMP_BULB_UP_M = 2.55;
const lampHangerY = (id: string): number => {
  const bb = MANIFEST_BY_ID[id]?.bbox_m;
  return bb && !Array.isArray(bb) ? bb.max[1] : LAMP_BULB_UP_M;
};

/** World matrices of every instanced env asset as drawn, in expandEnvInstances() order (test hooks). */
export function envInstanceMatrices(): Record<string, THREE.Matrix4[]> {
  const set = placedEnvInstances(loadPlant(plantRaw));
  return Object.fromEntries(Object.entries(set.assets).map(([id, list]) => [id, list.map((i) => (id === LIGHTING.lamps.asset ? lampPlacement(i, lampHangerY(id), LAMP_BULB_UP_M).matrix : instanceMatrix(i)))]));
}

export async function buildEnv(parent: THREE.Object3D, errors: string[], lit?: Lighting, gaps?: string[]): Promise<EnvResult> {
  const plant = loadPlant(plantRaw);
  const set = placedEnvInstances(plant);
  const ids = Object.keys(set.assets);
  const [shellAsset, ...assets] = await Promise.all([loadAsset(SHELL_ID, errors), ...ids.map((id) => loadAsset(id, errors))]);
  // Does the lightmap file belong to these files (lit/bakeCheck.ts)? Decided before any
  // material is bound, so a rejected bake never reaches a shader.
  if (lit) {
    const loaded: Record<string, string | null> = { [SHELL_ID]: shellAsset?.sha256 ?? null };
    ids.forEach((id, k) => (loaded[id] = assets[k]?.sha256 ?? null));
    // Retired assets (RETIRED_BAKED): still in the current bake's record but no longer placed.
    // Their files are unchanged, so their records stay true; they are loaded for the hash only,
    // never drawn, and the gap is reported. The next bake drops them from the record.
    for (const id of RETIRED_BAKED) {
      if (ids.includes(id) || !(LIGHTMAP_META.instances as Record<string, unknown>)[id]) continue;
      loaded[id] = (await loadAsset(id, errors))?.sha256 ?? null;
      gaps?.push(`lighting: ${id} is in the bake record but no longer placed; loaded for the bake check only, not drawn`);
    }
    for (const id of ids) if (!(LIGHTMAP_META.instances as Record<string, unknown>)[id] && id.startsWith("env.shop.tarpaulin")) gaps?.push(`lighting: ${id} is not in the bake, lit by the probes`);
    const shellHasUV2 = !!shellAsset && piecesAt(shellAsset, 0).length > 0 && piecesAt(shellAsset, 0).every((p) => !!p.geometry.getAttribute("uv1"));
    // light pass 45: the floor mask is a bake input (fetched at Lighting's construction, 0.3 MB, so
    // normally hashed long before the env .glb files are in)
    // light pass 46 (D204 ruling 3): the layout is a bake input; its digest over what is placed here (env and
    // dressing expanded with the bake's own function, the background part from the build: lit/placedLayout.ts)
    const layoutSha = await placedLayoutSha(plant, dressingRaw as unknown as DressingRules);
    const r = lit.verifyBake(loaded, shellHasUV2, await lit.floorMaskSha, layoutSha);
    const fr = await lit.verifyFloorRefl(layoutSha);
    if (!fr.ok) gaps?.push(`lighting: floor reflection table not used (plain probe specular on the floor): ${fr.reasons.join("; ")}`);
    if (r.status === "rejected") gaps?.push(`lighting: lightmaps not used, everything lit by the probes: ${r.reasons.join("; ")}`);
    if (r.status === "forced") gaps?.push(`lighting: lightmaps forced although the bake check failed: ${r.reasons.join("; ")}`);
    if (lit.bakeUsable && !lit.shellBaked) gaps?.push("lighting: the shell's non-floor faces are lit by the probes (no usable shell atlas in the bake)");
    lit.loadLightmaps("low");
  }
  const sets: CulledInstances[] = [];
  const stateSets: EnvResult["stateSets"] = [];
  let n = 0;
  const m = new THREE.Matrix4();
  const lamps: THREE.Vector3[] = [];
  ids.forEach((id, k) => {
    const a = assets[k];
    if (!a) return;
    const list = set.assets[id];
    // Baked instances: per-instance lightmapST in expandEnvInstances order (lightmap.ts).
    let st: Float32Array | null = null;
    if (lit?.bakeUsable && LIGHTMAP_META.instances[id]) {
      try {
        st = lightmapSTArray(LIGHTMAP_META, id, list.length);
      } catch (e) {
        gaps?.push(`lighting: ${(e as Error).message}; ${id} lit by the probes`);
      }
    }
    const opts: InstanceOpts = {};
    if (lit && st) Object.assign(opts, { attr4: "lightmapST", materialFor: (p: Piece) => lit.bind(p.material, "inst") });
    const inst = new CulledInstances(a, parent, `env.${id}`, opts);
    if (list.some((i) => i.state)) {
      // State-tagged instances (tarpaulins, plant.json tarpaulins.extents): untagged ones in the
      // always-drawn set, each state's own in a set that follows the state switch. The lightmap
      // rect stays the one of the instance's index in expandEnvInstances order.
      const own: Partial<Record<"A" | "B", CulledInstances>> = {};
      list.forEach((i, j) => {
        const extra = st ? st.subarray(j * 4, j * 4 + 4) : undefined;
        if (!i.state) return inst.add(instanceMatrix(i, m), undefined, extra);
        const s = (own[i.state] ??= new CulledInstances(a, parent, `env.${id}.${i.state}`, opts));
        s.add(instanceMatrix(i, m), undefined, extra);
      });
      for (const tag of ["A", "B"] as const) {
        const s = own[tag];
        if (!s) continue;
        sets.push(s);
        stateSets.push({ tag, set: s });
      }
    } else if (id === LIGHTING.lamps.asset) {
      // Per-instance lamp placement and state from the layout (lampPlacement); unlit lamps go to a
      // second set whose glass does not glow, and give no lamp light.
      const hangerY = lampHangerY(id);
      let off: CulledInstances | null = null;
      list.forEach((i, j) => {
        const p = lampPlacement(i, hangerY, LAMP_BULB_UP_M, m);
        const extra = st ? st.subarray(j * 4, j * 4 + 4) : undefined;
        if (p.lit) {
          inst.add(p.matrix, undefined, extra);
          lamps.push(p.bulb);
        } else {
          const usual = (q: Piece) => (opts.materialFor ? opts.materialFor(q) : q.material);
          off ??= new CulledInstances(a, parent, `env.${id}.off`, { ...opts, materialFor: (q: Piece) => lit?.bindLampOff(q.material) ?? usual(q) });
          off.add(p.matrix, undefined, extra);
        }
      });
      if (off) sets.push(off);
    } else
      list.forEach((i, j) => {
        // ENV_DRAW_EXCLUSIONS (instances.ts): laid out, not drawn; the others keep their index (lightmap rects)
        if (isEnvDrawExcluded(id, i)) return;
        // D207: a belt drop with nothing to drive (beltDrops.ts), laid out, not drawn
        if (!beltDropDrawn(id, i)) return;
        inst.add(instanceMatrix(i, m), undefined, st ? st.subarray(j * 4, j * 4 + 4) : undefined);
      });
    if (inst.size > 0 || !list.some((i) => i.state)) sets.push(inst);
    n += list.length;
  });
  lit?.setLampPositions(lamps);
  const shell: THREE.Object3D[] = [];
  if (shellAsset) {
    for (const p of piecesAt(shellAsset, 0)) {
      // Shell: floor faces take the planar floor lightmap, the other faces the shell atlas when
      // the bake has a usable one, else the probes (lit.ts "floor" mode).
      const mat = lit ? lit.bind(p.material, "floor") : p.material;
      const mesh = new THREE.Mesh(p.geometry, mat);
      mesh.name = `env.shell|${p.name}`;
      mesh.matrixAutoUpdate = false;
      mesh.matrix.copy(p.local);
      mesh.receiveShadow = true;
      mesh.castShadow = false; // floor and far walls: nothing for the near-field key light to cast
      // fe-margin (D191): the floor slabs are drawn after the other opaque objects. three sorts opaque draws by
      // object origin, so the shell (origin in the room) came first and its heaviest shader was run on every floor
      // pixel later hidden by machines, benches and men. Drawn last, depth testing skips those pixels. Nothing in
      // the room lies under the floor, so the image is the same (see SHELL_FLOOR_LAST).
      if (SHELL_FLOOR_LAST.test(p.material.name)) mesh.renderOrder = 1;
      parent.add(mesh);
      shell.push(mesh);
    }
  }
  const bb = MANIFEST_BY_ID[SHELL_ID]?.bbox_m;
  const bounds = bb && !Array.isArray(bb) ? { min: [bb.min[0], bb.min[2]] as [number, number], max: [bb.max[0], bb.max[2]] as [number, number] } : null;
  const setState = (state: "A" | "B") => {
    for (const s of stateSets) s.set.enabled = s.tag === state;
  };
  setState("B");
  return { sets, shell, bounds, instances: n, stateSets, setState };
}

/**
 * fe-margin (D191): shell pieces drawn after the other opaque objects (renderOrder 1): the floor slabs (plank and
 * block floor). Only draw order changes; a fragment the floor still shows is shaded as before. Transparent objects
 * are a separate, later list in three, so they are unaffected.
 */
export const SHELL_FLOOR_LAST = /^mat\.env\.wood_(plank|block)$/;

export interface DressingResult {
  /** Culled sets by state tag ("AB" always drawn, "A" and "B" with their state). */
  sets: { tag: "AB" | "A" | "B"; set: CulledInstances }[];
  instances: Record<"AB" | "A" | "B", number>;
  /** Instances of far.* placements (drawn with the far bands, world.ts farDressingBands). */
  farInstances: number;
  /** Shows the A or B set; AB stays. */
  setState(state: "A" | "B"): void;
  /**
   * Low tier: sets of at most CLUTTER_MAX instances (scattered clutter: barrels, crates, coats,
   * cords, totes) are not drawn; each costs one draw call per piece for a handful of objects.
   */
  setLowTier(low: boolean): void;
  /** Test (World.lightTest bakedOnly): hides every set. */
  setVisible(on: boolean): void;
}

export const CLUTTER_MAX = 8;

/** Placement id prefix of the far-hall dressing (dressing_se.json, environment pass 7). */
export const FAR_PREFIX = "far.";

/**
 * The dressing of world/layout/dressing_se.json as culled instanced sets: env.* assets under
 * `envParent`, mach.* and prop.* under `machParent` (world_scene.md §5 classes). Missing assets
 * are reported in `errors` and skipped; the rest is drawn.
 */
export async function buildDressing(envParent: THREE.Object3D, machParent: THREE.Object3D, errors: string[], gaps?: string[], part: DressingPart = "all"): Promise<DressingResult> {
  if (part !== "floor") {
    const v = validateDressing(dressingRaw);
    if (v.length) gaps?.push(`dressing_se.json: ${v.join("; ")}`);
  }
  const ids = dressingAssetIds(part);
  const loaded = await Promise.all(ids.map((id) => loadAsset(id, errors)));
  const A: Record<string, LoadedAsset> = {};
  ids.forEach((id, k) => {
    if (loaded[k]) A[id] = loaded[k]!;
  });
  return assembleDressing(envParent, machParent, A, gaps, part);
}

/**
 * fe-first-view-5mb: the dressing in two parts. "hung": assets whose geometry starts at least
 * HUNG_MIN_Y_M above the floor (manifest bbox_m): the line shafting, countershafts, belts, pipe
 * runs, ducts, cords and screens hung from the roof, which the opening view looks through over
 * the line, loaded with the first view as before. "floor": the machines, benches, racks, work in
 * progress, barrels and crates standing on the floor around the line, loaded after it (gate
 * "dress"). "all": both, as one build (the gate off).
 */
export type DressingPart = "all" | "hung" | "floor";
export const HUNG_MIN_Y_M = 1.0;
export function dressingPartOf(id: string): "hung" | "floor" {
  const b = MANIFEST_BY_ID[id]?.bbox_m;
  const minY = !b ? NaN : Array.isArray(b) ? b[1] : b.min[1];
  return minY >= HUNG_MIN_Y_M ? "hung" : "floor";
}
const inPart = (id: string, part: DressingPart) => part === "all" || dressingPartOf(id) === part;

/** The dressing as one result from its parts (each part's sets keep their own state). */
export function mergeDressing(parts: DressingResult[]): DressingResult {
  return {
    sets: parts.flatMap((p) => p.sets),
    instances: { AB: parts.reduce((n, p) => n + p.instances.AB, 0), A: parts.reduce((n, p) => n + p.instances.A, 0), B: parts.reduce((n, p) => n + p.instances.B, 0) },
    farInstances: parts.reduce((n, p) => n + p.farInstances, 0),
    setState: (s) => parts.forEach((p) => p.setState(s)),
    setLowTier: (l) => parts.forEach((p) => p.setLowTier(l)),
    setVisible: (v) => parts.forEach((p) => p.setVisible(v)),
  };
}

let expanded: ReturnType<typeof expandDressing> | null = null;
function dressingExpanded(): ReturnType<typeof expandDressing> {
  return (expanded ??= expandDressing(loadPlant(plantRaw), dressingRaw as unknown as DressingRules));
}

/** Asset ids the dressing places (of one part). */
export function dressingAssetIds(part: DressingPart = "all"): string[] {
  const ds = dressingExpanded();
  return [...new Set((["AB", "A", "B"] as const).flatMap((t) => Object.keys(ds.byState[t])))].filter((id) => inPart(id, part));
}

/**
 * The dressing's sets from loaded assets (synchronous: fe-first-view-5mb builds the same sets from
 * stand-in assets, standIn.ts, to warm their render states before the first view).
 */
export function assembleDressing(envParent: THREE.Object3D, machParent: THREE.Object3D, A: Record<string, LoadedAsset>, gaps?: string[], part: DressingPart = "all"): DressingResult {
  const ds = dressingExpanded();
  const out: DressingResult["sets"] = [];
  const count: DressingResult["instances"] = { AB: 0, A: 0, B: 0 };
  const m = new THREE.Matrix4();
  // far.* placements (environment pass 7: the far hall) take the far bands of the update
  // (world.ts farDressingBands); matched by state, asset and transform, as a multiset.
  const farLeft = new Map<string, number>();
  const keyOf = (tag: string, id: string, i: { X: number; Y: number; Z: number; rotZ: number }) => `${tag}|${id}|${i.X.toFixed(4)}|${i.Y.toFixed(4)}|${i.Z.toFixed(4)}|${i.rotZ}`;
  for (const p of (dressingRaw as unknown as DressingRules).placements)
    if (p.id.startsWith(FAR_PREFIX) && inPart(p.asset, part)) {
      const k = keyOf(p.state, p.asset, { ...p.at, rotZ: p.rotZ });
      farLeft.set(k, (farLeft.get(k) ?? 0) + 1);
    }
  let farN = 0;
  for (const tag of ["AB", "A", "B"] as const) {
    for (const [id, list] of Object.entries(ds.byState[tag])) {
      if (!inPart(id, part)) continue;
      const a = A[id];
      if (!a) {
        gaps?.push(`dressing asset ${id} missing (${list.length} placements not drawn)`);
        continue;
      }
      if (!list.length) continue;
      const parent = id.startsWith("env.") ? envParent : machParent;
      const set = new CulledInstances(a, parent, `dress.${tag}.${id}`);
      for (const i of list) {
        const k = keyOf(tag, id, i);
        const left = farLeft.get(k) ?? 0;
        if (left > 0) farLeft.set(k, left - 1);
        if (left > 0) farN++;
        // ENV_DRAW_EXCLUSIONS (instances.ts), dressing layer: laid out (and matched to its far.* placement), not drawn
        if (isEnvDrawExcluded(id, i, "dressing")) continue;
        // D207: a belt drop or countershaft with nothing to drive (beltDrops.ts), laid out, not drawn
        if (!beltDropDrawn(id, i)) continue;
        set.add(instanceMatrix(i, m), undefined, undefined, left > 0);
      }
      out.push({ tag, set });
      count[tag] += list.length;
    }
  }
  let st: "A" | "B" = "B";
  let low = false;
  let vis = true;
  const apply = () => {
    for (const s of out) s.set.enabled = vis && (s.tag === "AB" || s.tag === st) && !(low && s.set.size <= CLUTTER_MAX);
  };
  const unmatched = [...farLeft.values()].reduce((a, b) => a + b, 0);
  if (unmatched) gaps?.push(`dressing: ${unmatched} far.* placements not matched to an instance (drawn with the near bands)`);
  return {
    sets: out,
    instances: count,
    farInstances: farN,
    setState(state) {
      st = state;
      apply();
    },
    setLowTier(l) {
      low = l;
      apply();
    },
    setVisible(on) {
      vis = on;
      apply();
    },
  };
}
