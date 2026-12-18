# Light pass 37: ceiling, mid floor, east pier, bg noise

Branch `light-pass37` from main c1484f56. The only reference is the path trace (PT) with the corrected haze box (D185):
`build/p37/pt_main`, R111, R004, R001 and W02 at 128 spp, 640 px, `P36_NOFLOW=1`. Scripts are in
`renders/dev/light/pass37/scripts/`. The machine had two Cycles bakes running for most of the pass. The loads are given
where they matter.

## Summary

| item | cause | fix | before -> after |
|---|---|---|---|
| 1 ceiling 0.55-0.68 | **Mostly a measurement error.** The sawtooth glazing (`mat.env.glass_wired`) carries 47 %, 69 % and 70 % of the PT ceiling-band light in R111, R001 and W02. The runtime colour capture clips it: 89-93 % of glass pixels are at byte >= 254, which caps it at scene-linear 0.028-0.030. Unclipped, the glazing is 1.11 / 1.21 / 1.59 of the PT. The lightmapped roof (`steel_roof_light`) has baked L 0.90-1.05 and albedo 0.98-1.00 of the PT. A smaller real error: glassView's far-side E/pi is 0.43 against the PT's 0.365 (1.18x), because a sawtooth pane's lower hemisphere was given ground radiance 0.12 instead of the neighbouring tooth's roof | (a) `cmp37.py` rebuilds the clipped glass from two extra captures (diag glassScale 1/16 and 1/32): term = 32 (G16 - G32) where the two differ by more than 1.5/255. (b) `glassView.ts` / `glassViewNode.ts`: for sawtooth panes, the below-horizon term is `exterior` (0.02), not `groundRadiance` | ceiling, day, cmp34 method (clipped) main 0.68 / 1.12 / 0.55 / 0.63 (R111 / R004 / R001 / W02). With glass rebuilt: main 1.08 / 1.76 / 1.20 / 1.44 -> branch 1.05 / 1.71 / 1.14 / 1.36. Pane E/pi 0.426 -> 0.393 (PT 0.365) |
| 2 mid floor 0.77-0.82 | not resolved. Excluded: baked L (0.97-1.02 of PT in every band), albedo (1.04-1.12), haze (the no-haze PT changes floor glossy by only 3-7 %). The PT floor light is 69-85 % glossy. The runtime probe specular is 0.62-0.78 of PT glossy on the mid and far bands of R111, R001 and W02, and 0.99-1.37 on R004. The error depends on the view direction (east-looking views are low, the west-looking R004 is high) and on the probe cell (0.57-2.01 across 20 ft cells) | the probe lookup direction now uses the GGX dominant direction (Lagarde & de Rousiers 2014) instead of mix(R, N, alpha). A numerical BRDF integral shows the old lerp is 5-22 deg too close to the normal at grazing view. This changed only R004 | floor mid main -> branch: R111 0.73 -> 0.73, R001 0.82 -> 0.82, W02 0.80 -> 0.79, R004 1.14 -> 1.01. Far: R004 0.86 -> 0.75 |
| 3 east pier above 3 m 1.47-1.86 | the bake's Gaussian filter averages the bright top texel into texels 10-40x darker (pass 36). The rest of the excess is bilinear reads of 0.33 m texels | range weight in `surface_weights_blur`: exp(-0.5 (ln G_j - ln G_i)^2 / 0.5^2), where G is the plain-filtered luminance. Instance atlas re-baked at 1024 spp (was 256). A bug in my first version (the coefficient `k` was overwritten by the loop variable, so the range weight had no effect) was found and fixed before the shipped encode | pier_e RT/PT at 3.12 / 3.38 / 3.62 m: 1.49 / 1.87 / 1.88 -> 1.07 / 1.35 / 1.60. 0.12-2.88 m: 0.36-1.86 -> 0.61-1.14. pier_s 0.77 / 0.74 / 1.13 / 1.36 -> 0.88 / 0.89 / 0.98 / 1.55 |
| 4 bg noise | sigma 1.2 at 96 spp | bg at 288 spp, filter sigma 2.4, range 0.5, now surface-aware (POSITION, NORMAL, island footprints) | EXR sigma (noise35e method) 0.042 (prediction 0.050). Shipped webp, neighbour residual: 0.086 -> 0.075 |

## 1. Ceiling

`split37.py` (ceiling band by material, glass rebuilt), main -> branch:

| view | glass share of PT | glass RT/PT | steel_roof_light RT/PT (L, albedo) |
|---|---|---|---|
| R111 | 0.47 | 1.11 -> 1.03 | 1.02 (L 1.05, alb 0.99) |
| R001 | 0.69 | 1.21 -> 1.12 | 1.13 -> 1.12 (L 0.95, alb 1.00) |
| W02 | 0.70 | 1.59 -> 1.48 | 0.96 -> 0.94 (L 0.90, alb 0.98) |

W02 is still above 1.15. The per-pane E/pi model now agrees with the PT within 8 %. The rest is pane placement and edge
pixels, not determined. R004's ceiling (1.71) and far wall (1.90) come from a geometry defect: in 332 PT-resolution
pixels, 22-191 m away, the runtime draws glazing where the PT shows the sawtooth roof. With diag `envLod 0` this drops
to 13 px. `env.shop.sawtooth_tile` lod1/lod2 show glazing where lod0 has opaque roof. That is environment geometry; I
report it and did not fix it.

The far-wall band also contains glazing (windows). With the glass rebuilt it reads 1.06 / 1.90 / 1.16 / 1.27 (branch)
against 0.96 / 0.96 / 0.85 / 1.02 without the rebuild.

## 2. Mid floor

`spec37.py` (runtime probe specular as drawn = bare_f0 - bare_f0_nospec, and unoccluded with diag specOcc 0, against PT
Glossy x Glossy Color; no-haze PT in `build/p37/pt_nohaze`):

| view band | main spec/PTgloss | unoccluded | spec occlusion | branch spec/PTgloss | no-haze/haze PT glossy |
|---|---|---|---|---|---|
| R111 mid | 0.66 | 0.76 | 0.87 | 0.66 | 1.05 |
| R111 far | 0.64 | 0.76 | 0.85 | 0.64 | 1.07 |
| R001 mid | 0.76 | 0.78 | 0.97 | 0.76 | 1.04 |
| R001 far | 0.63 | 0.70 | 0.90 | 0.62 | 1.06 |
| W02 mid | 0.74 | 0.82 | 0.90 | 0.73 | 1.05 |
| W02 far | 0.71 | 0.87 | 0.82 | 0.69 | 1.06 |
| R004 mid | 1.37 | 1.58 | 0.87 | 0.99 | 1.00 |
| R004 far | 0.72 | 0.82 | 0.88 | 0.54 | 1.04 |

The haze hypothesis is ruled out: the PT floor glossy changes 3-7 % without haze. Per 20 ft probe cell
(`scratchpad cell.py`, unoccluded), the ratio runs from 0.57 to 2.01. Cells near the camera range from 0.68 to 2.01.
Cells beyond 10 m in the east-looking views are 0.63-0.83. So the error is directional and spatial in the probe
radiance (SH L2 band limit near the horizon, or the 20 ft probe spacing), not a single factor. The specular occlusion
(baked L / probe E) removes another 3-18 %. Removing it would raise R004 too. Not changed. Next step: path-trace a
radiance panorama at two probe positions and compare it with the SH reconstruction in the directions the floor's
mid-band lobes sample.

## 3. East pier

`pierprof.py` on `cams/pier_e.json` and `pier_s.json` (PT without haze, `build/p37/pt_pier`), runtime lmdiag captures
`build/p37/pier_main`, `pier_b2`:

| z (m) | PT E/pi | main RT/PT | branch RT/PT |
|---|---|---|---|
| 0.38 | 1.30e-4 | 0.54 | 0.88 |
| 0.88 | 1.47e-4 | 1.86 | 0.97 |
| 1.62 | 1.98e-4 | 0.74 | 1.13 |
| 2.62 | 4.17e-4 | 0.84 | 1.00 |
| 3.12 | 8.02e-4 | 1.49 | 1.07 |
| 3.38 | 1.43e-3 | 1.87 | 1.35 |
| 3.62 | 3.23e-3 | 1.88 | 1.60 |
| 3.88 | 1.19e-2 | 1.01 | 0.95 |

The low part improved mainly from the 4x samples. The top two texel rows stay high: pass 36's model gives 1.51 at
3.62 m from bilinear interpolation alone, which no filter can remove. The remaining fix is texel density on the wall
bays' piers. Seams and the tarp: the sash_walk crop shows the pier smoother (main has dark blotches on the pier face),
with no new seam at the pier's face split or the sill. The tarp_R001 crop changed 10.6 % of pixels, mean grey 0.271 ->
0.275, and I see no new mottling.

Instance atlas noise (`noiseall37.py`, whole shipped webp, this includes real gradients): 0.153 -> 0.139.

## 4. bg noise

`noise35e.py`: raw 0.523 at 288 spp; after the filter (EXR) 0.0418, against the 0.050 target. `noisemap.py` on the
shipped webp: 0.086 -> 0.075. The noisiest placements are still the racks (rack_flywheel 0.21-0.24, rack_stock
0.19-0.21, pile_castings 0.20-0.23; about 4.5 % of texels). The webp figure stays higher than the EXR because of 8-bit
quantisation of dark texels plus real gradients. Mipmaps for the bg atlas (lit.ts line 963): not added. The atlas
gutters are 2 texels wide, so from mip 2 neighbouring placements' light mixes, and the far bg props sample high mips.
The EXR noise already meets 0.05. No sampler change, so no D171 run is needed for this item.

Bake times: inst DIFFUSE 1024 spp 3059 s (peak 6.6 GB). bg DIFFUSE 288 spp 3550 s, AO 846 s, POSITION/NORMAL 516 s +
524 s (both bakes ran at the same time). Peak memory stayed below 8 GB.

## 5. Bands, all four views (cmp37, glass rebuilt, fully covered pixels; day / flash where the view has flash)

| view | floor near | floor mid | floor far | far wall | ceiling |
|---|---|---|---|---|---|
| R111 main | 0.90 / 0.94 | 0.73 / 0.93 | 0.72 / 0.56 | 1.06 / 1.22 | 1.08 / 2.42 |
| R111 37 | 0.91 / 0.94 | 0.73 / 0.93 | 0.72 / 0.54 | 1.05 / 1.23 | 1.05 / 2.44 |
| R004 main | 1.11 | 1.14 | 0.86 | 1.97 | 1.76 |
| R004 37 | 1.01 | 1.01 | 0.75 | 1.90 | 1.71 |
| R001 main | 1.09 | 0.82 | 0.70 | 1.19 | 1.20 |
| R001 37 | 1.10 | 0.82 | 0.69 | 1.16 | 1.14 |
| W02 main | 0.84 | 0.80 | 0.79 | 1.29 | 1.44 |
| W02 37 | 0.85 | 0.79 | 0.77 | 1.27 | 1.36 |

Totals (day + flash) for R111: floor 0.93 / 0.77 / 0.72, far wall 1.06, ceiling 1.10. Only R111 has flash. R004 far
wall and ceiling include the LOD glazing defect.

## 6. Plates and crops (build/p37/pairs/, main left, 37 right)

Mean grey main -> 37 and share of pixels changed > 0.02: R001 0.290 -> 0.292 (5.5 %), R002 0.0 %, R003 0.0 %, R004
0.156 -> 0.157 (6.4 %), R108 0.1 %, R110 1.5 %, R111 0.2 %, R112 0.2 %. Crops: ceiling_R004 11.9 %, ceiling_R111
0.5 %, ceiling_R001 16.2 %, farwall_R004 7.0 %, tarp_R001 10.6 %, nearfloor_R111 0.0 %, nearfloor_R001 1.1 %,
sash_walk 26.3 %, sash_walk_s 35.3 % (0.175 -> 0.193), pier_e 38.3 %.

What I saw: R004 at reduced size looked darker on the right to my eye. Band means say otherwise: top 0.158 -> 0.161,
middle 0.185 -> 0.187, bottom 0.126 -> 0.122. The near floor is 3 % darker; the rest is the same. ceiling_R001 and
tarp_R001 look the same at a glance; the tarp shows no new texture. sash_walk: the main pier face has large dark
blotches (texel noise through the filter), the branch pier face is even with fine variation, and the pier's top under
the lamp is less bright. pier_e close-up: smoother tone, the same grime decals, no seam added. The colour-mode crops
(sash_walk, pier_e) came out nearly black on both trees at the fixed colour exposure, so the pairs use photo1914 mode.

## 7. First-view bytes and checks

- First-view bytes (fv_bytes.ts, 50 Mbit): main 4,507,874, branch 4,507,599 (reference 4,507,872). Low atlases: inst
  890,548 -> 889,808 B, bg 292,782 -> 319,004 B. Full atlases: inst 8,072,222 -> 7,775,516 B, bg 2,564,698 ->
  2,780,310 B.
- typecheck rc 0. vitest 98 files, 1065 passed, 4 skipped. check:ui 13/13, 0 console errors. tour_hash 5e1760b2...7e04
  unchanged. `scorer/run.ts --skip-ui`: check 1 82.4 PASS, check 3 99.7 PASS, check 7 100 PASS, leakage 0 hits and 2
  allowlisted hits. The two "748" digests in `assets/light/shop_se.lightmap.json` are main's (asset .glb hashes,
  unchanged by the re-bake): no stale entry and no new hit.
- D171 (`uncapped_abc.sh 4 A=main B=light-pass37`, BASEPORT 5560, results `renders/dev/fe/d171/results/p37_abc`):
  median of run means A 12.57 ms, B 12.75 ms (limit 13.5). Median of run medians: 11.25 vs 11.55 ms. R110 draws 566 and
  triangles 1,859,030 on both. Machine during the run: thermal 0 at every start, load 3.6-6.2, free memory 89-324 MB,
  swap 2.3 GB, none of my other jobs running.
- **check:photo (before section 8's re-render of the references): FAIL, a regression beyond R108's known stale reference.** Curve 20/20. Fixed points: R001 `whitewash`
  0.582 (main 1.059) and R004 `column_near` 1.318 (main 1.012). Both are `env.shop.column` faces with 8-16 % coverage in
  the probe window. Bisection with `--skip-build` on prepared dists: main and the shader-only dist (`dist_b1`, old bakes)
  both give 1.059 / 1.012. The branch instance atlas encoded without the range weight (`enc_rnone`) gives 0.526 / 1.264.
  The branch with main's bg atlas gives 0.582 / 1.318. So the cause is the new instance bake's raw data (1024 instead
  of 256 samples), not the range filter, the bg atlas or the shaders. At the R001 column the shipped main texels are
  0.0029-0.0061 and the new ones 0.0016-0.0032. The new raw texels (0.0012-0.0042) agree with the new ones. These are
  dark texels where one clamped indirect sample (clamp 4.0) adds 0.016 at 256 spp and 0.004 at 1024 spp, so both bakes
  are firefly-dominated there. Per column instance, new/main runs 0.61-1.50, median 1.00. I could not decide which
  bake is right at these two points: the reference is the pass 7c Blender render, and my 640 px PT is too coarse at the
  image edge to judge (3x3 px box RT/PT 7.5 main vs 4.3 branch, 7x7 1.36 vs 0.79 at R001). Not fixed; left to the lead
  (revert `assets/light/shop_se.inst.lm*.webp` and the lightmap JSON's inst record, or accept with a PT of the two
  columns).

## 8. Follow-up: the check:photo column points

The check:photo references (Blender baked previews) read the bake's atlases. Light pass 35e re-rendered them on its
bake (7189caab); I had not done so for this re-bake. Re-rendered as 35e did (`light_pass.py --preview --only R001,R108`
and `R003,R004`, one process each, peak 4.6 and 3.9 GB). The preview needs `build/light/shop_se.{floor,shell}.lm.png`,
which this worktree did not have, so I rebuilt them from the shipped webps. Control: the floor (bottom third) mean of
the new R001 / R004 references against the committed ones is 50.48 / 56.30 vs 50.55 / 56.43. check:photo after the
re-render: R001 `whitewash` 1.02, R004 `column_near` 1.013. All fixed points pass except R108's known stale reference.
Curve 20/20, 37 points ok. So the references were stale, not the bake.

Outlier texels (`firefly37.py`, raw instance bake; a texel above K x the median of its same-surface neighbours; real
light edges count too, so this is an upper bound for fireflies):

| K | all texels | share of light | column texels | share of column light |
|---|---|---|---|---|
| 3 | 8.4 % | 6.3 % | 6.8 % | 2.5 % |
| 5 | 5.6 % | 5.0 % | 4.5 % | 1.3 % |
| 10 | 4.0 % | 4.1 % | 3.2 % | 0.7 % |

Single samples do not dominate the column light on the whole. I did not test a lower clamp or firefly rejection, since
the check passes with the current bake.

Checks after the follow-up: vitest 1065 passed, 4 skipped. Scorer `--skip-ui`: check 1 82.4, check 3 99.7, check 7 100,
leakage 0 hits and 2 allowlisted. No shader change, so no new D171 run.

## 9. Follow-up 2: path trace of the two column points (D165)

Region path traces at 1280 px, 4096 spp, P36_NOFLOW, with the D185 haze box (`build/p37/pt_col`) and without haze
(`pt_col_nh`). `pt37.py` gained `P37_BORDER`. Scripts: `col37.py` (the point's pixels: within 6 px and 0.25 m),
`coltexpt37.py` (per atlas texel along the facet the runtime reads, located with the lmdiag UV readout).

| point | main light RT/PT | 37 light RT/PT | main colour RT/PT | 37 colour RT/PT |
|---|---|---|---|---|
| R001 whitewash (haze PT) | 1.18 | 0.65 | 1.28 | 0.72 |
| R004 column_near (haze PT) | 0.94 | 1.21 | 1.48 | 1.66 |
| R001, no-haze PT | 1.24 | 0.69 | 1.56 | 0.88 |
| R004, no-haze PT | 0.94 | 1.21 | 1.58 | 1.77 |

**At these two points 37 is worse.** Each point reads one 0.2 m texel (81 px of 81 read the same texel). Per texel
along the facet, against the no-haze PT:

- R001 (whitewash band, 2 texels high): raw 1024-spp bake 0.75 and 0.21, main 1.15 and 1.49, 37 0.58 and 0.47.
- R004 (6 texels): raw 1.08-1.58 (geometric mean 1.25), main 0.97-1.44 (1.14), 37 1.22-1.42 (1.31).

**Cause.** The raw 1024-spp texels on these dark, narrow facets still scatter by a factor of 3 around the PT. The
filter cannot average them: a column facet is one texel row wide, and the neighbouring facets are 45 deg away (normal
dot 0.71, below the surface filter's 0.9), so it averages only along the height (2 texels on the R001 band). The range
weight moves the values a little: R001 texel 1868 0.75 -> 0.58; R004 1.25 -> 1.31. Haze is not the cause: the no-haze
PT changes these points by under 7 %.

**Overall.** Across all column pixels of the four PT views, the two bakes agree. Far-band baked L / PT for
`env.shop.column`, main -> 37: R111 0.75 -> 0.75, R001 1.11 -> 1.06, W02 0.94 -> 0.96, R004 1.03 -> 1.04. For
`column_mark`: 1.11 -> 1.09, 0.84 -> 0.79, 0.85 -> 0.88, 1.09 -> 1.07. Main's closeness at the two points is
single-texel noise in main's favour, not a better bake.

**Not fixed.** Two options, neither tried:
- (a) A higher texel density or more samples for `env.shop.column` / `column_mark`. Their UV2 is 5.1 px/m, so a facet
  is about 1 texel wide.
- (b) Let the surface filter cross facets of smoothly curved assets (normal threshold per asset, or the smooth shading
  normal instead of the facet normal).

Both need a re-bake.
