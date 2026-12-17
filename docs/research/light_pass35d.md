# Light pass 35d: tarpaulin band, east-wall walk-distance sash, R004 ceiling

Branch `light-pass35d` (from `light-pass35c`, main merged at e12f52a3). Lighting and materials agent.
Every number below is measured; scratch outputs are under `build/p35d/` (git-ignored).

## 1. Causes found

### 1a. All Cycles bakes ran with adaptive sampling (main cause of the tarpaulin blotches)

`light_pass.py` `setup_cycles` set `samples` but never `use_adaptive_sampling`. The Cycles factory default is on
(noise threshold 0.01, automatic minimum samples). Dark texels then stop after a few samples whatever
`bakeSettings.samples` says. Evidence (inst@A, `env.shop.tarpaulin_band`, `noise35d.py`: relative scatter of a
texel against its same-surface neighbours, and after the surface-aware denoiser):

| bake | raw scatter | after denoiser (median / p90) | DIFFUSE time |
|---|---|---|---|
| 256 spp, adaptive (35c setting) | 0.96 | 0.29 / 0.34 | (in the AB part) |
| 4096 spp, adaptive | 0.93 | 0.28 / 0.33 | 8 s |
| 1024 spp, material normal maps off, adaptive | 0.97 | 0.30 / 0.35 | 7 s |
| 1024 spp, not adaptive | 0.31 | 0.095 / 0.11 | 63 s |
| 4096 spp, not adaptive (shipped) | 0.16 | 0.051 / 0.061 | 646 s (GPU shared) |

16x the samples changed nothing while adaptive sampling was on. Turning it off cut the scatter by 3x at 1024. The
correlation between the 256- and 4096-sample adaptive bakes of the same texels was 0.43, so most of the pattern was
noise, not light. The normal maps are not the cause.

The same bias was in the reference path traces (`pt34.py` never turned it off either). With it off (`pt35d.py`,
640 px, 128 spp) the path traces are 1.3 to 4.4 % brighter (non-adaptive / adaptive mean: R004 1.027, R001 1.020,
W02 1.018, R111 day 1.036, R111 full 1.013). All cmp34 numbers below use the non-adaptive path traces.

### 1b. Tarpaulin band normals (D179)

The band's canvas at lod0 has 105 faces and 179 interior edges. Median fold 10.4 deg, p90 100 deg, max 125.5 deg;
44 edges fold more than 40 deg. 35c smoothed the bake normals below 40 deg only, so those 44 edges stayed hard
(198 sharp edges remained), and the runtime still shaded fully flat (130 of 138 canvas positions had more than one
normal). So the bake and the runtime disagreed. 35d: the asset itself has smooth canvas normals (0 split).

"The panel next to it" is the same asset: `env.shop.tarpaulin_band.A` has two sheets. Sheet 1 (X 542.8 to 548.1 ft)
is the flat-looking panel. Sheet 2 (X 548.2 to 550.3 ft) is the folded "VVVV" band. `hung_sheet` sets the column
count from x1 + x0, so sheet 2 gets 13 columns over 2.1 ft. That is 0.16 ft per column against a fold amplitude of
0.22 ft, which crumples the geometry. This is a geometry cause. D087 forbids position changes, so it is not fixed
here; it is for the environment builder.

### 1c. East-wall sash view: a foreign island read across abutting islands

The path trace (480 px, 1024 spp, not adaptive) shows the pier evenly lit and the dado dark: about 0.8 to 1.0 of the
lower pier, with no strip. In 35c the strip pixels read atlas texels whose bake positions spread over 8 m in z and
1.9 m in y. These texels belong to other surfaces of the same facing cluster: in the instance atlas, islands of one
cluster are packed with no gap (`LM_GAP_SAME_PX` 0). So 35c's strip is an artefact.

Main's bright dado panels are wrong too. They are 72x the path trace (below).

### 1d. R004 ceiling 1.12 against main 0.95: not a lightmap error

`albedo_split.py` splits the R004 ceiling band (path-trace z > 3 m) into light and albedo:

| tree | diffuse RT/PT | baked light RT/PT | effective albedo RT | albedo PT |
|---|---|---|---|---|
| main | 0.94 | 0.69 | 0.152 | 0.112 |
| 35d | 1.31 | 1.03 | 0.142 | 0.112 |

`lmattr` per asset (baked light / path-trace diffuse light, R004 ceiling):

| asset | main | 35d |
|---|---|---|
| sawtooth_tile | 0.75 | 1.15 |
| girder.20ft | 0.25 | 0.83 |
| whole band | 0.68 | 1.01 |

- Main's ceiling lightmap is too dark: the girders are at 0.25, because faces read the texels of other facings,
  which the 35b facing rule fixed. That darkness hid a runtime albedo that is about 1.27x the path trace's on the
  ceiling (light-weighted).
- 35d's light matches the path trace. The 1.12 total is the runtime's albedo or BRDF side, not the bake.
- The mottling is bake noise: sawtooth_tile scatter after the denoiser is 3.6 % (p90 7.5 %) in 35c and 3.0 %
  (p90 6.2 %) in 35d.
- The cause is neither the texel density nor the denoiser gate. I did not raise the AB samples (256) or the
  sawtooth density (see section 7).

### 1e. R111 ceiling flash 1.97 to 2.14: baked AO grime

The runtime darkens albedo by `1 - 0.45 (1 - AO)^1.5` from the baked AO. On the R111 ceiling pixels, the mean
decoded baked AO is 0.376 on main and 0.60 on 35c and 35d (the facing rule again: each face now has its own AO).
The expected albedo factor (from the mean AO) moves from 0.78 to 0.89, which is +14 %. The flash ratio rose 8 %.
Same direction, same order of size. The flash term is runtime light times albedo, so the bake affects it only
through the AO. The ceiling flash is 2x the path trace on main too, so that excess is older than 35b.

## 2. Fixes (code)

- `world/blender/build_env.py`: `SMOOTH_CANVAS_ASSETS = {"env.shop.tarpaulin_band"}`, `smooth_canvas()`. The canvas
  faces are smooth-shaded: lod0 105, lod1 18 and lod2 2 faces.
- `world/blender/build_env.py`: `LM_GAP_SAME_INST_PX = 2` (baked texels) between islands of one facing cluster,
  for `env.wall.bay_2storey` and `env.wall.bay_4storey` only. The same gap on every asset would cut sawtooth_tile
  from 2.05 to 0.76 px/m and craneway.bay from 3.05 to 1.79 px/m, so it is not applied there. The density is
  derived from texel arithmetic, not from a plate (D082).
- `world/blender/light_pass.py`:
  - adaptive sampling is off in `setup_cycles` (`--adaptive` restores it, for comparison only);
  - the 35c bake-only smoothing is removed;
  - `--inst-spp` is a diagnosis-only override.
- `world/lighting/shop_se.json`: `samples.instancesState: 4096` for the per-state parts inst@A and inst@B (the
  tarpaulins, one to three rects). Chosen from the texel noise above, not from a plate.

`compare_glb_geometry` (exit 1 by design, because a normal or UV1 change counts):
- tarpaulin_band lod0 and lod1: posHash, uv0Hash, triangle counts (374 / 200) and position counts (231 / 126) are
  identical. Only nrmHash differs. uv1 is unchanged. lod2 is fully identical.
- bay_2storey and bay_4storey, all LODs: positions, UV0 and normals are identical; uv1Changed is true.
- All other nodes in `env.bldg.shop_se.glb` are identical.

## 3. Re-bake

Only the instance atlas (inst@A, inst@B, inst, instenc), then `light_finalize.py --parts inst@A,inst@B,inst,instenc`.

| part | time and peak memory |
|---|---|
| inst@A DIFFUSE 4096 spp | 646 s, peak 6.35 GB |
| inst@B | 396 s, peak 6.24 GB |
| inst DIFFUSE 256 spp (not adaptive) | 655 s; AO 52 s; peak 6.99 GB |
| instenc | peak 5.06 GB |

At most two Cycles jobs ran at once (the bake and one path trace).

The floor, shell and bg atlases were not re-baked: their inputs did not change. They were baked with adaptive
sampling, though, so the next bake of them will come out slightly different: brighter in dark areas and slower.

Noise after the denoiser in the new atlas:

| asset | median | p90 |
|---|---|---|
| tarpaulin_band | 0.051 | 0.061 |
| tarpaulin | 0.057 | – |
| sawtooth_tile | 0.030 | 0.062 |
| craneway.bay | 0.050 | – |
| bay_4storey | 0.004 | – |

The girder reads 0.32. That is probably inflated by the measure itself: s0 is 0.056 m with abutting islands, so
the residual compares different surfaces.

The new lightmap hashes containing "748" are the same two as before: lamp_pendant ad6e6c... and
mach.bg.pipe_drop c59d78.... Those assets are unchanged.

## 4. cmp34 against the non-adaptive path trace (runtime / path trace, ortho-weighted linear)

Same captures and method for all three trees (main = dist of main da8364d3's runtime files). As a check of the method,
main against the old adaptive path traces reproduces 35c's main column exactly (1.65 / 2.05 / 0.97 ...).

| view | band | term | main | 35c | 35d |
|---|---|---|---|---|---|
| R111 | floor near | day / flash / total | 1.59 / 1.14 / 1.26 | 1.57 / 1.14 / 1.26 | 1.57 / 1.14 / 1.26 |
| R111 | floor mid | total | 1.02 | 1.00 | 1.00 |
| R111 | floor far | total | 0.93 | 0.93 | 0.93 |
| R111 | far wall | day / flash / total | 1.07 / 1.04 / 1.07 | 1.06 / 1.07 / 1.06 | 0.97 / 1.06 / 0.97 |
| R111 | ceiling | day / flash / total | 0.66 / 1.97 / 0.71 | 0.65 / 2.12 / 0.71 | 0.65 / 2.14 / 0.71 |
| R004 | floor near / mid / far | day | 1.08 / 1.34 / 1.05 | 1.09 / 1.34 / 1.06 | 1.09 / 1.34 / 1.06 |
| R004 | far wall | day | 0.88 | 0.95 | 0.93 |
| R004 | ceiling | day | 0.95 | 1.12 | 1.12 |
| R001 | floor near / mid / far | day | 1.54 / 1.12 / 0.91 | 1.54 / 1.09 / 0.91 | 1.54 / 1.09 / 0.91 |
| R001 | far wall | day | 0.94 | 0.90 | 0.89 |
| R001 | ceiling | day | 0.58 | 0.55 | 0.55 |
| W02 | floor near / mid / far | day | 1.16 / 1.08 / 1.02 | 1.16 / 1.06 / 1.01 | 1.16 / 1.06 / 1.01 |
| W02 | far wall | day | 1.10 | 1.17 | 1.06 |
| W02 | ceiling | day | 0.63 | 0.61 | 0.62 |

## 5. Sash views: baked light against the path trace's diffuse light (`sashL.py`, 1024-spp path trace)

East wall (`sash_walk`), runtime baked light / path trace:

| region | main | 35c | 35d |
|---|---|---|---|
| dado, left / middle / right third | 0.04 / 0.04 / 0.02 | 0.36 / 142 / 0.46 | 0.56 / 2.26 / 0.57 |
| dado beside the pier | 72.4 | 13.8 | 2.75 |
| pier sill to 2.5 m, left / middle / right | 0.99 / 1.12 / 0.82 | 2.06 / 105 / 0.96 | 3.17 / 2.17 / 0.70 |
| pier 2.5 to 4 m, left / middle / right | 2.84 / 3.03 / 2.48 | 2.20 / 57.8 / 1.79 | 3.50 / 2.33 / 1.19 |

South wall (`sash_walk_s`, the pier is only 15 px wide here, so treat with care):

| tree | pier, all regions | dado |
|---|---|---|
| main | 40 to 48 | 33 to 39 |
| 35c | 0.03 to 0.44 | – |
| 35d | 4.3 to 4.9 | 1.9 to 2.2 |

Verdict:
- The path trace has a dark dado and an evenly lit pier. Main is wrong on the dado beside the pier (72x) and right
  on the lower pier.
- 35c is wrong on the pier middle (the strip, 105x).
- 35d is the closest of the three on the dado and the south wall. It still has a residual (section 7).

## 6. Plates and crops (main vs 35d, photo1914, high tier, t 1800 s)

| image | mean grey main -> 35d | changed > 0.02 |
|---|---|---|
| R001 | 0.294 -> 0.297 | 9.8 % |
| R002 | 0.128 -> 0.127 | 2.4 % |
| R003 | 0.112 -> 0.111 | 1.2 % |
| R004 | 0.144 -> 0.158 | 27.1 % |
| R108 | 0.154 -> 0.151 | 7.8 % |
| R110 | 0.162 -> 0.161 | 9.5 % |
| R111 | 0.139 -> 0.139 | 4.0 % |
| R112 | 0.120 -> 0.120 | 6.2 % |
| tarp_R001 crop | 0.266 -> 0.277 | 37.2 % |
| ceiling_R004 crop | 0.167 -> 0.194 | 53.3 % |
| farwall_R004 crop | 0.177 -> 0.200 | 24.6 % |
| sash_walk | 0.235 -> 0.191 | 85.6 % |
| sash_walk_s | 0.134 -> 0.177 | 58.4 % |

Files: `build/p35d/pairs/` (`pair_<cam>.jpg`, crops, `pairs.json`). Crop boxes are 35c's, found by template match.

What I saw:

- **tarp_R001.** Main's band is dark VVVV facets with hard tone steps. 35d's band is lighter and smooth across
  the folds, with no mottle; 35c's was mottled. Two or three narrow dark crease lines remain in the right half,
  where the geometry folds sharply (the crumpled sheet 2, section 1b). The left panel is smooth, with faint vertical
  streaks and no blotches. Smoother than main, and the tone steps are gone, apart from those crease lines.
- **ceiling_R004.** Main's ceiling bays are dark and patchy, with a bright smear at upper left. 35d is brighter
  (as the 1.12 says) and more even. The purlins and girder flanges show as fine light lines. Faint cloudiness is
  still visible on the ceiling planes, but much weaker than the blotches described for 35c.
- **farwall_R004.** In 35d the stacked flywheel cases at the right are clearly brighter and whiter than main's.
  The people and the line are unchanged. No seams.
- **sash_walk.** Main has bright white dado panels and a dark lower pier. 35d has a dark dado (as the path trace
  shows) and a grey pier, but **a thin bright vertical line is still down the pier middle**, and the pier's right
  edge is bright next to the sash. The pier also shows soft cloudy patches, and the sill top has bright and dark
  blotches. See section 7.
- **sash_walk_s.** Main has a bright sill panel and a near-white reveal edge. 35d has a darker dado, a brighter
  brick panel above it and a grey speckled reveal, with no hard strip.
- **R004 pair.** The ceiling is brighter and more even in 35d, the stacked boxes are brighter, and the floor and
  people are the same.
- **R001 pair.** Identical except the tarpaulin band (top left), which is smoother and lighter.
- **R111 pair.** Very similar. The background ceiling is a touch more even, and nothing else changes visibly.

## 7. Not finished or uncertain

- **The sash_walk pier line is not gone.** The pier middle is the seam between two bay instances: rect code 184 on
  the left, 54 on the right (`lm_d35/sash_walk_rect_auto.png`). The left instance's last texel column reads
  4.6e-3 to 6.8e-3 against 2.7e-4 to 7e-4 beside it, which is 10 to 20x (35c: about 1.5e-1, 300x). A line about 12
  screen px wide at 1280 px.
  - Hypothesis, not verified: the edge texel's bake sample falls past the face, inside the neighbouring bay's
    masonry, and sees light.
  - The same rise (3.7e-4 to 1.1e-2) is on the pier's right edge next to the sash reveal.
  - Next: look at the raw bake positions of those edge texels, as for 35c.
- The pier is still 2 to 3.5x the path trace on the east wall and about 4.5x on the south wall, on all trees (main's
  upper pier 2.5 to 3). This is not explained.
- The R004 ceiling's runtime albedo is about 1.27x the path trace's. This is a material or BRDF question (metallic
  girders, grime terms) that I have not split further.
- I could not attribute R111 by `lmattr`: the ratios come out at 0.33 to 0.49 with odd per-asset weighting, as in
  35c. The R111 AO explanation rests on mean AO and is not checked per pixel.
- AB samples stay at 256 (sawtooth p90 6.2 % after the denoiser). 1024 would cost about 4x the 655 s; not done.
- The tarpaulin crease lines come from geometry (sheet 2 column count) and need an environment-builder change
  outside D087.

## 8. Bytes and texel density

First-view bytes (`fv_bytes.ts`, 50 Mbit, scorer method):

| tree | bytes | requests | builtMs | readyMs |
|---|---|---|---|---|
| main | 7 637 228 | 180 | 800 | 2678 |
| 35d | 7 886 337 | 178 | 792 | 2630 |

That is +249 109 B (+3.3 %) on main and +13 381 B on 35c (7 872 956).

Atlas files:

| file | main | 35c | 35d |
|---|---|---|---|
| inst.lm.webp | 8 879 800 | 8 188 414 | 8 144 098 |
| inst.lm.low.webp | 701 210 | 817 224 | 831 218 |

Texel density (px/m, lod0, `[lm]` lines; main of 35b -> 35c -> 35d):

| asset | main | 35c | 35d |
|---|---|---|---|
| sawtooth_tile | 3.28 | 2.05 | 2.05 |
| girder.20ft | 3.84 | 2.05 | 2.05 |
| craneway.bay | 3.66 | 3.05 | 3.05 |
| bay_2storey | 3.72 | 3.65 | 3.04 |
| bay_4storey | 3.71 | 3.71 | 3.11 |
| column | 5.41 | 5.10 | 5.10 |
| tarpaulin_band | 67.92 | 64.42 | 64.42 |

The atlas area for sawtooth and girder was not raised: the R004 ceiling excess is not a density or bake-light
error (section 1d).

## 9. Checks

| check | result |
|---|---|
| typecheck | exit 0 |
| vitest | 1 failed, 1037 passed, 3 skipped (94 files). The only failure is the known `scorer/test/scorer_v04.test.ts` "748" case, left for Dennis. |
| check:ui | 13/13, 0 console errors |
| tour:hash | 5e1760b2f89e443d1e7541d5470196d8520aeab057fe7f815bd3943b5d557e04 (unchanged) |
| check:photo | see below |

check:photo, first run, against the 35c references: curve PASS 20/20. Fixed points FAIL:

| point | ratio |
|---|---|
| R001 whitewash | 1.456 |
| R003 column_near | 0.812 |
| R003 tarp_near | 0.823 |
| R003 tarp_far | 0.792 |
| R108 | stale reference (camera hash, the same as on main) |

The references were then re-rendered on this bake (`scripts/preview_run.sh`), as in 35c. The result is in section 10.

`scorer/` is not edited.

## 10. Item 4 (added by the chief architect): near floor too bright. Cause found, not fixed

Method: path trace the floor bake's own scene. `pt35d.py` with `P35D_FLOORSCENE=1` hides the lines and the
state-tagged instances and dressing, as `bake_part("floor")` does. Then compare it with the full scene and with the
runtime's baked floor light (`lmdiag35d` debug L, before the line AO). `floorL.py` uses the cmp34 floor bands, and
both path traces are 640 px, 128 spp, not adaptive.

Baked floor light / path-trace diffuse light:

| view | against the full scene: near / mid / far | against the floor-bake scene: near / mid / far |
|---|---|---|
| R111 | 1.85 / 1.14 / 1.04 | 0.76 / 0.74 / 0.89 |
| R001 | 1.92 / 1.17 / 1.02 | 1.04 / 0.99 / 1.00 |
| R004 | 1.05 / 1.22 / 1.13 | 0.93 / 0.95 / 0.74 |

Path-trace floor light, full scene / floor-bake scene, on the same floor pixels:

| view | near | mid | far |
|---|---|---|---|
| R111 | 0.54 | 0.90 | 0.97 |
| R001 | 0.54 | 0.86 | 0.99 |
| W02 | 0.77 | 0.89 | 0.99 |
| R004 | 0.90 | 0.82 | 0.87 |

Cause: a scene difference by design, not a texel fault.
- The floor atlas matches its own scene within 0.74 to 1.04 (no packer or borrowing excess).
- The line hardware and the state-tagged objects are hidden in the floor bake. They take 46 % of the near-floor
  light at R111 and R001 and 23 % at W02. The near bands are the floor around the magneto line, where the cameras
  stand.
- The runtime puts that occlusion back only through the per-state line AO, which multiplies the floor irradiance
  inside the lineAO rect. That AO removes only part of it: the runtime near floor stays 1.57 (R111) and 1.54 (R001)
  over the path trace.
- Not determined: whether the near-floor pixels all lie inside the lineAO rect, and how much each of these explains:
  (a) AO is a weaker occlusion than the real sky-light shadow; (b) pixels fall outside the rect.

The fix is a bake-design change. Two options:
- store per state the ratio of floor irradiance with and without the line, in place of the AO; or
- bake the floor per state inside the line rect.

That is a separate job with a re-bake of the floor and lineAO parts. Per the brief, I report the cause and stop
here. No parameter was changed for it. The near-floor ratios after this pass are unchanged (section 4: R111 1.57,
R001 1.54, W02 1.16, R004 1.09).

## 11. check:photo after re-rendered references

The Blender references were re-rendered on this bake (`scripts/preview_run.sh`; peaks 4.87, 3.94, 4.21 and 4.96 GB).
The bg, floor and shell sources were copied from 35c's `build/light`, as those atlases are unchanged.

Result: curve PASS 20/20. Every R001, R003 and R004 fixed point passes, at ratios 0.963 to 1.100. The only fail left
is R108's stale reference (camera hash), the same as on main and 35c.

Files: `renders/dev/light/R00{1,3,4}_baked_*.png`, `R108_baked_*.png`, `renders/dev/light/photo1914_exposure.json`.
