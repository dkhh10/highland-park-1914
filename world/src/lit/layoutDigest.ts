// Light pass 46 (D204 ruling 3): the layout digest, a bake input like the floor mask. Platform-free:
// the runtime (envBuild.ts, hashed with WebCrypto) and world/tools/check_bake_inputs.ts (node:crypto)
// share it; the bake side is world/blender/layout_digest.py, the same rule in Python
// (world/test/layoutDigest.test.ts holds both to the same digest on the shipped files).
//
// The bake check matched asset hashes and rect ids only, so a placement moved, turned, scaled or
// re-tagged after the bake passed it, although the move changes the light on the placement and its
// neighbours. Each bake part records `layout.bakedWith[part]`: the SHA-256 of the canonical list of
// every placement its scene held (the env instances, the dressing instances and the background
// placements, exactly as world/tools/expand_instances.ts writes the first two for the bake). A part
// baked with another layout is a stale part, and a stale part is a stale bake (all or nothing).
//
// One line per placement, "|" between fields, lines sorted, each ended by "\n", UTF-8:
//   kind | id | asset | state | X | Y | Z | rotZ | sx | sy | sz [| extras]
//   kind  env, dressing or bg;  id  env <asset>#<index>, dressing <asset>#<tag><index>, bg the placement id
//   X Y Z plant ft x 1000, rotZ deg x 100, scale x 1000, each floor(v x k + 0.5) (identical float steps in Python)
//   extras pendant lamps only, when present: lit=0|1, dZ=<ft x 1000>, tilt=<deg x 100>, tiltAz=<deg x 100>
// Per kind the sorted lines are hashed (sha_env, sha_dressing, sha_bg); the digest is the SHA-256 of
// "env <sha_env>\ndressing <sha_dressing>\nbg <sha_bg>\n". Composed because the runtime holds the env and
// dressing sets in memory but not the background layer's late placements before the first view: it
// takes sha_bg from the build (ui/build/background_split_plugin.ts, over every placement of the layout file, early and
// late, with the same line rule).
//
// Scope (light pass 47, D206 ruling 1): only the fields a bake part reads (the same for all ten parts; evidence in
// world/blender/layout_digest.py). Background placements: id, asset, state, at.X/Y/Z, rotZ; their simulated, photo,
// confidence, group and note are not hashed. The background men are not hashed at all: no bake scene holds them; their
// place reaches only the floor mask, which is its own hashed input (floorMask). So a crowd pass that changes men's
// clips, bodies or places, or any metadata, leaves the bake verified (world/test/layoutDigest.test.ts).

import { expandEnvInstances, isEnvDrawExcluded, type Instance } from "../instances";
import { expandDressing, type DressingRules } from "../dressing";
import { beltDropFilterOf, type PlacedThing } from "../beltDrops";
import { applyLampVariation, lampVariationOf } from "../lampVariation";
import type { PlantLayout } from "../layout";

export interface LayoutPlacement {
  id: string;
  asset: string;
  at: { X: number; Y: number; Z: number };
  rotZ: number;
  state: string;
}

type Placed = Pick<Instance, "X" | "Y" | "Z" | "rotZ"> & Partial<Pick<Instance, "sx" | "sy" | "sz" | "lit" | "dZ" | "tiltDeg" | "tiltAzDeg" | "state">>;

const r = (v: number, k: number): string => String(Math.floor(v * k + 0.5));

function line(kind: string, id: string, asset: string, state: string | undefined, t: Placed): string {
  const f = [kind, id, asset, state || "AB", r(t.X, 1000), r(t.Y, 1000), r(t.Z, 1000), r(t.rotZ, 100), r(t.sx ?? 1, 1000), r(t.sy ?? 1, 1000), r(t.sz ?? 1, 1000)];
  if (t.lit !== undefined) f.push(`lit=${t.lit ? 1 : 0}`);
  if (t.dZ !== undefined) f.push(`dZ=${r(t.dZ, 1000)}`);
  if (t.tiltDeg !== undefined) f.push(`tilt=${r(t.tiltDeg, 100)}`);
  if (t.tiltAzDeg !== undefined) f.push(`tiltAz=${r(t.tiltAzDeg, 100)}`);
  return f.join("|");
}

/** The canonical, sorted placement lines (layout_digest.py layout_lines). */
export function layoutLines(env: Record<string, Placed[]>, dressing: Record<string, Record<string, Placed[]>>, background: readonly LayoutPlacement[]): string[] {
  const out: string[] = [];
  for (const [aid, list] of Object.entries(env)) list.forEach((t, i) => out.push(line("env", `${aid}#${i}`, aid, t.state, t)));
  for (const [tag, assets] of Object.entries(dressing)) for (const [aid, list] of Object.entries(assets)) list.forEach((t, i) => out.push(line("dressing", `${aid}#${tag}${i}`, aid, tag, t)));
  for (const p of background) out.push(line("bg", p.id, p.asset, p.state, { ...p.at, rotZ: p.rotZ }));
  // byte order (the lines are ASCII), as Python's sorted()
  return out.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

/** The text that is hashed for one kind (its lines, in order). */
export const layoutText = (lines: readonly string[]): string => lines.map((s) => `${s}\n`).join("");

export const LAYOUT_KINDS = ["env", "dressing", "bg"] as const;
export type LayoutKind = (typeof LAYOUT_KINDS)[number];

/** The lines of one kind. */
export const linesOfKind = (lines: readonly string[], kind: LayoutKind): string[] => lines.filter((s) => s.startsWith(`${kind}|`));

/** The text whose SHA-256 is the digest, from the three kinds' digests. */
export const composeText = (parts: Record<LayoutKind, string>): string => LAYOUT_KINDS.map((k) => `${k} ${parts[k]}\n`).join("");

/**
 * The digest with any SHA-256 (hex) function: node:crypto offline, WebCrypto at runtime. `bgSha`
 * replaces the background part when given (the runtime's build-time value).
 */
export async function layoutDigest(lines: readonly string[], sha: (text: string) => string | Promise<string>, bgSha?: string): Promise<string> {
  const parts = {} as Record<LayoutKind, string>;
  for (const k of LAYOUT_KINDS) parts[k] = k === "bg" && bgSha ? bgSha : await sha(layoutText(linesOfKind(lines, k)));
  return sha(composeText(parts));
}

/**
 * The env and dressing instances as the bake places them: world/tools/expand_instances.ts writes
 * exactly these to build/assets/env/{env,dressing}_instances.json (expandEnvInstances with the lamp
 * variation, expandDressing, the draw exclusions of both layers, and D207's idle belt drops left out:
 * beltDrops.ts, whose machines come from the dressing placements and `background`, the placements of
 * world/layout/background_se.json; the runtime passes its bundled early part, which holds every
 * driven machine because none is a late asset, world/test/beltDrops.test.ts).
 */
export function bakeLayoutSets(plant: PlantLayout, dress: DressingRules, background: readonly PlacedThing[]): { env: Record<string, Instance[]>; dressing: Record<string, Record<string, Instance[]>> } {
  const laid = applyLampVariation(expandEnvInstances(plant), lampVariationOf(plant));
  const drawn = beltDropFilterOf(plant, dress.placements, background);
  const env: Record<string, Instance[]> = {};
  for (const [id, list] of Object.entries(laid.assets)) env[id] = list.filter((i) => !isEnvDrawExcluded(id, i, "env") && drawn(id, i));
  const dressing: Record<string, Record<string, Instance[]>> = {};
  for (const [st, a] of Object.entries(expandDressing(plant, dress).byState)) {
    const m: Record<string, Instance[]> = {};
    for (const [id, list] of Object.entries(a)) m[id] = (list as Instance[]).filter((i) => !isEnvDrawExcluded(id, i, "dressing") && drawn(id, i));
    dressing[st] = m;
  }
  return { env, dressing };
}

/** The lines of a plant layout, the dressing rules and the background placements (all three layers). */
export function layoutLinesOf(plant: PlantLayout, dress: DressingRules, background: readonly LayoutPlacement[]): string[] {
  const s = bakeLayoutSets(plant, dress, background);
  return layoutLines(s.env, s.dressing, background);
}
