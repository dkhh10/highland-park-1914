# Environment pass dado-uv2: lightmap borrowers may not share texels across facings (D169 fault 1)

Branch `env-pass-dado-uv2`. Environment builder, 2026-12-16. Everything below is measured on
the files of this branch and on the files of `main` at c1bc4ca8 (extracted with `git archive`
into `build/dado/before/`). Nothing was re-baked; no Cycles, no browser run. Part 2 and the
resume (2026-12-17) are measured against `main` at fa695bc7 (`build/dado/main_fa695/`).

## Part 2 (density recovery) and resume: status

Second part ordered by the lead (D172): islands per facing group, a smaller gap for small
islands, texel density within 15 % of `main` per asset LOD, no lightmap resolution increase, no
byte increase beyond noise, rebuild of the baked background assets. Part 2 was started by a
first agent (commit fe5fd53a: facing clusters, per-cluster cut, grouped two-level packing) and
stopped by the lead (WIP commit 2473b00b). This resume merged `main` at fa695bc7 (machinery pass
33's three new background assets, frontend D171) and finished it. `main` has since moved to
09477ccd (crowd pass r32); none of its changes touch these files. Sections 1 to 5 below are
part 1's record; their numbers are superseded by this section where they differ.

**Short result.** The facing rule now holds on every asset with a lightmap UV2 (119 of 119,
all builders rebuilt), geometry and UV0 are unchanged on every rebuilt file, no lightmap
resolution went up. The density order is **not met**: 34 of 119 assets have lod0 below
0.85 x `main` (105 of 346 asset LODs), and GLB bytes grew on 43 assets beyond noise (+9.0 % over all). Where it fails
and why is below; I did not find a packing that meets it under the rule, and I did not prove
that none exists.

### Verification of the WIP commit (2473b00b)

Its assets were built by a job that was still running when the agent was stopped. A fresh build
of the WIP code on the merged branch (job `build/dado/run_all2.sh`, log ending `exit 0`)
differs from the committed files in TEXCOORD_1 of lower LODs in 11 files (`env.shop.drop_cord`
lod2, `mach.shafting.pulley.d24`/`d36` lod1-2, `prop.line.pipe_bench_20ft` lod1-2,
`mach.bg.drill_press`/`duct_run`/`miller`/`prop.bg.wip.piston_rod_block` lod2,
`mach.bg.pipe_column`/`prop.bg.rack_stock` lod1) and in all LODs of `prop.bg.work_slide`;
positions, normals, UV0 and indices are identical in all (`compare_glb_geometry.ts`). So the WIP
assets were not a reproducible build of the WIP code (consistent with the code having been edited
after the last complete build at 16:27). The fresh build was committed as 9ed73b94 and is the
"fresh" column below. In that build `env.johnR.sash.16x8_5_vent` **failed its own
`lightmap_check`** (pass False: its layout fell back to the gap of bake scale 1 while John R
bakes it at 32 texels, scale 0.5); the 5.75 texels/m it shows there are not a valid layout.

### What changed in the packer (resume)

`world/blender/build_env.py`, all reported in the build logs (`[lm]` line per asset):

1. **Smaller gap for small islands** (`LM_GAP_SMALL_SIDE_PX` = 8 baked texels): a packed block
   (one facing cluster's islands, or one island spanning clusters) whose shorter side is under
   8 baked texels keeps only the gap `lightmap_check` requires, 2 x ceil(LM_PAD_PX / bake
   scale) + 3 layout texels (7 at scale 1, 11 at 0.5, 7 at the background's 1.5, where it was
   already 7), instead of LM_GAP_PX (8 / 16). Each block carries half its gap on every side, so
   two large blocks stay LM_GAP_PX apart. The cost is the low tier's half-size read between two
   small blocks (5 instead of 6 free texels, see the LM_GAP_SAME_PX comment); the LM_PAD_PX = 2
   free texels of world_scene.md section 6 hold everywhere (`lightmap_check` passes on all 119).
2. **Block shapes**: besides part 2's square blocks, full-width bands (long strips) and narrow
   columns (many short pieces). The density is searched per variant and the densest kept; part
   2's layout is searched first, exactly as before, and the others only above it, so no asset
   gets a lower packing density than part 2 gave for the same island choice. (A first version
   that let any variant satisfy one search lost density on some assets because feasibility is not
   monotone in the density; replaced.)
3. **Scale fallback kept as part 2 had it**: an asset no bake uses still gets the smaller-gap
   scales (2, 4) only when part 2's layout fits nowhere at its own scale; a baked asset keeps the
   first scale that fits (its fallback, scale 1, fails the bake's gap: that was the vent's
   failure above).
4. **Cut choice**: of the six cuts, those within 3 % of the densest (LM_MODE_TIE) count as
   equal and the one with the fewest packed islands wins (fewer UV seams: fewer split vertices,
   and larger islands for the lower LODs). Without it `env.shop.screen_canvas.20ft` took 'box+refine'
   (9.60 texels/m, 87 islands) over 'none' (9.43, 8 islands) and its lod2 sheet became a line in
   UV (check_lod_uv2 failed).
5. **Lower LODs** (`lightmap_transfer`): a lower-LOD face that maps to a sliver in UV now takes,
   of the lod0 islands facing its way within its reach, the one whose mapping gives it the
   largest UV area, and the affine fallback (part 2) now applies to islands spanning several
   clusters too. Without it `env.shop.panel_pale.7ft`, `screen_canvas.20ft` and
   `tarpaulin_band` lod2 failed check_lod_uv2 (sagging canvas: one flat lod2 sheet over many
   lod0 facets cut into islands).
6. **Upper bound per asset** (reported, never used to choose): `compute_cand` run once more with
   every face its own island lists, for each face, the faces it may borrow from under the rule;
   in every connected group of that relation at least one face owns texels, so the own area is at
   least the sum of each group's smallest face and no layout beats U / sqrt(own area) texels per
   metre (U = px - 2 x edge; no gaps, perfect packing, so it is loose). `ownAreaMin_m2`,
   `densityBound_px_per_m` in the build reports and the `[lm]` lines. A per-cluster estimate with
   gaps (`densityEstimateWithGaps_px_per_m`) is printed too but is NOT a bound (an island spanning
   several clusters needs one gap, not one per cluster, and beats it on `env.shop.column`).
   `env.shop.column_mark` exceeds the strict bound because it keeps its `main` layout with fold
   overlaps (part 1, section 2); the bound assumes no overlap.

7. **Facing limits 0.5 and 2 deg inside the check's.** `LM_BORROW_DEG` 15 -> 14.5: two borrowers on
   either side of one owner may read the same texel; at 15 deg each they are 30 deg apart, exactly the
   check's limit, and `mach.chassis.side_press` (a 24-sided ring, faces +-15 deg) failed the check
   with 30.2 deg in the first complete build (1 texel). The fold-overlap test (part 1) now refuses
   faces more than `LM_FOLD_STRICT_DEG` = 28 deg apart (was 30) for the same reason (polygon normals
   in the packer, triangle normals in the check).
8. **Shop instance-atlas layouts span the atlas again.** With the small-block gap a large block at
   the border started half a gap difference (0.5 texel) inside, and `world/test/uv2Layout.test.ts`
   (D036 item 5a: layout bounds = [4, N - 4] texels to 0.5 texel) failed on `env.craneway.bay` and
   `env.wall.bay_2storey`. For the nine assets of the shop instance atlas only, the chosen layout is
   moved to 0 and scaled up uniformly to fill U (positions and density; gaps grow). Only environment
   assets are in that atlas, so only the environment builder was rebuilt after it (6 files changed).
9. `world/tools/compare_glb_geometry.ts` also hashes (position, NORMAL to 1e-3) per corner, so the
   geometry proof below covers normals; it covered positions, UV0 and indices (triangle corner sets
   with winding) before.

Not changed: the borrowing rule itself (part 1, apart from 14.5 deg), LM_PAD_PX, LM_GAP_PX for large
blocks, LM_CLUSTER_DEG (15 deg, so any two faces of one block are within the check's 30 deg), atlas
sizes (`atlasPx`) and every bake's texel counts.

### Checks as measured (final tree: job `build/dado/run_all10.sh`, all five builders, `exit 0`, then `build/dado/run_env11.sh`, environment only, `exit 0`)

| check | `main` fa695bc7 | branch |
|---|---|---|
| `npx tsx world/tools/check_uv2_facing.ts` (lod0, gated) | 93 asset LODs fail | **0 of 119 fail** (exit 0) |
| same, `--lods` (lower LODs, not gated) | 292 asset LODs, 285,372 texels | 58 asset LODs, 8,300 texels |
| `npx tsx world/tools/check_lod_uv2.ts --all` | 0 fail | **0 of 119 fail** (exit 0) |
| build-time `lightmap_check` (`[uv2]` / UV2 check lines) | - | 119 of 119 pass (env 31, John R 9, bg 44, magneto 15, chassis 20) |
| `npx vitest run` | - | 1027 pass, 4 skipped, **1 fail**: `johnRLight.test.ts` SHA-256 of the John R fabric assets (expected: their bake hash is stale, see below) |
| `npm run typecheck` | - | exit 0 |

`world/test/uv2Facing.test.ts` now gates every asset with a lightmap UV2 (119; it expected at least
115) instead of the environment's; it passes. Machinery pass 33's assets (`prop.bg.wip.litter`,
`prop.bg.can_parts`, `prop.bg.work_slide_sheet`) are in the rebuild (`[lm]` lines in the log) and pass.

### Texel density against `main`

Metric: per triangle atlasPx x sqrt(UV2 area / area); area-weighted median per asset LOD (and p10,
in `build/dado/dens_final4.jsonl`), borrowers included, `main` from `git archive` of fa695bc7
(`build/dado/main_fa695/`). Measured by `build/dado/density_lod.ts`, tabulated by
`build/dado/final_tables.py`.

| builder | assets | asset LODs | lod0 ratio min | lod0 ratio median | lod0 below 0.85 | all LODs below 0.85 |
|---|---|---|---|---|---|---|
| build_background | 44 | 129 | 0.12 | 1.02 | 15 | 46 |
| build_chassis | 20 | 60 | 0.77 | 1.51 | 2 | 6 |
| build_env | 31 | 91 | 0.34 | 1.28 | 9 | 28 |
| build_johnr | 9 | 21 | 0.24 | 1.71 | 1 | 3 |
| build_magneto | 15 | 45 | 0.16 | 0.95 | 7 | 22 |
| all | 119 | 346 | 0.12 | 1.17 | 34 | 105 |

Worst asset LOD: prop.bg.wip.pr_pile lod2 (0.07). Lightmap resolution (atlasPx) increases: none.

### Why the density order is not met, asset by asset class

The rule took away what `main` used to reach its numbers: on `main`, every face that was not
packed shared the texels of the nearest packed face whatever its facing, so a 64-texel layout
could hold 2 to 8 islands and give them most of the atlas. Under the rule a face only borrows
from a same-facing surface within 0.25 m that it can see, and on thin or many-part assets
almost no face can (build logs: `facesNoVisibleSameFacing`, `ownAreaMin_m2`). Every facing group
then needs its own block, and blocks need the full gap between them. Classes:

- **Sashes** (`env.wall.sash.*`, `env.johnR.sash.16x8_5_vent`): 120 to 190 islands in 6 to 10
  facing groups at 64 texels. `env.wall.sash.16x8_5` and the vent are baked by John R at 32
  texels (bake scale 0.5), so every gap is 16 layout texels (11 for small blocks) in a
  64-texel layout: the gaps alone take most of it. The strict bound (no gaps) is above 0.85 x
  `main` for all four, so infeasibility is not proven; the measured limiter is the gap.
  `env.wall.sash.14x10` and `.16x11_5` are not baked by any bake (probe-lit): their density has
  no runtime effect today.
- **Spoked pulleys, barrel, pipe bench, wheels** (`mach.shafting.pulley.*`, `prop.barrel.parts`,
  `prop.line.pipe_bench_20ft`, `prop.bg.wheel_spoked`): 20 to 30 facing groups of small facets
  (spokes, staves, pipe facets) at 64 texels, background bake at 1.5 x (gap 7). 0.5 to 0.6 x
  `main`.
- **Heaps and racks of small parts** (`prop.bg.wip.*` heaps, `prop.bg.tote_assemblies`,
  `prop.bg.sort_shelves`, `prop.truck.stock_load`, `prop.johnr.tank_stock`, `prop.box.tote`,
  `prop.bin.trough.short`, `mach.magneto.line_b.tail`, `mach.magneto.slide_a.end` 0.59,
  `prop.board.magnets16` 0.73): hundreds to thousands of islands (3,818 on
  `tank_stock`) in up to 100 facing groups at 64 or 128 texels. 0.1 to 0.8 x `main`. On `main`
  these had 2 to 30 islands and thousands of borrowing faces (`stock_load` 4,907) reading
  texels of other facings; their `main` density was largely that sharing (`prop.bg.wip.rod_parts`
  lod0 on `main`: more than half its area degenerate in UV, median 0).
- **Lower LODs** (71 more asset LODs below 0.85 than lod0s): `lightmap_transfer` maps a lower-LOD
  face onto one lod0 island; where one lod2 face covers facets of several lod0 islands it gets one
  island's texels, compressed (worst `prop.bg.wip.pr_pile` lod2 0.07, `pr_stand` lod2 0.09).
  `check_lod_uv2` passes on all of them (no degenerate group).
- **Near misses**: `env.shop.lamp_pendant` 0.84, `prop.bg.can_parts` 0.82,
  `prop.bg.wip.mill_work` 0.82, `prop.bg.wip.piston_rod_block`
  0.79, `prop.bg.rack_flywheel_fill` 0.77, `mach.chassis.exhaust_hood` 0.77,
  `prop.skid.flywheel` 0.80, `prop.johnr.tank_stock` 0.78.

For every asset below 0.85 the strict bound is above 0.85 x `main` where it was computed (1.18 to
13 x `main`; skipped on meshes over 3,000 faces: `prop.johnr.tank_stock`, `prop.truck.stock_load`): the rule alone does not forbid the target; what the packer
loses is gaps and packing of many small blocks. Whether a better packer could reach 0.85 on them
is **not determined**. Two levers I did not take because they are not mine or change the
contract: a larger `texelsPerInstance` / bake scale (lighting's files; the order excludes a
resolution increase), and a smaller LM_GAP_PX or LM_PAD_PX for all blocks (world_scene.md section
6 and the low tier's half-size read).

Where density went **up** (median lod0 ratio 1.17 over all 119): on 74 assets, mostly where
`main` packed few islands and squeezed the rest, or one long island capped the atlas (part 2's
squeeze), e.g. `mach.chassis.rail_bay.*` 3.1 x, `env.johnR.platforms_B` 1.8 x,
`env.shop.girder.20ft` 1.6 x.

### Per asset (lod0 median main -> branch, ratio; lod1, lod2 ratio; strict bound; bytes)

| asset | builder | baked by | px | lod0 main | lod0 branch | lod0 ratio | lod1 | lod2 | bound (strict) | bound / main | glb bytes main -> branch |
|---|---|---|---|---|---|---|---|---|---|---|---|
| env.bldg.johnR.exterior | build_johnr | John R | 1024 | 4.38 | 8.12 | 1.85 | - | - | 8.2 | 1.87 | 7720 -> 7756 (+36) |
| env.bldg.johnR_fa.shafts | build_johnr | John R | 512 | 25.45 | 25.27 | 0.99 | - | - | 30.63 | 1.20 | 8956 -> 8928 (-28) |
| env.bldg.johnR_fa.shell | build_johnr | John R | 2048 | 15.21 | 22.54 | 1.48 | - | - | 23.7 | 1.56 | 22236 -> 22148 (-88) |
| env.bldg.shop_se.shell | build_env | shop shell | 2048 | 28.86 | 35.22 | 1.22 | - | - | 48.29 | 1.67 | 36576 -> 36512 (-64) |
| env.craneway.bay | build_env | shop inst | 128 | 2.40 | 3.67 | 1.53 | 1.53 | 1.53 | 5.8 | 2.42 | 46764 -> 46388 (-376) |
| env.johnR.bay.east | build_johnr | John R | 256 | 4.38 | 9.60 | 2.19 | 2.19 | 2.19 | 14.02 | 3.20 | 41120 -> 41168 (+48) |
| env.johnR.bay.east_closed | build_johnr | John R | 128 | 1.94 | 3.31 | 1.71 | 1.71 | 1.71 | 5.91 | 3.05 | 34484 -> 35380 (+896) |
| env.johnR.bay.east_door | build_johnr | John R | 256 | 4.14 | 9.60 | 2.32 | 2.32 | 2.32 | 13.98 | 3.38 | 40188 -> 40252 (+64) |
| env.johnR.column | build_johnr | John R | 128 | 19.06 | 19.75 | 1.04 | 1.01 | 1.01 | 34.22 | 1.80 | 13560 -> 13420 (-140) |
| env.johnR.platforms_B | build_johnr | John R | 512 | 15.78 | 29.09 | 1.84 | 1.84 | 1.85 | 48.01 | 3.04 | 52144 -> 52832 (+688) |
| env.johnR.sash.16x8_5_vent | build_johnr | John R | 64 | 11.48 | 2.75 | 0.24 ** | 0.24 ** | 0.24 ** | 16.14 | 1.41 | 25936 -> 26568 (+632) |
| env.shop.column | build_env | shop inst | 40 | 4.80 | 5.40 | 1.13 | 1.13 | 1.13 | 18.29 | 3.81 | 11800 -> 11856 (+56) |
| env.shop.column_mark | build_env | shop inst | 12 | 3.53 | 4.53 | 1.28 | 1.29 | 1.29 | 5.13 | 1.45 | 11252 -> 11324 (+72) |
| env.shop.drop_cord | build_env | none | 64 | 27.04 | 53.29 | 1.97 | 1.95 | 0.65 ** | 190.33 | 7.04 | 18108 -> 18148 (+40) |
| env.shop.girder.20ft | build_env | shop inst | 40 | 2.45 | 3.83 | 1.57 | 1.57 | 7.19 | 9.99 | 4.08 | 11500 -> 11492 (-8) |
| env.shop.hanging_dark | build_env | none | 64 | 12.10 | 13.28 | 1.10 | 1.10 | 1.10 | 21.2 | 1.75 | 18304 -> 18288 (-16) |
| env.shop.lamp_pendant | build_env | shop bg | 64 | 33.25 | 27.96 | 0.84 ** | 0.84 ** | 0.84 ** | 87.28 | 2.62 | 28952 -> 28888 (-64) |
| env.shop.panel_pale.7ft | build_env | none | 64 | 11.78 | 18.08 | 1.53 | 1.53 | 0.91 | 58.68 | 4.98 | 15584 -> 15616 (+32) |
| env.shop.pipe_hung.20ft | build_env | none | 64 | 9.11 | 13.13 | 1.44 | 1.42 | 1.43 | 106.41 | 11.68 | 21024 -> 21100 (+76) |
| env.shop.pipe_run.20ft | build_env | none | 64 | 9.01 | 18.00 | 2.00 | 2.00 | 2.01 | 204.2 | 22.66 | 15792 -> 15996 (+204) |
| env.shop.sawtooth_tile | build_env | shop inst | 80 | 3.05 | 3.27 | 1.07 | 1.07 | 1.07 | 6.45 | 2.11 | 41072 -> 40824 (-248) |
| env.shop.screen_canvas.20ft | build_env | none | 64 | 9.60 | 9.44 | 0.98 | 0.99 | 0.99 | 34.74 | 3.62 | 20000 -> 19916 (-84) |
| env.shop.tarpaulin | build_env | shop inst | 128 | 19.97 | 28.58 | 1.43 | 1.44 | 1.43 | 76.09 | 3.81 | 19908 -> 19916 (+8) |
| env.shop.tarpaulin_band | build_env | shop inst | 160 | 25.02 | 67.85 | 2.71 | 2.71 | 0.99 | 155.61 | 6.22 | 28924 -> 29496 (+572) |
| env.wall.bay_2storey | build_env | shop inst | 96 | 2.22 | 3.72 | 1.67 | 1.67 | 1.67 | 5.55 | 2.50 | 16072 -> 18608 (+2536) |
| env.wall.bay_4storey | build_env | shop inst | 128 | 2.35 | 3.71 | 1.58 | 1.58 | 1.58 | 5.86 | 2.49 | 19496 -> 19096 (-400) |
| env.wall.sash.14x10 | build_env | none | 64 | 7.88 | 5.62 | 0.71 ** | 0.71 ** | 0.71 ** | 9.38 | 1.19 | 17000 -> 17416 (+416) |
| env.wall.sash.16x11_5 | build_env | none | 64 | 6.85 | 4.92 | 0.72 ** | 0.72 ** | 0.72 ** | 8.19 | 1.20 | 18664 -> 18952 (+288) |
| env.wall.sash.16x8_5 | build_env | John R | 64 | 11.20 | 3.79 | 0.34 ** | 0.34 ** | 0.34 ** | 16.64 | 1.49 | 18300 -> 18192 (-108) |
| mach.bg.belt_drop_hung | build_background | none | 64 | 10.35 | 23.42 | 2.26 | 2.26 | 2.26 | 84.48 | 8.16 | 17116 -> 17172 (+56) |
| mach.bg.belt_jack | build_background | none | 64 | 21.19 | 59.65 | 2.82 | 2.82 | 2.82 | 107.41 | 5.07 | 4028 -> 3996 (-32) |
| mach.bg.belt_jack_2ft | build_background | none | 64 | 22.59 | 68.32 | 3.02 | 3.02 | 3.02 | 105.03 | 4.65 | 4036 -> 4016 (-20) |
| mach.bg.belt_jack_8ft | build_background | none | 64 | 9.19 | 39.76 | 4.33 | 4.33 | 4.33 | 61.29 | 6.67 | 4012 -> 4004 (-8) |
| mach.bg.chain_elevator | build_background | shop bg | 256 | 6.92 | 30.14 | 4.35 | 4.36 | 4.35 | 63.56 | 9.18 | 42528 -> 42720 (+192) |
| mach.bg.drill_press | build_background | shop bg | 128 | 37.05 | 36.10 | 0.97 | 0.97 | 0.84 ** | 75.17 | 2.03 | 37964 -> 38748 (+784) |
| mach.bg.duct_run | build_background | none | 64 | 4.30 | 4.60 | 1.07 | 1.06 | 1.07 | 24.18 | 5.62 | 43144 -> 43620 (+476) |
| mach.bg.lathe | build_background | shop bg | 128 | 18.59 | 21.97 | 1.18 | 1.18 | 1.18 | 47.42 | 2.55 | 49852 -> 50928 (+1076) |
| mach.bg.miller | build_background | shop bg | 128 | 22.13 | 25.78 | 1.16 | 1.16 | 1.17 | 48.19 | 2.18 | 44600 -> 46772 (+2172) |
| mach.bg.motor_test_block | build_background | none | 128 | 19.74 | 21.44 | 1.09 | 1.09 | 0.97 | 54.59 | 2.77 | 81692 -> 81656 (-36) |
| mach.bg.pipe_6in_r112 | build_background | shop bg | 64 | 14.64 | 29.23 | 2.00 | 1.99 | 1.99 | 49.29 | 3.37 | 11104 -> 11192 (+88) |
| mach.bg.pipe_column | build_background | shop bg | 64 | 17.54 | 18.94 | 1.08 | 1.10 | 1.08 | 120.19 | 6.85 | 29920 -> 31108 (+1188) |
| mach.bg.pipe_drop | build_background | shop bg | 64 | 41.86 | 63.18 | 1.51 | 1.49 | 1.50 | 263.09 | 6.28 | 13868 -> 13928 (+60) |
| mach.bg.pipe_lattice | build_background | none | 64 | 3.92 | 3.83 | 0.98 | 0.98 | 0.98 | 33.12 | 8.46 | 46924 -> 47304 (+380) |
| mach.bg.pipe_r112_cap | build_background | shop bg | 64 | 85.15 | 118.20 | 1.39 | 1.39 | 1.39 | 210.4 | 2.47 | 12960 -> 12784 (-176) |
| mach.bg.pipe_r112_nw_end | build_background | shop bg | 64 | 45.50 | 57.53 | 1.26 | 1.26 | 1.26 | 166.97 | 3.67 | 17080 -> 16952 (-128) |
| mach.bg.shaft_hung.20ft | build_background | none | 64 | 9.12 | 17.45 | 1.91 | 1.97 | 1.91 | 48.63 | 5.33 | 20860 -> 20976 (+116) |
| mach.chassis.drive.l13 | build_chassis | none | 128 | 10.77 | 14.58 | 1.35 | 1.35 | 1.35 | 32.01 | 2.97 | 85828 -> 89992 (+4164) |
| mach.chassis.drive.l2 | build_chassis | none | 128 | 10.87 | 13.96 | 1.28 | 1.28 | 1.28 | 31.91 | 2.94 | 86268 -> 87824 (+1556) |
| mach.chassis.exhaust_hood | build_chassis | none | 64 | 10.69 | 8.26 | 0.77 ** | 0.77 ** | 0.77 ** | 20.46 | 1.91 | 34116 -> 34192 (+76) |
| mach.chassis.hoist.rail | build_chassis | none | 64 | 8.87 | 18.02 | 2.03 | 2.03 | 2.03 | 55.54 | 6.26 | 15544 -> 15652 (+108) |
| mach.chassis.idler.l13 | build_chassis | none | 128 | 16.80 | 25.96 | 1.55 | 1.55 | 1.54 | 90.26 | 5.37 | 81280 -> 83296 (+2016) |
| mach.chassis.idler.l2 | build_chassis | none | 128 | 14.65 | 27.26 | 1.86 | 1.86 | 1.86 | 89.69 | 6.12 | 82000 -> 83192 (+1192) |
| mach.chassis.platform.bent | build_chassis | none | 64 | 7.99 | 14.56 | 1.82 | 1.82 | 1.82 | 31.22 | 3.91 | 14188 -> 16808 (+2620) |
| mach.chassis.platform.deck | build_chassis | none | 128 | 8.63 | 17.70 | 2.05 | 2.05 | 2.05 | 43.12 | 4.99 | 45436 -> 45832 (+396) |
| mach.chassis.radiator_platform | build_chassis | none | 128 | 10.04 | 14.81 | 1.47 | 1.48 | 1.48 | 38.05 | 3.79 | 51664 -> 51648 (-16) |
| mach.chassis.radiator_platform.narrow | build_chassis | none | 128 | 9.54 | 15.67 | 1.64 | 1.64 | 1.64 | 38.84 | 4.07 | 64524 -> 63992 (-532) |
| mach.chassis.rail_bay.l13 | build_chassis | none | 128 | 10.74 | 32.94 | 3.07 | 3.07 | 3.07 | 94.07 | 8.76 | 36192 -> 36580 (+388) |
| mach.chassis.rail_bay.l2 | build_chassis | none | 128 | 10.74 | 33.41 | 3.11 | 3.11 | 3.11 | 93.82 | 8.74 | 36308 -> 36732 (+424) |
| mach.chassis.roller_frame.l13 | build_chassis | none | 128 | 10.56 | 20.45 | 1.94 | 1.59 | 1.34 | 48.86 | 4.62 | 90092 -> 89416 (-676) |
| mach.chassis.roller_frame.l2 | build_chassis | none | 128 | 10.50 | 20.40 | 1.94 | 1.58 | 1.34 | 48.72 | 4.64 | 90236 -> 89588 (-648) |
| mach.chassis.side_press | build_chassis | none | 128 | 13.42 | 18.38 | 1.37 | 1.37 | 1.37 | 42.91 | 3.20 | 49248 -> 54352 (+5104) |
| mach.chassis.side_track | build_chassis | none | 128 | 22.50 | 29.96 | 1.33 | 1.33 | 1.33 | 76.94 | 3.42 | 60196 -> 62328 (+2132) |
| mach.chassis.starter.l13 | build_chassis | none | 128 | 16.95 | 15.54 | 0.92 | 0.92 | 0.92 | 41.88 | 2.47 | 73100 -> 92224 (+19124) |
| mach.chassis.starter.l2 | build_chassis | none | 128 | 16.95 | 14.65 | 0.86 | 0.86 | 0.86 | 41.4 | 2.44 | 73104 -> 76080 (+2976) |
| mach.magneto.line_b.bay | build_magneto | none | 128 | 29.28 | 47.82 | 1.63 | 1.63 | 1.63 | 114.83 | 3.92 | 17480 -> 18664 (+1184) |
| mach.magneto.line_b.drive | build_magneto | none | 128 | 28.99 | 32.37 | 1.12 | 1.12 | 1.12 | 93.63 | 3.23 | 120268 -> 121384 (+1116) |
| mach.magneto.line_b.ledge | build_magneto | none | 64 | 30.42 | 40.65 | 1.34 | 1.34 | 1.34 | 277.06 | 9.11 | 20412 -> 20428 (+16) |
| mach.magneto.line_b.pipe_bay | build_magneto | none | 128 | 47.14 | 47.59 | 1.01 | 1.01 | 0.67 ** | 136.06 | 2.89 | 57080 -> 58044 (+964) |
| mach.magneto.line_b.tail | build_magneto | none | 64 | 29.26 | 4.75 | 0.16 ** | 0.16 ** | 0.17 ** | 47.17 | 1.61 | 116592 -> 115216 (-1376) |
| mach.magneto.slide_a.bay | build_magneto | none | 128 | 53.46 | 50.69 | 0.95 | 0.95 | 0.95 | 137.2 | 2.57 | 56856 -> 62312 (+5456) |
| mach.magneto.slide_a.end | build_magneto | none | 64 | 42.52 | 25.24 | 0.59 ** | 0.60 ** | 0.60 ** | 105.3 | 2.48 | 42256 -> 41812 (-444) |
| mach.shafting.belt_drop | build_env | none | 64 | 9.66 | 24.84 | 2.57 | 2.57 | 2.57 | 71.6 | 7.41 | 17752 -> 17692 (-60) |
| mach.shafting.belt_drop.d14 | build_env | none | 64 | 13.81 | 31.03 | 2.25 | 2.25 | 2.25 | 108.49 | 7.86 | 17272 -> 17240 (-32) |
| mach.shafting.countershaft | build_env | none | 64 | 3.43 | 7.70 | 2.24 | 2.24 | 2.22 | 32.49 | 9.48 | 59100 -> 61652 (+2552) |
| mach.shafting.line_shaft.20ft | build_env | none | 64 | 9.04 | 16.62 | 1.84 | 1.86 | 1.86 | 43.29 | 4.79 | 18632 -> 18632 (+0) |
| mach.shafting.pulley.d14 | build_env | none | 64 | 89.81 | 48.24 | 0.54 ** | 0.51 ** | 0.09 ** | 114.52 | 1.28 | 14300 -> 14060 (-240) |
| mach.shafting.pulley.d24 | build_env | shop bg | 64 | 49.00 | 26.50 | 0.54 ** | 0.55 ** | 0.22 ** | 78.18 | 1.60 | 19188 -> 20960 (+1772) |
| mach.shafting.pulley.d36 | build_env | shop bg | 64 | 37.73 | 19.72 | 0.52 ** | 0.52 ** | 0.17 ** | 52.94 | 1.40 | 19056 -> 21508 (+2452) |
| prop.barrel.parts | build_env | shop bg | 64 | 25.09 | 13.37 | 0.53 ** | 0.31 ** | 0.30 ** | 93.87 | 3.74 | 32196 -> 36564 (+4368) |
| prop.bench.work | build_magneto | shop bg | 64 | 9.84 | 10.05 | 1.02 | 1.02 | 1.02 | 18.8 | 1.91 | 13904 -> 13632 (-272) |
| prop.bg.bench_flat | build_background | shop bg | 128 | 13.89 | 14.23 | 1.02 | 1.02 | 1.02 | 35.23 | 2.54 | 35956 -> 40976 (+5020) |
| prop.bg.bench_motor | build_background | shop bg | 128 | 13.89 | 15.45 | 1.11 | 1.11 | 1.11 | 33.25 | 2.39 | 21208 -> 25804 (+4596) |
| prop.bg.can_parts | build_background | none | 64 | 65.03 | 53.16 | 0.82 ** | 0.82 ** | 0.83 ** | 122.99 | 1.89 | 19944 -> 16560 (-3384) |
| prop.bg.cloth_draped | build_background | none | 64 | 52.14 | 51.97 | 1.00 | 1.00 | 1.00 | 983.02 | 18.85 | 17072 -> 17480 (+408) |
| prop.bg.line_pipe_27 | build_background | none | 64 | 4.58 | 5.93 | 1.30 | 1.30 | 1.30 | 25.88 | 5.65 | 28552 -> 28708 (+156) |
| prop.bg.pile_castings | build_background | shop bg | 64 | 11.49 | 9.89 | 0.86 | 0.86 | 6.77 | 30.78 | 2.68 | 29284 -> 28788 (-496) |
| prop.bg.pipe_stanchion | build_background | none | 64 | 17.82 | 35.85 | 2.01 | 2.01 | 2.01 | 228.61 | 12.83 | 12060 -> 12216 (+156) |
| prop.bg.rack_flywheel | build_background | shop bg | 128 | 15.42 | 14.19 | 0.92 | 0.92 | 0.91 | 24.48 | 1.59 | 237568 -> 238192 (+624) |
| prop.bg.rack_flywheel_fill | build_background | none | 64 | 10.66 | 8.20 | 0.77 ** | 0.77 ** | 0.72 ** | 21.28 | 2.00 | 106824 -> 106896 (+72) |
| prop.bg.rack_stock | build_background | shop bg | 128 | 21.23 | 13.85 | 0.65 ** | 0.65 ** | 0.56 ** | 25.1 | 1.18 | 97260 -> 111060 (+13800) |
| prop.bg.sort_shelves | build_background | shop bg | 64 | 16.01 | 2.44 | 0.15 ** | 0.15 ** | 0.15 ** | 46.59 | 2.91 | 76268 -> 76608 (+340) |
| prop.bg.tote_assemblies | build_background | shop bg | 64 | 44.39 | 10.11 | 0.23 ** | 0.23 ** | 0.28 ** | 67.71 | 1.53 | 43612 -> 56268 (+12656) |
| prop.bg.trough_27 | build_background | none | 64 | 14.53 | 25.68 | 1.77 | 1.77 | 1.77 | 49.82 | 3.43 | 19456 -> 19296 (-160) |
| prop.bg.wheel_spoked | build_background | none | 64 | 32.91 | 18.69 | 0.57 ** | 0.45 ** | 0.41 ** | 52.05 | 1.58 | 22692 -> 25784 (+3092) |
| prop.bg.wip.cylinder_block | build_background | shop bg | 64 | 28.36 | 20.81 | 0.73 ** | 0.73 ** | 0.73 ** | 85.92 | 3.03 | 35852 -> 36448 (+596) |
| prop.bg.wip.drill_jig | build_background | shop bg | 64 | 92.11 | 54.67 | 0.59 ** | 0.59 ** | 0.59 ** | 435.78 | 4.73 | 46288 -> 48860 (+2572) |
| prop.bg.wip.litter | build_background | none | 64 | 59.79 | 60.63 | 1.01 | 1.01 | 1.10 | 375.64 | 6.28 | 23844 -> 36024 (+12180) |
| prop.bg.wip.main_caps | build_background | shop bg | 64 | 247.24 | 99.47 | 0.40 ** | 0.40 ** | 0.34 ** | 729.21 | 2.95 | 37092 -> 38704 (+1612) |
| prop.bg.wip.mill_work | build_background | shop bg | 64 | 70.56 | 57.86 | 0.82 ** | 0.82 ** | 0.82 ** | 188.8 | 2.68 | 11676 -> 11424 (-252) |
| prop.bg.wip.piston_rod | build_background | shop bg | 64 | 143.28 | 37.71 | 0.26 ** | 0.25 ** | 0.16 ** | 353.84 | 2.47 | 69476 -> 85640 (+16164) |
| prop.bg.wip.piston_rod_block | build_background | shop bg | 64 | 26.05 | 20.57 | 0.79 ** | 0.79 ** | 0.54 ** | 173.75 | 6.67 | 62160 -> 75404 (+13244) |
| prop.bg.wip.pr_pile | build_background | shop bg | 64 | 44.43 | 5.48 | 0.12 ** | 0.12 ** | 0.07 ** | 125.3 | 2.82 | 61896 -> 78540 (+16644) |
| prop.bg.wip.pr_stand | build_background | none | 64 | 35.59 | 22.50 | 0.63 ** | 0.56 ** | 0.09 ** | 464.2 | 13.04 | 55584 -> 66668 (+11084) |
| prop.bg.wip.rod_heap | build_background | shop bg | 64 | 51.24 | 16.85 | 0.33 ** | 0.33 ** | 0.19 ** | 171.34 | 3.34 | 53516 -> 94592 (+41076) |
| prop.bg.wip.rod_parts | build_background | shop bg | 64 | 0.00 | 69.88 | - | - | - | 349.69 | - | 36408 -> 41116 (+4708) |
| prop.bg.work_slide | build_background | shop bg | 64 | 9.82 | 14.49 | 1.48 | 1.47 | 1.48 | 58.13 | 5.92 | 39204 -> 40384 (+1180) |
| prop.bg.work_slide_sheet | build_background | none | 64 | 9.82 | 12.01 | 1.22 | 1.22 | 1.22 | 58.09 | 5.91 | 30140 -> 55268 (+25128) |
| prop.bin.trough | build_magneto | none | 64 | 18.37 | 23.11 | 1.26 | 1.26 | 1.26 | 86.49 | 4.71 | 369412 -> 369176 (-236) |
| prop.bin.trough.short | build_magneto | none | 32 | 20.87 | 6.55 | 0.31 ** | 0.31 ** | 0.31 ** | 63.71 | 3.05 | 151900 -> 151924 (+24) |
| prop.board.magnets16 | build_magneto | none | 32 | 27.57 | 20.11 | 0.73 ** | 0.73 ** | 0.73 ** | 58.23 | 2.11 | 22452 -> 22632 (+180) |
| prop.box.tote | build_magneto | shop bg | 32 | 17.75 | 8.32 | 0.47 ** | 0.47 ** | 0.47 ** | 29.25 | 1.65 | 12844 -> 13264 (+420) |
| prop.chassis.wheel_rack | build_chassis | none | 64 | 11.16 | 14.55 | 1.30 | 1.30 | 1.30 | 31.73 | 2.84 | 20556 -> 20352 (-204) |
| prop.clothing.coats_on_hook | build_env | none | 64 | 15.64 | 24.13 | 1.54 | 1.54 | 1.26 | 155.37 | 9.93 | 16592 -> 17336 (+744) |
| prop.crate.parts | build_env | shop bg | 64 | 14.46 | 15.25 | 1.05 | 1.05 | 1.05 | 30.24 | 2.09 | 13512 -> 13680 (+168) |
| prop.johnr.tank_stock | build_chassis | none | 128 | 16.25 | 12.61 | 0.78 ** | 0.64 ** | 0.55 ** | - | - | 307468 -> 464032 (+156564) |
| prop.line.pipe_bench_20ft | build_env | shop bg | 64 | 8.55 | 4.30 | 0.50 ** | 0.50 ** | 0.16 ** | 15.2 | 1.78 | 46764 -> 46716 (-48) |
| prop.rack.magneto_finished | build_magneto | none | 64 | 5.40 | 8.28 | 1.53 | 1.53 | 1.53 | 30.17 | 5.58 | 55832 -> 57548 (+1716) |
| prop.skid.flywheel | build_magneto | none | 32 | 11.68 | 9.29 | 0.80 ** | 0.80 ** | 0.80 ** | 28.86 | 2.47 | 7964 -> 7568 (-396) |
| prop.truck.stock_load | build_magneto | none | 64 | 15.77 | 3.74 | 0.24 ** | 0.24 ** | 0.22 ** | - | - | 295216 -> 383740 (+88524) |

### Bytes

All 119 assets with UV2: 5526196 -> 6025556 bytes (+499360, +9.04 %); larger by more than max(256 B, 2 %): 43.
The order (no increase beyond noise) is **not met**. Cause: a UV2 seam splits a vertex in glTF; per-
facing islands have many more seams than `main`'s few islands with cross-facing borrowers. glTF
vertex count over the 486 compared mesh nodes: 321,413 -> 342,636 (+6.6 %), more on 172 nodes; positions,
triangles and indices are unchanged (below). The largest: `prop.johnr.tank_stock` +50.9 % (3,818
islands), `prop.truck.stock_load` +30.0 %, `prop.bg.wip.rod_heap` +76.8 %, `prop.bg.work_slide_sheet`
+83.4 %. The cut tie-break (item 4) reduced it where cuts tied; I found no other lever that keeps
the rule.

### Geometry and UV0 unchanged

`world/tools/compare_glb_geometry.ts build/dado/main_fa695 . <file...>` on every GLB of the branch
that differs from `main` (120 files, 486 mesh nodes, all five builders): **exit 0, 120 of 120
identical** in triangle count, distinct positions, bounds, triangle corner sets with winding,
(position, TEXCOORD_0) and (position, NORMAL) per corner. Only TEXCOORD_1 and the vertex count differ.
Output: `build/dado/geom_final.jsonl`.

### Bake hashes that no longer match (stale until the re-bake)

- shop_se instance + shell (`assets`): 10 of 10 stale: `env.shop.sawtooth_tile`, `env.shop.girder.20ft`, `env.shop.column`, `env.shop.column_mark`, `env.shop.tarpaulin`, `env.shop.tarpaulin_band`, `env.craneway.bay`, `env.wall.bay_2storey`, `env.wall.bay_4storey`, `env.bldg.shop_se.shell`
- shop_se background (`background.assets`): 34 of 34 stale: `env.shop.lamp_pendant`, `mach.bg.chain_elevator`, `mach.bg.drill_press`, `mach.bg.lathe`, `mach.bg.miller`, `mach.bg.pipe_6in_r112`, `mach.bg.pipe_column`, `mach.bg.pipe_drop`, `mach.bg.pipe_r112_cap`, `mach.bg.pipe_r112_nw_end`, `mach.shafting.pulley.d24`, `mach.shafting.pulley.d36`, `prop.barrel.parts`, `prop.bench.work`, `prop.bg.bench_flat`, `prop.bg.bench_motor`, `prop.bg.pile_castings`, `prop.bg.rack_flywheel`, `prop.bg.rack_stock`, `prop.bg.sort_shelves`, `prop.bg.tote_assemblies`, `prop.bg.wip.cylinder_block`, `prop.bg.wip.drill_jig`, `prop.bg.wip.main_caps`, `prop.bg.wip.mill_work`, `prop.bg.wip.piston_rod`, `prop.bg.wip.piston_rod_block`, `prop.bg.wip.pr_pile`, `prop.bg.wip.rod_heap`, `prop.bg.wip.rod_parts`, `prop.bg.work_slide`, `prop.box.tote`, `prop.crate.parts`, `prop.line.pipe_bench_20ft`
- johnr_fa (`assets`): 10 of 10 stale: `env.johnR.column`, `env.johnR.bay.east_closed`, `env.johnR.sash.16x8_5_vent`, `env.wall.sash.16x8_5`, `env.johnR.bay.east`, `env.johnR.bay.east_door`, `env.bldg.johnR_fa.shell`, `env.bldg.johnR.exterior`, `env.johnR.platforms_B`, `env.bldg.johnR_fa.shafts`

These draw probe-lit until the joint re-bake (lighting pass 35). The magneto and chassis assets
are in no bake.

### Not determined

- Whether any packing under the rule reaches 0.85 x `main` on the 34 assets below it. The strict
  bound says the rule alone does not forbid it on those where it was computed; it is skipped on
  bodies over 3,000 faces (`prop.johnr.tank_stock`, `prop.truck.stock_load`).
- How the lower density looks after the re-bake: no Cycles bake was run (ordered), no browser run.
- Whether the +9 % bytes matter for the load budget (checklist check 6): not measured here.
- The per-asset density metric is mine (area-weighted median), not a project metric; p10 and
  texels per metre are in the JSONL files.

## 1. The borrowing rule on `main`, and who uses it

`world/blender/build_env.py` `lightmap_pack(ob, px)` lays out TEXCOORD_1 ("Lightmap") of one
mesh at `px x px` texels:

1. each welded part is cut into one disc (minimum spanning tree over dihedral angles, folds over
   91 deg cut) and unfolded angle-based; a part whose unfolding overlaps itself on more than 1 % of
   its 160 x 160 samples falls back to smart projection (66 deg);
2. islands are scaled to one density, rotated into their minimum box and shelf-packed with 8
   texels between islands (LM_GAP_PX) and 4 to the border;
3. the number of islands that get texels of their own is the one that maximises
   density x (share of the area on own texels), after adding every island that lies farther than
   LM_BORROW_M = 0.25 m from the kept surface. Every other island **borrows**: on `main`,

   > each of their corners takes the lightmap UV of the nearest point on a packed island
   > (they share its texels)

   implemented as: for every corner of every borrowing face, `BVHTree.find_nearest` over ALL
   packed faces, then the barycentric UV of that point. There is no test of facing, of side, or
   of whether the corners of one face land on the same island. One borrowing triangle can
   therefore have its three corners on three different islands and cover, in UV, everything that
   lies between them in the atlas.

The build's own check `lightmap_check(ob, px, skip=minor)` leaves the borrowing faces out, and
`world/tools/check_lod_uv2.ts` / `lod_uv2.ts` judge lower LODs only against lod0 faces "with texels
of their own" (density at least 10 % of the packing density), so neither could see the fault.

**Callers.** The same function lays out UV2 for every builder: `build_env.py` (31 assets with a
TEXCOORD_1), `build_johnr.py` (9), `build_background.py` (41), `build_chassis.py` (20) and
`build_magneto.py` (15): all 116 manifest entries with `lightmapUV2`.

**Measured on `main`** with the new check (section 3): lod0 rasterised at the manifest
`atlasPx`, texels claimed by two triangles whose normals differ by more than 30 deg.

| builder | assets | assets with shared texels at lod0 | borrowing faces (manifest `sharedTexelFaces`) | lod0 texels shared across facings |
|---|---|---|---|---|
| build_env.py | 31 | 25 | 2,201 | 29,330 |
| build_johnr.py | 9 | 6 | 362 | 82,233 |
| build_background.py | 41 | 30 | 10,974 | 40,858 |
| build_chassis.py | 20 | 17 | 6,673 | 43,818 |
| build_magneto.py | 15 | 15 | 6,521 | 24,533 |

The dado: `env.wall.bay_4storey` lod0 712 texels of 2,769 claimed at 128 px (light pass 33 step F
counted 681 of 2,549 at the 126-texel bake rect, with a slightly different raster). It is not the
largest case: `env.bldg.johnR_fa.shafts` 42,456 of 185,421, `env.johnR.bay.east` 18,060 of
30,658, `env.wall.sash.14x10` 1,904 of 1,904 (every texel of the sash), `env.craneway.bay`
5,615 of 6,247. Per asset (borrowing faces, lod0 shared texels), all 116 on `main`:

| asset | borrowing faces | lod0 texels shared across facings | (generator) |
|---|---|---|---|
| env.bldg.johnR.exterior | 0 | 0 | johnr |
| env.bldg.johnR_fa.shafts | 10 | 42456 | johnr |
| env.bldg.johnR_fa.shell | 0 | 11874 | johnr |
| env.bldg.shop_se.shell | 10 | 4230 | env |
| env.craneway.bay | 246 | 5615 | env |
| env.johnR.bay.east | 36 | 18060 | johnr |
| env.johnR.bay.east_closed | 96 | 6791 | johnr |
| env.johnR.bay.east_door | 0 | 0 | johnr |
| env.johnR.column | 3 | 1392 | johnr |
| env.johnR.platforms_B | 0 | 0 | johnr |
| env.johnR.sash.16x8_5_vent | 217 | 1683 | johnr |
| env.shop.column | 0 | 0 | env |
| env.shop.column_mark | 0 | 0 | env |
| env.shop.drop_cord | 0 | 0 | env |
| env.shop.girder.20ft | 18 | 726 | env |
| env.shop.hanging_dark | 24 | 45 | env |
| env.shop.lamp_pendant | 14 | 32 | env |
| env.shop.panel_pale.7ft | 24 | 945 | env |
| env.shop.pipe_hung.20ft | 78 | 18 | env |
| env.shop.pipe_run.20ft | 0 | 0 | env |
| env.shop.sawtooth_tile | 228 | 1528 | env |
| env.shop.screen_canvas.20ft | 24 | 367 | env |
| env.shop.tarpaulin | 24 | 79 | env |
| env.shop.tarpaulin_band | 0 | 2 | env |
| env.wall.bay_2storey | 23 | 477 | env |
| env.wall.bay_4storey | 71 | 700 | env |
| env.wall.sash.14x10 | 120 | 1904 | env |
| env.wall.sash.16x11_5 | 144 | 1848 | env |
| env.wall.sash.16x8_5 | 120 | 378 | env |
| mach.shafting.* (7 assets) | 0 to 280 | 0 to 2036 | env |
| prop.barrel.parts / crate.parts / line.pipe_bench_20ft / clothing.coats_on_hook | 224 / 36 / 227 / 0 | 251 / 1480 / 1520 / 0 | env |
| mach.bg.*, prop.bg.* (41) | 0 to 1,244 | 0 to 7,196 | background |
| mach.chassis.*, prop.chassis.*, prop.johnr.tank_stock (20) | 0 to 2,960 | 0 to 7,050 | chassis |
| mach.magneto.*, prop.bench/bin/board/box/rack/skid/truck (15) | 12 to 4,907 | 26 to 6,530 | magneto |

(The `env.wall.bay_4storey` figure in this table, 700, is the final checker version; an earlier
draft of the checker read 712 and 719. The full per-asset list of the other builders' assets
is in `build/dado/main_table.txt` of the branch's worktree and is reproduced by running the
check on `main`.)

## 2. The rule on this branch

A borrowing face shares texels with **one packed island**, and there only with the triangles
of that island that face the same way:

- facing: triangle normal within LM_BORROW_DEG = 15 deg of the face normal;
- reach: every corner of the face lies within LM_BORROW_M = 0.25 m (unchanged) of the point it
  reads (its nearest point on those triangles, after an optional common in-plane shift of
  0.05 to 0.2 m, LM_BORROW_SHIFT_M, tried when the spot right behind the face is hidden);
- same side of any wall: a ray from the face centre to the read point, both lifted 2 mm off
  their surfaces, hits no geometry of the asset;
- each read point is pulled up to one texel (LM_BORROW_INSET_PX) towards the UV centroid of its
  triangle, and then **every texel the face can read** (centres inside the hull of its corner UVs
  under any triangulation, the texel under each corner and under the centroid of each corner
  triple) must have its centre on a packed triangle facing within 15 deg. This is checked
  against a centre-sampled owner raster of the packed islands at `px`, the same sampling as the
  new check uses.

A face with no such island makes its whole island get texels of its own; the island choice
(step 3) is then re-run with those islands forced in, until it settles (at most 12 rounds).

Two further changes were needed for the check to pass on the environment assets:

- the unfold overlap tolerance (1 % of a part's samples) still applies, but not to overlaps
  between faces more than 30 deg apart (the canvas folds of `env.shop.tarpaulin`,
  `screen_canvas`, `hanging_dark` and `tarpaulin_band` shared 1 or 2 texels between faces 37 deg
  apart through that tolerance). If re-projecting such parts leaves more islands than `px` can
  hold, the old unfolding is kept (`env.shop.column_mark`, a 12-segment ring at 12 texels: with
  the strict test its layout collapsed to density 0, so it keeps its `main` layout unchanged);
- an asset that no bake uses (not in `world/lighting/shop_se.json` `texelsPerInstance`) and whose
  islands do not fit the nominal 64 texels is laid out at the next power of two:
  `mach.shafting.countershaft` 64 -> 128 (its 60 islands do not fit 64 at any density).

`lightmap_transfer` (lower LODs) maps a lower-LOD face whose lod0 counterpart is a borrower
onto that borrower's recorded island region with the same shift and inset (it used the old
nearest-on-any-packed-face rule).

### What it costs (per asset, `main` -> branch)

Lightmap resolution (`px`) is unchanged for every baked asset. Texels per metre fall where whole
parts that used to borrow now need islands of their own: on thin, many-part assets (sashes,
the sawtooth tile, pipe bench) almost no face has a same-facing surface of another island within
0.25 m that it can see, and every island is gated by its worst face. The 8-texel island gap then
dominates the atlas. "baked by": which committed bake gives the asset texels (`shop inst` / `shop
shell` / `shop bg` = `assets/light/shop_se.lightmap.json` instances / shell / background;
`John R` = `assets/light/johnr_fa.lightmap.json`; `none` = probe-lit, layout nominal).

| asset | baked by | borrowing faces | islands | texels/m | UV coverage | lod0 texels claimed | lod0 shared across facings | lower-LOD cross-facing texels (lod1/lod2) | glb bytes |
|---|---|---|---|---|---|---|---|---|---|
| env.bldg.johnR_fa.shafts (px 512) | John R | 10 -> 0 | 16 -> 22 | 25.45 -> 25.18 (-1 %) | 0.6639 -> 0.6548 | 185421 -> 171700 | 42456 -> 0 | - | 8956 -> 8900 (-56) |
| env.bldg.johnR_fa.shell (px 2048) | John R | 0 -> 0 | 14 -> 45 | 15.21 -> 15.21 (+0 %) | 0.4088 -> 0.4088 | 1699694 -> 1717266 | 11874 -> 0 | - | 22236 -> 21804 (-432) |
| env.bldg.shop_se.shell (px 2048) | shop shell | 10 -> 0 | 16 -> 18 | 28.86 -> 19.05 (-34 %) | 0.3408 -> 0.1544 | 1434596 -> 648144 | 4230 -> 0 | - | 36576 -> 36524 (-52) |
| env.craneway.bay (px 128) | shop inst | 246 -> 0 | 14 -> 55 | 2.4 -> 1.3 (-46 %) | 0.1421 -> 0.0467 | 6247 -> 1066 | 5615 -> 0 | 5556/5075 -> 0/0 | 46764 -> 46252 (-512) |
| env.johnR.bay.east (px 256) | John R | 36 -> 1 | 32 -> 45 | 4.37 -> 4.19 (-4 %) | 0.0976 -> 0.0963 | 30658 -> 6395 | 18056 -> 0 | 11639/11639 -> 0/0 | 41120 -> 41076 (-44) |
| env.johnR.bay.east_closed (px 128) | John R | 96 -> 0 | 18 -> 44 | 1.94 -> 1.25 (-36 %) | 0.0787 -> 0.0388 | 7955 -> 777 | 6788 -> 0 | 6778/6778 -> 0/0 | 34484 -> 35120 (+636) |
| env.johnR.column (px 128) | John R | 3 -> 0 | 3 -> 5 | 19.06 -> 17.52 (-8 %) | 0.268 -> 0.2303 | 7128 -> 3831 | 1392 -> 0 | 1255/1254 -> 0/0 | 13560 -> 13548 (-12) |
| env.johnR.sash.16x8_5_vent (px 64) | John R | 217 -> 0 | 4 -> 41 | 11.48 -> 0.66 (-94 %) | 0.3742 -> 0.0024 | 2431 -> 150 | 1667 -> 0 | 1667/1667 -> 0/0 | 25936 -> 26376 (+440) |
| env.shop.girder.20ft (px 40) | shop inst | 18 -> 0 | 6 -> 9 | 2.46 -> 1.75 (-29 %) | 0.0392 -> 0.0204 | 757 -> 62 | 726 -> 0 | 31/8 -> 0/0 | 11500 -> 11412 (-88) |
| env.shop.hanging_dark (px 64) | none | 24 -> 0 | 4 -> 8 | 12.1 -> 6.12 (-49 %) | 0.2278 -> 0.0642 | 978 -> 303 | 45 -> 0 | 43/23 -> 0/0 | 18304 -> 18228 (-76) |
| env.shop.lamp_pendant (px 64) | shop bg | 14 -> 0 | 3 -> 5 | 33.25 -> 25.56 (-23 %) | 0.1379 -> 0.0949 | 581 -> 418 | 32 -> 0 | 38/31 -> 1/5 | 28952 -> 28872 (-80) |
| env.shop.panel_pale.7ft (px 64) | none | 24 -> 0 | 4 -> 8 | 11.79 -> 7.94 (-33 %) | 0.0734 -> 0.0369 | 1350 -> 170 | 945 -> 0 | 941/2 -> 0/0 | 15584 -> 15556 (-28) |
| env.shop.pipe_hung.20ft (px 64) | none | 78 -> 0 | 8 -> 17 | 9.05 -> 7.51 (-17 %) | 0.0425 -> 0.0316 | 248 -> 185 | 18 -> 0 | 70/59 -> 46/0 | 21024 -> 21048 (+24) |
| env.shop.sawtooth_tile (px 80) | shop inst | 228 -> 0 | 8 -> 46 | 3.05 -> 0.55 (-82 %) | 0.15 -> 0.0064 | 2154 -> 271 | 1528 -> 0 | 739/341 -> 0/0 | 41072 -> 40732 (-340) |
| env.shop.screen_canvas.20ft (px 64) | none | 24 -> 0 | 4 -> 8 | 9.61 -> 4.86 (-49 %) | 0.1339 -> 0.0379 | 903 -> 182 | 367 -> 0 | 367/2 -> 0/0 | 20000 -> 19708 (-292) |
| env.shop.tarpaulin (px 128) | shop inst | 24 -> 0 | 4 -> 8 | 19.97 -> 10.09 (-49 %) | 0.1228 -> 0.0363 | 2032 -> 610 | 79 -> 0 | 79/43 -> 0/0 | 19908 -> 19444 (-464) |
| env.shop.tarpaulin_band (px 160) | shop inst | 0 -> 0 | 28 -> 26 | 24.99 -> 24.99 (+0 %) | 0.052 -> 0.052 | 1385 -> 1408 | 2 -> 0 | 36/0 -> 38/1 | 28924 -> 29096 (+172) |
| env.wall.bay_2storey (px 96) | shop inst | 23 -> 0 | 6 -> 10 | 2.22 -> 1.96 (-12 %) | 0.1287 -> 0.1082 | 2767 -> 930 | 477 -> 0 | 180/180 -> 0/0 | 16072 -> 16100 (+28) |
| env.wall.bay_4storey (px 128) | shop inst | 71 -> 0 | 4 -> 16 | 2.35 -> 1.64 (-30 %) | 0.1116 -> 0.0715 | 2769 -> 1263 | 700 -> 0 | 582/582 -> 0/0 | 19496 -> 18844 (-652) |
| env.wall.sash.14x10 (px 64) | none | 120 -> 0 | 2 -> 22 | 7.87 -> 1.14 (-86 %) | 0.3938 -> 0.0115 | 1904 -> 189 | 1904 -> 0 | 1904/1904 -> 0/0 | 17000 -> 17472 (+472) |
| env.wall.sash.16x11_5 (px 64) | none | 144 -> 0 | 2 -> 26 | 6.85 -> 0.88 (-87 %) | 0.3913 -> 0.0088 | 1860 -> 214 | 1848 -> 0 | 1848/1848 -> 0/0 | 18664 -> 19212 (+548) |
| env.wall.sash.16x8_5 (px 64) | John R | 120 -> 0 | 3 -> 23 | 11.2 -> 1.19 (-89 %) | 0.4531 -> 0.0077 | 2081 -> 196 | 378 -> 0 | 335/335 -> 0/0 | 18300 -> 18348 (+48) |
| mach.shafting.belt_drop (px 64) | none | 6 -> 0 | 8 -> 9 | 9.65 -> 8.94 (-7 %) | 0.0197 -> 0.0174 | 144 -> 97 | 37 -> 0 | 10/0 -> 7/0 | 17752 -> 17748 (-4) |
| mach.shafting.belt_drop.d14 (px 64) | none | 30 -> 0 | 3 -> 8 | 13.81 -> 10.76 (-22 %) | 0.0236 -> 0.0167 | 127 -> 100 | 23 -> 0 | 30/2 -> 4/0 | 17272 -> 17288 (+16) |
| mach.shafting.countershaft (px 64 -> 128) | none | 280 -> 0 | 13 -> 60 | 3.43 -> 7.94 (+131 %) | 0.011 -> 0.0188 | 1754 -> 521 | 1572 -> 0 | 1353/1389 -> 3/11 | 59100 -> 58444 (-656) |
| mach.shafting.pulley.d14 (px 64) | none | 63 -> 28 | 6 -> 15 | 87.57 -> 32.39 (-63 %) | 0.3065 -> 0.0739 | 2293 -> 313 | 1824 -> 0 | 1408/1473 -> 0/0 | 14300 -> 14876 (+576) |
| mach.shafting.pulley.d24 (px 64) | shop bg | 81 -> 0 | 8 -> 18 | 47.79 -> 15.85 (-67 %) | 0.2289 -> 0.0429 | 2280 -> 256 | 2036 -> 0 | 1961/1121 -> 8/0 | 19188 -> 18904 (-284) |
| mach.shafting.pulley.d36 (px 64) | shop bg | 86 -> 0 | 5 -> 16 | 36.76 -> 10.75 (-71 %) | 0.2136 -> 0.0343 | 1837 -> 201 | 1693 -> 0 | 1554/802 -> 3/0 | 19056 -> 18792 (-264) |
| prop.barrel.parts (px 64) | shop bg | 224 -> 0 | 2 -> 34 | 25.09 -> 1.98 (-92 %) | 0.3056 -> 0.016 | 1317 -> 219 | 251 -> 0 | 874/847 -> 7/7 | 32196 -> 31464 (-732) |
| prop.crate.parts (px 64) | shop bg | 36 -> 0 | 4 -> 10 | 14.46 -> 8.04 (-44 %) | 0.2679 -> 0.1081 | 1884 -> 473 | 1480 -> 0 | 1442/721 -> 0/2 | 13512 -> 13852 (+340) |
| prop.line.pipe_bench_20ft (px 64) | shop bg | 227 -> 0 | 10 -> 42 | 8.55 -> 1.14 (-87 %) | 0.1749 -> 0.0067 | 1897 -> 120 | 1520 -> 0 | 1270/1340 -> 0/1 | 46764 -> 46132 (-632) |

Unchanged files: `env.shop.column`, `env.shop.column_mark`, `env.shop.drop_cord`,
`env.shop.pipe_run.20ft`, `mach.shafting.line_shaft.20ft`, `prop.clothing.coats_on_hook`,
`env.johnR.bay.east_door`, `env.johnR.platforms_B`, `env.bldg.johnR.exterior` (no borrowers on
`main` and no fold overlap). The assembled preview `env.bldg.shop_se.glb` is rebuilt (it embeds
the components).

GLB bytes of the 32 changed files: 763,572 -> 760,500 (-3,072). Atlas file sizes cannot change
before a re-bake (atlas dimensions are fixed by the lighting definition); what the re-baked webp
files weigh is not known.

**The density loss is the open cost of this rule.** On the baked assets texels per metre fall
by 0 to 94 %: worst `env.johnR.sash.16x8_5_vent` -94 %, `prop.barrel.parts` -92 %,
`env.wall.sash.16x8_5` -89 %, `prop.line.pipe_bench_20ft` -87 %, `env.shop.sawtooth_tile` -82 %,
`mach.shafting.pulley.d36` -71 %, `.d24` -67 %, tarpaulin -49 %, craneway bay -46 %, shop shell
-34 %, east wall -30 %, girder -29 %. Of the faces of the sawtooth tile, 31 of 271 have no
triangle of another island facing within 15 deg in reach, 125 have none whose region covers all
their corners within 0.25 m, 199 have none they can see (build log `facesNo*`). Options I did not
take, for the lead and the lighting agent: raise `texelsPerInstance` for these assets (lighting's
file); a smaller island gap than 8 texels for small islands (affects bleeding; lighting's
judgement); or let the islands be cut per facing group rather than per welded part. I tried
in-plane shifts and multi-triangle regions to let more faces borrow; they gained little (pulley
d14 28 borrowers; everything else 0 or 1).

## 3. The check

`world/tools/uv2_facing.ts` (measurement) and `world/tools/check_uv2_facing.ts` (command):

    npx tsx world/tools/check_uv2_facing.ts [--all] [--strict] [--lods] [--json out.json] [assetId ...]

Per asset with a manifest `lightmapUV2`: lod0's TEXCOORD_1 rasterised at `atlasPx`; a triangle
claims the texels whose centres it covers (a centre exactly on a shared edge counts for neither),
or, if it covers none, the texel under its UV centroid. A texel fails when two claiming triangles
are more than 30 deg apart and both claims are "strong": covering the centre, or a degenerate UV
(density under 10 % of the packing density, the borrower class). **Borrowers are not skipped.**
Not gated, printed as `sliver-only`: full-density strips too thin to cover a texel centre whose
centroid texel belongs to the neighbour across a fold, including strips under half a texel
across that keep their length in UV but whose quantised UV area is 0 (`env.johnR.bay.east_closed`,
a 6.1 m x 3 cm strip); `--strict` gates them too. Triangles under 1 % of a texel are not strong
through a degenerate UV. Lower LODs are compared with the lod0 owners of the texels they read and
printed as `note`; `--lods` gates them. The shop shell's floor faces (planar floor atlas) are left
out.

- On `main`: exit 1, 93 asset LODs fail, all at lod0 (93 of 116 assets), including 25 of 31
  build_env.py assets and 6 of 9 build_johnr.py assets.
- On this branch: exit 1, 62 asset LODs fail, all lod0 of the other builders' assets
  (background 30, chassis 17, magneto 15, unchanged); 0 of the 40 environment builders' assets.
- Vitest `world/test/uv2Facing.test.ts`: two synthetic cases (a sill top squashed onto a wall
  fails, a same-facing one passes) and the gate over the 40 build_env/build_johnr assets; passes
  on the branch (43 tests).

Remaining lower-LOD cross-facing texels on the environment assets (not gated; older class, from
`lightmap_transfer`'s mapping of coarse LOD faces over several lod0 facets): `env.shop.column` 0/42
and `env.shop.pipe_run.20ft`, `mach.shafting.line_shaft.20ft` 0/108 (as on `main`),
`env.shop.pipe_hung.20ft` 46/0, `env.shop.tarpaulin_band` 38/1, `prop.barrel.parts` 7/7,
`mach.shafting.countershaft` 3/11, `.pulley.d24` 8/0, `.pulley.d36` 3/0, `.belt_drop` 7/0,
`.belt_drop.d14` 4/0, `env.shop.lamp_pendant` 1/5, `env.shop.drop_cord` 0/2, `prop.crate.parts`
0/2, `prop.line.pipe_bench_20ft` 0/1.

## 4. Geometry and UV0 unchanged

`world/tools/compare_glb_geometry.ts build/dado/before . <32 files>`: per mesh node, triangle
count, distinct positions, bounds, and order-free hashes of every triangle's corner positions
(with material and winding) and of every corner's (position, TEXCOORD_0). **All 32 changed files:
identical in all of these (exit 0).** glTF vertex counts change on 14 files (the exporter splits a
vertex wherever TEXCOORD_1 differs; borrowers now have UVs of their own region), e.g.
`env.wall.sash.14x10` 904 -> 952, `env.johnR.bay.east_closed` 1,809 -> 1,896,
`env.bldg.johnR_fa.shell` 955 -> 939. Per file (all LOD nodes summed; lod0 position hash before =
after):

| file | identical | tris | distinct positions | glTF vertices | lod0 position hash |
|---|---|---|---|---|---|
| env.bldg.johnR_fa.shafts | yes | 68 | 52 | 136 -> 136 | d8a6a10ce4e4b27a |
| env.bldg.johnR_fa.shell | yes | 1264 | 744 | 955 -> 939 | b274e45677b95ca2 |
| env.bldg.shop_se (preview) | yes | 15622 | 10095 | 26765 -> 27021 | 9add1764eafac0c3 |
| env.bldg.shop_se.shell | yes | 2012 | 1146 | 1362 -> 1362 | 524f2a7fbec6c023 |
| env.craneway.bay | yes | 1044 | 730 | 2088 -> 2088 | c5da21f4077ec017 |
| env.johnR.bay.east | yes | 954 | 462 | 1893 -> 1908 | d30710766189ec40 |
| env.johnR.bay.east_closed | yes | 948 | 444 | 1809 -> 1896 | 4b5e294b9536eeeb |
| env.johnR.column | yes | 130 | 76 | 256 -> 256 | a807166fca6ea4e9 |
| env.johnR.sash.16x8_5_vent | yes | 854 | 840 | 1660 -> 1708 | 37f77a5d0bcaac67 |
| env.shop.girder.20ft | yes | 156 | 104 | 312 -> 312 | 60b83893b2e6898e |
| env.shop.hanging_dark | yes | 344 | 221 | 676 -> 688 | 921271f6e2e372d6 |
| env.shop.lamp_pendant | yes | 468 | 252 | 900 -> 900 | 4bf8aef795927069 |
| env.shop.panel_pale.7ft | yes | 266 | 173 | 522 -> 532 | fa9e25e088bb087a |
| env.shop.pipe_hung.20ft | yes | 528 | 332 | 972 -> 972 | 51e6ba9dd8b898af |
| env.shop.sawtooth_tile | yes | 750 | 508 | 1500 -> 1500 | 2b7167c66e024ee3 |
| env.shop.screen_canvas.20ft | yes | 402 | 257 | 792 -> 804 | f817c45ab62c6d3d |
| env.shop.tarpaulin | yes | 402 | 257 | 792 -> 804 | 7e220a182c5dedfe |
| env.shop.tarpaulin_band | yes | 578 | 365 | 1148 -> 1150 | a86eb066ac04de8e |
| env.wall.bay_2storey | yes | 240 | 150 | 471 -> 480 | d48ac0cd9b97002a |
| env.wall.bay_4storey | yes | 360 | 230 | 720 -> 720 | 30fc79cd946d5714 |
| env.wall.sash.14x10 | yes | 476 | 480 | 904 -> 952 | 29100d6d235f1bcd |
| env.wall.sash.16x11_5 | yes | 556 | 576 | 1064 -> 1112 | 03e79601a8d0b237 |
| env.wall.sash.16x8_5 | yes | 510 | 516 | 996 -> 1020 | bced7c586e2d4220 |
| mach.shafting.belt_drop.d14 | yes | 224 | 144 | 432 -> 432 | f106acd972eecaeb |
| mach.shafting.belt_drop | yes | 236 | 152 | 456 -> 456 | 0e03603076ad90f3 |
| mach.shafting.countershaft | yes | 1404 | 848 | 2516 -> 2516 | 7d07334f227d9f73 |
| mach.shafting.pulley.d14 | yes | 284 | 156 | 468 -> 490 | 024f10cddf719d71 |
| mach.shafting.pulley.d24 | yes | 452 | 252 | 756 -> 756 | 4ce80554033f8e49 |
| mach.shafting.pulley.d36 | yes | 452 | 252 | 756 -> 756 | 22118c2aeede4d4a |
| prop.barrel.parts | yes | 696 | 354 | 1172 -> 1172 | 96f39b4fce86ab2a |
| prop.crate.parts | yes | 204 | 104 | 386 -> 408 | 031f6dfa3b8a6f88 |
| prop.line.pipe_bench_20ft | yes | 1140 | 676 | 2055 -> 2090 | 047b277d50484521 |

`assets/manifest.json`: `lightmapUV2` changed on 31 entries and `bytes` on 32; two other fields
changed, not from UV2 (see "Found on the way").

## 5. Stale lightmaps and what the runtime does until the re-bake

SHA-256 of the branch files against the hashes the committed bake records name:

- `assets/light/shop_se.lightmap.json`, bake `overcast_forenoon`, `assets` (instance + shell
  atlases): 8 of 10 stale: `env.shop.sawtooth_tile`, `env.shop.girder.20ft`,
  `env.shop.tarpaulin`, `env.shop.tarpaulin_band`, `env.craneway.bay`, `env.wall.bay_2storey`,
  `env.wall.bay_4storey`, `env.bldg.shop_se.shell` (`env.shop.column`, `column_mark` match).
- same file, `background.assets` (bg atlas): 6 of 34 stale: `env.shop.lamp_pendant`,
  `mach.shafting.pulley.d24`, `mach.shafting.pulley.d36`, `prop.barrel.parts`,
  `prop.crate.parts`, `prop.line.pipe_bench_20ft`.
- `assets/light/johnr_fa.lightmap.json`, bake `johnr_overcast_forenoon`: 7 of 10 stale:
  `env.johnR.column`, `env.johnR.bay.east_closed`, `env.johnR.sash.16x8_5_vent`,
  `env.wall.sash.16x8_5`, `env.johnR.bay.east`, `env.bldg.johnR_fa.shell`,
  `env.bldg.johnR_fa.shafts`.

What the runtime does (read from the code, not run in a browser):
`world/src/lit/lit.ts` `verifyBake` calls `checkBake` (`world/src/lit/bakeCheck.ts`), which is
all-or-nothing: any hash mismatch gives status `rejected`; then every shop atlas (instances,
shell, floor) is left off, everything is lit by the probes, and the console warns once
("lightmaps not used, probes only: ..."). `verifyBackground` requires the environment bake to be
usable and also rejects on its own 6 mismatches, so the background placements go to the probes
too. The John R room's `checkRoomBake` (`world/src/lit/roomLight.ts`) fails on "changed since the
bake" and its room bake is not used. So nothing draws with wrong texels: **the hash check rejects
the stale bakes and the whole plant draws probe-lit**. That is a large visible regression against
`main` (no baked light anywhere; check 4 renders and the photo-mode fixed points would move), so
I recommend holding the merge until the re-bake is ready. `world/test/johnRLight.test.ts`
("records the SHA-256 of every shipped fabric asset as it is now") fails on the branch for the
same reason and will pass after the John R re-bake.

The re-bake must re-run the shop instance + shell bake, the shop background bake, and the John R
room bake. The background bake's instance count for `mach.shafting.pulley.d24` should be
checked by the lighting agent (see below).

## Found on the way

- **Committed environment build was stale on `main`.** A fresh `npm run build:env` writes
  `mach.shafting.pulley.d24` instances 559 (committed 561) and the preview
  `env.bldg.shop_se` triangles [1776594, 851330, 250584] (committed [1777114, 851658, 250640]):
  `world/tools/expand_instances.ts` leaves out the runtime's draw exclusions since light pass 28a
  (37531995), and the environment was not rebuilt then. `world/test/envBuildDrift.test.ts` still
  counted without the exclusions (561) and so passed on the stale manifest; I changed it to apply
  the same exclusions as the build. Positions of the asset meshes are unaffected.
- Lower-LOD cross-facing texels (section 3) remain; they are `lightmap_transfer`'s older fault
  class and are not gated.

## Files

- `world/blender/build_env.py`: `lightmap_pack` (rule, owner raster, verification, fold-overlap
  test and fallback), `_region_uv`, `lightmap_transfer` (borrower branch), `build_assets`
  (nominal-size fallback), constants `LM_BORROW_DEG`, `LM_BORROW_EPS_M`, `LM_BORROW_INSET_PX`,
  `LM_BORROW_SHIFT_M`.
- `world/tools/uv2_facing.ts`, `world/tools/check_uv2_facing.ts`,
  `world/tools/compare_glb_geometry.ts`, `world/test/uv2Facing.test.ts`,
  `world/test/envBuildDrift.test.ts` (exclusions), `vitest.config.ts` (`build/**` excluded).
- Part 2 and resume: `build_env.py` `_pack_grouped`, `_lightmap_pack_mode` (clusters, cuts,
  variants, bound, span normalisation), `lightmap_pack` (cut tie-break, scale fallback, `[lm]`
  line), `lightmap_transfer` (largest-UV-area island, affine fallback); constants
  `LM_GAP_SMALL_SIDE_PX`, `LM_PACK_VARIANTS`, `LM_MODE_TIE`, `LM_BOUND_MAX_FACES`,
  `LM_FOLD_STRICT_DEG`, `LM_BORROW_DEG` 14.5. `world/tools/compare_glb_geometry.ts` (normal hash),
  `world/test/uv2Facing.test.ts` (all 119). Rebuilt by all five builders: every asset with UV2
  (120 GLBs differ from `main`) and `assets/manifest.json`. Scripts: `build/dado/run_all10.sh`,
  `run_env11.sh`, `density_lod.ts`, `dens_cmp.py`, `bytes_cmp.py`, `final_tables.py`,
  `reorder_manifest.mjs` (the env-only rebuild appends env entries after John R's; put back in the
  full chain's order, content unchanged).
- Part 1: rebuilt 23 files under `assets/env/`, 6 under `assets/mach/`, 3 under `assets/prop/`,
  `assets/manifest.json` (by `npm run build:env` and the John R chain, `expand_johnr.ts`,
  `build_johnr.py --no-render`, `pack_johnr.ts`).
