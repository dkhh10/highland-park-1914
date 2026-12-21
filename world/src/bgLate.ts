// Late background assets and the background bake check (D171 ruling 1d). Pure functions, no three.
//
// The bg atlas is accepted or rejected as a whole before the first view (Lighting.verifyBackground),
// which wants a hash for every asset of the bake record (lightmap.json background.assets). Assets of
// BG_LATE_ASSETS are fetched only after the first view (World FIRST_VIEW_GATE "bglate"); loading them
// for their hash fetched them before it (QA round 17: mach.bg.pipe_r112_cap and _nw_end, 30,590 bytes).
// So the check before the first view takes the RECORDED hash for a late id (the early layer is verified
// as before), and loadLate() compares the real hash once the file is in: on a mismatch that asset's
// placements are drawn probe-lit (no bg-atlas rect) and the mismatch is reported as a gap.

import { recordedHashIn } from "./lit/bakeCheck";

/**
 * Machinery pass 29 (QA round 15 N5 and N10 item 4: background assets added in passes 27 and 28 were fetched before
 * the first view): assets of the layer fetched only after the first view is shown (World FIRST_VIEW_GATE "bglate").
 * Drawn once loaded: with the bg atlas when the bake record has a rect for them and the file is the baked one,
 * otherwise by the probes.
 * Machinery pass 30: the north-west drop (mach.bg.pipe_r112_drop) is taken out (D152's exit condition, QA round 16);
 * the south-east cap stays late: moved into the first-view list it would add its file to the bytes before the first view.
 * Machinery pass 31 (D161): the north-west end piece (cap and strap) loads late with the cap, for the same reason.
 * Machinery pass 32 (QA round 16 N3): the standing runs on the piston benches (prop.bg.wip.pr_stand) load late too.
 * Lighting pass 33 put the cap and the north-west end into the bake record; the bake check takes their recorded
 * hash before the first view and loadLate() checks the real one (bgLate.ts, D171 1d).
 * Machinery pass 33: the loose small parts, the cans of parts and the sheet-iron work-slide load late too (probe-lit).
 * Environment pass env-pistonbench (D199): the piston-and-rod benches' vises and the inspector's block load late too.
 * Machinery pass mach-blockg (D202 ruling 2): the State B part supply at the vises (pistons, rods, oil box) too.
 */
export const BG_LATE_ASSETS: ReadonlySet<string> = new Set(["mach.bg.pipe_r112_cap", "mach.bg.pipe_r112_nw_end", "prop.bg.wip.pr_stand", "prop.bg.wip.litter", "prop.bg.can_parts", "prop.bg.work_slide_sheet", "prop.bg.vise_piston", "prop.bg.inspect_block", "prop.bg.wip.piston_pins", "prop.bg.wip.piston_pin_out", "prop.bg.wip.rods", "prop.bg.oil_box"]);

/**
 * D171 second part C: background assets that cast no key shadow. Small late dressing on bench tops and the floor is
 * under instancing.ts KEY_CASTER_TOP_M and so would cast by default; at R110 on high the pass-33 pieces added
 * +106,104 whole-frame triangles, mostly in the shadow passes, for contact shadows of pieces a few inches high that
 * the probes' light already darkens. They still receive shadows. The work-slide is in the list: a trough on the
 * bench top whose shadow falls on the bench under it.
 */
export const BG_NO_SHADOW_ASSETS: ReadonlySet<string> = new Set(["prop.bg.wip.pr_stand", "prop.bg.wip.litter", "prop.bg.can_parts", "prop.bg.work_slide_sheet", "prop.bg.vise_piston", "prop.bg.inspect_block", "prop.bg.wip.piston_pins", "prop.bg.wip.piston_pin_out", "prop.bg.wip.rods", "prop.bg.oil_box"]);

/**
 * mach-clutter (D215 side finding: R110 lower left and R112 left edge differ between Blender's scene and the runtime).
 * The background layer is drawn from lod1 up on every tier (world.ts updateCulling), while Blender's copy of the scene
 * (render_line.load_asset, light_pass.py, the ceiling-pt renders) takes lod0. For most assets the two levels look
 * alike; the inspector's sorting shelves are not: their lod1 replaces each shelf's row of standing assemblies by one
 * solid block (build_background.py sort_shelves), so at R110 (3 ft from the lens) the runtime draws a crate-like
 * stack of boxes where the path trace shows the open pipe frame with assemblies, and at R112's left edge the open rack
 * is missing. Assets listed here are drawn by the tier's own bands (lod0 near) and warmed from lod0; the rest of the
 * layer keeps the lod1 floor. Two placements (State B); about +1,800 triangles each and one draw call more within the
 * lod1 distance (18 m on high).
 *
 * Empty since D219 option (b) (2026-12-21): at lod0 the shelves' 8-sided stand-in assemblies read as granite pedestals
 * 3 ft from the R110 lens (docs/qa/dev_mach_clutter.md), so the runtime draws main's lod1 again. The detailed lod0
 * waits in the night re-bake queue (world/lighting/rebake_queue/mach-clutter_sort_shelves.patch), which puts the asset
 * back here.
 *
 * light-rebake53 (combined re-bake, D212/D232): the patch is applied and the detailed lod0 rebuilt and packed
 * (5,140 triangles, UV2 pass at LM_PX 128, 1,565 islands); the asset is back.
 */
export const BG_LOD0_ASSETS: ReadonlySet<string> = new Set<string>(["prop.bg.sort_shelves"]);

/** Bake record of the background (lightmap.json background.assets): id -> { sha256 } (or a bare hash). */
export type BakeAssets = Record<string, unknown>;

/**
 * Hashes for Lighting.verifyBackground before the first view: early ids from `loaded(id)` (which
 * may fetch), late ids from the record itself, never fetched. `loaded` is not called for late ids.
 */
export async function hashesBeforeFirstView(bakeAssets: BakeAssets, late: ReadonlySet<string>, loaded: (id: string) => Promise<string | null>): Promise<Record<string, string | null>> {
  const out: Record<string, string | null> = {};
  for (const id of Object.keys(bakeAssets)) out[id] = late.has(id) ? recordedHashIn(bakeAssets[id]) : await loaded(id);
  return out;
}

export interface LateHashResult {
  /** Late ids whose loaded file is not the one the bake was made for: drawn probe-lit. */
  mismatched: string[];
  /** One gap line per mismatch (World.gaps / scene().gaps). */
  gaps: string[];
}

/**
 * After the late files are loaded: compares each late id that is in the bake record with its real
 * hash. Ids not in the record are probe-lit anyway and are not checked; ids that failed to load are
 * reported missing by the caller.
 */
export function checkLateHashes(bakeAssets: BakeAssets | null, got: Record<string, string | null | undefined>): LateHashResult {
  const mismatched: string[] = [];
  const gaps: string[] = [];
  if (!bakeAssets) return { mismatched, gaps };
  for (const [id, have] of Object.entries(got)) {
    if (!(id in bakeAssets) || have == null) continue;
    const want = recordedHashIn(bakeAssets[id]);
    if (want !== have) {
      mismatched.push(id);
      gaps.push(`lighting: late background asset ${id} drawn by the probes: loaded file ${have.slice(0, 12)} is not the baked one ${want ? want.slice(0, 12) : "(no recorded hash)"}`);
    }
  }
  return { mismatched, gaps };
}

/**
 * Placements of one asset split into those drawn with the bg atlas (a rect in the record for this
 * asset, bake on, asset not probe-only) and the rest (probe-lit).
 */
export function splitBaked<P extends { id: string; asset: string }>(list: readonly P[], bakedOn: boolean, rects: Record<string, { asset: string }>, probeOnly: ReadonlySet<string>): { withST: P[]; without: P[] } {
  const withST = bakedOn ? list.filter((p) => !probeOnly.has(p.asset) && rects[p.id]?.asset === p.asset) : [];
  const without = list.filter((p) => !withST.includes(p));
  return { withST, without };
}
